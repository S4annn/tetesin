// Uji alur lengkap di browser: penyetor, mitra, admin, pengepul. Lihat README bagian "Uji end-to-end".
// Butuh: aplikasi jalan di BASE_URL, Supabase lokal dengan nomor uji OTP 62812000000{01..04} -> 123456,
// psql ke DATABASE_URL, dan paket playwright (npm i -D playwright, atau PW=/path/ke/playwright).
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PW || "playwright");
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const BASE = process.env.BASE_URL || "http://localhost:3000";
const DB = process.env.DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
// Reset is destructive: only permit explicitly local test endpoints.
const dbUrl = new URL(DB);
const appUrl = new URL(BASE);
const local = (host) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
if (!["postgres:", "postgresql:"].includes(dbUrl.protocol) || !local(dbUrl.hostname) || dbUrl.port !== "54322" || dbUrl.pathname !== "/postgres" || dbUrl.search || !local(appUrl.hostname) || appUrl.protocol !== "http:") {
  throw new Error("E2E requires local Supabase on port 54322 and a local HTTP app; production reset is forbidden.");
}
if (process.env.ALLOW_E2E_RESET !== "yes") throw new Error("Set ALLOW_E2E_RESET=yes only for a disposable local Supabase database.");
const SQL = (q) => execFileSync("psql", [DB, "-v", "ON_ERROR_STOP=1", "-Atc", q]).toString().trim();
const log = [];
const ok = (m) => { log.push("PASS " + m); console.log("PASS", m); };
const fail = (m) => { console.log("FAIL", m); throw new Error(m); };
const expect = (c, m) => (c ? ok(m) : fail(m));
// SwiftShader: WebGL lewat CPU, supaya adegan 3D juga teruji di mesin tanpa GPU.
const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
execFileSync("psql", [DB, "-v", "ON_ERROR_STOP=1", "-q", "-f", fileURLToPath(new URL("./reset.sql", import.meta.url))]);
const errors = [];
async function ctx(mobile = false) {
  const c = await browser.newContext(mobile ? { viewport: { width: 375, height: 800 }, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 860 } });
  await c.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAoMBgDTD2qgAAAAASUVORK5CYII=", "base64") }));
  const p = await c.newPage();
  p.on("console", (m) => { if (m.type() === "error") errors.push(`${p.url()} :: ${m.text()}`); });
  p.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.request().method()} ${r.url()}`); });
  p.on("pageerror", (e) => errors.push(`${p.url()} :: pageerror ${e.message}`));
  return { c, p };
}
const noHScroll = async (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
async function login(p, phone, name) {
  await p.goto(BASE + "/masuk");
  await p.fill("#phone", phone); await p.click("button[type=submit]");
  await p.waitForSelector("#otp");
  await p.fill("#otp", "123456"); await p.click("button:has-text('Verifikasi')");
  await p.waitForURL(/\/(profil|app)/);
  if (p.url().includes("/profil")) { await p.fill("#nm", name); await p.click("button:has-text('Simpan dan lanjut')"); await p.waitForURL(/\/app/); }
}

// ---------- landing
for (const mobile of [false, true]) {
  const { c, p } = await ctx(mobile);
  await p.goto(BASE + "/"); await p.waitForTimeout(3500);
  const tag = mobile ? "mobile 375" : "desktop 1280";
  expect(await noHScroll(p), `landing ${tag}: tidak ada scroll horizontal`);
  expect((await p.textContent("#fOut")).includes("980"), `landing ${tag}: perkiraan awal 2 x 1 L = 980 poin`);
  await p.selectOption("#fGrade", "B"); expect((await p.textContent("#fOut")).includes("784"), `landing ${tag}: kelas B jadi 784 poin`);
  expect(await p.evaluate(() => document.getElementById("three").classList.contains("on")), `landing ${tag}: kanvas 3D tampil`);
  const stills = await p.locator("img.j3").count(); expect(stills === 4, `landing ${tag}: 4 gambar 3D perjalanan (${stills})`);
  expect(await p.evaluate(() => document.querySelector(".lnav").classList.contains("over")), `landing ${tag}: navbar transparan di atas`);
  if (mobile) {
    await p.click("#menuBtn"); expect(await p.isVisible("#lnavMenu"), "menu mobile terbuka");
    await p.keyboard.press("Escape"); expect(!(await p.isVisible("#lnavMenu")), "Escape menutup menu");
    await p.click("#menuBtn"); await p.click("#lnavMenu a[href='#tanya']"); await p.waitForTimeout(600);
    expect(!(await p.isVisible("#lnavMenu")), "klik tautan menutup menu");
  } else {
    await p.click("nav a[href='#cara']"); await p.waitForTimeout(800);
    expect(!(await p.evaluate(() => document.querySelector(".lnav").classList.contains("over"))), "navbar jadi kapsul putih setelah gulir");
    await p.click("summary:has-text('Berapa minimal')"); expect(await p.isVisible("text=10 liter per hari"), "FAQ terbuka, batas harian dari settings");
    expect((await p.locator(".motion").count()) === 0, "tanpa tombol jeda animasi");
  }
  await p.click("button.go"); await p.waitForURL(/\/masuk\?next=%2Fpeta/); ok(`landing ${tag}: tombol cari ke /masuk?next=/peta`);
  await c.close();
}
// ---------- guard + login
{
  const { c, p } = await ctx();
  await p.goto(BASE + "/dompet"); expect(p.url().includes("/masuk?next=%2Fdompet"), "halaman terlindungi dialihkan ke /masuk");
  await p.fill("#phone", "12345"); await p.click("button[type=submit]"); expect(await p.isVisible("#phErr"), "nomor HP salah: pesan error");
  await p.fill("#phone", "081200000001"); await p.click("button[type=submit]"); await p.waitForSelector("#otp");
  expect(await p.isVisible("text=Kirim ulang dalam"), "hitung mundur kirim ulang kode");
  await p.fill("#otp", "12"); await p.click("button:has-text('Verifikasi')"); expect(await p.isVisible("#otpErr"), "kode kurang dari 6 angka: error");
  await p.fill("#otp", "999999"); await p.click("button:has-text('Verifikasi')"); await p.waitForSelector("#otpErr"); expect((await p.textContent("#otpErr")).includes("salah"), "kode salah: pesan error dari server");
  await p.fill("#otp", "123456"); await p.click("button:has-text('Verifikasi')"); await p.waitForURL(/\/profil\?baru=1/); ok("akun baru diarahkan ke lengkapi profil");
  await p.click("button:has-text('Simpan dan lanjut')"); expect(await p.isVisible(".err"), "nama kosong: error");
  await p.fill("#nm", "Andi"); await p.click("button:has-text('Simpan dan lanjut')"); await p.waitForURL(/\/dompet/); ok("setelah profil, kembali ke tujuan awal /dompet");
  expect(await p.isVisible("text=Belum ada poin"), "dompet kosong: empty state");
  await c.close();
}
// ---------- users
const A = await ctx(), B = await ctx(), C = await ctx(), D = await ctx(true);
await login(A.p, "081200000001", "Andi");
await login(B.p, "081200000002", "Bu Sri");
await login(C.p, "081200000003", "Admin");
await login(D.p, "081200000004", "Pak Joko");
SQL("do \\$\\$ begin perform set_config('tetesin.bypass','on',true); update public.profiles set role='admin' where phone like '%81200000003'; end \\$\\$");
ok("admin pertama dibuat lewat SQL (sesuai README)");

// mitra registration
await B.p.goto(BASE + "/mitra/daftar"); await B.p.waitForSelector(".leaflet-container");
await B.p.click("button:has-text('Ajukan drop point')"); expect(await B.p.isVisible(".err"), "daftar drop point kosong: error");
await B.p.fill("#dn", "Warung Uji"); await B.p.fill("#da", "Jl. Uji 1"); await B.p.fill("#dh", "07.00 sampai 21.00"); await B.p.fill("#dc", "20");
await B.p.click("button:has-text('Ajukan drop point')"); expect((await B.p.textContent(".err")).includes("peta"), "belum tandai peta: error");
const box = await B.p.locator(".leaflet-container").boundingBox(); await B.p.mouse.click(box.x + box.width / 2 + 30, box.y + box.height / 2 + 20);
await B.p.click("button:has-text('Ajukan drop point')"); await B.p.waitForSelector(".okmsg"); ok("drop point diajukan");
await B.p.waitForSelector("text=Menunggu tinjauan"); ok("status pengajuan: menunggu tinjauan");

// admin
await C.p.goto(BASE + "/admin"); await C.p.waitForSelector("text=Warung Uji");
await C.p.click("tr:has-text('Warung Uji') button:has-text('Setujui')"); await C.p.waitForSelector("tr:has-text('Warung Uji') .tag.ok"); ok("admin menyetujui drop point");
expect(SQL("select role from public.profiles where name='Bu Sri'") === "mitra", "pemilik otomatis jadi mitra");
await C.p.goto(BASE + "/admin?tab=pengguna&q=Joko"); C.p.once("dialog", (d) => d.accept());
await C.p.locator("tr:has-text('Pak Joko') select").selectOption("pengepul"); await C.p.waitForSelector("tr:has-text('Pak Joko') .okmsg");
expect(SQL("select role from public.profiles where name='Pak Joko'") === "pengepul", "admin mengubah peran jadi pengepul");

// depositor: peta + setor
await A.p.goto(BASE + "/peta"); await A.p.waitForSelector(".it:has-text('Warung Uji')"); ok("peta: drop point aktif muncul di daftar terdekat");
const mb = await A.p.locator(".leaflet-container").boundingBox(); await A.p.mouse.click(mb.x + mb.width / 2 - 40, mb.y + mb.height / 2);
await A.p.click("button:has-text('Simpan sebagai lokasi kos')"); await A.p.waitForSelector(".okmsg"); ok("lokasi kos tersimpan");
expect(SQL("select kos_lat is not null from public.profiles where name='Andi'") === "t", "kos_lat tersimpan di database");
await A.p.click(".it:has-text('Warung Uji') a:has-text('Setor')"); await A.p.waitForURL(/\/setor\?dp=/);
expect((await A.p.getAttribute(".opt:has-text('Warung Uji')", "aria-pressed")) === "true", "setor: drop point terpilih dari peta");
await A.p.fill("#liters", "25"); await A.p.click("button:has-text('Buat tiket setor')"); expect(await A.p.isVisible(".err"), "liter di atas 20: error");
await A.p.fill("#liters", "1.5"); expect((await A.p.textContent("text=Perkiraan:")).includes("735"), "perkiraan 1,5 L kelas A = 735 poin");
await A.p.click("button:has-text('Buat tiket setor')"); await A.p.waitForURL(/\/tiket\/TS-/);
const code = A.p.url().split("/").pop(); expect(await A.p.isVisible(".qr svg"), `tiket ${code} dengan QR`);

// mitra verify
await B.p.goto(BASE + "/mitra"); await B.p.waitForSelector(`text=${code}`); ok("mitra melihat tiket menunggu");
await B.p.fill("#kode", "XX"); await B.p.click("button:has-text('Cari')"); expect(await B.p.isVisible(".err"), "kode format salah: error");
await B.p.click(`.it:has-text('${code}') a:has-text('Pilih')`); await B.p.waitForSelector("#vl");
await B.p.fill("#vl", "1.4"); await B.p.click("button:has-text('Ada remah (B)')");
await B.p.click("button:has-text('Tolak setoran')"); expect((await B.p.textContent(".err")).includes("alasan"), "tolak tanpa alasan: error");
await B.p.click("button:has-text('Terima setoran')"); await B.p.waitForSelector(".okmsg");
expect((await B.p.textContent(".okmsg")).includes("+548"), "diterima 1,4 L kelas B: +548 poin");
await B.p.goto(BASE + "/dompet"); expect((await B.p.textContent(".pill")).includes("117"), "mitra dapat bagian 117 poin");

// A wallet + payout
await A.p.goto(BASE + "/dompet"); expect((await A.p.textContent(".pill")).includes("548"), "saldo penyetor 548");
expect(await A.p.isDisabled("#amt"), "pencairan terkunci di bawah minimal");
await C.p.goto(BASE + "/admin?tab=pengguna&q=Andi"); await C.p.fill("tr:has-text('Andi') input[type=number]", "600"); await C.p.fill("tr:has-text('Andi') input[placeholder='Alasan koreksi']", "bonus uji coba");
await C.p.click("tr:has-text('Andi') button:has-text('Catat koreksi')"); await C.p.waitForSelector("tr:has-text('Andi') .okmsg"); ok("admin koreksi +600");
await A.p.reload(); expect((await A.p.textContent(".pill")).includes("1.148"), "saldo jadi 1.148");
await A.p.fill("#amt", "1000"); await A.p.fill("#tgt", "081200000001 DANA"); await A.p.click("button:has-text('Ajukan pencairan')"); await A.p.waitForSelector(".okmsg");
await A.p.waitForSelector("text=Masih ada pencairan"); ok("pencairan diajukan, pengajuan kedua dikunci");
expect((await A.p.textContent(".pill")).includes("148"), "saldo berkurang ke 148");
await C.p.goto(BASE + "/admin?tab=cair"); await C.p.click("tr:has-text('Andi') button:has-text('Tandai dibayar')"); await C.p.waitForSelector("tr:has-text('Andi') .tag.ok"); ok("admin menandai dibayar");
await A.p.reload(); expect(await A.p.isVisible(".tag.ok:has-text('Dibayar')"), "penyetor melihat status Dibayar");

// pengepul
await D.p.goto(BASE + "/pengepul"); await D.p.waitForSelector("text=Warung Uji"); ok("pengepul melihat jerigen terisi");
await D.p.fill("[id^=pk-][id$=-l]", "1.4"); await D.p.click("button:has-text('Tandai diangkut')"); await D.p.waitForSelector("text=Semua jerigen kosong"); ok("pickup tercatat, jerigen kosong");
expect(await noHScroll(D.p), "pengepul mobile: tidak ada scroll horizontal");
expect(await D.p.isVisible(".tabbar"), "tab bar mobile tampil");

// admin settings -> landing
await C.p.goto(BASE + "/admin?tab=harga"); await C.p.fill("#s-depositor_share", "90"); await C.p.click("button:has-text('Simpan pengaturan')");
expect((await C.p.textContent(".err")).includes("100%"), "settings: bagian > 100% ditolak");
await C.p.fill("#s-depositor_share", "70"); await C.p.fill("#s-price_per_liter", "8000"); await C.p.click("button:has-text('Simpan pengaturan')"); await C.p.waitForSelector(".okmsg"); ok("harga diubah ke 8.000");
const L = await ctx(); await L.p.goto(BASE + "/"); expect((await L.p.textContent("#fOut")).includes("1.120"), "landing memakai harga baru: 1.120 poin");
expect(await L.p.isVisible("text=Dihitung dari harga yang berlaku"), "landing: label harga asli, bukan contoh"); await L.c.close();

// non-admin blocked
await A.p.goto(BASE + "/admin"); expect(A.p.url().endsWith("/app"), "non-admin dialihkan dari /admin");
await A.p.goto(BASE + "/mitra"); expect(A.p.url().endsWith("/app"), "penyetor dialihkan dari /mitra");
await A.p.goto(BASE + "/tiket/TS-ZZZZZZ"); expect(await A.p.isVisible("text=Halaman tidak ditemukan"), "tiket tak dikenal: 404");

// profile: export + delete + logout
await A.p.goto(BASE + "/profil");
const [dl] = await Promise.all([A.p.waitForEvent("download"), A.p.click("a:has-text('Unduh data saya')")]);
const json = JSON.parse(await (await import("node:fs/promises")).readFile(await dl.path(), "utf8")); expect(json.profile.name === "Andi" && json.deposits.length === 1, "ekspor data berisi profil dan setoran");
await A.p.click("button:has-text('Hapus akun')"); await A.p.click("button:has-text('Hapus permanen')"); expect(await A.p.isVisible("dialog .err"), "hapus tanpa konfirmasi: error");
await A.p.keyboard.press("Escape"); expect(!(await A.p.isVisible("dialog")), "dialog tertutup dengan Escape");
await A.p.click("button:has-text('Hapus akun')"); await A.p.fill("#cf", "HAPUS"); await A.p.click("button:has-text('Hapus permanen')"); await A.p.waitForURL(BASE + "/?akun=dihapus");
expect(SQL("select count(*) from public.profiles where name='Andi'") === "0", "akun terhapus dari database");
await B.p.goto(BASE + "/profil"); await B.p.click("button:has-text('Keluar')"); await B.p.waitForURL(BASE + "/"); await B.p.goto(BASE + "/app"); expect(B.p.url().includes("/masuk"), "keluar: sesi berakhir");

console.log("\nconsole errors:", errors.length ? errors : "none");
console.log(`\n${log.length} checks passed`);
await browser.close();
