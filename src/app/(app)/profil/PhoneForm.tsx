"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { displayPhone, errorMessage } from "@/lib/format";
import { useLang } from "@/components/prefs/LangProvider";

// Satu nomor HP untuk satu akun. Nomor belum diverifikasi lewat SMS; database hanya menolak nomor yang sudah dipakai akun lain.
export default function PhoneForm({ phone, next }: { phone: string | null; next: string | null }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const [v, setV] = useState(phone ? displayPhone(phone) : "");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form className="card" noValidate onSubmit={async (e) => {
      e.preventDefault(); setOk("");
      if (v.replace(/\D/g, "").length < 9) return setErr(t("Tulis nomor HP yang aktif, misalnya 0812 3456 7890.", "Enter an active phone number, e.g. 0812 3456 7890."));
      setBusy(true); setErr("");
      const { error } = await createClient().rpc("set_my_phone", { p_phone: v });
      if (error) { setBusy(false); return setErr(errorMessage(error, lang)); }
      if (next) { router.replace(next); router.refresh(); return; }
      setBusy(false); setOk(t("Nomor HP tersimpan.", "Phone number saved.")); router.refresh();
    }}>
      <label htmlFor="hp" style={{ marginTop: 0 }}>{t("Nomor HP", "Phone number")}</label>
      <input id="hp" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={v} onChange={(e) => setV(e.target.value)} placeholder="0812 3456 7890" aria-invalid={Boolean(err)} />
      <p className="field-hint">{t("Wajib sebelum menyetor dan mencairkan poin. Satu nomor hanya untuk satu akun, dan setelah pernah mencairkan poin hanya admin yang bisa menggantinya.", "Required before depositing and cashing out. Each number belongs to one account, and after your first cash-out only an admin can change it.")}</p>
      {err && <div className="err" role="alert">{err}</div>}
      {ok && <div className="okmsg" role="status" style={{ marginTop: 12 }}>{ok}</div>}
      <div className="row"><button className="btn" type="submit" disabled={busy}>{busy ? t("Menyimpan...", "Saving...") : next ? t("Simpan dan lanjut", "Save and continue") : t("Simpan nomor", "Save number")}</button></div>
    </form>
  );
}
