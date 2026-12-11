// Tampil seketika saat pindah menu, selagi data halaman berikutnya dimuat di server.
export default function Loading() {
  return (
    <div className="skel" aria-busy="true" aria-live="polite">
      <span className="sr-only">Memuat...</span>
      <div className="sk sk-h" />
      <div className="sk sk-s" />
      <div className="grid g-home" style={{ marginTop: 22 }}>
        <div className="sk sk-card" />
        <div className="sk sk-card" />
      </div>
    </div>
  );
}
