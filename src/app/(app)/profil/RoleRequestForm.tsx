"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage, missingFn } from "@/lib/format";
import { useLang } from "@/components/prefs/LangProvider";

// Pengguna mengajukan diri jadi pengepul. Admin meninjaunya di halaman Admin > Pengepul.
export default function RoleRequestForm() {
  const router = useRouter();
  const { lang, t } = useLang();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (note.trim().length < 10) return setErr(t("Ceritakan sedikit lebih banyak, minimal 10 huruf.", "Tell us a little more, at least 10 letters."));
    setBusy(true); setErr("");
    const { error } = await createClient().rpc("request_role", { p_role: "pengepul", p_note: note.trim() });
    setBusy(false);
    if (error) return setErr(missingFn(error) ? t("Fitur ini belum aktif. Coba lagi nanti.", "This isn't available yet. Try again later.") : errorMessage(error, lang));
    setOpen(false); setNote(""); router.refresh();
  }

  if (!open) return <button className="btn sm sec" type="button" onClick={() => setOpen(true)}>{t("Ajukan jadi pengepul", "Apply to be a collector")}</button>;
  return (
    <form onSubmit={submit} className="stack" style={{ gap: 10 }}>
      <label htmlFor="rr-note" style={{ margin: 0 }}>{t("Ceritakan usaha pengepulmu", "Tell us about your collecting business")}</label>
      <textarea id="rr-note" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} disabled={busy}
        placeholder={t("Contoh: Saya pengepul minyak bekas di Depok, punya motor bak dan menjemput 3 kali seminggu.", "Example: I collect used oil in Depok, have a cargo motorbike and pick up three times a week.")} />
      <div className="row" style={{ marginTop: 0 }}>
        <button className="btn sm" type="submit" disabled={busy}>{busy ? t("Mengirim...", "Sending...") : t("Kirim pengajuan", "Send request")}</button>
        <button className="btn sm sec" type="button" disabled={busy} onClick={() => { setOpen(false); setErr(""); }}>{t("Batal", "Cancel")}</button>
      </div>
      {err && <div className="err" role="alert" style={{ marginTop: 0 }}>{err}</div>}
    </form>
  );
}
