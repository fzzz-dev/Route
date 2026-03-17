from flask import Flask
from flask_cors import CORS
from flask_socketio import SocketIO
from routes.route_api import route_bp
from models.database import db, init_db

app = Flask(__name__)
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///smartroute.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

CORS(app)
db.init_app(app)
socketio = SocketIO(app, cors_allowed_origins="*")

app.register_blueprint(route_bp)

# Initialize database
init_db(app)

if __name__ == "__main__":
    socketio.run(app, debug=True, port=5000)
