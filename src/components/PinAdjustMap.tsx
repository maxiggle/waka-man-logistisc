"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { distanceBetween } from "geofire-common";
import { MAPBOX_TOKEN, MAPBOX_PICKER_STYLE } from "@/lib/mapbox";
import { MAX_GEOCODE_DISTANCE_FROM_AREA_KM, MAX_PIN_ADJUST_KM } from "@/lib/dispatchConfig";
import type { LatLng } from "@/lib/schemas";

mapboxgl.accessToken = MAPBOX_TOKEN;

export type PinKind = "pickup" | "dropoff";

/** One endpoint: where the chosen address resolved to, and where its pin is now. */
export type AdjustablePin = { origin: LatLng; position: LatLng };

const PIN_KINDS: PinKind[] = ["pickup", "dropoff"];
const PIN_LABEL: Record<PinKind, string> = { pickup: "Pickup", dropoff: "Drop-off" };
// Same colours the tracking map uses for the same two points.
const PIN_COLOR: Record<PinKind, string> = { pickup: "#f16834", dropoff: "#8a6fc4" };

/** Close enough to tell one gate or building from the next. */
const PIN_ZOOM = 16.5;

function kmBetween(a: LatLng, b: LatLng): number {
  return distanceBetween([a.lat, a.lng], [b.lat, b.lng]);
}

/** Why a pin can't be left at `to`, or null when it can. */
function rejectionFor(to: LatLng, origin: LatLng, serviceArea?: LatLng): string | null {
  if (kmBetween(origin, to) > MAX_PIN_ADJUST_KM) {
    return `Keep the pin within ${MAX_PIN_ADJUST_KM} km of the address, or search for a closer one.`;
  }
  if (serviceArea && kmBetween(serviceArea, to) > MAX_GEOCODE_DISTANCE_FROM_AREA_KM) {
    return "That spot is outside our service area.";
  }
  return null;
}

/**
 * Lets the customer drag the pickup and drop-off pins to the exact spot.
 * An optional refinement: booking works without touching it, so a browser
 * that can't draw the map gets a message rather than a broken form.
 */
export default function PinAdjustMap({
  pins,
  serviceArea,
  onMove,
  onReset,
}: {
  pins: Record<PinKind, AdjustablePin | null>;
  /** The same hard limit address search applies (WM-102), so a drag can't get around it. */
  serviceArea?: LatLng;
  onMove: (kind: PinKind, position: LatLng) => void;
  onReset: (kind: PinKind) => void;
}) {
  const [supported] = useState(() => mapboxgl.supported());
  const [active, setActive] = useState<PinKind>(pins.pickup ? "pickup" : "dropoff");
  const [message, setMessage] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<Partial<Record<PinKind, mapboxgl.Marker>>>({});

  // Marker listeners are attached once per marker but must see current props.
  const latestRef = useRef({ pins, serviceArea, onMove });
  useEffect(() => {
    latestRef.current = { pins, serviceArea, onMove };
  });

  useEffect(() => {
    if (!supported || !containerRef.current) return;
    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: MAPBOX_PICKER_STYLE,
      zoom: PIN_ZOOM,
      attributionControl: false,
      // The map sits inside a scrolling form: without this, a thumb scrolling
      // past it pans the map instead. Dragging a pin still takes one finger.
      cooperativeGestures: true,
    });
    map.addControl(new mapboxgl.AttributionControl({ compact: true }));
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = {};
    };
  }, [supported]);

  // Keep one marker per known endpoint, at its current position.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const kind of PIN_KINDS) {
      const pin = pins[kind];
      const existing = markersRef.current[kind];
      if (!pin) {
        existing?.remove();
        delete markersRef.current[kind];
        continue;
      }
      if (existing) {
        existing.setLngLat([pin.position.lng, pin.position.lat]);
        continue;
      }
      const marker = new mapboxgl.Marker({ color: PIN_COLOR[kind], draggable: true })
        .setLngLat([pin.position.lng, pin.position.lat])
        .addTo(map);
      // cooperativeGestures lets the page scroll from any touch on the map,
      // which would steal a vertical drag that starts on the pin.
      marker.getElement().style.touchAction = "none";
      marker.on("dragstart", () => {
        setActive(kind);
        setMessage("");
      });
      marker.on("dragend", () => {
        const { pins: current, serviceArea: area, onMove: move } = latestRef.current;
        const pinNow = current[kind];
        if (!pinNow) return;
        const { lat, lng } = marker.getLngLat();
        const rejection = rejectionFor({ lat, lng }, pinNow.origin, area);
        if (rejection) {
          marker.setLngLat([pinNow.position.lng, pinNow.position.lat]);
          setMessage(rejection);
          return;
        }
        move(kind, { lat, lng });
      });
      markersRef.current[kind] = marker;
    }
  }, [pins]);

  const focusPin = (kind: PinKind) => {
    const pin = latestRef.current.pins[kind];
    if (!pin) return;
    setActive(kind);
    setMessage("");
    mapRef.current?.jumpTo({ center: [pin.position.lng, pin.position.lat], zoom: PIN_ZOOM });
  };

  // Bring an endpoint into view when its address is chosen or changed. Keyed
  // on the origin, not the position, so finishing a drag never moves the map.
  const pickupOrigin = pins.pickup?.origin;
  const dropoffOrigin = pins.dropoff?.origin;
  // Pickup runs last so it wins when the map opens with both already chosen.
  useEffect(() => {
    focusPin(dropoffOrigin ? "dropoff" : "pickup");
  }, [dropoffOrigin]);
  useEffect(() => {
    focusPin(pickupOrigin ? "pickup" : "dropoff");
  }, [pickupOrigin]);

  if (!supported) {
    return (
      <p className="text-xs text-ink/45">
        Your browser can&apos;t show the map, so we&apos;ll use the addresses you picked.
      </p>
    );
  }

  const activePin = pins[active];
  const moved =
    !!activePin &&
    (activePin.position.lat !== activePin.origin.lat || activePin.position.lng !== activePin.origin.lng);

  return (
    <section aria-label="Adjust pins" className="rounded-xl border border-ink/15 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink/70">Drag the pin to the exact spot</p>
        <div className="flex shrink-0 gap-1.5">
          {PIN_KINDS.filter((kind) => pins[kind]).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={active === kind}
              onClick={() => focusPin(kind)}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                active === kind ? "border-ink/40 text-ink" : "border-ink/15 text-ink/50 hover:border-ink/30"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: PIN_COLOR[kind] }}
                aria-hidden="true"
              />
              {PIN_LABEL[kind]}
            </button>
          ))}
        </div>
      </div>

      <div className="relative isolate mt-3 h-64 overflow-hidden rounded-lg bg-surface-deep">
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      </div>

      <div className="mt-2 flex min-h-5 items-center justify-between gap-3 text-xs">
        <p role="status" className={message ? "text-red-700" : "text-ink/45"}>
          {message || (moved ? `${PIN_LABEL[active]} pin adjusted.` : "")}
        </p>
        {moved && (
          <button
            type="button"
            onClick={() => {
              onReset(active);
              setMessage("");
              mapRef.current?.jumpTo({ center: [activePin.origin.lng, activePin.origin.lat] });
            }}
            className="shrink-0 font-semibold text-primary hover:text-primary-soft cursor-pointer"
          >
            Reset pin
          </button>
        )}
      </div>
    </section>
  );
}
