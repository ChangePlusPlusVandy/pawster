import { conflict, forbidden } from "@/lib/api/http";
import type { Placement } from "@/types";

// UPD-01-T03: rules for who may submit a weekly update for a placement.
// Kept separate from the database code so they can be tested on their own.
export function checkCanSubmitWeeklyUpdate(
  placement: Placement | null,
  fosterProfileId: string,
): Placement {
  // A missing placement and someone else's placement get the same answer,
  // so the API doesn't reveal which placement IDs exist.
  if (!placement || placement.fosterId !== fosterProfileId) {
    throw forbidden("You can only submit updates for your own foster pets.");
  }

  // Updates are only for pets currently in the foster's care.
  if (placement.status !== "active") {
    throw conflict("This placement is no longer active.");
  }

  return placement;
}
