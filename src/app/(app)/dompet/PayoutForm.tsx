"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage, METHOD_LABEL, num, rupiah } from "@/lib/format";
import type { PayoutMethod } from "@/lib/types";

const HINT: Record<PayoutMethod, string> = { ewallet: "Nomor e-wallet dan nama aplikasinya, misalnya 0812xxxx (DANA)", pulsa: "Nomor HP penerima pulsa", voucher: "Nama warung mitra yang kamu pilih" };

export default function PayoutForm({ points, min, rupiahPerPoint, pending }: { points: number; min: number; rupiahPerPoint: number; pending: boolean }) {
  const router = useRouter();
  const [amount, setAmount] = useState(String(Math.max(min, Math.floor(points / 100) * 100)));
  const [method, setMethod] = useState<PayoutMethod>("ewallet");
  const [target, setTarget] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const n = Math.floor(Number(amount));
  const blocked = pending || points < min;

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setOk("");
    if (!Number.isFinite(n) || n < min) { setErr(`Minimal ${num(min)} poin.`); return; }
    if (n > points) { setErr("Poin tidak cukup."); return; }
    if (target.trim().length < 4) { setErr("Isi tujuan pencairan."); return; }
    setBusy(true); setErr("");
    const { error } = await createClient().rpc("request_payout", { p_points: n, p_method: method, p_target: target.trim() });
    setBusy(false);
    if (error) { setErr(errorMessage(error)); return; }
    setOk("Pengajuan terkirim. Status bisa dilihat di daftar pencairan."); setTarget(""); router.refresh();
  }

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2 style={{ fontSize: 22 }}>Cairkan poin</h2>
      {pending && <p className="notice">Masih ada pencairan yang diproses. Pengajuan baru bisa dibuat setelah itu selesai.</p>}
      {!pending && points < min && <p className="notice">Saldo minimal untuk pencairan {num(min)} poin. Saldo kamu {num(points)} poin.</p>}
      <fieldset disabled={blocked || busy} style={{ border: 0, padding: 0, margin: 0 }}>
        <label htmlFor="amt">Jumlah poin</label>
        <input id="amt" type="number" inputMode="numeric" min={min} max={points} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <p className="field-hint">Setara {rupiah((Number.isFinite(n) ? n : 0) * rupiahPerPoint)}</p>
        <label htmlFor="met">Tujuan</label>
        <select id="met" value={method} onChange={(e) => setMethod(e.target.value as PayoutMethod)}>
          {(Object.keys(METHOD_LABEL) as PayoutMethod[]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
        </select>
        <label htmlFor="tgt">Detail tujuan</label>
        <input id="tgt" type="text" maxLength={80} value={target} onChange={(e) => setTarget(e.target.value)} placeholder={HINT[method]} />
        {err && <div className="err" role="alert">{err}</div>}
        {ok && <div className="okmsg" role="status" style={{ marginTop: 12 }}>{ok}</div>}
        <div className="row"><button className="btn" type="submit" style={{ flex: 1 }}>{busy ? "Mengirim..." : "Ajukan pencairan"}</button></div>
      </fieldset>
    </form>
  );
}
