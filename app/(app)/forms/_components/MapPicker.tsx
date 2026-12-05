"use client";

import { useEffect, useRef } from "react";
import type L from "leaflet";
import { cn } from "@/lib/utils";

export type LatLng = { latitude: number; longitude: number };

// University of Hail default center when no point is set yet.
const DEFAULT_CENTER: [number, number] = [27.5236, 41.6966];
const BRAND_PRIMARY_HEX = "#2563EB";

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
    let resizeObserver: ResizeObserver | null = null;
    const timers: number[] = [];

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
            color: BRAND_PRIMARY_HEX,
            fillColor: BRAND_PRIMARY_HEX,
            fillOpacity: 0.16,
            weight: 2,
          })
          .addTo(map);
        markerRef.current = leaflet
          .circleMarker([point.latitude, point.longitude], {
            radius: 7,
            color: "#ffffff",
            fillColor: BRAND_PRIMARY_HEX,
            fillOpacity: 1,
            weight: 2.5,
          })
          .addTo(map);
      }

      // Ensure tiles and panes measure accurately when mounted inside Radix Dialog animations.
      const invalidate = () => {
        if (mounted && mapRef.current) {
          mapRef.current.invalidateSize({ animate: false });
        }
      };
      timers.push(window.setTimeout(invalidate, 80));
      timers.push(window.setTimeout(invalidate, 260));

      if (typeof ResizeObserver !== "undefined" && containerRef.current) {
        resizeObserver = new ResizeObserver(() => {
          invalidate();
        });
        resizeObserver.observe(containerRef.current);
      }
    });

    return () => {
      mounted = false;
      timers.forEach((id) => window.clearTimeout(id));
      resizeObserver?.disconnect();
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
            color: BRAND_PRIMARY_HEX,
            fillColor: BRAND_PRIMARY_HEX,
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
            fillColor: BRAND_PRIMARY_HEX,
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
      className={cn(
        "relative z-0 isolate w-full overflow-hidden rounded-xl bg-slate-100",
        className,
      )}
    />
  );
}
