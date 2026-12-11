import Link from "next/link";
import { getT } from "@/lib/i18n.server";

export default async function SiteFooter() {
  const { t } = await getT();
  return (
    <footer><div className="wrap">
      <div><Link className="brand" href="/" style={{ color: "#fff" }}>Tetesin<b style={{ color: "#ffc35a" }}>.</b></Link><p>{t("Dari dapur kos sampai biodiesel.", "From the kitchen to biodiesel.")}</p></div>
      <p style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
        <Link href="/#cara">{t("Cara kerja", "How it works")}</Link><Link href="/mitra/daftar">{t("Jadi mitra", "Become a partner")}</Link><Link href="/privasi">{t("Kebijakan privasi", "Privacy policy")}</Link><Link href="/syarat">{t("Syarat layanan", "Terms of service")}</Link><Link href="/masuk">{t("Masuk", "Sign in")}</Link>
      </p>
      <p style={{ maxWidth: "28em", fontSize: 14 }}>{t("Tahap uji coba. Hubungi pengelola lewat halaman kebijakan privasi untuk pertanyaan data.", "Pilot phase. For questions about your data, contact the operator through the privacy policy page.")}</p>
    </div></footer>
  );
}
