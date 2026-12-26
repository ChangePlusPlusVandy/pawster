import { describe, expect, it } from "vitest";
import { ApiError } from "../../src/lib/api/http";
import { checkCanSubmitWeeklyUpdate } from "../../src/lib/weekly-updates/weekly-update-rules";
import type { Placement } from "../../src/types";

const fosterId = "11111111-1111-1111-1111-111111111111";

function placement(overrides: Partial<Placement> = {}): Placement {
  return {
    id: "33333333-3333-3333-3333-333333333333",
    petId: "22222222-2222-2222-2222-222222222222",
    fosterId,
    shelterluvPlacementId: null,
    startDate: "2026-11-01",
    endDate: null,
    status: "active",
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
    ...overrides,
  };
}

// Runs the check and returns the HTTP status it throws (or null if allowed).
function statusOf(run: () => unknown): number | null {
  try {
    run();
    return null;
  } catch (error) {
    if (error instanceof ApiError) {
      return error.status;
    }
    throw error;
  }
}

describe("checkCanSubmitWeeklyUpdate", () => {
  it("allows the foster's own active placement", () => {
    const own = placement();
    expect(checkCanSubmitWeeklyUpdate(own, fosterId)).toBe(own);
  });

  it("rejects someone else's placement with 403", () => {
    expect(
      statusOf(() =>
        checkCanSubmitWeeklyUpdate(
          placement({ fosterId: "99999999-9999-9999-9999-999999999999" }),
          fosterId,
        ),
      ),
    ).toBe(403);
  });

  it("rejects a missing placement with the same 403", () => {
    expect(statusOf(() => checkCanSubmitWeeklyUpdate(null, fosterId))).toBe(403);
  });

  it("rejects a placement that is no longer active with 409", () => {
    expect(
      statusOf(() =>
        checkCanSubmitWeeklyUpdate(placement({ status: "closed" }), fosterId),
      ),
    ).toBe(409);
  });
});
