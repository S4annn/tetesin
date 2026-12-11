import Link from "next/link";
import SiteFooter from "./SiteFooter";
import Prefs from "./prefs/Prefs";
import { getT } from "@/lib/i18n.server";

export default async function LegalShell({ children }: { children: React.ReactNode }) {
  const { t } = await getT();
  return (
    <>
      <header className="lnav"><div className="wrap">
        <Link className="brand" href="/">Tetesin<b>.</b></Link>
        <Prefs className="navPrefs" />
        <Link className="btn sm" href="/masuk">{t("Masuk", "Sign in")}</Link>
      </div></header>
      <main className="legal">{children}</main>
      <SiteFooter />
    </>
  );
}
