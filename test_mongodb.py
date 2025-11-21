"""
Quick test script to verify MongoDB connection
Run this before starting the main application
"""

from pymongo import MongoClient
from pymongo.errors import ConnectionFailure

def test_mongodb_connection():
    try:
        print("Attempting to connect to MongoDB...")
        client = MongoClient('mongodb://localhost:27017/', serverSelectionTimeoutMS=5000)
        
        # Test connection
        client.admin.command('ping')
        print("✓ MongoDB connection successful!")
        
        # Check database
        db = client['PerioDental_db']
        print(f"✓ Database 'PerioDental_db' accessible")
        
        # Check collections
        collections = db.list_collection_names()
        print(f"✓ Collections found: {collections}")
        
        if 'dentist' in collections:
            print("✓ 'dentist' collection exists")
            count = db['dentist'].count_documents({})
            print(f"  - Current dentist accounts: {count}")
        else:
            print("⚠ 'dentist' collection not found (will be created automatically)")
        
        if 'patient' in collections:
            print("✓ 'patient' collection exists")
            count = db['patient'].count_documents({})
            print(f"  - Current patient records: {count}")
        else:
            print("⚠ 'patient' collection not found (will be created automatically)")
        
        print("\n✓ All checks passed! MongoDB is ready to use.")
        client.close()
        return True
        
    except ConnectionFailure as e:
        print(f"✗ MongoDB connection failed: {e}")
        print("\nTroubleshooting:")
        print("1. Make sure MongoDB is running")
        print("2. Check if MongoDB is accessible at localhost:27017")
        print("3. Verify MongoDB service is started in Windows Services")
        return False
    except Exception as e:
        print(f"✗ Unexpected error: {e}")
        return False

if __name__ == "__main__":
    test_mongodb_connection()
