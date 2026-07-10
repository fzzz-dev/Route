from flask import Flask
from flask_cors import CORS
from extensions import socketio
from routes.route_api import route_bp
from models.database import db, init_db

app = Flask(__name__)

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///smartroute.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['SECRET_KEY'] = 'secret123'   # required for sessions

# ✅ FIX CORS properly
CORS(app, supports_credentials=True, origins=["http://localhost:3000"])

db.init_app(app)

socketio.init_app(app, cors_allowed_origins=["http://localhost:3000"])

app.register_blueprint(route_bp)

init_db(app)

if __name__ == "__main__":
    socketio.run(app, debug=True, port=5000)