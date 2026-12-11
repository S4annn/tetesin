import Link from "next/link";
import { redirect } from "next/navigation";
import { adminOverview, getSession } from "@/lib/auth";
import { labels } from "@/lib/format";
import { SideNav, TabBar } from "@/components/app/AppNav";
import Prefs from "@/components/prefs/Prefs";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { getT } from "@/lib/i18n.server";
import NameGate from "@/components/app/NameGate";
import RoleSync from "@/components/app/RoleSync";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  if (!hasSupabaseEnv()) redirect("/masuk");
  const [{ user, profile }, { lang, t }] = await Promise.all([getSession(), getT()]);
  if (!user) redirect("/masuk");
  if (!profile) redirect("/masuk?error=profil");
  // Admin melihat jumlah antrean yang menunggu di menu. Gagal diam-diam kalau database belum diperbarui.
  let pending = 0;
  if (profile.role === "admin") {
    const { data } = await adminOverview();
    const o = data as Record<string, number> | null;
    if (o) pending = Number(o.drop_points_pending) + Number(o.payouts_pending) + Number(o.roles_pending) + Number(o.deposits_overdue) + Number(o.flags ?? 0);
  }
  const initial = (profile.name || "?").trim().charAt(0).toUpperCase();
  return (
    <>
      <header className="top">
        <Link className="brand" href="/app">Tetesin<b>.</b></Link>
        <Prefs className="topPrefs" />
        <Link className="me" href="/profil" aria-label={t("Profil", "Profile")}><span className="ava">{initial}</span></Link>
      </header>
      <div className="shell">
        <aside className="side" aria-label={t("Navigasi aplikasi", "App navigation")}>
          <Link className="brand" href="/app">Tetesin<b>.</b></Link>
          <Link className="me" href="/profil" title={profile.name || undefined}><span className="ava">{initial}</span><span className="me-t"><b>{profile.name || t("Tanpa nama", "No name")}</b><span className="muted">{labels(lang).role[profile.role]}</span></span></Link>
          <RoleSync />
          <SideNav role={profile.role} badge={pending} />
          <div className="foot">
            <Prefs className="sidePrefs" />
            <Link className="nv" href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 19 3 12l7-7 1.4 1.4L6.8 11H21v2H6.8l4.6 4.6z" /></svg>{t("Ke beranda situs", "Back to the website")}</Link>
          </div>
        </aside>
        <main className="main">
          {!profile.name && <NameGate />}
          {children}
        </main>
      </div>
      <TabBar role={profile.role} />
    </>
  );
}
