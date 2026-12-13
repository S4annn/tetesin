import { Fragment } from "react";
import Link from "next/link";
import LandingNav from "@/components/landing/LandingNav";
import HeroScene from "@/components/landing/HeroScene";
import Finder from "@/components/landing/Finder";
import Reveal from "@/components/landing/Reveal";
import Still from "@/components/landing/Still";
import SiteFooter from "@/components/SiteFooter";
import { WaFloat, WaIcon } from "@/components/landing/WhatsApp";
import { CONTACT_EMAIL, WA_NUMBER, waLink } from "@/lib/contact";
import { pipeSvg, PLACES, JOURNEY } from "@/components/landing/art";
import { loadSettings } from "@/lib/settings.server";
import { split } from "@/lib/settings";
import { rupiah, num } from "@/lib/format";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n.server";
import { loadStats } from "@/lib/stats.server";
import { SERVICE_AREA, PAYOUT_WALLETS } from "@/lib/service";
import MitraCalc from "@/components/landing/MitraCalc";
import { date } from "@/lib/format";

const FEATURES = [
  [["Peta drop point terdekat", "Nearest drop points on a map"], ["Tandai lokasimu (rumah, kos, atau tempat usaha), lihat jarak dan isi jerigen tiap drop point sebelum berangkat.", "Mark your home, boarding house or business and check each drop point's distance and jerrycan level before you head out."],
    '<path d="M14 2a9 9 0 0 0-9 9c0 7 9 15 9 15s9-8 9-15a9 9 0 0 0-9-9z" fill="#d4452b"/><circle cx="14" cy="11" r="3.5" fill="#fff"/>'],
  [["Tiket setor dengan kode QR", "Deposit tickets with a QR code"], ["Buat tiket, tunjukkan QR ke penjaga. Penjaga menimbang dan memindai, lalu poin masuk setelah pengepul menjemput jerigen.", "Create a ticket and show the QR to the attendant. They weigh and scan it, and your points arrive once a collector picks up the jerrycan."],
    '<rect x="3" y="5" width="22" height="18" rx="4" fill="#0b8582"/><path d="M8 14l4 4 8-8" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>'],
  [["Dompet poin", "Points wallet"], ["Cairkan ke DANA, GoPay, OVO, ShopeePay, pulsa, atau voucher warung. Dibayar paling lambat 1×24 jam hari kerja, setiap poin tercatat.", "Cash out to DANA, GoPay, OVO, ShopeePay, phone credit or a shop voucher. Paid within one working day, with every point recorded."],
    '<rect x="3" y="7" width="22" height="16" rx="4" fill="#f0910f"/><rect x="16" y="12" width="9" height="6" rx="2" fill="#3a1d00"/>'],
  [["Daftar jemput pengepul", "Collector pickup list"], ["Drop point diurutkan dari jerigen paling penuh. Catat liter yang diangkut, jerigen kembali kosong.", "Drop points are sorted by the fullest jerrycan. Record the litres picked up and the jerrycan starts empty again."],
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

// "e-wallet" dibungkus nowrap supaya tidak terpotong jadi "e-" dan "wallet" di akhir baris.
const EW = <span className="nb">e-wallet</span>;

export default async function Home() {
  const [{ settings, live }, loggedIn, { lang, t }, stats] = await Promise.all([loadSettings(), isLoggedIn(), getT(), loadStats()]);
  const en = lang === "en";
  const sp = split(settings);
  const start = loggedIn ? "/app" : "/masuk";
  const openApp = t("Buka aplikasi", "Open the app");
  const wallets = PAYOUT_WALLETS.join(", ");
  const perLiterA = sp.depositor;
  const perLiterB = sp.depositor * settings.grade_b_factor;
  const bPct = Math.round(settings.depositor_share * settings.grade_b_factor);
  const priceDate = live && settings.updated_at ? date(settings.updated_at, lang) : null;
  const hasStats = stats && (stats.drop_points > 0 || stats.liters_accepted > 0);
  const words = t(["Setetes", "jelantah,", "jadi", "poin."], ["Every", "drop", "becomes", "points."]);

  return (
    <div id="pLanding">
      <Reveal />
      <LandingNav loggedIn={loggedIn} />
      <main>
        <section className="hero" id="hero">
          <HeroScene />
          <div className="hcopy">
            <p className="pilot in0"><i aria-hidden="true" />{t(`Tahap uji coba · ${SERVICE_AREA}`, `Pilot · ${SERVICE_AREA}`)}</p>
            <h1 className="hh">
              {words.map((w, i) => (
                <Fragment key={w}>{i > 0 && " "}<span className={i === 3 ? "w hl" : "w"} style={{ "--i": i } as React.CSSProperties}>{w}</span></Fragment>
              ))}
            </h1>
            <p className="lead in1">{en
              ? <>Drop off used cooking oil from your home, boarding house or business at a nearby drop point and swap the points for {EW} balance. Collectors pick up when the jerrycan is full.</>
              : <>Setor minyak goreng bekas dari rumah, kos, atau usahamu ke drop point terdekat, tukar poinnya jadi saldo {EW}. Pengepul menjemput saat jerigen penuh.</>}</p>
            <div className="hero-actions row">
              <Link className="btn" href={start}>{loggedIn ? openApp : t("Mulai setor jelantah", "Start depositing oil")}</Link>
              <a className="btn sec" href="#mitra">{t("Jadi mitra", "Become a partner")}</a>
            </div>
          </div>
        </section>
        <Finder settings={settings} live={live} loggedIn={loggedIn} />
        <div className="wrap places">
          <p>{t("Drop point bisa dibuka di", "A drop point can be a")}</p>
          <ul>{PLACES.map((p) => <li key={p.label}><svg viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: p.svg }} />{en ? p.en : p.label}</li>)}</ul>
        </div>

        <div className="wrap"><div className="stats" aria-label={t("Dampak sejauh ini", "Impact so far")}>
          {hasStats ? (
            <>
              <div><b>{num(stats.liters_accepted, 1)} L</b><span>{t("jelantah diterima", "used oil accepted")}</span></div>
              <div><b>{num(stats.drop_points)}</b><span>{t("drop point aktif", "active drop points")}</span></div>
              <div><b>{num(stats.depositors)}</b><span>{t("penyetor", "depositors")}</span></div>
              <div><b>{num(stats.liters_picked, 1)} L</b><span>{t("sudah dijemput pengepul", "picked up by collectors")}</span></div>
            </>
          ) : (
            <div className="stats0">
              <b>{t(`Baru dimulai di ${SERVICE_AREA}.`, `Just getting started in ${SERVICE_AREA}.`)}</b>
              <span>{t("Drop point pertama sedang disiapkan. Punya warung, laundry, atau pos RT? Jadilah salah satu yang pertama.", "The first drop points are being set up. Run a shop, laundry or neighbourhood post? Be one of the first.")}</span>
              <a className="btn sm amb" href="#mitra">{t("Jadi mitra drop point", "Become a drop point partner")}</a>
            </div>
          )}
        </div></div>

        <section className="band" id="masalah"><div className="wrap problem">
          <div>
            <p className="eyebrow">{t("Masalah", "The problem")}</p>
            <h2>{t("Masalahnya ada di wastafel", "The problem starts at the sink")}</h2>
            <p className="big">{t("Satu rumah atau kos punya terlalu sedikit jelantah untuk dijemput pengepul. Akhirnya minyak bekas dituang ke wastafel atau selokan.", "One household has too little used oil for a collector to pick up. So the oil goes down the sink or the drain.")}</p>
            <p>{t("Minyak membeku di pipa, menyumbat saluran, lalu ikut mencemari air. Padahal pengepul membeli jelantah sebagai bahan baku biodiesel. Yang hilang hanya satu hal: titik kumpul di dekat rumah.", "It sets in the pipes, clogs the drains and ends up polluting the water. Yet collectors buy used cooking oil as biodiesel feedstock. Only one thing is missing: a collection point close to home.")}</p>
          </div>
          <div className="pipe"><svg viewBox="0 0 420 260" role="img" aria-label={t("Perbandingan: wastafel tersumbat minyak dan botol jelantah yang dikumpulkan", "Comparison: a sink clogged with oil and a bottle of collected used oil")} dangerouslySetInnerHTML={{ __html: pipeSvg(lang) }} /></div>
        </div></section>

        <section className="band journey" id="cara"><div className="wrap">
          <p className="eyebrow">{t("Cara kerja", "How it works")}</p>
          <h2>{t("Perjalanan sebotol jelantah", "The journey of one bottle of used oil")}</h2>
          <p style={{ maxWidth: "40em" }}>{t("Dari dapur rumah, kos, atau warung sampai jadi bahan bakar, setiap langkah tercatat di aplikasi.", "From the kitchen to fuel, every step is recorded in the app.")}</p>
          <div className="jr">
            {JOURNEY.map((j, i) => (
              <div className="card" key={j.title}>
                <Still k={j.still} className="j3" fallback={<svg viewBox="40 0 180 120" aria-hidden="true" dangerouslySetInnerHTML={{ __html: j.svg }} />} />
                <span className="jstep">{t("Langkah", "Step")} {i + 1}</span>
                <h3>{en ? j.titleEn : j.title}</h3>
                <p className="muted" style={{ margin: 0 }}>{en ? j.textEn : j.text}</p>
              </div>
            ))}
          </div>
          <p className="dest"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c-3.6 4.6-6.5 8.2-6.5 11.6a6.5 6.5 0 0 0 13 0c0-3.4-2.9-7-6.5-11.6z" fill="#f08a00"/><path d="M9 14.5a3 3 0 0 0 3 3" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round"/></svg>{t("Pengepul menjual jelantah yang terkumpul ke pengolah biodiesel, bukan ke penjual minyak curah. Setiap jemputan ditimbang ulang dan difoto supaya alurnya bisa dilacak.", "Collectors sell the oil to biodiesel processors, not to loose cooking-oil sellers. Every pickup is re-weighed and photographed so the trail can be traced.")}</p>
        </div></section>

        <section className="band" id="fitur"><div className="wrap feat">
          <div className="phone" aria-label={t("Contoh tampilan aplikasi", "Example app screen")}><div className="scr">
            <div className="notch" />
            <span className="sample">{t("Contoh tampilan", "Sample screen")}</span>
            <div className="mini am"><div>{t("Saldo poin", "Points balance")}</div><b className="n">980</b><div>{t("setara", "worth")} {rupiah(980 * settings.rupiah_per_point)}</div></div>
            <div className="mini"><b>{t("Drop point terdekat", "Nearest drop point")}</b><br /><span className="muted">{t("Warung contoh, 180 m", "Sample shop, 180 m")}</span><div className="meter"><i style={{ width: "30%" }} /></div></div>
            <div className="mini"><b>TS-4F81A2</b> <span className="tag wait">{t("Menunggu", "Waiting")}</span><br /><span className="muted">{t("1,5 L di laundry contoh", "1.5 L at a sample laundry")}</span></div>
          </div></div>
          <div>
            <p className="eyebrow">{t("Fitur", "Features")}</p>
            <h2>{t("Semua yang dibutuhkan dari dapur sampai truk", "Everything from the kitchen to the truck")}</h2>
            <div className="flist">
              {FEATURES.map(([tt, d, ic]) => (
                <div className="fi" key={tt[0]}>
                  <span className="ic"><svg viewBox="0 0 28 28" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ic }} /></span>
                  <div><h3>{t(tt[0], tt[1])}</h3><p className="muted" style={{ margin: 0 }}>{t(d[0], d[1])}</p></div>
                </div>
              ))}
            </div>
            <div className="row"><Link className="btn" href={start}>{loggedIn ? openApp : t("Daftar gratis", "Sign up free")}</Link></div>
          </div>
        </div></section>

        <section className="band" id="peran"><div className="wrap">
          <p className="eyebrow">{t("Untuk siapa", "Who it's for")}</p>
          <h2>{t("Satu aplikasi, tiga peran", "One app, three roles")}</h2>
          <div className="roles3">
            <div className="card"><Still k="dapur" className="r3" /><h3>{t("Pengguna", "Users")}</h3><p className="muted">{t("Siapa saja: rumah tangga, anak kos, usaha kuliner", "Anyone: households, boarding-house tenants, food businesses")}</p><ul>
              <li>{t("Cari drop point terdekat di peta", "Find the nearest drop point on the map")}</li>
              <li>{t("Buat tiket setor, tunjukkan QR ke penjaga", "Create a deposit ticket and show the QR to the attendant")}</li>
              <li>{t("Poin masuk setelah minyak ditimbang dan dijemput pengepul", "Points arrive once the oil is weighed and picked up")}</li>
              <li>{t("Cairkan poin ke e-wallet, pulsa, atau voucher", "Cash out to an e-wallet, phone credit or a voucher")}</li></ul></div>
            <div className="card"><Still k="warung" className="r3" /><h3>{t("Mitra drop point", "Drop point partners")}</h3><p className="muted">{t("Warung, bank sampah, masjid, pos RT", "Shops, waste banks, mosques, neighbourhood posts")}</p><ul>
              <li>{t("Daftarkan tempat, admin meninjau sebelum tampil di peta", "Register your place; an admin reviews it before it shows on the map")}</li>
              <li>{t("Timbang dan pindai tiket setoran", "Weigh the oil and scan deposit tickets")}</li>
              <li>{t("Tolak minyak yang tercampur air atau sabun", "Reject oil mixed with water or soap")}</li>
              <li>{t(`Dapat bagian ${settings.mitra_share}% dari setiap liter yang diterima`, `Earn ${settings.mitra_share}% of every litre accepted`)}</li></ul></div>
            <div className="card"><Still k="truk" className="r3" /><h3>{t("Pengepul", "Collectors")}</h3><p className="muted">{t("Pembeli jelantah", "Used-oil buyers")}</p><ul>
              <li>{t("Daftar drop point dari jerigen paling penuh", "Drop points listed from the fullest jerrycan")}</li>
              <li>{t("Timbang ulang, foto timbangan, dan catat hasilnya", "Re-weigh, photo the scale and record the result")}</li>
              <li>{t("Riwayat jemput per drop point", "Pickup history per drop point")}</li></ul></div>
          </div>
        </div></section>

        <section className="band" id="mitra" style={{ paddingTop: 0 }}><div className="wrap"><div className="mitra">
          <div>
            <p className="eyebrow">{t("Jadi mitra", "Become a partner")}</p>
            <h2>{t("Warungmu bisa jadi drop point", "Your shop can be a drop point")}</h2>
            <p>{t(`Cukup sediakan satu jerigen dan sedikit tempat. Setiap liter yang kamu terima dan timbang memberi bagian ${settings.mitra_share}% dari harga beli, ditambah warga sekitar yang mampir.`, `All you need is one jerrycan and a little space. Every litre you accept and weigh earns ${settings.mitra_share}% of the buying price, plus neighbours stopping by.`)}</p>
            <ul className="checks">
              <li>{t("Gratis daftar, ditinjau admin sebelum tampil di peta", "Free to join, reviewed by an admin before it shows on the map")}</li>
              <li>{t("Jerigen penuh? Pengepul datang menjemput", "Jerrycan full? A collector comes to pick it up")}</li>
              <li>{t("Semua setoran tercatat dengan foto timbangan", "Every deposit is recorded with a photo of the scale")}</li>
            </ul>
            <div className="row">
              <Link className="btn" href={loggedIn ? "/mitra/daftar" : "/masuk?next=%2Fmitra%2Fdaftar"}>{t("Daftarkan tempatku", "Register my place")}</Link>
              {WA_NUMBER && <a className="btn sec" href={waLink(t("Halo Tetesin, saya mau jadi mitra drop point.", "Hi Tetesin, I'd like to become a drop point partner."))} target="_blank" rel="noopener noreferrer">{t("Tanya dulu", "Ask first")}</a>}
            </div>
          </div>
          <MitraCalc settings={settings} />
        </div></div></section>

        <section className="band"><div className="wrap money">
          <div>
            <p className="eyebrow">{t("Transparan", "Transparent")}</p>
            <h2>{t("Ke mana uang per liter pergi", "Where the money per litre goes")}</h2>
            <p>{t("Harga beli pengepul dibagi tiga. Penyetor dapat bagian terbesar dalam bentuk poin, sisanya untuk penjaga drop point dan ongkos jemput.", "The collector's buying price is split three ways. Depositors get the largest share as points; the rest goes to the drop point and to pickup costs.")}</p>
            <div className="grades">
              <div><span className="tag ok">{t("Sudah disaring", "Strained")}</span><b>{rupiah(perLiterA)}</b><small>{t(`${settings.depositor_share}% dari harga · ${num(perLiterA / settings.rupiah_per_point)} poin per liter`, `${settings.depositor_share}% of the price · ${num(perLiterA / settings.rupiah_per_point)} points per litre`)}</small></div>
              <div><span className="tag wait">{t("Masih ada remah", "Has crumbs")}</span><b>{rupiah(perLiterB)}</b><small>{t(`bagian penyetor × ${num(settings.grade_b_factor * 100)}% = ${bPct}% dari harga · ${num(Math.floor(perLiterB / settings.rupiah_per_point))} poin`, `depositor share × ${num(settings.grade_b_factor * 100)}% = ${bPct}% of the price · ${num(Math.floor(perLiterB / settings.rupiah_per_point))} points`)}</small></div>
            </div>
          </div>
          <div>
            {(() => {
              const parts: [string, number, string][] = [
                [t("Penyetor", "Depositor"), sp.depositor, "linear-gradient(180deg,#ffc35a,#f0910f)"],
                ["Drop point", sp.mitra, "#2b6d69"],
                [t("Jemput dan operasional", "Pickup and running costs"), sp.rest, "#0b8582"],
              ];
              const total = Math.max(1, parts.reduce((a, p) => a + p[1], 0));
              return (
                <>
                  <div className="flowbar" aria-hidden="true">{parts.map(([k, v, c]) => <i key={k} style={{ flex: Math.max(v, 0.0001), background: c }} />)}</div>
                  <ul className="flowkey">{parts.map(([k, v, c]) => (
                    <li key={k}><i style={{ background: c }} /><span>{k}</span><b>{rupiah(v)}</b><small>{Math.round((v / total) * 100)}%</small></li>
                  ))}</ul>
                </>
              );
            })()}
            <p className="muted">
              {live
                ? t(<>Harga beli {rupiah(settings.price_per_liter)} per liter{priceDate && <>, berlaku sejak {priceDate}</>}. 1 poin = {rupiah(settings.rupiah_per_point)}. Kalau harga berubah, setoran yang sudah diterima tetap memakai harga saat ditimbang.</>,
                  <>Buying price {rupiah(settings.price_per_liter)} per litre{priceDate && <>, in effect since {priceDate}</>}. 1 point = {rupiah(settings.rupiah_per_point)}. If the price changes, accepted deposits keep the price from when they were weighed.</>)
                : t(<><span className="tag as">harga contoh</span> {rupiah(settings.price_per_liter)} per liter. Harga asli diatur admin.</>,
                  <><span className="tag as">sample price</span> {rupiah(settings.price_per_liter)} per litre. The real price is set by an admin.</>)}
            </p>
          </div>
        </div></section>

        <section className="band" id="tanya" style={{ paddingTop: 0 }}><div className="wrap faq" style={{ maxWidth: 860 }}>
          <p className="eyebrow">{t("Tanya jawab", "FAQ")}</p>
          <h2>{t("Yang sering ditanyakan", "Common questions")}</h2>
          <details><summary>{t("Di mana Tetesin sudah tersedia?", "Where is Tetesin available?")}</summary><p>{t(`Saat ini Tetesin sedang uji coba di ${SERVICE_AREA}. Drop point yang aktif tampil di peta. Di luar wilayah itu kamu tetap bisa daftar, dan kalau ada warung atau pos RT di dekatmu yang mau jadi drop point, ajak mereka mendaftar.`, `Tetesin is currently piloting in ${SERVICE_AREA}. Active drop points show on the map. Outside that area you can still sign up, and if a shop or neighbourhood post near you wants to be a drop point, invite them to register.`)}</p></details>
          <details><summary>{t("Siapa saja yang bisa ikut?", "Who can join?")}</summary><p>{t("Semua orang. Rumah tangga, anak kos, pedagang gorengan, sampai rumah makan bisa daftar dengan akun yang sama, tanpa memilih jenis pengguna. Kalau ingin jadi mitra drop point atau pengepul, ajukan dari aplikasi dan admin akan meninjaunya.", "Everyone. Households, boarding-house tenants, street-food sellers and restaurants all sign up the same way, with no user type to pick. If you want to run a drop point or collect oil, apply in the app and an admin will review it.")}</p></details>
          <details><summary>{t("Minyak bekas menggoreng ikan atau ayam boleh disetor?", "Can I drop off oil used for frying fish or chicken?")}</summary><p>{t(`Boleh. Yang penting sudah dingin, disaring dari remah, dan tidak tercampur air atau sabun. Minyak yang masih ada remah tetap diterima, tapi bagian penyetornya dikali ${num(settings.grade_b_factor * 100)}%: jadi ${bPct}% dari harga, bukan ${settings.depositor_share}%.`, `Yes. Just make sure it has cooled, is strained of crumbs, and isn't mixed with water or soap. Oil that still has crumbs is still accepted, but the depositor share is multiplied by ${num(settings.grade_b_factor * 100)}%: ${bPct}% of the price instead of ${settings.depositor_share}%.`)}</p></details>
          <details><summary>{t("Berapa minimal dan maksimal setor?", "What are the minimum and maximum amounts?")}</summary><p>{t(`Minimal 0,1 liter per tiket. Supaya adil, satu akun bisa menyetor sampai ${num(settings.max_liters_per_day)} liter per hari dan punya paling banyak ${settings.max_pending_deposits} tiket yang belum diverifikasi.`, `At least 0.1 litre per ticket. To keep it fair, one account can drop off up to ${num(settings.max_liters_per_day)} litres a day and have at most ${settings.max_pending_deposits} unverified tickets.`)}</p></details>
          <details><summary>{t("Kalau jerigen di drop point penuh?", "What if the jerrycan at a drop point is full?")}</summary><p>{t("Peta menandai drop point yang penuh supaya kamu memilih yang lain, dan drop point itu naik ke urutan atas daftar jemput pengepul.", "The map marks full drop points so you can pick another one, and that drop point moves to the top of the collectors' pickup list.")}</p></details>
          <details><summary>{t("Poin bisa ditukar jadi apa?", "What can I swap points for?")}</summary><p>{t(`Saldo ${wallets}, pulsa, atau voucher warung, mulai dari ${num(settings.min_payout_points)} poin (${rupiah(settings.min_payout_points * settings.rupiah_per_point)}). Tim Tetesin memeriksa dan membayar paling lambat 1×24 jam hari kerja setelah diajukan, dan statusnya terlihat di dompet.`, `${wallets} balance, phone credit or a shop voucher, starting from ${num(settings.min_payout_points)} points (${rupiah(settings.min_payout_points * settings.rupiah_per_point)}). The Tetesin team checks and pays within one working day of the request, and you can follow the status in your wallet.`)}</p></details>
          <details><summary>{t("Bagaimana tempat saya jadi drop point?", "How does my place become a drop point?")}</summary><p>{t("Warung, bank sampah, masjid, pos RT, atau tempat lain yang mudah dijangkau warga bisa jadi drop point. Masuk dengan akun Google atau nomor HP, buka menu Jadi mitra, isi alamat dan tandai lokasi di peta. Setelah admin menyetujui, tempatmu tampil di peta dan kamu bisa memverifikasi setoran.", "A shop, waste bank, mosque, neighbourhood post or any place that is easy for neighbours to reach can be a drop point. Sign in with Google or your phone number, open Become a partner, fill in the address and mark the spot on the map. Once an admin approves it, your place appears on the map and you can verify deposits.")}</p></details>
          <details><summary>{t("Kapan poin bisa dicairkan?", "When can I cash out my points?")}</summary><p>{t(`Mitra menimbang dan memfoto timbangan saat menerima setoran. Poin masuk ke dompet setelah pengepul menjemput jerigen dan hasil timbangnya cocok. Poin bisa dicairkan ${num(settings.payout_hold_days ?? 3)} hari setelah masuk, mulai dari ${num(settings.min_payout_points)} poin, dan setiap pencairan diperiksa admin. Aturan ini menjaga supaya tidak ada setoran fiktif.`, `The partner weighs the oil and photographs the scale when accepting it. Points reach your wallet once a collector picks up the jerrycan and the weight matches. You can cash them out ${num(settings.payout_hold_days ?? 3)} days after they arrive, from ${num(settings.min_payout_points)} points, and an admin checks every cash-out. These rules keep fake deposits out.`)}</p></details>
          <details><summary>{t("Jelantahnya dijual ke mana?", "Where does the oil end up?")}</summary><p>{t("Pengepul menjual jelantah ke pengolah biodiesel. Setiap jemputan ditimbang ulang dan difoto, dan hasilnya harus cocok dengan total setoran di drop point. Jelantah tidak dijual kembali sebagai minyak goreng.", "Collectors sell the oil to biodiesel processors. Every pickup is re-weighed and photographed, and the result has to match the total deposits at that drop point. The oil is never resold as cooking oil.")}</p></details>
          <details><summary>{t("Kalau tiket setor tidak jadi dipakai?", "What if I don't use a deposit ticket?")}</summary><p>{t("Tiket yang tidak diverifikasi dalam 3 hari otomatis kedaluwarsa. Tidak ada poin yang berkurang.", "Tickets that aren't verified within 3 days expire automatically. You don't lose any points.")}</p></details>
        </div></section>

        {(WA_NUMBER || CONTACT_EMAIL) && (
          <section className="band" id="kontak" style={{ paddingTop: 0 }}><div className="wrap" style={{ maxWidth: 860 }}><div className="ask">
            <div className="askT">
              <span className="askI" aria-hidden="true"><WaIcon /></span>
              <div>
                <h2>{t("Punya pertanyaan?", "Got a question?")}</h2>
                <p>{t("Tanya soal setor jelantah, jadi mitra drop point, atau pencairan poin. Tim Tetesin membalas langsung lewat WhatsApp.", "Ask about dropping off oil, becoming a drop point partner or cashing out points. The Tetesin team replies on WhatsApp.")}</p>
              </div>
            </div>
            <div className="askB">
              {WA_NUMBER && <a className="btn wa" href={waLink(t("Halo Tetesin, saya mau tanya...", "Hi Tetesin, I have a question..."))} target="_blank" rel="noopener noreferrer"><WaIcon />{t("Chat lewat WhatsApp", "Chat on WhatsApp")}</a>}
              {CONTACT_EMAIL && <a className="btn sec" href={`mailto:${CONTACT_EMAIL}`}>{t("Kirim email", "Send an email")}</a>}
            </div>
          </div></div></section>
        )}

        <section className="band" style={{ paddingTop: 0 }}><div className="wrap"><div className="cta">
          <div><h2>{t("Mulai dari satu botol di dapurmu", "Start with one bottle in your kitchen")}</h2><p style={{ margin: 0 }}>{t("Daftar dengan akun Google atau nomor HP, tandai lokasimu, dan lihat drop point terdekat.", "Sign up with Google or your phone number, mark where you live, and see the nearest drop points.")}</p></div>
          <div className="ctaR"><Still k="jer" className="ctaImg" /><Link className="btn amb" href={start}>{loggedIn ? openApp : t("Daftar sekarang", "Sign up now")}</Link></div>
        </div></div></section>
      </main>
      <SiteFooter />
      <WaFloat />
    </div>
  );
}
