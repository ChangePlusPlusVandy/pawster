import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/lib/api/http";
import { closePlacement } from "../../src/lib/placements/close-placement";
import { editPlacement } from "../../src/lib/placements/edit-placement";
import { reopenPlacement } from "../../src/lib/placements/reopen-placement";
import { getFollowUpSchedule } from "../../src/lib/surveys/follow-up-schedule";
import { createFakeSupabase, placementRow } from "./fake-supabase";

// Pin "today" so the future-date rule is deterministic.
vi.mock("@/lib/placements/today", () => ({
  todayInShelterTimeZone: () => "2026-12-06",
}));

const ID = placementRow().id;

function dueDates(placement: Parameters<typeof getFollowUpSchedule>[0]) {
  return getFollowUpSchedule(placement).map((survey) => survey.dueDate);
}

async function expectApiError(promise: Promise<unknown>, status: number) {
  await expect(promise).rejects.toBeInstanceOf(ApiError);
  await expect(promise).rejects.toMatchObject({ status });
}

describe("placement lifecycle: close, correct, reopen", () => {
  let fake: ReturnType<typeof createFakeSupabase>;

  beforeEach(() => {
    fake = createFakeSupabase([placementRow()]);
  });

  it("closing sets the end date and starts the follow-up schedule", async () => {
    const placement = await closePlacement(fake.supabase, ID, { endDate: "2026-11-20" });

    expect(placement.status).toBe("closed");
    expect(placement.endDate).toBe("2026-11-20");
    expect(dueDates(placement)).toEqual(["2026-11-21", "2027-02-18", "2027-11-20"]);
  });

  it("repeating the same close does not write again", async () => {
    await closePlacement(fake.supabase, ID, { endDate: "2026-11-20" });
    await closePlacement(fake.supabase, ID, { endDate: "2026-11-20" });

    expect(fake.stats.updates).toBe(1);
    expect(fake.stats.inserts).toBe(0);
    expect(fake.table.size).toBe(1);
  });

  it("correcting the end date moves every follow-up to the new date", async () => {
    await closePlacement(fake.supabase, ID, { endDate: "2026-11-20" });
    const corrected = await editPlacement(fake.supabase, ID, { endDate: "2026-11-25" });

    expect(corrected.endDate).toBe("2026-11-25");
    expect(dueDates(corrected)).toEqual(["2026-11-26", "2027-02-23", "2027-11-25"]);
  });

  it("correcting the date earlier also reschedules", async () => {
    await closePlacement(fake.supabase, ID, { endDate: "2026-11-20" });
    const corrected = await editPlacement(fake.supabase, ID, { endDate: "2026-11-01" });

    expect(dueDates(corrected)).toEqual(["2026-11-02", "2027-01-30", "2027-11-01"]);
  });

  it("repeated corrections update the same row and never insert", async () => {
    await closePlacement(fake.supabase, ID, { endDate: "2026-11-20" });
    await editPlacement(fake.supabase, ID, { endDate: "2026-11-25" });
    await editPlacement(fake.supabase, ID, { endDate: "2026-11-25" }); // same date: no-op
    await editPlacement(fake.supabase, ID, { endDate: "2026-11-22" });

    expect(fake.stats.updates).toBe(3);
    expect(fake.stats.inserts).toBe(0);
    expect(fake.table.size).toBe(1);
    expect(fake.table.get(ID)?.end_date).toBe("2026-11-22");
  });

  it("an invalid correction leaves the stored date and schedule unchanged", async () => {
    await closePlacement(fake.supabase, ID, { endDate: "2026-11-20" });

    await expectApiError(editPlacement(fake.supabase, ID, { endDate: "2026-12-31" }), 400);
    await expectApiError(editPlacement(fake.supabase, ID, { endDate: "2026-09-01" }), 400);

    expect(fake.table.get(ID)?.end_date).toBe("2026-11-20");
  });

  it("reopening clears the end date and cancels the follow-up schedule", async () => {
    await closePlacement(fake.supabase, ID, { endDate: "2026-11-20" });
    const reopened = await reopenPlacement(fake.supabase, ID);

    expect(reopened.status).toBe("active");
    expect(reopened.endDate).toBeNull();
    expect(dueDates(reopened)).toEqual([]);
  });

  it("repeating a reopen is a no-op", async () => {
    await closePlacement(fake.supabase, ID, { endDate: "2026-11-20" });
    await reopenPlacement(fake.supabase, ID);
    const again = await reopenPlacement(fake.supabase, ID);

    expect(again.status).toBe("active");
    expect(fake.stats.updates).toBe(2);
  });

  it("closing again after a reopen schedules from the new end date", async () => {
    await closePlacement(fake.supabase, ID, { endDate: "2026-11-20" });
    await reopenPlacement(fake.supabase, ID);
    const reclosed = await closePlacement(fake.supabase, ID, { endDate: "2026-12-01" });

    expect(reclosed.endDate).toBe("2026-12-01");
    expect(dueDates(reclosed)).toEqual(["2026-12-02", "2027-03-01", "2027-12-01"]);
    expect(fake.stats.inserts).toBe(0);
    expect(fake.table.size).toBe(1);
  });

  it("editing a reopened (active) placement is rejected", async () => {
    await closePlacement(fake.supabase, ID, { endDate: "2026-11-20" });
    await reopenPlacement(fake.supabase, ID);

    await expectApiError(editPlacement(fake.supabase, ID, { endDate: "2026-11-25" }), 409);
  });

  it("returns 404 for an unknown placement", async () => {
    const missing = "99999999-9999-4999-8999-999999999999";

    await expectApiError(closePlacement(fake.supabase, missing, { endDate: "2026-11-20" }), 404);
    await expectApiError(editPlacement(fake.supabase, missing, { endDate: "2026-11-20" }), 404);
    await expectApiError(reopenPlacement(fake.supabase, missing), 404);
  });
});
