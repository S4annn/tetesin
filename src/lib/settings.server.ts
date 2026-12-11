import "server-only";
import { createClient } from "./supabase/server";
import { hasSupabaseEnv } from "./supabase/env";
import { DEFAULT_SETTINGS } from "./settings";
import type { Settings } from "./types";

// live=false artinya angka diambil dari nilai awal karena database belum tersambung.
export async function loadSettings(): Promise<{ settings: Settings; live: boolean }> {
  if (!hasSupabaseEnv()) return { settings: DEFAULT_SETTINGS, live: false };
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("settings").select("*").single<Settings>();
    if (error || !data) return { settings: DEFAULT_SETTINGS, live: false };
    return { settings: { ...data, grade_b_factor: Number(data.grade_b_factor) }, live: true };
  } catch {
    return { settings: DEFAULT_SETTINGS, live: false };
  }
}
