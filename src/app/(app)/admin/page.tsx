import type { Metadata } from "next";
import Link from "next/link";
import PageHead from "@/components/app/PageHead";
import { SettingsForm, RoleSelect, AdjustForm, Decision, ExpireButton, FlagReview, ResolvePickup, ResetNumbers, CsvButton } from "./AdminForms";
import { adminOverview, requireProfile } from "@/lib/auth";
import AdminTabs from "./AdminTabs";
import DropPointForm from "../mitra/daftar/DropPointForm";
import { getT } from "@/lib/i18n.server";
import { loadSettings } from "@/lib/settings.server";
import { date, dateTime, displayPhone, DP_TAG, labels, liters, missingFn, num, rupiah, STATUS_TAG } from "@/lib/format";
import type { Lang, T } from "@/lib/i18n";
import type { AdminLogRow, AdminOverview, Deposit, DropPoint, Flag, Payout, Pickup, Profile, Report, ReportRow, Role, RoleRequest } from "@/lib/types";

export const metadata: Metadata = { title: "Admin" };

type TabKey = "ringkasan" | "mitra" | "cair" | "pengepul" | "setoran" | "curang" | "keuangan" | "pengguna" | "harga" | "riwayat";
const TABS: [TabKey, string, string, keyof AdminOverview | null][] = [
  ["ringkasan", "Ringkasan", "Overview", null],
  ["mitra", "Drop point", "Drop points", "drop_points_pending"],
  ["cair", "Pencairan", "Cash-outs", "payouts_pending"],
  ["pengepul", "Pengepul", "Collectors", "roles_pending"],
  ["setoran", "Setoran", "Deposits", "deposits_overdue"],
  ["curang", "Kecurangan", "Fraud", "flags"],
  ["keuangan", "Keuangan", "Finance", null],
  ["pengguna", "Pengguna", "Users", null],
  ["harga", "Harga", "Prices", null],
  ["riwayat", "Riwayat", "History", null],
];

type SB = Awaited<ReturnType<typeof requireProfile>>["supabase"];
type I = { lang: Lang; t: T; status: string; q: string };
const str = (v: string | string[] | undefined) => (typeof v === "string" ? v.trim() : "");

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const { supabase, profile } = await requireProfile("/admin", ["admin"]);
  if (profile.role !== "admin") return null;
  const sp = await searchParams;
  const { lang, t } = await getT();
  const tab: TabKey = TABS.some(([k]) => k === sp.tab) ? (sp.tab as TabKey) : "ringkasan";
  const ov = await adminOverview();
  const needsMigration = Boolean(ov.error && missingFn(ov.error));
  const o = (ov.error ? null : ov.data) as AdminOverview | null;
  const P: I = { lang, t, status: str(sp.status), q: str(sp.q) };

  return (
    <>
      <PageHead title="Admin" sub={t("Semua yang menunggu persetujuanmu, di satu tempat.", "Everything waiting for your approval, in one place.")} />
      {needsMigration && (
        <div className="err" role="alert" style={{ marginTop: 0, marginBottom: 16 }}>
          {t("Antrean admin butuh pembaruan database. Jalankan file 20261211010000_admin.sql di Supabase > SQL Editor, lalu muat ulang halaman ini.",
            "The admin queues need a database update. Run 20261211010000_admin.sql in Supabase > SQL Editor, then reload this page.")}
        </div>
      )}
      <AdminTabs active={tab} label={t("Bagian admin", "Admin sections")}
        tabs={TABS.map(([k, id, en, count]) => ({ k, label: t(id, en), n: count && o ? Number(o[count] ?? 0) : 0, href: `/admin?tab=${k}` }))}>
        {tab === "ringkasan" && <Overview o={o} {...P} />}
        {tab === "mitra" && <DropQueue supabase={supabase} {...P} />}
        {tab === "cair" && <PayoutQueue supabase={supabase} {...P} />}
        {tab === "pengepul" && <RoleQueue supabase={supabase} {...P} />}
        {tab === "setoran" && <DepositQueue supabase={supabase} {...P} />}
        {tab === "curang" && <FraudTab supabase={supabase} {...P} />}
        {tab === "keuangan" && <FinanceTab supabase={supabase} unit={str(sp.unit)} from={str(sp.from)} to={str(sp.to)} {...P} />}
        {tab === "pengguna" && <UserTab supabase={supabase} role={str(sp.role)} {...P} />}
        {tab === "harga" && <SettingsForm initial={(await loadSettings({ fresh: true })).settings} />}
        {tab === "riwayat" && <LogTab supabase={supabase} {...P} />}
      </AdminTabs>
    </>
  );
}

// ---------------------------------------------------------------- ringkasan
function Overview({ o, lang, t }: { o: AdminOverview | null } & I) {
  const queues: [TabKey, string, string, number, string, string, string][] = o ? [
    ["mitra", "Drop point baru", "New drop points", o.drop_points_pending, "Warung yang ingin jadi mitra", "Shops that want to become partners", "dp"],
    ["cair", "Pencairan poin", "Point cash-outs", o.payouts_pending, `${num(o.payouts_pending_points)} poin menunggu dibayar`, `${num(o.payouts_pending_points)} points waiting to be paid`, "pay"],
    ["pengepul", "Calon pengepul", "Collector requests", o.roles_pending, "Pengguna yang ingin menjemput jerigen", "Users who want to collect jerrycans", "col"],
    ["setoran", "Tiket lewat waktu", "Overdue tickets", o.deposits_overdue, `${num(o.deposits_pending)} tiket aktif menunggu ditimbang`, `${num(o.deposits_pending)} active tickets waiting to be weighed`, "dep"],
    ...(o.flags != null ? [["curang", "Tanda kecurangan", "Fraud flags", o.flags, `${num(o.pickups_mismatch ?? 0)} jemputan selisih · ${num(o.points_held ?? 0)} poin tertahan`, `${num(o.pickups_mismatch ?? 0)} mismatched pickups · ${num(o.points_held ?? 0)} points held`, "dp"] as [TabKey, string, string, number, string, string, string]] : []),
  ] : [];
  const waiting = queues.reduce((a, q) => a + Number(q[3]), 0);
  return (
    <div className="stack">
      {o && (
        <div className="kpis">
          <div className="kpi k1"><span>{t("Pengguna", "Users")}</span><b>{num(o.users)}</b></div>
          <div className="kpi k2"><span>{t("Drop point aktif", "Active drop points")}</span><b>{num(o.drop_points_active)}</b></div>
          <div className="kpi k3"><span>{t("Jelantah diterima", "Oil accepted")}</span><b>{liters(Number(o.liters_accepted))}</b></div>
          <div className="kpi k4"><span>{t("Poin beredar", "Points outstanding")}</span><b>{num(o.points_outstanding)}</b></div>
        </div>
      )}
      <div className="card">
        <h2 style={{ fontSize: 22, margin: "0 0 12px" }}>{waiting ? t(`${waiting} hal menunggu keputusanmu`, `${waiting} items waiting for you`) : t("Tidak ada yang menunggu", "Nothing is waiting")}</h2>
        {!o ? <p className="muted">{t("Ringkasan muncul setelah pembaruan database dijalankan.", "The overview appears once the database update has been run.")}</p> : (
          <div className="queues">
            {queues.map(([k, id, en, n, sid, sen, ic]) => (
              <Link key={k} className={`queue${Number(n) ? " hot" : ""}`} href={`/admin?tab=${k}`}>
                <b className={`qn ${ic}`}>{num(Number(n))}</b>
                <span><b>{t(id, en)}</b><br /><span className="muted">{t(sid, sen)}</span></span>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6-1.4-1.4 4.6-4.6-4.6-4.6z" /></svg>
              </Link>
            ))}
          </div>
        )}
        <p className="muted" style={{ marginTop: 14, marginBottom: 0 }}>{t("Diperbarui", "Updated")} {dateTime(new Date().toISOString(), lang)}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- saringan bersama
function Filters({ tab, status, q, options, search, extra, t }: {
  tab: TabKey; status: string; q?: string; options: [string, string][]; search?: string; extra?: Record<string, string>; t: T;
}) {
  const qs = (v: string) => {
    const p = new URLSearchParams({ tab, ...extra });
    if (v) p.set(extra && "role" in extra ? "role" : "status", v);
    if (q) p.set("q", q);
    return `/admin?${p}`;
  };
  return (
    <div className="afilt">
      <div className="fchips" role="group" aria-label={t("Saring", "Filter")}>
        {options.map(([v, label]) => (
          <Link key={v || "all"} className={status === v ? "on" : ""} href={qs(v)} aria-current={status === v ? "true" : undefined}>{label}</Link>
        ))}
      </div>
      {search && (
        <form className="qsearch" method="get" action="/admin">
          <input type="hidden" name="tab" value={tab} />
          {extra && "role" in extra ? (status && <input type="hidden" name="role" value={status} />) : <input type="hidden" name="status" value={status} />}
          <label htmlFor={`q-${tab}`} className="sr">{search}</label>
          <input id={`q-${tab}`} name="q" type="search" defaultValue={q} placeholder={search} />
          <button className="btn sm sec" type="submit">{t("Cari", "Search")}</button>
        </form>
      )}
    </div>
  );
}

const Empty = ({ title, sub }: { title: string; sub: string }) => <div className="empty"><b>{title}</b>{sub}</div>;
const LoadErr = ({ t }: { t: T }) => <div className="err" role="alert">{t("Data gagal dimuat. Muat ulang halaman.", "Couldn't load data. Reload the page.")}</div>;
const NotYet = ({ t }: { t: T }) => <Empty title={t("Belum aktif", "Not active yet")} sub={t("Jalankan pembaruan database dulu.", "Run the database update first.")} />;
const clean = (q: string) => q.replace(/[%,()"\\*.:]/g, "").slice(0, 60);
const mapLink = (lat: number, lng: number) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;
const missingTable = (e: { message?: string; code?: string }, name: string) => missingFn(e) || e.code === "42P01" || e.code === "PGRST205" || new RegExp(name).test(e.message ?? "");
const RTAG = (s: string) => (s === "disetujui" || s === "dibayar" ? "ok" : s === "ditolak" ? "red" : "wait");

const Ic = {
  dp: <svg viewBox="0 0 24 24"><path d="M3 9l2-5h14l2 5zM4 10h16v10h-6v-6h-4v6H4z" /></svg>,
  pay: <svg viewBox="0 0 24 24"><path d="M3 6a2 2 0 0 1 2-2h13v3h1a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm13 6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z" /></svg>,
  col: <svg viewBox="0 0 24 24"><path d="M2 7h12v9H2zm12 3h4l4 4v2h-8zM6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" /></svg>,
};

// ---------------------------------------------------------------- drop point (calon mitra)
async function DropQueue({ supabase, lang, t, status, q }: { supabase: SB } & I) {
  const st = ["menunggu", "aktif", "ditolak", "nonaktif", "semua"].includes(status) ? status : "menunggu";
  let query = supabase.from("drop_points").select("*, owner:profiles!drop_points_owner_id_fkey(name, phone)").order("created_at", { ascending: st === "menunggu" }).limit(100);
  if (st !== "semua") query = query.eq("status", st);
  if (clean(q)) query = query.or(`name.ilike.%${clean(q)}%,address.ilike.%${clean(q)}%`);
  const { data, error } = await query;
  const list = (data ?? []) as (DropPoint & { owner: Pick<Profile, "name" | "phone"> | null })[];
  const L = labels(lang);
  return (
    <div className="stack">
      <details className="card addDp">
        <summary>{t("Tambah drop point", "Add a drop point")}<span className="muted">{t("Langsung aktif dan tampil di peta, tanpa antrean.", "Goes live on the map at once, no review needed.")}</span></summary>
        <DropPointForm start={null} admin />
      </details>
      <Filters tab="mitra" status={st} q={q} t={t} search={t("Nama atau alamat", "Name or address")}
        options={[["menunggu", t("Menunggu", "Waiting")], ["aktif", t("Aktif", "Active")], ["ditolak", t("Ditolak", "Rejected")], ["nonaktif", t("Nonaktif", "Inactive")], ["semua", t("Semua", "All")]]} />
      {error ? <LoadErr t={t} /> : !list.length ? <Empty title={t("Tidak ada drop point di sini", "No drop points here")} sub={t("Pengajuan baru dari calon mitra muncul di Menunggu.", "New partner submissions show up under Waiting.")} /> : list.map((d) => (
        <article className="qitem" key={d.id}>
          <header>
            <span className="qic dp" aria-hidden="true">{Ic.dp}</span>
            <div className="qt"><b>{d.name}</b><span className="muted">{d.address} · {t("diajukan", "submitted")} {date(d.created_at, lang)}</span></div>
            <span className={`tag ${DP_TAG[d.status]}`}>{L.dropPoint[d.status]}</span>
          </header>
          <details>
            <summary>{t("Lihat detail", "View details")}</summary>
            <dl className="kv">
              <dt>{t("Pemilik", "Owner")}</dt><dd>{d.owner?.name || t("Tanpa nama", "No name")}{d.owner?.phone ? ` · ${displayPhone(d.owner.phone)}` : ""}</dd>
              <dt>{t("Jam buka", "Hours")}</dt><dd>{d.open_24h ? t("24 jam", "24 hours") : d.hours || "-"}</dd>
              <dt>{t("Kapasitas", "Capacity")}</dt><dd>{liters(Number(d.capacity_liters))} · {t("terisi", "filled")} {liters(Number(d.fill_liters))}</dd>
              <dt>{t("Lokasi", "Location")}</dt><dd><a href={mapLink(d.lat, d.lng)} target="_blank" rel="noreferrer">{t("Buka di peta", "Open in map")}</a></dd>
              {d.review_note && <><dt>{t("Catatan admin", "Admin note")}</dt><dd>{d.review_note}{d.reviewed_at ? ` · ${dateTime(d.reviewed_at, lang)}` : ""}</dd></>}
            </dl>
          </details>
          {d.status === "menunggu" && <Decision kind="drop_point" id={d.id} approveLabel={t("Setujui", "Approve")} rejectLabel={t("Tolak", "Reject")} />}
          {d.status === "aktif" && <Decision kind="drop_point_off" id={d.id} rejectLabel={t("Nonaktifkan", "Deactivate")} notePlaceholder={t("Alasan menonaktifkan, dilihat pemilik", "Reason for deactivating, shown to the owner")} />}
          {(d.status === "nonaktif" || d.status === "ditolak") && <Decision kind="drop_point_on" id={d.id} approveLabel={t("Aktifkan", "Activate")} notePlaceholder={t("Catatan (opsional)", "Note (optional)")} confirmApprove={t(`Aktifkan ${d.name}?`, `Activate ${d.name}?`)} />}
        </article>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- pencairan poin
async function PayoutQueue({ supabase, lang, t, status }: { supabase: SB } & I) {
  const st = ["diajukan", "dibayar", "ditolak", "semua"].includes(status) ? status : "diajukan";
  let query = supabase.from("payouts").select("*, profiles!payouts_user_id_fkey(name, phone)").order("created_at", { ascending: st === "diajukan" }).limit(100);
  if (st !== "semua") query = query.eq("status", st);
  const [{ settings }, res] = await Promise.all([loadSettings(), query]);
  const list = (res.data ?? []) as (Payout & { profiles: Pick<Profile, "name" | "phone"> | null })[];
  const L = labels(lang);
  return (
    <div className="stack">
      <Filters tab="cair" status={st} t={t} options={[["diajukan", t("Menunggu", "Waiting")], ["dibayar", t("Dibayar", "Paid")], ["ditolak", t("Ditolak", "Rejected")], ["semua", t("Semua", "All")]]} />
      {st === "diajukan" && list.length > 0 && <p className="notice" style={{ margin: 0 }}>{t("Kirim uangnya dulu lewat aplikasi pembayaran, baru tandai dibayar. Menolak mengembalikan poin ke pengguna.", "Send the money through your payment app first, then mark it paid. Rejecting returns the points to the user.")}</p>}
      {res.error ? <LoadErr t={t} /> : !list.length ? <Empty title={t("Tidak ada pencairan di sini", "No cash-outs here")} sub={t("Pengajuan baru muncul di Menunggu.", "New requests show up under Waiting.")} /> : list.map((p) => {
        const rp = rupiah(p.points * settings.rupiah_per_point);
        return (
          <article className="qitem" key={p.id}>
            <header>
              <span className="qic pay" aria-hidden="true">{Ic.pay}</span>
              <div className="qt"><b>{num(p.points)} {t("poin", "points")} · {rp}</b><span className="muted">{p.profiles?.name || "-"} · {dateTime(p.created_at, lang)}</span></div>
              <span className={`tag ${RTAG(p.status)}`}>{L.payout[p.status]}</span>
            </header>
            <details open={p.status === "diajukan"}>
              <summary>{t("Tujuan pembayaran", "Payment details")}</summary>
              <dl className="kv">
                <dt>{t("Metode", "Method")}</dt><dd>{L.method[p.method]}</dd>
                <dt>{t("Nomor tujuan", "Destination")}</dt><dd className="mono">{p.target}</dd>
                <dt>{t("Pengguna", "User")}</dt><dd>{p.profiles?.name || "-"}{p.profiles?.phone ? ` · ${displayPhone(p.profiles.phone)}` : ""}</dd>
                {p.admin_note && <><dt>{t("Catatan", "Note")}</dt><dd>{p.admin_note}</dd></>}
                {p.processed_at && <><dt>{t("Diproses", "Processed")}</dt><dd>{dateTime(p.processed_at, lang)}</dd></>}
              </dl>
            </details>
            {p.status === "diajukan" && <Decision kind="payout" id={p.id} approveLabel={t("Tandai dibayar", "Mark paid")} rejectLabel={t("Tolak", "Reject")}
              confirmApprove={t(`Sudah mengirim ${rp} ke ${p.target}?`, `Have you sent ${rp} to ${p.target}?`)} />}
          </article>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- calon pengepul
async function RoleQueue({ supabase, lang, t, status }: { supabase: SB } & I) {
  const st = ["menunggu", "disetujui", "ditolak", "semua"].includes(status) ? status : "menunggu";
  let query = supabase.from("role_requests").select("*, profiles!role_requests_user_id_fkey(name, phone)").order("created_at", { ascending: st === "menunggu" }).limit(100);
  if (st !== "semua") query = query.eq("status", st);
  const { data, error } = await query;
  const list = (data ?? []) as (RoleRequest & { profiles: Pick<Profile, "name" | "phone"> | null })[];
  const L = labels(lang);
  return (
    <div className="stack">
      <Filters tab="pengepul" status={st} t={t} options={[["menunggu", t("Menunggu", "Waiting")], ["disetujui", t("Disetujui", "Approved")], ["ditolak", t("Ditolak", "Rejected")], ["semua", t("Semua", "All")]]} />
      {error ? (missingTable(error, "role_requests") ? <NotYet t={t} /> : <LoadErr t={t} />)
        : !list.length ? <Empty title={t("Tidak ada pengajuan di sini", "No requests here")} sub={t("Pengguna bisa mengajukan diri jadi pengepul dari halaman Profil.", "Users can apply to be a collector from their Profile page.")} /> : list.map((r) => (
        <article className="qitem" key={r.id}>
          <header>
            <span className="qic col" aria-hidden="true">{Ic.col}</span>
            <div className="qt"><b>{r.profiles?.name || t("Tanpa nama", "No name")}</b><span className="muted">{t("ingin jadi pengepul", "wants to be a collector")} · {date(r.created_at, lang)}{r.profiles?.phone ? ` · ${displayPhone(r.profiles.phone)}` : ""}</span></div>
            <span className={`tag ${RTAG(r.status)}`}>{L.request[r.status]}</span>
          </header>
          <blockquote className="quote">{r.note}</blockquote>
          {r.review_note && <p className="muted" style={{ margin: 0 }}>{t("Catatan admin:", "Admin note:")} {r.review_note}</p>}
          {r.status === "menunggu" && <Decision kind="role" id={r.id} approveLabel={t("Jadikan pengepul", "Make collector")} rejectLabel={t("Tolak", "Reject")} />}
        </article>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- tiket setoran
async function DepositQueue({ supabase, lang, t, status, q }: { supabase: SB } & I) {
  const st = ["aktif", "lewat", "semua"].includes(status) ? status : "lewat";
  const now = new Date().toISOString();
  let query = supabase.from("deposits").select("*, profiles!deposits_user_id_fkey(name), drop_points(name)").order("created_at", { ascending: st !== "semua" }).limit(100);
  if (st === "aktif") query = query.eq("status", "menunggu").gte("expires_at", now);
  else if (st === "lewat") query = query.eq("status", "menunggu").lt("expires_at", now);
  if (clean(q)) query = query.ilike("code", `%${clean(q).toUpperCase()}%`);
  const { data, error } = await query;
  const list = (data ?? []) as (Deposit & { profiles: { name: string } | null; drop_points: { name: string } | null })[];
  const L = labels(lang);
  return (
    <div className="stack">
      <Filters tab="setoran" status={st} q={q} t={t} search={t("Kode tiket", "Ticket code")}
        options={[["lewat", t("Lewat waktu", "Overdue")], ["aktif", t("Menunggu ditimbang", "Waiting to be weighed")], ["semua", t("Semua", "All")]]} />
      <div className="tipbar">
        <p>{t("Mitra menerima setoran setelah menimbangnya. Di sini kamu bisa menolak tiket bermasalah dan menutup tiket yang lewat waktu.", "Partners accept deposits after weighing them. Here you can reject problem tickets and close overdue ones.")}</p>
        {st === "lewat" && list.length > 0 && <ExpireButton />}
      </div>
      {error ? <LoadErr t={t} /> : !list.length ? <Empty title={t("Tidak ada tiket di sini", "No tickets here")} sub={st === "lewat" ? t("Semua tiket masih dalam batas waktu.", "All tickets are within their time limit.") : t("Coba saringan lain.", "Try another filter.")} /> : list.map((d) => (
        <article className="qitem" key={d.id}>
          <header>
            <span className="qic dep" aria-hidden="true">{d.grade_verified ?? d.grade_claimed}</span>
            <div className="qt"><b className="mono">{d.code}</b><span className="muted">{d.profiles?.name || "-"} · {liters(Number(d.liters_verified ?? d.liters_claimed))} {t("di", "at")} {d.drop_points?.name ?? "-"} · {dateTime(d.created_at, lang)}</span></div>
            <span className={`tag ${STATUS_TAG[d.status]}`}>{d.status === "menunggu" && d.expires_at < now ? t("Lewat waktu", "Overdue") : L.status[d.status]}</span>
          </header>
          {d.reject_reason && <p className="muted" style={{ margin: 0 }}>{t("Alasan:", "Reason:")} {d.reject_reason}</p>}
          {d.status === "menunggu" && <Decision kind="deposit" id={d.code} rejectLabel={t("Tolak tiket", "Reject ticket")} />}
        </article>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- kecurangan
const KIND: Record<Flag["kind"], [string, string]> = {
  selisih_jemput: ["Berat jemput tidak cocok", "Pickup weight doesn't match"],
  hp_ganda: ["Nomor HP dipakai beberapa akun", "Phone number used by several accounts"],
  nomor_cair_ganda: ["Nomor pencairan dipakai beberapa akun", "Cash-out number used by several accounts"],
  mitra_sama: ["Selalu setor ke drop point yang sama", "Always deposits at the same drop point"],
  jemput_ringan: ["Jemputan sering lebih ringan dari catatan", "Pickups often lighter than recorded"],
};
const LEVEL_TAG = { tinggi: "red", sedang: "wait", rendah: "as" } as const;

type PkRow = Pickup & { drop_points: { name: string } | null; collector: { name: string } | null };
type PkDep = Pick<Deposit, "id" | "code" | "liters_verified" | "points" | "mitra_points" | "scale_photo" | "pickup_id"> & { profiles: { name: string } | null };

async function FraudTab({ supabase, lang, t }: { supabase: SB } & I) {
  const [fl, pk] = await Promise.all([
    supabase.rpc("admin_flags"),
    supabase.from("pickups").select("*, drop_points(name), collector:profiles!pickups_collector_id_fkey(name)").eq("status", "selisih").order("created_at").limit(50),
  ]);
  if (fl.error) return missingFn(fl.error) ? <NotYet t={t} /> : <LoadErr t={t} />;
  const flags = ((fl.data ?? []) as Flag[]).filter((f) => f.kind !== "selisih_jemput");
  const pickups = (pk.data ?? []) as PkRow[];
  const ids = [...new Set(flags.flatMap((f) => f.users))];
  const [people, deps] = await Promise.all([
    ids.length ? supabase.from("profiles").select("id, name, role, phone").in("id", ids) : Promise.resolve({ data: [] }),
    pickups.length ? supabase.from("deposits").select("id, code, liters_verified, points, mitra_points, scale_photo, pickup_id, profiles!deposits_user_id_fkey(name)").in("pickup_id", pickups.map((p) => p.id)) : Promise.resolve({ data: [] }),
  ]);
  const who = new Map(((people.data ?? []) as Pick<Profile, "id" | "name" | "role" | "phone">[]).map((p) => [p.id, p]));
  const byPickup = new Map<string, PkDep[]>();
  for (const d of (deps.data ?? []) as unknown as PkDep[]) byPickup.set(d.pickup_id!, [...(byPickup.get(d.pickup_id!) ?? []), d]);
  // Foto timbangan disimpan privat; admin melihatnya lewat tautan sementara (10 menit).
  const paths = [...pickups.map((p) => p.scale_photo), ...[...byPickup.values()].flat().map((d) => d.scale_photo)].filter((x): x is string => Boolean(x));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data } = await supabase.storage.from("bukti").createSignedUrls(paths, 600);
    for (const u of data ?? []) if (u.path && u.signedUrl) urls.set(u.path, u.signedUrl);
  }
  const L = labels(lang);
  const photo = (p: string | null | undefined, label: string) => p && urls.get(p) ? <a href={urls.get(p)} target="_blank" rel="noreferrer">{label}</a> : null;
  return (
    <div className="stack">
      <div className="tipbar"><p>{t("Poin setoran ditahan sampai pengepul menjemput dan berat timbangannya cocok. Jemputan yang selisih menunggu keputusanmu di sini, bersama tanda akun yang mencurigakan.",
        "Deposit points are held until a collector picks up and the weight matches. Mismatched pickups wait for your decision here, together with suspicious account flags.")}</p></div>

      <div className="card">
        <h2 style={{ fontSize: 20, margin: "0 0 12px" }}>{t("Jemputan selisih", "Mismatched pickups")}</h2>
        {pk.error ? <LoadErr t={t} /> : !pickups.length ? <Empty title={t("Tidak ada jemputan selisih", "No mismatched pickups")} sub={t("Semua jemputan cocok dengan isi jerigen.", "Every pickup matches what was in the jerrycan.")} /> : (
          <div className="stack">{pickups.map((p) => {
            const list = byPickup.get(p.id) ?? [];
            const diff = p.expected_liters ? Math.round((Math.abs(Number(p.liters) - Number(p.expected_liters)) * 100) / Number(p.expected_liters)) : 0;
            return (
              <article className="qitem" key={p.id}>
                <header>
                  <span className="qic col" aria-hidden="true">{Ic.col}</span>
                  <div className="qt"><b>{p.drop_points?.name ?? "Drop point"}</b><span className="muted">{t("Ditimbang", "Weighed")} {liters(Number(p.liters))} · {t("tercatat", "recorded")} {liters(Number(p.expected_liters ?? 0))} · {t("selisih", "off by")} {diff}% · {p.collector?.name || "-"} · {dateTime(p.created_at, lang)}</span></div>
                  <span className="tag wait">{t("Selisih", "Mismatch")}</span>
                </header>
                <details>
                  <summary>{t(`${list.length} setoran di jemputan ini`, `${list.length} deposits in this pickup`)}</summary>
                  <ul className="mini">{list.map((d) => (
                    <li key={d.id}><span className="mono">{d.code}</span> · {d.profiles?.name || "-"} · {liters(Number(d.liters_verified ?? 0))} · {num(Number(d.points ?? 0))} {t("poin", "pts")} {photo(d.scale_photo, t("foto timbangan", "scale photo"))}</li>
                  ))}</ul>
                  <p style={{ margin: "8px 0 0" }}>{photo(p.scale_photo, t("Lihat foto timbangan jemput", "View the pickup scale photo")) ?? <span className="muted">{t("Tidak ada foto jemput.", "No pickup photo.")}</span>}</p>
                  {p.note && <p className="muted" style={{ margin: "6px 0 0" }}>{t("Catatan pengepul:", "Collector's note:")} {p.note}</p>}
                </details>
                <ResolvePickup id={p.id} />
              </article>
            );
          })}</div>
        )}
      </div>

      <div className="card">
        <h2 style={{ fontSize: 20, margin: "0 0 12px" }}>{t("Tanda akun mencurigakan", "Suspicious account flags")}</h2>
        {!flags.length ? <Empty title={t("Tidak ada tanda baru", "No new flags")} sub={t("Tanda muncul otomatis, misalnya nomor HP atau nomor e-wallet yang dipakai beberapa akun.", "Flags appear on their own, for example a phone or e-wallet number used by several accounts.")} /> : (
          <div className="stack">{flags.map((f) => (
            <article className="qitem" key={f.key}>
              <header>
                <span className={`qic ${f.level === "tinggi" ? "pay" : "dp"}`} aria-hidden="true">!</span>
                <div className="qt"><b>{t(...KIND[f.kind])}</b><span className="muted">{f.detail}{f.at ? ` · ${dateTime(f.at, lang)}` : ""}</span></div>
                <span className={`tag ${LEVEL_TAG[f.level]}`}>{f.level === "tinggi" ? t("Tinggi", "High") : f.level === "sedang" ? t("Sedang", "Medium") : t("Rendah", "Low")}</span>
              </header>
              <ul className="mini">{f.users.map((id) => {
                const u = who.get(id);
                return <li key={id}><Link href={`/admin?tab=pengguna&q=${encodeURIComponent(u?.name || "")}`}>{u?.name || t("Tanpa nama", "No name")}</Link>{u ? ` · ${L.role[u.role]}` : ""}{u?.phone ? ` · ${displayPhone(u.phone)}` : ""}</li>;
              })}</ul>
              <FlagReview k={f.key} />
            </article>
          ))}</div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- keuangan
const jktToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const addDays = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

function periodLabel(p: string, unit: Report["unit"], lang: Lang) {
  const d = new Date(`${p}T00:00:00Z`);
  const loc = lang === "en" ? "en-GB" : "id-ID";
  if (unit === "month") return d.toLocaleDateString(loc, { month: "short", year: "numeric", timeZone: "UTC" });
  if (unit === "week") return `${d.toLocaleDateString(loc, { day: "numeric", month: "short", timeZone: "UTC" })}+`;
  return d.toLocaleDateString(loc, { day: "numeric", month: "short", timeZone: "UTC" });
}

// Grafik batang sederhana: satu atau dua deret per periode.
function Bars({ rows, a, b, la, lb, fmt, unit, lang }: {
  rows: ReportRow[]; a: keyof ReportRow; b?: keyof ReportRow; la: string; lb?: string; fmt: (n: number) => string; unit: Report["unit"]; lang: Lang;
}) {
  const vals = rows.flatMap((r) => [Number(r[a]), b ? Number(r[b]) : 0]);
  const max = Math.max(1, ...vals.map(Math.abs));
  const W = Math.max(rows.length * 28, 280);
  const H = 150;
  const bw = b ? 10 : 18;
  const every = Math.ceil(rows.length / 8);
  return (
    <figure className="chart">
      <div className="chart-sc">
        <svg viewBox={`0 0 ${W} ${H + 22}`} width={W} height={H + 22} role="img" aria-label={lb ? `${la}, ${lb}` : la}>
          <line x1="0" x2={W} y1={H} y2={H} className="ax" />
          {rows.map((r, i) => {
            const x = i * 28 + 5;
            const ha = (Math.max(0, Number(r[a])) / max) * (H - 8);
            const hb = b ? (Math.max(0, Number(r[b])) / max) * (H - 8) : 0;
            return (
              <g key={r.period}>
                <rect x={x} y={H - ha} width={bw} height={ha} rx="3" className="ba"><title>{`${periodLabel(r.period, unit, lang)}: ${la} ${fmt(Number(r[a]))}`}</title></rect>
                {b && <rect x={x + bw + 2} y={H - hb} width={bw} height={hb} rx="3" className="bb"><title>{`${periodLabel(r.period, unit, lang)}: ${lb} ${fmt(Number(r[b]))}`}</title></rect>}
                {i % every === 0 && <text x={x} y={H + 16} className="tl">{periodLabel(r.period, unit, lang)}</text>}
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption><span className="lg a" />{la}{lb && <><span className="lg b" />{lb}</>}<span className="muted"> · {t2(lang, "tertinggi", "peak")} {fmt(max)}</span></figcaption>
    </figure>
  );
}
const t2 = (lang: Lang, id: string, en: string) => (lang === "en" ? en : id);

async function FinanceTab({ supabase, lang, t, unit: u, from: f, to: tt }: { supabase: SB; unit: string; from: string; to: string } & I) {
  const unit: Report["unit"] = u === "week" || u === "month" ? u : "day";
  const today = jktToday();
  const to = isDate(tt) ? tt : today;
  const span = unit === "day" ? 29 : unit === "week" ? 7 * 12 - 1 : 365;
  const from = isDate(f) && f <= to ? f : addDays(to, -span);
  const res = await supabase.rpc("admin_report", { p_from: from, p_to: to, p_unit: unit });
  const quick = (k: Report["unit"]) => `/admin?tab=keuangan&unit=${k}`;
  const head = (
    <div className="afilt">
      <div className="fchips" role="group" aria-label={t("Satuan waktu", "Time unit")}>
        {(["day", "week", "month"] as const).map((k) => <Link key={k} className={unit === k ? "on" : ""} href={quick(k)} aria-current={unit === k ? "true" : undefined}>{k === "day" ? t("Harian", "Daily") : k === "week" ? t("Mingguan", "Weekly") : t("Bulanan", "Monthly")}</Link>)}
      </div>
      <form className="qsearch" method="get" action="/admin">
        <input type="hidden" name="tab" value="keuangan" /><input type="hidden" name="unit" value={unit} />
        <label htmlFor="rf" className="sr">{t("Dari tanggal", "From")}</label><input id="rf" name="from" type="date" defaultValue={from} max={today} />
        <label htmlFor="rt" className="sr">{t("Sampai tanggal", "To")}</label><input id="rt" name="to" type="date" defaultValue={to} max={today} />
        <button className="btn sm sec" type="submit">{t("Tampilkan", "Show")}</button>
      </form>
    </div>
  );
  if (res.error) return <div className="stack">{head}{missingFn(res.error) ? <NotYet t={t} /> : <div className="err" role="alert">{errorText(res.error, t)}</div>}</div>;
  const r = res.data as Report;
  const rows = r.series ?? [];
  const sum = (k: keyof ReportRow) => rows.reduce((a, x) => a + Number(x[k] ?? 0), 0);
  const tot = {
    liters: sum("liters_in"), deposits: sum("deposits"), pickups: sum("pickups"), pickupL: sum("pickup_liters"), revenue: sum("revenue_rp"),
    issued: sum("points_issued"), released: sum("points_released"), releasedRp: sum("released_rp"), requested: sum("payout_requested"),
    paid: sum("payout_paid"), paidRp: sum("paid_rp"), margin: sum("margin_rp"),
  };
  const lit = (n: number) => liters(n);
  const rp = (n: number) => rupiah(n);
  const csvHead = lang === "en"
    ? ["period", "deposits", "litres_in", "points_issued", "pickups", "pickup_litres", "collector_payment_rp", "points_released", "points_released_rp", "cashout_requested_points", "cashout_paid_points", "cashout_paid_rp", "margin_rp"]
    : ["periode", "setoran", "liter_masuk", "poin_terbit", "jemputan", "liter_dijemput", "uang_dari_pengepul_rp", "poin_cair", "poin_cair_rp", "pencairan_diajukan_poin", "pencairan_dibayar_poin", "pencairan_dibayar_rp", "margin_rp"];
  const csvRows = rows.map((x) => [x.period, x.deposits, x.liters_in, x.points_issued, x.pickups, x.pickup_liters, x.revenue_rp, x.points_released, x.released_rp, x.payout_requested, x.payout_paid, x.paid_rp, x.margin_rp]);
  const s = r.snapshot;
  return (
    <div className="stack">
      {head}
      <div className="kpis">
        <div className="kpi k3"><span>{t("Jelantah masuk", "Oil in")}</span><b>{lit(tot.liters)}</b><small>{t(`${num(tot.deposits)} setoran`, `${num(tot.deposits)} deposits`)}</small></div>
        <div className="kpi k2"><span>{t("Uang dari pengepul", "Money from collectors")}</span><b>{rp(tot.revenue)}</b><small>{t(`${num(tot.pickups)} jemputan, ${lit(tot.pickupL)}`, `${num(tot.pickups)} pickups, ${lit(tot.pickupL)}`)}</small></div>
        <div className="kpi k1"><span>{t("Dibayar ke pengguna", "Paid to users")}</span><b>{rp(tot.paidRp)}</b><small>{t(`${num(tot.paid)} poin dicairkan`, `${num(tot.paid)} points cashed out`)}</small></div>
        <div className="kpi k4"><span>{t("Margin", "Margin")}</span><b className={tot.margin < 0 ? "neg" : ""}>{rp(tot.margin)}</b><small>{t("uang pengepul dikurangi nilai poin yang cair", "collector money minus value of released points")}</small></div>
      </div>
      <div className="fgrid">
        <div className="card"><h3 className="fh">{t("Jelantah masuk dan dijemput", "Oil in and picked up")}</h3>
          <Bars rows={rows} a="liters_in" b="pickup_liters" la={t("Masuk", "In")} lb={t("Dijemput", "Picked up")} fmt={lit} unit={unit} lang={lang} /></div>
        <div className="card"><h3 className="fh">{t("Uang masuk dan keluar", "Money in and out")}</h3>
          <Bars rows={rows} a="revenue_rp" b="paid_rp" la={t("Dari pengepul", "From collectors")} lb={t("Dibayar ke pengguna", "Paid to users")} fmt={rp} unit={unit} lang={lang} /></div>
        <div className="card"><h3 className="fh">{t("Poin", "Points")}</h3>
          <dl className="kv">
            <dt>{t("Terbit (diverifikasi mitra)", "Issued (partner verified)")}</dt><dd>{num(tot.issued)}</dd>
            <dt>{t("Cair setelah jemput", "Released after pickup")}</dt><dd>{num(tot.released)} · {rp(tot.releasedRp)}</dd>
            <dt>{t("Pencairan diajukan", "Cash-outs requested")}</dt><dd>{num(tot.requested)}</dd>
            <dt>{t("Pencairan dibayar", "Cash-outs paid")}</dt><dd>{num(tot.paid)} · {rp(tot.paidRp)}</dd>
          </dl>
          <p className="muted" style={{ margin: "10px 0 4px", fontWeight: 700 }}>{t("Saat ini", "Right now")}</p>
          <dl className="kv">
            <dt>{t("Poin tertahan menunggu jemput", "Points held for pickup")}</dt><dd>{num(Number(s.points_held))} · {rp(Number(s.points_held) * r.rupiah_per_point)}</dd>
            <dt>{t("Poin beredar di dompet", "Points in wallets")}</dt><dd>{num(Number(s.points_outstanding))} · {rp(Number(s.points_outstanding) * r.rupiah_per_point)}</dd>
            <dt>{t("Pencairan menunggu dibayar", "Cash-outs waiting")}</dt><dd>{num(Number(s.payouts_pending_points))} · {rp(Number(s.payouts_pending_points) * r.rupiah_per_point)}</dd>
            <dt>{t("Jelantah di jerigen", "Oil in jerrycans")}</dt><dd>{lit(Number(s.liters_in_jerrycans))}</dd>
          </dl>
        </div>
        <div className="card"><h3 className="fh">{t("Drop point teratas", "Top drop points")}</h3>
          {!r.top_drop_points.length ? <p className="muted">{t("Belum ada setoran di periode ini.", "No deposits in this period.")}</p> : (
            <ol className="rank">{r.top_drop_points.map((d) => <li key={d.id}><span>{d.name}</span><b>{lit(Number(d.liters_in))}</b><small>{t(`${num(d.deposits)} setoran · dijemput ${lit(Number(d.pickup_liters))}`, `${num(d.deposits)} deposits · picked up ${lit(Number(d.pickup_liters))}`)}</small></li>)}</ol>
          )}
          <h3 className="fh" style={{ marginTop: 16 }}>{t("Jemputan per pengepul", "Pickups by collector")}</h3>
          {!r.collectors.length ? <p className="muted">{t("Belum ada jemputan di periode ini.", "No pickups in this period.")}</p> : (
            <ol className="rank">{r.collectors.map((c) => <li key={c.id}><span>{c.name}</span><b>{rp(Number(c.revenue_rp))}</b><small>{t(`${num(c.pickups)} jemputan · ${lit(Number(c.liters))}`, `${num(c.pickups)} pickups · ${lit(Number(c.liters))}`)}{c.mismatches ? t(` · ${c.mismatches} selisih`, ` · ${c.mismatches} mismatched`) : ""}</small></li>)}</ol>
          )}
        </div>
      </div>
      <div className="card">
        <div className="dcard-h"><h3 className="fh" style={{ margin: 0 }}>{t("Rincian per periode", "Breakdown by period")}</h3>
          <CsvButton name={`tetesin-${lang === "en" ? "finance" : "keuangan"}-${unit}-${from}-${to}.csv`} head={csvHead} rows={csvRows} /></div>
        <div className="tscroll">
          <table className="rtable">
            <thead><tr><th>{t("Periode", "Period")}</th><th>{t("Masuk", "In")}</th><th>{t("Dijemput", "Picked up")}</th><th>{t("Dari pengepul", "From collectors")}</th><th>{t("Poin cair", "Points released")}</th><th>{t("Dibayar", "Paid")}</th><th>{t("Margin", "Margin")}</th></tr></thead>
            <tbody>{[...rows].reverse().map((x) => (
              <tr key={x.period}><td data-l={t("Periode", "Period")}>{periodLabel(x.period, unit, lang)}</td><td data-l={t("Masuk", "In")}>{lit(Number(x.liters_in))}</td><td data-l={t("Dijemput", "Picked up")}>{lit(Number(x.pickup_liters))}</td><td data-l={t("Dari pengepul", "From collectors")}>{rp(Number(x.revenue_rp))}</td><td data-l={t("Poin cair", "Points released")}>{num(Number(x.points_released))}</td><td data-l={t("Dibayar", "Paid")}>{rp(Number(x.paid_rp))}</td><td data-l={t("Margin", "Margin")} className={Number(x.margin_rp) < 0 ? "neg" : ""}>{rp(Number(x.margin_rp))}</td></tr>
            ))}</tbody>
          </table>
        </div>
        <p className="muted" style={{ margin: "10px 0 0", fontSize: 14 }}>{t(`Nilai rupiah poin memakai nilai sekarang, 1 poin = ${rupiah(r.rupiah_per_point)}. Waktu memakai WIB.`, `Point values use today's rate, 1 point = ${rupiah(r.rupiah_per_point)}. Times are in Jakarta time.`)}</p>
      </div>
    </div>
  );
}
const errorText = (e: { message?: string }, t: T) => /Rentang/.test(e.message ?? "") ? t("Rentang tanggal tidak valid (maksimal 800 hari).", "Invalid date range (800 days at most).") : t("Laporan gagal dimuat. Muat ulang halaman.", "Couldn't load the report. Reload the page.");

// ---------------------------------------------------------------- pengguna
type URow = { id: string; name: string; phone: string | null; email: string | null; role: Role; created_at: string; balance: number | null };

async function UserTab({ supabase, q, role, lang, t }: { supabase: SB; role: string } & I) {
  const r = (["kos", "mitra", "pengepul", "admin"] as Role[]).includes(role as Role) ? (role as Role) : null;
  const res = await supabase.rpc("admin_users", { p_q: q || null, p_role: r, p_limit: 100 });
  let list = (res.data ?? []) as URow[];
  let failed = Boolean(res.error);
  if (res.error && missingFn(res.error)) {
    // Sebelum pembaruan database: daftar tanpa email dan saldo.
    let query = supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(100);
    if (clean(q)) query = query.ilike("name", `%${clean(q)}%`);
    if (r) query = query.eq("role", r);
    const p = await query;
    list = ((p.data ?? []) as Profile[]).map((u) => ({ ...u, email: null, balance: null }));
    failed = Boolean(p.error);
  }
  const L = labels(lang);
  return (
    <div className="stack">
      <Filters tab="pengguna" status={r ?? ""} q={q} t={t} extra={{ role: "" }} search={t("Nama, email, atau nomor HP", "Name, email or phone")}
        options={[["", t("Semua", "All")], ["kos", L.role.kos], ["mitra", L.role.mitra], ["pengepul", L.role.pengepul], ["admin", L.role.admin]]} />
      {failed ? <LoadErr t={t} /> : !list.length ? <Empty title={t("Tidak ada pengguna", "No users found")} sub={t("Coba kata kunci lain.", "Try another search.")} /> : list.map((u) => (
        <article className="qitem" key={u.id}>
          <header>
            <span className="ava" aria-hidden="true">{(u.name || "?").charAt(0).toUpperCase()}</span>
            <div className="qt"><b>{u.name || t("Tanpa nama", "No name")}</b><span className="muted">{[L.role[u.role], u.email, displayPhone(u.phone), t(`bergabung ${date(u.created_at, lang)}`, `joined ${date(u.created_at, lang)}`)].filter(Boolean).join(" · ")}</span></div>
            {u.balance != null && <span className="tag as">{num(u.balance)} {t("poin", "pts")}</span>}
          </header>
          <details>
            <summary>{t("Ubah peran, koreksi poin, atau reset nomor", "Change role, correct points or reset numbers")}</summary>
            <div className="uedit"><RoleSelect id={u.id} role={u.role} /><AdjustForm id={u.id} /><ResetNumbers id={u.id} /></div>
          </details>
        </article>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- riwayat tindakan admin
async function LogTab({ supabase, lang, t }: { supabase: SB } & I) {
  const { data, error } = await supabase.from("admin_log").select("*, actor:profiles!admin_log_actor_id_fkey(name)").order("created_at", { ascending: false }).limit(100);
  const list = (data ?? []) as (AdminLogRow & { actor: { name: string } | null })[];
  const A = labels(lang).action;
  if (error) return missingTable(error, "admin_log") ? <NotYet t={t} /> : <LoadErr t={t} />;
  if (!list.length) return <Empty title={t("Belum ada tindakan admin", "No admin actions yet")} sub={t("Setiap persetujuan, penolakan, dan perubahan tercatat di sini.", "Every approval, rejection and change is recorded here.")} />;
  return (
    <div className="card">
      <ol className="timeline">{list.map((l) => {
        const d = l.detail ?? {};
        return (
          <li key={l.id}>
            <b>{A[l.action] ?? l.action}</b>
            {typeof d.name === "string" && <> · {d.name}</>}
            {typeof d.delta === "number" && <> · {d.delta > 0 ? "+" : ""}{num(d.delta)} {t("poin", "points")}</>}
            {typeof d.points === "number" && <> · {num(d.points)} {t("poin", "points")}</>}
            {l.target_type === "deposit" && l.target_id && <> · <span className="mono">{l.target_id}</span></>}
            {l.note && <><br /><span className="muted">&ldquo;{l.note}&rdquo;</span></>}
            <br /><span className="muted">{l.actor?.name || "Admin"} · {dateTime(l.created_at, lang)}</span>
          </li>
        );
      })}</ol>
    </div>
  );
}
