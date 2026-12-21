"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import type { MapMarker, RouteLine } from "./LeafletMap";

function Recenter({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom, { animate: true });
  }, [center, zoom, map]);
  return null;
}

function makePriceIcon(label: string, active?: boolean) {
  return L.divIcon({
    className: "worthit-price-pin",
    html: `<div style="
      display:inline-flex;align-items:center;justify-content:center;
      padding:4px 8px;border-radius:999px;font-family:Inter,sans-serif;
      font-size:12px;font-weight:700;white-space:nowrap;
      font-variant-numeric:tabular-nums;
      background:${active ? "#14213D" : "#FFFFFF"};
      color:${active ? "#FFFFFF" : "#111827"};
      border:1.5px solid ${active ? "#2563EB" : "#CBD5E1"};
      box-shadow:0 4px 12px rgba(17,24,39,0.16);
    ">${label}</div>`,
    iconSize: [72, 28],
    iconAnchor: [36, 14],
  });
}

export default function LeafletMapInner({
  markers,
  route,
  center,
  zoom,
  onSelectMarker,
}: {
  markers: MapMarker[];
  route?: RouteLine;
  center: [number, number];
  zoom: number;
  onSelectMarker?: (id: string) => void;
}) {
  return (
    <MapContainer
      center={center}
      zoom={zoom}
      scrollWheelZoom={false}
      style={{ height: "100%", width: "100%" }}
    >
      <Recenter center={center} zoom={zoom} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {route && (
        <>
          <Polyline
            positions={[route.from, route.to]}
            pathOptions={{ color: "#2563EB", weight: 4, dashArray: "6 6", opacity: 0.9 }}
          />
          <Marker position={route.from} icon={makePriceIcon("Pickup", true)}>
            <Popup>{route.fromLabel}</Popup>
          </Marker>
          <Marker position={route.to} icon={makePriceIcon("Drop-off", false)}>
            <Popup>{route.toLabel}</Popup>
          </Marker>
        </>
      )}
      {markers.map((m) => (
        <Marker
          key={m.id}
          position={[m.lat, m.lng]}
          icon={makePriceIcon(m.priceLabel, m.active)}
          eventHandlers={{
            click: () => onSelectMarker?.(m.id),
          }}
        >
          <Popup>
            <div className="min-w-[140px]">
              <p className="text-sm font-semibold text-[#111827]">{m.title}</p>
              {m.subtitle && <p className="mt-0.5 text-xs text-[#64748B]">{m.subtitle}</p>}
              <p className="tabular-nums mt-1 text-sm font-bold text-[#2563EB]">{m.priceLabel}</p>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
