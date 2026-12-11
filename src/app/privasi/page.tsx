import type { Metadata } from "next";
import LegalShell from "@/components/LegalShell";
import { getT } from "@/lib/i18n.server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Kebijakan privasi", "Privacy policy") };
}
const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export default async function Privasi() {
  const { lang } = await getT();
  if (lang === "en") return (
    <LegalShell>
      <h1>Privacy policy</h1>
      <p className="notice">Draft for the pilot phase. It must be reviewed by a lawyer before public launch. The Indonesian version is the one that applies.</p>
      <h2>Data we collect</h2>
      <ul>
        <li>Your phone number, if you sign in with a one-time code.</li>
        <li>Your email address and name from your Google account, if you sign in with Google.</li>
        <li>The nickname you enter.</li>
        <li>The location of your boarding house, only if you mark it on the map.</li>
        <li>Records of deposits, points and cash-out requests, including the destination number you enter.</li>
        <li>For partners: the place name, address, opening hours and drop point location. This is shown publicly on the map once approved.</li>
      </ul>
      <h2>What the data is used for</h2>
      <p>Running the service: showing nearby drop points, recording deposits, calculating points and paying cash-outs. We don&apos;t sell data or use it for ads.</p>
      <h2>Who can see it</h2>
      <p>Drop point attendants only see the ticket code, the litres and the oil condition, not the depositor&apos;s name, email or phone number. Tetesin admins can see account data to check for fraud and to pay cash-outs.</p>
      <h2>Third parties</h2>
      <p>Data is stored with the Supabase database service. Sign-in codes are sent through an SMS provider. Google sign-in is handled by Google. The map uses OpenStreetMap tiles, which receive your browser&apos;s IP address when the map loads.</p>
      <h2>Your rights</h2>
      <p>You can download a copy of your data and delete your account from the Profile page. Deletion is permanent. Collector pickup records are kept for stock purposes and can only be deleted by an admin.</p>
      <h2>Contact</h2>
      <p>{CONTACT ? <>Questions about your data: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</> : "The operator's contact address will be listed here before launch."}</p>
    </LegalShell>
  );
  return (
    <LegalShell>
      <h1>Kebijakan privasi</h1>
      <p className="notice">Draf untuk tahap uji coba. Wajib ditinjau ahli hukum sebelum dipakai untuk umum.</p>
      <h2>Data yang kami kumpulkan</h2>
      <ul>
        <li>Nomor HP, kalau kamu masuk dengan kode sekali pakai.</li>
        <li>Alamat email dan nama dari akun Google, kalau kamu masuk dengan Google.</li>
        <li>Nama panggilan yang kamu isi.</li>
        <li>Titik lokasimu (rumah, kos, atau tempat usaha), hanya kalau kamu menandainya di peta.</li>
        <li>Catatan setoran, poin, dan pengajuan pencairan beserta nomor tujuan yang kamu isi.</li>
        <li>Untuk mitra: nama tempat, alamat, jam buka, dan titik lokasi drop point. Data ini tampil untuk umum di peta setelah disetujui.</li>
      </ul>
      <h2>Untuk apa data dipakai</h2>
      <p>Menjalankan layanan: menampilkan drop point terdekat, mencatat setoran, menghitung poin, dan membayar pencairan. Kami tidak menjual data dan tidak memakainya untuk iklan.</p>
      <h2>Siapa yang bisa melihat</h2>
      <p>Penjaga drop point hanya melihat kode tiket, jumlah liter, dan kondisi minyak, bukan nama, email, atau nomor HP penyetor. Admin Tetesin bisa melihat data akun untuk memeriksa kecurangan dan membayar pencairan.</p>
      <h2>Pihak ketiga</h2>
      <p>Data disimpan di layanan basis data Supabase. Kode masuk dikirim lewat penyedia SMS. Masuk dengan Google diproses oleh Google. Peta memakai ubin OpenStreetMap, yang menerima alamat IP browser saat peta dimuat.</p>
      <h2>Hakmu</h2>
      <p>Kamu bisa mengunduh salinan datamu dan menghapus akun dari halaman Profil. Penghapusan bersifat permanen. Catatan jemput pengepul disimpan untuk keperluan stok dan hanya bisa dihapus lewat admin.</p>
      <h2>Kontak</h2>
      <p>{CONTACT ? <>Pertanyaan soal data: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</> : "Alamat kontak pengelola akan dicantumkan di sini sebelum peluncuran."}</p>
    </LegalShell>
  );
}
