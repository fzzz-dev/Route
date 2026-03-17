import { useNavigate } from "react-router-dom";
import { loadResult } from "../services/api.js";
import MapComponent from "../components/MapComponent.jsx";

export default function MapView() {
  const navigate = useNavigate();
  const result = loadResult();

  if (!result) {
    return (
      <div style={{
        display: "flex", height: "100vh", alignItems: "center",
        justifyContent: "center", flexDirection: "column", gap: 20
      }}>
        <div style={{ fontSize: 48, color: "var(--text3)" }}>⬡</div>
        <p style={{ color: "var(--text2)", fontFamily: "var(--font-head)", fontSize: 18, fontWeight: 700 }}>
          No optimization result found
        </p>
        <p style={{ color: "var(--text3)", fontSize: 13 }}>Run optimization from the dashboard first.</p>
        <button
          onClick={() => navigate("/")}
          style={{
            padding: "10px 24px", background: "var(--accent)", color: "#000",
            border: "none", borderRadius: 8, cursor: "pointer",
            fontFamily: "var(--font-mono)", fontSize: 13
          }}
        >
          ← Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <div style={{
        padding: "0 20px", height: 52,
        background: "var(--bg2)", borderBottom: "1px solid var(--border)",
        display: "flex", justifyContent: "space-between", alignItems: "center",
        flexShrink: 0
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <button
            onClick={() => navigate("/")}
            style={{
              background: "none", border: "1px solid var(--border2)",
              color: "var(--text2)", padding: "5px 14px", borderRadius: 6,
              cursor: "pointer", fontFamily: "var(--font-mono)", fontSize: 12
            }}
          >
            ← Dashboard
          </button>
          <span style={{ fontFamily: "var(--font-head)", fontWeight: 700, fontSize: 16, color: "var(--text)" }}>
            Route Map
          </span>
        </div>
        <div style={{ display: "flex", gap: 20, color: "var(--text2)", fontSize: 12 }}>
          <span>
            <span style={{ color: "var(--accent)" }}>{result.routes.length}</span> vehicles
          </span>
          <span>
            <span style={{ color: "var(--accent)" }}>{result.total_distance_km} km</span> optimized
          </span>
          <span style={{ color: "var(--text3)" }}>
            vs {result.naive_distance_km} km naive
          </span>
        </div>
      </div>

      {/* Map fills remaining height */}
      <div style={{ flex: 1, position: "relative" }}>
        <MapComponent result={result} showLiveTracking={true} />
      </div>
    </div>
  );
}
