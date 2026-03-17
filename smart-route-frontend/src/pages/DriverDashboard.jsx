import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getDriverRoute, checkHealth } from "../services/api.js";
import DriverMap from "../components/DriverMap.jsx";

export default function DriverDashboard({ user, onLogout }) {
  const navigate = useNavigate();
  const [route, setRoute] = useState(null);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Extract vehicle ID from username (driver1 -> 1)
  const vehicleId = parseInt(user.username.replace('driver', ''));

  useEffect(() => {
    loadRoute();
  }, [vehicleId]);

  const loadRoute = async () => {
    try {
      setLoading(true);
      const result = await getDriverRoute(vehicleId);
      if (result.status === "success") {
        setRoute(result.route);
        setSummary(result.summary);
      } else {
        setError(result.message || "Failed to load route");
      }
    } catch (err) {
      setError(err.message || "Failed to load route");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    onLogout();
    navigate("/");
  };

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <header style={{
        padding: "1rem 2rem",
        background: "#1a1a1a",
        color: "white",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        boxShadow: "0 2px 4px rgba(0,0,0,0.1)"
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "1.5rem", fontWeight: "bold" }}>
            Driver Dashboard
          </h1>
          <p style={{ margin: "0.25rem 0 0 0", opacity: 0.8 }}>
            Vehicle {vehicleId} • {user.username}
          </p>
        </div>
        <button
          onClick={handleLogout}
          style={{
            padding: "0.5rem 1rem",
            background: "#dc3545",
            color: "white",
            border: "none",
            borderRadius: "5px",
            cursor: "pointer",
            fontSize: "0.9rem"
          }}
        >
          Logout
        </button>
      </header>

      {/* Main Content */}
      <div style={{ flex: 1, display: "flex" }}>
        {/* Sidebar */}
        <aside style={{
          width: "300px",
          background: "#f8f9fa",
          padding: "1rem",
          borderRight: "1px solid #dee2e6",
          overflowY: "auto"
        }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "2rem" }}>
              Loading route...
            </div>
          ) : error ? (
            <div style={{
              color: "#dc3545",
              padding: "1rem",
              background: "#f8d7da",
              border: "1px solid #f5c6cb",
              borderRadius: "5px",
              marginBottom: "1rem"
            }}>
              {error}
            </div>
          ) : route && summary ? (
            <>
              <div style={{
                background: "#e9ecef",
                padding: "1rem",
                borderRadius: "5px",
                marginBottom: "1rem"
              }}>
                <h3 style={{ margin: "0 0 0.5rem 0", color: "#495057" }}>
                  Route Summary
                </h3>
                <div style={{ fontSize: "0.9rem" }}>
                  <p><strong>Vehicle:</strong> {summary.vehicle}</p>
                  <p><strong>Stops:</strong> {summary.stops}</p>
                  <p><strong>Distance:</strong> {summary.distance_km} km</p>
                  <p><strong>Estimated Time:</strong> ~{Math.round(summary.distance_km / 40 * 60)} min</p>
                </div>
              </div>

              <div style={{
                background: "white",
                padding: "1rem",
                borderRadius: "5px",
                border: "1px solid #dee2e6"
              }}>
                <h4 style={{ margin: "0 0 0.5rem 0", color: "#495057" }}>
                  Delivery Stops
                </h4>
                <div style={{ maxHeight: "400px", overflowY: "auto" }}>
                  {summary.waypoints.map((stop, index) => (
                    <div
                      key={index}
                      style={{
                        padding: "0.5rem",
                        marginBottom: "0.25rem",
                        background: index === 0 ? "#d4edda" : "#f8f9fa",
                        border: "1px solid #dee2e6",
                        borderRadius: "3px",
                        fontSize: "0.85rem"
                      }}
                    >
                      <strong>Stop {index + 1}:</strong> {stop}
                    </div>
                  ))}
                </div>
              </div>

              <div style={{
                marginTop: "1rem",
                padding: "1rem",
                background: "#d1ecf1",
                border: "1px solid #bee5eb",
                borderRadius: "5px",
                fontSize: "0.9rem"
              }}>
                <strong>Instructions:</strong><br/>
                • Follow the route on the map<br/>
                • Your location is being tracked<br/>
                • Complete deliveries in order<br/>
                • Report any issues to admin
              </div>
            </>
          ) : (
            <div style={{ textAlign: "center", padding: "2rem" }}>
              No route assigned yet. Please contact admin.
            </div>
          )}
        </aside>

        {/* Map */}
        <div style={{ flex: 1, position: "relative" }}>
          {route ? (
            <DriverMap route={route} vehicleId={vehicleId} />
          ) : (
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              height: "100%",
              background: "#f8f9fa",
              color: "#6c757d"
            }}>
              {loading ? "Loading map..." : "No route to display"}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}