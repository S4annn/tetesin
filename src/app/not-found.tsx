import Link from "next/link";

export default function NotFound() {
  return (
    <main className="legal" style={{ textAlign: "center" }}>
      <h1>Halaman tidak ditemukan</h1>
      <p className="muted">Tautannya mungkin salah ketik, atau tiket ini bukan milikmu.</p>
      <div className="row" style={{ justifyContent: "center" }}><Link className="btn" href="/">Ke beranda</Link><Link className="btn sec" href="/app">Buka aplikasi</Link></div>
    </main>
  );
}
