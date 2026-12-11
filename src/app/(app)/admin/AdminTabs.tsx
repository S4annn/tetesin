"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type AdminTab = { k: string; label: string; n: number; href: string };

// Tab admin pindah seketika: tab yang diklik langsung aktif dan kerangka muatan tampil
// selagi server menyiapkan data tab berikutnya. Data tab disiapkan lebih awal saat kursor
// mendekat (hover/fokus/sentuh).
export default function AdminTabs({ tabs, active, label, children }: { tabs: AdminTab[]; active: string; label: string; children: React.ReactNode }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [target, setTarget] = useState(active);
  const shown = pending ? target : active;
  const warm = (href: string) => router.prefetch(href, { kind: "full" });

  return (
    <>
      <nav className="atabs" aria-label={label}>
        {tabs.map((tb) => (
          <Link key={tb.k} className={shown === tb.k ? "on" : ""} href={tb.href} prefetch={false}
            aria-current={shown === tb.k ? "page" : undefined}
            onMouseEnter={() => warm(tb.href)} onFocus={() => warm(tb.href)} onTouchStart={() => warm(tb.href)}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              if (tb.k === shown && !pending) return;
              setTarget(tb.k);
              start(() => router.push(tb.href, { scroll: false }));
            }}>
            {tb.label}{tb.n > 0 && <span className="badge">{tb.n}</span>}
          </Link>
        ))}
      </nav>
      {pending ? (
        <div className="skel askel" aria-busy="true">
          <div className="sk sk-row" /><div className="sk sk-card" /><div className="sk sk-card" />
        </div>
      ) : children}
    </>
  );
}
