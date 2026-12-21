"use client";

import dynamic from "next/dynamic";

export interface MapMarker {
  id: string;
  title: string;
  priceLabel: string;
  lat: number;
  lng: number;
  subtitle?: string;
  active?: boolean;
}

export interface RouteLine {
  from: [number, number];
  to: [number, number];
  fromLabel: string;
  toLabel: string;
}

const LeafletMapInner = dynamic(() => import("./LeafletMapInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[300px] w-full items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F6F7F9] text-sm text-[#64748B]">
      Loading interactive map...
    </div>
  ),
});

export function LeafletMap({
  markers,
  route,
  center,
  zoom = 12,
  onSelectMarker,
  className = "h-[360px]",
}: {
  markers: MapMarker[];
  route?: RouteLine;
  center: [number, number];
  zoom?: number;
  onSelectMarker?: (id: string) => void;
  className?: string;
}) {
  return (
    <div className={`w-full overflow-hidden rounded-lg border border-[#E5E7EB] ${className}`}>
      <LeafletMapInner
        markers={markers}
        route={route}
        center={center}
        zoom={zoom}
        onSelectMarker={onSelectMarker}
      />
    </div>
  );
}
