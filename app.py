from flask import Flask, request, jsonify, send_from_directory, session
from flask_cors import CORS
import os
from werkzeug.utils import secure_filename
import logging
from ultralytics import YOLO
import cv2
import numpy as np
from pymongo import MongoClient
from pymongo.errors import ConnectionFailure, DuplicateKeyError
from datetime import datetime
import bcrypt
import torch
import gc

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app, supports_credentials=True, origins=['http://localhost:5000', 'http://127.0.0.1:5000'])

BASE_DIR = os.path.dirname(__file__)

# This block of code is for loading YOLO models (intraoral, periapical, classification) and warming them up
intraoral_model_path = os.path.join(BASE_DIR, "models", "intraoral.pt")
intraoral_model = YOLO(intraoral_model_path)
logger.info(f"Loaded intraoral YOLO model from: {intraoral_model_path}")
logger.info(f"Intraoral model classes: {intraoral_model.names}")

periapical_model_path = os.path.join(BASE_DIR, "models", "seg-large3.pt")
periapical_model = None
if os.path.exists(periapical_model_path):
    periapical_model = YOLO(periapical_model_path)
    logger.info(f"Loaded periapical YOLO model from: {periapical_model_path}")
    logger.info(f"Periapical model classes: {periapical_model.names}")
else:
    logger.warning(f"Periapical model not found at: {periapical_model_path}")

classification_model_path = os.path.join(BASE_DIR, "models", "classification.pt")
classification_model = None
if os.path.exists(classification_model_path):
    classification_model = YOLO(classification_model_path)
    logger.info(f"Loaded classification model from: {classification_model_path}")
    logger.info(f"Classification model classes: {classification_model.names}")
else:
    logger.warning(f"Classification model not found at: {classification_model_path}")

try:
    _warmup_img = np.zeros((10, 10, 3), dtype=np.uint8)
    intraoral_model.predict(_warmup_img, conf=0.01, imgsz=32, verbose=False)
    logger.info("Intraoral YOLO model warm-up completed")
except Exception as _wu_e:
    logger.warning(f"Intraoral YOLO warm-up failed (continuing): {_wu_e}")

if periapical_model:
    try:
        _warmup_img = np.zeros((10, 10, 3), dtype=np.uint8)
        periapical_model.predict(_warmup_img, conf=0.01, imgsz=32, verbose=False)
        logger.info("Periapical YOLO model warm-up completed")
    except Exception as _wu_e:
        logger.warning(f"Periapical YOLO warm-up failed (continuing): {_wu_e}")

UPLOAD_FOLDER = os.path.join(BASE_DIR, 'Image', 'captured image')
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'bmp'}
MAX_CONTENT_LENGTH = 16 * 1024 * 1024

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_CONTENT_LENGTH
app.config['SECRET_KEY'] = 'your-secret-key-change-this-in-production'
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['PERMANENT_SESSION_LIFETIME'] = 86400  # 24 hours

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
SAVED_IMAGES_FOLDER = UPLOAD_FOLDER

# This block of code is for establishing MongoDB connection and setting up database collections
try:
    mongo_client = MongoClient('mongodb://localhost:27017/', serverSelectionTimeoutMS=5000)
    mongo_client.admin.command('ping')
    logger.info("MongoDB connection successful")
    
    db = mongo_client['PerioDental_db']
    dentists_collection = db['dentist']
    patients_collection = db['patient']
    findings_collection = db['findings']
    
    dentists_collection.create_index('email', unique=True)
    patients_collection.create_index('dentist_name')
    findings_collection.create_index('patient_id')
    findings_collection.create_index('dentist_name')
    
except ConnectionFailure as e:
    logger.error(f"MongoDB connection failed: {e}")
    logger.warning("Running without database - users will not persist")
    mongo_client = None
    db = None
    dentists_collection = None
    patients_collection = None
    findings_collection = None

def login_required(f):
    from functools import wraps
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Authentication required'}), 401
        return f(*args, **kwargs)
    return decorated_function

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@app.route('/')
def index():
    return send_from_directory(os.path.join(BASE_DIR, 'Global Style'), 'index.html')

# This block of code is for user authentication routes (login, signup, logout, check-auth)
@app.route('/login', methods=['POST'])
def login():
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({'error': 'Username and password are required'}), 400
        
        if dentists_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        user = dentists_collection.find_one({'email': {'$regex': f'^{username}$', '$options': 'i'}})
        
        if user:
            stored_password = user.get('password', '')
            if stored_password.startswith('$2b$'):
                if bcrypt.checkpw(password.encode('utf-8'), stored_password.encode('utf-8')):
                    password_valid = True
                else:
                    password_valid = False
            else:
                password_valid = (stored_password == password)
            
            if password_valid:
                session['user_id'] = user.get('email')
                session['user_email'] = user.get('email', '')
                return jsonify({
                    'status': 'success',
                    'message': 'Login successful',
                    'user': {
                        'email': user.get('email', ''),
                        'firstname': user.get('firstname', ''),
                        'lastname': user.get('lastname', ''),
                        'clinic': user.get('clinic', ''),
                        'phone': user.get('phone', '')
                    }
                })
        
        return jsonify({'error': 'Invalid username or password'}), 401
            
    except Exception as e:
        logger.error(f"Login error: {str(e)}")
        return jsonify({'error': 'Login failed'}), 500

@app.route('/signup', methods=['POST'])
def signup():
    try:
        data = request.get_json()
        email = data.get('email')
        password = data.get('password')
        firstname = data.get('firstname')
        lastname = data.get('lastname')
        clinic = data.get('clinic')
        phone = data.get('phone')
        
        if not all([email, password, firstname, lastname, clinic, phone]):
            return jsonify({'error': 'All fields are required'}), 400
        
        if len(password) < 8:
            return jsonify({'error': 'Password must be at least 8 characters long'}), 400
        
        if dentists_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        if dentists_collection.find_one({'email': {'$regex': f'^{email}$', '$options': 'i'}}):
            return jsonify({'error': 'Email already exists'}), 409
        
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
        
        try:
            dentists_collection.insert_one(new_user)
        except DuplicateKeyError:
            return jsonify({'error': 'Email already exists'}), 409
        
        session['user_id'] = email
        session['user_email'] = email
        
        return jsonify({
            'status': 'success',
            'message': 'Account created successfully',
            'user': {
                'email': email,
                'firstname': firstname,
                'lastname': lastname,
                'clinic': clinic,
                'phone': phone
            }
        })
        
    except Exception as e:
        logger.error(f"Signup error: {str(e)}")
        return jsonify({'error': 'Registration failed'}), 500

@app.route('/logout', methods=['POST'])
def logout():
    logger.info(f"Logout called for user: {session.get('user_id', 'unknown')}")
    session.clear()
    logger.info("Session cleared successfully")
    return jsonify({'status': 'success', 'message': 'Logged out successfully'})

@app.route('/check-auth', methods=['GET'])
def check_auth():
    if 'user_id' in session:
        # Fetch full user data from database
        if dentists_collection is not None:
            user = dentists_collection.find_one({'email': {'$regex': f'^{session["user_id"]}$', '$options': 'i'}})
            if user:
                return jsonify({
                    'authenticated': True,
                    'user': {
                        'email': user.get('email', ''),
                        'firstname': user.get('firstname', ''),
                        'lastname': user.get('lastname', ''),
                        'clinic': user.get('clinic', ''),
                        'phone': user.get('phone', '')
                    }
                })
        return jsonify({
            'authenticated': True,
            'user': {
                'email': session.get('user_email', '')
            }
        })
    else:
        return jsonify({'authenticated': False})

# This block of code is for user profile management routes (update profile, change password, delete account)
@app.route('/update-profile', methods=['PUT'])
@login_required
def update_profile():
    try:
        data = request.get_json()
        firstname = data.get('firstname')
        lastname = data.get('lastname')
        clinic = data.get('clinic')
        phone = data.get('phone')
        
        update_fields = {}
        if firstname:
            update_fields['firstname'] = firstname
        if lastname:
            update_fields['lastname'] = lastname
        if clinic:
            update_fields['clinic'] = clinic
        if phone:
            update_fields['phone'] = phone
        
        if not update_fields:
            return jsonify({'error': 'At least one field is required'}), 400
        
        if dentists_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        update_fields['updated_at'] = datetime.now()
        result = dentists_collection.update_one(
            {'email': {'$regex': f'^{session["user_id"]}$', '$options': 'i'}},
            {'$set': update_fields}
        )
        
        if result.modified_count > 0 or result.matched_count > 0:
            return jsonify({
                'status': 'success',
                'message': 'Profile updated successfully'
            })
        else:
            return jsonify({'error': 'User not found'}), 404
            
    except Exception as e:
        logger.error(f"Update profile error: {str(e)}")
        return jsonify({'error': 'Failed to update profile'}), 500

@app.route('/change-password', methods=['PUT'])
@login_required
def change_password():
    try:
        data = request.get_json()
        current_password = data.get('current_password')
        new_password = data.get('new_password')
        
        if not all([current_password, new_password]):
            return jsonify({'error': 'All fields are required'}), 400
        
        if len(new_password) < 8:
            return jsonify({'error': 'New password must be at least 8 characters long'}), 400
        
        if dentists_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        user = dentists_collection.find_one({'email': {'$regex': f'^{session["user_id"]}$', '$options': 'i'}})
        
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        stored_password = user.get('password', '')
        if stored_password.startswith('$2b$'):
            if not bcrypt.checkpw(current_password.encode('utf-8'), stored_password.encode('utf-8')):
                return jsonify({'error': 'Current password is incorrect'}), 401
        else:
            if stored_password != current_password:
                return jsonify({'error': 'Current password is incorrect'}), 401
        
        # Hash new password
        hashed_new_password = bcrypt.hashpw(new_password.encode('utf-8'), bcrypt.gensalt())
        
        # Update password in database
        result = dentists_collection.update_one(
            {'email': {'$regex': f'^{session["user_id"]}$', '$options': 'i'}},
            {'$set': {
                'password': hashed_new_password.decode('utf-8'),
                'updated_at': datetime.now()
            }}
        )
        
        if result.modified_count > 0:
            return jsonify({
                'status': 'success',
                'message': 'Password changed successfully'
            })
        else:
            return jsonify({'error': 'Failed to update password'}), 500
            
    except Exception as e:
        logger.error(f"Change password error: {str(e)}")
        return jsonify({'error': 'Failed to change password'}), 500

@app.route('/delete-account', methods=['DELETE'])
@login_required
def delete_account():
    try:
        # Check if MongoDB is available
        if dentists_collection is None or patients_collection is None or findings_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        user_email = session.get('user_id')
        
        # Get dentist info to find their full name
        dentist = dentists_collection.find_one({'email': {'$regex': f'^{user_email}$', '$options': 'i'}})
        
        if not dentist:
            return jsonify({'error': 'User not found'}), 404
        
        dentist_name = f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip()
        
        # Delete all findings associated with this dentist
        findings_result = findings_collection.delete_many({'dentist_name': dentist_name})
        logger.info(f"Deleted {findings_result.deleted_count} findings for dentist: {dentist_name}")
        
        # Delete all patients associated with this dentist
        patients_result = patients_collection.delete_many({'dentist_name': dentist_name})
        logger.info(f"Deleted {patients_result.deleted_count} patients for dentist: {dentist_name}")
        
        # Delete the dentist account
        dentist_result = dentists_collection.delete_one({'email': {'$regex': f'^{user_email}$', '$options': 'i'}})
        
        if dentist_result.deleted_count > 0:
            # Clear session
            session.clear()
            return jsonify({
                'status': 'success',
                'message': 'Account and all associated data deleted successfully',
                'deleted_dentist': dentist_result.deleted_count,
                'deleted_patients': patients_result.deleted_count,
                'deleted_findings': findings_result.deleted_count
            })
        else:
            return jsonify({'error': 'Failed to delete account'}), 500
            
    except Exception as e:
        logger.error(f"Delete account error: {str(e)}")
        return jsonify({'error': 'Failed to delete account'}), 500

@app.route('/<path:filename>')
def serve_static(filename):
    # Try to serve from Global Style directory first (for css, js, etc.)
    global_style_path = os.path.join(BASE_DIR, 'Global Style', filename)
    if os.path.exists(global_style_path) and os.path.isfile(global_style_path):
        return send_from_directory(os.path.join(BASE_DIR, 'Global Style'), filename)
    # Fall back to BASE_DIR for other files (like Image folder)
    return send_from_directory(BASE_DIR, filename)

@app.route('/uploads/<path:filename>')
def serve_uploads(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)


@app.route('/classify-image', methods=['POST'])
def classify_image():
    """
    Classify image as intraoral or periapical using classification.pt
    """
    try:
        if 'image' not in request.files:
            return jsonify({'status': 'error', 'message': 'No image file provided'}), 400

        file = request.files['image']
        if file.filename == '':
            return jsonify({'status': 'error', 'message': 'No file selected'}), 400

        if classification_model is None:
            return jsonify({'status': 'error', 'message': 'Classification model not available'}), 400

        # Save temporary file
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        temp_filename = f"temp_classify_{timestamp}.jpg"
        temp_path = os.path.join(UPLOAD_FOLDER, temp_filename)
        file.save(temp_path)

        try:
            # Run classification
            results = classification_model.predict(temp_path, verbose=False)
            
            if results and len(results) > 0:
                # Get the predicted class
                probs = results[0].probs
                if probs is not None:
                    top_class_idx = int(probs.top1)
                    confidence = float(probs.top1conf)
                    class_name = classification_model.names[top_class_idx].lower()
                    
                    logger.info(f"Classification result: {class_name} ({confidence:.2%})")
                    
                    # Clean up temp file
                    try:
                        os.remove(temp_path)
                    except:
                        pass
                    
                    return jsonify({
                        'status': 'success',
                        'image_type': class_name,
                        'confidence': confidence
                    })
            
            return jsonify({'status': 'error', 'message': 'Classification failed'}), 500
            
        except Exception as e:
            logger.error(f"Classification error: {str(e)}")
            # Clean up temp file
            try:
                os.remove(temp_path)
            except:
                pass
            return jsonify({'status': 'error', 'message': str(e)}), 500

    except Exception as e:
        logger.error(f"Classify image error: {str(e)}")
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/analyze', methods=['POST'])
def analyze_image():
    try:
        if 'image' not in request.files:
            return jsonify({'status': 'error', 'message': 'No image file provided'}), 400

        file = request.files['image']
        if file.filename == '':
            return jsonify({'status': 'error', 'message': 'No file selected'}), 400

        analysis_type = request.form.get('analysis_type', 'intraoral')
        logger.info(f"Analysis type requested by user: {analysis_type}")
        if classification_model is None:
            logger.error("Classification model not loaded! Cannot validate image type.")
            return jsonify({
                'status': 'error',
                'message': 'Classification system unavailable. Please contact support.'
            }), 500
        
        file.seek(0)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        temp_filename = f"temp_classify_{timestamp}.jpg"
        temp_path = os.path.join(UPLOAD_FOLDER, temp_filename)
        file.save(temp_path)
        
        try:
            logger.info(f"Running classification model on: {temp_path}")
            results = classification_model.predict(temp_path, verbose=True)
            
            if not results or len(results) == 0:
                logger.error("Classification returned no results")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Unable to classify image. Please use a clear dental X-ray image.'
                }), 400
            
            probs = results[0].probs
            if probs is None:
                logger.error("Classification returned no probabilities")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Unable to classify image. Please use a clear dental X-ray image.'
                }), 400
            
            top_class_idx = int(probs.top1)
            detected_type = classification_model.names[top_class_idx].lower()
            classification_confidence = float(probs.top1conf)
            
            logger.info(f"CLASSIFICATION RESULT: {detected_type} (confidence: {classification_confidence:.2%})")
            logger.info(f"User selected analysis type: {analysis_type}")
            
            is_intraoral = 'intraoral' in detected_type
            is_periapical = 'periapical' in detected_type
            is_valid_dental = is_intraoral or is_periapical
            
            if not is_valid_dental:
                logger.warning(f"REJECTED: Non-dental image detected: {detected_type}")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Incorrect Image Type: Only intraoral or periapical X-ray images are accepted for analysis.',
                    'detected_type': detected_type
                }), 400
            
            if analysis_type == 'intraoral' and is_periapical:
                logger.warning(f"REJECTED: User selected intraoral but uploaded periapical image")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Please upload an intraoral image. The uploaded image appears to be a periapical X-ray.',
                    'detected_type': detected_type
                }), 400
            elif analysis_type == 'periapical' and is_intraoral:
                logger.warning(f"REJECTED: User selected periapical but uploaded intraoral image")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Please upload a periapical image. The uploaded image appears to be an intraoral X-ray.',
                    'detected_type': detected_type
                }), 400
            
            if analysis_type == 'intraoral':
                yolo_model = intraoral_model
                logger.info(f"STEP 3: Using intraoral detection model")
            elif analysis_type == 'periapical':
                if periapical_model is None:
                    os.remove(temp_path)
                    return jsonify({'status': 'error', 'message': 'Periapical model not available'}), 400
                yolo_model = periapical_model
                logger.info(f"STEP 3: Using periapical detection model")
            else:
                logger.error(f"Invalid analysis type: {analysis_type}")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Invalid analysis type specified.'
                }), 400
            
            os.remove(temp_path)
            
        except Exception as classify_error:
            logger.error(f"Classification failed: {classify_error}", exc_info=True)
            try:
                os.remove(temp_path)
            except:
                pass
            return jsonify({
                'status': 'error',
                'message': 'Unable to classify image type. Please ensure you are uploading a clear intraoral or periapical X-ray image.'
            }), 400
        
        # Reset file pointer for actual analysis
        file.seek(0)
        
        # Verify model is valid
        if yolo_model is None:
            logger.error(f"Model is None for analysis_type: {analysis_type}")
            return jsonify({'status': 'error', 'message': 'Detection model not available'}), 500
        
        logger.info(f"STEP 3: Using {analysis_type} detection model for analysis")

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        original_filename = secure_filename(file.filename)
        name, ext = os.path.splitext(original_filename)
        unique_filename = f"{name}_{timestamp}{ext}"
        filepath = os.path.join(UPLOAD_FOLDER, unique_filename)
        file.save(filepath)

        pass_used = 1
        # Set confidence based on analysis type - both use 25% threshold
        if analysis_type == 'intraoral':
            conf_used = 0.25  # 25% threshold to reduce overfitting
            MIN_CONFIDENCE = 0.25
        else:
            conf_used = 0.25  # 25% threshold for periapical (same as intraoral)
            MIN_CONFIDENCE = 0.25
        imgsz_used = 640
        iou_threshold = 0.45  # NMS IOU threshold to reduce overlapping boxes
        logger.info(f"Starting YOLO prediction with confidence threshold: {conf_used}, IOU: {iou_threshold}")
        logger.info(f"Using model: {yolo_model}")
        logger.info(f"Image path: {filepath}")
        
        results = yolo_model.predict(filepath, conf=conf_used, iou=iou_threshold, imgsz=imgsz_used, verbose=True)
        detections = []
        annotated_image_url = None
        
        logger.info(f"YOLO prediction complete. Results: {len(results)} result objects")
        if results and len(results) > 0:
            logger.info(f"First result has {len(results[0].boxes)} boxes")
        for r in results:
            try:
                names = getattr(r, 'names', None) or getattr(results, 'names', None) or yolo_model.names
            except Exception:
                names = yolo_model.names
            
            logger.info(f"Number of boxes in result: {len(r.boxes)}")
            logger.info(f"Available class names: {names}")
            
            num_boxes = 0
            for box in r.boxes:
                cls_id = int(box.cls.item())
                conf = float(box.conf.item())
                
                # Skip detections below minimum confidence threshold
                if conf < MIN_CONFIDENCE:
                    continue
                    
                label = names.get(cls_id, str(cls_id)) if isinstance(names, dict) else (
                    names[cls_id] if isinstance(names, (list, tuple)) and cls_id < len(names) else str(cls_id)
                )
                logger.info(f"Detection: class_id={cls_id}, label={label}, confidence={conf}")
                detections.append({
                    "label": label,
                    "confidence": round(conf, 3)
                })
                num_boxes += 1
            logger.info(f"YOLO detections: {num_boxes} boxes")
            logger.info(f"Total detections collected: {len(detections)}")

        top = max(detections, key=lambda x: x["confidence"], default=None)
        logger.info(f"Top detection: {top}")
        logger.info(f"Final detections list length: {len(detections)}")

        annotated_image_url = None
        try:
            original_img = cv2.imread(filepath)
            r0 = results[0]
            
            # Smaller font size for more readable labels
            font_scale = 0.5
            font_thickness = 1
            box_thickness = 2
            
            DRAW_MIN_CONF = conf_used
            
            # Check if this is a segmentation model (has masks)
            has_masks = hasattr(r0, 'masks') and r0.masks is not None
            logger.info(f"Checking for masks: has_masks={has_masks}, analysis_type={analysis_type}")
            
            # Use YOLO's built-in plot method for segmentation models
            if has_masks and analysis_type == 'periapical':
                # Use YOLO's built-in visualization which handles masks AND boxes properly
                annotated = r0.plot(conf=True, line_width=2, font_size=10, labels=True, boxes=True, masks=True)
                # YOLO plot returns RGB, convert to BGR for OpenCV saving
                if len(annotated.shape) == 3 and annotated.shape[2] == 3:
                    # Check if it's RGB (YOLO default) and convert to BGR
                    annotated = cv2.cvtColor(annotated, cv2.COLOR_RGB2BGR)
            elif False:  # Disabled manual segmentation drawing
                # Draw segmentation masks for periapical images
                logger.info(f"✅ Drawing segmentation masks for {len(r0.boxes)} detections")
                logger.info(f"Number of masks available: {len(r0.masks.data)}")
                
                for idx, box in enumerate(r0.boxes):
                    cls_id = int(box.cls.item())
                    conf = float(box.conf.item())
                    
                    if conf < DRAW_MIN_CONF:
                        continue
                    
                    try:
                        names = getattr(r0, 'names', None) or getattr(results, 'names', None) or yolo_model.names
                    except Exception:
                        names = yolo_model.names
                    label = names.get(cls_id, str(cls_id)) if isinstance(names, dict) else (
                        names[cls_id] if isinstance(names, (list, tuple)) and cls_id < len(names) else str(cls_id)
                    )
                    
                    # Determine color based on label (BGR format for OpenCV)
                    label_lower = label.lower()
                    if 'normal' in label_lower:
                        # Red color for normal (BGR: 0, 0, 255)
                        mask_color = (0, 0, 255)
                    elif 'periodontitis' in label_lower or 'periodon' in label_lower:
                        # Yellow color for periodontitis (BGR: 0, 255, 255)
                        mask_color = (0, 255, 255)
                    else:
                        # Default blue for other conditions
                        mask_color = (255, 0, 0)
                    
                    # Get the mask for this detection
                    if idx < len(r0.masks.data):
                        try:
                            mask = r0.masks.data[idx].cpu().numpy()
                            logger.info(f"Mask {idx} shape: {mask.shape}, Image shape: {original_img.shape}")
                            
                            # Resize mask to match image dimensions if needed
                            if mask.shape != (original_img.shape[0], original_img.shape[1]):
                                mask = cv2.resize(mask, (original_img.shape[1], original_img.shape[0]))
                                logger.info(f"Resized mask to: {mask.shape}")
                            
                            # Create colored mask overlay with transparency
                            colored_mask = np.zeros_like(original_img)
                            colored_mask[mask > 0.5] = mask_color
                            
                            # Blend the mask with the original image (40% opacity for better visibility)
                            annotated = cv2.addWeighted(annotated, 1.0, colored_mask, 0.4, 0)
                            
                            # Draw contours around the mask
                            mask_uint8 = (mask > 0.5).astype(np.uint8) * 255
                            contours, _ = cv2.findContours(mask_uint8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                            cv2.drawContours(annotated, contours, -1, mask_color, 3)
                            logger.info(f"✅ Drew mask {idx} with {len(contours)} contours")
                        except Exception as mask_error:
                            logger.error(f"Error drawing mask {idx}: {mask_error}")
                    
                    # Get bounding box for label placement
                    x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                    label_text = f"{label} {conf*100:.1f}%"
                    
                    (text_width, text_height), baseline = cv2.getTextSize(
                        label_text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, font_thickness
                    )
                    
                    label_y = int(y1) - 5
                    if label_y < text_height + 5:
                        label_y = int(y1) + text_height + 5
                    
                    padding = 3
                    # Background with same color as mask
                    cv2.rectangle(
                        annotated,
                        (int(x1), label_y - text_height - padding),
                        (int(x1) + text_width + padding * 2, label_y + padding),
                        mask_color,
                        -1
                    )
                    
                    # White text
                    cv2.putText(
                        annotated,
                        label_text,
                        (int(x1) + padding, label_y),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        font_scale,
                        (255, 255, 255),
                        font_thickness
                    )
            else:
                # Draw bounding boxes for intraoral images or detection models
                annotated = original_img.copy()
                for box in r0.boxes:
                    x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                    cls_id = int(box.cls.item())
                    conf = float(box.conf.item())
                    
                    if conf < DRAW_MIN_CONF:
                        continue
                    
                    try:
                        names = getattr(r0, 'names', None) or getattr(results, 'names', None) or yolo_model.names
                    except Exception:
                        names = yolo_model.names
                    label = names.get(cls_id, str(cls_id)) if isinstance(names, dict) else (
                        names[cls_id] if isinstance(names, (list, tuple)) and cls_id < len(names) else str(cls_id)
                    )
                    
                    # Determine color based on label (BGR format for OpenCV)
                    label_lower = label.lower()
                    if 'plaque' in label_lower or 'calculus' in label_lower or 'tartar' in label_lower:
                        # Light brown color (BGR: 102, 153, 204)
                        box_color = (102, 153, 204)
                    elif 'healthy' in label_lower:
                        # Light blue color (BGR: 235, 206, 135)
                        box_color = (235, 206, 135)
                    else:
                        # Default blue for other conditions
                        box_color = (255, 0, 0)
                    
                    # Draw bounding box with determined color
                    cv2.rectangle(annotated, (int(x1), int(y1)), (int(x2), int(y2)), box_color, box_thickness)
                    
                    label_text = f"{label} {conf*100:.1f}%"
                    
                    (text_width, text_height), baseline = cv2.getTextSize(
                        label_text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, font_thickness
                    )
                    
                    label_y = int(y1) - 5
                    if label_y < text_height + 5:
                        label_y = int(y1) + text_height + 5
                    
                    padding = 3
                    # Background with same color as box
                    cv2.rectangle(
                        annotated,
                        (int(x1), label_y - text_height - padding),
                        (int(x1) + text_width + padding * 2, label_y + padding),
                        box_color,
                        -1
                    )
                    
                    # White text
                    cv2.putText(
                        annotated,
                        label_text,
                        (int(x1) + padding, label_y),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        font_scale,
                        (255, 255, 255),
                        font_thickness
                    )
            
            annotated_filename = f"{name}_{timestamp}_annotated{ext}"
            annotated_path = os.path.join(UPLOAD_FOLDER, annotated_filename)
            cv2.imwrite(annotated_path, annotated)
            annotated_image_url = f"/uploads/{annotated_filename}"
        except Exception as ann_e:
            logger.warning(f"Failed to generate annotated image: {ann_e}")

        if not detections:
            logger.info(f"No detections above threshold after pass {pass_used}")

        response_data = {
            "status": "success",
            "diagnosis": top["label"] if top else "N/A",
            "confidence": top["confidence"] if top else "N/A",
            "detections": detections,
            "annotated_image_url": annotated_image_url,
            "original_image_url": f"/uploads/{unique_filename}",
            "message": "No detections above threshold" if len(detections) == 0 else "",
            "analysis_type": analysis_type,  # Include the detected analysis type
            "inference_params": {"pass": pass_used, "conf": conf_used, "imgsz": imgsz_used}
        }
        
        # Aggressive memory cleanup
        try:
            # Delete all large objects
            if 'results' in locals():
                del results
            if 'original_img' in locals():
                del original_img
            if 'annotated' in locals():
                del annotated
            
            # Clear CUDA cache if using GPU
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
                torch.cuda.synchronize()  # Ensure all CUDA operations complete
                logger.info("Cleared CUDA cache and synchronized")
            
            # Force garbage collection multiple times
            gc.collect()
            gc.collect()
            gc.collect()
            
            logger.info(f"Memory cleanup completed for {analysis_type} model")
        except Exception as cleanup_error:
            logger.warning(f"Cleanup error: {cleanup_error}")
        
        return jsonify(response_data)

    except Exception as e:
        logger.error(f"Analysis error: {str(e)}", exc_info=True)
        # Clean up on error
        import gc
        gc.collect()
        return jsonify({"status": "error", "message": str(e)}), 500

@app.route('/save-image', methods=['POST'])
def save_image():
    try:
        if 'image' not in request.files:
            return jsonify({'error': 'No image file provided'}), 400
        
        file = request.files['image']
        
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'error': 'File type not allowed'}), 400
        
        from datetime import datetime
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = secure_filename(file.filename)
        unique_filename = f"captured_{timestamp}_{filename}"
        file_path = os.path.join(SAVED_IMAGES_FOLDER, unique_filename)
        
        file.save(file_path)
        logger.info(f"Image saved: {file_path}")
        
        return jsonify({
            'status': 'success',
            'message': 'Image saved successfully',
            'filename': unique_filename,
            'path': file_path
        })
        
    except Exception as e:
        logger.error(f"Save image error: {str(e)}")
        return jsonify({'error': 'Failed to save image'}), 500

@app.route('/save-patient', methods=['POST'])
@login_required
def save_patient():
    """
    Save patient data to MongoDB
    Expected fields: firstname, lastname, age, gender, dob, date_checkup, diagnosis, confidence
    """
    try:
        data = request.get_json()
        logger.info(f"Received patient data: {data}")
        
        # Validate required fields
        required_fields = ['firstname', 'lastname', 'date_checkup', 'diagnosis', 'confidence']
        for field in required_fields:
            if field not in data:
                logger.error(f"Missing required field: {field}")
                return jsonify({'error': f'Missing required field: {field}'}), 400
        
        # Check if MongoDB is available
        if patients_collection is None:
            logger.error("MongoDB patients_collection is None")
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Get dentist info from session (authentication required)
        user_email = session.get('user_id')
        logger.info(f"Session user_id: {user_email}")
        logger.info(f"Full session data: {dict(session)}")
        
        # Get dentist's full name from database
        if dentists_collection is None:
            logger.error("Dentists collection not available")
            return jsonify({'error': 'Database connection unavailable'}), 503
            
        dentist = dentists_collection.find_one({'email': user_email})
        if not dentist:
            logger.error(f"No dentist found with email: {user_email}")
            return jsonify({'error': 'User not found in database'}), 404
            
        dentist_name = f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip()
        if not dentist_name:
            logger.error(f"Dentist name is empty for user: {user_email}")
            return jsonify({'error': 'Invalid user data'}), 400
        
        logger.info(f"Final dentist_name: {dentist_name}")
        
        # Create patient document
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
        
        logger.info(f"Inserting patient data: {patient_data}")
        
        # Insert patient into database
        result = patients_collection.insert_one(patient_data)
        patient_id = str(result.inserted_id)
        
        logger.info(f"Patient saved successfully: {patient_id} for dentist: {dentist_name}")
        
        return jsonify({
            'status': 'success',
            'message': 'Patient saved successfully',
            'patient_id': patient_id
        })
        
    except Exception as e:
        logger.error(f"Save patient error: {str(e)}", exc_info=True)
        return jsonify({'error': f'Failed to save patient: {str(e)}'}), 500

@app.route('/save-findings', methods=['POST'])
@login_required
def save_findings():
    """
    Save findings (compare page data) to MongoDB
    Expected fields: patient_id, selected_image, labeled_image, compare_images
    """
    try:
        data = request.get_json()
        
        # Validate required fields
        if 'patient_id' not in data:
            return jsonify({'error': 'Missing required field: patient_id'}), 400
        
        # Check if MongoDB is available
        if findings_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Get dentist info from session (authentication required)
        user_email = session.get('user_id')
        
        # Get dentist's full name from database
        if dentists_collection is None:
            logger.error("Dentists collection not available")
            return jsonify({'error': 'Database connection unavailable'}), 503
            
        dentist = dentists_collection.find_one({'email': user_email})
        if not dentist:
            logger.error(f"No dentist found with email: {user_email}")
            return jsonify({'error': 'User not found in database'}), 404
            
        dentist_name = f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip()
        if not dentist_name:
            logger.error(f"Dentist name is empty for user: {user_email}")
            return jsonify({'error': 'Invalid user data'}), 400
        
        logger.info(f"Saving findings for dentist: {dentist_name}")
        
        # Create findings document
        findings_data = {
            'dentist_name': dentist_name,
            'patient_id': data.get('patient_id'),
            'selected_image': {
                'image_url': data.get('selected_image', {}).get('image_url'),
                'patient_name': data.get('selected_image', {}).get('patient_name'),
                'date': data.get('selected_image', {}).get('date'),
                'age': data.get('selected_image', {}).get('age')
            },
            'labeled_image': {
                'image_url': data.get('labeled_image', {}).get('image_url'),
                'detected_conditions': data.get('labeled_image', {}).get('detected_conditions'),
                'num_detections': data.get('labeled_image', {}).get('num_detections'),
                'avg_confidence': data.get('labeled_image', {}).get('avg_confidence'),
                'highest_confidence': data.get('labeled_image', {}).get('highest_confidence'),
                'lowest_confidence': data.get('labeled_image', {}).get('lowest_confidence')
            },
            'compare_images': data.get('compare_images', []),  # Array of {image_url, date_compared}
            'created_at': datetime.now(),
            'updated_at': datetime.now()
        }
        
        # Add periapical data if it exists
        if data.get('periapical'):
            periapical_data = data.get('periapical', {})
            findings_data['periapical'] = {
                'original_image': periapical_data.get('original_image') or periapical_data.get('originalImage'),
                'labeled_image': periapical_data.get('labeled_image') or periapical_data.get('labeledImage'),
                'detections': periapical_data.get('detections', []),
                'analyzed_at': periapical_data.get('analyzed_at') or periapical_data.get('analyzedAt')
            }
            logger.info(f"Periapical data included in findings: {findings_data['periapical']}")
        
        # Insert findings into database
        result = findings_collection.insert_one(findings_data)
        findings_id = str(result.inserted_id)
        
        logger.info(f"Findings saved: {findings_id} for patient: {data.get('patient_id')}")
        
        return jsonify({
            'status': 'success',
            'message': 'Findings saved successfully',
            'findings_id': findings_id
        })
        
    except Exception as e:
        logger.error(f"Save findings error: {str(e)}")
        return jsonify({'error': 'Failed to save findings'}), 500

@app.route('/update-patient', methods=['POST'])
@login_required
def update_patient():
    """
    Update patient information and related findings
    """
    try:
        from bson import ObjectId
        
        data = request.get_json()
        patient_id = data.get('patient_id')
        first_name = data.get('first_name')
        last_name = data.get('last_name')
        age = data.get('age')
        gender = data.get('gender')
        dob = data.get('dob')
        current_date = data.get('current_date')
        
        if not patient_id:
            return jsonify({'success': False, 'error': 'Patient ID is required'}), 400
        
        if patients_collection is None:
            return jsonify({'success': False, 'error': 'Database connection unavailable'}), 503
        
        user_email = session.get('user_id')
        dentist = dentists_collection.find_one({'email': user_email})
        if not dentist:
            return jsonify({'success': False, 'error': 'User not found'}), 404
        
        dentist_name = f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip()
        
        # Convert patient_id string to ObjectId for MongoDB query
        try:
            patient_obj_id = ObjectId(patient_id)
        except:
            return jsonify({'success': False, 'error': 'Invalid patient ID format'}), 400
        
        # Get the old patient data before updating
        old_patient = patients_collection.find_one({
            '_id': patient_obj_id,
            'dentist_name': dentist_name
        })
        
        if not old_patient:
            return jsonify({'success': False, 'error': 'Patient not found'}), 404
        
        # Update patient collection with correct field names (firstname/lastname not first_name/last_name)
        update_fields = {
            'firstname': first_name,
            'lastname': last_name,
            'age': age,
            'gender': gender,
            'dob': dob,
            'date_checkup': current_date,
            'updated_at': datetime.now()
        }
        
        result = patients_collection.update_one(
            {'_id': patient_obj_id, 'dentist_name': dentist_name},
            {'$set': update_fields}
        )
        
        if result.modified_count > 0 or result.matched_count > 0:
            logger.info(f"✅ Updated patient {patient_id}")
            
            # Check if name, dob, or gender changed - if so, update findings
            old_firstname = old_patient.get('firstname', '')
            old_lastname = old_patient.get('lastname', '')
            old_dob = old_patient.get('dob', '')
            old_gender = old_patient.get('gender', '')
            
            name_changed = (old_firstname != first_name or old_lastname != last_name)
            dob_changed = (old_dob != dob)
            gender_changed = (old_gender != gender)
            
            if name_changed or dob_changed or gender_changed:
                # Update findings collection with new patient information
                findings_update = {}
                
                if name_changed:
                    patient_name = f"{first_name} {last_name}"
                    findings_update['selected_image.patient_name'] = patient_name
                    logger.info(f"Updating patient name in findings to: {patient_name}")
                
                if dob_changed:
                    findings_update['selected_image.date'] = dob
                    logger.info(f"Updating patient DOB in findings to: {dob}")
                
                if age:
                    findings_update['selected_image.age'] = age
                
                if findings_update:
                    findings_result = findings_collection.update_many(
                        {'patient_id': patient_id, 'dentist_name': dentist_name},
                        {'$set': findings_update}
                    )
                    logger.info(f"✅ Updated {findings_result.modified_count} findings for patient {patient_id}")
            
            return jsonify({'success': True, 'message': 'Patient updated successfully'})
        else:
            return jsonify({'success': False, 'error': 'Patient not found'}), 404
            
    except Exception as e:
        logger.error(f"Update patient error: {str(e)}", exc_info=True)
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/update-periapical', methods=['POST'])
@login_required
def update_periapical():
    """
    Update periapical data for an existing patient's findings
    """
    try:
        data = request.get_json()
        patient_id = data.get('patient_id')
        periapical_data = data.get('periapical_data')
        
        if not patient_id or not periapical_data:
            return jsonify({'error': 'Missing patient_id or periapical_data'}), 400
        
        # Get user info from session
        user_email = session.get('user_id')
        dentist = dentists_collection.find_one({'email': user_email})
        if not dentist:
            return jsonify({'error': 'User not found'}), 404
        
        dentist_name = f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip()
        
        # Find the most recent finding for this patient
        finding = findings_collection.find_one(
            {'patient_id': patient_id, 'dentist_name': dentist_name},
            sort=[('created_at', -1)]
        )
        
        if not finding:
            return jsonify({'error': 'No findings found for this patient'}), 404
        
        # Update the finding with periapical data
        result = findings_collection.update_one(
            {'_id': finding['_id']},
            {'$set': {'periapical': periapical_data}}
        )
        
        if result.modified_count > 0:
            logger.info(f"✅ Updated periapical data for patient {patient_id}")
            return jsonify({'status': 'success', 'message': 'Periapical data updated'})
        else:
            return jsonify({'error': 'Failed to update periapical data'}), 500
            
    except Exception as e:
        logger.error(f"Update periapical error: {str(e)}")
        return jsonify({'error': 'Failed to update periapical data'}), 500

@app.route('/get-patients', methods=['GET'])
@login_required
def get_patients():
    """
    Get all patients for the logged-in dentist
    """
    try:
        # Check if MongoDB is available
        if patients_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Get dentist info from session (authentication required)
        user_email = session.get('user_id')
        
        # Get dentist's full name from database
        if dentists_collection is None:
            logger.error("Dentists collection not available")
            return jsonify({'error': 'Database connection unavailable'}), 503
            
        dentist = dentists_collection.find_one({'email': user_email})
        if not dentist:
            logger.error(f"No dentist found with email: {user_email}")
            return jsonify({'error': 'User not found in database'}), 404
            
        dentist_name = f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip()
        if not dentist_name:
            logger.error(f"Dentist name is empty for user: {user_email}")
            return jsonify({'error': 'Invalid user data'}), 400
        
        # Query patients for this dentist
        patients = list(patients_collection.find({'dentist_name': dentist_name}))
        
        # Convert ObjectId to string for JSON serialization
        for patient in patients:
            patient['_id'] = str(patient['_id'])
        
        return jsonify({
            'status': 'success',
            'patients': patients
        })
        
    except Exception as e:
        logger.error(f"Get patients error: {str(e)}")
        return jsonify({'error': 'Failed to retrieve patients'}), 500

@app.route('/get-findings/<patient_id>', methods=['GET'])
@login_required
def get_findings(patient_id):
    """
    Get findings for a specific patient
    """
    try:
        # Check if MongoDB is available
        if findings_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Get dentist info from session (authentication required)
        user_email = session.get('user_id')
        
        # Get dentist's full name from database
        if dentists_collection is None:
            logger.error("Dentists collection not available")
            return jsonify({'error': 'Database connection unavailable'}), 503
            
        dentist = dentists_collection.find_one({'email': user_email})
        if not dentist:
            logger.error(f"No dentist found with email: {user_email}")
            return jsonify({'error': 'User not found in database'}), 404
            
        dentist_name = f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip()
        if not dentist_name:
            logger.error(f"Dentist name is empty for user: {user_email}")
            return jsonify({'error': 'Invalid user data'}), 400
        
        # Query findings for this patient and dentist, sorted by most recent first
        findings = list(findings_collection.find({
            'patient_id': patient_id,
            'dentist_name': dentist_name
        }).sort('created_at', -1))
        
        # Convert ObjectId to string for JSON serialization
        for finding in findings:
            finding['_id'] = str(finding['_id'])
        
        return jsonify({
            'status': 'success',
            'findings': findings
        })
        
    except Exception as e:
        logger.error(f"Get findings error: {str(e)}")
        return jsonify({'error': 'Failed to retrieve findings'}), 500

@app.route('/update-findings-comparisons', methods=['POST'])
@login_required
def update_findings_comparisons():
    try:
        if findings_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        data = request.get_json()
        findings_id = data.get('findings_id')
        compare_images = data.get('compare_images', [])
        
        if not findings_id:
            return jsonify({'error': 'Findings ID is required'}), 400
        
        from bson import ObjectId
        try:
            findings_obj_id = ObjectId(findings_id)
        except:
            return jsonify({'error': 'Invalid findings ID format'}), 400
        
        result = findings_collection.update_one(
            {'_id': findings_obj_id},
            {'$set': {'compare_images': compare_images}}
        )
        
        if result.modified_count > 0 or result.matched_count > 0:
            return jsonify({'status': 'success', 'message': 'Comparison images updated'})
        else:
            return jsonify({'error': 'Findings not found'}), 404
            
    except Exception as e:
        logger.error(f"Update findings comparisons error: {str(e)}")
        return jsonify({'error': 'Failed to update comparison images'}), 500

@app.route('/delete-patient/<patient_id>', methods=['DELETE'])
@login_required
def delete_patient(patient_id):
    """
    Delete a patient and all associated findings from the database
    """
    try:
        # Check if MongoDB is available
        if patients_collection is None or findings_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Get dentist info from session (authentication required)
        user_email = session.get('user_id')
        
        # Get dentist's full name from database
        if dentists_collection is None:
            logger.error("Dentists collection not available")
            return jsonify({'error': 'Database connection unavailable'}), 503
            
        dentist = dentists_collection.find_one({'email': user_email})
        if not dentist:
            logger.error(f"No dentist found with email: {user_email}")
            return jsonify({'error': 'User not found in database'}), 404
            
        dentist_name = f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip()
        if not dentist_name:
            logger.error(f"Dentist name is empty for user: {user_email}")
            return jsonify({'error': 'Invalid user data'}), 400
        
        # Verify patient belongs to this dentist
        from bson import ObjectId
        try:
            patient_obj_id = ObjectId(patient_id)
        except:
            return jsonify({'error': 'Invalid patient ID format'}), 400
            
        patient = patients_collection.find_one({
            '_id': patient_obj_id,
            'dentist_name': dentist_name
        })
        
        if not patient:
            return jsonify({'error': 'Patient not found or access denied'}), 404
        
        # Delete all findings associated with this patient
        findings_result = findings_collection.delete_many({
            'patient_id': patient_id,
            'dentist_name': dentist_name
        })
        
        # Delete the patient record
        patient_result = patients_collection.delete_one({
            '_id': patient_obj_id,
            'dentist_name': dentist_name
        })
        
        logger.info(f"Deleted patient {patient_id}: {patient_result.deleted_count} patient record(s), {findings_result.deleted_count} finding(s)")
        
        return jsonify({
            'status': 'success',
            'message': 'Patient and associated findings deleted successfully',
            'deleted_patient_count': patient_result.deleted_count,
            'deleted_findings_count': findings_result.deleted_count
        })
        
    except Exception as e:
        logger.error(f"Delete patient error: {str(e)}")
        return jsonify({'error': 'Failed to delete patient'}), 500

@app.route('/health')
def health_check():
    return jsonify({'status': 'healthy', 'message': 'PerioDental API is running'})

@app.route('/test-db', methods=['GET'])
def test_db():
    """Test MongoDB connection and collections"""
    try:
        if mongo_client is None:
            return jsonify({
                'status': 'error',
                'message': 'MongoDB client is None',
                'collections_available': False
            })
        
        # Test connection
        mongo_client.admin.command('ping')
        
        # Check collections
        db_names = mongo_client.list_database_names()
        collections = db.list_collection_names() if db else []
        
        # Count documents
        patient_count = patients_collection.count_documents({}) if patients_collection else 0
        findings_count = findings_collection.count_documents({}) if findings_collection else 0
        dentist_count = dentists_collection.count_documents({}) if dentists_collection else 0
        
        return jsonify({
            'status': 'success',
            'message': 'MongoDB is connected',
            'databases': db_names,
            'collections': collections,
            'document_counts': {
                'patients': patient_count,
                'findings': findings_count,
                'dentists': dentist_count
            }
        })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': f'MongoDB test failed: {str(e)}'
        }), 500

@app.route('/check-session', methods=['GET'])
def check_session():
    """Check current session status"""
    try:
        user_id = session.get('user_id')
        user_email = session.get('user_email')
        
        if user_id and dentists_collection:
            dentist = dentists_collection.find_one({'email': user_id})
            if dentist:
                return jsonify({
                    'status': 'logged_in',
                    'user_id': user_id,
                    'user_email': user_email,
                    'dentist_name': f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip(),
                    'firstname': dentist.get('firstname', ''),
                    'lastname': dentist.get('lastname', ''),
                    'clinic': dentist.get('clinic', ''),
                    'session_data': dict(session)
                })
            else:
                return jsonify({
                    'status': 'session_exists_but_no_user',
                    'user_id': user_id,
                    'session_data': dict(session)
                })
        else:
            return jsonify({
                'status': 'not_logged_in',
                'session_data': dict(session)
            })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

@app.errorhandler(413)
def too_large(e):
    return jsonify({'error': 'File too large. Maximum size is 16MB'}), 413

@app.errorhandler(404)
def not_found(e):
    return jsonify({'error': 'Endpoint not found'}), 404

@app.route('/test-session', methods=['GET'])
def test_session():
    """Test endpoint to check session status"""
    return jsonify({
        'session_data': dict(session),
        'user_id': session.get('user_id'),
        'has_user_id': 'user_id' in session
    })

@app.errorhandler(500)
def internal_error(e):
    return jsonify({'error': 'Internal server error'}), 500

if __name__ == '__main__':
    print("Starting PerioDental Web Application...")
    print("Access the application at: http://localhost:5000")
    print("API Health Check: http://localhost:5000/health")
    app.run(debug=True, use_reloader=False, host='0.0.0.0', port=5000)
