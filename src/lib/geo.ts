// Ambil lokasi perangkat. Cepat dulu (Wi-Fi/jaringan, boleh posisi beberapa menit terakhir), karena laptop
// tanpa GPS sering kehabisan waktu kalau langsung minta akurasi tinggi. Kalau gagal karena waktu atau sinyal,
// coba sekali lagi dengan akurasi tinggi. Hasil gagal dibedakan supaya pesannya tepat.
export type GeoFail = "unsupported" | "denied" | "unavailable" | "timeout";

export function locateDevice(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.isSecureContext || !navigator.geolocation) { reject("unsupported" as GeoFail); return; }
    const ok = (p: GeolocationPosition) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude });
    const code = (e: GeolocationPositionError): GeoFail =>
      e.code === e.PERMISSION_DENIED ? "denied" : e.code === e.POSITION_UNAVAILABLE ? "unavailable" : "timeout";
    navigator.geolocation.getCurrentPosition(ok, (e) => {
      if (e.code === e.PERMISSION_DENIED) { reject(code(e)); return; }
      navigator.geolocation.getCurrentPosition(ok, (e2) => reject(code(e2)), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  });
}

export function geoMessage(f: GeoFail, t: (id: string, en: string) => string) {
  switch (f) {
    case "denied":
      return t("Izin lokasi untuk Tetesin masih diblokir di browser. Klik ikon di kiri alamat situs, ubah Lokasi jadi Izinkan, lalu muat ulang halaman. Bisa juga klik peta untuk memilih titik.",
        "Location is blocked for Tetesin in your browser. Click the icon left of the site address, set Location to Allow, then reload. You can also click the map to pick a spot.");
    case "unavailable":
      return t("Perangkat belum bisa menentukan lokasi. Pastikan layanan lokasi di laptop atau HP menyala, atau klik peta untuk memilih titik.",
        "Your device couldn't find its location. Check that location services are on, or click the map to pick a spot.");
    case "timeout":
      return t("Lokasi terlalu lama didapat. Coba lagi, atau klik peta untuk memilih titik.", "Finding your location took too long. Try again, or click the map to pick a spot.");
    default:
      return t("Browser ini tidak bisa membagikan lokasi. Klik peta untuk memilih titik.", "This browser can't share your location. Click the map to pick a spot.");
  }
}
