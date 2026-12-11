"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/components/prefs/LangProvider";

export default function AccountActions() {
  const router = useRouter();
  const { t } = useLang();
  const dlg = useRef<HTMLDialogElement>(null);
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    await createClient().auth.signOut();
    router.replace("/"); router.refresh();
  }

  async function del(e: React.FormEvent) {
    e.preventDefault();
    if (confirm !== "HAPUS") { setErr(t("Ketik HAPUS untuk konfirmasi.", "Type HAPUS to confirm.")); return; }
    setBusy(true); setErr("");
    const res = await fetch("/api/akun/hapus", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirm }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { setBusy(false); setErr(body.error ?? t("Akun gagal dihapus. Coba lagi.", "Couldn't delete the account. Try again.")); return; }
    // Akun sudah tidak ada di server, jadi cukup hapus sesi di browser ini.
    await createClient().auth.signOut({ scope: "local" });
    router.replace("/?akun=dihapus"); router.refresh();
  }

  return (
    <>
      <div className="row">
        <button className="btn sec" type="button" onClick={logout} disabled={busy}>{t("Keluar", "Sign out")}</button>
        <a className="btn sec" href="/api/akun/ekspor" download>{t("Unduh data saya", "Download my data")}</a>
        <button className="btn warn" type="button" onClick={() => { setErr(""); setConfirm(""); dlg.current?.showModal(); }}>{t("Hapus akun", "Delete account")}</button>
      </div>
      <dialog ref={dlg} aria-labelledby="delT">
        <form className="tk" onSubmit={del} style={{ textAlign: "left" }}>
          <h2 id="delT" style={{ fontSize: 24 }}>{t("Hapus akun?", "Delete account?")}</h2>
          <p>{t("Profil, setoran, riwayat poin, dan pengajuan pencairanmu akan dihapus permanen. Poin yang belum dicairkan hilang.", "Your profile, deposits, point history and cash-out requests will be deleted for good. Points you haven't cashed out are lost.")}</p>
          <label htmlFor="cf">{t("Ketik HAPUS", "Type HAPUS (Indonesian for delete)")}</label>
          <input id="cf" type="text" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
          {err && <div className="err" role="alert">{err}</div>}
          <div className="row">
            <button className="btn sec" type="button" onClick={() => dlg.current?.close()}>{t("Batal", "Cancel")}</button>
            <button className="btn warn" type="submit" disabled={busy}>{busy ? t("Menghapus...", "Deleting...") : t("Hapus permanen", "Delete for good")}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
