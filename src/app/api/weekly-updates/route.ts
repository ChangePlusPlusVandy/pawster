import {
  created,
  errorResponse,
  parseJsonBody,
  unauthenticated,
} from "@/lib/api/http";
import { parseWith } from "@/lib/api/validation";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createWeeklyUpdate } from "@/lib/weekly-updates/create-weekly-update";
import { submitWeeklyUpdateSchema } from "@/lib/weekly-updates/validation";

// POST /api/weekly-updates - a foster submits a weekly update for one of
// their active placements (UPD-01-T03).
export async function POST(request: Request) {
  try {
    // 401 if nobody is signed in.
    const profile = await getCurrentProfile();
    if (!profile) {
      throw unauthenticated();
    }

    // 400 if the body isn't valid JSON or doesn't match the questionnaire.
    const input = parseWith(
      submitWeeklyUpdateSchema,
      await parseJsonBody(request),
    );

    // 403/409 come from the placement checks inside createWeeklyUpdate.
    const supabase = await createSupabaseServerClient();
    const update = await createWeeklyUpdate(supabase, profile.id, input);

    return created(update);
  } catch (error) {
    return errorResponse(error);
  }
}
