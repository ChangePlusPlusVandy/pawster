import type { SupabaseClient } from "@supabase/supabase-js";

import type { FosterPetPlacement } from "@/types";

// Minimal version of "fetch active placements for current foster"
// (AUTH-05-T01), added for the weekly update page (UPD-01-T02).

type PetEmbed = {
  id: string;
  name: string;
  species: string;
  photo_url: string | null;
};

export type FosterPlacementRow = {
  id: string;
  start_date: string;
  // Supabase may return an embedded row as an object or a one-item array.
  pets: PetEmbed | PetEmbed[] | null;
};

export function mapFosterPlacement(row: FosterPlacementRow): FosterPetPlacement {
  const pet = Array.isArray(row.pets) ? (row.pets[0] ?? null) : row.pets;

  return {
    placementId: row.id,
    startDate: row.start_date,
    pet: pet
      ? {
          id: pet.id,
          name: pet.name,
          species: pet.species,
          photoUrl: pet.photo_url,
        }
      : null,
  };
}

// Name shown for a placement, e.g. "Biscuit (Dog)". Falls back to the start
// date when the pet's details can't be read.
export function fosterPetLabel(placement: FosterPetPlacement): string {
  if (placement.pet) {
    return `${placement.pet.name} (${placement.pet.species})`;
  }

  return `Your foster pet (since ${placement.startDate})`;
}

// Returns a foster's active placements, oldest first, with each pet's details.
// Row Level Security decides which rows the signed-in user is allowed to read.
export async function getFosterActivePlacements(
  supabase: SupabaseClient,
  fosterProfileId: string,
): Promise<FosterPetPlacement[]> {
  const { data, error } = await supabase
    .from("placements")
    .select("id, start_date, pets ( id, name, species, photo_url )")
    .eq("foster_id", fosterProfileId)
    .eq("status", "active")
    .order("start_date", { ascending: true });

  if (error) {
    throw error;
  }

  return ((data ?? []) as unknown as FosterPlacementRow[]).map(
    mapFosterPlacement,
  );
}
