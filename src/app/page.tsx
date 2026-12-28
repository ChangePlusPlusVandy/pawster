import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { LogoutButton } from "@/components/logout-button";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function UserSessionStatus() {
  // Auth depends on the incoming request and must not run during prerendering.
  await connection();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isStaff = user ? (await getCurrentProfile())?.role === "staff" : false;

  return user ? (
    <div className="flex flex-col items-start gap-3">
      <p role="status">You’re logged in as {user.email}.</p>
      <Link className="underline" href="/dashboard">
        Go to Dashboard
      </Link>
      {isStaff && (
        <Link className="underline" href="/staff/training">
          Staff: Training progress
        </Link>
      )}
      <LogoutButton />
    </div>
  ) : (
    <div className="flex flex-col items-start gap-3">
      <p>You’re not logged in.</p>
      <Link className="underline" href="/login">
        Log in with email
      </Link>
    </div>
  );
}

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-center justify-between gap-8 px-16 py-32 bg-white dark:bg-black sm:items-start">
        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-semibold">Pawster</h1>
          <nav className="flex flex-col gap-2 text-sm">
            <Link
              href="/supply-request"
              className="text-zinc-700 underline-offset-2 hover:underline dark:text-zinc-300"
            >
              Supply Request
            </Link>
            <Link
              href="/staff/appointments"
              className="text-zinc-700 underline-offset-2 hover:underline dark:text-zinc-300"
            >
              Staff appointments
            </Link>
            <Link
              href="/videos"
              className="text-zinc-700 underline-offset-2 hover:underline dark:text-zinc-300"
            >
              Training Videos (must be logged in)
            </Link>
          </nav>
        </div>
        <Suspense fallback={<p role="status">Checking login status…</p>}>
          <UserSessionStatus />
        </Suspense>
      </main>
    </div>
  );
}
