"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function AccountActions() {
  const router = useRouter();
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
    if (confirm !== "HAPUS") { setErr("Ketik HAPUS untuk konfirmasi."); return; }
    setBusy(true); setErr("");
    const res = await fetch("/api/akun/hapus", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirm }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { setBusy(false); setErr(body.error ?? "Akun gagal dihapus. Coba lagi."); return; }
    // Akun sudah tidak ada di server, jadi cukup hapus sesi di browser ini.
    await createClient().auth.signOut({ scope: "local" });
    router.replace("/?akun=dihapus"); router.refresh();
  }

  return (
    <>
      <div className="row">
        <button className="btn sec" type="button" onClick={logout} disabled={busy}>Keluar</button>
        <a className="btn sec" href="/api/akun/ekspor" download>Unduh data saya</a>
        <button className="btn warn" type="button" onClick={() => { setErr(""); setConfirm(""); dlg.current?.showModal(); }}>Hapus akun</button>
      </div>
      <dialog ref={dlg} aria-labelledby="delT">
        <form className="tk" onSubmit={del} style={{ textAlign: "left" }}>
          <h2 id="delT" style={{ fontSize: 24 }}>Hapus akun?</h2>
          <p>Profil, setoran, riwayat poin, dan pengajuan pencairanmu akan dihapus permanen. Poin yang belum dicairkan hilang.</p>
          <label htmlFor="cf">Ketik HAPUS</label>
          <input id="cf" type="text" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
          {err && <div className="err" role="alert">{err}</div>}
          <div className="row">
            <button className="btn sec" type="button" onClick={() => dlg.current?.close()}>Batal</button>
            <button className="btn warn" type="submit" disabled={busy}>{busy ? "Menghapus..." : "Hapus permanen"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
