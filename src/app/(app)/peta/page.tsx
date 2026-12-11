import type { Metadata } from "next";
import { getT } from "@/lib/i18n.server";
import PageHead from "@/components/app/PageHead";
import MapClient from "./MapClient";
import { requireProfile } from "@/lib/auth";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Peta drop point", "Drop point map") };
}

export default async function PetaPage() {
  const { supabase, profile, user } = await requireProfile("/peta");
  // Drop point milik sendiri tampil di peta, tapi tidak bisa dipakai menyetor (database menolaknya).
  const { data: own } = await supabase.from("drop_points").select("id").eq("owner_id", user.id);
  const { t } = await getT();
  const kos = profile.kos_lat != null && profile.kos_lng != null ? { lat: profile.kos_lat, lng: profile.kos_lng } : null;
  return (
    <>
      <PageHead title={t("Peta drop point", "Drop point map")} sub={t("Drop point aktif diurutkan dari yang paling dekat.", "Active drop points, nearest first.")} />
      <MapClient userId={user.id} kos={kos} canSetor={profile.role !== "pengepul"} ownIds={(own ?? []).map((d) => d.id)} />
    </>
  );
}
