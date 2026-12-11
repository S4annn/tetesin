"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { displayPhone, errorMessage, normalizePhone } from "@/lib/format";

const RESEND_SECONDS = 60;

function otpError(e: unknown) {
  const m = (e as { message?: string; code?: string } | null)?.message ?? "";
  if (/expired|invalid/i.test(m)) return "Kode salah atau sudah kedaluwarsa. Minta kode baru.";
  if (/rate limit|too many|seconds/i.test(m)) return "Terlalu sering meminta kode. Tunggu sebentar lalu coba lagi.";
  if (/provider|sms|phone.*disabled/i.test(m)) return "Pengiriman kode sedang bermasalah. Coba lagi nanti.";
  return errorMessage(e);
}

export default function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [raw, setRaw] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  function countdown() {
    setWait(RESEND_SECONDS);
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => setWait((w) => {
      if (w <= 1 && timer.current) clearInterval(timer.current);
      return Math.max(0, w - 1);
    }), 1000);
  }

  async function send(p: string) {
    setBusy(true); setErr("");
    const { error } = await createClient().auth.signInWithOtp({ phone: p });
    setBusy(false);
    if (error) { setErr(otpError(error)); return false; }
    countdown();
    return true;
  }

  async function onPhone(e: React.FormEvent) {
    e.preventDefault();
    const p = normalizePhone(raw);
    if (!p) { setErr("Nomor HP belum benar. Contoh: 081234567890."); return; }
    setPhone(p);
    if (await send(p)) { setStep("otp"); setCode(""); }
  }

  async function onOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) { setErr("Kode terdiri dari 6 angka."); return; }
    setBusy(true); setErr("");
    const supabase = createClient();
    const { data, error } = await supabase.auth.verifyOtp({ phone, token: code, type: "sms" });
    if (error || !data.user) { setBusy(false); setErr(otpError(error)); return; }
    const { data: prof } = await supabase.from("profiles").select("name").eq("id", data.user.id).maybeSingle();
    router.replace(prof?.name ? next : `/profil?baru=1&next=${encodeURIComponent(next)}`);
    router.refresh();
  }

  if (step === "phone") return (
    <form onSubmit={onPhone} noValidate>
      <h2 style={{ fontSize: 30 }}>Masuk atau daftar</h2>
      <p className="muted">Pakai nomor HP. Kami kirim kode 6 angka lewat SMS.</p>
      <label htmlFor="phone">Nomor HP</label>
      <input id="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="08xxxxxxxxxx" value={raw}
        onChange={(e) => setRaw(e.target.value)} aria-invalid={Boolean(err)} aria-describedby={err ? "phErr" : undefined} />
      {err && <div className="err" id="phErr" role="alert">{err}</div>}
      <div className="row"><button className="btn" type="submit" style={{ flex: 1 }} disabled={busy}>{busy ? "Mengirim..." : "Kirim kode"}</button></div>
      <p className="muted" style={{ marginTop: 14 }}>Dengan masuk, kamu menyetujui <a href="/syarat">syarat layanan</a> dan <a href="/privasi">kebijakan privasi</a>.</p>
    </form>
  );

  return (
    <form onSubmit={onOtp} noValidate>
      <h2 style={{ fontSize: 30 }}>Masukkan kode</h2>
      <p className="muted">Kode dikirim ke {displayPhone(phone)}.</p>
      <label htmlFor="otp">Kode 6 angka</label>
      <input id="otp" className="otp" type="text" inputMode="numeric" maxLength={6} autoComplete="one-time-code" autoFocus value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-invalid={Boolean(err)} aria-describedby={err ? "otpErr" : undefined} />
      {err && <div className="err" id="otpErr" role="alert">{err}</div>}
      <div className="row">
        <button className="btn sec" type="button" onClick={() => { setStep("phone"); setErr(""); }}>Ganti nomor</button>
        <button className="btn" type="submit" style={{ flex: 1 }} disabled={busy}>{busy ? "Memeriksa..." : "Verifikasi"}</button>
      </div>
      <div className="row">
        <button className="btn sec sm" type="button" disabled={busy || wait > 0} onClick={() => send(phone)}>
          {wait > 0 ? `Kirim ulang dalam ${wait} detik` : "Kirim ulang kode"}
        </button>
      </div>
    </form>
  );
}
