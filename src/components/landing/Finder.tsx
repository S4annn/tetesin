"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { num, rupiah, pointsFor } from "@/lib/format";
import type { Grade, Settings } from "@/lib/types";
import { useLang } from "@/components/prefs/LangProvider";

// Kalkulator perkiraan poin di bawah hero. Angka dihitung dengan rumus yang sama dengan database.
export default function Finder({ settings, live, loggedIn }: { settings: Settings; live: boolean; loggedIn: boolean }) {
  const router = useRouter();
  const { t } = useLang();
  const [n, setN] = useState(2);
  const [size, setSize] = useState(1);
  const [grade, setGrade] = useState<Grade>("A");
  const l = Math.round(n * size * 100) / 100;
  const pts = pointsFor(l, grade, settings.depositor_share, settings);

  return (
    <div className="wrap finderWrap">
      <form className="finder in2" aria-label={t("Hitung perkiraan poin setoran", "Estimate points for a deposit")} noValidate
        onSubmit={(e) => { e.preventDefault(); router.push(loggedIn ? "/peta" : "/masuk?next=%2Fpeta"); }}>
        <div className="ff"><label htmlFor="fBotol">{t("Jumlah botol", "Bottles")}</label>
          <select id="fBotol" value={n} onChange={(e) => setN(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((v) => <option key={v} value={v}>{v} {t("botol", v > 1 ? "bottles" : "bottle")}</option>)}
          </select></div>
        <div className="ff"><label htmlFor="fSize">{t("Ukuran botol", "Bottle size")}</label>
          <select id="fSize" value={size} onChange={(e) => setSize(Number(e.target.value))}>
            <option value={0.6}>600 ml</option><option value={1}>{t("1 liter", "1 litre")}</option><option value={1.5}>{t("1,5 liter", "1.5 litres")}</option>
          </select></div>
        <div className="ff"><label htmlFor="fGrade">{t("Kondisi minyak", "Oil condition")}</label>
          <select id="fGrade" value={grade} onChange={(e) => setGrade(e.target.value as Grade)}>
            <option value="A">{t("Sudah disaring", "Strained")}</option><option value="B">{t("Masih ada remah", "Has crumbs")}</option>
          </select></div>
        <div className="ff"><label htmlFor="fOut">{t("Perkiraan poin", "Estimated points")}</label>
          <output id="fOut" htmlFor="fBotol fSize fGrade" className="fout">{num(pts)} {t("poin", "points")}<small>≈ {rupiah(pts * settings.rupiah_per_point)}</small></output></div>
        <button className="go" type="submit" aria-label={t("Cari drop point terdekat di peta", "Find the nearest drop point on the map")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 3a7.5 7.5 0 0 1 5.96 12.06l4.24 4.24-1.4 1.4-4.24-4.24A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z" /></svg>
          <span className="gl">{t("Cari drop point di peta", "Find drop points on the map")}</span>
        </button>
      </form>
      <p className="fres in3" aria-live="polite">
        {t(<>{num(l, 2)} L jelantah, sekitar <b>{num(pts)} poin</b> (setara {rupiah(pts * settings.rupiah_per_point)}).</>,
          <>{num(l, 2)} L of used oil, about <b>{num(pts)} points</b> (worth {rupiah(pts * settings.rupiah_per_point)}).</>)}{" "}
        {live ? t("Dihitung dari harga yang berlaku sekarang.", "Based on the current price.")
          : t(<><span className="tag as">harga contoh</span> Harga asli diatur admin.</>, <><span className="tag as">sample price</span> The real price is set by an admin.</>)}
      </p>
    </div>
  );
}
