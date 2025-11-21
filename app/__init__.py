"""
PerioDental Web Application
Flask application factory
"""
from flask import Flask
from flask_cors import CORS
import logging
import os

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


def create_app(config_name='default'):
    """Application factory pattern"""
    import os
    base_dir = os.path.dirname(os.path.dirname(__file__))
    
    # Don't specify template/static folders since we're serving manually
    app = Flask(__name__)
    
    # Load configuration
    from app.config import config
    app.config.from_object(config[config_name])
    
    # Initialize CORS
    CORS(app, supports_credentials=True, 
         origins=['http://localhost:5000', 'http://127.0.0.1:5000'])
    
    # Initialize database
    from app.database import init_db
    init_db(app)
    
    # Initialize ML models
    from app.ml_models import init_models
    init_models(app)
    
    # Register blueprints FIRST
    from app.routes import auth, patients, analysis, main
    app.register_blueprint(main.bp)  # Register main FIRST for root route
    app.register_blueprint(auth.bp)
    app.register_blueprint(patients.bp)
    app.register_blueprint(analysis.bp)
    
    # Register error handlers LAST (so they don't override routes)
    from app.routes import errors
    errors.register_error_handlers(app)
    
    logger.info("PerioDental application initialized successfully")
    
    return app
