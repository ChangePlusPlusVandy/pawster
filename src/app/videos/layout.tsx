import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const instant = false;

// Training progress is saved per user, so the Videos page requires a session.
// Logged-out visitors are sent to /login instead of watching without saving.
export default async function VideosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return children;
}
