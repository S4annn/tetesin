import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";
import "./globals.css";

// Figtree: geometris yang ramah, bentuk huruf terbuka, tetap terbaca di HP kecil.
const figtree = Figtree({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-figtree", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Tetesin · jelantah jadi poin", template: "%s · Tetesin" },
  description: "Setor minyak goreng bekas ke drop point dekat kos, kumpulkan poin, tukar ke saldo e-wallet. Pengepul menjemput saat jerigen penuh.",
  openGraph: { title: "Tetesin · jelantah jadi poin", description: "Setor jelantah ke warung dekat kos, dapat poin.", locale: "id_ID", type: "website" },
};

export const viewport: Viewport = { themeColor: "#141a3a", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={figtree.variable}>
      <body>{children}</body>
    </html>
  );
}
