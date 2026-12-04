"use client";

import { useEffect, useRef } from "react";
import type L from "leaflet";

export type LatLng = { latitude: number; longitude: number };

// University of Hail default center when no point is set yet.
const DEFAULT_CENTER: [number, number] = [27.5236, 41.6966];

export function MapPicker({
  point,
  radius,
  onChange,
  interactive = true,
  className = "h-56",
}: {
  point: LatLng | null;
  radius: number;
  onChange?: (next: LatLng) => void;
  interactive?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let mounted = true;
    let map: L.Map | null = null;

    import("leaflet").then((leaflet) => {
      if (!mounted || !containerRef.current || mapRef.current) return;
      const start: [number, number] = point ? [point.latitude, point.longitude] : DEFAULT_CENTER;
      map = leaflet.map(containerRef.current, {
        center: start,
        zoom: point ? 17 : 13,
        zoomControl: interactive,
        dragging: interactive,
        scrollWheelZoom: interactive,
        doubleClickZoom: interactive,
        touchZoom: interactive,
        attributionControl: interactive,
      });

      leaflet
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap",
          maxZoom: 19,
        })
        .addTo(map);

      if (interactive) {
        map.on("click", (e: L.LeafletMouseEvent) => {
          onChangeRef.current?.({
            latitude: Number(e.latlng.lat.toFixed(7)),
            longitude: Number(e.latlng.lng.toFixed(7)),
          });
        });
      }

      mapRef.current = map;

      if (point) {
        circleRef.current = leaflet
          .circle([point.latitude, point.longitude], {
            radius,
            color: "#0864fc",
            fillColor: "#0864fc",
            fillOpacity: 0.16,
            weight: 2,
          })
          .addTo(map);
        markerRef.current = leaflet
          .circleMarker([point.latitude, point.longitude], {
            radius: 7,
            color: "#ffffff",
            fillColor: "#0864fc",
            fillOpacity: 1,
            weight: 2.5,
          })
          .addTo(map);
      }
    });

    return () => {
      mounted = false;
      map?.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    import("leaflet").then((leaflet) => {
      if (!mapRef.current) return;
      if (!point) {
        markerRef.current?.remove();
        circleRef.current?.remove();
        markerRef.current = null;
        circleRef.current = null;
        return;
      }

      const latlng: [number, number] = [point.latitude, point.longitude];
      if (!circleRef.current) {
        circleRef.current = leaflet
          .circle(latlng, {
            radius,
            color: "#0864fc",
            fillColor: "#0864fc",
            fillOpacity: 0.16,
            weight: 2,
          })
          .addTo(map);
      } else {
        circleRef.current.setLatLng(latlng);
        circleRef.current.setRadius(radius);
      }

      if (!markerRef.current) {
        markerRef.current = leaflet
          .circleMarker(latlng, {
            radius: 7,
            color: "#ffffff",
            fillColor: "#0864fc",
            fillOpacity: 1,
            weight: 2.5,
          })
          .addTo(map);
      } else {
        markerRef.current.setLatLng(latlng);
      }

      map.setView(latlng, Math.max(map.getZoom(), 16), { animate: true });
    });
  }, [point, radius]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl overflow-hidden z-0 relative bg-[#eef1f6] ${className}`}
    />
  );
}
