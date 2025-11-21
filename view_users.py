"""
View all users in the dentist collection
Useful for checking what accounts exist in the database
"""

from pymongo import MongoClient
from pymongo.errors import ConnectionFailure

def view_all_users():
    try:
        client = MongoClient('mongodb://localhost:27017/', serverSelectionTimeoutMS=5000)
        client.admin.command('ping')
        
        db = client['PerioDental_db']
        dentists = db['dentist']
        
        users = list(dentists.find({}, {'password': 0}))  # Exclude password from display
        
        if not users:
            print("No users found in the database.")
        else:
            print(f"\n{'='*60}")
            print(f"Total Users: {len(users)}")
            print(f"{'='*60}\n")
            
            for i, user in enumerate(users, 1):
                print(f"{i}. Username: {user.get('username', 'N/A')}")
                print(f"   Email: {user.get('email', 'N/A')}")
                print(f"   ID: {user.get('_id', 'N/A')}")
                print()
        
        client.close()
        
    except ConnectionFailure:
        print("✗ Could not connect to MongoDB. Make sure it's running.")
    except Exception as e:
        print(f"✗ Error: {e}")

if __name__ == "__main__":
    view_all_users()
