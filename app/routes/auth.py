"""
Authentication routes (login, signup, logout, profile management)
"""
from flask import Blueprint, request, jsonify, session
from datetime import datetime
import bcrypt
import logging

from app.database import dentists_collection, patients_collection, findings_collection
from app.utils import login_required

logger = logging.getLogger(__name__)

bp = Blueprint('auth', __name__)


@bp.route('/login', methods=['POST'])
def login():
    """User login endpoint"""
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({'error': 'Username and password are required'}), 400
        
        if dentists_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Find user by email (case-insensitive)
        user = dentists_collection.find_one({'email': {'$regex': f'^{username}$', '$options': 'i'}})
        
        if user:
            stored_password = user.get('password', '')
            # Check if password is hashed (bcrypt hashes start with $2b$)
            if stored_password.startswith('$2b$'):
                password_valid = bcrypt.checkpw(password.encode('utf-8'), stored_password.encode('utf-8'))
            else:
                # Legacy plain text password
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


@bp.route('/signup', methods=['POST'])
def signup():
    """User registration endpoint"""
    try:
        data = request.get_json()
        email = data.get('email')
        password = data.get('password')
        firstname = data.get('firstname')
        lastname = data.get('lastname')
        clinic = data.get('clinic')
        phone = data.get('phone')
        
        # Validate all required fields
        if not all([email, password, firstname, lastname, clinic, phone]):
            return jsonify({'error': 'All fields are required'}), 400
        
        if len(password) < 8:
            return jsonify({'error': 'Password must be at least 8 characters long'}), 400
        
        if dentists_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Check if email already exists
        if dentists_collection.find_one({'email': {'$regex': f'^{email}$', '$options': 'i'}}):
            return jsonify({'error': 'Email already exists'}), 409
        
        # Hash the password
        hashed_password = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
        
        # Create new user document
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


@bp.route('/logout', methods=['POST'])
def logout():
    """User logout endpoint"""
    logger.info(f"Logout called for user: {session.get('user_id', 'unknown')}")
    session.clear()
    logger.info("Session cleared successfully")
    return jsonify({'status': 'success', 'message': 'Logged out successfully'})


@bp.route('/check-auth', methods=['GET'])
def check_auth():
    """Check authentication status"""
    if 'user_id' in session:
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
            'user': {'email': session.get('user_email', '')}
        })
    else:
        return jsonify({'authenticated': False})


@bp.route('/update-profile', methods=['PUT'])
@login_required
def update_profile():
    """Update user profile"""
    try:
        data = request.get_json()
        
        # Build update dictionary
        update_fields = {}
        for field in ['firstname', 'lastname', 'clinic', 'phone']:
            if data.get(field):
                update_fields[field] = data.get(field)
        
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


@bp.route('/change-password', methods=['PUT'])
@login_required
def change_password():
    """Change user password"""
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
        
        # Verify current password
        stored_password = user.get('password', '')
        if stored_password.startswith('$2b$'):
            if not bcrypt.checkpw(current_password.encode('utf-8'), stored_password.encode('utf-8')):
                return jsonify({'error': 'Current password is incorrect'}), 401
        else:
            if stored_password != current_password:
                return jsonify({'error': 'Current password is incorrect'}), 401
        
        # Hash new password
        hashed_new_password = bcrypt.hashpw(new_password.encode('utf-8'), bcrypt.gensalt())
        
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


@bp.route('/delete-account', methods=['DELETE'])
@login_required
def delete_account():
    """Delete user account and all associated data"""
    try:
        if dentists_collection is None or patients_collection is None or findings_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        user_email = session.get('user_id')
        dentist = dentists_collection.find_one({'email': {'$regex': f'^{user_email}$', '$options': 'i'}})
        
        if not dentist:
            return jsonify({'error': 'User not found'}), 404
        
        dentist_name = f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip()
        
        # Delete all associated data
        findings_result = findings_collection.delete_many({'dentist_name': dentist_name})
        patients_result = patients_collection.delete_many({'dentist_name': dentist_name})
        dentist_result = dentists_collection.delete_one({'email': {'$regex': f'^{user_email}$', '$options': 'i'}})
        
        logger.info(f"Deleted {findings_result.deleted_count} findings, "
                   f"{patients_result.deleted_count} patients for dentist: {dentist_name}")
        
        if dentist_result.deleted_count > 0:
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
