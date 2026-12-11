import type { Metadata } from "next";
import Link from "next/link";
import PageHead from "@/components/app/PageHead";
import { SettingsForm, RoleSelect, AdjustForm, Decision, ExpireButton } from "./AdminForms";
import { adminOverview, requireProfile } from "@/lib/auth";
import AdminTabs from "./AdminTabs";
import DropPointForm from "../mitra/daftar/DropPointForm";
import { getT } from "@/lib/i18n.server";
import { loadSettings } from "@/lib/settings.server";
import { date, dateTime, displayPhone, DP_TAG, labels, liters, missingFn, num, rupiah, STATUS_TAG } from "@/lib/format";
import type { Lang, T } from "@/lib/i18n";
import type { AdminLogRow, AdminOverview, Deposit, DropPoint, Payout, Profile, Role, RoleRequest } from "@/lib/types";

export const metadata: Metadata = { title: "Admin" };

type TabKey = "ringkasan" | "mitra" | "cair" | "pengepul" | "setoran" | "pengguna" | "harga" | "riwayat";
const TABS: [TabKey, string, string, keyof AdminOverview | null][] = [
  ["ringkasan", "Ringkasan", "Overview", null],
  ["mitra", "Drop point", "Drop points", "drop_points_pending"],
  ["cair", "Pencairan", "Cash-outs", "payouts_pending"],
  ["pengepul", "Pengepul", "Collectors", "roles_pending"],
  ["setoran", "Setoran", "Deposits", "deposits_overdue"],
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
        tabs={TABS.map(([k, id, en, count]) => ({ k, label: t(id, en), n: count && o ? Number(o[count]) : 0, href: `/admin?tab=${k}` }))}>
        {tab === "ringkasan" && <Overview o={o} {...P} />}
        {tab === "mitra" && <DropQueue supabase={supabase} {...P} />}
        {tab === "cair" && <PayoutQueue supabase={supabase} {...P} />}
        {tab === "pengepul" && <RoleQueue supabase={supabase} {...P} />}
        {tab === "setoran" && <DepositQueue supabase={supabase} {...P} />}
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
            <summary>{t("Ubah peran atau koreksi poin", "Change role or correct points")}</summary>
            <div className="uedit"><RoleSelect id={u.id} role={u.role} /><AdjustForm id={u.id} /></div>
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
