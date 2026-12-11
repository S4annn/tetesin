import Link from "next/link";
import { getT } from "@/lib/i18n.server";

export default async function NotFound() {
  const { t } = await getT();
  return (
    <main className="legal" style={{ textAlign: "center" }}>
      <h1>{t("Halaman tidak ditemukan", "Page not found")}</h1>
      <p className="muted">{t("Tautannya mungkin salah ketik, atau tiket ini bukan milikmu.", "The link may have a typo, or this ticket isn't yours.")}</p>
      <div className="row" style={{ justifyContent: "center" }}><Link className="btn" href="/">{t("Ke beranda", "Go home")}</Link><Link className="btn sec" href="/app">{t("Buka aplikasi", "Open the app")}</Link></div>
    </main>
  );
}
