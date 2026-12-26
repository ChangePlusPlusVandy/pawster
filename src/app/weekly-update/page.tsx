import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { WeeklyUpdateForm } from "@/components/forms/weekly-update-form";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { getFosterActivePlacements } from "@/lib/placements/get-foster-active-placements";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { FosterPetPlacement } from "@/types";

// UPD-01-T02: weekly update page. Fosters choose one of their active foster
// pets and answer the weekly questionnaire (one update per pet).
export default function WeeklyUpdatePage() {
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 font-sans dark:bg-black">
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-12 sm:px-10">
        <div className="flex flex-col gap-2">
          <Link
            href="/"
            className="text-sm text-zinc-600 underline-offset-2 hover:underline dark:text-zinc-400"
          >
            ← Back to Pawster
          </Link>
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
            Weekly Update
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Please upload photos and videos to share with your foster pet&apos;s
            owner, along with a brief update about how they are doing.
          </p>
        </div>

        {/* Reading the signed-in user must happen inside a Suspense boundary. */}
        <Suspense
          fallback={
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Loading your foster pets…
            </p>
          }
        >
          <WeeklyUpdateContent />
        </Suspense>
      </main>
    </div>
  );
}

async function WeeklyUpdateContent() {
  // The signed-in user depends on the incoming request, so this must not run
  // while Next.js prerenders the page.
  await connection();

  const profile = await getCurrentProfile();

  if (!profile) {
    redirect("/login");
  }

  let placements: FosterPetPlacement[];

  try {
    const supabase = await createSupabaseServerClient();
    placements = await getFosterActivePlacements(supabase, profile.id);
  } catch (error) {
    console.error("Failed to load foster placements:", error);

    return (
      <p
        role="alert"
        className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
      >
        We couldn&apos;t load your foster pets. Please try again later.
      </p>
    );
  }

  // No-pet fallback agreed with staff (option A): explain and show no form.
  if (placements.length === 0) {
    return (
      <p
        role="status"
        className="rounded-md border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
      >
        You don&apos;t have any foster pets assigned right now. If this is
        wrong, contact Pawster staff.
      </p>
    );
  }

  return <WeeklyUpdateForm placements={placements} />;
}
