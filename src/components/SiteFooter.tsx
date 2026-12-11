import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer><div className="wrap">
      <div><Link className="brand" href="/" style={{ color: "#fff" }}>Tetesin<b style={{ color: "#ffc35a" }}>.</b></Link><p>Dari dapur kos sampai biodiesel.</p></div>
      <p style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
        <Link href="/#cara">Cara kerja</Link><Link href="/mitra/daftar">Jadi mitra</Link><Link href="/privasi">Kebijakan privasi</Link><Link href="/syarat">Syarat layanan</Link><Link href="/masuk">Masuk</Link>
      </p>
      <p style={{ maxWidth: "28em", fontSize: 14 }}>Tahap uji coba. Hubungi pengelola lewat halaman kebijakan privasi untuk pertanyaan data.</p>
    </div></footer>
  );
}
