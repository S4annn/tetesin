import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/format";
import { SideNav, TabBar } from "@/components/app/AppNav";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  if (!hasSupabaseEnv()) redirect("/masuk");
  const { user, profile } = await getSession();
  if (!user) redirect("/masuk");
  if (!profile) redirect("/masuk?error=profil");
  const initial = (profile.name || "?").trim().charAt(0).toUpperCase();
  return (
    <>
      <header className="top">
        <Link className="brand" href="/app">Tetesin<b>.</b></Link>
        <Link className="me" href="/profil" aria-label="Profil"><span className="ava">{initial}</span></Link>
      </header>
      <div className="shell">
        <aside className="side" aria-label="Navigasi aplikasi">
          <Link className="brand" href="/app">Tetesin<b>.</b></Link>
          <Link className="me" href="/profil"><span className="ava">{initial}</span><span><b>{profile.name || "Tanpa nama"}</b><br /><span className="muted">{ROLE_LABEL[profile.role]}</span></span></Link>
          <SideNav role={profile.role} />
          <div className="foot"><Link className="nv" href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 19 3 12l7-7 1.4 1.4L6.8 11H21v2H6.8l4.6 4.6z" /></svg>Ke beranda situs</Link></div>
        </aside>
        <main className="main">{children}</main>
      </div>
      <TabBar role={profile.role} />
    </>
  );
}
