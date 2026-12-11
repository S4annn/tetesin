import "server-only";
import { unstable_cache } from "next/cache";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { hasSupabaseEnv, supabaseEnv } from "./supabase/env";

export type PublicStats = { drop_points: number; liters_accepted: number; liters_picked: number; depositors: number };

// null artinya angka belum bisa dibaca (database belum tersambung atau migrasi public_stats belum dijalankan).
async function fetchStats(): Promise<PublicStats | null> {
  if (!hasSupabaseEnv()) return null;
  try {
    const { url, key } = supabaseEnv();
    const supabase = createPlainClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.rpc("public_stats");
    if (error || !data || typeof data !== "object") return null;
    const d = data as Record<string, unknown>;
    const n = (k: string) => Number(d[k] ?? 0) || 0;
    return { drop_points: n("drop_points"), liters_accepted: n("liters_accepted"), liters_picked: n("liters_picked"), depositors: n("depositors") };
  } catch {
    return null;
  }
}

export const loadStats = unstable_cache(fetchStats, ["public-stats-v1"], { revalidate: 300, tags: ["stats"] });
