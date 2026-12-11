import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import PageHead from "@/components/app/PageHead";
import { requireProfile } from "@/lib/auth";
import { dateTime, liters, num, STATUS_LABEL, STATUS_TAG } from "@/lib/format";
import type { Deposit, DropPoint } from "@/lib/types";

export const metadata: Metadata = { title: "Tiket setor" };

export default async function TiketPage({ params }: PageProps<"/tiket/[code]">) {
  const { code } = await params;
  const { supabase } = await requireProfile(`/tiket/${code}`);
  const clean = decodeURIComponent(code).toUpperCase();
  if (!/^TS-[0-9A-F]{6}$/.test(clean)) notFound();
  const { data } = await supabase.from("deposits").select("*, drop_points(name,address,hours,open_24h)").eq("code", clean).maybeSingle();
  if (!data) notFound();
  const d = data as Deposit & { drop_points: Pick<DropPoint, "name" | "address" | "hours" | "open_24h"> | null };
  // QR hanya berisi kode tiket; penjaga memindainya di halaman verifikasi.
  const svg = await QRCode.toString(d.code, { type: "svg", margin: 1, width: 220, color: { dark: "#141a3a", light: "#ffffff" } });
  const waiting = d.status === "menunggu";

  return (
    <>
      <PageHead title="Tiket setor" sub={waiting ? "Tunjukkan kode ini ke penjaga drop point." : "Tiket ini sudah selesai."} />
      <div className="split">
        <div className="card ticket">
          <span className={`tag ${STATUS_TAG[d.status]}`}>{STATUS_LABEL[d.status]}</span>
          {waiting && <div className="qr" role="img" aria-label={`Kode QR untuk tiket ${d.code}`} dangerouslySetInnerHTML={{ __html: svg }} />}
          <div className="code">{d.code}</div>
          <p className="muted">{waiting ? `Berlaku sampai ${dateTime(d.expires_at)}` : d.verified_at ? `Diproses ${dateTime(d.verified_at)}` : ""}</p>
        </div>
        <div className="card">
          <dl className="kv">
            <dt>Drop point</dt><dd>{d.drop_points?.name ?? "-"}</dd>
            <dt>Alamat</dt><dd>{d.drop_points?.address ?? "-"}</dd>
            <dt>Jam buka</dt><dd>{d.drop_points?.open_24h ? "24 jam" : d.drop_points?.hours || "-"}</dd>
            <dt>Perkiraan</dt><dd>{liters(Number(d.liters_claimed))}, {d.grade_claimed === "A" ? "sudah disaring" : "masih ada remah"}</dd>
            {d.liters_verified != null && <><dt>Hasil timbang</dt><dd>{liters(Number(d.liters_verified))}, kelas {d.grade_verified}</dd></>}
            {d.points != null && <><dt>Poin</dt><dd>+{num(d.points)}</dd></>}
            {d.reject_reason && <><dt>Alasan ditolak</dt><dd>{d.reject_reason}</dd></>}
            <dt>Dibuat</dt><dd>{dateTime(d.created_at)}</dd>
          </dl>
          <div className="row"><Link className="btn sec" href="/app">Ke beranda</Link><Link className="btn sec" href="/setor">Buat tiket lain</Link></div>
        </div>
      </div>
    </>
  );
}
