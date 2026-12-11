"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Map, type Pin } from "@/components/map";
import { createClient } from "@/lib/supabase/client";
import { distance, errorMessage, liters } from "@/lib/format";
import type { NearDropPoint } from "@/lib/types";

const FALLBACK = { lat: -6.1754, lng: 106.8272 }; // titik awal peta (Jakarta) sebelum lokasi diketahui
type Pt = { lat: number; lng: number };

export default function MapClient({ kos, canSetor }: { kos: Pt | null; canSetor: boolean }) {
  const router = useRouter();
  const [here, setHere] = useState<Pt | null>(kos);
  const [pick, setPick] = useState<Pt | null>(null);
  const [list, setList] = useState<NearDropPoint[] | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const origin = pick ?? here ?? FALLBACK;

  // Muat ulang daftar setiap titik asal berubah. setState hanya dipanggil setelah respons datang.
  useEffect(() => {
    let live = true;
    createClient().rpc("nearest_drop_points", { p_lat: origin.lat, p_lng: origin.lng, p_limit: 30 }).then(({ data, error }: { data: unknown; error: { message: string } | null }) => {
      if (!live) return;
      if (error) { setErr(errorMessage(error)); setList([]); return; }
      setErr(""); setList(data as NearDropPoint[]);
    });
    return () => { live = false; };
  }, [origin.lat, origin.lng]);

  function locate() {
    if (!navigator.geolocation) { setErr("Browser ini tidak mendukung lokasi. Klik peta untuk memilih titik."); return; }
    setBusy(true); setErr("");
    navigator.geolocation.getCurrentPosition(
      (pos) => { setBusy(false); setPick(null); setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setMsg(""); },
      () => { setBusy(false); setErr("Izin lokasi ditolak atau tidak tersedia. Klik peta untuk memilih titik kos."); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function saveKos() {
    const p = pick ?? here; if (!p) return;
    setBusy(true); setErr(""); setMsg("");
    const { data: u } = await createClient().auth.getUser();
    const { error } = await createClient().from("profiles").update({ kos_lat: p.lat, kos_lng: p.lng }).eq("id", u.user?.id ?? "");
    setBusy(false);
    if (error) { setErr(errorMessage(error)); return; }
    setMsg("Lokasi kos tersimpan."); setHere(p); setPick(null); router.refresh();
  }

  const pins: Pin[] = [
    ...(list ?? []).map((d) => ({ id: d.id, lat: d.lat, lng: d.lng, label: `${d.name} · ${distance(d.distance_m)}`, kind: (Number(d.fill_liters) / Number(d.capacity_liters) >= 0.95 ? "dp-full" : "dp") as Pin["kind"] })),
    ...(here ? [{ id: "me", lat: here.lat, lng: here.lng, label: "Lokasi kos", kind: "me" as const }] : []),
    ...(pick ? [{ id: "pick", lat: pick.lat, lng: pick.lng, label: "Titik dipilih", kind: "pick" as const }] : []),
  ];

  return (
    <div className="split">
      <div className="stack">
        <Map center={origin} pins={pins} label="Peta drop point" onPick={(lat, lng) => { setPick({ lat, lng }); setMsg(""); }} onSelect={setSel} />
        <div className="row" style={{ marginTop: 0 }}>
          <button className="btn sec sm" type="button" onClick={locate} disabled={busy}>Pakai lokasi saya</button>
          <button className="btn sm" type="button" onClick={saveKos} disabled={busy || (!pick && !here) || (!pick && here === kos)}>Simpan sebagai lokasi kos</button>
        </div>
        <p className="muted" style={{ margin: 0 }}>Klik peta untuk memilih titik lain. Lingkaran oranye: drop point, merah: hampir penuh, hijau: kos kamu.</p>
        {err && <div className="err" role="alert">{err}</div>}
        {msg && <div className="okmsg" role="status">{msg}</div>}
      </div>
      <div className="card">
        <h2 style={{ fontSize: 22 }}>Terdekat dari {pick ? "titik dipilih" : here ? "kos" : "pusat peta"}</h2>
        {list === null ? <p className="loading">Mencari drop point...</p>
          : list.length === 0 ? <div className="empty"><b>Belum ada drop point aktif</b>Warung di dekatmu bisa mendaftar lewat menu Jadi mitra.</div>
          : <div className="list">{list.map((d) => {
            const pct = Math.min(100, (Number(d.fill_liters) / Number(d.capacity_liters)) * 100);
            const full = pct >= 95;
            return (
              <div className="it" key={d.id} style={sel === d.id ? { background: "var(--surf2)", borderRadius: 12 } : undefined}>
                <span className="av">{Math.round(pct)}%</span>
                <div><b>{d.name}</b> {full && <span className="tag red">Penuh</span>}<br />
                  <span className="muted">{distance(d.distance_m)} · {d.address} · {d.open_24h ? "Buka 24 jam" : d.hours || "Jam buka belum diisi"}</span>
                  <div className="meter"><i className={full ? "full" : ""} style={{ width: `${pct}%` }} /></div>
                  <span className="muted">{liters(Number(d.fill_liters))} dari {liters(Number(d.capacity_liters))}</span>
                </div>
                {canSetor && !full ? <Link className="btn sm" href={`/setor?dp=${d.id}`}>Setor</Link> : <span />}
              </div>
            );
          })}</div>}
      </div>
    </div>
  );
}
