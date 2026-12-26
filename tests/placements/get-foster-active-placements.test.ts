import { describe, expect, it } from "vitest";
import {
  fosterPetLabel,
  mapFosterPlacement,
} from "../../src/lib/placements/get-foster-active-placements";

const pet = {
  id: "22222222-2222-2222-2222-222222222222",
  name: "Biscuit",
  species: "Dog",
  photo_url: null,
};

const expectedPet = {
  id: pet.id,
  name: "Biscuit",
  species: "Dog",
  photoUrl: null,
};

describe("mapFosterPlacement", () => {
  it("maps a placement with an embedded pet object", () => {
    expect(
      mapFosterPlacement({
        id: "33333333-3333-3333-3333-333333333333",
        start_date: "2026-11-01",
        pets: pet,
      }),
    ).toEqual({
      placementId: "33333333-3333-3333-3333-333333333333",
      startDate: "2026-11-01",
      pet: expectedPet,
    });
  });

  it("maps a pet returned as a one-item array", () => {
    const result = mapFosterPlacement({
      id: "33333333-3333-3333-3333-333333333333",
      start_date: "2026-11-01",
      pets: [pet],
    });

    expect(result.pet).toEqual(expectedPet);
  });

  it("keeps the placement when the pet can't be read", () => {
    const result = mapFosterPlacement({
      id: "33333333-3333-3333-3333-333333333333",
      start_date: "2026-11-01",
      pets: null,
    });

    expect(result.placementId).toBe("33333333-3333-3333-3333-333333333333");
    expect(result.pet).toBeNull();
  });
});

describe("fosterPetLabel", () => {
  it("shows the pet's name and species", () => {
    expect(
      fosterPetLabel({
        placementId: "33333333-3333-3333-3333-333333333333",
        startDate: "2026-11-01",
        pet: expectedPet,
      }),
    ).toBe("Biscuit (Dog)");
  });

  it("falls back to the start date when the pet is unknown", () => {
    expect(
      fosterPetLabel({
        placementId: "33333333-3333-3333-3333-333333333333",
        startDate: "2026-11-01",
        pet: null,
      }),
    ).toBe("Your foster pet (since 2026-11-01)");
  });
});
