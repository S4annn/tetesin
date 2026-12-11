"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage, labels, missingFn } from "@/lib/format";
import { useLang } from "@/components/prefs/LangProvider";
import type { Role, Settings } from "@/lib/types";

function useRpc() {
  const router = useRouter();
  const { lang } = useLang();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  async function run(fn: () => PromiseLike<{ error: unknown }>, success = "") {
    setBusy(true); setErr(""); setOk("");
    const { error } = await fn();
    setBusy(false);
    if (error) { setErr(errorMessage(error, lang)); return false; }
    setOk(success); router.refresh(); return true;
  }
  return { busy, err, ok, setErr, run };
}

const Msg = ({ err, ok }: { err: string; ok: string }) => <>
  {err && <div className="err" role="alert" style={{ fontSize: 13, padding: "6px 10px" }}>{err}</div>}
  {ok && <div className="okmsg" role="status" style={{ marginTop: 8, fontSize: 14 }}>{ok}</div>}
</>;

// Satu tombol setuju dan satu tolak dengan alasan, untuk semua antrean persetujuan.
type Kind = "drop_point" | "drop_point_off" | "drop_point_on" | "payout" | "role" | "deposit";

// Sebelum pembaruan database dijalankan, fungsi lama tanpa catatan tetap dipakai supaya persetujuan tidak macet.
async function dropPoint(id: string, status: "aktif" | "ditolak" | "nonaktif", note: string | null) {
  const sb = createClient();
  const res = await sb.rpc("set_drop_point_status", { p_id: id, p_status: status, p_note: note });
  if (res.error && missingFn(res.error)) return sb.rpc("set_drop_point_status", { p_id: id, p_status: status === "ditolak" ? "nonaktif" : status });
  return res;
}

function call(kind: Kind, id: string, approve: boolean, note: string) {
  const sb = createClient();
  const n = note.trim() || null;
  switch (kind) {
    case "drop_point": return dropPoint(id, approve ? "aktif" : "ditolak", n);
    case "drop_point_off": return dropPoint(id, "nonaktif", n);
    case "drop_point_on": return dropPoint(id, "aktif", n);
    case "payout": return sb.rpc("process_payout", { p_id: id, p_paid: approve, p_note: n });
    case "role": return sb.rpc("review_role_request", { p_id: id, p_approve: approve, p_note: n });
    case "deposit": return sb.rpc("admin_reject_deposit", { p_code: id, p_reason: n });
  }
}

export function Decision({ kind, id, approveLabel, rejectLabel, confirmApprove, notePlaceholder }: {
  kind: Kind; id: string; approveLabel?: string; rejectLabel?: string; confirmApprove?: string; notePlaceholder?: string;
}) {
  const { busy, err, ok, setErr, run } = useRpc();
  const { t } = useLang();
  const [note, setNote] = useState("");
  const done = Boolean(ok);
  const reject = () => {
    if (note.trim().length < 3) return setErr(t("Tulis alasannya dulu. Alasan ini dilihat pengguna.", "Write the reason first. The user will see it."));
    run(() => call(kind, id, false, note), t("Tersimpan.", "Saved."));
  };
  return (
    <div className="decide">
      <label htmlFor={`n-${kind}-${id}`} className="sr">{t("Catatan atau alasan", "Note or reason")}</label>
      <input id={`n-${kind}-${id}`} type="text" maxLength={200} disabled={busy || done} value={note} onChange={(e) => setNote(e.target.value)}
        placeholder={notePlaceholder ?? (approveLabel ? t("Catatan, wajib kalau ditolak", "Note, required when rejecting") : t("Alasan, wajib", "Reason, required"))} />
      <div className="decide-b">
        {approveLabel && <button className="btn sm ok" type="button" disabled={busy || done} onClick={() => {
          if (confirmApprove && !window.confirm(confirmApprove)) return;
          run(() => call(kind, id, true, note), t("Tersimpan.", "Saved."));
        }}>{approveLabel}</button>}
        {rejectLabel && <button className="btn sm warn" type="button" disabled={busy || done} onClick={reject}>{rejectLabel}</button>}
      </div>
      <Msg err={err} ok={ok} />
    </div>
  );
}

export function ExpireButton() {
  const { busy, err, ok, run } = useRpc();
  const { t } = useLang();
  return (
    <div style={{ display: "grid", gap: 6 }}>
      <button className="btn sm sec" type="button" disabled={busy} onClick={() => run(() => createClient().rpc("admin_expire_deposits"), t("Tiket lewat waktu sudah ditutup.", "Overdue tickets closed."))}>
        {busy ? t("Memproses...", "Working...") : t("Tutup tiket lewat waktu", "Close overdue tickets")}
      </button>
      <Msg err={err} ok={ok} />
    </div>
  );
}

export function RoleSelect({ id, role }: { id: string; role: Role }) {
  const { busy, err, ok, run } = useRpc();
  const { lang, t } = useLang();
  const ROLE = labels(lang).role;
  const [v, setV] = useState<Role>(role);
  return (
    <div style={{ display: "grid", gap: 6, minWidth: 170 }}>
      <label htmlFor={`r-${id}`} className="sr">{t("Peran", "Role")}</label>
      <select id={`r-${id}`} value={v} disabled={busy} onChange={async (e) => {
        const next = e.target.value as Role;
        if (!window.confirm(t(`Ubah peran jadi ${ROLE[next]}?`, `Change role to ${ROLE[next]}?`))) return;
        setV(next);
        if (!(await run(() => createClient().rpc("set_user_role", { p_user: id, p_role: next }), t("Peran diubah.", "Role changed.")))) setV(role);
      }}>
        {(Object.keys(ROLE) as Role[]).map((r) => <option key={r} value={r}>{ROLE[r]}</option>)}
      </select>
      <Msg err={err} ok={ok} />
    </div>
  );
}

export function AdjustForm({ id }: { id: string }) {
  const { busy, err, ok, setErr, run } = useRpc();
  const { t } = useLang();
  const [d, setD] = useState("");
  const [note, setNote] = useState("");
  return (
    <form style={{ display: "grid", gap: 6, minWidth: 200 }} noValidate onSubmit={async (e) => {
      e.preventDefault();
      const n = Math.trunc(Number(d));
      if (!n) return setErr(t("Isi jumlah poin, boleh negatif.", "Enter a number of points, negative is fine."));
      if (await run(() => createClient().rpc("admin_adjust_points", { p_user: id, p_delta: n, p_note: note }), t("Koreksi tercatat.", "Correction recorded."))) { setD(""); setNote(""); }
    }}>
      <label htmlFor={`a-${id}`} className="sr">{t("Jumlah poin", "Points")}</label>
      <input id={`a-${id}`} type="number" placeholder={t("+100 atau -100", "+100 or -100")} value={d} onChange={(e) => setD(e.target.value)} />
      <label htmlFor={`an-${id}`} className="sr">{t("Catatan koreksi", "Correction note")}</label>
      <input id={`an-${id}`} type="text" placeholder={t("Alasan koreksi", "Reason")} value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn sm sec" type="submit" disabled={busy}>{t("Catat koreksi", "Record correction")}</button>
      <Msg err={err} ok={ok} />
    </form>
  );
}

const FIELDS: [keyof Settings, string, string, string][] = [
  ["price_per_liter", "Harga beli pengepul (Rp per liter)", "Collector buying price (Rp per liter)", "1"],
  ["depositor_share", "Bagian penyetor (%)", "Depositor share (%)", "1"],
  ["mitra_share", "Bagian mitra drop point (%)", "Drop point partner share (%)", "1"],
  ["grade_b_factor", "Faktor poin minyak kelas B (0 sampai 1)", "Point factor for grade B oil (0 to 1)", "0.05"],
  ["rupiah_per_point", "Nilai 1 poin (Rp)", "Value of 1 point (Rp)", "1"],
  ["max_liters_per_day", "Batas liter per akun per hari", "Liter limit per account per day", "0.5"],
  ["max_pending_deposits", "Batas tiket menunggu per akun", "Pending ticket limit per account", "1"],
  ["min_payout_points", "Minimal pencairan (poin)", "Minimum cash-out (points)", "1"],
  ["pickup_tolerance_pct", "Toleransi selisih timbang jemput (%)", "Pickup weight tolerance (%)", "0.5"],
  ["payout_hold_days", "Masa tunggu sebelum poin bisa dicairkan (hari)", "Waiting period before points can be cashed out (days)", "1"],
];

export function SettingsForm({ initial }: { initial: Settings }) {
  const { busy, err, ok, setErr, run } = useRpc();
  const { t } = useLang();
  // Isian baru baru muncul setelah pembaruan database anti-kecurangan dijalankan.
  const fields = FIELDS.filter(([k]) => initial[k] != null);
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(fields.map(([k]) => [k, String(initial[k])])));
  return (
    <form className="card" style={{ maxWidth: 640 }} noValidate onSubmit={async (e) => {
      e.preventDefault();
      const out = Object.fromEntries(fields.map(([k]) => [k, Number(v[k])]));
      if (Object.values(out).some((x) => !Number.isFinite(x) || x < 0)) return setErr(t("Semua isian harus angka positif.", "Every field must be a positive number."));
      if (out.depositor_share + out.mitra_share > 100) return setErr(t("Bagian penyetor + mitra tidak boleh lebih dari 100%.", "Depositor + partner share can't be more than 100%."));
      // Lewat fungsi supaya tercatat di riwayat admin. Sebelum migrasi admin dijalankan, simpan langsung.
      await run(async () => {
        const r = await createClient().rpc("update_settings", { p: out });
        return r.error && missingFn(r.error) ? createClient().from("settings").update(out).eq("id", true) : r;
      }, t("Pengaturan tersimpan. Berlaku untuk setoran yang diverifikasi setelah ini.", "Settings saved. They apply to deposits verified from now on."));
    }}>
      {fields.map(([k, label, en, step]) => (
        <div key={k}><label htmlFor={`s-${k}`}>{t(label, en)}</label>
          <input id={`s-${k}`} type="number" step={step} min={0} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></div>
      ))}
      <Msg err={err} ok={ok} />
      <div className="row"><button className="btn" type="submit" disabled={busy}>{busy ? t("Menyimpan...", "Saving...") : t("Simpan pengaturan", "Save settings")}</button></div>
    </form>
  );
}

// Tanda bahaya yang sudah diperiksa admin tidak muncul lagi (selama datanya tidak berubah).
export function FlagReview({ k }: { k: string }) {
  const { busy, err, ok, run } = useRpc();
  const { t } = useLang();
  const [note, setNote] = useState("");
  return (
    <div className="decide">
      <label htmlFor={`f-${k}`} className="sr">{t("Catatan pemeriksaan", "Review note")}</label>
      <input id={`f-${k}`} type="text" maxLength={200} disabled={busy || Boolean(ok)} value={note} onChange={(e) => setNote(e.target.value)}
        placeholder={t("Hasil pemeriksaan (opsional)", "What you found (optional)")} />
      <div className="decide-b">
        <button className="btn sm sec" type="button" disabled={busy || Boolean(ok)}
          onClick={() => run(() => createClient().rpc("admin_review_flag", { p_key: k, p_note: note.trim() || null }), t("Ditandai sudah dicek.", "Marked as checked."))}>
          {t("Sudah dicek", "Mark checked")}
        </button>
      </div>
      <Msg err={err} ok={ok} />
    </div>
  );
}

// Jemputan yang beratnya tidak cocok: admin memutuskan poin penyetor dicairkan atau dihanguskan.
export function ResolvePickup({ id }: { id: string }) {
  const { busy, err, ok, setErr, run } = useRpc();
  const { t } = useLang();
  const [note, setNote] = useState("");
  const go = (release: boolean) => {
    if (note.trim().length < 3) return setErr(t("Tulis alasannya dulu. Alasan ini tercatat di riwayat.", "Write the reason first. It is kept in the history."));
    if (!window.confirm(release ? t("Cairkan poin semua setoran di jemputan ini?", "Release points for every deposit in this pickup?") : t("Hanguskan poin semua setoran di jemputan ini? Ini tidak bisa dibatalkan.", "Forfeit points for every deposit in this pickup? This can't be undone."))) return;
    run(() => createClient().rpc("admin_resolve_pickup", { p_id: id, p_release: release, p_note: note.trim() }), t("Tersimpan.", "Saved."));
  };
  return (
    <div className="decide">
      <label htmlFor={`rp-${id}`} className="sr">{t("Alasan keputusan", "Reason for the decision")}</label>
      <input id={`rp-${id}`} type="text" maxLength={200} disabled={busy || Boolean(ok)} value={note} onChange={(e) => setNote(e.target.value)}
        placeholder={t("Alasan, wajib", "Reason, required")} />
      <div className="decide-b">
        <button className="btn sm ok" type="button" disabled={busy || Boolean(ok)} onClick={() => go(true)}>{t("Cairkan poin", "Release points")}</button>
        <button className="btn sm warn" type="button" disabled={busy || Boolean(ok)} onClick={() => go(false)}>{t("Hanguskan", "Forfeit")}</button>
      </div>
      <Msg err={err} ok={ok} />
    </div>
  );
}

// Lepas nomor HP atau nomor pencairan dari akun, misalnya kalau nomor ternyata dipakai dua akun.
export function ResetNumbers({ id }: { id: string }) {
  const { busy, err, ok, setErr, run } = useRpc();
  const { t } = useLang();
  const [phone, setPhone] = useState(false);
  const [payout, setPayout] = useState(false);
  const [note, setNote] = useState("");
  return (
    <form style={{ display: "grid", gap: 6, minWidth: 200 }} noValidate onSubmit={(e) => {
      e.preventDefault();
      if (!phone && !payout) return setErr(t("Pilih nomor yang mau direset.", "Choose which number to reset."));
      if (note.trim().length < 3) return setErr(t("Tulis alasannya dulu.", "Write the reason first."));
      run(() => createClient().rpc("admin_reset_numbers", { p_user: id, p_phone: phone, p_payout: payout, p_note: note.trim() }), t("Nomor direset.", "Number reset."));
    }}>
      <label className="tick"><input type="checkbox" checked={phone} onChange={(e) => setPhone(e.target.checked)} /> {t("Nomor HP", "Phone number")}</label>
      <label className="tick"><input type="checkbox" checked={payout} onChange={(e) => setPayout(e.target.checked)} /> {t("Nomor pencairan", "Cash-out number")}</label>
      <label htmlFor={`rn-${id}`} className="sr">{t("Alasan reset", "Reason")}</label>
      <input id={`rn-${id}`} type="text" maxLength={200} placeholder={t("Alasan reset", "Reason")} value={note} onChange={(e) => setNote(e.target.value)} />
      <button className="btn sm sec" type="submit" disabled={busy}>{t("Reset nomor", "Reset number")}</button>
      <Msg err={err} ok={ok} />
    </form>
  );
}

// Unduh laporan sebagai CSV (dibuka di Excel atau Google Sheets).
export function CsvButton({ name, head, rows }: { name: string; head: string[]; rows: (string | number)[][] }) {
  const { t } = useLang();
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return (
    <button className="btn sm sec" type="button" onClick={() => {
      const csv = "\ufeff" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }}>{t("Unduh CSV", "Download CSV")}</button>
  );
}
