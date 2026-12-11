import type { Metadata } from "next";
import { getT } from "@/lib/i18n.server";
import Link from "next/link";
import PageHead from "@/components/app/PageHead";
import { requireProfile } from "@/lib/auth";
import { myBalance } from "@/lib/data";
import { loadSettings } from "@/lib/settings.server";
import { dateTime, labels, liters, num, rupiah, STATUS_TAG } from "@/lib/format";
import type { Deposit, DropPoint } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Beranda", "Home") };
}

type Row = Deposit & { drop_points: Pick<DropPoint, "name"> | null };

export default async function Dashboard() {
  const { supabase, profile, user } = await requireProfile("/app");
  const { lang, t } = await getT();
  const L = labels(lang);
  const [points, { settings }, deps, mine] = await Promise.all([
    myBalance(supabase),
    loadSettings(),
    supabase.from("deposits").select("*, drop_points(name)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(6),
    profile.role === "mitra" || profile.role === "admin"
      ? supabase.from("drop_points").select("id,name,status,fill_liters,capacity_liters").eq("owner_id", user.id)
      : Promise.resolve({ data: [] as Pick<DropPoint, "id" | "name" | "status" | "fill_liters" | "capacity_liters">[], error: null }),
  ]);
  const rows = (deps.data ?? []) as Row[];
  const accepted = rows.filter((r) => r.status === "diterima").reduce((a, r) => a + Number(r.liters_verified ?? 0), 0);

  return (
    <>
      <PageHead title={t(`Halo, ${profile.name}`, `Hi, ${profile.name}`)} sub={t("Ringkasan poin dan setoranmu.", "Your points and deposits at a glance.")} />
      {profile.kos_lat == null && profile.role === "kos" && (
        <div className="demo"><span>{t("Tandai lokasi kos supaya drop point terdekat muncul paling atas.", "Mark where you live so the nearest drop points show first.")}</span><Link className="btn sm" href="/peta">{t("Tandai di peta", "Mark on map")}</Link></div>
      )}
      <div className="grid g-home">
        <div className="grid" style={{ alignContent: "start" }}>
          <div className="card hcard" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
            <div>
              <p style={{ fontWeight: 700, margin: 0 }}>{t("Saldo poin", "Points balance")}</p>
              <div className="big">{num(points)}</div>
              <p style={{ margin: "6px 0 0", fontWeight: 700 }}>{t("setara", "worth")} {rupiah(points * settings.rupiah_per_point)}</p>
              <div className="row">
                {profile.role !== "pengepul" && <Link className="btn dk" href="/setor">{t("Setor jelantah", "Deposit oil")}</Link>}
                <Link className="btn gh" href="/dompet">{t("Cairkan poin", "Cash out points")}</Link>
              </div>
            </div>
          </div>
          {(mine.data ?? []).length > 0 && (
            <div className="card">
              <h2 style={{ fontSize: 22 }}>{t("Drop point milikmu", "Your drop points")}</h2>
              {(mine.data ?? []).map((d) => {
                const pct = Math.min(100, (Number(d.fill_liters) / Number(d.capacity_liters)) * 100);
                return (
                  <div key={d.id} style={{ marginTop: 10 }}>
                    <b>{d.name}</b> <span className={`tag ${d.status === "aktif" ? "ok" : d.status === "menunggu" ? "wait" : "red"}`}>{L.dropPoint[d.status as keyof typeof L.dropPoint]}</span>
                    <div className="meter"><i className={pct >= 90 ? "full" : ""} style={{ width: `${pct}%` }} /></div>
                    <span className="muted">{liters(Number(d.fill_liters))} {t("dari", "of")} {liters(Number(d.capacity_liters))}</span>
                  </div>
                );
              })}
              <div className="row"><Link className="btn sm" href="/mitra">{t("Verifikasi setoran", "Verify deposits")}</Link></div>
            </div>
          )}
        </div>
        <div className="card">
          <h2 style={{ fontSize: 22 }}>{t("Setoran terakhir", "Recent deposits")}</h2>
          <p className="muted">{t(`Total diterima: ${liters(accepted)} dari ${rows.length} tiket terakhir.`, `Accepted: ${liters(accepted)} from the last ${rows.length} tickets.`)}</p>
          {deps.error ? <div className="err" role="alert">{t("Riwayat setoran gagal dimuat. Muat ulang halaman.", "Couldn't load your deposits. Reload the page.")}</div>
            : rows.length === 0 ? <div className="empty"><b>{t("Belum ada setoran", "No deposits yet")}</b>{t("Buat tiket setor pertama setelah botolmu terisi.", "Create your first deposit ticket once your bottle is full.")}</div>
            : <div className="list">{rows.map((r) => (
              <div className="it" key={r.id}>
                <span className="av t">{r.grade_verified ?? r.grade_claimed}</span>
                <div><Link href={`/tiket/${r.code}`}><b>{r.code}</b></Link><br /><span className="muted">{liters(Number(r.liters_verified ?? r.liters_claimed))} {t("di", "at")} {r.drop_points?.name ?? "drop point"} · {dateTime(r.created_at, lang)}</span></div>
                <span className={`tag ${STATUS_TAG[r.status]}`}>{L.status[r.status]}{r.points ? ` +${num(r.points)}` : ""}</span>
              </div>
            ))}</div>}
        </div>
      </div>
    </>
  );
}
