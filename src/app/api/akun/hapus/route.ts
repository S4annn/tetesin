import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

// Hapus akun sendiri. Butuh kunci rahasia karena menghapus baris auth.users; data turunan ikut terhapus lewat foreign key.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (body?.confirm !== "HAPUS") return NextResponse.json({ error: "Konfirmasi tidak cocok." }, { status: 400 });
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  const { count } = await supabase.from("payouts").select("id", { count: "exact", head: true }).eq("user_id", u.user.id).eq("status", "diajukan");
  if (count) return NextResponse.json({ error: "Masih ada pencairan yang diproses. Tunggu sampai selesai sebelum menghapus akun." }, { status: 409 });

  let admin;
  try { admin = createServiceClient(); } catch {
    return NextResponse.json({ error: "Hapus akun belum diaktifkan di server ini. Hubungi pengelola." }, { status: 503 });
  }
  const { error } = await admin.auth.admin.deleteUser(u.user.id);
  if (error) {
    // Riwayat jemput pengepul dikunci (on delete restrict) supaya catatan stok tetap utuh.
    const msg = /foreign key|violates/i.test(error.message)
      ? "Akun ini punya riwayat jemput yang wajib disimpan. Hubungi admin untuk menghapusnya."
      : "Akun gagal dihapus. Coba lagi.";
    return NextResponse.json({ error: msg }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
