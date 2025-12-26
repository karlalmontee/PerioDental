# PerioDental Web Application - Complete Code Snippet

## Overview
**PerioDental** is a Flask-based dental diagnosis web application that uses YOLO machine learning models for dental X-ray analysis and Google Gemini AI for generating treatment recommendations.

---

## 1. Application Entry Point

### `run.py` - Main Entry Point
```python
"""
PerioDental Web Application
Main entry point
"""
import os
from app import app

if __name__ == '__main__':
    print("Starting PerioDental Web Application...")
    print(f"Debug Mode: {app.config.get('DEBUG', False)}")
    print(f"Access the application at: http://localhost:5000")
    
    app.run(
        debug=True,
        use_reloader=False,
        host='0.0.0.0',
        port=5000
    )
```

### `app.py` - Application Factory
```python
from backend import create_app

# Create the Flask application using the factory pattern
app = create_app()

# Health check endpoint
@app.route('/health')
def health_check():
    return {'status': 'healthy', 'message': 'PerioDental API is running'}
```

---

## 2. Backend Package Initialization

### `backend/__init__.py` - Flask App Factory
```python
from flask import Flask, send_from_directory
from flask_cors import CORS
import logging
import os

from .config import *
from .database import init_database
from .models import load_models, warmup_models

logger = logging.getLogger(__name__)

def create_app():
    """Application factory pattern - Creates and configures Flask application"""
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
    
    # Enable CORS with credentials
    CORS(app, supports_credentials=True, origins=CORS_ORIGINS, 
         allow_headers=['Content-Type', 'Authorization'],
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
    
    # Serve static files
    @app.route('/')
    def index():
        return app.send_static_file('index.html')
    
    @app.route('/<path:filename>')
    def serve_static(filename):
        # Serve from Global Style or BASE_DIR
        ...
    
    return app
```

---

## 3. Configuration

### `backend/config.py`
```python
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
```

---

## 4. Database Layer

### `backend/database.py`
```python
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
    """Initialize MongoDB connection and collections"""
    global mongo_client, db, dentists_collection, patients_collection, findings_collection, patient_accounts_collection, patient_history_collection
    
    try:
        mongo_client = MongoClient(mongo_uri, serverSelectionTimeoutMS=timeout)
        mongo_client.admin.command('ping')
        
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
        
        return mongo_client, db, dentists_collection, patients_collection, findings_collection, patient_accounts_collection, patient_history_collection
        
    except ConnectionFailure as e:
        logger.error(f"MongoDB connection failed: {e}")
        return None, None, None, None, None, None, None

def get_db():
    """Get database instance"""
    return db

def get_collections():
    """Get database collections"""
    return dentists_collection, patients_collection, findings_collection, patient_accounts_collection, patient_history_collection
```

---

## 5. YOLO Models

### `backend/models.py`
```python
from ultralytics import YOLO
import numpy as np
import os
import logging

logger = logging.getLogger(__name__)

# Global model variables
intraoral_model = None
periapical_model = None
classification_model = None

def load_models(intraoral_path, periapical_path, classification_path):
    """Load all YOLO models"""
    global intraoral_model, periapical_model, classification_model
    
    # Load intraoral model (required)
    intraoral_model = YOLO(intraoral_path)
    logger.info(f"Loaded intraoral YOLO model from: {intraoral_path}")
    
    # Load periapical model (optional)
    if os.path.exists(periapical_path):
        periapical_model = YOLO(periapical_path)
    
    # Load classification model (optional)
    if os.path.exists(classification_path):
        classification_model = YOLO(classification_path)
    
    return intraoral_model, periapical_model, classification_model

def warmup_models():
    """Warm up YOLO models with dummy predictions"""
    global intraoral_model, periapical_model
    
    try:
        _warmup_img = np.zeros((10, 10, 3), dtype=np.uint8)
        intraoral_model.predict(_warmup_img, conf=0.01, imgsz=32, verbose=False)
        if periapical_model:
            periapical_model.predict(_warmup_img, conf=0.01, imgsz=32, verbose=False)
    except Exception as e:
        logger.warning(f"YOLO warm-up failed: {e}")

def get_models():
    """Get loaded models"""
    return intraoral_model, periapical_model, classification_model
```

---

## 6. Authentication Decorators

### `backend/utils/decorators.py`
```python
from flask import session, jsonify
from functools import wraps

def login_required(f):
    """Decorator to require dentist authentication for routes"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Authentication required'}), 401
        return f(*args, **kwargs)
    return decorated_function

def patient_login_required(f):
    """Decorator to require patient authentication for routes"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'patient_email' not in session:
            return jsonify({'error': 'Patient authentication required'}), 401
        return f(*args, **kwargs)
    return decorated_function
```

---

## 7. Blueprints (API Routes)

### 7.1 Authentication Blueprint (`backend/blueprints/auth.py`)
```python
from flask import Blueprint, request, jsonify, session
from datetime import datetime
import bcrypt

from ..database import get_collections
from ..utils.decorators import login_required

bp = Blueprint('auth', __name__)

@bp.route('/login', methods=['POST'])
def login():
    """User login endpoint"""
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    
    dentists_collection, _, _, _, _ = get_collections()
    user = dentists_collection.find_one({'email': {'$regex': f'^{username}$', '$options': 'i'}})
    
    if user:
        stored_password = user.get('password', '')
        if stored_password.startswith('$2b$'):
            password_valid = bcrypt.checkpw(password.encode('utf-8'), stored_password.encode('utf-8'))
        else:
            password_valid = (stored_password == password)
        
        if password_valid:
            session.permanent = True
            session['user_id'] = user.get('email')
            session['user_email'] = user.get('email', '')
            session['user_role'] = 'dentist'
            return jsonify({'status': 'success', 'message': 'Login successful', ...})
    
    return jsonify({'error': 'Invalid username or password'}), 401

@bp.route('/signup', methods=['POST'])
def signup():
    """User registration endpoint"""
    data = request.get_json()
    # Validate and create new dentist account
    hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
    new_user = {
        'email': email,
        'password': hashed_password.decode('utf-8'),
        'firstname': firstname,
        'lastname': lastname,
        'clinic': clinic,
        'phone': phone,
        'created_at': datetime.now()
    }
    dentists_collection.insert_one(new_user)
    return jsonify({'status': 'success', 'message': 'Account created successfully'})

@bp.route('/logout', methods=['POST'])
def logout():
    """User logout endpoint"""
    session.clear()
    return jsonify({'status': 'success', 'message': 'Logged out successfully'})

@bp.route('/check-auth', methods=['GET'])
def check_auth():
    """Check if user is authenticated"""
    if 'user_id' in session:
        return jsonify({'authenticated': True, 'user': {...}})
    return jsonify({'authenticated': False})

@bp.route('/update-profile', methods=['PUT'])
@login_required
def update_profile():
    """Update user profile"""
    ...

@bp.route('/change-password', methods=['PUT'])
@login_required
def change_password():
    """Change user password"""
    ...

@bp.route('/delete-account', methods=['DELETE'])
@login_required
def delete_account():
    """Delete user account and all associated data"""
    ...
```

### 7.2 Patients Blueprint (`backend/blueprints/patients.py`)
```python
from flask import Blueprint, request, jsonify, session
from datetime import datetime
from bson import ObjectId

from ..database import get_collections
from ..utils.decorators import login_required

bp = Blueprint('patients', __name__)

@bp.route('/save-patient', methods=['POST'])
@login_required
def save_patient():
    """Save patient data to MongoDB"""
    data = request.get_json()
    
    dentists_collection, patients_collection, _, _, _ = get_collections()
    user_email = session.get('user_id')
    dentist = dentists_collection.find_one({'email': user_email})
    dentist_name = f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip()
    
    patient_data = {
        'dentist_name': dentist_name,
        'firstname': data.get('firstname'),
        'lastname': data.get('lastname'),
        'age': data.get('age'),
        'gender': data.get('gender'),
        'dob': data.get('dob'),
        'date_checkup': data.get('date_checkup'),
        'diagnosis': data.get('diagnosis'),
        'confidence': data.get('confidence'),
        'created_at': datetime.now(),
        'updated_at': datetime.now()
    }
    
    result = patients_collection.insert_one(patient_data)
    return jsonify({'status': 'success', 'patient_id': str(result.inserted_id)})

@bp.route('/get-patients', methods=['GET'])
@login_required
def get_patients():
    """Get all patients for the logged-in dentist"""
    ...

@bp.route('/update-patient', methods=['POST'])
@login_required
def update_patient():
    """Update patient information"""
    ...

@bp.route('/delete-patient/<patient_id>', methods=['DELETE'])
@login_required
def delete_patient(patient_id):
    """Delete a patient and all associated findings"""
    ...
```

### 7.3 Analysis Blueprint (`backend/blueprints/analysis.py`)
```python
from flask import Blueprint, request, jsonify
from werkzeug.utils import secure_filename
from datetime import datetime
import cv2
import numpy as np
import torch
import gc
import os

from ..models import get_models
from ..config import UPLOAD_FOLDER, ALLOWED_EXTENSIONS

bp = Blueprint('analysis', __name__)

@bp.route('/classify-image', methods=['POST'])
def classify_image():
    """Classify image as intraoral, periapical, or invalid"""
    file = request.files['image']
    _, _, classification_model = get_models()
    
    # Save temp file and run classification
    results = classification_model.predict(temp_path, verbose=False)
    probs = results[0].probs
    top_class_idx = int(probs.top1)
    confidence = float(probs.top1conf)
    class_name = classification_model.names[top_class_idx].lower()
    
    is_valid = 'invalid' not in class_name
    return jsonify({
        'status': 'success',
        'image_type': class_name,
        'confidence': confidence,
        'is_valid': is_valid
    })

@bp.route('/analyze', methods=['POST'])
def analyze_image():
    """Analyze dental X-ray image using YOLO models"""
    file = request.files['image']
    analysis_type = request.form.get('analysis_type', 'intraoral')
    
    intraoral_model, periapical_model, classification_model = get_models()
    
    # 1. Classify image first
    results = classification_model.predict(temp_path, verbose=True)
    detected_type = classification_model.names[int(probs.top1)].lower()
    
    # 2. Validate image type matches analysis type
    CLASSIFICATION_THRESHOLD = 0.60
    if classification_confidence < CLASSIFICATION_THRESHOLD or 'invalid' in detected_type:
        return jsonify({'status': 'error', 'message': 'Please upload an appropriate image'}), 400
    
    # 3. Select appropriate YOLO model
    if analysis_type == 'intraoral':
        yolo_model = intraoral_model
    elif analysis_type == 'periapical':
        yolo_model = periapical_model
    
    # 4. Run detection
    DETECTION_THRESHOLD = 0.40
    results = yolo_model.predict(filepath, conf=0.25, iou=0.45, imgsz=640)
    
    detections = []
    for r in results:
        for box in r.boxes:
            cls_id = int(box.cls.item())
            conf = float(box.conf.item())
            if conf >= DETECTION_THRESHOLD:
                detections.append({
                    "label": names[cls_id],
                    "confidence": round(conf, 3)
                })
    
    # 5. Generate annotated image with bounding boxes/masks
    annotated = original_img.copy()
    # Draw boxes/masks on image...
    cv2.imwrite(annotated_path, annotated)
    
    return jsonify({
        "status": "success",
        "diagnosis": top["label"],
        "confidence": top["confidence"],
        "detections": detections,
        "annotated_image_url": f"/uploads/{annotated_filename}",
        "original_image_url": f"/uploads/{unique_filename}",
        "analysis_type": analysis_type
    })

@bp.route('/save-image', methods=['POST'])
def save_image():
    """Save uploaded image to server"""
    ...
```

### 7.4 Findings Blueprint (`backend/blueprints/findings.py`)
```python
from flask import Blueprint, request, jsonify, session
from datetime import datetime
from bson import ObjectId

from ..database import get_collections
from ..utils.decorators import login_required

bp = Blueprint('findings', __name__)

@bp.route('/save-findings', methods=['POST'])
@login_required
def save_findings():
    """Save findings (compare page data) to MongoDB"""
    data = request.get_json()
    
    findings_data = {
        'dentist_name': dentist_name,
        'patient_id': data.get('patient_id'),
        'selected_image': {
            'image_url': data.get('selected_image', {}).get('image_url'),
            'patient_name': data.get('selected_image', {}).get('patient_name'),
            'date': ...,
            'age': data.get('selected_image', {}).get('age')
        },
        'labeled_image': {
            'image_url': data.get('labeled_image', {}).get('image_url'),
            'detected_conditions': data.get('labeled_image', {}).get('detected_conditions'),
            'num_detections': data.get('labeled_image', {}).get('num_detections'),
            'avg_confidence': data.get('labeled_image', {}).get('avg_confidence'),
            'detections': data.get('labeled_image', {}).get('detections', [])
        },
        'compare_images': data.get('compare_images', []),
        'periapical': data.get('periapical'),  # Optional periapical data
        'created_at': datetime.now()
    }
    
    result = findings_collection.insert_one(findings_data)
    return jsonify({'status': 'success', 'findings_id': str(result.inserted_id)})

@bp.route('/get-findings/<patient_id>', methods=['GET'])
@login_required
def get_findings(patient_id):
    """Get findings for a specific patient"""
    ...

@bp.route('/update-findings-comparisons', methods=['POST'])
@login_required
def update_findings_comparisons():
    """Update comparison images for existing findings"""
    ...

@bp.route('/update-periapical', methods=['POST'])
@login_required
def update_periapical():
    """Update periapical data for an existing patient's findings"""
    ...
```

### 7.5 Patient Auth Blueprint (`backend/blueprints/patient_auth.py`)
```python
from flask import Blueprint, request, jsonify, session
from datetime import datetime
import bcrypt

from ..database import get_collections
from ..utils.decorators import login_required, patient_login_required

bp = Blueprint('patient_auth', __name__, url_prefix='/patient')

@bp.route('/login', methods=['POST'])
def patient_login():
    """Patient login endpoint"""
    data = request.get_json()
    _, _, _, patient_accounts_collection, _ = get_collections()
    
    user = patient_accounts_collection.find_one({'email': {'$regex': f'^{username}$', '$options': 'i'}})
    
    if user and password_valid:
        session['user_id'] = user.get('email')
        session['patient_email'] = user.get('email', '')
        session['user_role'] = 'patient'
        return jsonify({'status': 'success', 'user': {...}})
    
    return jsonify({'error': 'Invalid email or password'}), 401

@bp.route('/signup', methods=['POST'])
def patient_signup():
    """Patient registration endpoint"""
    new_user = {
        'email': email,
        'password': hashed_password.decode('utf-8'),
        'firstname': firstname,
        'lastname': lastname,
        'address': address,
        'phone': phone,
        'age': age,
        'gender': gender,
        'created_at': datetime.now()
    }
    patient_accounts_collection.insert_one(new_user)
    ...

@bp.route('/update-profile', methods=['PUT'])
@login_required
def update_patient_profile():
    """Update patient profile"""
    ...

@bp.route('/change-password', methods=['PUT'])
@login_required
def change_patient_password():
    """Change patient password"""
    ...
```

### 7.6 Patient History Blueprint (`backend/blueprints/patient_history.py`)
```python
from flask import Blueprint, request, jsonify, session
from backend.database import get_db
from backend.utils.decorators import patient_login_required
from bson import ObjectId
from datetime import datetime

patient_history_bp = Blueprint('patient_history', __name__)

@patient_history_bp.route('/patient/history', methods=['GET'])
@patient_login_required
def get_patient_history():
    """Get all history records for the logged-in patient"""
    db = get_db()
    patient_email = session.get('patient_email')
    
    history_records = list(db.patient_history.find(
        {'patient_email': patient_email}
    ).sort('date', -1))
    
    return jsonify({'status': 'success', 'history': history_records})

@patient_history_bp.route('/patient/history', methods=['POST'])
@patient_login_required
def save_to_history():
    """Save a new analysis to patient history"""
    history_record = {
        'patient_email': patient_email,
        'date': data.get('date', datetime.utcnow().isoformat()),
        'diagnosis': data.get('diagnosis'),
        'confidence': data.get('confidence', 0),
        'analysisType': data.get('analysisType', 'intraoral'),
        'originalImageUrl': data.get('originalImageUrl', ''),
        'annotatedImageUrl': data.get('annotatedImageUrl', ''),
        'detections': data.get('detections', []),
        'compareImages': data.get('compareImages', []),
        'created_at': datetime.utcnow()
    }
    result = db.patient_history.insert_one(history_record)
    return jsonify({'status': 'success', 'history_id': str(result.inserted_id)})

@patient_history_bp.route('/patient/history/<history_id>', methods=['GET'])
@patient_login_required
def get_history_item(history_id):
    """Get a specific history record"""
    ...

@patient_history_bp.route('/patient/history/<history_id>', methods=['DELETE'])
@patient_login_required
def delete_history_item(history_id):
    """Delete a specific history record"""
    ...

@patient_history_bp.route('/patient/history/<history_id>/comparison', methods=['POST'])
@patient_login_required
def save_comparison_image(history_id):
    """Save a comparison image to patient history"""
    ...

@patient_history_bp.route('/patient/history/<history_id>/comparison/<comparison_id>', methods=['DELETE'])
@patient_login_required
def delete_comparison_image(history_id, comparison_id):
    """Delete a comparison image from patient history"""
    ...
```

### 7.7 AI Recommendation Blueprint (`backend/blueprints/ai_recommendation.py`)
```python
from flask import Blueprint, request, jsonify
from backend.services.gemini_service import GeminiService

bp = Blueprint('ai_recommendation', __name__)

GEMINI_API_KEY = "AIzaSyC3V6MBWzNfhH1t3oJVB2e46UdLHfAIO6w"
gemini_service = None

def get_gemini_service():
    """Lazy initialization of Gemini service"""
    global gemini_service
    gemini_service = GeminiService(GEMINI_API_KEY)
    return gemini_service

@bp.route('/api/test-models', methods=['GET'])
def test_available_models():
    """Test which Gemini models are available for the API key"""
    ...

@bp.route('/api/ai-recommendation', methods=['POST'])
def get_ai_recommendation():
    """
    Generate AI recommendation based on detected dental conditions
    
    Expected JSON payload:
    {
        "detections": [
            {"label": "gingivitis", "confidence": 0.95},
            {"label": "plaque", "confidence": 0.87}
        ],
        "analysis_type": "intraoral"
    }
    """
    data = request.get_json()
    detections = data.get('detections', [])
    analysis_type = data.get('analysis_type', 'intraoral')
    
    service = get_gemini_service()
    result = service.generate_recommendation(detections, analysis_type)
    
    return jsonify(result), 200 if result['status'] == 'success' else 500
```

---

## 8. Gemini AI Service

### `backend/services/gemini_service.py`
```python
import google.generativeai as genai
import logging
from typing import Dict, List

logger = logging.getLogger(__name__)

class GeminiService:
    """Service class for interacting with Google Gemini API"""
    
    def __init__(self, api_key: str):
        """Initialize Gemini service with API key"""
        self.api_key = api_key
        genai.configure(api_key=api_key)
        
        # Try multiple model names for compatibility
        model_names = [
            'gemini-1.5-flash',
            'gemini-1.5-pro',
            'gemini-pro',
        ]
        
        self.model = None
        for model_name in model_names:
            try:
                self.model = genai.GenerativeModel(model_name)
                test_response = self.model.generate_content("Hello")
                logger.info(f"Successfully initialized Gemini with model: {model_name}")
                break
            except Exception as e:
                continue
        
        if self.model is None:
            raise Exception("Failed to initialize any Gemini model")
    
    def generate_recommendation(self, detections: List[Dict], analysis_type: str = 'intraoral') -> Dict:
        """Generate AI recommendations based on detected dental conditions"""
        prompt = self._build_prompt(detections, analysis_type)
        response = self.model.generate_content(prompt)
        
        return {
            'status': 'success',
            'recommendation': response.text.strip(),
            'detections_count': len(detections),
            'analysis_type': analysis_type
        }
    
    def _build_prompt(self, detections: List[Dict], analysis_type: str) -> str:
        """Build a detailed prompt for Gemini based on detections"""
        conditions = {}
        for detection in detections:
            label = detection.get('label', 'Unknown')
            confidence = detection.get('confidence', 0)
            if label not in conditions or confidence > conditions[label]:
                conditions[label] = confidence
        
        conditions_text = "\n".join([
            f"- {label}: {conf*100:.1f}% confidence"
            for label, conf in conditions.items()
        ])
        
        prompt = f"""You are a professional dental AI assistant...
        
Detected Conditions:
{conditions_text}

Provide professional recommendations:
1. Condition Overview
2. Daily Care Recommendations
3. Treatment Recommendations
4. Preventive Measures
5. When to See a Dentist
"""
        return prompt
```

---

## 9. Database Schema

### MongoDB Collections

| Collection | Description | Key Fields |
|------------|-------------|------------|
| `dentist` | Dentist accounts | `email`, `password`, `firstname`, `lastname`, `clinic`, `phone` |
| `patient` | Patient records | `dentist_name`, `firstname`, `lastname`, `age`, `gender`, `dob`, `diagnosis`, `confidence` |
| `findings` | Analysis findings | `dentist_name`, `patient_id`, `selected_image`, `labeled_image`, `compare_images`, `periapical` |
| `patient_account` | Patient accounts | `email`, `password`, `firstname`, `lastname`, `address`, `phone`, `age`, `gender` |
| `patient_history` | Patient analysis history | `patient_email`, `date`, `diagnosis`, `confidence`, `analysisType`, `detections`, `compareImages` |

---

## 10. API Endpoints Summary

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/login` | Dentist login |
| POST | `/signup` | Dentist registration |
| POST | `/logout` | Logout |
| GET | `/check-auth` | Check authentication status |
| PUT | `/update-profile` | Update dentist profile |
| PUT | `/change-password` | Change password |
| DELETE | `/delete-account` | Delete account |

### Patient Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/patient/login` | Patient login |
| POST | `/patient/signup` | Patient registration |
| PUT | `/patient/update-profile` | Update patient profile |
| PUT | `/patient/change-password` | Change patient password |

### Patients
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/save-patient` | Save new patient |
| GET | `/get-patients` | Get all patients |
| POST | `/update-patient` | Update patient |
| DELETE | `/delete-patient/<id>` | Delete patient |

### Analysis
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/classify-image` | Classify image type |
| POST | `/analyze` | Analyze dental X-ray |
| POST | `/save-image` | Save uploaded image |

### Findings
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/save-findings` | Save analysis findings |
| GET | `/get-findings/<patient_id>` | Get patient findings |
| POST | `/update-findings-comparisons` | Update comparison images |
| POST | `/update-periapical` | Update periapical data |

### Patient History
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/patient/history` | Get patient history |
| POST | `/patient/history` | Save to history |
| GET | `/patient/history/<id>` | Get history item |
| DELETE | `/patient/history/<id>` | Delete history item |
| POST | `/patient/history/<id>/comparison` | Save comparison image |
| DELETE | `/patient/history/<id>/comparison/<cid>` | Delete comparison image |

### AI Recommendation
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/test-models` | Test available Gemini models |
| POST | `/api/ai-recommendation` | Generate AI recommendation |

---

## 11. Technology Stack

- **Backend**: Flask (Python)
- **Database**: MongoDB
- **ML Models**: YOLOv8 (Ultralytics)
- **AI Service**: Google Gemini API
- **Authentication**: bcrypt for password hashing, Flask sessions
- **Image Processing**: OpenCV, PIL
- **CORS**: Flask-CORS

---

## 12. Project Structure

```
PerioDental/
├── app.py                          # Application factory
├── run.py                          # Main entry point
├── backend/
│   ├── __init__.py                 # Flask app factory
│   ├── config.py                   # Configuration settings
│   ├── database.py                 # MongoDB connection
│   ├── models.py                   # YOLO model loading
│   ├── blueprints/
│   │   ├── __init__.py
│   │   ├── auth.py                 # Dentist authentication
│   │   ├── patient_auth.py         # Patient authentication
│   │   ├── patients.py             # Patient CRUD
│   │   ├── analysis.py             # Image analysis
│   │   ├── findings.py             # Findings management
│   │   ├── patient_history.py      # Patient history
│   │   └── ai_recommendation.py    # AI recommendations
│   ├── services/
│   │   └── gemini_service.py       # Gemini AI service
│   └── utils/
│       └── decorators.py           # Auth decorators
├── models/
│   ├── First_Training_YoloV8m_Intraoral.pt
│   ├── FineTune_MyPeriapical.pt
│   └── YoloV8n-cls_Classification.pt
├── Global Style/                   # Frontend static files
│   ├── index.html
│   ├── css/
│   └── js/
└── Image/
    └── captured image/             # Uploaded images
```
