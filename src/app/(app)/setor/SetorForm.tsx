"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { distance, errorMessage, liters, num, pointsFor } from "@/lib/format";
import type { Deposit, Grade, NearDropPoint, Settings } from "@/lib/types";
import { useLang } from "@/components/prefs/LangProvider";

export default function SetorForm({ list, settings, initialDp, hasKos, onlyOwn = false, needPhone = false }: { list: NearDropPoint[]; settings: Settings; initialDp?: string; hasKos: boolean; onlyOwn?: boolean; needPhone?: boolean }) {
  const router = useRouter();
  const { lang, t } = useLang();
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
    if (!dp) { setErr(t("Pilih drop point dulu.", "Choose a drop point first.")); return; }
    if (!valid) { setErr(t("Isi jumlah liter antara 0,1 dan 20.", "Enter an amount between 0.1 and 20 litres.")); return; }
    setBusy(true); setErr("");
    const { data, error } = await createClient().rpc("create_deposit", { p_drop_point: dp, p_liters: lv, p_grade: grade });
    if (error) { setBusy(false); setErr(errorMessage(error, lang)); return; }
    router.push(`/tiket/${(data as Deposit).code}`);
  }

  if (needPhone) return (
    <div className="empty"><b>{t("Isi nomor HP dulu", "Add your phone number first")}</b>{t("Satu nomor HP hanya untuk satu akun. Ini menjaga poin tidak diakali dengan akun ganda.", "Each phone number can only belong to one account. This keeps points from being gamed with duplicate accounts.")} <Link className="btn sm" href="/profil?next=/setor">{t("Isi di Profil", "Add it in Profile")}</Link></div>
  );
  if (list.length === 0 && onlyOwn) return (
    <div className="empty"><b>{t("Drop point aktif saat ini milikmu sendiri", "The only active drop points are yours")}</b>{t("Kamu tidak bisa menyetor ke drop point milikmu sendiri. Tiket bisa dibuat begitu ada drop point aktif milik orang lain.", "You can't deposit at your own drop point. You can create a ticket once someone else's drop point is active.")}</div>
  );
  if (list.length === 0) return (
    <div className="empty"><b>{t("Belum ada drop point aktif", "No active drop points yet")}</b>{t("Belum bisa membuat tiket.", "You can't create a ticket yet.")} <Link href="/peta">{t("Buka peta", "Open the map")}</Link> {t("untuk mengecek lagi nanti.", "to check again later.")}</div>
  );

  return (
    <form className="split" onSubmit={submit} noValidate>
      <div className="card">
        <h2 style={{ fontSize: 22 }} id="dpL">{t("1. Pilih drop point", "1. Choose a drop point")}</h2>
        {!hasKos && <p className="muted">{t("Urutan berdasarkan pusat kota.", "Sorted from the city centre.")} <Link href="/peta">{t("Tandai lokasimu", "Mark your location")}</Link> {t("supaya yang terdekat di atas.", "so the nearest show first.")}</p>}
        <div className="opts" role="group" aria-labelledby="dpL">
          {list.slice(0, 12).map((d) => {
            const full = Number(d.fill_liters) / Number(d.capacity_liters) >= 0.95;
            return (
              <button key={d.id} type="button" className="opt" aria-pressed={dp === d.id} disabled={full} onClick={() => { setDp(d.id); setErr(""); }}>
                <b>{d.name}</b>{distance(d.distance_m)} · {full ? t("penuh", "full") : `${liters(Number(d.capacity_liters) - Number(d.fill_liters))} ${t("tersisa", "left")}`}
              </button>
            );
          })}
        </div>
      </div>
      <div className="card">
        <h2 style={{ fontSize: 22 }}>{t("2. Isi setoran", "2. Deposit details")}</h2>
        <label htmlFor="liters">{t("Perkiraan jumlah (liter)", "Estimated amount (litres)")}</label>
        <input id="liters" type="number" inputMode="decimal" min={0.1} max={20} step={0.1} value={l} onChange={(e) => setL(e.target.value)} />
        <p className="field-hint">{t("Penjaga akan menimbang ulang. Poin dihitung dari hasil timbangan dan masuk saldo setelah pengepul menjemput jerigen.", "The attendant will weigh it again. Points are based on the weighed amount and reach your balance once a collector picks up the jerrycan.")}</p>
        <label id="gL">{t("Kondisi minyak", "Oil condition")}</label>
        <div className="seg" role="group" aria-labelledby="gL" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <button type="button" aria-pressed={grade === "A"} onClick={() => setGrade("A")}>{t("Sudah disaring", "Strained")}</button>
          <button type="button" aria-pressed={grade === "B"} onClick={() => setGrade("B")}>{t("Masih ada remah", "Has crumbs")}</button>
        </div>
        <p style={{ marginTop: 16 }}>{t("Perkiraan", "Estimate")}: <b>{num(est)} {t("poin", "points")}</b></p>
        {err && <div className="err" role="alert">{err}</div>}
        <div className="row"><button className="btn" type="submit" style={{ flex: 1 }} disabled={busy}>{busy ? t("Membuat tiket...", "Creating ticket...") : t("Buat tiket setor", "Create deposit ticket")}</button></div>
        <p className="muted" style={{ marginTop: 12 }}>{t(`Tiket berlaku 3 hari. Batas ${num(settings.max_liters_per_day)} L per hari.`, `Tickets are valid for 3 days. Limit ${num(settings.max_liters_per_day)} L per day.`)}</p>
      </div>
    </form>
  );
}
