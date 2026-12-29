import type { Placement } from "@/types";

// Post-foster follow-up surveys go out this many days after a placement ends.
// TODO: confirm the exact offsets with the survey owner.
export const FOLLOW_UP_OFFSETS_DAYS = [1, 90, 365] as const;

export type FollowUpSurvey = {
  dayOffset: number;
  dueDate: string; // YYYY-MM-DD
};

// Adds whole days to a YYYY-MM-DD date. Uses UTC so DST never shifts the result.
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return result.toISOString().slice(0, 10);
}

// The follow-up schedule is derived from the placement's current end date, never stored
// separately. That is what keeps it reconciled: correcting the end date moves every survey,
// and reopening the placement (end date cleared) removes them.
// When a survey table is added, sync its rows from this function instead of recomputing by hand.
export function getFollowUpSchedule(placement: Placement): FollowUpSurvey[] {
  if (placement.status !== "closed" || !placement.endDate) {
    return [];
  }

  const endDate = placement.endDate;
  return FOLLOW_UP_OFFSETS_DAYS.map((dayOffset) => ({
    dayOffset,
    dueDate: addDays(endDate, dayOffset),
  }));
}
