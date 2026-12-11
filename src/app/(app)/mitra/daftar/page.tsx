import type { Metadata } from "next";
import { getT } from "@/lib/i18n.server";
import PageHead from "@/components/app/PageHead";
import DropPointForm from "./DropPointForm";
import { requireProfile } from "@/lib/auth";
import { date, dateTime, DP_TAG, labels, liters } from "@/lib/format";
import type { DropPoint } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Daftarkan drop point", "Register a drop point") };
}

export default async function DaftarMitraPage() {
  const { supabase, user, profile } = await requireProfile("/mitra/daftar");
  const { lang, t } = await getT();
  const { data } = await supabase.from("drop_points").select("*").eq("owner_id", user.id).order("created_at", { ascending: false });
  const mine = (data ?? []) as DropPoint[];
  const kos = profile.kos_lat != null && profile.kos_lng != null ? { lat: profile.kos_lat, lng: profile.kos_lng } : null;
  return (
    <>
      <PageHead title={t("Daftarkan drop point", "Register a drop point")} sub={t("Warung, bank sampah, masjid, pos RT, atau laundry dengan sedikit tempat untuk jerigen.", "A shop, waste bank, mosque, neighbourhood post or laundry with a little room for a jerrycan.")} />
      {mine.length > 0 && (
        <div className="card" style={{ marginBottom: 18 }}>
          <h2 style={{ fontSize: 22 }}>{t("Pengajuanmu", "Your submissions")}</h2>
          <div className="list">{mine.map((d) => (
            <div className="it" key={d.id}>
              <span className="av">{d.status === "aktif" ? "✓" : d.status === "menunggu" ? "…" : "!"}</span>
              <div><b>{d.name}</b><br /><span className="muted">{d.address} · {t("kapasitas", "capacity")} {liters(Number(d.capacity_liters))} · {t("diajukan", "submitted")} {date(d.created_at, lang)}</span>
                {d.status === "menunggu" && <><br /><span className="muted">{t("Admin sedang meninjau. Statusnya berubah di sini setelah diputuskan.", "An admin is reviewing it. The status updates here once decided.")}</span></>}
                {d.review_note && d.status !== "menunggu" && <div className={`rnote ${d.status === "aktif" ? "ok" : "red"}`}><b>{t("Catatan admin", "Admin note")}{d.reviewed_at ? ` · ${dateTime(d.reviewed_at, lang)}` : ""}</b>{d.review_note}</div>}
              </div>
              <span className={`tag ${DP_TAG[d.status]}`}>{labels(lang).dropPoint[d.status]}</span>
            </div>
          ))}</div>
        </div>
      )}
      <DropPointForm start={kos} />
    </>
  );
}
