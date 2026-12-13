import type { Metadata } from "next";
import { getT } from "@/lib/i18n.server";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import PageHead from "@/components/app/PageHead";
import { requireProfile } from "@/lib/auth";
import { dateTime, labels, liters, num, STATUS_TAG } from "@/lib/format";
import type { Deposit, DropPoint } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Tiket setor", "Deposit ticket") };
}

export default async function TiketPage({ params }: PageProps<"/tiket/[code]">) {
  const { code } = await params;
  const { supabase } = await requireProfile(`/tiket/${code}`);
  const { lang, t } = await getT();
  const clean = code.toUpperCase();
  if (!/^TS-[0-9A-F]{6}$/.test(clean)) notFound();
  const { data } = await supabase.from("deposits").select("*, drop_points(name,address,hours,open_24h)").eq("code", clean).maybeSingle();
  if (!data) notFound();
  const d = data as Deposit & { drop_points: Pick<DropPoint, "name" | "address" | "hours" | "open_24h"> | null };
  // QR hanya berisi kode tiket; penjaga memindainya di halaman verifikasi.
  const svg = await QRCode.toString(d.code, { type: "svg", margin: 1, width: 220, color: { dark: "#141a3a", light: "#ffffff" } });
  const waiting = d.status === "menunggu";

  return (
    <>
      <PageHead title={t("Tiket setor", "Deposit ticket")} sub={waiting ? t("Tunjukkan kode ini ke penjaga drop point.", "Show this code to the drop point attendant.") : t("Tiket ini sudah selesai.", "This ticket is finished.")} />
      <section className="card" aria-labelledby="trace-title" style={{ marginBottom: 16 }}>
        <h2 id="trace-title" className="dsec">{t("Perjalanan setoran", "Deposit journey")}</h2>
        <ol className="trace-list">
          <li><b>{t("Tiket dibuat", "Ticket created")}</b><span>{dateTime(d.created_at, lang)}</span></li>
          <li><b>{t("Verifikasi mitra", "Partner verification")}</b><span>{d.status === "diterima" ? t("Diterima", "Accepted") : d.reject_reason ? t("Ditolak", "Rejected") : t("Lihat status tiket", "See ticket status")}{d.verified_at ? ` · ${dateTime(d.verified_at, lang)}` : ""}</span></li>
          <li><b>{t("Jemput dan rekonsiliasi", "Pickup and reconciliation")}</b><span>{d.points_state === "cair" ? t("Poin masuk dompet", "Points credited") : d.points_state === "hangus" ? t("Poin hangus", "Points forfeited") : d.points_state === "tertahan" ? t("Menunggu jemput", "Awaiting pickup") : t("Belum ada konfirmasi", "Not confirmed")}</span></li>
          <li><b>{t("Pengolah akhir", "Final processor")}</b><span>{t("Belum ada bukti serah terima pada tiket ini.", "No final handover evidence on this ticket.")}</span></li>
        </ol>
      </section>
      <div className="split">
        <div className="card ticket">
          <span className={`tag ${STATUS_TAG[d.status]}`}>{labels(lang).status[d.status]}</span>
          {waiting && <div className="qr" role="img" aria-label={t(`Kode QR untuk tiket ${d.code}`, `QR code for ticket ${d.code}`)} dangerouslySetInnerHTML={{ __html: svg }} />}
          <div className="code">{d.code}</div>
          <p className="muted">{waiting ? t(`Berlaku sampai ${dateTime(d.expires_at, lang)}`, `Valid until ${dateTime(d.expires_at, lang)}`) : d.verified_at ? t(`Diproses ${dateTime(d.verified_at, lang)}`, `Processed ${dateTime(d.verified_at, lang)}`) : ""}</p>
        </div>
        <div className="card">
          <dl className="kv">
            <dt>Drop point</dt><dd>{d.drop_points?.name ?? "-"}</dd>
            <dt>{t("Alamat", "Address")}</dt><dd>{d.drop_points?.address ?? "-"}</dd>
            <dt>{t("Jam buka", "Opening hours")}</dt><dd>{d.drop_points?.open_24h ? t("24 jam", "24 hours") : d.drop_points?.hours || "-"}</dd>
            <dt>{t("Perkiraan", "Estimate")}</dt><dd>{liters(Number(d.liters_claimed))}, {d.grade_claimed === "A" ? t("sudah disaring", "strained") : t("masih ada remah", "has crumbs")}</dd>
            {d.liters_verified != null && <><dt>{t("Hasil timbang", "Weighed")}</dt><dd>{liters(Number(d.liters_verified))}, {t("kelas", "grade")} {d.grade_verified}</dd></>}
            {d.points != null && <><dt>{t("Poin", "Points")}</dt><dd>+{num(d.points)}{d.points_state === "tertahan" ? t(" · menunggu jemput pengepul", " · waiting for the collector's pickup") : d.points_state === "hangus" ? t(" · hangus karena timbangan jemput tidak cocok", " · forfeited because the pickup weight didn't match") : d.points_state === "cair" ? t(" · sudah masuk dompet", " · in your wallet") : ""}</dd></>}
            {d.reject_reason && <><dt>{t("Alasan ditolak", "Reason rejected")}</dt><dd>{d.reject_reason}</dd></>}
            <dt>{t("Dibuat", "Created")}</dt><dd>{dateTime(d.created_at, lang)}</dd>
          </dl>
          <div className="row"><Link className="btn sec" href="/app">{t("Ke beranda", "Home")}</Link><Link className="btn sec" href="/setor">{t("Buat tiket lain", "New ticket")}</Link></div>
        </div>
      </div>
    </>
  );
}
