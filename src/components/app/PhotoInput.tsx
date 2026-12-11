"use client";
import { useEffect, useId, useState } from "react";
import { useLang } from "@/components/prefs/LangProvider";

// Ambil foto timbangan dari kamera (atau galeri). Pratinjau kecil supaya penjaga yakin angkanya terbaca.
export default function PhotoInput({ file, onChange, label, disabled }: { file: File | null; onChange: (f: File | null) => void; label: string; disabled?: boolean }) {
  const id = useId();
  const { t } = useLang();
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) { queueMicrotask(() => setUrl("")); return; }
    const u = URL.createObjectURL(file);
    queueMicrotask(() => setUrl(u));
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div className="photo">
      <label htmlFor={id}>{label}</label>
      <div className="photo-row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt={t("Pratinjau foto timbangan", "Scale photo preview")} /> : <span className="photo-ph" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" /></svg></span>}
        <div>
          <input id={id} type="file" accept="image/*" capture="environment" disabled={disabled}
            onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
          <p className="field-hint">{t("Pastikan angka di timbangan terbaca. Foto hanya dilihat admin.", "Make sure the number on the scale is readable. Only admins can see the photo.")}</p>
        </div>
      </div>
    </div>
  );
}
