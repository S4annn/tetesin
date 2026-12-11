import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "./LoginForm";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Masuk" };

// Hanya izinkan tujuan di dalam situs ini, supaya tautan masuk tidak bisa dipakai mengalihkan ke situs lain.
function safeNext(v: string | string[] | undefined) {
  const s = Array.isArray(v) ? v[0] : v;
  return s && s.startsWith("/") && !s.startsWith("//") ? s : "/app";
}

export default async function MasukPage({ searchParams }: PageProps<"/masuk">) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const configured = hasSupabaseEnv();
  if (configured) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims) redirect(next);
  }
  return (
    <div className="auth">
      <div className="art">
        <Link className="brand" href="/">Tetesin<b>.</b></Link>
        <svg className="jer" viewBox="0 0 120 150" aria-hidden="true">
          <rect x="44" y="4" width="26" height="16" rx="5" fill="#0b8582" />
          <path d="M30 22h60v16q20 10 20 32v62q0 12-12 12H22q-12 0-12-12V70q0-22 20-32z" fill="#eaf7f5" stroke="#0b6d6b" strokeWidth="5" />
          <path d="M15 84h90v46q0 8-8 8H23q-8 0-8-8z" fill="#f0910f" />
          <rect x="22" y="46" width="10" height="80" rx="5" fill="#fff" opacity=".7" />
        </svg>
        <p className="muted" style={{ margin: 0 }}>Satu botol dari tiap kos, satu jerigen di tiap gang.</p>
      </div>
      <div className="form"><div className="card">
        {sp.error === "profil" && <div className="err" role="alert">Profil akunmu belum siap. Coba masuk lagi beberapa saat lagi.</div>}
        {configured ? <LoginForm next={next} /> : (
          <>
            <h2 style={{ fontSize: 30 }}>Masuk atau daftar</h2>
            <div className="err" role="alert">Server ini belum tersambung ke database, jadi belum bisa masuk. Pengelola perlu mengisi kunci Supabase.</div>
            <div className="row"><Link className="btn sec" href="/">Kembali ke beranda</Link></div>
          </>
        )}
      </div></div>
    </div>
  );
}
