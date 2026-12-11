import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function myBalance(supabase: SupabaseClient): Promise<number> {
  const { data } = await supabase.rpc("my_balance");
  return typeof data === "number" ? data : 0;
}
