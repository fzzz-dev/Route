const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
  return data;
}

/** Ping the backend */
export async function checkHealth() {
  return request("/health");
}

/** Login */
export async function login(username, password) {
  return request("/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

/** Logout */
export async function logout() {
  return request("/logout", { method: "POST" });
}

/** Fetch all delivery locations */
export async function fetchLocations() {
  return request("/locations");
}

/** Get all routes */
export async function fetchRoutes() {
  return request("/routes");
}

/** Get route for specific vehicle */
export async function getDriverRoute(vehicleId) {
  return request(`/driver/route/${vehicleId}`);
}

/**
 * Run VRP optimization.
 * Validates that returned routes are arrays of [lat, lon] pairs.
 */
export async function optimizeRoutes(vehicles) {
  const data = await request("/optimize", {
    method: "POST",
    body: JSON.stringify({ vehicles }),
  });

  if (data.status !== "success") throw new Error(data.message || "Optimization failed");
  if (!Array.isArray(data.routes)) throw new Error("Invalid response: routes missing");

  // Validate each route is an array of valid [lat, lon] pairs
  const valid = data.routes.filter(
    (route) =>
      Array.isArray(route) &&
      route.length >= 2 &&
      route.every(
        (pt) =>
          Array.isArray(pt) &&
          pt.length === 2 &&
          typeof pt[0] === "number" &&
          typeof pt[1] === "number" &&
          !isNaN(pt[0]) &&
          !isNaN(pt[1])
      )
  );

  return { ...data, routes: valid };
}

/** Get analytics data */
export async function getAnalytics() {
  return request("/analytics");
}

/** Get latest driver locations */
export async function getDriverLocations() {
  return request("/driver/locations");
}

/** Persist optimization result to localStorage */
export function saveResult(result) {
  try {
    localStorage.setItem("smartroute_result", JSON.stringify(result));
  } catch {
    // quota exceeded — fail silently
  }
}

/** Load persisted result from localStorage */
export function loadResult() {
  try {
    const raw = localStorage.getItem("smartroute_result");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Clear persisted result */
export function clearResult() {
  localStorage.removeItem("smartroute_result");
}

  return { ...data, routes: valid };
}

/** Persist optimization result to localStorage */
export function saveResult(result) {
  try {
    localStorage.setItem("smartroute_result", JSON.stringify(result));
  } catch {
    // quota exceeded — fail silently
  }
}

/** Load persisted result from localStorage */
export function loadResult() {
  try {
    const raw = localStorage.getItem("smartroute_result");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Clear persisted result */
export function clearResult() {
  localStorage.removeItem("smartroute_result");
}
