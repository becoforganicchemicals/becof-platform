import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, CircleMarker } from "leaflet";

export type MapPin = { id: string; lat: number; lng: number; title: string; subtitle?: string };

const KENYA_CENTRE: [number, number] = [0.2, 37.9];

// OpenStreetMap through Leaflet. Leaflet needs a browser, so it is loaded
// only after the page is on screen (the page is also pre-rendered on the
// server, where this renders just the empty frame).
const LocatorMap = ({ pins, focusId, onSelect }: { pins: MapPin[]; focusId?: string | null; onSelect?: (id: string) => void }) => {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const markers = useRef(new Map<string, CircleMarker>());
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const L = (await import("leaflet")).default;
        await import("leaflet/dist/leaflet.css");
        if (cancelled || !box.current || map.current) return;
        map.current = L.map(box.current, { scrollWheelZoom: false }).setView(KENYA_CENTRE, 6);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 18,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(map.current);
        setReady(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      markers.current.clear();
    };
  }, []);

  // Draw the pins whenever the list changes.
  useEffect(() => {
    if (!ready || !map.current) return;
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !map.current) return;
      markers.current.forEach((m) => m.remove());
      markers.current.clear();
      const primary = `hsl(${getComputedStyle(document.documentElement).getPropertyValue("--primary").trim()})`;
      for (const p of pins) {
        const marker = L.circleMarker([p.lat, p.lng], { radius: 9, color: "#fff", weight: 2, fillColor: primary, fillOpacity: 1 })
          .addTo(map.current);
        const popup = document.createElement("div");
        const strong = document.createElement("strong");
        strong.textContent = p.title; // text, never HTML: names come from partner profiles
        popup.appendChild(strong);
        if (p.subtitle) {
          popup.appendChild(document.createElement("br"));
          popup.appendChild(document.createTextNode(p.subtitle));
        }
        marker.bindPopup(popup);
        marker.on("click", () => onSelect?.(p.id));
        markers.current.set(p.id, marker);
      }
      if (pins.length === 1) map.current.setView([pins[0].lat, pins[0].lng], 12);
      else if (pins.length > 1) map.current.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng] as [number, number])), { padding: [32, 32], maxZoom: 12 });
      else map.current.setView(KENYA_CENTRE, 6);
    })();
    return () => { cancelled = true; };
  }, [ready, pins, onSelect]);

  // Show the chosen distributor.
  useEffect(() => {
    if (!ready || !focusId || !map.current) return;
    const marker = markers.current.get(focusId);
    if (marker) {
      map.current.setView(marker.getLatLng(), Math.max(map.current.getZoom(), 12));
      marker.openPopup();
    }
  }, [ready, focusId]);

  return (
    <div className="relative h-full min-h-[22rem] rounded-2xl border border-border overflow-hidden bg-muted">
      <div ref={box} className="absolute inset-0" role="region" aria-label="Map of Becof distributors" />
      {failed && (
        <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted-foreground">
          The map could not load. The list shows every distributor.
        </p>
      )}
    </div>
  );
};

export default LocatorMap;
