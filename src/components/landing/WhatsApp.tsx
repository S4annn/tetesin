"use client";
import { useEffect, useState } from "react";
import { useLang } from "@/components/prefs/LangProvider";
import { WA_NUMBER, waLink } from "@/lib/contact";

export function WaIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="waic">
      <path d="M12 2a10 10 0 0 0-8.66 15L2 22l5.12-1.3A10 10 0 1 0 12 2z" fill="currentColor" />
      <path className="wah" d="M8.7 7.1c.2-.4.4-.4.7-.4h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .6l-.4.6c-.1.2-.2.3 0 .6.6 1 1.4 1.8 2.4 2.4.3.2.4.1.6 0l.6-.7c.2-.2.3-.2.6-.1l1.8.9c.3.1.4.2.4.4 0 .5-.1 1.2-.6 1.6-.5.5-1.4.8-2.3.6-2.6-.6-5.1-3-5.9-5.6-.3-.9 0-1.9.6-2.8z" />
    </svg>
  );
}

// Tombol WhatsApp mengambang. Muncul setelah pengunjung menggulir melewati bagian atas halaman.
export function WaFloat() {
  const { t } = useLang();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > window.innerHeight * 0.6);
    // Cek juga sekali setelah tampil, untuk pengunjung yang datang lewat tautan ke bagian bawah halaman.
    const raf = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", onScroll); };
  }, []);
  if (!WA_NUMBER) return null;
  return (
    <a className={`wafloat${show ? " on" : ""}`} href={waLink(t("Halo Tetesin, saya mau tanya...", "Hi Tetesin, I have a question..."))}
      target="_blank" rel="noopener noreferrer" aria-label={t("Tanya lewat WhatsApp", "Ask on WhatsApp")} tabIndex={show ? 0 : -1} aria-hidden={!show}>
      <WaIcon /><span>{t("Tanya kami", "Ask us")}</span>
    </a>
  );
}
