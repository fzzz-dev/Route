import { useEffect, useRef } from "react";
import L from "leaflet";
import io from "socket.io-client";

const COLORS = ["#00d4aa", "#0099ff", "#f5a623", "#ff4757", "#c471ed", "#12c2e9", "#f64f59"];

/**
 * Draw a polyline point-by-point for an animated reveal effect.
 */
function animatePolyline(coords, color, map, onDone) {
  if (!coords || coords.length < 2) { onDone && onDone(); return null; }
  const polyline = L.polyline([], { color, weight: 3, opacity: 0.9 }).addTo(map);
  let i = 0;
  const step = () => {
    if (i < coords.length) {
      polyline.addLatLng(coords[i]);
      i++;
      setTimeout(step, 30);
    } else {
      onDone && onDone();
    }
  };
  step();
  return polyline;
}

/**
 * Create a custom SVG circle icon for stop markers.
 */
function stopIcon(color, label) {
  return L.divIcon({
    className: "",
    html: `
      <div style="
        width:26px;height:26px;border-radius:50%;
        background:${color};border:2px solid rgba(255,255,255,0.8);
        display:flex;align-items:center;justify-content:center;
        font-size:10px;font-weight:700;color:#000;
        font-family:'DM Mono',monospace;
        box-shadow:0 2px 8px rgba(0,0,0,0.6);
      ">${label}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14],
  });
}

function depotIcon() {
  return L.divIcon({
    className: "",
    html: `
      <div style="
        width:34px;height:34px;border-radius:50%;
        background:#0a0c0f;border:3px solid #00d4aa;
        display:flex;align-items:center;justify-content:center;
        font-size:14px;color:#00d4aa;
        box-shadow:0 0 12px rgba(0,212,170,0.5);
      ">⬡</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -18],
  });
}

function driverIcon(vehicleId) {
  return L.divIcon({
    className: "",
    html: `
      <div style="
        width:32px;height:32px;border-radius:50%;
        background:#ff4757;border:3px solid white;
        display:flex;align-items:center;justify-content:center;
        font-size:10px;color:white;font-weight:700;
        box-shadow:0 0 12px rgba(255,71,87,0.5);
      ">V${vehicleId}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -20],
  });
}

export default function MapComponent({ result, showLiveTracking = false }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layersRef = useRef([]);
  const socketRef = useRef(null);
  const driverMarkersRef = useRef({});

  // Initialise map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    mapRef.current = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(mapRef.current);

    // Connect to socket for live tracking if enabled
    if (showLiveTracking) {
      socketRef.current = io("http://localhost:5000");

      socketRef.current.on('driver_location_update', (data) => {
        const { vehicle_id, lat, lon } = data;
        const map = mapRef.current;

        if (map && driverMarkersRef.current[vehicle_id]) {
          // Update existing marker
          driverMarkersRef.current[vehicle_id].setLatLng([lat, lon]);
        } else if (map) {
          // Create new marker
          const marker = L.marker([lat, lon], { icon: driverIcon(vehicle_id) })
            .bindPopup(`<b>Vehicle ${vehicle_id}</b><br/>Live location`)
            .addTo(map);
          driverMarkersRef.current[vehicle_id] = marker;
          layersRef.current.push(marker);
        }
      });
    }

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [showLiveTracking]);

  // Render routes whenever result changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !result?.routes?.length) return;

    // Clear previous layers
    layersRef.current.forEach((l) => map.removeLayer(l));
    layersRef.current = [];

    const allPoints = [];

    // Depot marker
    if (result.depot) {
      const marker = L.marker(result.depot, { icon: depotIcon() })
        .bindPopup(
          `<div style="min-width:140px">
            <b style="color:#00d4aa">${result.depot_name || "Depot"}</b><br/>
            <span style="color:#8a93a8;font-size:11px">Starting point</span>
          </div>`
        )
        .addTo(map);
      layersRef.current.push(marker);
      allPoints.push(result.depot);
    }

    // Routes — animate each one with a slight delay
    result.routes.forEach((route, vehicleIdx) => {
      const color = COLORS[vehicleIdx % COLORS.length];

      // Animate the polyline
      const delay = vehicleIdx * 400;
      setTimeout(() => {
        const poly = animatePolyline(route, color, map, null);
        if (poly) layersRef.current.push(poly);
      }, delay);

      // Stop markers (skip first index = depot start, skip last = depot return)
      const stops = route.slice(1, -1);
      stops.forEach((coord, stopIdx) => {
        allPoints.push(coord);
        const marker = L.marker(coord, { icon: stopIcon(color, stopIdx + 1) })
          .bindPopup(
            `<div style="min-width:160px">
              <b style="color:${color}">Vehicle ${vehicleIdx + 1}</b><br/>
              <span style="color:#8a93a8;font-size:11px">Stop #${stopIdx + 1}</span><br/>
              <span style="color:#4a5368;font-size:10px">${coord[0].toFixed(5)}, ${coord[1].toFixed(5)}</span>
            </div>`
          )
          .addTo(map);
        layersRef.current.push(marker);
      });
    });

    // Fit bounds to all points
    if (allPoints.length > 0) {
      map.fitBounds(L.latLngBounds(allPoints), { padding: [50, 50] });
    }

    // Add legend control
    const legend = L.control({ position: "bottomright" });
    legend.onAdd = () => {
      const div = L.DomUtil.create("div");
      div.style.cssText = `
        background:#111418;border:1px solid #1f2530;border-radius:10px;
        padding:12px 16px;font-family:'DM Mono',monospace;font-size:12px;
        color:#8a93a8;min-width:140px;
      `;
      div.innerHTML = `
        <div style="color:#e8ecf2;font-weight:600;margin-bottom:8px;font-family:'Syne',sans-serif;font-size:13px;">
          ▸ Legend
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
          <div style="width:14px;height:14px;border-radius:50%;background:#0a0c0f;border:2px solid #00d4aa;flex-shrink:0"></div>
          Depot
        </div>
        ${result.routes.map((_, i) => `
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
            <div style="width:20px;height:3px;background:${COLORS[i % COLORS.length]};border-radius:2px;flex-shrink:0"></div>
            Vehicle ${i + 1} · ${result.summary?.[i]?.stops ?? "?"} stops
          </div>
        `).join("")}
      `;
      return div;
    };
    legend.addTo(map);
    layersRef.current.push(legend);

  }, [result]);

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height: "100%" }}
    />
  );
}
