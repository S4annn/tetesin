import type { Metadata } from "next";
import LegalShell from "@/components/LegalShell";

export const metadata: Metadata = { title: "Syarat layanan" };

export default function Syarat() {
  return (
    <LegalShell>
      <h1>Syarat layanan</h1>
      <p className="notice">Draf untuk tahap uji coba. Wajib ditinjau ahli hukum sebelum dipakai untuk umum.</p>
      <h2>Akun</h2>
      <p>Satu nomor HP untuk satu akun. Kamu bertanggung jawab atas aktivitas di akunmu.</p>
      <h2>Minyak yang boleh disetor</h2>
      <p>Minyak goreng bekas yang sudah dingin dan tidak tercampur air, sabun, atau bahan lain. Penjaga drop point boleh menolak setoran yang tidak memenuhi syarat dengan menyebut alasannya.</p>
      <h2>Poin</h2>
      <p>Poin dihitung dari hasil timbangan penjaga dan harga yang berlaku saat verifikasi. Poin bukan uang elektronik dan tidak bisa dipindahkan ke akun lain. Poin hanya bisa dicairkan lewat menu Dompet, dengan batas minimal yang tertera di aplikasi.</p>
      <h2>Pencairan</h2>
      <p>Pencairan diperiksa dan dibayar manual. Pengajuan bisa ditolak kalau ada tanda kecurangan; poinnya dikembalikan ke saldo.</p>
      <h2>Kecurangan</h2>
      <p>Setoran palsu, kerja sama untuk memalsukan verifikasi, atau banyak akun untuk satu orang bisa membuat akun dibekukan dan poin dibatalkan.</p>
      <h2>Mitra drop point</h2>
      <p>Mitra menyediakan tempat dan jerigen, memverifikasi setoran dengan jujur, dan menerima bagian poin per liter yang diterima. Admin boleh menonaktifkan drop point yang tidak aktif atau bermasalah.</p>
      <h2>Perubahan</h2>
      <p>Harga dan aturan poin bisa berubah. Perubahan berlaku untuk setoran yang diverifikasi setelah perubahan dibuat.</p>
    </LegalShell>
  );
}
