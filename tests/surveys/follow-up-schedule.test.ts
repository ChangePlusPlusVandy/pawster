import { describe, expect, it } from "vitest";
import { mapPlacement } from "../../src/lib/supabase/mappers";
import { addDays, getFollowUpSchedule } from "../../src/lib/surveys/follow-up-schedule";
import { placementRow } from "../placements/fake-supabase";

describe("addDays", () => {
  it("crosses month, year, and leap-day boundaries", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("is not shifted by daylight saving changes", () => {
    expect(addDays("2026-03-07", 1)).toBe("2026-03-08");
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
  });
});

describe("getFollowUpSchedule", () => {
  it("schedules day 1, 90, and 365 surveys from the end date", () => {
    const placement = mapPlacement(placementRow({ status: "closed", end_date: "2026-11-20" }));

    expect(getFollowUpSchedule(placement)).toEqual([
      { dayOffset: 1, dueDate: "2026-11-21" },
      { dayOffset: 90, dueDate: "2027-02-18" },
      { dayOffset: 365, dueDate: "2027-11-20" },
    ]);
  });

  it("has no follow-ups for an active placement", () => {
    expect(getFollowUpSchedule(mapPlacement(placementRow()))).toEqual([]);
  });

  it("has no follow-ups for a closed placement missing an end date", () => {
    const placement = mapPlacement(placementRow({ status: "closed", end_date: null }));
    expect(getFollowUpSchedule(placement)).toEqual([]);
  });
});
