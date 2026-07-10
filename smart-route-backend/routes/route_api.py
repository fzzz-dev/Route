from flask import Blueprint, request, jsonify, session
from services.optimization_service import run_optimization
from utils.csv_loader import load_locations
from models.database import db, User, Route, DriverLocation
from flask_socketio import emit
from extensions import socketio
import json

route_bp = Blueprint("route_bp", __name__)

# Store active connections (vehicle_id -> sid)
active_drivers = {}

@route_bp.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "message": "SmartRoute AI backend running"})

@route_bp.route("/login", methods=["POST"])
def login():
    """Simple login endpoint"""
    data = request.get_json() or {}
    username = data.get('username')
    password = data.get('password')

    user = User.query.filter_by(username=username, password=password).first()
    if user:
        session['user_id'] = user.id
        session['role'] = user.role
        return jsonify({
            "status": "success",
            "user": {"id": user.id, "username": user.username, "role": user.role}
        })
    return jsonify({"status": "error", "message": "Invalid credentials"}), 401

@route_bp.route("/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"status": "success"})

@route_bp.route("/locations", methods=["GET"])
def get_locations():
    """Return all delivery locations from the CSV."""
    try:
        locations = load_locations()
        return jsonify({"status": "success", "locations": locations, "count": len(locations)})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@route_bp.route("/routes", methods=["GET"])
def get_routes():
    """Get all saved routes"""
    try:
        routes = Route.query.filter_by(is_active=True).all()
        routes_data = []
        for route in routes:
            routes_data.append({
                "id": route.id,
                "vehicle_id": route.vehicle_id,
                "route_data": json.loads(route.route_data),
                "summary_data": json.loads(route.summary_data),
                "created_at": route.created_at.isoformat()
            })
        return jsonify({"status": "success", "routes": routes_data})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@route_bp.route("/driver/route/<int:vehicle_id>", methods=["GET"])
def get_driver_route(vehicle_id):
    """Get route for a specific vehicle"""
    try:
        route = Route.query.filter_by(vehicle_id=vehicle_id, is_active=True).first()
        if not route:
            return jsonify({"status": "error", "message": "No route found for this vehicle"}), 404

        return jsonify({
            "status": "success",
            "route": json.loads(route.route_data),
            "summary": json.loads(route.summary_data)
        })
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@route_bp.route("/optimize", methods=["POST"])
def optimize():
    """
    Run VRP optimization.
    Body: { "vehicles": int }
    Returns: { "status": "success", "routes": [[[lat,lon],...], ...], "summary": [...] }
    """
    try:
        data = request.get_json(force=True) or {}
        num_vehicles = int(data.get("vehicles", 18))

        if num_vehicles < 1 or num_vehicles > 20:
            return jsonify({"status": "error", "message": "vehicles must be between 1 and 20"}), 400

        locations = load_locations()
        if len(locations) < 2:
            return jsonify({"status": "error", "message": "Need at least 2 locations"}), 400

        result = run_optimization(locations, num_vehicles)

        # Save routes to database
        for i, (route_coords, summary) in enumerate(zip(result["routes"], result["summary"])):
            vehicle_id = summary["vehicle"]
            # Deactivate old routes for this vehicle
            Route.query.filter_by(vehicle_id=vehicle_id, is_active=True).update({"is_active": False})

            # Save new route
            new_route = Route(
                vehicle_id=vehicle_id,
                route_data=json.dumps(route_coords),
                summary_data=json.dumps(summary)
            )
            db.session.add(new_route)

        db.session.commit()

        return jsonify(result)

    except ValueError as e:
        return jsonify({"status": "error", "message": f"Invalid input: {e}"}), 400
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@route_bp.route("/analytics", methods=["GET"])
def get_analytics():
    """Get analytics data"""
    try:
        routes = Route.query.filter_by(is_active=True).all()
        total_deliveries = sum(len(json.loads(r.summary_data)["waypoints"]) for r in routes)
        active_vehicles = len(routes)
        total_distance = sum(json.loads(r.summary_data)["distance_km"] for r in routes)
        avg_route_time = total_distance / 40 * 60  # Rough estimate: 40 km/h average speed

        return jsonify({
            "status": "success",
            "analytics": {
                "total_deliveries": total_deliveries,
                "active_vehicles": active_vehicles,
                "total_distance_km": round(total_distance, 2),
                "avg_route_time_min": round(avg_route_time, 1)
            }
        })
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@route_bp.route("/driver/locations", methods=["GET"])
def get_driver_locations():
    """Get latest driver locations"""
    try:
        locations = DriverLocation.get_latest_locations()
        return jsonify({"status": "success", "locations": locations})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

# SocketIO events
@socketio.on('connect')
def handle_connect():
    print('Client connected')

@socketio.on('disconnect')
def handle_disconnect():
    # Remove from active drivers
    for vehicle_id, sid in active_drivers.items():
        if sid == request.sid:
            del active_drivers[vehicle_id]
            break
    print('Client disconnected')

@socketio.on('driver_join')
def handle_driver_join(data):
    """Driver joins with vehicle ID"""
    vehicle_id = data.get('vehicle_id')
    if vehicle_id:
        active_drivers[vehicle_id] = request.sid
        print(f'Driver for vehicle {vehicle_id} joined')

@socketio.on('location_update')
def handle_location_update(data):
    """Receive location update from driver"""
    try:
        vehicle_id = data.get('vehicle_id')
        lat = data.get('lat')
        lon = data.get('lon')

        if vehicle_id and lat is not None and lon is not None:
            # Save to database
            location = DriverLocation(vehicle_id=vehicle_id, lat=lat, lon=lon)
            db.session.add(location)
            db.session.commit()

            # Broadcast to all admin clients
            emit('driver_location_update', {
                'vehicle_id': vehicle_id,
                'lat': lat,
                'lon': lon,
                'timestamp': location.timestamp.isoformat()
            }, broadcast=True, skip_sid=request.sid)

    except Exception as e:
        print(f'Error handling location update: {e}')
