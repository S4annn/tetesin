// Kontak publik Tetesin. Nomor WhatsApp bisa diganti lewat NEXT_PUBLIC_WHATSAPP_NUMBER (format 62..., atau "off" untuk menyembunyikan).
const raw = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() || "6282259725826";
export const WA_NUMBER = raw.toLowerCase() === "off" ? "" : raw.replace(/\D/g, "").replace(/^0/, "62");
export const waLink = (text: string) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "";
