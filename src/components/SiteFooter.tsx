import Link from "next/link";
import { getT } from "@/lib/i18n.server";
import { WA_NUMBER, waLink } from "@/lib/contact";
import { SERVICE_AREA } from "@/lib/service";

export default async function SiteFooter() {
  const { t } = await getT();
  return (
    <footer><div className="wrap fgridx">
      <div className="fbrand">
        <Link className="brand" href="/" style={{ color: "#fff" }}>Tetesin<b style={{ color: "#ffc35a" }}>.</b></Link>
        <p>{t("Dari dapur sampai biodiesel. Setor jelantah ke drop point terdekat, tukar jadi poin.", "From the kitchen to biodiesel. Drop off used oil nearby and swap it for points.")}</p>
        <p className="fpilot"><i aria-hidden="true" />{t(`Tahap uji coba di ${SERVICE_AREA}`, `Pilot in ${SERVICE_AREA}`)}</p>
      </div>
      <nav aria-label={t("Tetesin", "Tetesin")}>
        <h3>{t("Tetesin", "Tetesin")}</h3>
        <Link href="/#cara">{t("Cara kerja", "How it works")}</Link>
        <Link href="/#mitra">{t("Jadi mitra", "Become a partner")}</Link>
        <Link href="/peta">{t("Peta drop point", "Drop point map")}</Link>
        <Link href="/masuk">{t("Masuk", "Sign in")}</Link>
      </nav>
      <nav aria-label={t("Bantuan", "Help")}>
        <h3>{t("Bantuan", "Help")}</h3>
        <Link href="/#tanya">{t("Tanya jawab", "FAQ")}</Link>
        {WA_NUMBER && <a href={waLink(t("Halo Tetesin, saya mau tanya...", "Hi Tetesin, I have a question..."))} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
        <Link href="/privasi">{t("Kebijakan privasi", "Privacy policy")}</Link>
        <Link href="/syarat">{t("Syarat layanan", "Terms of service")}</Link>
      </nav>
    </div>
    <div className="wrap fbase">© {new Date().getFullYear()} Tetesin</div>
    </footer>
  );
}
