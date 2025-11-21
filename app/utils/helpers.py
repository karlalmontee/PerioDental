"""
Helper utility functions
"""
from flask import current_app


def allowed_file(filename):
    """Check if file extension is allowed"""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in current_app.config['ALLOWED_EXTENSIONS']


def get_dentist_name(dentist):
    """Get formatted dentist name from dentist document"""
    if not dentist:
        return None
    return f"{dentist.get('firstname', '')} {dentist.get('lastname', '')}".strip()
