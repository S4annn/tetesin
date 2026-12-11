"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage, labels, liters, num } from "@/lib/format";
import type { Deposit, Grade } from "@/lib/types";
import { useLang } from "@/components/prefs/LangProvider";
import type { Lang } from "@/lib/i18n";

type BarcodeDetectorLike = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
declare global { interface Window { BarcodeDetector?: new (o: { formats: string[] }) => BarcodeDetectorLike } }

const CODE_RE = /TS-[0-9A-F]{6}/i;

type Lookup = { dep: Deposit } | { error: string };
async function lookup(c: string, lang: Lang): Promise<Lookup> {
  const en = lang === "en";
  const m = c.toUpperCase().match(CODE_RE);
  if (!m) return { error: en ? "Code format: TS- followed by 6 letters or digits." : "Format kode: TS- lalu 6 huruf atau angka." };
  const { data, error } = await createClient().from("deposits").select("*").eq("code", m[0]).maybeSingle();
  if (error) return { error: errorMessage(error, lang) };
  if (!data) return { error: en ? "Ticket not found at your drop point." : "Tiket tidak ditemukan di drop point kamu." };
  const d = data as Deposit;
  if (d.status !== "menunggu") return { error: en ? `Ticket ${d.code} is already ${labels("en").status[d.status].toLowerCase()}.` : `Tiket ${d.code} sudah ${d.status}.` };
  return { dep: d };
}

export default function VerifyPanel({ initialCode }: { initialCode: string }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const [code, setCode] = useState(initialCode);
  const [dep, setDep] = useState<Deposit | null>(null);
  const [l, setL] = useState("");
  const [grade, setGrade] = useState<Grade>("A");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState(false);
  const [canScan, setCanScan] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const ok = "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;
    queueMicrotask(() => setCanScan(ok));
  }, []);

  function apply(r: Lookup) {
    setBusy(false);
    if ("error" in r) { setErr(r.error); return; }
    const d = r.dep;
    setCode(d.code); setDep(d); setL(String(d.liters_claimed)); setGrade(d.grade_claimed); setReason("");
  }

  async function find(c: string) {
    setBusy(true); setErr(""); setOk(""); setDep(null);
    apply(await lookup(c, lang));
  }

  // Kode dari tautan "Pilih" di daftar tiket langsung dicari.
  useEffect(() => {
    if (!initialCode) return;
    let live = true;
    lookup(initialCode, lang).then((r) => { if (live) apply(r); });
    return () => { live = false; };
  }, [initialCode]); // eslint-disable-line react-hooks/exhaustive-deps  

  // Pemindai QR memakai BarcodeDetector bawaan browser (Chrome Android). Kalau tidak ada, kode diketik.
  useEffect(() => {
    if (!scan) return;
    let stream: MediaStream | null = null, stop = false, raf = 0;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!video.current || stop) return;
        video.current.srcObject = stream; await video.current.play();
        const det = new window.BarcodeDetector!({ formats: ["qr_code"] });
        const loop = async () => {
          if (stop || !video.current) return;
          const r = await det.detect(video.current).catch(() => []);
          const hit = r.map((x) => x.rawValue).find((v) => CODE_RE.test(v));
          if (hit) { setScan(false); find(hit); return; }
          raf = requestAnimationFrame(loop);
        };
        loop();
      } catch { setScan(false); setErr(t("Kamera tidak bisa dibuka. Ketik kode tiket saja.", "Couldn't open the camera. Type the ticket code instead.")); }
    })();
    return () => { stop = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [scan]); // eslint-disable-line react-hooks/exhaustive-deps

  async function decide(accept: boolean) {
    if (!dep) return;
    const lv = Number(l.replace(",", "."));
    if (accept && !(lv > 0 && lv <= 50)) return setErr(t("Isi hasil timbang antara 0,1 dan 50 liter.", "Enter a weighed amount between 0.1 and 50 litres."));
    if (!accept && reason.trim().length < 3) return setErr(t("Tulis alasan penolakan, misalnya: tercampur air.", "Write why you're rejecting it, e.g. mixed with water."));
    setBusy(true); setErr("");
    const { data, error } = await createClient().rpc("verify_deposit", accept
      ? { p_code: dep.code, p_accept: true, p_liters: lv, p_grade: grade }
      : { p_code: dep.code, p_accept: false, p_reason: reason.trim() });
    setBusy(false);
    if (error) return setErr(errorMessage(error, lang));
    const d = data as Deposit;
    setOk(accept
      ? t(`${d.code} diterima: ${liters(Number(d.liters_verified))}, +${num(d.points ?? 0)} poin untuk penyetor.`, `${d.code} accepted: ${liters(Number(d.liters_verified))}, +${num(d.points ?? 0)} points for the depositor.`)
      : t(`${d.code} ditolak.`, `${d.code} rejected.`));
    setDep(null); setCode(""); router.replace("/mitra", { scroll: false }); router.refresh();
  }

  return (
    <div className="card">
      <form onSubmit={(e) => { e.preventDefault(); find(code); }} noValidate>
        <label htmlFor="kode" style={{ marginTop: 0 }}>{t("Kode tiket", "Ticket code")}</label>
        <div className="inline-form">
          <input id="kode" type="text" autoCapitalize="characters" placeholder="TS-XXXXXX" value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn" type="submit" disabled={busy}>{t("Cari", "Find")}</button>
        </div>
      </form>
      {canScan && (
        <div className="row">
          <button className="btn sec sm" type="button" onClick={() => { setErr(""); setScan((s) => !s); }} aria-pressed={scan}>{scan ? t("Tutup kamera", "Close camera") : t("Pindai QR", "Scan QR")}</button>
        </div>
      )}
      {scan && <div className="scanbox" style={{ marginTop: 12 }}><video ref={video} muted playsInline aria-label={t("Kamera pemindai QR", "QR scanner camera")} /></div>}
      {err && <div className="err" role="alert">{err}</div>}
      {ok && <div className="okmsg" role="status" style={{ marginTop: 12 }}>{ok}</div>}
      {dep && (
        <div style={{ marginTop: 18 }}>
          <p className="notice">{t("Penyetor memperkirakan", "The depositor estimated")} <b>{liters(Number(dep.liters_claimed))}</b>, {dep.grade_claimed === "A" ? t("sudah disaring", "strained") : t("masih ada remah", "has crumbs")}.</p>
          <label htmlFor="vl">{t("Hasil timbang (liter)", "Weighed amount (litres)")}</label>
          <input id="vl" type="number" inputMode="decimal" min={0.1} max={50} step={0.05} value={l} onChange={(e) => setL(e.target.value)} />
          <label id="vg">{t("Kondisi", "Condition")}</label>
          <div className="seg" role="group" aria-labelledby="vg" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <button type="button" aria-pressed={grade === "A"} onClick={() => setGrade("A")}>{t("Bersih (A)", "Clean (A)")}</button>
            <button type="button" aria-pressed={grade === "B"} onClick={() => setGrade("B")}>{t("Ada remah (B)", "Crumbs (B)")}</button>
          </div>
          <div className="row"><button className="btn" type="button" style={{ flex: 1 }} disabled={busy} onClick={() => decide(true)}>{t("Terima setoran", "Accept deposit")}</button></div>
          <label htmlFor="vr">{t("Alasan kalau ditolak", "Reason if rejected")}</label>
          <input id="vr" type="text" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("contoh: tercampur air sabun", "e.g. mixed with soapy water")} />
          <div className="row"><button className="btn warn" type="button" disabled={busy} onClick={() => decide(false)}>{t("Tolak setoran", "Reject deposit")}</button></div>
        </div>
      )}
    </div>
  );
}
