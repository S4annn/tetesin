import type { Metadata } from "next";
import { WA_NUMBER, waLink } from "@/lib/contact";
import { getT } from "@/lib/i18n.server";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { myWallet } from "@/lib/data";
import { loadSettings } from "@/lib/settings.server";
import { date, dateTime, DP_TAG, labels, liters, num, rupiah, STATUS_TAG } from "@/lib/format";
import type { AdminOverview, Deposit, DropPoint } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Beranda", "Home") };
}

type Row = Deposit & { drop_points: Pick<DropPoint, "name"> | null };
type Mine = Pick<DropPoint, "id" | "name" | "status" | "fill_liters" | "capacity_liters" | "review_note">;

const P = {
  drop: "M12 2.5c-3.6 4.6-6.5 8.3-6.5 11.8a6.5 6.5 0 0 0 13 0c0-3.5-2.9-7.2-6.5-11.8z",
  map: "M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z",
  wallet: "M3 6a2 2 0 0 1 2-2h13v3h1a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm13 6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z",
  shop: "M3 9l2-5h14l2 5zM4 10h16v10h-6v-6h-4v6H4z",
  scan: "M4 4h7v7H4zm2 2v3h3V6zm7-2h7v7h-7zm2 2v3h3V6zM4 13h7v7H4zm2 2v3h3v-3zm9-2h2v3h3v2h-3v2h-2v-2h-2v-2h2z",
  truck: "M2 7h12v9H2zm12 3h4l4 4v2h-8zM6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  shield: "M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5zm-1 14-4-4 1.4-1.4L11 13.2l4.6-4.6L17 10z",
  ticket: "M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4zm7 0v2h2V7zm0 4v2h2v-2zm0 4v2h2v-2z",
  arrow: "m9 6 6 6-6 6-1.4-1.4 4.6-4.6-4.6-4.6z",
};
const Ic = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

type T = (id: string, en: string) => string;
const FLOW_TITLE = (role: string, t: T) =>
  role === "admin" ? t("Tugas admin", "Admin duties") : role === "mitra" ? t("Alur kerja mitra", "Partner workflow")
    : role === "pengepul" ? t("Alur kerja pengepul", "Collector workflow") : t("Cara dapat poin", "How to earn points");

// Alur kerja tiap peran, supaya setiap orang tahu langkah berikutnya.
function flowSteps(role: string, t: T, min: number, live: boolean): [string, string?][] {
  if (role === "admin") return [
    [t("Setujui drop point baru dan calon pengepul.", "Approve new drop points and collectors."), "/admin?tab=mitra"],
    [t("Periksa pencairan poin, lalu tandai sudah dibayar.", "Check cash-out requests, then mark them paid."), "/admin?tab=cair"],
    [t("Cek tanda kecurangan dan jemputan yang selisih.", "Review fraud flags and mismatched pickups."), "/admin?tab=curang"],
    [t("Pantau laporan keuangan dan atur harga.", "Watch the finance report and set prices."), "/admin?tab=keuangan"],
  ];
  if (role === "pengepul") return [
    [t("Buka daftar jemput, mulai dari jerigen paling penuh.", "Open the pickup list, starting with the fullest jerrycan."), "/pengepul"],
    [t("Angkut seluruh jerigen dan timbang ulang.", "Take the whole jerrycan and re-weigh it.")],
    [t("Foto timbangan dan catat hasilnya. Kalau cocok, poin penyetor cair.", "Photo the scale and record the result. If it matches, depositors get their points.")],
  ];
  if (role === "mitra") return [
    [t("Minta kode tiket dari penyetor.", "Ask the depositor for their ticket code."), "/mitra"],
    [t("Timbang minyaknya, foto angka di timbangan, lalu terima tiket.", "Weigh the oil, photo the scale reading, then accept the ticket.")],
    [t("Tuang ke jerigen dan simpan sampai pengepul datang.", "Pour it into the jerrycan and keep it until the collector comes.")],
    [t("Bagian mitra cair setelah pengepul menjemput.", "Your partner share arrives after the collector's pickup."), "/dompet"],
  ];
  return [
    [t("Tampung minyak bekas gorengan di botol.", "Collect used frying oil in a bottle.")],
    [t("Buat tiket setor dan bawa ke drop point terdekat.", "Make a deposit ticket and take it to the nearest drop point."), "/setor"],
    live
      ? [t("Mitra menimbang. Poin masuk setelah pengepul menjemput jerigen.", "The partner weighs it. Points arrive once the collector picks up the jerrycan.")]
      : [t("Mitra menimbang, poin masuk.", "The partner weighs it and points arrive.")],
    [t(`Cairkan poin mulai ${num(min)} poin.`, `Cash out from ${num(min)} points.`), "/dompet"],
  ];
}

export default async function Dashboard() {
  const { supabase, profile, user } = await requireProfile("/app");
  const { lang, t } = await getT();
  const L = labels(lang);
  const isAdmin = profile.role === "admin";
  const ownsPoints = profile.role === "mitra" || isAdmin;
  const [w, { settings }, deps, done, mine, ov] = await Promise.all([
    myWallet(supabase),
    loadSettings(),
    supabase.from("deposits").select("*, drop_points(name)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
    supabase.from("deposits").select("liters_verified", { count: "exact" }).eq("user_id", user.id).eq("status", "diterima").limit(1000),
    ownsPoints ? supabase.from("drop_points").select("*").eq("owner_id", user.id) : Promise.resolve({ data: [] as Mine[], error: null }),
    isAdmin ? supabase.rpc("admin_overview") : Promise.resolve({ data: null, error: null }),
  ]);
  const rows = (deps.data ?? []) as Row[];
  const totalL = ((done.data ?? []) as { liters_verified: number | null }[]).reduce((a, r) => a + Number(r.liters_verified ?? 0), 0);
  const tickets = done.count ?? 0;
  const impactComplete = !done.error && tickets <= (done.data?.length ?? 0);
  const milestones = [1, 5, 10, 25, 50, 100];
  const nextMilestone = milestones.find((m) => m > totalL);
  const now = new Date().toISOString();
  const active = rows.find((r) => r.status === "menunggu" && r.expires_at > now);
  const owned = (mine.data ?? []) as Mine[];
  const o = (ov.error ? null : ov.data) as AdminOverview | null;
  const adminWaiting = o ? Number(o.drop_points_pending) + Number(o.payouts_pending) + Number(o.roles_pending) + Number(o.deposits_overdue) + Number(o.flags ?? 0) : 0;
  const points = w.balance;
  const ready = w.available;

  const min = settings.min_payout_points;
  const pct = Math.min(100, min > 0 ? (ready / min) * 100 : 100);
  const canDeposit = profile.role !== "pengepul";
  const first = (profile.name || "").split(" ")[0];
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date()));
  const greet = hour < 11 ? t("Selamat pagi", "Good morning") : hour < 15 ? t("Selamat siang", "Good afternoon") : hour < 18 ? t("Selamat sore", "Good afternoon") : t("Selamat malam", "Good evening");

  // Menu cepat menyesuaikan peran: pengguna, mitra, pengepul, admin.
  const actions: { href: string; d: string; c: string; title: string; sub: string; n?: number }[] = [
    ...(canDeposit ? [{ href: "/setor", d: P.drop, c: "amb", title: t("Setor jelantah", "Deposit oil"), sub: t("Buat tiket, bawa ke drop point", "Make a ticket, take it to a drop point") }] : []),
    { href: "/peta", d: P.map, c: "tl", title: t("Peta drop point", "Drop point map"), sub: t("Cari yang terdekat dan masih muat", "Find the nearest one with space") },
    { href: "/dompet", d: P.wallet, c: "ind", title: t("Dompet", "Wallet"), sub: t("Cairkan poin ke e-wallet atau pulsa", "Cash out to e-wallet or phone credit") },
    ...(profile.role === "mitra" || isAdmin ? [{ href: "/mitra", d: P.scan, c: "gr", title: t("Verifikasi setoran", "Verify deposits"), sub: t("Timbang dan terima tiket", "Weigh and accept tickets") }] : []),
    ...(profile.role === "pengepul" || isAdmin ? [{ href: "/pengepul", d: P.truck, c: "pp", title: t("Jemput jerigen", "Collect jerrycans"), sub: t("Lihat drop point yang hampir penuh", "See drop points that are nearly full") }] : []),
    ...(profile.role === "kos" ? [{ href: "/mitra/daftar", d: P.shop, c: "gr", title: t("Jadi mitra", "Become a partner"), sub: t("Punya warung atau bank sampah? Jadikan drop point", "Run a shop or waste bank? Make it a drop point") }] : []),
    ...(isAdmin ? [{ href: "/admin", d: P.shield, c: "co", title: "Admin", sub: adminWaiting ? t(`${adminWaiting} menunggu persetujuan`, `${adminWaiting} waiting for approval`) : t("Tidak ada yang menunggu", "Nothing waiting"), n: adminWaiting }] : []),
  ];

  return (
    <div className="dash">
      <header className="dhead">
        <div>
          <p className="eyebrow">{greet}{first ? `, ${first}` : ""}</p>
          <h1>{t("Ringkasan hari ini", "Today at a glance")}</h1>
        </div>
        <span className="dchip">{date(now, lang)}</span>
      </header>

      {profile.kos_lat == null && profile.role === "kos" && (
        <div className="dnote"><Ic d={P.map} /><span>{t("Tandai lokasimu (rumah, kos, atau tempat usaha) supaya drop point terdekat muncul paling atas.", "Mark where you live so the nearest drop points show first.")}</span><Link className="btn sm" href="/peta">{t("Tandai di peta", "Mark on map")}</Link></div>
      )}

      <section className="dtop">
        <div className="dbal">
          <div className="dbal-in">
            <p className="lbl">{t("Saldo poin", "Points balance")}</p>
            <div className="amt">{num(points)}<small>{t("poin", "pts")}</small></div>
            <p className="worth">{t("setara", "worth")} <b>{rupiah(points * settings.rupiah_per_point)}</b></p>
            <div className="dprog" role="progressbar" aria-valuemin={0} aria-valuemax={min} aria-valuenow={Math.min(ready, min)} aria-label={t("Menuju batas minimal pencairan", "Towards the minimum cash-out")}>
              <i style={{ width: `${pct}%` }} />
            </div>
            <p className="hint">{ready >= min ? t(`${num(ready)} poin sudah bisa dicairkan.`, `${num(ready)} points are ready to cash out.`) : t(`${num(min - ready)} poin lagi untuk bisa dicairkan (minimal ${num(min)}).`, `${num(min - ready)} more points before you can cash out (minimum ${num(min)}).`)}
              {w.pending > 0 && <> {t(`${num(w.pending)} poin menunggu pengepul menjemput jerigen.`, `${num(w.pending)} points are waiting for the collector's pickup.`)}</>}</p>
            <div className="row">
              {canDeposit && <Link className="btn dk" href="/setor">{t("Setor jelantah", "Deposit oil")}</Link>}
              <Link className="btn gh" href="/dompet">{t("Cairkan poin", "Cash out")}</Link>
            </div>
          </div>
          <svg className="dbal-art" viewBox="0 0 120 150" aria-hidden="true">
            <path d="M60 6C40 34 18 60 18 90a42 42 0 0 0 84 0C102 60 80 34 60 6z" fill="#fff" opacity=".28" />
            <path d="M60 30C46 50 32 68 32 90a28 28 0 0 0 56 0c0-22-14-40-28-60z" fill="#fff" opacity=".3" />
            <circle cx="48" cy="84" r="7" fill="#fff" opacity=".75" />
          </svg>
        </div>

        <div className="dimpact">
          <p className="lbl">{t("Dampakmu", "Your impact")}</p>
          <div className="dfigs">
            <div><b>{done.error ? "—" : `${impactComplete ? "" : "≥ "}${liters(totalL)}`}</b><span>{t("jelantah diterima mitra", "used oil accepted by partners")}</span></div>
            <div><b>{done.error ? "—" : num(tickets)}</b><span>{t("setoran diterima", "deposits accepted")}</span></div>
            <div><b>{rupiah(points * settings.rupiah_per_point)}</b><span>{t("nilai saldo poin saat ini", "current points balance value")}</span></div>
          </div>
        </div>
      </section>

      {!done.error && canDeposit && (
        <section className="card impact-milestone" aria-labelledby="milestone-title">
          <p className="eyebrow">{t("Langkah kecil, dampak nyata", "Small steps, real impact")}</p>
          <h2 id="milestone-title" className="dsec">{t("Pencapaian jelantahmu", "Your oil milestones")}</h2>
          <div className="milestone-grid">
            {milestones.map((m) => <div key={m} className={totalL >= m ? "milestone earned" : "milestone"}><b>{m} L</b><span>{totalL >= m ? t("Tercapai", "Achieved") : t("Target", "Goal")}</span></div>)}
          </div>
          <p className="muted">{nextMilestone ? t(`Target berikutnya: ${nextMilestone} liter.`, `Next milestone: ${nextMilestone} litres.`) : t("Semua target tercapai!", "All milestones achieved!")}</p>
          <p className="muted">{t("Pencapaian berdasarkan setoran diterima; tidak menambah saldo poin.", "Milestones are based on accepted deposits and do not add points.")}</p>
        </section>
      )}
      {canDeposit && WA_NUMBER && (
        <section className="card">
          <h2 className="dsec">{t("Punya jelantah usaha?", "Have business cooking oil?")}</h2>
          <p>{t("Konsultasikan jumlah minyak dan lokasi untuk mengetahui kemungkinan penjemputan. Jadwal dan biaya dikonfirmasi oleh tim.", "Discuss your volume and location to check pickup availability. Our team confirms timing and fees.")}</p>
          <a className="btn sec" href={waLink(t("Halo Tetesin, saya ingin bertanya tentang penjemputan jelantah usaha.", "Hi Tetesin, I'd like to ask about business oil pickup."))} target="_blank" rel="noopener noreferrer">{t("Tanya penjemputan", "Ask about pickup")}</a>
        </section>
      )}

      {active && (
        <Link className="dticket" href={`/tiket/${active.code}`}>
          <span className="ti"><Ic d={P.ticket} /></span>
          <span><b>{t("Tiket aktif", "Active ticket")} <span className="mono">{active.code}</span></b><br />
            <span className="muted">{liters(Number(active.liters_claimed))} {t("ke", "to")} {active.drop_points?.name ?? "drop point"} · {t("berlaku sampai", "valid until")} {dateTime(active.expires_at, lang)}</span></span>
          <Ic d={P.arrow} />
        </Link>
      )}

      <section aria-labelledby="qa">
        <h2 id="qa" className="dsec">{t("Mau ngapain?", "What's next?")}</h2>
        <div className="qgrid">
          {actions.map((a) => (
            <Link key={a.href} className={`qa ${a.c}`} href={a.href}>
              <span className="qi"><Ic d={a.d} />{a.n ? <em>{a.n}</em> : null}</span>
              <b>{a.title}</b>
              <span className="qs">{a.sub}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="dgrid">
        <div className="card">
          <div className="dcard-h"><h2 className="dsec">{t("Setoran terakhir", "Recent deposits")}</h2>{rows.length > 0 && <Link className="lnk" href="/dompet">{t("Riwayat poin", "Points history")}</Link>}</div>
          {deps.error ? <div className="err" role="alert">{t("Riwayat setoran gagal dimuat. Muat ulang halaman.", "Couldn't load your deposits. Reload the page.")}</div>
            : rows.length === 0 ? (
              <div className="dempty">
                <svg viewBox="0 0 64 80" aria-hidden="true"><rect x="22" y="4" width="20" height="10" rx="3" /><path d="M18 18h28a6 6 0 0 1 6 6v46a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6V24a6 6 0 0 1 6-6z" opacity=".35" /><path d="M12 48h40v22a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6z" /></svg>
                <b>{t("Belum ada setoran", "No deposits yet")}</b>
                <span>{t("Kumpulkan minyak bekas gorengan di botol. Kalau sudah terisi, buat tiket setor pertamamu.", "Collect used frying oil in a bottle. Once it's full, make your first deposit ticket.")}</span>
                {canDeposit && <Link className="btn sm" href="/setor">{t("Buat tiket setor", "Make a deposit ticket")}</Link>}
              </div>
            ) : (
              <ul className="dlist">{rows.map((r) => (
                <li key={r.id}>
                  <Link href={`/tiket/${r.code}`}>
                    <span className={`gr g${r.grade_verified ?? r.grade_claimed}`}>{r.grade_verified ?? r.grade_claimed}</span>
                    <span className="dl-m"><b className="mono">{r.code}</b><span className="muted">{liters(Number(r.liters_verified ?? r.liters_claimed))} · {r.drop_points?.name ?? "drop point"} · {dateTime(r.created_at, lang)}</span></span>
                    <span className="dl-r">{r.points ? <b className={r.points_state === "tertahan" ? "held" : r.points_state === "hangus" ? "lost" : "plus"} title={r.points_state === "tertahan" ? t("Menunggu jemput pengepul", "Waiting for the collector's pickup") : undefined}>+{num(r.points)}</b> : null}<span className={`tag ${STATUS_TAG[r.status]}`}>{L.status[r.status]}</span></span>
                  </Link>
                </li>
              ))}</ul>
            )}
        </div>

        <div className="stack" style={{ alignContent: "start" }}>
          {o && (
            <div className="card dadmin">
              <div className="dcard-h"><h2 className="dsec">{t("Antrean admin", "Admin queue")}</h2><Link className="lnk" href="/admin">{t("Buka", "Open")}</Link></div>
              <ul className="dq">
                <li><Link href="/admin?tab=mitra"><span>{t("Drop point baru", "New drop points")}</span><b className={o.drop_points_pending ? "hot" : ""}>{num(o.drop_points_pending)}</b></Link></li>
                <li><Link href="/admin?tab=cair"><span>{t("Pencairan poin", "Point cash-outs")}</span><b className={o.payouts_pending ? "hot" : ""}>{num(o.payouts_pending)}</b></Link></li>
                <li><Link href="/admin?tab=pengepul"><span>{t("Calon pengepul", "Collector requests")}</span><b className={o.roles_pending ? "hot" : ""}>{num(o.roles_pending)}</b></Link></li>
                <li><Link href="/admin?tab=setoran"><span>{t("Tiket lewat waktu", "Overdue tickets")}</span><b className={o.deposits_overdue ? "hot" : ""}>{num(o.deposits_overdue)}</b></Link></li>
                {o.flags != null && <li><Link href="/admin?tab=curang"><span>{t("Tanda kecurangan", "Fraud flags")}</span><b className={o.flags ? "hot" : ""}>{num(o.flags)}</b></Link></li>}
              </ul>
            </div>
          )}

          {owned.length > 0 && (
            <div className="card">
              <div className="dcard-h"><h2 className="dsec">{t("Drop point milikmu", "Your drop points")}</h2><Link className="lnk" href="/mitra">{t("Verifikasi", "Verify")}</Link></div>
              {owned.map((d) => {
                const fp = Math.min(100, (Number(d.fill_liters) / Math.max(1, Number(d.capacity_liters))) * 100);
                return (
                  <div key={d.id} className="dpt">
                    <div className="dpt-h"><b>{d.name}</b><span className={`tag ${DP_TAG[d.status]}`}>{L.dropPoint[d.status]}</span></div>
                    <div className="meter"><i className={fp >= 90 ? "full" : ""} style={{ width: `${fp}%` }} /></div>
                    <span className="muted">{liters(Number(d.fill_liters))} {t("dari", "of")} {liters(Number(d.capacity_liters))}{fp >= 90 ? t(" · hampir penuh", " · nearly full") : ""}</span>
                    {d.review_note && d.status !== "aktif" && <span className="rnote red"><b>{t("Catatan admin", "Admin note")}</b>{d.review_note}</span>}
                  </div>
                );
              })}
            </div>
          )}

          <div className="card dhow">
            <h2 className="dsec">{FLOW_TITLE(profile.role, t)}</h2>
            <ol>
              {flowSteps(profile.role, t, min, w.live).map(([s, href], i) => (
                <li key={i}><b>{i + 1}</b><span>{href ? <Link href={href}>{s}</Link> : s}</span></li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
