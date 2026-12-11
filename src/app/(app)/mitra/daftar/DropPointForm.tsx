"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Map } from "@/components/map";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";

type Pt = { lat: number; lng: number };
const FALLBACK = { lat: -6.1754, lng: 106.8272 };

export default function DropPointForm({ start }: { start: Pt | null }) {
  const router = useRouter();
  const [f, setF] = useState({ name: "", address: "", hours: "", open24: false, cap: "20" });
  const [pt, setPt] = useState<Pt | null>(null);
  const [center, setCenter] = useState<Pt>(start ?? FALLBACK);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  function locate() {
    navigator.geolocation?.getCurrentPosition(
      (p) => { const q = { lat: p.coords.latitude, lng: p.coords.longitude }; setPt(q); setCenter(q); },
      () => setErr("Izin lokasi ditolak. Klik peta untuk menandai lokasi."),
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setOk("");
    const cap = Number(f.cap);
    if (f.name.trim().length < 3) return setErr("Nama tempat minimal 3 huruf.");
    if (f.address.trim().length < 3) return setErr("Isi alamat atau patokan.");
    if (!f.open24 && !f.hours.trim()) return setErr("Isi jam buka, atau centang buka 24 jam.");
    if (!Number.isFinite(cap) || cap < 5 || cap > 1000) return setErr("Kapasitas antara 5 dan 1000 liter.");
    if (!pt) return setErr("Tandai lokasi di peta.");
    setBusy(true); setErr("");
    const { error } = await createClient().from("drop_points").insert({
      name: f.name.trim(), address: f.address.trim(), hours: f.open24 ? "" : f.hours.trim(), open_24h: f.open24, capacity_liters: cap, lat: pt.lat, lng: pt.lng,
    });
    setBusy(false);
    if (error) return setErr(errorMessage(error));
    setOk("Pengajuan terkirim. Admin akan meninjau, lalu drop point tampil di peta.");
    setF({ name: "", address: "", hours: "", open24: false, cap: "20" }); setPt(null); router.refresh();
  }

  return (
    <form className="split" onSubmit={submit} noValidate>
      <div className="card">
        <label htmlFor="dn" style={{ marginTop: 0 }}>Nama tempat</label>
        <input id="dn" type="text" maxLength={80} value={f.name} onChange={set("name")} placeholder="contoh: Warung Bu Sri" />
        <label htmlFor="da">Alamat atau patokan</label>
        <input id="da" type="text" maxLength={160} value={f.address} onChange={set("address")} placeholder="Jl. Kenanga 12, depan musala" />
        <label htmlFor="dh">Jam buka</label>
        <input id="dh" type="text" maxLength={60} value={f.hours} onChange={set("hours")} disabled={f.open24} placeholder="07.00 sampai 21.00" />
        <label style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 600 }}><input type="checkbox" checked={f.open24} onChange={set("open24")} style={{ width: 22, height: 22 }} />Buka 24 jam</label>
        <label htmlFor="dc">Kapasitas jerigen (liter)</label>
        <input id="dc" type="number" inputMode="numeric" min={5} max={1000} value={f.cap} onChange={set("cap")} />
        {err && <div className="err" role="alert">{err}</div>}
        {ok && <div className="okmsg" role="status" style={{ marginTop: 12 }}>{ok}</div>}
        <div className="row"><button className="btn" type="submit" disabled={busy}>{busy ? "Mengirim..." : "Ajukan drop point"}</button></div>
      </div>
      <div className="stack">
        <Map center={center} pins={pt ? [{ id: "pick", ...pt, label: "Lokasi drop point", kind: "pick" }] : []} onPick={(lat, lng) => setPt({ lat, lng })} label="Pilih lokasi drop point" />
        <div className="row" style={{ marginTop: 0 }}><button className="btn sec sm" type="button" onClick={locate}>Pakai lokasi saya</button></div>
        <p className="muted" style={{ margin: 0 }}>{pt ? "Lokasi ditandai. Klik peta lagi untuk memindahkan." : "Klik peta tepat di lokasi tempatmu."}</p>
      </div>
    </form>
  );
}
