"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage, ROLE_LABEL } from "@/lib/format";
import type { Role, Settings } from "@/lib/types";

function useRpc() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  async function run(fn: () => PromiseLike<{ error: unknown }>, success = "") {
    setBusy(true); setErr(""); setOk("");
    const { error } = await fn();
    setBusy(false);
    if (error) { setErr(errorMessage(error)); return false; }
    setOk(success); router.refresh(); return true;
  }
  return { busy, err, ok, setErr, run };
}

const Msg = ({ err, ok }: { err: string; ok: string }) => <>
  {err && <div className="err" role="alert" style={{ fontSize: 13, padding: "6px 10px" }}>{err}</div>}
  {ok && <div className="okmsg" role="status" style={{ marginTop: 8, fontSize: 14 }}>{ok}</div>}
</>;

export function PayoutDecision({ id }: { id: string }) {
  const { busy, err, ok, setErr, run } = useRpc();
  const [note, setNote] = useState("");
  return (
    <div style={{ display: "grid", gap: 6, minWidth: 200 }}>
      <label htmlFor={`pn-${id}`} className="sr">Catatan</label>
      <input id={`pn-${id}`} type="text" placeholder="Catatan (wajib kalau ditolak)" value={note} onChange={(e) => setNote(e.target.value)} />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button className="btn sm" type="button" disabled={busy} onClick={() => run(() => createClient().rpc("process_payout", { p_id: id, p_paid: true, p_note: note || null }))}>Tandai dibayar</button>
        <button className="btn sm warn" type="button" disabled={busy} onClick={() => {
          if (note.trim().length < 3) return setErr("Tulis alasan penolakan.");
          run(() => createClient().rpc("process_payout", { p_id: id, p_paid: false, p_note: note }));
        }}>Tolak</button>
      </div>
      <Msg err={err} ok={ok} />
    </div>
  );
}

export function RoleSelect({ id, role }: { id: string; role: Role }) {
  const { busy, err, ok, run } = useRpc();
  const [v, setV] = useState<Role>(role);
  return (
    <div style={{ display: "grid", gap: 6, minWidth: 170 }}>
      <label htmlFor={`r-${id}`} className="sr">Peran</label>
      <select id={`r-${id}`} value={v} disabled={busy} onChange={async (e) => {
        const next = e.target.value as Role;
        if (!window.confirm(`Ubah peran jadi ${ROLE_LABEL[next]}?`)) return;
        setV(next);
        if (!(await run(() => createClient().rpc("set_user_role", { p_user: id, p_role: next }), "Peran diubah."))) setV(role);
      }}>
        {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
      </select>
      <Msg err={err} ok={ok} />
    </div>
  );
}

export function AdjustForm({ id }: { id: string }) {
  const { busy, err, ok, setErr, run } = useRpc();
  const [d, setD] = useState("");
  const [note, setNote] = useState("");
  return (
    <form style={{ display: "grid", gap: 6, minWidth: 200 }} noValidate onSubmit={async (e) => {
      e.preventDefault();
      const n = Math.trunc(Number(d));
      if (!n) return setErr("Isi jumlah poin, boleh negatif.");
      if (await run(() => createClient().rpc("admin_adjust_points", { p_user: id, p_delta: n, p_note: note }), "Koreksi tercatat.")) { setD(""); setNote(""); }
    }}>
      <label htmlFor={`a-${id}`} className="sr">Jumlah poin</label>
      <input id={`a-${id}`} type="number" placeholder="+100 atau -100" value={d} onChange={(e) => setD(e.target.value)} />
      <label htmlFor={`an-${id}`} className="sr">Catatan koreksi</label>
      <input id={`an-${id}`} type="text" placeholder="Alasan koreksi" value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn sm sec" type="submit" disabled={busy}>Catat koreksi</button>
      <Msg err={err} ok={ok} />
    </form>
  );
}

const FIELDS: [keyof Settings, string, string][] = [
  ["price_per_liter", "Harga beli pengepul (Rp per liter)", "1"],
  ["depositor_share", "Bagian penyetor (%)", "1"],
  ["mitra_share", "Bagian mitra drop point (%)", "1"],
  ["grade_b_factor", "Faktor poin minyak kelas B (0 sampai 1)", "0.05"],
  ["rupiah_per_point", "Nilai 1 poin (Rp)", "1"],
  ["max_liters_per_day", "Batas liter per akun per hari", "0.5"],
  ["max_pending_deposits", "Batas tiket menunggu per akun", "1"],
  ["min_payout_points", "Minimal pencairan (poin)", "1"],
];

export function SettingsForm({ initial }: { initial: Settings }) {
  const { busy, err, ok, setErr, run } = useRpc();
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(FIELDS.map(([k]) => [k, String(initial[k])])));
  return (
    <form className="card" style={{ maxWidth: 640 }} noValidate onSubmit={async (e) => {
      e.preventDefault();
      const out = Object.fromEntries(FIELDS.map(([k]) => [k, Number(v[k])]));
      if (Object.values(out).some((x) => !Number.isFinite(x) || x < 0)) return setErr("Semua isian harus angka positif.");
      if (out.depositor_share + out.mitra_share > 100) return setErr("Bagian penyetor + mitra tidak boleh lebih dari 100%.");
      await run(() => createClient().from("settings").update(out).eq("id", true), "Pengaturan tersimpan. Berlaku untuk setoran yang diverifikasi setelah ini.");
    }}>
      {FIELDS.map(([k, label, step]) => (
        <div key={k}><label htmlFor={`s-${k}`}>{label}</label>
          <input id={`s-${k}`} type="number" step={step} min={0} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></div>
      ))}
      <Msg err={err} ok={ok} />
      <div className="row"><button className="btn" type="submit" disabled={busy}>{busy ? "Menyimpan..." : "Simpan pengaturan"}</button></div>
    </form>
  );
}
