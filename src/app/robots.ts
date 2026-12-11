import { SITE_URL } from "@/lib/site";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = SITE_URL;
  return { rules: { userAgent: "*", allow: ["/", "/privasi", "/syarat"], disallow: ["/app", "/admin", "/api", "/tiket", "/dompet", "/profil", "/mitra", "/pengepul", "/setor", "/peta"] }, sitemap: `${base}/sitemap.xml` };
}
