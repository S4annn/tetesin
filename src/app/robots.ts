import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return { rules: { userAgent: "*", allow: ["/", "/privasi", "/syarat"], disallow: ["/app", "/admin", "/api", "/tiket", "/dompet", "/profil", "/mitra", "/pengepul", "/setor", "/peta"] }, sitemap: `${base}/sitemap.xml` };
}
