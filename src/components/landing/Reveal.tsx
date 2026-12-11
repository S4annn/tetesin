"use client";
import { useEffect } from "react";

// Bagian halaman muncul bertahap saat masuk layar, supaya halaman panjang terbaca per langkah.
const SEL = "#pLanding .band h2, #pLanding .band .wrap > p, #pLanding .problem > *, .jr .card, .feat > *, .roles3 .card, .money > div, .faq details, .cta, .stats, .mitra > *, .dest";

export default function Reveal() {
  useEffect(() => {
    document.documentElement.classList.add("js");
    const els = [...document.querySelectorAll<HTMLElement>(SEL)];
    els.forEach((el) => {
      el.classList.add("rv");
      const sib = [...(el.parentElement?.children ?? [])].filter((c) => c.classList.contains("rv"));
      el.style.setProperty("--d", String(Math.max(0, sib.indexOf(el))));
    });
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.forEach((e) => e.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
  return null;
}
