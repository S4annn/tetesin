import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { hasSupabaseEnv, supabaseEnv } from "./supabase/env";
import { DEFAULT_SETTINGS } from "./settings";
import type { Settings } from "./types";

async function fetchSettings(): Promise<{ settings: Settings; live: boolean }> {
  if (!hasSupabaseEnv()) return { settings: DEFAULT_SETTINGS, live: false };
  try {
    // Pengaturan harga bersifat publik, jadi dibaca tanpa sesi pengguna.
    const { url, key } = supabaseEnv();
    const supabase = createPlainClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.from("settings").select("*").single<Settings>();
    if (error || !data) return { settings: DEFAULT_SETTINGS, live: false };
    return { settings: { ...data, grade_b_factor: Number(data.grade_b_factor) }, live: true };
  } catch {
    return { settings: DEFAULT_SETTINGS, live: false };
  }
}

// Disimpan sebentar di server supaya pindah halaman tidak selalu menunggu database.
// Angka resmi poin tetap dihitung di database saat setoran diverifikasi.
const cachedSettings = unstable_cache(fetchSettings, ["settings-v1"], { revalidate: 60, tags: ["settings"] });

// live=false artinya angka diambil dari nilai awal karena database belum tersambung.
export const loadSettings = cache(async (opts?: { fresh?: boolean }) => {
  if (opts?.fresh) return fetchSettings();
  const r = await cachedSettings();
  return r.live ? r : fetchSettings();
});
