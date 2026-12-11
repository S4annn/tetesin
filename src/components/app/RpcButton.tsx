"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";
import { useLang } from "@/components/prefs/LangProvider";

// Tombol satu aksi yang memanggil fungsi database, lalu memuat ulang data halaman.
export default function RpcButton({ fn, args, label, busyLabel, variant = "", confirmText }: {
  fn: string; args: Record<string, unknown>; label: string; busyLabel?: string; variant?: string; confirmText?: string;
}) {
  const router = useRouter();
  const { lang, t } = useLang();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <span style={{ display: "inline-grid", gap: 4 }}>
      <button className={`btn sm ${variant}`} type="button" disabled={busy} onClick={async () => {
        if (confirmText && !window.confirm(confirmText)) return;
        setBusy(true); setErr("");
        const { error } = await createClient().rpc(fn, args);
        setBusy(false);
        if (error) setErr(errorMessage(error, lang)); else router.refresh();
      }}>{busy ? busyLabel ?? t("Memproses...", "Working...") : label}</button>
      {err && <span className="err" role="alert" style={{ marginTop: 0, fontSize: 13, padding: "6px 10px" }}>{err}</span>}
    </span>
  );
}
