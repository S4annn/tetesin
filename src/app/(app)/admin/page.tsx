import type { Metadata } from "next";
import Link from "next/link";
import PageHead from "@/components/app/PageHead";
import RpcButton from "@/components/app/RpcButton";
import { SettingsForm, RoleSelect, AdjustForm, PayoutDecision } from "./AdminForms";
import { requireProfile } from "@/lib/auth";
import { loadSettings } from "@/lib/settings.server";
import { date, dateTime, displayPhone, liters, METHOD_LABEL, num, ROLE_LABEL } from "@/lib/format";
import type { DropPoint, Payout, Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Admin" };

const TABS = [["drop", "Drop point"], ["cair", "Pencairan"], ["pengguna", "Pengguna"], ["harga", "Harga dan batas"]] as const;

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const { supabase, profile } = await requireProfile("/admin", ["admin"]);
  if (profile.role !== "admin") return null;
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as string) : "drop";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  return (
    <>
      <PageHead title="Admin" sub="Tinjau drop point, bayar pencairan, atur peran dan harga." />
      <nav className="tabs" aria-label="Bagian admin">
        {TABS.map(([k, t]) => <Link key={k} className={`btn sm ${tab === k ? "" : "sec"}`} href={`/admin?tab=${k}`} aria-current={tab === k ? "page" : undefined}>{t}</Link>)}
      </nav>
      {tab === "drop" && <DropTab supabase={supabase} />}
      {tab === "cair" && <PayoutTab supabase={supabase} />}
      {tab === "pengguna" && <UserTab supabase={supabase} q={q} />}
      {tab === "harga" && <SettingsForm initial={(await loadSettings()).settings} />}
    </>
  );
}

type SB = Awaited<ReturnType<typeof requireProfile>>["supabase"];

async function DropTab({ supabase }: { supabase: SB }) {
  const { data, error } = await supabase.from("drop_points").select("*").order("status").order("created_at", { ascending: false }).limit(200);
  const list = (data ?? []) as DropPoint[];
  if (error) return <div className="err" role="alert">Data gagal dimuat.</div>;
  if (!list.length) return <div className="empty"><b>Belum ada drop point</b>Pengajuan mitra muncul di sini.</div>;
  return (
    <div className="card" style={{ overflowX: "auto" }}>
      <table className="table">
        <thead><tr><th>Nama</th><th>Alamat</th><th>Isi</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>{list.map((d) => (
          <tr key={d.id}>
            <td><b>{d.name}</b><br /><span className="muted">{date(d.created_at)} · <a href={`https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lng}#map=18/${d.lat}/${d.lng}`} target="_blank" rel="noreferrer">lihat lokasi</a></span></td>
            <td>{d.address}<br /><span className="muted">{d.open_24h ? "24 jam" : d.hours}</span></td>
            <td>{liters(Number(d.fill_liters))} / {liters(Number(d.capacity_liters))}</td>
            <td><span className={`tag ${d.status === "aktif" ? "ok" : d.status === "menunggu" ? "wait" : "red"}`}>{d.status}</span></td>
            <td style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {d.status !== "aktif" && <RpcButton fn="set_drop_point_status" args={{ p_id: d.id, p_status: "aktif" }} label="Setujui" />}
              {d.status !== "nonaktif" && <RpcButton fn="set_drop_point_status" args={{ p_id: d.id, p_status: "nonaktif" }} label="Nonaktifkan" variant="warn" confirmText={`Nonaktifkan ${d.name}?`} />}
            </td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

async function PayoutTab({ supabase }: { supabase: SB }) {
  const { data, error } = await supabase.from("payouts").select("*, profiles!payouts_user_id_fkey(name, phone)").order("created_at", { ascending: false }).limit(100);
  const list = (data ?? []) as (Payout & { profiles: Pick<Profile, "name" | "phone"> | null })[];
  if (error) return <div className="err" role="alert">Data gagal dimuat: {error.message}</div>;
  if (!list.length) return <div className="empty"><b>Belum ada pengajuan</b>Pengajuan pencairan muncul di sini.</div>;
  return (
    <div className="card" style={{ overflowX: "auto" }}>
      <p className="notice">Bayar dulu lewat aplikasi pembayaran, baru tandai dibayar. Menolak mengembalikan poin ke pengguna.</p>
      <table className="table">
        <thead><tr><th>Pengguna</th><th>Jumlah</th><th>Tujuan</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>{list.map((p) => (
          <tr key={p.id}>
            <td><b>{p.profiles?.name || "-"}</b><br /><span className="muted">{displayPhone(p.profiles?.phone ?? null)} · {dateTime(p.created_at)}</span></td>
            <td>{num(p.points)} poin</td>
            <td>{METHOD_LABEL[p.method]}<br /><span className="muted">{p.target}</span></td>
            <td><span className={`tag ${p.status === "dibayar" ? "ok" : p.status === "ditolak" ? "red" : "wait"}`}>{p.status}</span>{p.admin_note && <><br /><span className="muted">{p.admin_note}</span></>}</td>
            <td>{p.status === "diajukan" ? <PayoutDecision id={p.id} /> : null}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

async function UserTab({ supabase, q }: { supabase: SB; q: string }) {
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
        <div><label htmlFor="q" style={{ margin: "0 0 4px" }}>Cari nama atau nomor HP</label><input id="q" name="q" type="search" defaultValue={q} /></div>
        <button className="btn" type="submit">Cari</button>
      </form>
      {error ? <div className="err" role="alert">Data gagal dimuat.</div> : !list.length ? <div className="empty" style={{ marginTop: 16 }}><b>Tidak ada pengguna</b>Coba kata kunci lain.</div> : (
        <table className="table" style={{ marginTop: 16 }}>
          <thead><tr><th>Pengguna</th><th>Peran</th><th>Koreksi poin</th></tr></thead>
          <tbody>{list.map((u) => (
            <tr key={u.id}>
              <td><b>{u.name || "Tanpa nama"}</b><br /><span className="muted">{displayPhone(u.phone)} · {date(u.created_at)} · {ROLE_LABEL[u.role]}</span></td>
              <td><RoleSelect id={u.id} role={u.role} /></td>
              <td><AdjustForm id={u.id} /></td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}
