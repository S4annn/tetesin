"use client";
import { useState } from "react";
import { num, rupiah } from "@/lib/format";
import { useLang } from "@/components/prefs/LangProvider";
import type { Settings } from "@/lib/types";

// Perkiraan pendapatan mitra drop point per bulan dari liter yang diterima per minggu.
export default function MitraCalc({ settings }: { settings: Settings }) {
  const { t } = useLang();
  const [perWeek, setPerWeek] = useState(20);
  const perLiter = (settings.price_per_liter * settings.mitra_share) / 100;
  const month = perWeek * 4.3 * perLiter;

  return (
    <div className="mcalc">
      <label htmlFor="mLiter">{t("Jelantah yang diterima per minggu", "Used oil accepted per week")}</label>
      <div className="mrow">
        <input id="mLiter" type="range" min={5} max={150} step={5} value={perWeek} onChange={(e) => setPerWeek(Number(e.target.value))} />
        <output htmlFor="mLiter" className="mval">{num(perWeek)} L</output>
      </div>
      <div className="mout" aria-live="polite">
        <span className="muted">{t("Perkiraan bagian mitra per bulan", "Estimated partner share per month")}</span>
        <b>{rupiah(month)}</b>
        <span className="muted">{t(`${rupiah(perLiter)} per liter × ${num(perWeek)} L × 4,3 minggu. Dibayar dalam poin, bisa dicairkan seperti poin penyetor.`,
          `${rupiah(perLiter)} per litre × ${num(perWeek)} L × 4.3 weeks. Paid as points you can cash out like any depositor.`)}</span>
      </div>
    </div>
  );
}
