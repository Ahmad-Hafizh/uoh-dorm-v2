"use client";

import { useEffect, useRef } from "react";
import type L from "leaflet";
import { cn } from "@/lib/utils";

export type LatLng = { latitude: number; longitude: number };

// University of Hail default center when no point is set yet.
const DEFAULT_CENTER: [number, number] = [27.5236, 41.6966];
const BRAND_PRIMARY_HEX = "#2563EB";

function createPinIcon(leaflet: typeof L, interactive: boolean) {
  return leaflet.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:${BRAND_PRIMARY_HEX};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(37,99,235,0.45);${
      interactive ? "cursor:grab;" : ""
    }"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function roundCoord(n: number): number {
  return Number(n.toFixed(6));
}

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
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const lastCoordsRef = useRef<string | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let mounted = true;
    let map: L.Map | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const timers: number[] = [];

    const attachMarkerEvents = (marker: L.Marker) => {
      if (!interactive) return;
      marker.on("drag", () => {
        const ll = marker.getLatLng();
        circleRef.current?.setLatLng(ll);
      });
      marker.on("dragend", () => {
        const ll = marker.getLatLng();
        circleRef.current?.setLatLng(ll);
        const next = {
          latitude: roundCoord(ll.lat),
          longitude: roundCoord(ll.lng),
        };
        lastCoordsRef.current = `${next.latitude},${next.longitude}`;
        onChangeRef.current?.(next);
      });
    };

    import("leaflet").then((leaflet) => {
      if (!mounted || !containerRef.current || mapRef.current) return;
      const start: [number, number] = point ? [point.latitude, point.longitude] : DEFAULT_CENTER;
      map = leaflet.map(containerRef.current, {
        center: start,
        zoom: point ? 16 : 13,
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
            latitude: roundCoord(e.latlng.lat),
            longitude: roundCoord(e.latlng.lng),
          });
        });
      }

      mapRef.current = map;

      if (point) {
        lastCoordsRef.current = `${point.latitude},${point.longitude}`;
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
          .marker([point.latitude, point.longitude], {
            draggable: interactive,
            icon: createPinIcon(leaflet, interactive),
          })
          .addTo(map);
        attachMarkerEvents(markerRef.current);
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
      lastCoordsRef.current = null;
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
        lastCoordsRef.current = null;
        return;
      }

      const latlng: [number, number] = [point.latitude, point.longitude];
      const coordsKey = `${point.latitude},${point.longitude}`;
      const coordsChanged = lastCoordsRef.current !== coordsKey;
      lastCoordsRef.current = coordsKey;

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
        const marker = leaflet
          .marker(latlng, {
            draggable: interactive,
            icon: createPinIcon(leaflet, interactive),
          })
          .addTo(map);
        if (interactive) {
          marker.on("drag", () => {
            const ll = marker.getLatLng();
            circleRef.current?.setLatLng(ll);
          });
          marker.on("dragend", () => {
            const ll = marker.getLatLng();
            circleRef.current?.setLatLng(ll);
            const next = {
              latitude: roundCoord(ll.lat),
              longitude: roundCoord(ll.lng),
            };
            lastCoordsRef.current = `${next.latitude},${next.longitude}`;
            onChangeRef.current?.(next);
          });
        }
        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng(latlng);
      }

      if (coordsChanged) {
        map.setView(latlng, Math.max(map.getZoom(), 15), { animate: true });
      }
    });
  }, [point, radius, interactive]);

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

export default MapPicker;
