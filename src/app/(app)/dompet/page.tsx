import type { Metadata } from "next";
import PageHead from "@/components/app/PageHead";
import PayoutForm from "./PayoutForm";
import { requireProfile } from "@/lib/auth";
import { myBalance } from "@/lib/data";
import { loadSettings } from "@/lib/settings.server";
import { dateTime, LEDGER_LABEL, METHOD_LABEL, num, PAYOUT_LABEL, rupiah } from "@/lib/format";
import type { LedgerRow, Payout } from "@/lib/types";

export const metadata: Metadata = { title: "Dompet poin" };

export default async function DompetPage() {
  const { supabase, user } = await requireProfile("/dompet");
  const [points, { settings }, led, pays] = await Promise.all([
    myBalance(supabase),
    loadSettings(),
    supabase.from("points_ledger").select("id,delta,reason,note,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
    supabase.from("payouts").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
  ]);
  const ledger = (led.data ?? []) as LedgerRow[];
  const payouts = (pays.data ?? []) as Payout[];
  const pending = payouts.some((p) => p.status === "diajukan");

  return (
    <>
      <PageHead title="Dompet poin" sub={`1 poin = ${rupiah(settings.rupiah_per_point)}. Pencairan diperiksa manual oleh tim Tetesin.`} points={points} />
      <div className="split">
        <div className="stack">
          <div className="card">
            <h2 style={{ fontSize: 22 }}>Riwayat poin</h2>
            {led.error ? <div className="err" role="alert">Riwayat gagal dimuat. Muat ulang halaman.</div>
              : ledger.length === 0 ? <div className="empty"><b>Belum ada poin</b>Poin masuk setelah setoran pertamamu diverifikasi.</div>
              : <div className="list">{ledger.map((r) => (
                <div className="it" key={r.id}>
                  <span className={`av${r.delta > 0 ? " t" : ""}`}>{r.delta > 0 ? "+" : "−"}</span>
                  <div><b>{LEDGER_LABEL[r.reason] ?? r.reason}</b><br /><span className="muted">{r.note ? `${r.note} · ` : ""}{dateTime(r.created_at)}</span></div>
                  <b style={{ color: r.delta > 0 ? "var(--ok)" : "var(--coral)" }}>{r.delta > 0 ? "+" : ""}{num(r.delta)}</b>
                </div>
              ))}</div>}
          </div>
          <div className="card">
            <h2 style={{ fontSize: 22 }}>Pencairan</h2>
            {payouts.length === 0 ? <div className="empty"><b>Belum ada pencairan</b>Ajukan setelah saldo mencapai {num(settings.min_payout_points)} poin.</div>
              : <div className="list">{payouts.map((p) => (
                <div className="it" key={p.id}>
                  <span className="av">{p.method === "ewallet" ? "E" : p.method === "pulsa" ? "P" : "V"}</span>
                  <div><b>{num(p.points)} poin</b> ke {METHOD_LABEL[p.method]}<br /><span className="muted">{p.target} · {dateTime(p.created_at)}{p.admin_note ? ` · ${p.admin_note}` : ""}</span></div>
                  <span className={`tag ${p.status === "dibayar" ? "ok" : p.status === "ditolak" ? "red" : "wait"}`}>{PAYOUT_LABEL[p.status]}</span>
                </div>
              ))}</div>}
          </div>
        </div>
        <PayoutForm points={points} min={settings.min_payout_points} rupiahPerPoint={settings.rupiah_per_point} pending={pending} />
      </div>
    </>
  );
}
