import type { Metadata } from "next";
import PageHead from "@/components/app/PageHead";
import MapClient from "./MapClient";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Peta drop point" };

export default async function PetaPage() {
  const { profile } = await requireProfile("/peta");
  const kos = profile.kos_lat != null && profile.kos_lng != null ? { lat: profile.kos_lat, lng: profile.kos_lng } : null;
  return (
    <>
      <PageHead title="Peta drop point" sub="Drop point aktif diurutkan dari yang paling dekat." />
      <MapClient kos={kos} canSetor={profile.role !== "pengepul"} />
    </>
  );
}
