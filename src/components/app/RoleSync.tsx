"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Kerangka aplikasi (nama, peran, menu) tidak ikut dimuat ulang saat pindah halaman.
// Saat tab kembali dibuka, data diambil ulang supaya perubahan peran dari admin langsung terlihat.
export default function RoleSync() {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const sync = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 60_000) return;
      last = Date.now();
      router.refresh();
    };
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => { window.removeEventListener("focus", sync); document.removeEventListener("visibilitychange", sync); };
  }, [router]);
  return null;
}
