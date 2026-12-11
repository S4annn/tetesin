import { SITE_URL } from "@/lib/site";
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE_URL;
  return ["", "/masuk", "/privasi", "/syarat"].map((p) => ({ url: `${base}${p}`, changeFrequency: "monthly" }));
}
