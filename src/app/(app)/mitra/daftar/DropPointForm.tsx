"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Map } from "@/components/map";
import { createClient } from "@/lib/supabase/client";
import { errorMessage, missingFn } from "@/lib/format";
import { useLang } from "@/components/prefs/LangProvider";
import { geoMessage, locateDevice, type GeoFail } from "@/lib/geo";

type Pt = { lat: number; lng: number };
const FALLBACK = { lat: -6.1754, lng: 106.8272 };

// admin: drop point langsung aktif (tanpa antrean), dipakai admin untuk mengisi drop point pertama.
export default function DropPointForm({ start, admin = false }: { start: Pt | null; admin?: boolean }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const [f, setF] = useState({ name: "", address: "", hours: "", open24: false, cap: "20" });
  const [pt, setPt] = useState<Pt | null>(null);
  const [center, setCenter] = useState<Pt>(start ?? FALLBACK);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const [finding, setFinding] = useState(false);
  function locate() {
    setFinding(true); setErr("");
    locateDevice().then(
      (q) => { setFinding(false); setPt(q); setCenter(q); },
      (f: GeoFail) => { setFinding(false); setErr(geoMessage(f, t)); },
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setOk("");
    const cap = Number(f.cap);
    if (f.name.trim().length < 3) return setErr(t("Nama tempat minimal 3 huruf.", "The place name needs at least 3 letters."));
    if (f.address.trim().length < 3) return setErr(t("Isi alamat atau patokan.", "Fill in an address or landmark."));
    if (!f.open24 && !f.hours.trim()) return setErr(t("Isi jam buka, atau centang buka 24 jam.", "Fill in opening hours, or tick open 24 hours."));
    if (!Number.isFinite(cap) || cap < 5 || cap > 1000) return setErr(t("Kapasitas antara 5 dan 1000 liter.", "Capacity must be between 5 and 1000 litres."));
    if (!pt) return setErr(t("Tandai lokasi di peta.", "Mark the location on the map."));
    setBusy(true); setErr("");
    const sb = createClient();
    const { data, error } = await sb.from("drop_points").insert({
      name: f.name.trim(), address: f.address.trim(), hours: f.open24 ? "" : f.hours.trim(), open_24h: f.open24, capacity_liters: cap, lat: pt.lat, lng: pt.lng,
    }).select("id").single();
    if (error) { setBusy(false); return setErr(errorMessage(error, lang)); }
    if (admin) {
      let r = await sb.rpc("set_drop_point_status", { p_id: (data as { id: string }).id, p_status: "aktif", p_note: t("Ditambahkan admin", "Added by an admin") });
      if (r.error && missingFn(r.error)) r = await sb.rpc("set_drop_point_status", { p_id: (data as { id: string }).id, p_status: "aktif" });
      if (r.error) { setBusy(false); return setErr(t("Drop point tersimpan tapi belum aktif. Setujui dari daftar di bawah. ", "The drop point was saved but isn't active yet. Approve it from the list below. ") + errorMessage(r.error, lang)); }
    }
    setBusy(false);
    setOk(admin
      ? t("Drop point aktif dan sudah tampil di peta.", "The drop point is active and on the map now.")
      : t("Pengajuan terkirim. Admin akan meninjau, lalu drop point tampil di peta.", "Submitted. An admin will review it, then the drop point appears on the map."));
    setF({ name: "", address: "", hours: "", open24: false, cap: "20" }); setPt(null); router.refresh();
  }

  return (
    <form className="split" onSubmit={submit} noValidate>
      <div className="card">
        <label htmlFor="dn" style={{ marginTop: 0 }}>{t("Nama tempat", "Place name")}</label>
        <input id="dn" type="text" maxLength={80} value={f.name} onChange={set("name")} placeholder={t("contoh: Warung Bu Sri", "e.g. Warung Bu Sri")} />
        <label htmlFor="da">{t("Alamat atau patokan", "Address or landmark")}</label>
        <input id="da" type="text" maxLength={160} value={f.address} onChange={set("address")} placeholder={t("Jl. Kenanga 12, depan musala", "Jl. Kenanga 12, opposite the prayer room")} />
        <label htmlFor="dh">{t("Jam buka", "Opening hours")}</label>
        <input id="dh" type="text" maxLength={60} value={f.hours} onChange={set("hours")} disabled={f.open24} placeholder={t("07.00 sampai 21.00", "07:00 to 21:00")} />
        <label style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 600 }}><input type="checkbox" checked={f.open24} onChange={set("open24")} style={{ width: 22, height: 22 }} />{t("Buka 24 jam", "Open 24 hours")}</label>
        <label htmlFor="dc">{t("Kapasitas jerigen (liter)", "Jerrycan capacity (litres)")}</label>
        <input id="dc" type="number" inputMode="numeric" min={5} max={1000} value={f.cap} onChange={set("cap")} />
        {err && <div className="err" role="alert">{err}</div>}
        {ok && <div className="okmsg" role="status" style={{ marginTop: 12 }}>{ok}</div>}
        <div className="row"><button className="btn" type="submit" disabled={busy}>{busy ? t("Mengirim...", "Sending...") : admin ? t("Tambah dan aktifkan", "Add and activate") : t("Ajukan drop point", "Submit drop point")}</button></div>
      </div>
      <div className="stack">
        <Map center={center} pins={pt ? [{ id: "pick", ...pt, label: t("Lokasi drop point", "Drop point location"), kind: "pick" }] : []} onPick={(lat, lng) => setPt({ lat, lng })} label={t("Pilih lokasi drop point", "Choose the drop point location")} />
        <div className="row" style={{ marginTop: 0 }}><button className="btn sec sm" type="button" onClick={locate} disabled={finding}>{finding ? t("Mencari lokasi...", "Finding location...") : t("Pakai lokasi saya", "Use my location")}</button></div>
        <p className="muted" style={{ margin: 0 }}>{pt ? t("Lokasi ditandai. Klik peta lagi untuk memindahkan.", "Location marked. Click the map again to move it.") : t("Klik peta tepat di lokasi tempatmu.", "Click the map exactly where your place is.")}</p>
      </div>
    </form>
  );
}
