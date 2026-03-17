import os
import csv

DATA_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "delivery_locations.csv")


def load_locations(path: str = DATA_PATH) -> list[dict]:
    """
    Load delivery locations from CSV.
    Expected columns: id, name, lat, lon  (case-insensitive).
    Returns list of dicts: [{id, name, lat, lon}, ...]
    Index 0 is always the depot.
    """
    locations = []
    abs_path = os.path.abspath(path)

    if not os.path.exists(abs_path):
        raise FileNotFoundError(f"CSV not found at {abs_path}")

    with open(abs_path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        # normalise header names to lowercase
        for row in reader:
            norm = {k.strip().lower(): v.strip() for k, v in row.items()}
            try:
                lat = float(norm.get("lat") or norm.get("latitude", ""))
                lon = float(norm.get("lon") or norm.get("longitude", ""))
            except ValueError:
                continue  # skip rows with bad coordinates

            locations.append({
                "id":   int(norm.get("id", len(locations))),
                "name": norm.get("name", f"Stop {len(locations)}"),
                "lat":  lat,
                "lon":  lon,
            })

    if not locations:
        raise ValueError("No valid locations found in CSV")

    return locations
