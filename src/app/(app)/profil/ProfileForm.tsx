"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";

export default function ProfileForm({ name, isNew, next }: { name: string; isNew: boolean; next: string }) {
  const router = useRouter();
  const [v, setV] = useState(name);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setOk("");
    const t = v.trim();
    if (t.length < 2) { setErr("Nama minimal 2 huruf."); return; }
    setBusy(true); setErr("");
    const supabase = createClient();
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("profiles").update({ name: t }).eq("id", u.user?.id ?? "");
    setBusy(false);
    if (error) { setErr(errorMessage(error)); return; }
    if (isNew) { router.replace(next); router.refresh(); return; }
    setOk("Nama tersimpan."); router.refresh();
  }

  return (
    <form className="card" onSubmit={submit} noValidate>
      <label htmlFor="nm" style={{ marginTop: 0 }}>Nama panggilan</label>
      <input id="nm" type="text" maxLength={40} autoComplete="nickname" value={v} onChange={(e) => setV(e.target.value)} aria-invalid={Boolean(err)} />
      <p className="field-hint">Dipakai untuk menyapamu di aplikasi. Penjaga drop point hanya melihat kode tiket.</p>
      {err && <div className="err" role="alert">{err}</div>}
      {ok && <div className="okmsg" role="status" style={{ marginTop: 12 }}>{ok}</div>}
      <div className="row"><button className="btn" type="submit" disabled={busy}>{busy ? "Menyimpan..." : isNew ? "Simpan dan lanjut" : "Simpan nama"}</button></div>
    </form>
  );
}
