"use client";
import { useEffect, useState } from "react";

export type StillKey = "dapur" | "warung" | "timbang" | "truk" | "jer";
type Stills = Partial<Record<StillKey, string>>;
declare global { interface Window { __tetesinStills?: Stills } }

// Gambar 3D diam yang dirender sekali oleh adegan hero. Sebelum siap (atau tanpa WebGL) tampil SVG cadangan.
export default function Still({ k, className, fallback }: { k: StillKey; className: string; fallback?: React.ReactNode }) {
  const [src, setSrc] = useState<string | undefined>();
  useEffect(() => {
    const read = () => setSrc(window.__tetesinStills?.[k]);
    read();
    window.addEventListener("tetesin:stills", read);
    return () => window.removeEventListener("tetesin:stills", read);
  }, [k]);
  if (!src) return <>{fallback ?? null}</>;
  // eslint-disable-next-line @next/next/no-img-element -- data URL buatan browser, bukan aset statis
  return <img className={className} src={src} alt="" width={480} height={360} decoding="async" />;
}
