import type { SupabaseClient } from "@supabase/supabase-js";
import { mapPlacement, type PlacementRow } from "@/lib/supabase/mappers";
import type { Placement } from "@/types";
import { getPlacement } from "@/lib/placements/get-placement";
import { conflict, notFound } from "@/lib/api/http";
import { checkReopenPlacement } from "@/lib/placements/placement-rules";

// Puts a closed placement back to active and clears its end date.
// Updates the existing row (never inserts), so close -> reopen -> close stays on one record.
// With no end date, the placement has no follow-up schedule (see getFollowUpSchedule).
export async function reopenPlacement(
  supabase: SupabaseClient,
  placementId: string,
): Promise<Placement> {
  // 1. Load the existing placement
  const existing = await getPlacement(supabase, placementId);
  if (!existing) {
    throw notFound("Placement not found.");
  }

  // 2. Validate against the reopen rules
  if (checkReopenPlacement(existing) === "noop") {
    return existing;
  }

  // 3. Update and return result.
  // Filtering on status = "closed" makes the write conditional: if the placement
  // stopped being closed after we loaded it, no row matches and nothing is changed.
  const { data, error } = await supabase
    .from("placements")
    .update({
      end_date: null,
      status: "active",
      updated_at: new Date().toISOString(),
    })
    .eq("id", placementId)
    .eq("status", "closed")
    .select("*")
    .maybeSingle<PlacementRow>();

  if (error) {
    throw error;
  }

  // 4. Lost a race: if someone else already reopened it, that's the same outcome (noop).
  if (!data) {
    const current = await getPlacement(supabase, placementId);
    if (!current) {
      throw notFound("Placement not found.");
    }
    if (current.status === "active") {
      return current;
    }
    throw conflict("Placement changed while reopening. Reload and try again.");
  }

  return mapPlacement(data);
}
