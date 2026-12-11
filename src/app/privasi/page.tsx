import type { Metadata } from "next";
import LegalShell from "@/components/LegalShell";

export const metadata: Metadata = { title: "Kebijakan privasi" };
const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default function Privasi() {
  return (
    <LegalShell>
      <h1>Kebijakan privasi</h1>
      <p className="notice">Draf untuk tahap uji coba. Wajib ditinjau ahli hukum sebelum dipakai untuk umum.</p>
      <h2>Data yang kami kumpulkan</h2>
      <ul>
        <li>Nomor HP, untuk masuk dengan kode sekali pakai.</li>
        <li>Nama panggilan yang kamu isi.</li>
        <li>Titik lokasi kos, hanya kalau kamu menandainya di peta.</li>
        <li>Catatan setoran, poin, dan pengajuan pencairan beserta nomor tujuan yang kamu isi.</li>
        <li>Untuk mitra: nama tempat, alamat, jam buka, dan titik lokasi drop point. Data ini tampil untuk umum di peta setelah disetujui.</li>
      </ul>
      <h2>Untuk apa data dipakai</h2>
      <p>Menjalankan layanan: menampilkan drop point terdekat, mencatat setoran, menghitung poin, dan membayar pencairan. Kami tidak menjual data dan tidak memakainya untuk iklan.</p>
      <h2>Siapa yang bisa melihat</h2>
      <p>Penjaga drop point hanya melihat kode tiket, jumlah liter, dan kondisi minyak, bukan nama atau nomor HP penyetor. Admin Tetesin bisa melihat data akun untuk memeriksa kecurangan dan membayar pencairan.</p>
      <h2>Pihak ketiga</h2>
      <p>Data disimpan di layanan basis data Supabase. Kode masuk dikirim lewat penyedia SMS. Peta memakai ubin OpenStreetMap, yang menerima alamat IP browser saat peta dimuat.</p>
      <h2>Hakmu</h2>
      <p>Kamu bisa mengunduh salinan datamu dan menghapus akun dari halaman Profil. Penghapusan bersifat permanen. Catatan jemput pengepul disimpan untuk keperluan stok dan hanya bisa dihapus lewat admin.</p>
      <h2>Kontak</h2>
      <p>{CONTACT ? <>Pertanyaan soal data: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</> : "Alamat kontak pengelola akan dicantumkan di sini sebelum peluncuran."}</p>
    </LegalShell>
  );
}
