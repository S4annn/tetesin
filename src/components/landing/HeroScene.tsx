"use client";
import { useEffect, useRef, useState } from "react";
import type { StillKey } from "./Still";
import { useLang } from "@/components/prefs/LangProvider";

/* Diorama 3D melayang saat senja: warung drop point, jerigen, koin poin, ban berjalan botol, truk pengepul.
   three.js dimuat terpisah (dynamic import) supaya teks hero tampil lebih dulu. Tanpa WebGL, panel tetap
   bergradasi dan ilustrasi bagian bawah memakai SVG cadangan. */
export default function HeroScene() {
  const { t } = useLang();
  const cvRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    (async () => {
      const cv = cvRef.current;
      if (!cv) return;
      // Perangkat hemat data atau berspesifikasi rendah tidak memuat 3D; latar gradasi dan ilustrasi SVG tetap tampil.
      const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
      if (nav.connection?.saveData || (nav.deviceMemory ?? 8) <= 2 || (nav.hardwareConcurrency ?? 8) <= 2) {
        setLoading(false);
        return;
      }
      let T: typeof import("three");
      let R: import("three").WebGLRenderer;
      try {
        T = await import("three");
        if (disposed) return;
        R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
      } catch {
        setLoading(false);
        return;
      }
      const hero = cv.parentElement as HTMLElement;
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const PI = Math.PI;
      R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
      R.shadowMap.enabled = true;
      R.shadowMap.type = T.PCFShadowMap;
      R.outputColorSpace = T.SRGBColorSpace;
      R.toneMapping = T.ACESFilmicToneMapping;
      R.toneMappingExposure = 1.05;
      R.setClearColor(0, 0);
      const S = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 0.1, 200);
      // Intensitas dikali PI: three r155+ memakai satuan fisik untuk cahaya.
      S.add(new T.HemisphereLight(0xffd9b4, 0x3b2c48, 0.62 * PI));
      const sun = new T.DirectionalLight(0xffb878, 1.55 * PI);
      sun.position.set(-12, 7, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 });
      sun.shadow.radius = 4; sun.shadow.bias = -0.0006; S.add(sun);
      const fill = new T.DirectionalLight(0x9db0ff, 0.45 * PI); fill.position.set(9, 6, -8); S.add(fill);

      type Obj = import("three").Object3D;
      const M = (c: number, o: Partial<import("three").MeshStandardMaterialParameters> = {}) =>
        new T.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0, ...o });
      const W = M(0xfbfbfd, { roughness: 0.42 }), NAVY = M(0x1a2150, { roughness: 0.4 }), AMB = M(0xff9f1a, { roughness: 0.35 }),
        OIL = M(0xf29410, { roughness: 0.22, emissive: 0x5a2a00, emissiveIntensity: 0.25 }), TEAL = M(0x14958f, { roughness: 0.35 }),
        GREY = M(0xdfe2ea), DARK = M(0x262b4f);
      const add = (g: import("three").BufferGeometry, m: import("three").Material, x = 0, y = 0, z = 0, parent: Obj = S) => {
        const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
      };
      function rbox(w: number, h: number, d: number, r: number) {
        const b = Math.min(r * 0.5, w / 4, h / 4, d / 4), rr = Math.max(0.01, r - b), W2 = w - 2 * b, H2 = h - 2 * b, x = -W2 / 2, y = -H2 / 2, sh = new T.Shape();
        sh.moveTo(x + rr, y); sh.lineTo(x + W2 - rr, y); sh.quadraticCurveTo(x + W2, y, x + W2, y + rr); sh.lineTo(x + W2, y + H2 - rr);
        sh.quadraticCurveTo(x + W2, y + H2, x + W2 - rr, y + H2); sh.lineTo(x + rr, y + H2); sh.quadraticCurveTo(x, y + H2, x, y + H2 - rr);
        sh.lineTo(x, y + rr); sh.quadraticCurveTo(x, y, x + rr, y);
        const g = new T.ExtrudeGeometry(sh, { depth: Math.max(0.001, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 10 });
        g.center(); return g;
      }
      // alas diorama
      add(new T.CylinderGeometry(8.6, 8.3, 0.7, 96), M(0xd9b79a, { roughness: 0.9 }), 0, -0.35, -0.6);
      add(new T.CylinderGeometry(8.25, 8.25, 0.06, 96), M(0xe9cdb4, { roughness: 0.95 }), 0, 0.03, -0.6).castShadow = false;
      add(new T.CylinderGeometry(8.3, 7.4, 1.4, 96), M(0x6b4a5a, { roughness: 0.9 }), 0, -1.4, -0.6);
      // warung
      const shop = new T.Group(); shop.position.set(1.4, 0, 0); shop.rotation.y = -0.12; S.add(shop);
      add(rbox(3.6, 0.22, 3.4, 0.1), GREY, 0, 0.11, 0, shop);
      add(rbox(3.2, 2.5, 3, 0.45), W, 0, 1.45, 0, shop);
      add(rbox(3.7, 0.6, 3.5, 0.3), W, 0, 2.95, 0, shop);
      const glow = M(0xffc66b, { emissive: 0xffa23a, emissiveIntensity: 1.1, roughness: 0.6 });
      const lamp = new T.PointLight(0xffa850, 1.3 * PI * 4, 9, 2); lamp.position.set(1.4, 1.6, 3.2); S.add(lamp);
      add(rbox(2.2, 1.05, 0.3, 0.14), glow, 0, 1.55, 1.4, shop);
      add(rbox(2.5, 0.14, 0.6, 0.06), W, 0, 0.98, 1.62, shop);
      for (let i = 0; i < 7; i++) add(rbox(0.42, 0.07, 1, 0.03), i % 2 ? W : AMB, -1.26 + i * 0.42, 2.45, 1.95, shop).rotation.x = 0.38;
      const cnv = document.createElement("canvas"); cnv.width = 512; cnv.height = 128;
      const cx = cnv.getContext("2d")!;
      const paintSign = () => {
        cx.fillStyle = "#1a2150"; cx.fillRect(0, 0, 512, 128); cx.fillStyle = "#ffb53d";
        cx.font = `800 64px ${getComputedStyle(document.body).fontFamily}`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText("DROP POINT", 256, 68);
      };
      paintSign();
      const tex = new T.CanvasTexture(cnv); tex.colorSpace = T.SRGBColorSpace;
      add(rbox(2.1, 0.56, 0.16, 0.12), NAVY, 0, 3.55, 1.3, shop);
      const sign = new T.Mesh(new T.PlaneGeometry(1.9, 0.47), new T.MeshBasicMaterial({ map: tex })); sign.position.set(0, 3.55, 1.39); shop.add(sign);
      // jerigen
      const jg = new T.Group(); jg.position.set(-0.55, 0, 2.65); jg.rotation.y = 0.35; S.add(jg);
      add(rbox(0.95, 0.78, 0.6, 0.14), OIL, 0, 0.42, 0, jg);
      add(rbox(1.08, 1.36, 0.72, 0.2), new T.MeshPhysicalMaterial({ color: 0xcff0ec, roughness: 0.15, transparent: true, opacity: 0.5, clearcoat: 1 }), 0, 0.7, 0, jg);
      add(new T.CylinderGeometry(0.13, 0.13, 0.2, 24), TEAL, 0.28, 1.47, 0, jg);
      add(new T.TorusGeometry(0.2, 0.06, 12, 24, PI), TEAL, -0.18, 1.38, 0, jg);
      // koin poin
      const coin = new T.Group(); coin.position.set(-0.6, 2.35, 2.65); S.add(coin);
      add(new T.CylinderGeometry(0.34, 0.34, 0.09, 40), M(0xffb53d, { metalness: 0.35, roughness: 0.3 }), 0, 0, 0, coin).rotation.x = PI / 2;
      const cc = document.createElement("canvas"); cc.width = cc.height = 128; const c2 = cc.getContext("2d")!;
      c2.fillStyle = "#ffb53d"; c2.fillRect(0, 0, 128, 128); c2.fillStyle = "#6b3500"; c2.font = "800 84px sans-serif"; c2.textAlign = "center"; c2.textBaseline = "middle"; c2.fillText("+", 64, 70);
      const ctex = new T.CanvasTexture(cc); ctex.colorSpace = T.SRGBColorSpace;
      const face = new T.Mesh(new T.CircleGeometry(0.3, 40), new T.MeshBasicMaterial({ map: ctex })); face.position.z = 0.05; coin.add(face);
      // ban berjalan dan botol
      const belt = new T.Group(); belt.position.set(-4.3, 0, -0.3); S.add(belt);
      add(rbox(6.4, 0.3, 1, 0.14), GREY, 0, 0.62, 0, belt); add(rbox(6.2, 0.06, 0.82, 0.03), DARK, 0, 0.79, 0, belt);
      for (let i = 0; i < 4; i++) { add(rbox(0.16, 0.6, 0.16, 0.05), GREY, -2.8 + i * 1.86, 0.3, 0.38, belt); add(rbox(0.16, 0.6, 0.16, 0.05), GREY, -2.8 + i * 1.86, 0.3, -0.38, belt); }
      const glass = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, transparent: true, opacity: 0.45, clearcoat: 1 });
      const bottles: import("three").Group[] = [];
      for (let i = 0; i < 5; i++) {
        const b = new T.Group();
        add(new T.CylinderGeometry(0.18, 0.18, 0.6, 24), glass, 0, 0.3, 0, b); add(new T.CylinderGeometry(0.16, 0.16, 0.38, 24), OIL, 0, 0.2, 0, b);
        add(new T.CylinderGeometry(0.08, 0.17, 0.16, 24), glass, 0, 0.68, 0, b); add(new T.CylinderGeometry(0.09, 0.09, 0.1, 20), TEAL, 0, 0.8, 0, b);
        b.position.set(-3.2 + i * 1.3, 0.82, 0); belt.add(b); bottles.push(b);
      }
      // truk pengepul
      const tr = new T.Group(); tr.position.set(3.2, 0, -4.6); tr.rotation.y = -0.35; S.add(tr);
      add(new T.CylinderGeometry(0.72, 0.72, 2.8, 40), AMB, -0.4, 1.15, 0, tr).rotation.z = PI / 2;
      add(rbox(1.2, 1.25, 1.4, 0.28), NAVY, 1.65, 1.05, 0, tr); add(rbox(0.1, 0.55, 1.1, 0.05), M(0xbfd8f5, { roughness: 0.1 }), 2.24, 1.3, 0, tr);
      add(rbox(3.9, 0.22, 1.3, 0.08), DARK, 0.25, 0.45, 0, tr);
      [[-1.3, 0.68], [-1.3, -0.68], [1.6, 0.68], [1.6, -0.68]].forEach(([x, z]) => { add(new T.CylinderGeometry(0.33, 0.33, 0.26, 28), DARK, x, 0.33, z, tr).rotation.x = PI / 2; });
      // tanaman dan bangku
      add(new T.CylinderGeometry(0.32, 0.26, 0.55, 28), W, 4, 0.28, 1.6); add(new T.SphereGeometry(0.55, 28, 20), M(0x86c98f, { roughness: 0.8 }), 4, 0.95, 1.6);
      add(new T.SphereGeometry(0.38, 24, 16), M(0x9fd6a5, { roughness: 0.8 }), 4.3, 1.25, 1.4);
      add(rbox(1.5, 0.1, 0.5, 0.04), W, 3.4, 0.55, 3.1); add(rbox(0.08, 0.5, 0.45, 0.03), GREY, 2.75, 0.27, 3.1); add(rbox(0.08, 0.5, 0.45, 0.03), GREY, 4.05, 0.27, 3.1);

      // kamera: dolly masuk 2,4 detik saat pertama tampil, lalu ikut sedikit gerak kursor
      const tI = performance.now();
      const running = !reduce, t0 = performance.now();
      let mx = 0, my = 0, loop = false, visible = true, raf = 0;
      function draw() {
        const vw = cv!.clientWidth, d = vw > 820 ? (vw < 1200 ? 2.05 : 1.8) : (vw < 600 ? 2.35 : 2.1);
        const e = reduce ? 1 : Math.min(1, (performance.now() - tI) / 2400), q = Math.pow(1 - e, 3), k = 1 + 0.45 * q, an = -0.7 * q;
        const px = (9.5 + mx * 1.2) * d * k, pz = 13.5 * d * k;
        cam.position.set(px * Math.cos(an) - pz * Math.sin(an), (6.8 + my * 0.6) * d * k * (1 - 0.2 * q), px * Math.sin(an) + pz * Math.cos(an));
        cam.lookAt(0, 0.6, -0.6); R.render(S, cam);
      }
      // Titik-titik tepi diorama (dunia), untuk menghitung di mana adegan jatuh di layar.
      S.updateMatrixWorld(true);
      const pts: import("three").Vector3[] = [];
      S.traverse((o) => {
        const m = o as import("three").Mesh;
        if (!m.isMesh) return;
        const g = m.geometry as import("three").BufferGeometry & { parameters?: { radiusTop?: number; radiusBottom?: number; height?: number } };
        if (g.type === "CylinderGeometry" && g.parameters) {
          const { radiusTop = 1, radiusBottom = 1, height = 1 } = g.parameters;
          for (let i = 0; i < 32; i++) {
            const a = (i / 32) * PI * 2;
            pts.push(new T.Vector3(Math.cos(a) * radiusTop, height / 2, Math.sin(a) * radiusTop).applyMatrix4(m.matrixWorld));
            pts.push(new T.Vector3(Math.cos(a) * radiusBottom, -height / 2, Math.sin(a) * radiusBottom).applyMatrix4(m.matrixWorld));
          }
          return;
        }
        if (!g.boundingBox) g.computeBoundingBox();
        const b = g.boundingBox!;
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y + 0.15]) for (const z of [b.min.z, b.max.z]) pts.push(new T.Vector3(x, y, z).applyMatrix4(m.matrixWorld));
      });
      const hcopy = hero.querySelector<HTMLElement>(".hcopy");
      const v = new T.Vector3();
      // Atas dan bawah adegan dalam piksel kanvas, dari pose kamera akhir (tanpa gerak kursor).
      function span(h: number) {
        const saved = cam.position.clone();
        const vw = cv!.clientWidth, d = vw > 820 ? (vw < 1200 ? 2.05 : 1.8) : (vw < 600 ? 2.35 : 2.1);
        cam.position.set(9.5 * d, 6.8 * d, 13.5 * d); cam.lookAt(0, 0.6, -0.6); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
        let top = Infinity, bottom = -Infinity;
        for (const p of pts) { const y = (1 - v.copy(p).project(cam).y) / 2 * h; if (y < top) top = y; if (y > bottom) bottom = y; }
        cam.position.copy(saved);
        return { top, bottom };
      }
      function frame() {
        const w = cv!.clientWidth, h = cv!.clientHeight; if (!w || !h) return;
        R.setSize(w, h, false); cam.aspect = w / h; const wide = w > 820;
        cam.fov = wide ? 24 : 32; cam.clearViewOffset(); cam.updateProjectionMatrix();
        // Ruang untuk adegan: di bawah teks hero (dengan jarak) sampai sebelum kotak hitung yang menumpuk di bawah panel.
        const hr = hero.getBoundingClientRect();
        const textBottom = hcopy ? hcopy.getBoundingClientRect().bottom - hr.top : h * 0.45;
        const fw = document.querySelector(".finderWrap")?.getBoundingClientRect();
        const areaTop = textBottom + (wide ? 44 : 32);
        const areaBottom = Math.min(h, fw && fw.top > hr.top ? fw.top - hr.top : h) - 6;
        const avail = Math.max(120, areaBottom - areaTop);
        let s = span(h);
        if (s.bottom - s.top > avail) {
          // Adegan lebih tinggi dari ruangnya: perkecil dengan memperlebar sudut pandang.
          cam.fov = (2 * Math.atan(Math.tan((cam.fov * PI) / 360) * ((s.bottom - s.top) / avail)) * 180) / PI;
          cam.updateProjectionMatrix(); s = span(h);
        }
        const want = areaTop + Math.max(0, (avail - (s.bottom - s.top)) * 0.45);
        cam.setViewOffset(w, h, 0, s.top - want, w, h); cam.updateProjectionMatrix(); draw();
      }
      function tick(now: number) {
        if (!running || !visible || disposed) { loop = false; return; }
        loop = true; const t = (now - t0) / 1000;
        bottles.forEach((b, i) => { const x = ((t * 0.55 + i * 1.3) % 6.5) - 3.2; b.position.x = x; b.visible = x < 2.9; });
        coin.position.y = 2.35 + Math.sin(t * 1.6) * 0.12; coin.rotation.y = t * 1.2; draw(); raf = requestAnimationFrame(tick);
      }
      const ro = new ResizeObserver(frame); ro.observe(cv); if (hcopy) ro.observe(hcopy);
      const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible && running && !loop) raf = requestAnimationFrame(tick); });
      io.observe(cv);
      const onMove = (e: PointerEvent) => { const r = hero.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5; if (!loop) draw(); };
      hero.addEventListener("pointermove", onMove);
      document.fonts?.ready.then(() => { if (disposed) return; paintSign(); tex.needsUpdate = true; frame(); });

      // Gambar diam untuk bagian di bawah hero: objek yang sama dirender sekali ke PNG, jadi satu halaman memakai satu dunia.
      function stills() {
        try {
          const SR = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
          SR.setPixelRatio(2); SR.setSize(240, 180, false); SR.outputColorSpace = T.SRGBColorSpace; SR.toneMapping = T.ACESFilmicToneMapping;
          SR.toneMappingExposure = 0.95; SR.shadowMap.enabled = true; SR.shadowMap.type = T.PCFShadowMap; SR.setClearColor(0, 0);
          const snap = (objs: [Obj, number, number, number, number?][], yaw = 0) => {
            const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xffffff, 0xb9bfcf, 0.72 * PI));
            const sl = new T.DirectionalLight(0xffffff, 1.1 * PI); sl.position.set(-5, 10, 7); sl.castShadow = true; sl.shadow.mapSize.set(1024, 1024);
            Object.assign(sl.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 30 }); sl.shadow.bias = -0.0006; sc.add(sl);
            const fl = new T.DirectionalLight(0xfff1dc, 0.35 * PI); fl.position.set(6, 4, -3); sc.add(fl);
            const gr = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ color: 0x1a2150, opacity: 0.14 })); gr.rotation.x = -PI / 2; gr.receiveShadow = true; sc.add(gr);
            const g = new T.Group();
            objs.forEach(([o, x, y, z, ry]) => { const c = o.clone(); c.position.set(x, y, z); c.rotation.set(0, ry ?? 0, 0); c.visible = true; g.add(c); });
            g.rotation.y = yaw; sc.add(g);
            let bb = new T.Box3().setFromObject(g); g.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
            bb = new T.Box3().setFromObject(g); const ce = bb.getCenter(new T.Vector3()), r = bb.getSize(new T.Vector3()).length() / 2;
            const cm = new T.PerspectiveCamera(30, 4 / 3, 0.1, 100);
            cm.position.copy(ce).addScaledVector(new T.Vector3(0.42, 0.5, 0.76).normalize(), (r / Math.sin((15 * PI) / 180)) * 0.92); cm.lookAt(ce);
            SR.render(sc, cm); return SR.domElement.toDataURL("image/png");
          };
          const b0 = bottles[0];
          const IM: Record<StillKey, string> = {
            dapur: snap([[b0, 0, 0, 0], [b0, 0.5, 0, -0.35], [b0, -0.45, 0, -0.5]]),
            warung: snap([[shop, 0, 0, 0, 0]], -0.25),
            timbang: snap([[jg, 0, 0, 0, 0.2], [coin, 0.95, 1.25, 0.2]]),
            truk: snap([[tr, 0, 0, 0, 0]], -0.2),
            jer: snap([[jg, 0, 0, 0, 0.35], [coin, 0.9, 1.3, 0.25], [b0, -0.9, 0, 0.4]]),
          };
          SR.dispose();
          window.__tetesinStills = IM;
          window.dispatchEvent(new Event("tetesin:stills"));
        } catch { /* SVG cadangan tetap tampil */ }
      }
      const stillTimer = window.setTimeout(() => (document.fonts?.ready ?? Promise.resolve()).then(() => !disposed && stills()), 60);

      frame();
      requestAnimationFrame(() => { cv.classList.add("on"); setLoading(false); });
      if (running) raf = requestAnimationFrame(tick);
      cleanup = () => {
        cancelAnimationFrame(raf); clearTimeout(stillTimer); ro.disconnect(); io.disconnect();
        hero.removeEventListener("pointermove", onMove); R.dispose();
      };
    })();
    return () => { disposed = true; cleanup(); };
  }, []);

  return (
    <>
      <canvas id="three" ref={cvRef} aria-hidden="true" />
      {loading && <div className="load3d" role="status"><span className="sr">{t("Memuat ilustrasi", "Loading illustration")}</span><i /><i /><i /></div>}
    </>
  );
}
