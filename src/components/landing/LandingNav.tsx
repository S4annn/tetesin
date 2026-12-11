"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Prefs from "@/components/prefs/Prefs";
import { useLang } from "@/components/prefs/LangProvider";

const LINKS = [
  ["#masalah", "Masalah", "Problem"],
  ["#cara", "Cara kerja", "How it works"],
  ["#fitur", "Fitur", "Features"],
  ["#peran", "Untuk siapa", "Who it's for"],
  ["#mitra", "Jadi mitra", "Partners"],
  ["#tanya", "Tanya jawab", "FAQ"],
] as const;

// Navbar transparan di atas hero gelap, lalu jadi kapsul putih setelah halaman digulir.
export default function LandingNav({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useLang();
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
          aria-label={open ? t("Tutup menu", "Close menu") : t("Buka menu", "Open menu")} onClick={() => setOpen((o) => !o)}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
        </button>
        <nav aria-label={t("Bagian halaman", "Page sections")} id="lnavMenu" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
          {LINKS.map(([h, id, en]) => <a key={h} href={h}>{t(id, en)}</a>)}
        </nav>
        <Prefs className="navPrefs" />
        <Link className="btn sm" href={loggedIn ? "/app" : "/masuk"}>{loggedIn ? t("Buka aplikasi", "Open the app") : t("Masuk", "Sign in")}</Link>
      </div>
    </header>
  );
}
