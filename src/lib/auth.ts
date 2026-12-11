import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import type { Profile, Role } from "./types";

// Data pengguna yang dipakai halaman. Diambil dari token sesi yang sudah diverifikasi.
export type SessionUser = { id: string; email: string | null; user_metadata: Record<string, unknown> };

// Satu kali per request: pengguna yang login dan profilnya.
// getClaims memverifikasi token sesi di server sendiri (kunci publik Supabase yang di-cache), jadi
// pindah halaman tidak perlu bolak-balik ke server Auth Supabase seperti getUser.
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const c = data?.claims;
  if (!c?.sub) return { supabase, user: null as SessionUser | null, profile: null as Profile | null };
  const user: SessionUser = {
    id: c.sub,
    email: typeof c.email === "string" && c.email ? c.email : null,
    user_metadata: (c.user_metadata as Record<string, unknown> | undefined) ?? {},
  };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();
  return { supabase, user, profile: profile ?? null };
});

export async function requireProfile(path: string, roles?: Role[]) {
  const s = await getSession();
  if (!s.user) redirect(`/masuk?next=${encodeURIComponent(path)}`);
  if (!s.profile) redirect("/masuk?error=profil");
  // Nama panggilan wajib sebelum fitur lain. Halaman profil menjelaskan kenapa pengguna diarahkan ke sana.
  if (!s.profile.name && path !== "/profil") redirect(`/profil?baru=1&next=${encodeURIComponent(path)}`);
  if (roles && !roles.includes(s.profile.role) && s.profile.role !== "admin") redirect("/app");
  return { supabase: s.supabase, user: s.user, profile: s.profile };
}

// Nama awal dari akun Google (atau penyedia lain), dipotong supaya muat di kolom nama.
export function nameFromMeta(meta: Record<string, unknown> | null | undefined) {
  const m = meta ?? {};
  return String(m.full_name ?? m.name ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
}

// Ringkasan antrean admin, sekali per request: dipakai menu samping (badge) dan halaman admin.
export const adminOverview = cache(async () => {
  const { supabase } = await getSession();
  return supabase.rpc("admin_overview");
});
