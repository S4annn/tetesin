import { SITE_URL } from "@/lib/site";
import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import { LangProvider } from "@/components/prefs/LangProvider";
import { THEME_SCRIPT } from "@/components/prefs/theme";
import { htmlLang } from "@/lib/i18n";
import { getLang } from "@/lib/i18n.server";
import "./globals.css";

// Figtree: geometris yang ramah, bentuk huruf terbuka, tetap terbaca di HP kecil.
const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-figtree", display: "swap" });

const siteUrl = SITE_URL;

export async function generateMetadata(): Promise<Metadata> {
  const en = (await getLang()) === "en";
  const title = en ? "Tetesin · used cooking oil into points" : "Tetesin · jelantah jadi poin";
  return {
    metadataBase: new URL(siteUrl),
    title: { default: title, template: "%s · Tetesin" },
    description: en
      ? "Drop used cooking oil from your home, boarding house or business at a nearby drop point, collect points, and swap them for e-wallet balance. Collectors pick up when the jerrycan is full."
      : "Setor minyak goreng bekas dari rumah, kos, atau usahamu ke drop point terdekat, kumpulkan poin, tukar ke saldo e-wallet. Pengepul menjemput saat jerigen penuh.",
    openGraph: {
      title,
      description: en ? "Drop used cooking oil at a drop point near you, earn points." : "Setor jelantah ke drop point terdekat, dapat poin.",
      locale: en ? "en_US" : "id_ID",
      type: "website",
    },
  };
}

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#141a3a" }, { media: "(prefers-color-scheme: dark)", color: "#0b0f24" }],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const lang = await getLang();
  return (
    <html lang={htmlLang(lang)} data-theme="light" className={figtree.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body><LangProvider lang={lang}>{children}</LangProvider></body>
    </html>
  );
}
