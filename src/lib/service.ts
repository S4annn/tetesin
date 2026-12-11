// Info layanan yang tampil di halaman depan. Wilayah bisa diganti lewat NEXT_PUBLIC_SERVICE_AREA tanpa ubah kode.
export const SERVICE_AREA = process.env.NEXT_PUBLIC_SERVICE_AREA?.trim() || "Yogyakarta";
// Tujuan pencairan poin. Dibayar manual oleh tim, paling lambat 1x24 jam hari kerja setelah diajukan.
export const PAYOUT_WALLETS = ["DANA", "GoPay", "OVO", "ShopeePay"] as const;
