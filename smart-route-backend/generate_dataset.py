import csv
import random
import math

def generate_coimbatore_locations(num_locations=600):
    """
    Generate realistic delivery locations for Coimbatore city.
    Center: 11.0168, 76.9558 (depot)
    Generate points within ~15km radius for realistic city coverage.
    """
    depot_lat, depot_lon = 11.0168, 76.9558

    # Coimbatore area bounds (approximate)
    lat_min, lat_max = 10.90, 11.15
    lon_min, lon_max = 76.85, 77.10

    locations = []

    # Depot first
    locations.append({
        'id': 0,
        'name': 'Depot (Warehouse)',
        'lat': depot_lat,
        'lon': depot_lon
    })

    # Generate delivery locations
    for i in range(1, num_locations):
        # Generate random point within bounds
        lat = random.uniform(lat_min, lat_max)
        lon = random.uniform(lon_min, lon_max)

        # Calculate distance from depot
        distance = haversine_distance(depot_lat, depot_lon, lat, lon)

        # If too far (>20km), regenerate (keep it realistic)
        while distance > 20:
            lat = random.uniform(lat_min, lat_max)
            lon = random.uniform(lon_min, lon_max)
            distance = haversine_distance(depot_lat, depot_lon, lat, lon)

        locations.append({
            'id': i,
            'name': f'Delivery Stop {i}',
            'lat': round(lat, 6),
            'lon': round(lon, 6)
        })

    return locations

def haversine_distance(lat1, lon1, lat2, lon2):
    """Calculate distance between two points in km"""
    R = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlam = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlam / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))

if __name__ == "__main__":
    locations = generate_coimbatore_locations(601)  # 600 + depot

    # Write to CSV
    with open('c:\\Users\\ADMIN\\OneDrive\\Dokumen\\smart_route\\smart-route-backend\\data\\delivery_locations.csv', 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=['id', 'name', 'lat', 'lon'])
        writer.writeheader()
        writer.writerows(locations)

    print(f"Generated {len(locations)} locations for Coimbatore")