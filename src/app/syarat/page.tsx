import type { Metadata } from "next";
import LegalShell from "@/components/LegalShell";
import { getT } from "@/lib/i18n.server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Syarat layanan", "Terms of service") };
}

export default async function Syarat() {
  const { lang } = await getT();
  if (lang === "en") return (
    <LegalShell>
      <h1>Terms of service</h1>
      <p className="notice">Draft for the pilot phase. It must be reviewed by a lawyer before public launch. The Indonesian version is the one that applies.</p>
      <h2>Account</h2>
      <p>One account per person, whether you sign in with a phone number or with Google. You are responsible for activity on your account.</p>
      <h2>Oil you can drop off</h2>
      <p>Used cooking oil that has cooled and isn&apos;t mixed with water, soap or anything else. Drop point attendants may reject deposits that don&apos;t qualify, stating the reason.</p>
      <h2>Points</h2>
      <p>Points are calculated from the attendant&apos;s weighing and the price in effect at verification. Points are not electronic money and can&apos;t be transferred to another account. Points can only be cashed out through the Wallet menu, subject to the minimum shown in the app.</p>
      <h2>Cash-outs</h2>
      <p>Cash-outs are checked and paid by hand. A request may be rejected if there are signs of fraud; the points are then returned to your balance.</p>
      <h2>Fraud</h2>
      <p>Fake deposits, colluding to fake verifications, or several accounts for one person can lead to the account being frozen and points being cancelled.</p>
      <h2>Drop point partners</h2>
      <p>Partners provide the space and the jerrycan, verify deposits honestly, and receive a share of points per litre accepted. Admins may deactivate inactive or problematic drop points.</p>
      <h2>Changes</h2>
      <p>Prices and point rules may change. Changes apply to deposits verified after the change is made.</p>
    </LegalShell>
  );
  return (
    <LegalShell>
      <h1>Syarat layanan</h1>
      <p className="notice">Draf untuk tahap uji coba. Wajib ditinjau ahli hukum sebelum dipakai untuk umum.</p>
      <h2>Akun</h2>
      <p>Satu orang untuk satu akun, baik masuk dengan nomor HP maupun dengan Google. Kamu bertanggung jawab atas aktivitas di akunmu.</p>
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
