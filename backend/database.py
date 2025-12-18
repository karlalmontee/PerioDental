"""
MongoDB database connection and setup
"""
from pymongo import MongoClient
from pymongo.errors import ConnectionFailure
import logging

logger = logging.getLogger(__name__)

# Global variables for database connections
mongo_client = None
db = None
dentists_collection = None
patients_collection = None
findings_collection = None
patient_accounts_collection = None
patient_history_collection = None

def init_database(mongo_uri, db_name, timeout=5000):
    """
    Initialize MongoDB connection and collections
    
    Args:
        mongo_uri: MongoDB connection string
        db_name: Database name
        timeout: Connection timeout in milliseconds
    
    Returns:
        tuple: (mongo_client, db, dentists_collection, patients_collection, findings_collection, patient_accounts_collection, patient_history_collection)
    """
    global mongo_client, db, dentists_collection, patients_collection, findings_collection, patient_accounts_collection, patient_history_collection
    
    try:
        mongo_client = MongoClient(mongo_uri, serverSelectionTimeoutMS=timeout)
        mongo_client.admin.command('ping')
        logger.info("MongoDB connection successful")
        
        db = mongo_client[db_name]
        dentists_collection = db['dentist']
        patients_collection = db['patient']
        findings_collection = db['findings']
        patient_accounts_collection = db['patient_account']
        patient_history_collection = db['patient_history']
        
        # Create indexes
        dentists_collection.create_index('email', unique=True)
        patients_collection.create_index('dentist_name')
        findings_collection.create_index('patient_id')
        findings_collection.create_index('dentist_name')
        patient_accounts_collection.create_index('email', unique=True)
        patient_history_collection.create_index('patient_email')
        patient_history_collection.create_index('date')
        
        logger.info(f"Database '{db_name}' initialized with collections and indexes")
        
        return mongo_client, db, dentists_collection, patients_collection, findings_collection, patient_accounts_collection, patient_history_collection
        
    except ConnectionFailure as e:
        logger.error(f"MongoDB connection failed: {e}")
        logger.warning("Running without database - users will not persist")
        return None, None, None, None, None, None, None

def get_db():
    """
    Get database instance
    
    Returns:
        Database: MongoDB database instance
    """
    return db

def get_collections():
    """
    Get database collections
    
    Returns:
        tuple: (dentists_collection, patients_collection, findings_collection, patient_accounts_collection, patient_history_collection)
    """
    return dentists_collection, patients_collection, findings_collection, patient_accounts_collection, patient_history_collection
