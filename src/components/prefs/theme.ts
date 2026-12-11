// Tema: "light" atau "dark" kalau pengguna pernah memilih, selain itu ikut pengaturan perangkat.
export const THEME_KEY = "tetesin-theme";

// Dijalankan di <head> sebelum halaman tampil, supaya tidak ada kilatan tema terang saat memuat.
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
