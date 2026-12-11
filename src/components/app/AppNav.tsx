"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { Role } from "@/lib/types";
import { useLang } from "@/components/prefs/LangProvider";

type Item = { href: string; label: string; en: string; icon: string; roles?: Role[]; tab?: boolean };

// Ikon dibuat sendiri sesuai isi menu (rumah, pin peta, botol, dompet, timbangan, truk, orang).
const ITEMS: Item[] = [
  { href: "/app", label: "Beranda", en: "Home", tab: true, icon: "M12 3 2 11h3v9h6v-6h2v6h6v-9h3z" },
  { href: "/mitra", label: "Verifikasi", en: "Verify", roles: ["mitra"], tab: true, icon: "M4 4h7v7H4zm2 2v3h3V6zm7-2h7v7h-7zm2 2v3h3V6zM4 13h7v7H4zm2 2v3h3v-3zm9-2h2v3h3v2h-3v2h-2v-2h-2v-2h2z" },
  { href: "/pengepul", label: "Jemput", en: "Pickups", roles: ["pengepul"], tab: true, icon: "M2 7h12v9H2zm12 3h4l4 4v2h-8zM6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" },
  { href: "/peta", label: "Peta", en: "Map", tab: true, icon: "M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" },
  { href: "/setor", label: "Setor", en: "Deposit", roles: ["kos", "mitra"], tab: true, icon: "M9 2h6v3h-1v2.2c2.4.9 4 3.1 4 5.8v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7c0-2.7 1.6-4.9 4-5.8V5H9zm-1 13v5h8v-5z" },
  { href: "/dompet", label: "Dompet", en: "Wallet", tab: true, icon: "M3 6a2 2 0 0 1 2-2h13v3h1a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm13 6a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z" },
  { href: "/admin", label: "Admin", en: "Admin", roles: ["admin"], icon: "M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5zm-1 14-4-4 1.4-1.4L11 13.2l4.6-4.6L17 10z" },
  { href: "/profil", label: "Profil", en: "Profile", tab: true, icon: "M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zm0 2c-5 0-9 2.5-9 5.5V22h18v-2.5C21 16.5 17 14 12 14z" },
];

function visible(role: Role) {
  return ITEMS.filter((i) => !i.roles || i.roles.includes(role) || role === "admin");
}

// Menu langsung menandai tujuan saat diklik, sebelum halaman baru selesai dimuat, supaya klik terasa direspons.
function useNavPath() {
  const path = usePathname();
  // Tanda "sedang menuju" hanya berlaku selama masih di halaman asal klik; begitu alamat berubah, hilang sendiri.
  const [going, setGoing] = useState<{ to: string; from: string } | null>(null);
  const pending = going && going.from === path ? going.to : null;
  const go = (href: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (href !== path) setGoing({ to: href, from: path });
  };
  return { path: pending ?? path, go, pending };
}

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

export function SideNav({ role, badge = 0 }: { role: Role; badge?: number }) {
  const { path, go, pending } = useNavPath();
  const { t } = useLang();
  return (
    <nav aria-label={t("Menu aplikasi", "App menu")}>
      {visible(role).map((i) => {
        const on = path === i.href || (i.href !== "/app" && path.startsWith(i.href + "/") && !(i.href === "/mitra" && path.startsWith("/mitra/daftar")));
        return <Link key={i.href} className={`nv${on ? " on" : ""}${pending === i.href ? " go" : ""}`} href={i.href} onClick={go(i.href)} aria-current={on ? "page" : undefined}><Icon d={i.icon} />{t(i.label, i.en)}{i.href === "/admin" && badge > 0 && <span className="badge" aria-label={t(`${badge} menunggu`, `${badge} waiting`)}>{badge}</span>}</Link>;
      })}
      {role === "kos" && (
        <Link className={`nv${path === "/mitra/daftar" ? " on" : ""}${pending === "/mitra/daftar" ? " go" : ""}`} href="/mitra/daftar" onClick={go("/mitra/daftar")}><Icon d="M3 9l2-5h14l2 5zM4 10h16v10h-6v-6h-4v6H4z" />{t("Jadi mitra", "Become a partner")}</Link>
      )}
    </nav>
  );
}

export function TabBar({ role }: { role: Role }) {
  const { path, go, pending } = useNavPath();
  const { t } = useLang();
  const items = visible(role).filter((i) => i.tab).slice(0, 5);
  return (
    <nav className="tabbar" aria-label={t("Menu aplikasi", "App menu")}>
      {items.map((i) => {
        const on = path === i.href || (i.href !== "/app" && path.startsWith(i.href + "/"));
        return <Link key={i.href} className={`${on ? "on" : ""}${pending === i.href ? " go" : ""}`} href={i.href} onClick={go(i.href)} aria-current={on ? "page" : undefined}><Icon d={i.icon} />{t(i.label, i.en)}</Link>;
      })}
    </nav>
  );
}
