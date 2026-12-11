import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n.server";

// Hapus akun sendiri. Butuh kunci rahasia karena menghapus baris auth.users; data turunan ikut terhapus lewat foreign key.
export async function POST(req: Request) {
  const { t } = await getT();
  const body = await req.json().catch(() => null);
  if (body?.confirm !== "HAPUS") return NextResponse.json({ error: t("Konfirmasi tidak cocok.", "Confirmation doesn't match.") }, { status: 400 });
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return NextResponse.json({ error: t("Belum masuk.", "Not signed in.") }, { status: 401 });

  const { count } = await supabase.from("payouts").select("id", { count: "exact", head: true }).eq("user_id", u.user.id).eq("status", "diajukan");
  if (count) return NextResponse.json({ error: t("Masih ada pencairan yang diproses. Tunggu sampai selesai sebelum menghapus akun.", "A cash-out is still being processed. Wait until it's done before deleting your account.") }, { status: 409 });

  let admin;
  try { admin = createServiceClient(); } catch {
    return NextResponse.json({ error: t("Hapus akun belum diaktifkan di server ini. Hubungi pengelola.", "Account deletion isn't enabled on this server yet. Contact the operator.") }, { status: 503 });
  }
  const { error } = await admin.auth.admin.deleteUser(u.user.id);
  if (error) {
    // Riwayat jemput pengepul dikunci (on delete restrict) supaya catatan stok tetap utuh.
    const msg = /foreign key|violates/i.test(error.message)
      ? t("Akun ini punya riwayat jemput yang wajib disimpan. Hubungi admin untuk menghapusnya.", "This account has pickup records that must be kept. Contact an admin to delete it.")
      : t("Akun gagal dihapus. Coba lagi.", "Couldn't delete the account. Try again.");
    return NextResponse.json({ error: msg }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
