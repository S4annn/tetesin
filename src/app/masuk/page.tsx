import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "./LoginForm";
import Prefs from "@/components/prefs/Prefs";
import { hasSupabaseEnv, loginMethods, safeNext } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n.server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Masuk", "Sign in") };
}

export default async function MasukPage({ searchParams }: PageProps<"/masuk">) {
  const sp = await searchParams;
  const { t } = await getT();
  const next = safeNext(sp.next);
  const configured = hasSupabaseEnv();
  if (configured) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims) redirect(next);
  }
  return (
    <div className="auth">
      <div className="authPrefs">
        <Link className="backHome" href="/">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 19 3 12l7-7 1.4 1.4L6.8 11H21v2H6.8l4.6 4.6z" /></svg>
          <span>{t("Kembali ke beranda", "Back to home")}</span>
        </Link>
        <Prefs />
      </div>
      <div className="art">
        <div className="artTop"><Link className="brand" href="/">Tetesin<b>.</b></Link></div>
        <svg className="jer" viewBox="0 0 120 150" aria-hidden="true">
          <rect x="44" y="4" width="26" height="16" rx="5" fill="#0b8582" />
          <path d="M30 22h60v16q20 10 20 32v62q0 12-12 12H22q-12 0-12-12V70q0-22 20-32z" fill="#eaf7f5" stroke="#0b6d6b" strokeWidth="5" />
          <path d="M15 84h90v46q0 8-8 8H23q-8 0-8-8z" fill="#f0910f" />
          <rect x="22" y="46" width="10" height="80" rx="5" fill="#fff" opacity=".7" />
        </svg>
        <p className="muted" style={{ margin: 0 }}>{t("Satu botol dari tiap dapur, satu jerigen di tiap gang.", "One bottle from every kitchen, one jerrycan on every street.")}</p>
      </div>
      <div className="form"><div className="card">
        {sp.error === "profil" && <div className="err" role="alert">{t("Profil akunmu belum siap. Coba masuk lagi beberapa saat lagi.", "Your account profile isn't ready yet. Try signing in again in a moment.")}</div>}
        {sp.error === "google" && <div className="err" role="alert">{t("Masuk dengan Google belum berhasil. Coba lagi.", "Signing in with Google didn't work. Please try again.")}</div>}
        {configured ? <LoginForm next={next} methods={loginMethods()} /> : (
          <>
            <h2 style={{ fontSize: 30 }}>{t("Masuk atau daftar", "Sign in or sign up")}</h2>
            <div className="err" role="alert">{t("Server ini belum tersambung ke database, jadi belum bisa masuk. Pengelola perlu mengisi kunci Supabase.", "This server isn't connected to the database yet, so sign-in isn't available. The site owner needs to add the Supabase keys.")}</div>
            <div className="row"><Link className="btn sec" href="/">{t("Kembali ke beranda", "Back to home")}</Link></div>
          </>
        )}
      </div></div>
    </div>
  );
}
