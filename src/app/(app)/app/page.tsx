import type { Metadata } from "next";
import Link from "next/link";
import PageHead from "@/components/app/PageHead";
import { requireProfile } from "@/lib/auth";
import { myBalance } from "@/lib/data";
import { loadSettings } from "@/lib/settings.server";
import { dateTime, liters, num, rupiah, STATUS_LABEL, STATUS_TAG } from "@/lib/format";
import type { Deposit, DropPoint } from "@/lib/types";

export const metadata: Metadata = { title: "Beranda" };

type Row = Deposit & { drop_points: Pick<DropPoint, "name"> | null };

export default async function Dashboard() {
  const { supabase, profile, user } = await requireProfile("/app");
  const [points, { settings }, deps, mine] = await Promise.all([
    myBalance(supabase),
    loadSettings(),
    supabase.from("deposits").select("*, drop_points(name)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(6),
    profile.role === "mitra" || profile.role === "admin"
      ? supabase.from("drop_points").select("id,name,status,fill_liters,capacity_liters").eq("owner_id", user.id)
      : Promise.resolve({ data: [] as Pick<DropPoint, "id" | "name" | "status" | "fill_liters" | "capacity_liters">[], error: null }),
  ]);
  const rows = (deps.data ?? []) as Row[];
  const accepted = rows.filter((r) => r.status === "diterima").reduce((a, r) => a + Number(r.liters_verified ?? 0), 0);

  return (
    <>
      <PageHead title={`Halo, ${profile.name}`} sub="Ringkasan poin dan setoranmu." />
      {profile.kos_lat == null && profile.role === "kos" && (
        <div className="demo"><span>Tandai lokasi kos supaya drop point terdekat muncul paling atas.</span><Link className="btn sm" href="/peta">Tandai di peta</Link></div>
      )}
      <div className="grid g-home">
        <div className="grid" style={{ alignContent: "start" }}>
          <div className="card hcard" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
            <div>
              <p style={{ fontWeight: 700, margin: 0 }}>Saldo poin</p>
              <div className="big">{num(points)}</div>
              <p style={{ margin: "6px 0 0", fontWeight: 700 }}>setara {rupiah(points * settings.rupiah_per_point)}</p>
              <div className="row">
                {profile.role !== "pengepul" && <Link className="btn dk" href="/setor">Setor jelantah</Link>}
                <Link className="btn gh" href="/dompet">Cairkan poin</Link>
              </div>
            </div>
          </div>
          {(mine.data ?? []).length > 0 && (
            <div className="card">
              <h2 style={{ fontSize: 22 }}>Drop point milikmu</h2>
              {(mine.data ?? []).map((d) => {
                const pct = Math.min(100, (Number(d.fill_liters) / Number(d.capacity_liters)) * 100);
                return (
                  <div key={d.id} style={{ marginTop: 10 }}>
                    <b>{d.name}</b> <span className={`tag ${d.status === "aktif" ? "ok" : d.status === "menunggu" ? "wait" : "red"}`}>{d.status === "aktif" ? "Aktif" : d.status === "menunggu" ? "Menunggu tinjauan" : "Nonaktif"}</span>
                    <div className="meter"><i className={pct >= 90 ? "full" : ""} style={{ width: `${pct}%` }} /></div>
                    <span className="muted">{liters(Number(d.fill_liters))} dari {liters(Number(d.capacity_liters))}</span>
                  </div>
                );
              })}
              <div className="row"><Link className="btn sm" href="/mitra">Verifikasi setoran</Link></div>
            </div>
          )}
        </div>
        <div className="card">
          <h2 style={{ fontSize: 22 }}>Setoran terakhir</h2>
          <p className="muted">Total diterima: {liters(accepted)} dari {rows.length} tiket terakhir.</p>
          {deps.error ? <div className="err" role="alert">Riwayat setoran gagal dimuat. Muat ulang halaman.</div>
            : rows.length === 0 ? <div className="empty"><b>Belum ada setoran</b>Buat tiket setor pertama setelah botolmu terisi.</div>
            : <div className="list">{rows.map((r) => (
              <div className="it" key={r.id}>
                <span className="av t">{r.grade_verified ?? r.grade_claimed}</span>
                <div><Link href={`/tiket/${r.code}`}><b>{r.code}</b></Link><br /><span className="muted">{liters(Number(r.liters_verified ?? r.liters_claimed))} di {r.drop_points?.name ?? "drop point"} · {dateTime(r.created_at)}</span></div>
                <span className={`tag ${STATUS_TAG[r.status]}`}>{STATUS_LABEL[r.status]}{r.points ? ` +${num(r.points)}` : ""}</span>
              </div>
            ))}</div>}
        </div>
      </div>
    </>
  );
}
