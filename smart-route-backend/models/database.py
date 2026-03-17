from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
import json

db = SQLAlchemy()

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(50), unique=True, nullable=False)
    password = db.Column(db.String(100), nullable=False)  # In production, hash this!
    role = db.Column(db.String(20), nullable=False)  # 'admin' or 'driver'
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Route(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    vehicle_id = db.Column(db.Integer, nullable=False)
    route_data = db.Column(db.Text, nullable=False)  # JSON string of route coordinates
    summary_data = db.Column(db.Text, nullable=False)  # JSON string of summary
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    is_active = db.Column(db.Boolean, default=True)

class DriverLocation(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    vehicle_id = db.Column(db.Integer, nullable=False)
    lat = db.Column(db.Float, nullable=False)
    lon = db.Column(db.Float, nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)

    @classmethod
    def get_latest_locations(cls):
        """Get the latest location for each vehicle"""
        # This is a simplified version - in production you'd use window functions
        locations = {}
        all_locations = cls.query.order_by(cls.vehicle_id, cls.timestamp.desc()).all()

        for loc in all_locations:
            if loc.vehicle_id not in locations:
                locations[loc.vehicle_id] = {
                    'vehicle_id': loc.vehicle_id,
                    'lat': loc.lat,
                    'lon': loc.lon,
                    'timestamp': loc.timestamp.isoformat()
                }
        return list(locations.values())

def init_db(app):
    """Initialize database with app context"""
    with app.app_context():
        db.create_all()

        # Create default users if they don't exist
        if not User.query.filter_by(username='admin').first():
            admin = User(username='admin', password='admin123', role='admin')
            db.session.add(admin)

        # Create driver users for vehicles 1-18
        for i in range(1, 19):
            driver_username = f'driver{i}'
            if not User.query.filter_by(username=driver_username).first():
                driver = User(username=driver_username, password=f'driver{i}123', role='driver')
                db.session.add(driver)

        db.session.commit()