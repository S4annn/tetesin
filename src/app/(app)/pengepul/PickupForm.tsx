"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";

export default function PickupForm({ dp, fill }: { dp: string; fill: number }) {
  const router = useRouter();
  const [l, setL] = useState(String(fill));
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const id = `pk-${dp.slice(0, 8)}`;
  return (
    <form className="inline-form" style={{ marginTop: 10 }} noValidate onSubmit={async (e) => {
      e.preventDefault();
      const v = Number(l.replace(",", "."));
      if (!(v > 0)) return setErr("Isi liter yang diangkut.");
      setBusy(true); setErr("");
      const { error } = await createClient().rpc("record_pickup", { p_drop_point: dp, p_liters: v, p_note: note.trim() || null });
      setBusy(false);
      if (error) setErr(errorMessage(error)); else router.refresh();
    }}>
      <div><label htmlFor={`${id}-l`} style={{ margin: "0 0 4px", fontSize: 14 }}>Liter diangkut</label>
        <input id={`${id}-l`} type="number" inputMode="decimal" min={0.1} step={0.1} value={l} onChange={(e) => setL(e.target.value)} /></div>
      <div><label htmlFor={`${id}-n`} style={{ margin: "0 0 4px", fontSize: 14 }}>Catatan (opsional)</label>
        <input id={`${id}-n`} type="text" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <button className="btn sm" type="submit" disabled={busy}>{busy ? "Mencatat..." : "Tandai diangkut"}</button>
      {err && <div className="err" role="alert" style={{ flexBasis: "100%" }}>{err}</div>}
    </form>
  );
}
