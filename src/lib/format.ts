import type { Settings, Grade, Role, DepositStatus, PayoutStatus, PayoutMethod } from "./types";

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

export const date = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(iso));
export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso));

export const ROLE_LABEL: Record<Role, string> = { kos: "Anak kos", mitra: "Mitra drop point", pengepul: "Pengepul", admin: "Admin" };
export const STATUS_LABEL: Record<DepositStatus, string> = { menunggu: "Menunggu", diterima: "Diterima", ditolak: "Ditolak", kedaluwarsa: "Kedaluwarsa" };
export const STATUS_TAG: Record<DepositStatus, string> = { menunggu: "wait", diterima: "ok", ditolak: "red", kedaluwarsa: "red" };
export const PAYOUT_LABEL: Record<PayoutStatus, string> = { diajukan: "Diproses", dibayar: "Dibayar", ditolak: "Ditolak" };
export const METHOD_LABEL: Record<PayoutMethod, string> = { ewallet: "Saldo e-wallet", pulsa: "Pulsa", voucher: "Voucher warung" };
export const LEDGER_LABEL: Record<string, string> = {
  setoran: "Setoran diterima",
  bagian_mitra: "Bagian mitra",
  pencairan: "Pencairan",
  pencairan_batal: "Pencairan dibatalkan",
  koreksi_admin: "Koreksi admin",
};

// Pesan error dari fungsi database sudah berbahasa Indonesia; selain itu pakai pesan umum.
export function errorMessage(e: unknown): string {
  const m = (e as { message?: string } | null)?.message ?? "";
  if (!m) return "Terjadi kesalahan. Coba lagi.";
  if (/permission denied|row-level security/i.test(m)) return "Kamu tidak punya akses untuk tindakan ini.";
  if (/Failed to fetch|NetworkError|fetch failed/i.test(m)) return "Tidak tersambung ke server. Periksa koneksi internet.";
  return m;
}
