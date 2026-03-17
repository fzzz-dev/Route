from ortools.constraint_solver import routing_enums_pb2, pywrapcp
from models.vrp_model import build_distance_matrix, haversine_km
from sklearn.cluster import KMeans
import numpy as np


def cluster_locations(locations: list[dict], num_vehicles: int) -> list[list[dict]]:
    """
    Cluster delivery locations using K-Means for initial vehicle assignment.
    Returns list of clusters, where each cluster is a list of location dicts.
    """
    if len(locations) <= num_vehicles:
        # If fewer locations than vehicles, assign one location per vehicle
        clusters = []
        for i in range(num_vehicles):
            if i < len(locations):
                clusters.append([locations[i]])
            else:
                clusters.append([])
        return clusters

    # Extract coordinates for clustering (skip depot at index 0)
    coords = np.array([[loc['lat'], loc['lon']] for loc in locations[1:]])

    # Perform K-Means clustering
    kmeans = KMeans(n_clusters=num_vehicles, random_state=42, n_init=10)
    labels = kmeans.fit_predict(coords)

    # Group locations by cluster
    clusters = [[] for _ in range(num_vehicles)]
    for i, label in enumerate(labels):
        clusters[label].append(locations[i + 1])  # +1 because we skipped depot

    return clusters


def optimize_cluster(cluster_locations: list[dict], depot: dict) -> dict:
    """
    Run VRP optimization on a single cluster of locations.
    Returns optimized route for this cluster.
    """
    if not cluster_locations:
        return {
            "route": [[depot["lat"], depot["lon"]]],
            "summary": {"vehicle": 0, "stops": 0, "distance_km": 0.0, "waypoints": []},
            "total_distance_km": 0.0
        }

    # Create location list with depot first
    all_locations = [depot] + cluster_locations
    n = len(all_locations)
    depot_idx = 0

    # Build distance matrix
    distance_matrix = build_distance_matrix(all_locations)

    # OR-Tools setup for single vehicle
    manager = pywrapcp.RoutingIndexManager(n, 1, depot_idx)
    routing = pywrapcp.RoutingModel(manager)

    def distance_callback(from_index, to_index):
        from_node = manager.IndexToNode(from_index)
        to_node   = manager.IndexToNode(to_index)
        return distance_matrix[from_node][to_node]

    transit_cb_idx = routing.RegisterTransitCallback(distance_callback)
    routing.SetArcCostEvaluatorOfAllVehicles(transit_cb_idx)

    # Add distance dimension
    routing.AddDimension(
        transit_cb_idx,
        0,           # no slack
        10_000_000,  # max distance per vehicle (10 000 km safety cap)
        True,
        "Distance",
    )
    distance_dimension = routing.GetDimensionOrDie("Distance")
    distance_dimension.SetGlobalSpanCostCoefficient(100)

    # Search parameters
    search_params = pywrapcp.DefaultRoutingSearchParameters()
    search_params.first_solution_strategy = (
        routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    )
    search_params.local_search_metaheuristic = (
        routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    )
    search_params.time_limit.seconds = 5  # Shorter time for clusters

    # Solve
    solution = routing.SolveWithParameters(search_params)

    if not solution:
        # Fallback: return locations in original order
        route_coords = [[depot["lat"], depot["lon"]]]
        waypoints = []
        total_distance_m = 0

        for loc in cluster_locations:
            route_coords.append([loc["lat"], loc["lon"]])
            waypoints.append(loc["name"])

        route_coords.append([depot["lat"], depot["lon"]])  # Return to depot

        return {
            "route": route_coords,
            "summary": {
                "vehicle": 0,
                "stops": len(cluster_locations),
                "distance_km": round(total_distance_m / 1000, 2),
                "waypoints": waypoints
            },
            "total_distance_km": round(total_distance_m / 1000, 2)
        }

    # Extract route
    index = routing.Start(0)
    route_coords = []
    waypoints = []
    vehicle_distance_m = 0

    while not routing.IsEnd(index):
        node = manager.IndexToNode(index)
        loc = all_locations[node]
        route_coords.append([loc["lat"], loc["lon"]])
        if node != depot_idx:  # Don't include depot in waypoints
            waypoints.append(loc["name"])

        next_index = solution.Value(routing.NextVar(index))
        vehicle_distance_m += routing.GetArcCostForVehicle(index, next_index, 0)
        index = next_index

    # Close loop back to depot
    end_loc = all_locations[manager.IndexToNode(index)]
    route_coords.append([end_loc["lat"], end_loc["lon"]])

    return {
        "route": route_coords,
        "summary": {
            "vehicle": 0,
            "stops": len(cluster_locations),
            "distance_km": round(vehicle_distance_m / 1000, 2),
            "waypoints": waypoints
        },
        "total_distance_km": round(vehicle_distance_m / 1000, 2)
    }


def run_optimization(locations: list[dict], num_vehicles: int) -> dict:
    """
    Run clustered VRP optimization.
    First clusters locations using K-Means, then optimizes each cluster.
    """
    if len(locations) < 2:
        raise ValueError("Need at least 2 locations (depot + 1 delivery)")

    depot = locations[0]
    delivery_locations = locations[1:]

    # Cluster delivery locations
    clusters = cluster_locations(locations, num_vehicles)

    # Optimize each cluster
    routes_coords = []
    summary = []
    total_distance_km = 0.0

    for vehicle_id, cluster in enumerate(clusters):
        if not cluster:
            # Empty cluster - vehicle not used
            continue

        cluster_result = optimize_cluster(cluster, depot)

        # Update vehicle ID in summary
        cluster_result["summary"]["vehicle"] = vehicle_id + 1

        routes_coords.append(cluster_result["route"])
        summary.append(cluster_result["summary"])
        total_distance_km += cluster_result["total_distance_km"]

    # Calculate naive baseline (all locations in order)
    naive_km = _naive_distance(locations)

    return {
        "status": "success",
        "routes": routes_coords,
        "summary": summary,
        "total_distance_km": round(total_distance_km, 2),
        "naive_distance_km": round(naive_km, 2),
        "depot": [depot["lat"], depot["lon"]],
        "depot_name": depot["name"],
        "clusters_info": [len(cluster) for cluster in clusters]
    }


def _naive_distance(locations: list[dict]) -> float:
    """Sum distances in original CSV order as an unoptimised baseline."""
    total = 0.0
    for i in range(len(locations) - 1):
        total += haversine_km(
            locations[i]["lat"],   locations[i]["lon"],
            locations[i+1]["lat"], locations[i+1]["lon"],
        )
    return total
