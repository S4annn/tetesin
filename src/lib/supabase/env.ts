// Kunci publik Supabase (aman dikirim ke browser; keamanan data dijaga RLS di database).
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY belum diisi. Salin .env.example ke .env.local.",
    );
  }
  return { url, key };
}

export const hasSupabaseEnv = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

// Cara masuk yang ditampilkan. Keduanya aktif kecuali dimatikan lewat env (misalnya belum ada penyedia SMS).
export const loginMethods = () => ({
  google: process.env.NEXT_PUBLIC_GOOGLE_LOGIN !== "off",
  phone: process.env.NEXT_PUBLIC_PHONE_LOGIN !== "off",
});

// Hanya izinkan tujuan di dalam situs ini, supaya tautan masuk tidak bisa dipakai mengalihkan ke situs lain.
export function safeNext(v: string | string[] | null | undefined) {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/app";
}
