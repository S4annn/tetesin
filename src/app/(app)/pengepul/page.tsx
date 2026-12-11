import type { Metadata } from "next";
import PageHead from "@/components/app/PageHead";
import PickupForm from "./PickupForm";
import { requireProfile } from "@/lib/auth";
import { dateTime, liters, rupiah } from "@/lib/format";
import type { DropPoint, Pickup } from "@/lib/types";

export const metadata: Metadata = { title: "Daftar jemput" };

export default async function PengepulPage() {
  const { supabase, user } = await requireProfile("/pengepul", ["pengepul"]);
  const [dps, pk] = await Promise.all([
    supabase.from("drop_points").select("*").eq("status", "aktif").gt("fill_liters", 0),
    supabase.from("pickups").select("*, drop_points(name)").eq("collector_id", user.id).order("created_at", { ascending: false }).limit(20),
  ]);
  // Urutan jemput: jerigen paling penuh (persen kapasitas) lebih dulu.
  const list = ((dps.data ?? []) as DropPoint[]).sort((a, b) => b.fill_liters / b.capacity_liters - a.fill_liters / a.capacity_liters);
  const history = (pk.data ?? []) as (Pickup & { drop_points: { name: string } | null })[];

  return (
    <>
      <PageHead title="Daftar jemput" sub="Drop point diurutkan dari jerigen paling penuh." />
      <div className="split">
        <div className="card">
          {dps.error ? <div className="err" role="alert">Daftar drop point gagal dimuat.</div>
            : list.length === 0 ? <div className="empty"><b>Semua jerigen kosong</b>Belum ada minyak yang perlu dijemput.</div>
            : <div className="list">{list.map((d, i) => {
              const pct = Math.min(100, (Number(d.fill_liters) / Number(d.capacity_liters)) * 100);
              return (
                <div className="it" key={d.id} style={{ gridTemplateColumns: "auto minmax(0,1fr)" }}>
                  <span className="av t">{i + 1}</span>
                  <div>
                    <b>{d.name}</b> {pct >= 90 && <span className="tag red">Segera</span>}<br />
                    <span className="muted">{d.address} · <a href={`https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lng}#map=18/${d.lat}/${d.lng}`} target="_blank" rel="noreferrer">buka peta</a></span>
                    <div className="meter"><i className={pct >= 90 ? "full" : ""} style={{ width: `${pct}%` }} /></div>
                    <span className="muted">{liters(Number(d.fill_liters))} dari {liters(Number(d.capacity_liters))}</span>
                    <PickupForm dp={d.id} fill={Number(d.fill_liters)} />
                  </div>
                </div>
              );
            })}</div>}
        </div>
        <div className="card">
          <h2 style={{ fontSize: 22 }}>Riwayat jemput</h2>
          {history.length === 0 ? <div className="empty"><b>Belum ada jemputan</b>Catatan muncul setelah kamu menandai jerigen diangkut.</div>
            : <div className="list">{history.map((p) => (
              <div className="it" key={p.id}>
                <span className="av">{Math.round(Number(p.liters))}</span>
                <div><b>{p.drop_points?.name ?? "Drop point"}</b><br /><span className="muted">{liters(Number(p.liters))} · {rupiah(Number(p.liters) * Number(p.price_per_liter))} · {dateTime(p.created_at)}</span></div>
                <span />
              </div>
            ))}</div>}
        </div>
      </div>
    </>
  );
}
