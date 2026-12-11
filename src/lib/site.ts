// Alamat situs produksi. Bisa ditimpa lewat NEXT_PUBLIC_SITE_URL (misalnya untuk staging).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.tetesin.cv").replace(/\/$/, "");
