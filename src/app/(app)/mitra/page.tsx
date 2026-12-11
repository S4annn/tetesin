import type { Metadata } from "next";
import Link from "next/link";
import PageHead from "@/components/app/PageHead";
import VerifyPanel from "./VerifyPanel";
import { requireProfile } from "@/lib/auth";
import { dateTime, liters } from "@/lib/format";
import type { Deposit, DropPoint } from "@/lib/types";

export const metadata: Metadata = { title: "Verifikasi setoran" };

export default async function MitraPage({ searchParams }: PageProps<"/mitra">) {
  const sp = await searchParams;
  const kode = typeof sp.kode === "string" ? sp.kode : "";
  const { supabase, user } = await requireProfile("/mitra", ["mitra"]);
  const { data: dps } = await supabase.from("drop_points").select("*").eq("owner_id", user.id);
  const mine = (dps ?? []) as DropPoint[];
  const ids = mine.map((d) => d.id);
  const { data: pend, error } = ids.length
    ? await supabase.from("deposits").select("*").in("drop_point_id", ids).eq("status", "menunggu").gt("expires_at", new Date().toISOString()).order("created_at", { ascending: true }).limit(50)
    : { data: [] as Deposit[], error: null };
  const pending = (pend ?? []) as Deposit[];
  const name = new Map(mine.map((d) => [d.id, d.name]));

  return (
    <>
      <PageHead title="Verifikasi setoran" sub="Timbang minyaknya, pindai atau ketik kode tiket, lalu terima atau tolak." />
      {mine.length === 0 ? <div className="empty"><b>Belum punya drop point</b><Link href="/mitra/daftar">Daftarkan tempatmu</Link> dulu.</div> : (
        <div className="split">
          <VerifyPanel key={kode} initialCode={kode} />
          <div className="stack">
            <div className="card">
              <h2 style={{ fontSize: 22 }}>Tiket menunggu</h2>
              {error ? <div className="err" role="alert">Daftar tiket gagal dimuat.</div>
                : pending.length === 0 ? <div className="empty"><b>Tidak ada tiket menunggu</b>Tiket baru muncul di sini saat penyetor membuatnya.</div>
                : <div className="list">{pending.map((d) => (
                  <div className="it" key={d.id}>
                    <span className="av t">{d.grade_claimed}</span>
                    <div><b>{d.code}</b><br /><span className="muted">{liters(Number(d.liters_claimed))} · {name.get(d.drop_point_id)} · {dateTime(d.created_at)}</span></div>
                    <Link className="btn sec sm" href={`/mitra?kode=${d.code}`} scroll={false}>Pilih</Link>
                  </div>
                ))}</div>}
            </div>
            <div className="card">
              <h2 style={{ fontSize: 22 }}>Jerigen</h2>
              {mine.map((d) => {
                const pct = Math.min(100, (Number(d.fill_liters) / Number(d.capacity_liters)) * 100);
                return <div key={d.id} style={{ marginTop: 8 }}><b>{d.name}</b> <span className="muted">{d.status}</span><div className="meter"><i className={pct >= 90 ? "full" : ""} style={{ width: `${pct}%` }} /></div><span className="muted">{liters(Number(d.fill_liters))} dari {liters(Number(d.capacity_liters))}</span></div>;
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
