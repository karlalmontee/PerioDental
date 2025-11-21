"""
Database initialization and connection management
"""
from pymongo import MongoClient
from pymongo.errors import ConnectionFailure
import logging

logger = logging.getLogger(__name__)

# Global database objects
mongo_client = None
db = None
dentists_collection = None
patients_collection = None
findings_collection = None


def init_db(app):
    """Initialize MongoDB connection"""
    global mongo_client, db, dentists_collection, patients_collection, findings_collection
    
    try:
        mongo_uri = app.config['MONGODB_URI']
        timeout = app.config['MONGODB_TIMEOUT']
        db_name = app.config['MONGODB_DB_NAME']
        
        mongo_client = MongoClient(mongo_uri, serverSelectionTimeoutMS=timeout)
        
        # Test connection
        mongo_client.admin.command('ping')
        logger.info("MongoDB connection successful")
        
        # Get database and collections
        db = mongo_client[db_name]
        dentists_collection = db['dentist']
        patients_collection = db['patient']
        findings_collection = db['findings']
        
        # Create indexes
        dentists_collection.create_index('email', unique=True)
        patients_collection.create_index('dentist_name')
        findings_collection.create_index('patient_id')
        findings_collection.create_index('dentist_name')
        
        logger.info(f"Database '{db_name}' initialized with indexes")
        
    except ConnectionFailure as e:
        logger.error(f"MongoDB connection failed: {e}")
        logger.warning("Running without database - data will not persist")
        mongo_client = None
        db = None
        dentists_collection = None
        patients_collection = None
        findings_collection = None


def get_db():
    """Get database instance"""
    return db


def get_collection(name):
    """Get a specific collection"""
    if db is None:
        return None
    return db[name]
