import type { SupabaseClient } from "@supabase/supabase-js";
import { getPlacement } from "@/lib/placements/get-placement";
import { mapWeeklyUpdate, type WeeklyUpdateRow } from "@/lib/supabase/mappers";
import type { SubmitWeeklyUpdateInput } from "@/lib/weekly-updates/validation";
import { checkCanSubmitWeeklyUpdate } from "@/lib/weekly-updates/weekly-update-rules";
import type { WeeklyUpdate } from "@/types";

// Status of a weekly update when a foster submits it (UPD-02-T03 lists
// draft, submitted, in-review and approved).
export const SUBMITTED_STATUS = "submitted";

// UPD-01-T03: saves a foster's weekly update for one placement.
// `input` must already be validated with submitWeeklyUpdateSchema.
// Photos are attached separately (UPD-01-T04); one update per placement per
// week is UPD-01-T05.
export async function createWeeklyUpdate(
  supabase: SupabaseClient,
  fosterProfileId: string,
  input: SubmitWeeklyUpdateInput,
): Promise<WeeklyUpdate> {
  // 1. Only the foster on an active placement may submit for it.
  const placement = await getPlacement(supabase, input.placementId);
  checkCanSubmitWeeklyUpdate(placement, fosterProfileId);

  // 2. Save the update. All answers are kept as submitted in `answers`;
  // the week summary is also stored in the existing `notes` column.
  const { data, error } = await supabase
    .from("weekly_updates")
    .insert({
      placement_id: input.placementId,
      submitted_by: fosterProfileId,
      notes: input.answers.weekSummary,
      status: SUBMITTED_STATUS,
      questionnaire_version: input.questionnaireVersion,
      answers: input.answers,
    })
    .select("*")
    .single<WeeklyUpdateRow>();

  if (error) {
    throw error;
  }

  return mapWeeklyUpdate(data);
}
