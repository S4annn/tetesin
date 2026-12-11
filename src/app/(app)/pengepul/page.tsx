import type { Metadata } from "next";
import { getT } from "@/lib/i18n.server";
import PageHead from "@/components/app/PageHead";
import PickupForm from "./PickupForm";
import { requireProfile } from "@/lib/auth";
import { loadSettings } from "@/lib/settings.server";
import { dateTime, liters, rupiah } from "@/lib/format";
import type { DropPoint, Pickup, PickupStatus } from "@/lib/types";

const PK_TONE: Record<PickupStatus, string> = { cocok: "ok", dilepas: "ok", selisih: "wait", hangus: "red" };
const pkLabel = (s: PickupStatus, t: (a: string, b: string) => string) =>
  s === "cocok" ? t("Cocok", "Matched") : s === "dilepas" ? t("Dilepas admin", "Released by admin") : s === "selisih" ? t("Selisih, dicek admin", "Mismatch, admin review") : t("Hangus", "Forfeited");

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Daftar jemput", "Pickup list") };
}

export default async function PengepulPage() {
  const { supabase, user } = await requireProfile("/pengepul", ["pengepul"]);
  const { lang, t } = await getT();
  const [dps, pk, st] = await Promise.all([
    supabase.from("drop_points").select("*").eq("status", "aktif").gt("fill_liters", 0),
    supabase.from("pickups").select("*, drop_points(name)").eq("collector_id", user.id).order("created_at", { ascending: false }).limit(20),
    loadSettings(),
  ]);
  const tolerance = st.live ? (st.settings.pickup_tolerance_pct ?? null) : null;
  // Urutan jemput: jerigen paling penuh (persen kapasitas) lebih dulu.
  const list = ((dps.data ?? []) as DropPoint[]).sort((a, b) => b.fill_liters / b.capacity_liters - a.fill_liters / a.capacity_liters);
  const history = (pk.data ?? []) as (Pickup & { drop_points: { name: string } | null })[];

  return (
    <>
      <PageHead title={t("Daftar jemput", "Pickup list")} sub={t("Drop point diurutkan dari jerigen paling penuh.", "Drop points sorted by the fullest jerrycan.")} />
      <ol className="steps-row" aria-label={t("Alur kerja pengepul", "Collector workflow")}>
        <li><b>1</b>{t("Datangi drop point paling penuh", "Go to the fullest drop point")}</li>
        <li><b>2</b>{t("Angkut seluruh jerigen dan timbang ulang", "Take the whole jerrycan and re-weigh it")}</li>
        <li><b>3</b>{t("Foto timbangan, catat hasilnya", "Photo the scale, record the result")}</li>
        <li><b>4</b>{t("Kalau cocok, poin penyetor cair", "If it matches, depositors get their points")}</li>
      </ol>
      <div className="split">
        <div className="card">
          {dps.error ? <div className="err" role="alert">{t("Daftar drop point gagal dimuat.", "Couldn't load drop points.")}</div>
            : list.length === 0 ? <div className="empty"><b>{t("Semua jerigen kosong", "All jerrycans are empty")}</b>{t("Belum ada minyak yang perlu dijemput.", "Nothing to pick up yet.")}</div>
            : <div className="list">{list.map((d, i) => {
              const pct = Math.min(100, (Number(d.fill_liters) / Number(d.capacity_liters)) * 100);
              return (
                <div className="it" key={d.id} style={{ gridTemplateColumns: "auto minmax(0,1fr)" }}>
                  <span className="av t">{i + 1}</span>
                  <div>
                    <b>{d.name}</b> {pct >= 90 && <span className="tag red">{t("Segera", "Urgent")}</span>}<br />
                    <span className="muted">{d.address} · <a href={`https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lng}#map=18/${d.lat}/${d.lng}`} target="_blank" rel="noreferrer">{t("buka peta", "open map")}</a></span>
                    <div className="meter"><i className={pct >= 90 ? "full" : ""} style={{ width: `${pct}%` }} /></div>
                    <span className="muted">{liters(Number(d.fill_liters))} {t("dari", "of")} {liters(Number(d.capacity_liters))}</span>
                    <PickupForm dp={d.id} fill={Number(d.fill_liters)} tolerance={tolerance} />
                  </div>
                </div>
              );
            })}</div>}
        </div>
        <div className="card">
          <h2 style={{ fontSize: 22 }}>{t("Riwayat jemput", "Pickup history")}</h2>
          {history.length === 0 ? <div className="empty"><b>{t("Belum ada jemputan", "No pickups yet")}</b>{t("Catatan muncul setelah kamu menandai jerigen diangkut.", "Records appear after you mark a jerrycan as picked up.")}</div>
            : <div className="list">{history.map((p) => (
              <div className="it" key={p.id}>
                <span className="av">{Math.round(Number(p.liters))}</span>
                <div><b>{p.drop_points?.name ?? "Drop point"}</b><br /><span className="muted">{liters(Number(p.liters))}{p.expected_liters != null && <> {t("dari", "of")} {liters(Number(p.expected_liters))}</>} · {rupiah(Number(p.liters) * Number(p.price_per_liter))} · {dateTime(p.created_at, lang)}</span></div>
                {p.status ? <span className={`tag ${PK_TONE[p.status]}`}>{pkLabel(p.status, t)}</span> : <span />}
              </div>
            ))}</div>}
        </div>
      </div>
    </>
  );
}
