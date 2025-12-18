"""
Patient Authentication Blueprint
Handles patient authentication and profile management
"""
from flask import Blueprint, request, jsonify, session
from datetime import datetime
from bson import ObjectId
import bcrypt
import logging
import base64

from ..database import get_collections
from ..utils.decorators import login_required, patient_login_required

logger = logging.getLogger(__name__)

bp = Blueprint('patient_auth', __name__, url_prefix='/patient')

@bp.route('/login', methods=['POST'])
def patient_login():
    """Patient login endpoint"""
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({'error': 'Email and password are required'}), 400
        
        _, _, _, patient_accounts_collection, _ = get_collections()
        
        if patient_accounts_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        user = patient_accounts_collection.find_one({'email': {'$regex': f'^{username}$', '$options': 'i'}})
        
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
                session.permanent = True
                session['user_id'] = user.get('email')
                session['user_email'] = user.get('email', '')
                session['patient_email'] = user.get('email', '')  # Add for patient_login_required decorator
                session['user_role'] = 'patient'
                return jsonify({
                    'status': 'success',
                    'message': 'Login successful',
                    'user': {
                        'email': user.get('email', ''),
                        'firstname': user.get('firstname', ''),
                        'lastname': user.get('lastname', ''),
                        'address': user.get('address', ''),
                        'phone': user.get('phone', ''),
                        'age': user.get('age', ''),
                        'gender': user.get('gender', '')
                    }
                })
        
        return jsonify({'error': 'Invalid email or password'}), 401
            
    except Exception as e:
        logger.error(f"Patient login error: {str(e)}")
        return jsonify({'error': 'Login failed'}), 500

@bp.route('/signup', methods=['POST'])
def patient_signup():
    """Patient registration endpoint"""
    try:
        data = request.get_json()
        email = data.get('email')
        password = data.get('password')
        firstname = data.get('firstname')
        lastname = data.get('lastname')
        address = data.get('address')
        phone = data.get('phone')
        age = data.get('age')
        gender = data.get('gender')
        
        if not all([email, password, firstname, lastname, address, phone, age, gender]):
            return jsonify({'error': 'All fields are required'}), 400
        
        if len(password) < 8:
            return jsonify({'error': 'Password must be at least 8 characters long'}), 400
        
        _, _, _, patient_accounts_collection, _ = get_collections()
        
        if patient_accounts_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        if patient_accounts_collection.find_one({'email': {'$regex': f'^{email}$', '$options': 'i'}}):
            return jsonify({'error': 'Email already exists'}), 409
        
        hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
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
        
        from pymongo.errors import DuplicateKeyError
        try:
            patient_accounts_collection.insert_one(new_user)
        except DuplicateKeyError:
            return jsonify({'error': 'Email already exists'}), 409
        
        session.permanent = True
        session['user_id'] = email
        session['user_email'] = email
        session['patient_email'] = email  # Add for patient_login_required decorator
        session['user_role'] = 'patient'
        
        return jsonify({
            'status': 'success',
            'message': 'Account created successfully',
            'user': {
                'email': email,
                'firstname': firstname,
                'lastname': lastname,
                'address': address,
                'phone': phone,
                'age': age,
                'gender': gender
            }
        })
        
    except Exception as e:
        logger.error(f"Patient signup error: {str(e)}")
        return jsonify({'error': 'Registration failed'}), 500

@bp.route('/update-profile', methods=['PUT'])
@login_required
def update_patient_profile():
    """Update patient profile"""
    try:
        data = request.get_json()
        firstname = data.get('firstname')
        lastname = data.get('lastname')
        address = data.get('address')
        phone = data.get('phone')
        age = data.get('age')
        gender = data.get('gender')
        
        update_fields = {}
        if firstname:
            update_fields['firstname'] = firstname
        if lastname:
            update_fields['lastname'] = lastname
        if address:
            update_fields['address'] = address
        if phone:
            update_fields['phone'] = phone
        if age:
            update_fields['age'] = age
        if gender:
            update_fields['gender'] = gender
        
        if not update_fields:
            return jsonify({'error': 'At least one field is required'}), 400
        
        _, _, _, patient_accounts_collection, _ = get_collections()
        
        if patient_accounts_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        update_fields['updated_at'] = datetime.now()
        result = patient_accounts_collection.update_one(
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
        logger.error(f"Update patient profile error: {str(e)}")
        return jsonify({'error': 'Failed to update profile'}), 500

@bp.route('/change-password', methods=['PUT'])
@login_required
def change_patient_password():
    """Change patient password"""
    try:
        data = request.get_json()
        current_password = data.get('current_password')
        new_password = data.get('new_password')
        
        if not all([current_password, new_password]):
            return jsonify({'error': 'All fields are required'}), 400
        
        if len(new_password) < 8:
            return jsonify({'error': 'New password must be at least 8 characters long'}), 400
        
        _, _, _, patient_accounts_collection, _ = get_collections()
        
        if patient_accounts_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        user = patient_accounts_collection.find_one({'email': {'$regex': f'^{session["user_id"]}$', '$options': 'i'}})
        
        if not user:
            return jsonify({'error': 'User not found'}), 404
        
        stored_password = user.get('password', '')
        if stored_password.startswith('$2b$'):
            if not bcrypt.checkpw(current_password.encode('utf-8'), stored_password.encode('utf-8')):
                return jsonify({'error': 'Current password is incorrect'}), 401
        else:
            if stored_password != current_password:
                return jsonify({'error': 'Current password is incorrect'}), 401
        
        hashed_new_password = bcrypt.hashpw(new_password.encode('utf-8'), bcrypt.gensalt())
        
        result = patient_accounts_collection.update_one(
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
        logger.error(f"Change patient password error: {str(e)}")
        return jsonify({'error': 'An error occurred'}), 500

# Comparison image endpoints moved to patient_history.py to avoid route conflicts
