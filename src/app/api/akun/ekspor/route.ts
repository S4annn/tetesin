import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Salinan data pribadi milik pengguna yang sedang login (hak akses data, UU 27/2022 tentang PDP).
export async function GET() {
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
  const id = u.user.id;
  const [profile, deposits, ledger, payouts, dropPoints] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).single(),
    supabase.from("deposits").select("*").eq("user_id", id),
    supabase.from("points_ledger").select("*").eq("user_id", id),
    supabase.from("payouts").select("*").eq("user_id", id),
    supabase.from("drop_points").select("*").eq("owner_id", id),
  ]);
  const body = JSON.stringify({ exported_at: new Date().toISOString(), profile: profile.data, deposits: deposits.data, points_ledger: ledger.data, payouts: payouts.data, drop_points: dropPoints.data }, null, 2);
  return new NextResponse(body, {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="data-tetesin.json"', "cache-control": "no-store" },
  });
}
