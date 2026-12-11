"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { displayPhone, errorMessage, normalizePhone } from "@/lib/format";
import { useLang } from "@/components/prefs/LangProvider";
import type { Lang } from "@/lib/i18n";

const RESEND_SECONDS = 60;

function otpError(e: unknown, lang: Lang) {
  const en = lang === "en";
  const m = (e as { message?: string; code?: string } | null)?.message ?? "";
  if (/expired|invalid/i.test(m)) return en ? "The code is wrong or has expired. Request a new one." : "Kode salah atau sudah kedaluwarsa. Minta kode baru.";
  if (/rate limit|too many|seconds/i.test(m)) return en ? "Too many code requests. Wait a moment and try again." : "Terlalu sering meminta kode. Tunggu sebentar lalu coba lagi.";
  if (/provider|sms|phone.*disabled/i.test(m)) return en ? "Sending the code isn't working right now. Try again later." : "Pengiriman kode sedang bermasalah. Coba lagi nanti.";
  return errorMessage(e, lang);
}

const GoogleLogo = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

export default function LoginForm({ next, methods }: { next: string; methods: { google: boolean; phone: boolean } }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [raw, setRaw] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [gBusy, setGBusy] = useState(false);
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

  async function google() {
    setGBusy(true); setErr("");
    // Kembali ke domain yang sedang dibuka (www.tetesin.cv, preview Vercel, atau localhost).
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
    if (error) {
      setGBusy(false);
      setErr(/provider is not enabled|unsupported provider/i.test(error.message)
        ? t("Masuk dengan Google belum diaktifkan di server. Pengelola perlu menyalakannya di Supabase.", "Google sign-in isn't turned on yet. The site owner needs to enable it in Supabase.")
        : errorMessage(error, lang));
    }
  }

  async function send(p: string) {
    setBusy(true); setErr("");
    const { error } = await createClient().auth.signInWithOtp({ phone: p });
    setBusy(false);
    if (error) { setErr(otpError(error, lang)); return false; }
    countdown();
    return true;
  }

  async function onPhone(e: React.FormEvent) {
    e.preventDefault();
    const p = normalizePhone(raw);
    if (!p) { setErr(t("Nomor HP belum benar. Contoh: 081234567890.", "That phone number doesn't look right. Example: 081234567890.")); return; }
    setPhone(p);
    if (await send(p)) { setStep("otp"); setCode(""); }
  }

  async function onOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) { setErr(t("Kode terdiri dari 6 angka.", "The code has 6 digits.")); return; }
    setBusy(true); setErr("");
    const supabase = createClient();
    const { data, error } = await supabase.auth.verifyOtp({ phone, token: code, type: "sms" });
    if (error || !data.user) { setBusy(false); setErr(otpError(error, lang)); return; }
    const { data: prof } = await supabase.from("profiles").select("name").eq("id", data.user.id).maybeSingle();
    router.replace(prof?.name ? next : `/profil?baru=1&next=${encodeURIComponent(next)}`);
    router.refresh();
  }

  const terms = (
    <p className="muted" style={{ marginTop: 14 }}>
      {t("Dengan masuk, kamu menyetujui ", "By signing in, you agree to the ")}
      <a href="/syarat">{t("syarat layanan", "terms of service")}</a>{t(" dan ", " and ")}
      <a href="/privasi">{t("kebijakan privasi", "privacy policy")}</a>.
    </p>
  );

  if (step === "phone") return (
    <form onSubmit={onPhone} noValidate>
      <h2 style={{ fontSize: 30 }}>{t("Masuk atau daftar", "Sign in or sign up")}</h2>
      {methods.google && (
        <>
          <button className="btn sec gbtn" type="button" onClick={google} disabled={gBusy || busy}>
            <GoogleLogo />{gBusy ? t("Membuka Google...", "Opening Google...") : t("Masuk dengan Google", "Continue with Google")}
          </button>
          {methods.phone && <div className="or"><span>{t("atau pakai nomor HP", "or use your phone number")}</span></div>}
        </>
      )}
      {methods.phone && (
        <>
          {!methods.google && <p className="muted">{t("Pakai nomor HP. Kami kirim kode 6 angka lewat SMS.", "Use your phone number. We'll text you a 6-digit code.")}</p>}
          <label htmlFor="phone">{t("Nomor HP", "Phone number")}</label>
          <input id="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="08xxxxxxxxxx" value={raw}
            onChange={(e) => setRaw(e.target.value)} aria-invalid={Boolean(err)} aria-describedby={err ? "phErr" : undefined} />
          {methods.google && <p className="field-hint">{t("Kami kirim kode 6 angka lewat SMS.", "We'll text you a 6-digit code.")}</p>}
        </>
      )}
      {err && <div className="err" id="phErr" role="alert">{err}</div>}
      {methods.phone && <div className="row"><button className="btn" type="submit" style={{ flex: 1 }} disabled={busy || gBusy}>{busy ? t("Mengirim...", "Sending...") : t("Kirim kode", "Send code")}</button></div>}
      {terms}
    </form>
  );

  return (
    <form onSubmit={onOtp} noValidate>
      <h2 style={{ fontSize: 30 }}>{t("Masukkan kode", "Enter the code")}</h2>
      <p className="muted">{t("Kode dikirim ke", "Code sent to")} {displayPhone(phone)}.</p>
      <label htmlFor="otp">{t("Kode 6 angka", "6-digit code")}</label>
      <input id="otp" className="otp" type="text" inputMode="numeric" maxLength={6} autoComplete="one-time-code" autoFocus value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-invalid={Boolean(err)} aria-describedby={err ? "otpErr" : undefined} />
      {err && <div className="err" id="otpErr" role="alert">{err}</div>}
      <div className="row">
        <button className="btn sec" type="button" onClick={() => { setStep("phone"); setErr(""); }}>{t("Ganti nomor", "Change number")}</button>
        <button className="btn" type="submit" style={{ flex: 1 }} disabled={busy}>{busy ? t("Memeriksa...", "Checking...") : t("Verifikasi", "Verify")}</button>
      </div>
      <div className="row">
        <button className="btn sec sm" type="button" disabled={busy || wait > 0} onClick={() => send(phone)}>
          {wait > 0 ? t(`Kirim ulang dalam ${wait} detik`, `Resend in ${wait} s`) : t("Kirim ulang kode", "Resend code")}
        </button>
      </div>
    </form>
  );
}
