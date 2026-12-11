"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { num, rupiah, pointsFor } from "@/lib/format";
import type { Grade, Settings } from "@/lib/types";

// Kalkulator perkiraan poin di bawah hero. Angka dihitung dengan rumus yang sama dengan database.
export default function Finder({ settings, live, loggedIn }: { settings: Settings; live: boolean; loggedIn: boolean }) {
  const router = useRouter();
  const [n, setN] = useState(2);
  const [size, setSize] = useState(1);
  const [grade, setGrade] = useState<Grade>("A");
  const l = Math.round(n * size * 100) / 100;
  const pts = pointsFor(l, grade, settings.depositor_share, settings);

  return (
    <div className="wrap finderWrap">
      <form className="finder in2" aria-label="Hitung perkiraan poin setoran" noValidate
        onSubmit={(e) => { e.preventDefault(); router.push(loggedIn ? "/peta" : "/masuk?next=%2Fpeta"); }}>
        <div className="ff"><label htmlFor="fBotol">Jumlah botol</label>
          <select id="fBotol" value={n} onChange={(e) => setN(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6].map((v) => <option key={v} value={v}>{v} botol</option>)}
          </select></div>
        <div className="ff"><label htmlFor="fSize">Ukuran botol</label>
          <select id="fSize" value={size} onChange={(e) => setSize(Number(e.target.value))}>
            <option value={0.6}>600 ml</option><option value={1}>1 liter</option><option value={1.5}>1,5 liter</option>
          </select></div>
        <div className="ff"><label htmlFor="fGrade">Kondisi minyak</label>
          <select id="fGrade" value={grade} onChange={(e) => setGrade(e.target.value as Grade)}>
            <option value="A">Sudah disaring</option><option value="B">Masih ada remah</option>
          </select></div>
        <div className="ff"><label htmlFor="fOut">Perkiraan poin</label>
          <output id="fOut" htmlFor="fBotol fSize fGrade" className="fout">{num(pts)} poin</output></div>
        <button className="go" type="submit" aria-label="Cari drop point terdekat di peta">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 3a7.5 7.5 0 0 1 5.96 12.06l4.24 4.24-1.4 1.4-4.24-4.24A7.5 7.5 0 1 1 10.5 3zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z" /></svg>
          <span className="gl">Cari drop point di peta</span>
        </button>
      </form>
      <p className="fres in3" aria-live="polite">
        {num(l, 2)} L jelantah, sekitar <b>{num(pts)} poin</b> (setara {rupiah(pts * settings.rupiah_per_point)}).{" "}
        {live ? "Dihitung dari harga yang berlaku sekarang." : <><span className="tag as">harga contoh</span> Harga asli diatur admin.</>}
      </p>
    </div>
  );
}
