import type { Metadata } from "next";
import PageHead from "@/components/app/PageHead";
import DropPointForm from "./DropPointForm";
import { requireProfile } from "@/lib/auth";
import { date, liters } from "@/lib/format";
import type { DropPoint } from "@/lib/types";

export const metadata: Metadata = { title: "Daftarkan drop point" };

export default async function DaftarMitraPage() {
  const { supabase, user, profile } = await requireProfile("/mitra/daftar");
  const { data } = await supabase.from("drop_points").select("*").eq("owner_id", user.id).order("created_at", { ascending: false });
  const mine = (data ?? []) as DropPoint[];
  const kos = profile.kos_lat != null && profile.kos_lng != null ? { lat: profile.kos_lat, lng: profile.kos_lng } : null;
  return (
    <>
      <PageHead title="Daftarkan drop point" sub="Warung, laundry, kantin, atau pos satpam dengan sedikit tempat untuk jerigen." />
      {mine.length > 0 && (
        <div className="card" style={{ marginBottom: 18 }}>
          <h2 style={{ fontSize: 22 }}>Pengajuanmu</h2>
          <div className="list">{mine.map((d) => (
            <div className="it" key={d.id}>
              <span className="av">{d.status === "aktif" ? "✓" : "…"}</span>
              <div><b>{d.name}</b><br /><span className="muted">{d.address} · kapasitas {liters(Number(d.capacity_liters))} · diajukan {date(d.created_at)}</span></div>
              <span className={`tag ${d.status === "aktif" ? "ok" : d.status === "menunggu" ? "wait" : "red"}`}>{d.status === "aktif" ? "Aktif" : d.status === "menunggu" ? "Menunggu tinjauan" : "Nonaktif"}</span>
            </div>
          ))}</div>
        </div>
      )}
      <DropPointForm start={kos} />
    </>
  );
}
