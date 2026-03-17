import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { checkHealth, fetchLocations, optimizeRoutes, saveResult, loadResult, clearResult, getAnalytics, getDriverLocations } from "../services/api.js";
import "./AdminDashboard.css";

const VEHICLE_COLORS = ["#00d4aa", "#0099ff", "#f5a623", "#ff4757", "#c471ed", "#12c2e9", "#f64f59"];

export default function AdminDashboard({ user, onLogout }) {
  const navigate = useNavigate();
  const [backendOk, setBackendOk] = useState(null);
  const [locations, setLocations] = useState([]);
  const [vehicles, setVehicles] = useState(18); // Default to 18 vehicles
  const [status, setStatus] = useState("idle"); // idle | loading | success | error
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [driverLocations, setDriverLocations] = useState([]);

  // Check backend health on mount
  useEffect(() => {
    checkHealth()
      .then(() => setBackendOk(true))
      .catch(() => setBackendOk(false));

    fetchLocations()
      .then((d) => setLocations(d.locations || []))
      .catch(() => {});

    // Load analytics
    getAnalytics()
      .then((d) => setAnalytics(d.analytics))
      .catch(() => {});

    // Load driver locations
    getDriverLocations()
      .then((d) => setDriverLocations(d.locations || []))
      .catch(() => {});

    // Restore previous result
    const saved = loadResult();
    if (saved) setResult(saved);
  }, []);

  async function handleOptimize() {
    setStatus("loading");
    setError("");
    try {
      const data = await optimizeRoutes(vehicles);
      saveResult(data);
      setResult(data);
      setStatus("success");
    } catch (e) {
      setError(e.message);
      setStatus("error");
    }
  }

  function handleClear() {
    clearResult();
    setResult(null);
    setStatus("idle");
    setError("");
  }

  const savings =
    result && result.naive_distance_km > 0
      ? Math.round(((result.naive_distance_km - result.total_distance_km) / result.naive_distance_km) * 100)
      : 0;

  return (
    <div className="dash">
      {/* ── Header ── */}
      <header className="dash-header">
        <div className="dash-logo">
          <span className="logo-mark">▸▸</span>
          <span className="logo-text">SmartRoute<span className="logo-ai">AI</span></span>
        </div>
        <div className="dash-user-info">
          <span>Welcome, {user.username}</span>
          <button onClick={onLogout} className="logout-btn">Logout</button>
        </div>
        <div className="dash-status-row">
          <span className={`status-dot ${backendOk === null ? "pending" : backendOk ? "ok" : "err"}`} />
          <span className="status-label">
            {backendOk === null ? "Connecting…" : backendOk ? "Backend online" : "Backend offline"}
          </span>
        </div>
      </header>

      <div className="dash-body">
        {/* ── Left panel ── */}
        <aside className="dash-panel">
          <section className="card">
            <h2 className="card-title">Dataset</h2>
            <div className="stat-row">
              <span className="stat-label">Locations loaded</span>
              <span className="stat-val">{locations.length}</span>
            </div>
            {locations.length > 0 && (
              <div className="location-list">
                {locations.slice(0, 8).map((loc, i) => (
                  <div key={loc.id} className={`loc-item ${i === 0 ? "depot" : ""}`}>
                    <span className="loc-icon">{i === 0 ? "⬡" : "◦"}</span>
                    <span className="loc-name">{loc.name}</span>
                    <span className="loc-coord">{loc.lat.toFixed(4)}, {loc.lon.toFixed(4)}</span>
                  </div>
                ))}
                {locations.length > 8 && (
                  <div className="loc-more">+{locations.length - 8} more stops</div>
                )}
              </div>
            )}
            <p className="card-hint">
              Edit <code>data/delivery_locations.csv</code> to change stops.
            </p>
          </section>

          <section className="card">
            <h2 className="card-title">Configuration</h2>
            <label className="field-label">Number of vehicles</label>
            <div className="vehicle-input-row">
              <button className="stepper" onClick={() => setVehicles(v => Math.max(1, v - 1))}>−</button>
              <span className="vehicle-count">{vehicles}</span>
              <button className="stepper" onClick={() => setVehicles(v => Math.min(10, v + 1))}>+</button>
            </div>
            <div className="vehicle-color-row">
              {Array.from({ length: vehicles }).map((_, i) => (
                <div key={i} className="v-chip" style={{ background: VEHICLE_COLORS[i % VEHICLE_COLORS.length] }}>
                  V{i + 1}
                </div>
              ))}
            </div>

            <button
              className={`btn-optimize ${status === "loading" ? "loading" : ""}`}
              onClick={handleOptimize}
              disabled={status === "loading" || !backendOk}
            >
              {status === "loading" ? (
                <><span className="spin">◌</span> Optimizing…</>
              ) : (
                "▶  Run Optimization"
              )}
            </button>

            {status === "error" && (
              <div className="alert-error">⚠ {error}</div>
            )}
          </section>
        </aside>

        {/* ── Main area ── */}
        <main className="dash-main">
          {result ? (
            <>
              {/* Summary cards */}
              <div className="metric-row">
                <div className="metric-card accent">
                  <div className="metric-val">{result.total_distance_km} km</div>
                  <div className="metric-label">Optimized distance</div>
                </div>
                <div className="metric-card">
                  <div className="metric-val">{result.naive_distance_km} km</div>
                  <div className="metric-label">Naive distance</div>
                </div>
                <div className="metric-card highlight">
                  <div className="metric-val">{savings}%</div>
                  <div className="metric-label">Distance saved</div>
                </div>
                <div className="metric-card">
                  <div className="metric-val">{result.routes.length}</div>
                  <div className="metric-label">Active vehicles</div>
                </div>
              </div>

              {/* Analytics cards */}
              {analytics && (
                <div className="metric-row">
                  <div className="metric-card info">
                    <div className="metric-val">{analytics.total_deliveries}</div>
                    <div className="metric-label">Total deliveries</div>
                  </div>
                  <div className="metric-card info">
                    <div className="metric-val">{analytics.active_vehicles}</div>
                    <div className="metric-label">Vehicles active</div>
                  </div>
                  <div className="metric-card info">
                    <div className="metric-val">{analytics.total_distance_km} km</div>
                    <div className="metric-label">Total distance</div>
                  </div>
                  <div className="metric-card info">
                    <div className="metric-val">{analytics.avg_route_time_min} min</div>
                    <div className="metric-label">Avg route time</div>
                  </div>
                </div>
              )}

              {/* Driver locations */}
              {driverLocations.length > 0 && (
                <div className="card driver-locations-card">
                  <h2 className="card-title">Live Driver Locations</h2>
                  <div className="driver-locations-grid">
                    {driverLocations.map((loc) => (
                      <div key={loc.vehicle_id} className="driver-location-item">
                        <div className="driver-vehicle">Vehicle {loc.vehicle_id}</div>
                        <div className="driver-coords">
                          {loc.lat.toFixed(4)}, {loc.lon.toFixed(4)}
                        </div>
                        <div className="driver-time">
                          {new Date(loc.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Route summary table */}
              <div className="card routes-card">
                <h2 className="card-title">Route Summary</h2>
                <div className="route-table">
                  <div className="route-table-head">
                    <span>Vehicle</span>
                    <span>Stops</span>
                    <span>Distance</span>
                    <span>Waypoints</span>
                  </div>
                  {result.summary.map((s, i) => (
                    <div key={i} className="route-table-row">
                      <span className="v-label" style={{ color: VEHICLE_COLORS[i % VEHICLE_COLORS.length] }}>
                        <span className="v-dot" style={{ background: VEHICLE_COLORS[i % VEHICLE_COLORS.length] }} />
                        V{s.vehicle}
                      </span>
                      <span>{s.stops}</span>
                      <span>{s.distance_km} km</span>
                      <span className="waypoints">{s.waypoints.join(" → ")}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* CTA */}
              <div className="cta-row">
                <button className="btn-map" onClick={() => navigate("/map")}>
                  View on Map  →
                </button>
                <button className="btn-clear" onClick={handleClear}>
                  Clear results
                </button>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">⬡</div>
              <div className="empty-title">No routes optimized yet</div>
              <div className="empty-sub">Configure vehicles and run optimization to get started.</div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
