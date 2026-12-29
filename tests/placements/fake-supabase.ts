import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlacementRow } from "../../src/lib/supabase/mappers";

// Minimal in-memory stand-in for the Supabase query builder, covering only the calls the
// placement services make: select/update + eq filters + maybeSingle. It also counts writes
// so tests can check that repeated edits update one row instead of inserting new ones.
export function createFakeSupabase(rows: PlacementRow[]) {
  const table = new Map(rows.map((row) => [row.id, { ...row }]));
  const stats = { inserts: 0, updates: 0 };

  function query(patch?: Partial<PlacementRow>) {
    const filters: [keyof PlacementRow, unknown][] = [];

    const builder = {
      select: () => builder,
      eq: (column: keyof PlacementRow, value: unknown) => {
        filters.push([column, value]);
        return builder;
      },
      maybeSingle: async () => {
        const match = [...table.values()].find((row) =>
          filters.every(([column, value]) => row[column] === value),
        );
        if (!match) {
          return { data: null, error: null };
        }
        if (patch) {
          Object.assign(match, patch);
          stats.updates += 1;
        }
        return { data: { ...match }, error: null };
      },
    };

    return builder;
  }

  const client = {
    from: (name: string) => {
      if (name !== "placements") {
        throw new Error(`Fake Supabase has no table "${name}"`);
      }
      return {
        select: () => query(),
        update: (patch: Partial<PlacementRow>) => query(patch),
        insert: () => {
          stats.inserts += 1;
          throw new Error("Placement services must never insert");
        },
      };
    },
  };

  return {
    supabase: client as unknown as SupabaseClient,
    table,
    stats,
  };
}

export function placementRow(overrides: Partial<PlacementRow> = {}): PlacementRow {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    pet_id: "22222222-2222-4222-8222-222222222222",
    foster_id: "33333333-3333-4333-8333-333333333333",
    shelterluv_placement_id: null,
    start_date: "2026-10-01",
    end_date: null,
    status: "active",
    created_at: "2026-10-01T00:00:00.000Z",
    updated_at: "2026-10-01T00:00:00.000Z",
    ...overrides,
  };
}
