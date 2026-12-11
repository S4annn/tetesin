import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Profile, Role } from "./types";

// Satu kali per request: pengguna yang login dan profilnya.
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { supabase, user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).single<Profile>();
  return { supabase, user: data.user, profile: profile ?? null };
});

export async function requireProfile(path: string, roles?: Role[]) {
  const s = await getSession();
  if (!s.user) redirect(`/masuk?next=${encodeURIComponent(path)}`);
  if (!s.profile) redirect("/masuk?error=profil");
  if (!s.profile.name && path !== "/profil") redirect("/profil?baru=1");
  if (roles && !roles.includes(s.profile.role) && s.profile.role !== "admin") redirect("/app");
  return { supabase: s.supabase, user: s.user, profile: s.profile };
}
