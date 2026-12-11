"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage, liters, missingFn } from "@/lib/format";
import { uploadProof } from "@/lib/proof";
import PhotoInput from "@/components/app/PhotoInput";
import { useLang } from "@/components/prefs/LangProvider";

// Pengepul mengangkut seluruh isi jerigen, menimbang ulang, lalu mencatat hasil timbangannya.
// Poin penyetor baru cair kalau hasil timbang cocok dengan total setoran (dalam batas toleransi).
export default function PickupForm({ dp, fill, tolerance }: { dp: string; fill: number; tolerance: number | null }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const [l, setL] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const id = `pk-${dp.slice(0, 8)}`;
  const live = tolerance != null;
  return (
    <form className="pickup" noValidate onSubmit={async (e) => {
      e.preventDefault();
      const v = Number(l.replace(",", "."));
      if (!(v > 0)) return setErr(t("Tulis hasil timbang ulang dalam liter.", "Enter the re-weighed amount in litres."));
      if (live && !photo) return setErr(t("Foto timbangan wajib. Foto angka di timbangan, lalu simpan.", "A photo of the scale is required. Take a photo of the reading, then save."));
      setBusy(true); setErr("");
      let path: string | null = null;
      if (photo) {
        const up = await uploadProof(photo, "jemput");
        if ("error" in up && !up.noBucket) { setBusy(false); return setErr(t(`Foto gagal diunggah: ${up.error}`, `Couldn't upload the photo: ${up.error}`)); }
        if ("path" in up) path = up.path;
      }
      const sb = createClient();
      let res = await sb.rpc("record_pickup", { p_drop_point: dp, p_liters: v, p_note: note.trim() || null, p_photo: path });
      if (res.error && missingFn(res.error)) res = await sb.rpc("record_pickup", { p_drop_point: dp, p_liters: v, p_note: note.trim() || null });
      setBusy(false);
      if (res.error) return setErr(errorMessage(res.error, lang));
      router.refresh();
    }}>
      <p className="muted" style={{ margin: "10px 0 6px", fontSize: 14 }}>
        {live
          ? t(`Angkut seluruh jerigen, timbang ulang, lalu catat hasilnya. Tercatat ${liters(fill)}; selisih sampai ${tolerance}% dianggap cocok dan poin penyetor langsung cair.`,
            `Take the whole jerrycan, re-weigh it, then record the result. ${liters(fill)} is on record; a difference up to ${tolerance}% counts as a match and depositors get their points.`)
          : t(`Tercatat ${liters(fill)} di jerigen.`, `${liters(fill)} is on record in the jerrycan.`)}
      </p>
      <div className="inline-form">
        <div><label htmlFor={`${id}-l`} style={{ margin: "0 0 4px", fontSize: 14 }}>{t("Hasil timbang ulang (liter)", "Re-weighed amount (litres)")}</label>
          <input id={`${id}-l`} type="number" inputMode="decimal" min={0.1} step={0.1} value={l} placeholder={String(fill)} onChange={(e) => setL(e.target.value)} /></div>
        <div><label htmlFor={`${id}-n`} style={{ margin: "0 0 4px", fontSize: 14 }}>{t("Catatan (opsional)", "Note (optional)")}</label>
          <input id={`${id}-n`} type="text" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      </div>
      {live && <PhotoInput file={photo} onChange={setPhoto} disabled={busy} label={t("Foto timbangan (wajib)", "Photo of the scale (required)")} />}
      {err && <div className="err" role="alert">{err}</div>}
      <div className="row" style={{ marginTop: 10 }}><button className="btn sm" type="submit" disabled={busy}>{busy ? t("Mencatat...", "Saving...") : t("Simpan hasil jemput", "Save pickup")}</button></div>
    </form>
  );
}
