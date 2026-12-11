import { Fragment } from "react";
import Link from "next/link";
import LandingNav from "@/components/landing/LandingNav";
import HeroScene from "@/components/landing/HeroScene";
import Finder from "@/components/landing/Finder";
import Reveal from "@/components/landing/Reveal";
import Still from "@/components/landing/Still";
import SiteFooter from "@/components/SiteFooter";
import { PIPE_SVG, PLACES, JOURNEY } from "@/components/landing/art";
import { loadSettings } from "@/lib/settings.server";
import { split } from "@/lib/settings";
import { rupiah, num } from "@/lib/format";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const FEATURES = [
  ["Peta drop point terdekat", "Tandai lokasi kos, lihat jarak dan isi jerigen tiap drop point sebelum berangkat.",
    '<path d="M14 2a9 9 0 0 0-9 9c0 7 9 15 9 15s9-8 9-15a9 9 0 0 0-9-9z" fill="#d4452b"/><circle cx="14" cy="11" r="3.5" fill="#fff"/>'],
  ["Tiket setor dengan kode QR", "Buat tiket, tunjukkan QR ke penjaga. Penjaga menimbang, memindai, dan poin masuk otomatis.",
    '<rect x="3" y="5" width="22" height="18" rx="4" fill="#0b8582"/><path d="M8 14l4 4 8-8" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>'],
  ["Dompet poin", "Ajukan pencairan ke e-wallet, pulsa, atau voucher warung. Setiap poin masuk dan keluar tercatat.",
    '<rect x="3" y="7" width="22" height="16" rx="4" fill="#f0910f"/><rect x="16" y="12" width="9" height="6" rx="2" fill="#3a1d00"/>'],
  ["Daftar jemput pengepul", "Drop point diurutkan dari jerigen paling penuh. Catat liter yang diangkut, jerigen kembali kosong.",
    '<rect x="2" y="8" width="15" height="11" rx="3" fill="#f0910f"/><path d="M17 11h4l4 4v4h-8z" fill="#0b8582"/><circle cx="7" cy="21" r="3" fill="#12302f"/><circle cx="21" cy="21" r="3" fill="#12302f"/>'],
] as const;

async function isLoggedIn() {
  if (!hasSupabaseEnv()) return false;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    return Boolean(data?.claims);
  } catch {
    return false;
  }
}

export default async function Home() {
  const [{ settings, live }, loggedIn] = await Promise.all([loadSettings(), isLoggedIn()]);
  const sp = split(settings);
  const start = loggedIn ? "/app" : "/masuk";

  return (
    <div id="pLanding">
      <Reveal />
      <LandingNav loggedIn={loggedIn} />
      <main>
        <section className="hero" id="hero">
          <HeroScene />
          <div className="hcopy">
            <h1 className="hh">
              {["Setetes", "jelantah,", "jadi", "poin."].map((w, i) => (
                <Fragment key={w}>{i > 0 && " "}<span className={i === 3 ? "w hl" : "w"} style={{ "--i": i } as React.CSSProperties}>{w}</span></Fragment>
              ))}
            </h1>
            <p className="lead in1">Setor minyak goreng bekas ke warung dekat kos, tukar poinnya jadi saldo e-wallet. Pengepul menjemput saat jerigen penuh.</p>
          </div>
        </section>
        <Finder settings={settings} live={live} loggedIn={loggedIn} />
        <div className="wrap places">
          <p>Drop point bisa dibuka di</p>
          <ul>{PLACES.map((p) => <li key={p.label}><svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: p.svg }} />{p.label}</li>)}</ul>
        </div>

        <section className="band" id="masalah"><div className="wrap problem">
          <div>
            <h2>Masalahnya ada di wastafel kos</h2>
            <p className="big">Satu kos punya terlalu sedikit jelantah untuk dijemput pengepul. Akhirnya minyak bekas dituang ke wastafel.</p>
            <p>Minyak membeku di pipa, menyumbat saluran kos, lalu ikut mencemari air. Padahal pengepul membeli jelantah sebagai bahan baku biodiesel. Yang hilang hanya satu hal: titik kumpul di dekat kos.</p>
          </div>
          <div className="pipe"><svg viewBox="0 0 420 260" role="img" aria-label="Perbandingan: wastafel tersumbat minyak dan botol jelantah yang dikumpulkan" dangerouslySetInnerHTML={{ __html: PIPE_SVG }} /></div>
        </div></section>

        <section className="band journey" id="cara"><div className="wrap">
          <h2>Perjalanan sebotol jelantah</h2>
          <p style={{ maxWidth: "40em" }}>Dari dapur kos sampai jadi bahan bakar, setiap langkah tercatat di aplikasi.</p>
          <div className="jr">
            {JOURNEY.map((j, i) => (
              <div className="card" key={j.title}>
                <Still k={j.still} className="j3" fallback={<svg viewBox="40 0 180 120" aria-hidden="true" dangerouslySetInnerHTML={{ __html: j.svg }} />} />
                <span className="jstep">Langkah {i + 1}</span>
                <h3>{j.title}</h3>
                <p className="muted" style={{ margin: 0 }}>{j.text}</p>
              </div>
            ))}
          </div>
        </div></section>

        <section className="band" id="fitur"><div className="wrap feat">
          <div className="phone" aria-label="Contoh tampilan aplikasi"><div className="scr">
            <div className="notch" />
            <div className="mini am"><div>Saldo poin</div><b className="n">980</b><div>setara {rupiah(980 * settings.rupiah_per_point)}</div></div>
            <div className="mini"><b>Drop point terdekat</b><br /><span className="muted">Warung contoh, 180 m</span><div className="meter"><i style={{ width: "30%" }} /></div></div>
            <div className="mini"><b>TS-4F81A2</b> <span className="tag wait">Menunggu</span><br /><span className="muted">1,5 L di laundry contoh</span></div>
            <p className="muted" style={{ textAlign: "center", margin: "6px 0 0" }}>Tampilan contoh</p>
          </div></div>
          <div>
            <h2>Semua yang dibutuhkan dari dapur sampai truk</h2>
            <div className="flist">
              {FEATURES.map(([t, d, ic]) => (
                <div className="fi" key={t}>
                  <span className="ic"><svg viewBox="0 0 28 28" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ic }} /></span>
                  <div><h3>{t}</h3><p className="muted" style={{ margin: 0 }}>{d}</p></div>
                </div>
              ))}
            </div>
            <div className="row"><Link className="btn" href={start}>{loggedIn ? "Buka aplikasi" : "Daftar dengan nomor HP"}</Link></div>
          </div>
        </div></section>

        <section className="band" id="peran"><div className="wrap">
          <h2>Satu aplikasi, tiga peran</h2>
          <div className="roles3">
            <div className="card"><Still k="dapur" className="r3" /><h3>Anak kos</h3><p className="muted">Penyetor</p><ul><li>Cari drop point terdekat dari kos di peta</li><li>Buat tiket setor, tunjukkan QR ke penjaga</li><li>Poin masuk setelah minyak ditimbang</li><li>Cairkan poin ke e-wallet, pulsa, atau voucher</li></ul></div>
            <div className="card"><Still k="warung" className="r3" /><h3>Mitra drop point</h3><p className="muted">Warung, laundry, pos satpam</p><ul><li>Daftarkan tempat, admin meninjau sebelum tampil di peta</li><li>Timbang dan pindai tiket setoran</li><li>Tolak minyak yang tercampur air atau sabun</li><li>Dapat bagian {settings.mitra_share}% dari setiap liter yang diterima</li></ul></div>
            <div className="card"><Still k="truk" className="r3" /><h3>Pengepul</h3><p className="muted">Pembeli jelantah</p><ul><li>Daftar drop point dari jerigen paling penuh</li><li>Catat liter yang diangkut</li><li>Riwayat jemput per drop point</li></ul></div>
          </div>
        </div></section>

        <section className="band"><div className="wrap money">
          <div><h2>Ke mana uang per liter pergi</h2><p>Harga beli pengepul dibagi tiga. Penyetor dapat bagian terbesar dalam bentuk poin, sisanya untuk penjaga drop point dan ongkos jemput.</p></div>
          <div>
            <div className="flow">
              <div style={{ flex: sp.depositor, background: "linear-gradient(180deg,#ffc35a,#f0910f)", color: "#3a1d00" }}>Penyetor {rupiah(sp.depositor)}</div>
              <div style={{ flex: sp.mitra, background: "#12302f", color: "#fff" }}>Drop point {rupiah(sp.mitra)}</div>
              <div style={{ flex: sp.rest, background: "#0b8582", color: "#fff" }}>Jemput {rupiah(sp.rest)}</div>
            </div>
            <p className="muted">
              {live
                ? <>Harga beli saat ini {rupiah(settings.price_per_liter)} per liter. 1 poin = {rupiah(settings.rupiah_per_point)}.</>
                : <><span className="tag as">harga contoh</span> {rupiah(settings.price_per_liter)} per liter. Harga asli diatur admin.</>}
            </p>
          </div>
        </div></section>

        <section className="band" id="tanya" style={{ paddingTop: 0 }}><div className="wrap faq" style={{ maxWidth: 860 }}>
          <h2>Tanya jawab</h2>
          <details><summary>Minyak bekas menggoreng ikan atau ayam boleh disetor?</summary><p>Boleh. Yang penting sudah dingin, disaring dari remah, dan tidak tercampur air atau sabun. Minyak yang masih ada remah tetap diterima dengan poin {num(settings.grade_b_factor * 100)}%.</p></details>
          <details><summary>Berapa minimal dan maksimal setor?</summary><p>Minimal 0,1 liter per tiket. Supaya adil, satu akun bisa menyetor sampai {num(settings.max_liters_per_day)} liter per hari dan punya paling banyak {settings.max_pending_deposits} tiket yang belum diverifikasi.</p></details>
          <details><summary>Kalau jerigen di drop point penuh?</summary><p>Peta menandai drop point yang penuh supaya kamu memilih yang lain, dan drop point itu naik ke urutan atas daftar jemput pengepul.</p></details>
          <details><summary>Poin bisa ditukar jadi apa?</summary><p>Saldo e-wallet, pulsa, atau voucher warung, mulai dari {num(settings.min_payout_points)} poin. Pencairan diperiksa dan dibayar manual oleh tim Tetesin, statusnya terlihat di dompet.</p></details>
          <details><summary>Bagaimana warung saya jadi drop point?</summary><p>Masuk dengan nomor HP, buka menu Jadi mitra, isi alamat dan tandai lokasi di peta. Setelah admin menyetujui, warungmu tampil di peta dan kamu bisa memverifikasi setoran.</p></details>
          <details><summary>Kalau tiket setor tidak jadi dipakai?</summary><p>Tiket yang tidak diverifikasi dalam 3 hari otomatis kedaluwarsa. Tidak ada poin yang berkurang.</p></details>
        </div></section>

        <section className="band" style={{ paddingTop: 0 }}><div className="wrap"><div className="cta">
          <div><h2>Mulai dari satu botol di dapur kosmu</h2><p style={{ margin: 0 }}>Daftar dengan nomor HP, tandai lokasi kos, dan lihat drop point terdekat.</p></div>
          <div className="ctaR"><Still k="jer" className="ctaImg" /><Link className="btn amb" href={start}>{loggedIn ? "Buka aplikasi" : "Daftar sekarang"}</Link></div>
        </div></div></section>
      </main>
      <SiteFooter />
    </div>
  );
}
