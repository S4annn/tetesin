"use client";
import Link from "next/link";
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

export default function PayoutForm({ points, min, rupiahPerPoint, pending, needPhone = false, bound = null, holdDays = 0 }: {
  points: number; min: number; rupiahPerPoint: number; pending: boolean; needPhone?: boolean; bound?: string | null; holdDays?: number;
}) {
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
  const blocked = pending || points < min || needPhone;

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
      {needPhone && <p className="notice">{t("Simpan nomor HP dulu sebelum mencairkan poin. ", "Save your phone number before cashing out. ")}<Link href="/profil?next=/dompet">{t("Isi nomor HP", "Add phone number")}</Link></p>}
      {!pending && !needPhone && points < min && <p className="notice">{t(`Minimal pencairan ${num(min)} poin. Yang bisa dicairkan sekarang ${num(points)} poin.`, `The minimum to cash out is ${num(min)} points. You can cash out ${num(points)} points now.`)}</p>}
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
        {method !== "voucher" && <p className="field-hint">{bound
          ? t(`Akun ini hanya bisa mencairkan ke nomor berakhiran ${bound}.`, `This account can only cash out to the number ending in ${bound}.`)
          : t("Nomor pertama yang kamu pakai akan terkunci untuk akun ini. Satu nomor hanya untuk satu akun.", "The first number you use is locked to this account. Each number belongs to one account.")}</p>}
        {holdDays > 0 && <p className="field-hint">{t(`Poin bisa dicairkan ${holdDays} hari setelah masuk, dan tetap diperiksa admin.`, `Points can be cashed out ${holdDays} days after they arrive, and an admin still checks each request.`)}</p>}
        {err && <div className="err" role="alert">{err}</div>}
        {ok && <div className="okmsg" role="status" style={{ marginTop: 12 }}>{ok}</div>}
        <div className="row"><button className="btn" type="submit" style={{ flex: 1 }}>{busy ? t("Mengirim...", "Sending...") : t("Ajukan pencairan", "Request cash-out")}</button></div>
      </fieldset>
    </form>
  );
}
