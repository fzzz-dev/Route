const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

const defaultOptions = {
  headers: {
    "Content-Type": "application/json",
  },
  credentials: "include", // ✅ required for CORS + sessions
};

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...defaultOptions,
    ...options,
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || `HTTP ${res.status}`);
  }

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

/** Run optimization */
export async function optimizeRoutes(vehicles) {
  const data = await request("/optimize", {
    method: "POST",
    body: JSON.stringify({ vehicles }),
  });

  if (data.status !== "success") {
    throw new Error(data.message || "Optimization failed");
  }

  return data;
}

/** Analytics */
export async function getAnalytics() {
  return request("/analytics");
}

/** Driver locations */
export async function getDriverLocations() {
  return request("/driver/locations");
}

/** Save result locally */
export function saveResult(result) {
  try {
    localStorage.setItem("smartroute_result", JSON.stringify(result));
  } catch {}
}

/** Load saved result */
export function loadResult() {
  try {
    const raw = localStorage.getItem("smartroute_result");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Clear saved result */
export function clearResult() {
  localStorage.removeItem("smartroute_result");
}