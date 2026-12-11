"use client";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { useLang } from "./LangProvider";
import { THEME_KEY } from "./theme";
import { LANG_COOKIE } from "@/lib/i18n";

function currentTheme() {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { t } = useLang();

  // Selama pengguna belum memilih sendiri, ikuti perubahan tema perangkat.
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => {
      let saved: string | null = null;
      try { saved = localStorage.getItem(THEME_KEY); } catch { /* mode privat */ }
      if (saved !== "light" && saved !== "dark") document.documentElement.setAttribute("data-theme", mq.matches ? "dark" : "light");
    };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  return (
    <button type="button" className={`pref ${className}`} title={t("Ganti tema terang atau gelap", "Switch light or dark theme")}
      aria-label={t("Ganti tema terang atau gelap", "Switch light or dark theme")}
      onClick={() => {
        const next = currentTheme() === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", next);
        try { localStorage.setItem(THEME_KEY, next); } catch { /* mode privat */ }
      }}>
      {/* Ikon dipilih oleh CSS dari data-theme, jadi server dan browser merender hal yang sama. */}
      <svg className="ic-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.6A8.5 8.5 0 0 1 9.4 3.5a8.5 8.5 0 1 0 11.1 11.1z" /></svg>
      <svg className="ic-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" /><path d="M12 1.5v3M12 19.5v3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M1.5 12h3M19.5 12h3M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" /></svg>
    </button>
  );
}

export function LangToggle({ className = "" }: { className?: string }) {
  const { lang } = useLang();
  const router = useRouter();
  const [pending, start] = useTransition();
  const next = lang === "en" ? "id" : "en";
  return (
    <button type="button" className={`pref lang ${className}`} disabled={pending}
      aria-label={lang === "en" ? "Ganti ke Bahasa Indonesia" : "Switch to English"}
      title={lang === "en" ? "Bahasa Indonesia" : "English"}
      onClick={() => {
        document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`;
        document.documentElement.lang = next;
        start(() => router.refresh());
      }}>
      {lang === "en" ? "ID" : "EN"}
    </button>
  );
}

export default function Prefs({ className = "" }: { className?: string }) {
  return <span className={`prefs ${className}`}><LangToggle /><ThemeToggle /></span>;
}
