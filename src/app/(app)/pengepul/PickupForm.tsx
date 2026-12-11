"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";
import { useLang } from "@/components/prefs/LangProvider";

export default function PickupForm({ dp, fill }: { dp: string; fill: number }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const [l, setL] = useState(String(fill));
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const id = `pk-${dp.slice(0, 8)}`;
  return (
    <form className="inline-form" style={{ marginTop: 10 }} noValidate onSubmit={async (e) => {
      e.preventDefault();
      const v = Number(l.replace(",", "."));
      if (!(v > 0)) return setErr(t("Isi liter yang diangkut.", "Enter the litres picked up."));
      setBusy(true); setErr("");
      const { error } = await createClient().rpc("record_pickup", { p_drop_point: dp, p_liters: v, p_note: note.trim() || null });
      setBusy(false);
      if (error) setErr(errorMessage(error, lang)); else router.refresh();
    }}>
      <div><label htmlFor={`${id}-l`} style={{ margin: "0 0 4px", fontSize: 14 }}>{t("Liter diangkut", "Litres picked up")}</label>
        <input id={`${id}-l`} type="number" inputMode="decimal" min={0.1} step={0.1} value={l} onChange={(e) => setL(e.target.value)} /></div>
      <div><label htmlFor={`${id}-n`} style={{ margin: "0 0 4px", fontSize: 14 }}>{t("Catatan (opsional)", "Note (optional)")}</label>
        <input id={`${id}-n`} type="text" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <button className="btn sm" type="submit" disabled={busy}>{busy ? t("Mencatat...", "Saving...") : t("Tandai diangkut", "Mark picked up")}</button>
      {err && <div className="err" role="alert" style={{ flexBasis: "100%" }}>{err}</div>}
    </form>
  );
}
