import os

# Base directory
BASE_DIR = os.path.dirname(os.path.dirname(__file__))

# Upload settings
UPLOAD_FOLDER = os.path.join(BASE_DIR, 'Image', 'captured image')
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'bmp'}
MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16MB

# Flask settings
SECRET_KEY = 'your-secret-key-change-this-in-production'
SESSION_COOKIE_SAMESITE = 'Lax'
SESSION_COOKIE_HTTPONLY = True
PERMANENT_SESSION_LIFETIME = 86400  # 24 hours

# CORS settings
CORS_ORIGINS = ['http://localhost:5000', 'http://127.0.0.1:5000']

# MongoDB settings
MONGO_URI = 'mongodb://localhost:27017/'
MONGO_DB_NAME = 'PerioDental_db'
MONGO_TIMEOUT = 5000

# Model paths
INTRAORAL_MODEL_PATH = os.path.join(BASE_DIR, "models", "First_Training_YoloV8m_Intraoral.pt")
PERIAPICAL_MODEL_PATH = os.path.join(BASE_DIR, "models", "FineTune_MyPeriapical.pt")
CLASSIFICATION_MODEL_PATH = os.path.join(BASE_DIR, "models", "YoloV8n-cls_Classification.pt")

# Ensure upload folder exists
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
