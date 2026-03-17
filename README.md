# SmartRoute AI

AI-powered last-mile delivery route optimizer using VRP + Google OR-Tools.

## Quick Start

### 1. Backend
```bash
cd smart-route-backend
pip install -r requirements.txt
python app.py
# → running on http://localhost:5000
```

### 2. Frontend
```bash
cd smart-route-frontend
npm install
npm run dev
# → running on http://localhost:3000
```

### 3. Use
1. Open http://localhost:3000
2. Backend status shows green when connected
3. Set number of vehicles (1–10)
4. Click "Run Optimization"
5. View route summary on dashboard
6. Click "View on Map" for the interactive Leaflet map

## Project Structure
```
smart-route-backend/
  app.py                        Flask entry point
  routes/route_api.py           API endpoints
  services/optimization_service.py  OR-Tools VRP solver
  models/vrp_model.py           Distance matrix (Haversine)
  utils/csv_loader.py           CSV parser
  data/delivery_locations.csv   Sample stops (Coimbatore)

smart-route-frontend/
  src/pages/AdminDashboard.jsx  Control panel
  src/pages/MapView.jsx         Map page
  src/components/MapComponent.jsx  Leaflet map with animated routes
  src/services/api.js           Backend API calls + validation
```
