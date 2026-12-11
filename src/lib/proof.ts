"use client";
import { createClient } from "@/lib/supabase/client";

// Foto timbangan dikecilkan di perangkat (sisi terpanjang 1600 px, JPEG) supaya cepat terkirim lewat data seluler.
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    const out = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82));
    return out ?? file;
  } catch {
    return file;
  }
}

export type ProofResult = { path: string } | { error: string; noBucket?: boolean };

// Unggah ke bucket privat "bukti", di folder milik akun sendiri. Hanya pengunggah dan admin yang bisa melihatnya.
export async function uploadProof(file: File, kind: "verif" | "jemput"): Promise<ProofResult> {
  const sb = createClient();
  const { data } = await sb.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) return { error: "Sesi habis. Masuk lagi." };
  const blob = await shrink(file);
  const rnd = Math.random().toString(36).slice(2, 8);
  const path = `${uid}/${kind}-${Date.now()}-${rnd}.jpg`;
  const { error } = await sb.storage.from("bukti").upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) return { error: error.message, noBucket: /bucket not found/i.test(error.message) };
  return { path };
}
