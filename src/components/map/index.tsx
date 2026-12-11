"use client";
import dynamic from "next/dynamic";
import { useLang } from "@/components/prefs/LangProvider";

function Loading() {
  const { t } = useLang();
  return <div className="mapwrap" style={{ display: "grid", placeItems: "center" }}><p className="loading">{t("Memuat peta...", "Loading map...")}</p></div>;
}

// Leaflet butuh window, jadi hanya dimuat di browser.
export const Map = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <Loading />,
});
export type { Pin } from "./LeafletMap";
