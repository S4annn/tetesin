"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "@/components/prefs/LangProvider";

// Selama nama panggilan belum diisi, menu lain membuka halaman Profil. Pesan ini menjelaskan alasannya.
export default function NameGate() {
  const path = usePathname();
  const { t } = useLang();
  return (
    <div className="notice namegate" role="status">
      <span>{t("Isi dan simpan nama panggilan dulu supaya menu lain bisa dibuka.", "Save a nickname first to unlock the other menus.")}</span>
      {path !== "/profil" && <Link className="btn sm" href="/profil?baru=1">{t("Isi nama", "Add nickname")}</Link>}
    </div>
  );
}
