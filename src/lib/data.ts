import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Wallet } from "./types";

export async function myBalance(supabase: SupabaseClient): Promise<number> {
  const { data } = await supabase.rpc("my_balance");
  return typeof data === "number" ? data : 0;
}

// Saldo dibagi: bisa dicairkan, masa tunggu, dan tertahan menunggu jemput pengepul.
// Sebelum pembaruan database anti-kecurangan, semua saldo dianggap bisa dicairkan.
export async function myWallet(supabase: SupabaseClient): Promise<Wallet & { live: boolean }> {
  const { data, error } = await supabase.rpc("my_wallet");
  if (!error && data && typeof data === "object") {
    const w = data as Record<string, unknown>;
    const n = (k: string) => Number(w[k] ?? 0) || 0;
    return { balance: n("balance"), available: n("available"), on_hold: n("on_hold"), pending: n("pending"), hold_days: n("hold_days"), live: true };
  }
  const balance = await myBalance(supabase);
  return { balance, available: balance, on_hold: 0, pending: 0, hold_days: 0, live: false };
}
