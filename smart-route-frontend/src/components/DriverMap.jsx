import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import io from "socket.io-client";

const COLORS = ["#00d4aa", "#0099ff", "#f5a623", "#ff4757", "#c471ed", "#12c2e9", "#f64f59"];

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

function driverIcon() {
  return L.divIcon({
    className: "",
    html: `
      <div style="
        width:30px;height:30px;border-radius:50%;
        background:#ff4757;border:3px solid white;
        display:flex;align-items:center;justify-content:center;
        font-size:12px;color:white;font-weight:700;
        box-shadow:0 0 12px rgba(255,71,87,0.5);
      ">🚚</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -18],
  });
}

export default function DriverMap({ route, vehicleId }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const socketRef = useRef(null);
  const driverMarkerRef = useRef(null);
  const watchIdRef = useRef(null);
  const [currentPosition, setCurrentPosition] = useState(null);

  // Initialize map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    mapRef.current = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(mapRef.current);

    return () => {
      if (watchIdRef.current) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Render route when it changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !route) return;

    // Clear previous layers
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker || layer instanceof L.Polyline) {
        map.removeLayer(layer);
      }
    });

    const color = COLORS[(vehicleId - 1) % COLORS.length];

    // Add route polyline
    L.polyline(route, { color, weight: 4, opacity: 0.8 }).addTo(map);

    // Add depot marker
    L.marker(route[0], { icon: depotIcon() })
      .bindPopup(`<b>Depot</b><br/>Starting point`)
      .addTo(map);

    // Add stop markers (skip first and last which are depot)
    const stops = route.slice(1, -1);
    stops.forEach((coord, index) => {
      L.marker(coord, { icon: stopIcon(color, index + 1) })
        .bindPopup(`<b>Stop ${index + 1}</b><br/>${coord[0].toFixed(5)}, ${coord[1].toFixed(5)}`)
        .addTo(map);
    });

    // Fit bounds
    if (route.length > 0) {
      map.fitBounds(route, { padding: [20, 20] });
    }
  }, [route, vehicleId]);

  // Initialize location tracking and socket connection
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Connect to socket
    socketRef.current = io("http://localhost:5000");

    socketRef.current.on('connect', () => {
      console.log('Connected to server');
      socketRef.current.emit('driver_join', { vehicle_id: vehicleId });
    });

    // Start location tracking
    if (navigator.geolocation) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setCurrentPosition([latitude, longitude]);

          // Update driver marker
          if (driverMarkerRef.current) {
            driverMarkerRef.current.setLatLng([latitude, longitude]);
          } else {
            driverMarkerRef.current = L.marker([latitude, longitude], { icon: driverIcon() })
              .bindPopup(`<b>Your Location</b><br/>Vehicle ${vehicleId}`)
              .addTo(map);
          }

          // Send location to server
          if (socketRef.current) {
            socketRef.current.emit('location_update', {
              vehicle_id: vehicleId,
              lat: latitude,
              lon: longitude
            });
          }
        },
        (error) => {
          console.error('Geolocation error:', error);
        },
        {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 0
        }
      );
    } else {
      console.error('Geolocation not supported');
    }

    return () => {
      if (watchIdRef.current) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      if (driverMarkerRef.current) {
        map.removeLayer(driverMarkerRef.current);
        driverMarkerRef.current = null;
      }
    };
  }, [vehicleId]);

  return (
    <div
      ref={containerRef}
      style={{ width: "100%", height: "100%" }}
    />
  );
}