import { errorResponse, forbidden, ok, unauthenticated } from "@/lib/api/http";
import { parseWith, placementParamsSchema } from "@/lib/api/validation";
import { requireStaff } from "@/lib/auth/require-staff";
import { reopenPlacement } from "@/lib/placements/reopen-placement";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// POST /api/placements/[id]/reopen - staff reopen a placement that was closed by mistake
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = parseWith(placementParamsSchema, await params);
    const auth = await requireStaff();
    if (!auth.authorized) {
      throw auth.reason === "unauthenticated"
        ? unauthenticated()
        : forbidden("Only shelter staff can perform this action.");
    }

    const supabase = await createSupabaseServerClient();
    const placement = await reopenPlacement(supabase, id);

    return ok(placement);
  } catch (error) {
    return errorResponse(error);
  }
}
