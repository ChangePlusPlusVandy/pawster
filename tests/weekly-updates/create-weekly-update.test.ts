import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { ApiError } from "../../src/lib/api/http";
import { createWeeklyUpdate } from "../../src/lib/weekly-updates/create-weekly-update";

const fosterId = "11111111-1111-1111-1111-111111111111";
const placementId = "33333333-3333-3333-3333-333333333333";

const input = {
  placementId,
  questionnaireVersion: 1 as const,
  answers: { travelDates: "No", weekSummary: "Great week!", problems: null },
};

const placementRow = {
  id: placementId,
  pet_id: "22222222-2222-2222-2222-222222222222",
  foster_id: fosterId,
  shelterluv_placement_id: null,
  start_date: "2026-11-01",
  end_date: null,
  status: "active",
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};

// A tiny stand-in for the Supabase client: answers the placement lookup and
// records what would be inserted into weekly_updates.
function fakeSupabase(placement: typeof placementRow | null) {
  const inserted: Record<string, unknown>[] = [];

  const client = {
    from(table: string) {
      if (table === "placements") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: placement, error: null }),
            }),
          }),
        };
      }

      return {
        insert: (row: Record<string, unknown>) => {
          inserted.push(row);
          return {
            select: () => ({
              single: async () => ({
                data: {
                  id: "44444444-4444-4444-4444-444444444444",
                  behavior_concerns: null,
                  medical_concerns: null,
                  needs_supplies: false,
                  submitted_at: "2026-12-26T18:00:00Z",
                  reviewed_at: null,
                  reviewed_by: null,
                  ...row,
                },
                error: null,
              }),
            }),
          };
        },
      };
    },
  };

  return { supabase: client as unknown as SupabaseClient, inserted };
}

describe("createWeeklyUpdate", () => {
  it("inserts the update for the foster's own active placement", async () => {
    const { supabase, inserted } = fakeSupabase(placementRow);

    const update = await createWeeklyUpdate(supabase, fosterId, input);

    expect(inserted).toEqual([
      {
        placement_id: placementId,
        submitted_by: fosterId,
        notes: "Great week!",
        status: "submitted",
        questionnaire_version: 1,
        answers: input.answers,
      },
    ]);
    expect(update).toMatchObject({
      placementId,
      submittedBy: fosterId,
      status: "submitted",
      questionnaireVersion: 1,
      answers: input.answers,
    });
  });

  it("does not insert anything for someone else's placement", async () => {
    const { supabase, inserted } = fakeSupabase({
      ...placementRow,
      foster_id: "99999999-9999-9999-9999-999999999999",
    });

    await expect(createWeeklyUpdate(supabase, fosterId, input)).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(inserted).toEqual([]);
  });
});
