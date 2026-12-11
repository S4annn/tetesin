"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage, labels, num, rupiah } from "@/lib/format";
import { useLang } from "@/components/prefs/LangProvider";
import type { PayoutMethod } from "@/lib/types";

const HINT: Record<PayoutMethod, [string, string]> = {
  ewallet: ["Nomor e-wallet dan nama aplikasinya, misalnya 0812xxxx (DANA)", "E-wallet number and app name, e.g. 0812xxxx (DANA)"],
  pulsa: ["Nomor HP penerima pulsa", "Phone number to top up"],
  voucher: ["Nama warung mitra yang kamu pilih", "Name of the partner shop you choose"],
};

export default function PayoutForm({ points, min, rupiahPerPoint, pending }: { points: number; min: number; rupiahPerPoint: number; pending: boolean }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const METHOD_LABEL = labels(lang).method;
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
    if (!Number.isFinite(n) || n < min) { setErr(t(`Minimal ${num(min)} poin.`, `Minimum ${num(min)} points.`)); return; }
    if (n > points) { setErr(t("Poin tidak cukup.", "Not enough points.")); return; }
    if (target.trim().length < 4) { setErr(t("Isi tujuan pencairan.", "Fill in where to send it.")); return; }
    setBusy(true); setErr("");
    const { error } = await createClient().rpc("request_payout", { p_points: n, p_method: method, p_target: target.trim() });
    setBusy(false);
    if (error) { setErr(errorMessage(error, lang)); return; }
    setOk(t("Pengajuan terkirim. Status bisa dilihat di daftar pencairan.", "Request sent. You can follow its status in the cash-out list.")); setTarget(""); router.refresh();
  }

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2 style={{ fontSize: 22 }}>{t("Cairkan poin", "Cash out points")}</h2>
      {pending && <p className="notice">{t("Masih ada pencairan yang diproses. Pengajuan baru bisa dibuat setelah itu selesai.", "A cash-out is still being processed. You can make a new request once it's done.")}</p>}
      {!pending && points < min && <p className="notice">{t(`Saldo minimal untuk pencairan ${num(min)} poin. Saldo kamu ${num(points)} poin.`, `The minimum to cash out is ${num(min)} points. Your balance is ${num(points)} points.`)}</p>}
      <fieldset disabled={blocked || busy} style={{ border: 0, padding: 0, margin: 0 }}>
        <label htmlFor="amt">{t("Jumlah poin", "Points")}</label>
        <input id="amt" type="number" inputMode="numeric" min={min} max={points} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <p className="field-hint">{t("Setara", "Worth")} {rupiah((Number.isFinite(n) ? n : 0) * rupiahPerPoint)}</p>
        <label htmlFor="met">{t("Tujuan", "Send to")}</label>
        <select id="met" value={method} onChange={(e) => setMethod(e.target.value as PayoutMethod)}>
          {(Object.keys(METHOD_LABEL) as PayoutMethod[]).map((m) => <option key={m} value={m}>{METHOD_LABEL[m]}</option>)}
        </select>
        <label htmlFor="tgt">{t("Detail tujuan", "Destination details")}</label>
        <input id="tgt" type="text" maxLength={80} value={target} onChange={(e) => setTarget(e.target.value)} placeholder={t(...HINT[method])} />
        {err && <div className="err" role="alert">{err}</div>}
        {ok && <div className="okmsg" role="status" style={{ marginTop: 12 }}>{ok}</div>}
        <div className="row"><button className="btn" type="submit" style={{ flex: 1 }}>{busy ? t("Mengirim...", "Sending...") : t("Ajukan pencairan", "Request cash-out")}</button></div>
      </fieldset>
    </form>
  );
}
