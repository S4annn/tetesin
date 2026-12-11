"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Map, type Pin } from "@/components/map";
import { createClient } from "@/lib/supabase/client";
import { distance, errorMessage, liters } from "@/lib/format";
import type { NearDropPoint } from "@/lib/types";
import { useLang } from "@/components/prefs/LangProvider";

const FALLBACK = { lat: -6.1754, lng: 106.8272 }; // titik awal peta (Jakarta) sebelum lokasi diketahui
type Pt = { lat: number; lng: number };

export default function MapClient({ kos, canSetor }: { kos: Pt | null; canSetor: boolean }) {
  const router = useRouter();
  const { lang, t } = useLang();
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
      if (error) { setErr(errorMessage(error, lang)); setList([]); return; }
      setErr(""); setList(data as NearDropPoint[]);
    });
    return () => { live = false; };
  }, [origin.lat, origin.lng, lang]);

  function locate() {
    if (!navigator.geolocation) { setErr(t("Browser ini tidak mendukung lokasi. Klik peta untuk memilih titik.", "This browser doesn't support location. Click the map to pick a spot.")); return; }
    setBusy(true); setErr("");
    navigator.geolocation.getCurrentPosition(
      (pos) => { setBusy(false); setPick(null); setHere({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setMsg(""); },
      () => { setBusy(false); setErr(t("Izin lokasi ditolak atau tidak tersedia. Klik peta untuk memilih titik kos.", "Location permission was denied or isn't available. Click the map to pick where you live.")); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function saveKos() {
    const p = pick ?? here; if (!p) return;
    setBusy(true); setErr(""); setMsg("");
    const { data: u } = await createClient().auth.getUser();
    const { error } = await createClient().from("profiles").update({ kos_lat: p.lat, kos_lng: p.lng }).eq("id", u.user?.id ?? "");
    setBusy(false);
    if (error) { setErr(errorMessage(error, lang)); return; }
    setMsg(t("Lokasi kos tersimpan.", "Home location saved.")); setHere(p); setPick(null); router.refresh();
  }

  const pins: Pin[] = [
    ...(list ?? []).map((d) => ({ id: d.id, lat: d.lat, lng: d.lng, label: `${d.name} · ${distance(d.distance_m)}`, kind: (Number(d.fill_liters) / Number(d.capacity_liters) >= 0.95 ? "dp-full" : "dp") as Pin["kind"] })),
    ...(here ? [{ id: "me", lat: here.lat, lng: here.lng, label: t("Lokasi kos", "Your home"), kind: "me" as const }] : []),
    ...(pick ? [{ id: "pick", lat: pick.lat, lng: pick.lng, label: t("Titik dipilih", "Selected spot"), kind: "pick" as const }] : []),
  ];

  return (
    <div className="split">
      <div className="stack">
        <Map center={origin} pins={pins} label={t("Peta drop point", "Drop point map")} onPick={(lat, lng) => { setPick({ lat, lng }); setMsg(""); }} onSelect={setSel} />
        <div className="row" style={{ marginTop: 0 }}>
          <button className="btn sec sm" type="button" onClick={locate} disabled={busy}>{t("Pakai lokasi saya", "Use my location")}</button>
          <button className="btn sm" type="button" onClick={saveKos} disabled={busy || (!pick && !here) || (!pick && here === kos)}>{t("Simpan sebagai lokasi kos", "Save as my home")}</button>
        </div>
        <p className="muted" style={{ margin: 0 }}>{t("Klik peta untuk memilih titik lain. Lingkaran oranye: drop point, merah: hampir penuh, hijau: kos kamu.", "Click the map to pick another spot. Orange circle: drop point, red: nearly full, green: your home.")}</p>
        {err && <div className="err" role="alert">{err}</div>}
        {msg && <div className="okmsg" role="status">{msg}</div>}
      </div>
      <div className="card">
        <h2 style={{ fontSize: 22 }}>{t("Terdekat dari", "Nearest to")} {pick ? t("titik dipilih", "the selected spot") : here ? t("kos", "your home") : t("pusat peta", "the map centre")}</h2>
        {list === null ? <p className="loading">{t("Mencari drop point...", "Finding drop points...")}</p>
          : list.length === 0 ? <div className="empty"><b>{t("Belum ada drop point aktif", "No active drop points yet")}</b>{t("Warung di dekatmu bisa mendaftar lewat menu Jadi mitra.", "Shops near you can sign up through Become a partner.")}</div>
          : <div className="list">{list.map((d) => {
            const pct = Math.min(100, (Number(d.fill_liters) / Number(d.capacity_liters)) * 100);
            const full = pct >= 95;
            return (
              <div className="it" key={d.id} style={sel === d.id ? { background: "var(--surf2)", borderRadius: 12 } : undefined}>
                <span className="av">{Math.round(pct)}%</span>
                <div><b>{d.name}</b> {full && <span className="tag red">{t("Penuh", "Full")}</span>}<br />
                  <span className="muted">{distance(d.distance_m)} · {d.address} · {d.open_24h ? t("Buka 24 jam", "Open 24 hours") : d.hours || t("Jam buka belum diisi", "Hours not set")}</span>
                  <div className="meter"><i className={full ? "full" : ""} style={{ width: `${pct}%` }} /></div>
                  <span className="muted">{liters(Number(d.fill_liters))} {t("dari", "of")} {liters(Number(d.capacity_liters))}</span>
                </div>
                {canSetor && !full ? <Link className="btn sm" href={`/setor?dp=${d.id}`}>{t("Setor", "Deposit")}</Link> : <span />}
              </div>
            );
          })}</div>}
      </div>
    </div>
  );
}
