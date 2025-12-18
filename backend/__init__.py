"""
Backend package initialization
"""
from flask import Flask, send_from_directory
from flask_cors import CORS
import logging
import os

from .config import *
from .database import init_database
from .models import load_models, warmup_models

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def create_app():
    """
    Application factory pattern
    Creates and configures the Flask application
    """
    app = Flask(__name__, 
                static_folder='../Global Style',
                static_url_path='')
    
    # Load configuration
    app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
    app.config['MAX_CONTENT_LENGTH'] = MAX_CONTENT_LENGTH
    app.config['SECRET_KEY'] = SECRET_KEY
    app.config['SESSION_COOKIE_SAMESITE'] = SESSION_COOKIE_SAMESITE
    app.config['SESSION_COOKIE_HTTPONLY'] = SESSION_COOKIE_HTTPONLY
    app.config['PERMANENT_SESSION_LIFETIME'] = PERMANENT_SESSION_LIFETIME
    app.config['SESSION_TYPE'] = 'filesystem'
    app.config['SESSION_COOKIE_SECURE'] = False  # Set to True in production with HTTPS
    
    # Enable CORS with credentials
    CORS(app, supports_credentials=True, origins=CORS_ORIGINS, 
         allow_headers=['Content-Type', 'Authorization'],
         expose_headers=['Content-Type'],
         methods=['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'])
    
    # Initialize database
    init_database(MONGO_URI, MONGO_DB_NAME, MONGO_TIMEOUT)
    
    # Load YOLO models
    load_models(INTRAORAL_MODEL_PATH, PERIAPICAL_MODEL_PATH, CLASSIFICATION_MODEL_PATH)
    warmup_models()
    
    # Register blueprints
    from .blueprints import auth, patients, analysis, findings, patient_auth, patient_history, ai_recommendation
    app.register_blueprint(auth.bp)
    app.register_blueprint(patients.bp)
    app.register_blueprint(analysis.bp)
    app.register_blueprint(findings.bp)
    app.register_blueprint(patient_auth.bp)
    app.register_blueprint(patient_history.patient_history_bp)
    app.register_blueprint(ai_recommendation.bp)
    
    # Serve static files (matches original app.py exactly)
    @app.route('/')
    def index():
        return app.send_static_file('index.html')
    
    # Catch-all route for static files
    # This handles: Logo/, Image/, css/, js/, etc.
    @app.route('/<path:filename>')
    def serve_static(filename):
        logger.info(f"Static file request: {filename}")
        
        # Try to serve from Global Style directory first (for css, js, etc.)
        global_style_path = os.path.join(BASE_DIR, 'Global Style', filename)
        logger.info(f"Checking Global Style path: {global_style_path}")
        if os.path.exists(global_style_path) and os.path.isfile(global_style_path):
            logger.info(f"Serving from Global Style: {filename}")
            return send_from_directory(os.path.join(BASE_DIR, 'Global Style'), filename)
        
        # Fall back to BASE_DIR for other files (like Logo/, Image/ folders)
        base_path = os.path.join(BASE_DIR, filename)
        logger.info(f"Checking BASE_DIR path: {base_path}")
        if os.path.exists(base_path) and os.path.isfile(base_path):
            logger.info(f"Serving from BASE_DIR: {filename}")
            # Split the path to get directory and filename for send_from_directory
            directory = os.path.dirname(filename)
            file_name = os.path.basename(filename)
            if directory:
                return send_from_directory(os.path.join(BASE_DIR, directory), file_name)
            else:
                return send_from_directory(BASE_DIR, file_name)
        
        logger.error(f"File not found: {filename}")
        return {'error': 'File not found'}, 404
    
    # Image folder route - handle spaces in filenames
    @app.route('/Image/<path:filename>')
    def serve_image(filename):
        logger.info(f"Image request: {filename}")
        image_dir = os.path.join(BASE_DIR, 'Image')
        logger.info(f"Serving from: {image_dir}")
        return send_from_directory(image_dir, filename)
    
    # Uploads route for analysis results
    @app.route('/uploads/<path:filename>')
    def serve_uploads(filename):
        return send_from_directory(UPLOAD_FOLDER, filename)
    
    # Test and debug routes
    @app.route('/test-db', methods=['GET'])
    def test_db():
        """Test MongoDB connection and collections"""
        try:
            from .database import get_collections
            dentists_collection, patients_collection, findings_collection, patient_accounts_collection, patient_history_collection = get_collections()
            
            if dentists_collection is None:
                return {'status': 'error', 'message': 'Database connection unavailable'}, 503
            
            # Try to count documents
            dentist_count = dentists_collection.count_documents({})
            patient_count = patients_collection.count_documents({})
            findings_count = findings_collection.count_documents({})
            patient_accounts_count = patient_accounts_collection.count_documents({}) if patient_accounts_collection else 0
            patient_history_count = patient_history_collection.count_documents({}) if patient_history_collection else 0
            
            return {
                'status': 'success',
                'message': 'MongoDB connection successful',
                'collections': {
                    'dentists': dentist_count,
                    'patients': patient_count,
                    'findings': findings_count,
                    'patient_accounts': patient_accounts_count,
                    'patient_history': patient_history_count
                }
            }
        except Exception as e:
            logger.error(f"Test DB error: {str(e)}")
            return {
                'status': 'error',
                'message': f'MongoDB test failed: {str(e)}'
            }, 500
    
    @app.route('/check-session', methods=['GET'])
    def check_session_route():
        """Check current session status"""
        from flask import session
        try:
            return {
                'status': 'success',
                'session_data': {
                    'user_id': session.get('user_id'),
                    'user_email': session.get('user_email'),
                    'has_session': 'user_id' in session
                }
            }
        except Exception as e:
            logger.error(f"Check session error: {str(e)}")
            return {
                'status': 'error',
                'message': str(e)
            }, 500
    
    @app.route('/test-session', methods=['GET'])
    def test_session():
        """Test endpoint to check session status"""
        from flask import session
        return {
            'session_active': 'user_id' in session,
            'user_id': session.get('user_id', 'Not logged in'),
            'session_keys': list(session.keys())
        }
    
    # 404 handler
    @app.errorhandler(404)
    def not_found(e):
        return {'error': 'Endpoint not found'}, 404
    
    logger.info("Flask application created successfully")
    
    return app
