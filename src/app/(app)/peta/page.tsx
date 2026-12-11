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
  const { profile, user } = await requireProfile("/peta");
  const { t } = await getT();
  const kos = profile.kos_lat != null && profile.kos_lng != null ? { lat: profile.kos_lat, lng: profile.kos_lng } : null;
  return (
    <>
      <PageHead title={t("Peta drop point", "Drop point map")} sub={t("Drop point aktif diurutkan dari yang paling dekat.", "Active drop points, nearest first.")} />
      <MapClient userId={user.id} kos={kos} canSetor={profile.role !== "pengepul"} />
    </>
  );
}
