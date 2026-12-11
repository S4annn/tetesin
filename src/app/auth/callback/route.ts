import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv, safeNext } from "@/lib/supabase/env";

// Google mengembalikan pengguna ke sini lewat Supabase dengan ?code=. Kode ditukar jadi sesi (cookie), lalu diteruskan.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  const fail = () => to(`/masuk?error=google&next=${encodeURIComponent(next)}`);

  const code = searchParams.get("code");
  if (!hasSupabaseEnv() || !code) return fail();

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return fail();

  // Pengguna baru diminta mengisi nama panggilan dulu, sama seperti setelah masuk dengan nomor HP.
  const { data: prof } = await supabase.from("profiles").select("name").eq("id", data.user.id).maybeSingle();
  return to(prof?.name ? next : `/profil?baru=1&next=${encodeURIComponent(next)}`);
}
