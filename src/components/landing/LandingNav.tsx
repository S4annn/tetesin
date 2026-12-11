"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

const LINKS = [
  ["#masalah", "Masalah"],
  ["#cara", "Cara kerja"],
  ["#fitur", "Fitur"],
  ["#peran", "Untuk siapa"],
  ["#tanya", "Tanya jawab"],
] as const;

// Navbar transparan di atas hero gelap, lalu jadi kapsul putih setelah halaman digulir.
export default function LandingNav({ loggedIn }: { loggedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const [over, setOver] = useState(true);

  useEffect(() => {
    const onS = () => setOver(window.scrollY < 40);
    onS();
    window.addEventListener("scroll", onS, { passive: true });
    return () => window.removeEventListener("scroll", onS);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        document.getElementById("menuBtn")?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={`lnav${over ? " over" : ""}${open ? " open" : ""}`}>
      <div className="wrap">
        <Link className="brand" href="/">Tetesin<b>.</b></Link>
        <button className="menuBtn" id="menuBtn" type="button" aria-expanded={open} aria-controls="lnavMenu"
          aria-label={open ? "Tutup menu" : "Buka menu"} onClick={() => setOpen((o) => !o)}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>
        <nav aria-label="Bagian halaman" id="lnavMenu" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
          {LINKS.map(([h, t]) => <a key={h} href={h}>{t}</a>)}
        </nav>
        <Link className="btn sm" href={loggedIn ? "/app" : "/masuk"}>{loggedIn ? "Buka aplikasi" : "Masuk"}</Link>
      </div>
    </header>
  );
}
