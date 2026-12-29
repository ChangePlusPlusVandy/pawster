import { describe, expect, it } from "vitest";
import { ApiError } from "../../src/lib/api/http";
import {
  checkClosePlacement,
  checkEditEndDate,
  checkReopenPlacement,
} from "../../src/lib/placements/placement-rules";
import { mapPlacement } from "../../src/lib/supabase/mappers";
import { placementRow } from "./fake-supabase";

const TODAY = "2026-12-06";
const active = mapPlacement(placementRow());
const closed = mapPlacement(placementRow({ status: "closed", end_date: "2026-11-20" }));

function statusOf(fn: () => unknown): number | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof ApiError ? error.status : undefined;
  }
  return undefined;
}

describe("checkClosePlacement", () => {
  it("closes an active placement with a valid end date", () => {
    expect(checkClosePlacement(active, "2026-11-20", TODAY)).toBe("close");
  });

  it("allows end date equal to start date or today", () => {
    expect(checkClosePlacement(active, "2026-10-01", TODAY)).toBe("close");
    expect(checkClosePlacement(active, TODAY, TODAY)).toBe("close");
  });

  it("rejects end date before start date or in the future", () => {
    expect(statusOf(() => checkClosePlacement(active, "2026-09-30", TODAY))).toBe(400);
    expect(statusOf(() => checkClosePlacement(active, "2026-12-07", TODAY))).toBe(400);
  });

  it("is a no-op when repeated with the same end date", () => {
    expect(checkClosePlacement(closed, "2026-11-20", TODAY)).toBe("noop");
  });

  it("rejects closing again with a different end date (use edit instead)", () => {
    expect(statusOf(() => checkClosePlacement(closed, "2026-11-21", TODAY))).toBe(409);
  });
});

describe("checkEditEndDate (date corrections)", () => {
  it("allows correcting a closed placement's end date", () => {
    expect(checkEditEndDate(closed, "2026-11-25", TODAY)).toBe("edit");
    expect(checkEditEndDate(closed, "2026-11-10", TODAY)).toBe("edit");
  });

  it("is a no-op when the corrected date matches the stored one", () => {
    expect(checkEditEndDate(closed, "2026-11-20", TODAY)).toBe("noop");
  });

  it("applies the same date validation as closing", () => {
    expect(statusOf(() => checkEditEndDate(closed, "2026-09-30", TODAY))).toBe(400);
    expect(statusOf(() => checkEditEndDate(closed, "2026-12-07", TODAY))).toBe(400);
  });

  it("rejects editing a placement that is not closed", () => {
    expect(statusOf(() => checkEditEndDate(active, "2026-11-20", TODAY))).toBe(409);
  });
});

describe("checkReopenPlacement", () => {
  it("reopens a closed placement", () => {
    expect(checkReopenPlacement(closed)).toBe("reopen");
  });

  it("is a no-op for an already active placement", () => {
    expect(checkReopenPlacement(active)).toBe("noop");
  });
});
