"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { distance, errorMessage, liters, num, pointsFor } from "@/lib/format";
import type { Deposit, Grade, NearDropPoint, Settings } from "@/lib/types";

export default function SetorForm({ list, settings, initialDp, hasKos }: { list: NearDropPoint[]; settings: Settings; initialDp?: string; hasKos: boolean }) {
  const router = useRouter();
  const [dp, setDp] = useState(list.some((d) => d.id === initialDp) ? initialDp! : "");
  const [l, setL] = useState("1");
  const [grade, setGrade] = useState<Grade>("A");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const lv = Number(l.replace(",", "."));
  const valid = Number.isFinite(lv) && lv >= 0.1 && lv <= 20;
  const est = valid ? pointsFor(lv, grade, settings.depositor_share, settings) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!dp) { setErr("Pilih drop point dulu."); return; }
    if (!valid) { setErr("Isi jumlah liter antara 0,1 dan 20."); return; }
    setBusy(true); setErr("");
    const { data, error } = await createClient().rpc("create_deposit", { p_drop_point: dp, p_liters: lv, p_grade: grade });
    if (error) { setBusy(false); setErr(errorMessage(error)); return; }
    router.push(`/tiket/${(data as Deposit).code}`);
  }

  if (list.length === 0) return (
    <div className="empty"><b>Belum ada drop point aktif</b>Belum bisa membuat tiket. <Link href="/peta">Buka peta</Link> untuk mengecek lagi nanti.</div>
  );

  return (
    <form className="split" onSubmit={submit} noValidate>
      <div className="card">
        <h2 style={{ fontSize: 22 }} id="dpL">1. Pilih drop point</h2>
        {!hasKos && <p className="muted">Urutan berdasarkan pusat kota. <Link href="/peta">Tandai lokasi kos</Link> supaya yang terdekat di atas.</p>}
        <div className="opts" role="group" aria-labelledby="dpL">
          {list.slice(0, 12).map((d) => {
            const full = Number(d.fill_liters) / Number(d.capacity_liters) >= 0.95;
            return (
              <button key={d.id} type="button" className="opt" aria-pressed={dp === d.id} disabled={full} onClick={() => { setDp(d.id); setErr(""); }}>
                <b>{d.name}</b>{distance(d.distance_m)} · {full ? "penuh" : `${liters(Number(d.capacity_liters) - Number(d.fill_liters))} tersisa`}
              </button>
            );
          })}
        </div>
      </div>
      <div className="card">
        <h2 style={{ fontSize: 22 }}>2. Isi setoran</h2>
        <label htmlFor="liters">Perkiraan jumlah (liter)</label>
        <input id="liters" type="number" inputMode="decimal" min={0.1} max={20} step={0.1} value={l} onChange={(e) => setL(e.target.value)} />
        <p className="field-hint">Penjaga akan menimbang ulang. Poin dihitung dari hasil timbangan.</p>
        <label id="gL">Kondisi minyak</label>
        <div className="seg" role="group" aria-labelledby="gL" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <button type="button" aria-pressed={grade === "A"} onClick={() => setGrade("A")}>Sudah disaring</button>
          <button type="button" aria-pressed={grade === "B"} onClick={() => setGrade("B")}>Masih ada remah</button>
        </div>
        <p style={{ marginTop: 16 }}>Perkiraan: <b>{num(est)} poin</b></p>
        {err && <div className="err" role="alert">{err}</div>}
        <div className="row"><button className="btn" type="submit" style={{ flex: 1 }} disabled={busy}>{busy ? "Membuat tiket..." : "Buat tiket setor"}</button></div>
        <p className="muted" style={{ marginTop: 12 }}>Tiket berlaku 3 hari. Batas {num(settings.max_liters_per_day)} L per hari.</p>
      </div>
    </form>
  );
}
