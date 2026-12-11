import type { Metadata } from "next";
import Link from "next/link";
import PageHead from "@/components/app/PageHead";
import RpcButton from "@/components/app/RpcButton";
import { SettingsForm, RoleSelect, AdjustForm, PayoutDecision } from "./AdminForms";
import { requireProfile } from "@/lib/auth";
import { getT } from "@/lib/i18n.server";
import { loadSettings } from "@/lib/settings.server";
import { date, dateTime, displayPhone, labels, liters, num } from "@/lib/format";
import type { Lang, T } from "@/lib/i18n";
import type { DropPoint, Payout, Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Admin" };

const TABS = [["drop", "Drop point", "Drop points"], ["cair", "Pencairan", "Cash-outs"], ["pengguna", "Pengguna", "Users"], ["harga", "Harga dan batas", "Prices and limits"]] as const;

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const { supabase, profile } = await requireProfile("/admin", ["admin"]);
  if (profile.role !== "admin") return null;
  const sp = await searchParams;
  const { lang, t } = await getT();
  const P = { lang, t };
  const tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as string) : "drop";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  return (
    <>
      <PageHead title="Admin" sub={t("Tinjau drop point, bayar pencairan, atur peran dan harga.", "Review drop points, pay cash-outs, manage roles and prices.")} />
      <nav className="tabs" aria-label={t("Bagian admin", "Admin sections")}>
        {TABS.map(([k, id, en]) => <Link key={k} className={`btn sm ${tab === k ? "" : "sec"}`} href={`/admin?tab=${k}`} aria-current={tab === k ? "page" : undefined}>{t(id, en)}</Link>)}
      </nav>
      {tab === "drop" && <DropTab supabase={supabase} {...P} />}
      {tab === "cair" && <PayoutTab supabase={supabase} {...P} />}
      {tab === "pengguna" && <UserTab supabase={supabase} q={q} {...P} />}
      {tab === "harga" && <SettingsForm initial={(await loadSettings({ fresh: true })).settings} />}
    </>
  );
}

type SB = Awaited<ReturnType<typeof requireProfile>>["supabase"];
type I = { lang: Lang; t: T };

async function DropTab({ supabase, lang, t }: { supabase: SB } & I) {
  const { data, error } = await supabase.from("drop_points").select("*").order("status").order("created_at", { ascending: false }).limit(200);
  const list = (data ?? []) as DropPoint[];
  if (error) return <div className="err" role="alert">{t("Data gagal dimuat.", "Couldn't load data.")}</div>;
  if (!list.length) return <div className="empty"><b>{t("Belum ada drop point", "No drop points yet")}</b>{t("Pengajuan mitra muncul di sini.", "Partner submissions appear here.")}</div>;
  return (
    <div className="card" style={{ overflowX: "auto" }}>
      <table className="table">
        <thead><tr><th>{t("Nama", "Name")}</th><th>{t("Alamat", "Address")}</th><th>{t("Isi", "Fill")}</th><th>Status</th><th>{t("Aksi", "Actions")}</th></tr></thead>
        <tbody>{list.map((d) => (
          <tr key={d.id}>
            <td><b>{d.name}</b><br /><span className="muted">{date(d.created_at, lang)} · <a href={`https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lng}#map=18/${d.lat}/${d.lng}`} target="_blank" rel="noreferrer">{t("lihat lokasi", "view location")}</a></span></td>
            <td>{d.address}<br /><span className="muted">{d.open_24h ? t("24 jam", "24 hours") : d.hours}</span></td>
            <td>{liters(Number(d.fill_liters))} / {liters(Number(d.capacity_liters))}</td>
            <td><span className={`tag ${d.status === "aktif" ? "ok" : d.status === "menunggu" ? "wait" : "red"}`}>{labels(lang).dropPoint[d.status]}</span></td>
            <td style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {d.status !== "aktif" && <RpcButton fn="set_drop_point_status" args={{ p_id: d.id, p_status: "aktif" }} label={t("Setujui", "Approve")} />}
              {d.status !== "nonaktif" && <RpcButton fn="set_drop_point_status" args={{ p_id: d.id, p_status: "nonaktif" }} label={t("Nonaktifkan", "Deactivate")} variant="warn" confirmText={t(`Nonaktifkan ${d.name}?`, `Deactivate ${d.name}?`)} />}
            </td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

async function PayoutTab({ supabase, lang, t }: { supabase: SB } & I) {
  const { data, error } = await supabase.from("payouts").select("*, profiles!payouts_user_id_fkey(name, phone)").order("created_at", { ascending: false }).limit(100);
  const list = (data ?? []) as (Payout & { profiles: Pick<Profile, "name" | "phone"> | null })[];
  if (error) return <div className="err" role="alert">{t("Data gagal dimuat:", "Couldn't load data:")} {error.message}</div>;
  if (!list.length) return <div className="empty"><b>{t("Belum ada pengajuan", "No requests yet")}</b>{t("Pengajuan pencairan muncul di sini.", "Cash-out requests appear here.")}</div>;
  return (
    <div className="card" style={{ overflowX: "auto" }}>
      <p className="notice">{t("Bayar dulu lewat aplikasi pembayaran, baru tandai dibayar. Menolak mengembalikan poin ke pengguna.", "Pay through your payment app first, then mark it paid. Rejecting returns the points to the user.")}</p>
      <table className="table">
        <thead><tr><th>{t("Pengguna", "User")}</th><th>{t("Jumlah", "Amount")}</th><th>{t("Tujuan", "Destination")}</th><th>Status</th><th>{t("Aksi", "Actions")}</th></tr></thead>
        <tbody>{list.map((p) => (
          <tr key={p.id}>
            <td><b>{p.profiles?.name || "-"}</b><br /><span className="muted">{[displayPhone(p.profiles?.phone ?? null), dateTime(p.created_at, lang)].filter(Boolean).join(" · ")}</span></td>
            <td>{num(p.points)} {t("poin", "points")}</td>
            <td>{labels(lang).method[p.method]}<br /><span className="muted">{p.target}</span></td>
            <td><span className={`tag ${p.status === "dibayar" ? "ok" : p.status === "ditolak" ? "red" : "wait"}`}>{labels(lang).payout[p.status]}</span>{p.admin_note && <><br /><span className="muted">{p.admin_note}</span></>}</td>
            <td>{p.status === "diajukan" ? <PayoutDecision id={p.id} /> : null}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

async function UserTab({ supabase, q, lang, t }: { supabase: SB; q: string } & I) {
  let query = supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(100);
  if (q) {
    const safe = q.replace(/[%,()"\\]/g, "");
    const digits = q.replace(/\D/g, "").replace(/^0/, "62");
    query = digits ? query.or(`name.ilike."%${safe}%",phone.ilike."%${digits}%"`) : query.ilike("name", `%${safe}%`);
  }
  const { data, error } = await query;
  const list = (data ?? []) as Profile[];
  return (
    <div className="card" style={{ overflowX: "auto" }}>
      <form className="inline-form" method="get" action="/admin">
        <input type="hidden" name="tab" value="pengguna" />
        <div><label htmlFor="q" style={{ margin: "0 0 4px" }}>{t("Cari nama atau nomor HP", "Search name or phone number")}</label><input id="q" name="q" type="search" defaultValue={q} /></div>
        <button className="btn" type="submit">{t("Cari", "Search")}</button>
      </form>
      {error ? <div className="err" role="alert">{t("Data gagal dimuat.", "Couldn't load data.")}</div> : !list.length ? <div className="empty" style={{ marginTop: 16 }}><b>{t("Tidak ada pengguna", "No users found")}</b>{t("Coba kata kunci lain.", "Try another search.")}</div> : (
        <table className="table" style={{ marginTop: 16 }}>
          <thead><tr><th>{t("Pengguna", "User")}</th><th>{t("Peran", "Role")}</th><th>{t("Koreksi poin", "Point correction")}</th></tr></thead>
          <tbody>{list.map((u) => (
            <tr key={u.id}>
              <td><b>{u.name || t("Tanpa nama", "No name")}</b><br /><span className="muted">{[displayPhone(u.phone), date(u.created_at, lang), labels(lang).role[u.role]].filter(Boolean).join(" · ")}</span></td>
              <td><RoleSelect id={u.id} role={u.role} /></td>
              <td><AdjustForm id={u.id} /></td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}
