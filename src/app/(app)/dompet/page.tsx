import type { Metadata } from "next";
import { getT } from "@/lib/i18n.server";
import PageHead from "@/components/app/PageHead";
import PayoutForm from "./PayoutForm";
import { requireProfile } from "@/lib/auth";
import { myBalance } from "@/lib/data";
import { loadSettings } from "@/lib/settings.server";
import { dateTime, labels, num, rupiah } from "@/lib/format";
import type { LedgerRow, Payout } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Dompet poin", "Points wallet") };
}

export default async function DompetPage() {
  const { supabase, user } = await requireProfile("/dompet");
  const { lang, t } = await getT();
  const L = labels(lang);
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
      <PageHead title={t("Dompet poin", "Points wallet")} sub={t(`1 poin = ${rupiah(settings.rupiah_per_point)}. Pencairan diperiksa manual oleh tim Tetesin.`, `1 point = ${rupiah(settings.rupiah_per_point)}. Cash-outs are checked by hand by the Tetesin team.`)} points={points} />
      <div className="split">
        <div className="stack">
          <div className="card">
            <h2 style={{ fontSize: 22 }}>{t("Riwayat poin", "Points history")}</h2>
            {led.error ? <div className="err" role="alert">{t("Riwayat gagal dimuat. Muat ulang halaman.", "Couldn't load the history. Reload the page.")}</div>
              : ledger.length === 0 ? <div className="empty"><b>{t("Belum ada poin", "No points yet")}</b>{t("Poin masuk setelah setoran pertamamu diverifikasi.", "Points arrive once your first deposit is verified.")}</div>
              : <div className="list">{ledger.map((r) => (
                <div className="it" key={r.id}>
                  <span className={`av${r.delta > 0 ? " t" : ""}`}>{r.delta > 0 ? "+" : "−"}</span>
                  <div><b>{L.ledger[r.reason] ?? r.reason}</b><br /><span className="muted">{r.note ? `${r.note} · ` : ""}{dateTime(r.created_at, lang)}</span></div>
                  <b style={{ color: r.delta > 0 ? "var(--ok)" : "var(--coral)" }}>{r.delta > 0 ? "+" : ""}{num(r.delta)}</b>
                </div>
              ))}</div>}
          </div>
          <div className="card">
            <h2 style={{ fontSize: 22 }}>{t("Pencairan", "Cash-outs")}</h2>
            {payouts.length === 0 ? <div className="empty"><b>{t("Belum ada pencairan", "No cash-outs yet")}</b>{t(`Ajukan setelah saldo mencapai ${num(settings.min_payout_points)} poin.`, `Request one once your balance reaches ${num(settings.min_payout_points)} points.`)}</div>
              : <div className="list">{payouts.map((p) => (
                <div className="it" key={p.id}>
                  <span className="av">{p.method === "ewallet" ? "E" : p.method === "pulsa" ? "P" : "V"}</span>
                  <div><b>{num(p.points)} {t("poin", "points")}</b> {t("ke", "to")} {L.method[p.method]}<br /><span className="muted">{p.target} · {dateTime(p.created_at, lang)}{p.admin_note ? ` · ${p.admin_note}` : ""}</span></div>
                  <span className={`tag ${p.status === "dibayar" ? "ok" : p.status === "ditolak" ? "red" : "wait"}`}>{L.payout[p.status]}</span>
                </div>
              ))}</div>}
          </div>
        </div>
        <PayoutForm points={points} min={settings.min_payout_points} rupiahPerPoint={settings.rupiah_per_point} pending={pending} />
      </div>
    </>
  );
}
