"use client";
import dynamic from "next/dynamic";

// Leaflet butuh window, jadi hanya dimuat di browser.
export const Map = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="mapwrap" style={{ display: "grid", placeItems: "center" }}><p className="loading">Memuat peta...</p></div>,
});
export type { Pin } from "./LeafletMap";
