"""
Decorators for Flask routes
"""
from flask import session, jsonify
from functools import wraps

def login_required(f):
    """
    Decorator to require authentication for routes
    """
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'error': 'Authentication required'}), 401
        return f(*args, **kwargs)
    return decorated_function

def patient_login_required(f):
    """
    Decorator to require patient authentication for routes
    """
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'patient_email' not in session:
            return jsonify({'error': 'Patient authentication required'}), 401
        return f(*args, **kwargs)
    return decorated_function
