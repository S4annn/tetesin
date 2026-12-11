"use client";
import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { useEffect } from "react";

export type Pin = { id: string; lat: number; lng: number; label: string; kind: "dp" | "dp-full" | "me" | "pick" };

const STYLE: Record<Pin["kind"], { color: string; fillColor: string; radius: number }> = {
  dp: { color: "#141a3a", fillColor: "#ffa21f", radius: 10 },
  "dp-full": { color: "#141a3a", fillColor: "#cf3d28", radius: 10 },
  me: { color: "#fff", fillColor: "#0f8f8a", radius: 9 },
  pick: { color: "#fff", fillColor: "#141a3a", radius: 11 },
};

function Recenter({ lat, lng, zoom }: { lat: number; lng: number; zoom: number }) {
  const map = useMap();
  useEffect(() => { map.setView([lat, lng], Math.max(map.getZoom(), zoom)); }, [lat, lng, zoom, map]);
  return null;
}

function Picker({ onPick }: { onPick?: (lat: number, lng: number) => void }) {
  useMapEvents({ click(e) { onPick?.(e.latlng.lat, e.latlng.lng); } });
  return null;
}

// Peta OpenStreetMap. Titik digambar sebagai lingkaran (tanpa gambar ikon) supaya ringan dan jelas warnanya.
export default function LeafletMap({ center, zoom = 15, pins, onPick, onSelect, label }: {
  center: { lat: number; lng: number }; zoom?: number; pins: Pin[];
  onPick?: (lat: number, lng: number) => void; onSelect?: (id: string) => void; label: string;
}) {
  return (
    <div className="mapwrap" role="region" aria-label={label}>
      <MapContainer center={[center.lat, center.lng]} zoom={zoom} style={{ height: "100%", width: "100%" }} scrollWheelZoom={false}>
        <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
        <Recenter lat={center.lat} lng={center.lng} zoom={zoom} />
        <Picker onPick={onPick} />
        {pins.map((p) => (
          <CircleMarker key={p.id} center={[p.lat, p.lng]} pathOptions={{ ...STYLE[p.kind], weight: 3, fillOpacity: 1 }} radius={STYLE[p.kind].radius}
            eventHandlers={{ click: () => onSelect?.(p.id) }}>
            <Tooltip>{p.label}</Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
