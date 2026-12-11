import type { Settings, Grade, Role, DepositStatus, DropPointStatus, PayoutStatus, PayoutMethod, RequestStatus } from "./types";
import type { Lang } from "./i18n";

const nf = new Intl.NumberFormat("id-ID");
export const num = (n: number, digits = 0) =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: digits }).format(n);
export const rupiah = (n: number) => "Rp " + nf.format(Math.round(n));
export const liters = (n: number) => num(n, 1) + " L";

export function distance(m: number) {
  return m < 1000 ? `${Math.round(m)} m` : `${num(m / 1000, 1)} km`;
}

// Sama persis dengan public.points_for di database (pembulatan ke bawah).
export function pointsFor(l: number, grade: Grade, share: number, s: Settings) {
  const factor = grade === "A" ? 1 : Number(s.grade_b_factor);
  return Math.floor((l * s.price_per_liter * share) / 100 * factor / s.rupiah_per_point);
}

// Format Supabase Auth untuk nomor HP: E.164 tanpa spasi, misalnya +6281234567890.
export function normalizePhone(input: string): string | null {
  const d = input.replace(/[^\d+]/g, "");
  let local: string;
  if (d.startsWith("+62")) local = d.slice(3);
  else if (d.startsWith("62")) local = d.slice(2);
  else if (d.startsWith("0")) local = d.slice(1);
  else return null;
  if (!/^8\d{7,11}$/.test(local)) return null;
  return "+62" + local;
}

export const displayPhone = (e164: string | null) =>
  e164 ? e164.replace(/^\+?62/, "0") : "";

const LOCALE: Record<Lang, string> = { id: "id-ID", en: "en-GB" };
export const date = (iso: string, lang: Lang = "id") =>
  new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(iso));
export const dateTime = (iso: string, lang: Lang = "id") =>
  new Intl.DateTimeFormat(LOCALE[lang], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso));

type Labels = {
  role: Record<Role, string>;
  status: Record<DepositStatus, string>;
  payout: Record<PayoutStatus, string>;
  method: Record<PayoutMethod, string>;
  ledger: Record<string, string>;
  dropPoint: Record<DropPointStatus, string>;
  request: Record<RequestStatus, string>;
  action: Record<string, string>;
};

const LABELS: Record<Lang, Labels> = {
  id: {
    role: { kos: "Pengguna", mitra: "Mitra drop point", pengepul: "Pengepul", admin: "Admin" },
    status: { menunggu: "Menunggu", diterima: "Diterima", ditolak: "Ditolak", kedaluwarsa: "Kedaluwarsa" },
    payout: { diajukan: "Diproses", dibayar: "Dibayar", ditolak: "Ditolak" },
    method: { ewallet: "Saldo e-wallet", pulsa: "Pulsa", voucher: "Voucher warung" },
    ledger: { setoran: "Setoran diterima", bagian_mitra: "Bagian mitra", pencairan: "Pencairan", pencairan_batal: "Pencairan dibatalkan", koreksi_admin: "Koreksi admin" },
    dropPoint: { menunggu: "Menunggu tinjauan", aktif: "Aktif", nonaktif: "Nonaktif", ditolak: "Ditolak" },
    request: { menunggu: "Menunggu tinjauan", disetujui: "Disetujui", ditolak: "Ditolak" },
    action: {
      drop_point_aktif: "Drop point disetujui/diaktifkan", drop_point_ditolak: "Drop point ditolak", drop_point_nonaktif: "Drop point dinonaktifkan",
      drop_point_menunggu: "Drop point dikembalikan ke antrean", pencairan_dibayar: "Pencairan dibayar", pencairan_ditolak: "Pencairan ditolak",
      peran_disetujui: "Pengajuan pengepul disetujui", peran_ditolak: "Pengajuan pengepul ditolak", peran_diubah: "Peran diubah",
      koreksi_poin: "Koreksi poin", harga_diubah: "Harga dan batas diubah", setoran_ditolak: "Tiket setoran ditolak", setoran_kedaluwarsa: "Tiket lewat waktu ditutup",
      jemput_dilepas: "Poin jemputan selisih dicairkan", jemput_dihanguskan: "Poin jemputan selisih dihanguskan", tanda_dicek: "Tanda bahaya ditandai sudah dicek", nomor_direset: "Nomor HP atau pencairan direset",
    },
  },
  en: {
    role: { kos: "User", mitra: "Drop point partner", pengepul: "Collector", admin: "Admin" },
    status: { menunggu: "Waiting", diterima: "Accepted", ditolak: "Rejected", kedaluwarsa: "Expired" },
    payout: { diajukan: "Processing", dibayar: "Paid", ditolak: "Rejected" },
    method: { ewallet: "E-wallet balance", pulsa: "Phone credit", voucher: "Shop voucher" },
    ledger: { setoran: "Deposit accepted", bagian_mitra: "Partner share", pencairan: "Cash-out", pencairan_batal: "Cash-out cancelled", koreksi_admin: "Admin correction" },
    dropPoint: { menunggu: "Awaiting review", aktif: "Active", nonaktif: "Inactive", ditolak: "Rejected" },
    request: { menunggu: "Awaiting review", disetujui: "Approved", ditolak: "Rejected" },
    action: {
      drop_point_aktif: "Drop point approved/activated", drop_point_ditolak: "Drop point rejected", drop_point_nonaktif: "Drop point deactivated",
      drop_point_menunggu: "Drop point moved back to the queue", pencairan_dibayar: "Cash-out paid", pencairan_ditolak: "Cash-out rejected",
      peran_disetujui: "Collector request approved", peran_ditolak: "Collector request rejected", peran_diubah: "Role changed",
      koreksi_poin: "Point correction", harga_diubah: "Prices and limits changed", setoran_ditolak: "Deposit ticket rejected", setoran_kedaluwarsa: "Overdue tickets closed",
      jemput_dilepas: "Mismatched pickup points released", jemput_dihanguskan: "Mismatched pickup points forfeited", tanda_dicek: "Warning marked as checked", nomor_direset: "Phone or cash-out number reset",
    },
  },
};
export const labels = (lang: Lang = "id") => LABELS[lang];

// Nama lama tetap ada untuk kode yang belum memakai pilihan bahasa.
export const ROLE_LABEL = LABELS.id.role;
export const STATUS_LABEL = LABELS.id.status;
export const STATUS_TAG: Record<DepositStatus, string> = { menunggu: "wait", diterima: "ok", ditolak: "red", kedaluwarsa: "red" };
export const PAYOUT_LABEL = LABELS.id.payout;
export const METHOD_LABEL = LABELS.id.method;
export const LEDGER_LABEL = LABELS.id.ledger;

// Pesan dari fungsi database berbahasa Indonesia. Untuk tampilan bahasa Inggris, pesan yang dikenal diterjemahkan.
const DB_EN: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^Batas harian (.+) liter terlewati/, (m) => `Daily limit of ${m[1]} litres reached`],
  [/^Drop point tidak ditemukan/, () => "Drop point not found"],
  [/^Drop point tidak tersedia/, () => "Drop point not available"],
  [/^Hanya pengepul yang bisa mencatat penjemputan/, () => "Only collectors can record pickups"],
  [/^Harus masuk dulu/, () => "Please sign in first"],
  [/^Hasil timbang harus antara 0,1 dan 50 liter/, () => "Weighed amount must be between 0.1 and 50 litres"],
  [/^Isi nomor tujuan/, () => "Fill in the destination number"],
  [/^Jerigen penuh\. Sisa muatan (.+) liter/, (m) => `Jerrycan is full. Space left: ${m[1]} litres`],
  [/^Jumlah liter harus antara 0,1 dan 20/, () => "Amount must be between 0.1 and 20 litres"],
  [/^Khusus admin/, () => "Admins only"],
  [/^Kode setoran sudah kedaluwarsa/, () => "This deposit code has expired"],
  [/^Kode setoran tidak ditemukan/, () => "Deposit code not found"],
  [/^Liter diangkut harus antara 0 dan isi jerigen \((.+) L\)/, (m) => `Litres picked up must be between 0 and the jerrycan's fill (${m[1]} L)`],
  [/^Masih ada (.+) setoran menunggu/, (m) => `You still have ${m[1]} waiting deposits. Finish them before making a new one`],
  [/^Masih ada pencairan yang diproses/, () => "A cash-out is still being processed"],
  [/^Minimal pencairan (.+) poin/, (m) => `Minimum cash-out is ${m[1]} points`],
  [/^Pencairan sudah (.+)/, (m) => `This cash-out is already ${m[1]}`],
  [/^Pencairan tidak ditemukan/, () => "Cash-out not found"],
  [/^Pengguna tidak ditemukan/, () => "User not found"],
  [/^Peran dan nomor HP tidak bisa diubah dari sini/, () => "Role and phone number can't be changed here"],
  [/^Saldo poin tidak cukup \(saldo (.+)\)/, (m) => `Not enough points (balance ${m[1]})`],
  [/^Setoran ini bukan untuk drop point kamu/, () => "This deposit isn't for your drop point"],
  [/^Setoran ini sudah (.+)/, (m) => `This deposit is already ${m[1]}`],
  [/^Status, isi jerigen, dan pemilik hanya bisa diubah lewat proses resmi/, () => "Status, fill level and owner can only change through the official process"],
  [/^Tidak bisa memverifikasi setoran sendiri/, () => "You can't verify your own deposit"],
  [/^Tidak bisa setor ke drop point milik sendiri/, () => "You can't deposit at your own drop point"],
  [/^Tulis alasan penolakan/, () => "Write the reason for rejecting"],
  [/^Tulis catatan koreksi/, () => "Write a note for the correction"],
  [/^Tulis alasan untuk pemilik drop point/, () => "Write a reason for the drop point owner"],
  [/^Pengajuanmu masih ditinjau admin/, () => "Your request is still being reviewed"],
  [/^Pengajuan sudah (.+)/, (m) => `This request is already ${m[1]}`],
  [/^Pengajuan tidak ditemukan/, () => "Request not found"],
  [/^Kamu sudah punya peran ini/, () => "You already have this role"],
  [/^Ceritakan singkat usaha pengepulmu/, () => "Tell us briefly about your collecting business (at least 10 letters)"],
  [/^Tidak bisa menurunkan peran admin sendiri/, () => "You can't remove your own admin role"],
  [/^Akun pengepul tidak bisa membuat setoran/, () => "Collector accounts can't make deposits"],
  [/^Akun pengepul tidak bisa memverifikasi setoran/, () => "Collector accounts can't verify deposits"],
  [/^Isi nomor HP di Profil dulu sebelum menyetor/, () => "Add your phone number in Profile before depositing"],
  [/^Isi nomor HP di Profil dulu sebelum mencairkan poin/, () => "Add your phone number in Profile before cashing out"],
  [/^Batas harian (.+) liter terlewati \(hari ini sudah (.+) liter\)/, (m) => `Daily limit of ${m[1]} litres reached (${m[2]} litres today)`],
  [/^Drop point ini hampir penuh\. Sisa muatan (.+) liter/, (m) => `This drop point is nearly full. Space left: ${m[1]} litres`],
  [/^Foto timbangan wajib diunggah/, () => "A photo of the scale is required (a new photo each time)"],
  [/^Tidak bisa menjemput dari drop point milik sendiri/, () => "You can't collect from your own drop point"],
  [/^Tidak bisa menjemput dari drop point tempat kamu pernah menyetor/, () => "You can't collect from a drop point where you have deposited"],
  [/^Jerigen di drop point ini masih kosong/, () => "The jerrycan at this drop point is still empty"],
  [/^Isi hasil timbang ulang dalam liter/, () => "Enter the re-weighed amount in litres"],
  [/^Nomor HP tidak valid/, () => "Invalid phone number. Example: 0812 3456 7890"],
  [/^Nomor HP sudah terkunci/, () => "Your phone number is locked because this account has cashed out before. Ask an admin to change it"],
  [/^Nomor HP ini sudah dipakai akun lain/, () => "This phone number is already used by another account"],
  [/^Baru (.+) poin yang bisa dicairkan\. Poin yang baru cair menunggu (.+) hari dulu/, (m) => `Only ${m[1]} points can be cashed out now. Newly released points wait ${m[2]} days first`],
  [/^Tulis nomor tujuan yang benar/, () => "Enter a valid destination number, e.g. 0812 3456 7890"],
  [/^Akun ini hanya bisa mencairkan ke nomor berakhiran (.+)\./, (m) => `This account can only cash out to the number ending in ${m[1]}. Ask an admin to change it`],
  [/^Nomor tujuan ini sudah dipakai akun lain/, () => "This destination number is already used by another account"],
  [/^Pencairan milikmu sendiri harus disetujui admin lain/, () => "Another admin has to approve your own cash-out"],
  [/^Koreksi poin untuk akunmu sendiri harus dilakukan admin lain/, () => "Another admin has to correct points on your own account"],
  [/^Tidak bisa memutuskan jemputan yang melibatkan akunmu sendiri/, () => "You can't decide a pickup that involves your own account"],
  [/^Tulis alasan keputusan/, () => "Write the reason for your decision"],
  [/^Jemputan ini sudah (.+)/, (m) => `This pickup is already ${m[1]}`],
  [/^Rentang tanggal tidak valid/, () => "Invalid date range (max 800 days)"],
];

export function errorMessage(e: unknown, lang: Lang = "id"): string {
  const m = (e as { message?: string } | null)?.message ?? "";
  const en = lang === "en";
  if (!m) return en ? "Something went wrong. Please try again." : "Terjadi kesalahan. Coba lagi.";
  if (/permission denied|row-level security/i.test(m)) return en ? "You don't have access to do this." : "Kamu tidak punya akses untuk tindakan ini.";
  if (/Failed to fetch|NetworkError|fetch failed/i.test(m)) return en ? "Can't reach the server. Check your internet connection." : "Tidak tersambung ke server. Periksa koneksi internet.";
  if (en) for (const [re, f] of DB_EN) { const x = m.match(re); if (x) return f(x); }
  return m;
}

export const DP_TAG: Record<DropPointStatus, string> = { menunggu: "wait", aktif: "ok", nonaktif: "red", ditolak: "red" };

// Fungsi database dari migrasi admin belum dijalankan di Supabase.
export const missingFn = (e: unknown) => {
  const x = e as { code?: string; message?: string } | null;
  return x?.code === "PGRST202" || x?.code === "42883" || /Could not find the function|does not exist/i.test(x?.message ?? "");
};
