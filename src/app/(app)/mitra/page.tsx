import type { Metadata } from "next";
import { getT } from "@/lib/i18n.server";
import Link from "next/link";
import PageHead from "@/components/app/PageHead";
import VerifyPanel from "./VerifyPanel";
import { requireProfile } from "@/lib/auth";
import { dateTime, DP_TAG, labels, liters } from "@/lib/format";
import type { Deposit, DropPoint } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Verifikasi setoran", "Verify deposits") };
}

export default async function MitraPage({ searchParams }: PageProps<"/mitra">) {
  const sp = await searchParams;
  const { lang, t } = await getT();
  const kode = typeof sp.kode === "string" ? sp.kode : "";
  const { supabase, user, profile } = await requireProfile("/mitra", ["mitra"]);
  // Dua kueri sekaligus: drop point milik sendiri, dan tiket menunggu untuk drop point itu.
  // Admin memverifikasi untuk semua drop point aktif, termasuk yang ditambahkan admin tanpa pemilik.
  const admin = profile.role === "admin";
  let dq = supabase.from("drop_points").select("*");
  dq = admin ? dq.eq("status", "aktif") : dq.eq("owner_id", user.id);
  let pq = supabase.from("deposits").select("*, drop_points!inner(owner_id)").eq("status", "menunggu");
  if (!admin) pq = pq.eq("drop_points.owner_id", user.id);
  const [{ data: dps }, { data: pend, error }] = await Promise.all([
    dq,
    pq.gt("expires_at", new Date().toISOString()).order("created_at", { ascending: true }).limit(50),
  ]);
  const mine = (dps ?? []) as DropPoint[];
  const pending = (pend ?? []) as Deposit[];
  const name = new Map(mine.map((d) => [d.id, d.name]));

  return (
    <>
      <PageHead title={t("Verifikasi setoran", "Verify deposits")} sub={t("Timbang minyaknya, pindai atau ketik kode tiket, lalu terima atau tolak.", "Weigh the oil, scan or type the ticket code, then accept or reject.")} />
      {mine.length === 0 ? <div className="empty"><b>{t("Belum punya drop point", "No drop point yet")}</b><Link href="/mitra/daftar">{t("Daftarkan tempatmu", "Register your place")}</Link> {t("dulu.", "first.")}</div> : (
        <div className="split">
          <VerifyPanel key={kode} initialCode={kode} />
          <div className="stack">
            <div className="card">
              <h2 style={{ fontSize: 22 }}>{t("Tiket menunggu", "Waiting tickets")}</h2>
              {error ? <div className="err" role="alert">{t("Daftar tiket gagal dimuat.", "Couldn't load tickets.")}</div>
                : pending.length === 0 ? <div className="empty"><b>{t("Tidak ada tiket menunggu", "No waiting tickets")}</b>{t("Tiket baru muncul di sini saat penyetor membuatnya.", "New tickets show up here when depositors create them.")}</div>
                : <div className="list">{pending.map((d) => (
                  <div className="it" key={d.id}>
                    <span className="av t">{d.grade_claimed}</span>
                    <div><b>{d.code}</b><br /><span className="muted">{liters(Number(d.liters_claimed))} · {name.get(d.drop_point_id)} · {dateTime(d.created_at, lang)}</span></div>
                    <Link className="btn sec sm" href={`/mitra?kode=${d.code}`} scroll={false}>{t("Pilih", "Select")}</Link>
                  </div>
                ))}</div>}
            </div>
            <div className="card">
              <h2 style={{ fontSize: 22 }}>{t("Jerigen", "Jerrycans")}</h2>
              {mine.map((d) => {
                const pct = Math.min(100, (Number(d.fill_liters) / Number(d.capacity_liters)) * 100);
                return <div key={d.id} style={{ marginTop: 8 }}><b>{d.name}</b> <span className={`tag ${DP_TAG[d.status]}`}>{labels(lang).dropPoint[d.status]}</span><div className="meter"><i className={pct >= 90 ? "full" : ""} style={{ width: `${pct}%` }} /></div><span className="muted">{liters(Number(d.fill_liters))} {t("dari", "of")} {liters(Number(d.capacity_liters))}</span></div>;
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
