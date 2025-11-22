"""
Main routes (static files, health checks, testing endpoints)
"""
from flask import Blueprint, send_from_directory, jsonify, session
import os
import logging

from app.database import mongo_client, db, dentists_collection, patients_collection, findings_collection

logger = logging.getLogger(__name__)

bp = Blueprint('main', __name__)


def get_base_dir():
    """Get base directory path"""
    return os.path.dirname(os.path.dirname(os.path.dirname(__file__)))


def get_upload_folder():
    """Get upload folder path"""
    base_dir = get_base_dir()
    return os.path.join(base_dir, 'Image', 'captured image')


@bp.route('/')
def index():
    """Serve main HTML page"""
    try:
        # Serve from Global Style folder
        global_style_path = os.path.join(get_base_dir(), 'Global Style')
        logger.info(f"Attempting to serve index.html from: {global_style_path}")
        
        # Check if file exists
        index_path = os.path.join(global_style_path, 'index.html')
        if not os.path.exists(index_path):
            logger.error(f"index.html not found at: {index_path}")
            return f"Error: index.html not found at {index_path}", 404
        
        return send_from_directory(global_style_path, 'index.html')
    except Exception as e:
        logger.error(f"Error serving index.html: {str(e)}")
        return f"Error: {str(e)}", 500


@bp.route('/css/<path:filename>')
def serve_css(filename):
    """Serve CSS files from Global Style/css folder"""
    css_path = os.path.join(get_base_dir(), 'Global Style', 'css')
    return send_from_directory(css_path, filename)


@bp.route('/js/<path:filename>')
def serve_js(filename):
    """Serve JavaScript files from Global Style/js folder"""
    js_path = os.path.join(get_base_dir(), 'Global Style', 'js')
    return send_from_directory(js_path, filename)


@bp.route('/<path:filename>')
def serve_static(filename):
    """Serve static files"""
    return send_from_directory(get_base_dir(), filename)


@bp.route('/uploads/<path:filename>')
def serve_uploads(filename):
    """Serve uploaded images"""
    return send_from_directory(get_upload_folder(), filename)


@bp.route('/health')
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'message': 'PerioDental API is running'})


@bp.route('/test-db', methods=['GET'])
def test_db():
    """Test MongoDB connection"""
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


@bp.route('/check-session', methods=['GET'])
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


@bp.route('/test-session', methods=['GET'])
def test_session():
    """Test endpoint for session debugging"""
    return jsonify({
        'session_data': dict(session),
        'user_id': session.get('user_id'),
        'has_user_id': 'user_id' in session
    })
