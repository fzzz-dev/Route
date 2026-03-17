# SmartRoute AI — Backend

## Setup
```bash
pip install -r requirements.txt
python app.py
```

Backend runs on http://localhost:5000

## Endpoints
- GET  /health      — ping
- GET  /locations   — all CSV locations
- POST /optimize    — run VRP  { "vehicles": 3 }

## CSV
Edit `data/delivery_locations.csv` to change delivery stops.
Columns: id, name, lat, lon   (index 0 = depot)
