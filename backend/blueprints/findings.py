from flask import Blueprint, request, jsonify, session
from datetime import datetime
from bson import ObjectId
import logging

from ..database import get_collections
from ..utils.decorators import login_required

logger = logging.getLogger(__name__)

bp = Blueprint('findings', __name__)

@bp.route('/save-findings', methods=['POST'])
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
        
        dentists_collection, _, findings_collection, _, _ = get_collections()
        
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
                'date': datetime.fromisoformat(data.get('selected_image', {}).get('date').replace('Z', '+00:00')) if data.get('selected_image', {}).get('date') else None,
                'age': data.get('selected_image', {}).get('age')
            },
            'labeled_image': {
                'image_url': data.get('labeled_image', {}).get('image_url'),
                'detected_conditions': data.get('labeled_image', {}).get('detected_conditions'),
                'num_detections': data.get('labeled_image', {}).get('num_detections'),
                'avg_confidence': data.get('labeled_image', {}).get('avg_confidence'),
                'highest_confidence': data.get('labeled_image', {}).get('highest_confidence'),
                'lowest_confidence': data.get('labeled_image', {}).get('lowest_confidence'),
                'detections': data.get('labeled_image', {}).get('detections', [])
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
                'detected_conditions': periapical_data.get('detected_conditions', 'N/A'),
                'num_detections': periapical_data.get('num_detections', 0),
                'avg_confidence': periapical_data.get('avg_confidence', 0),
                'highest_confidence': periapical_data.get('highest_confidence', 0),
                'lowest_confidence': periapical_data.get('lowest_confidence', 0),
                'detections': periapical_data.get('detections', [])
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

@bp.route('/get-findings/<patient_id>', methods=['GET'])
@login_required
def get_findings(patient_id):
    """
    Get findings for a specific patient
    """
    try:
        dentists_collection, _, findings_collection, _, _ = get_collections()
        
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

@bp.route('/update-findings-comparisons', methods=['POST'])
@login_required
def update_findings_comparisons():
    """
    Update comparison images for existing findings
    """
    try:
        _, _, findings_collection, _, _ = get_collections()
        
        if findings_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        data = request.get_json()
        findings_id = data.get('findings_id')
        compare_images = data.get('compare_images', [])
        
        if not findings_id:
            return jsonify({'error': 'Findings ID is required'}), 400
        
        try:
            findings_obj_id = ObjectId(findings_id)
        except:
            return jsonify({'error': 'Invalid findings ID format'}), 400
        
        result = findings_collection.update_one(
            {'_id': findings_obj_id},
            {'$set': {'compare_images': compare_images, 'updated_at': datetime.now()}}
        )
        
        if result.modified_count > 0 or result.matched_count > 0:
            return jsonify({'status': 'success', 'message': 'Comparison images updated'})
        else:
            return jsonify({'error': 'Findings not found'}), 404
            
    except Exception as e:
        logger.error(f"Update findings comparisons error: {str(e)}")
        return jsonify({'error': 'Failed to update comparison images'}), 500

@bp.route('/update-periapical', methods=['POST'])
@login_required
def update_periapical():
    """
    Update periapical data for an existing patient's findings
    """
    try:
        dentists_collection, _, findings_collection, _, _ = get_collections()
        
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
            {'$set': {'periapical': periapical_data, 'updated_at': datetime.now()}}
        )
        
        if result.modified_count > 0:
            logger.info(f"Updated periapical data for patient {patient_id}")
            return jsonify({'status': 'success', 'message': 'Periapical data updated'})
        else:
            return jsonify({'error': 'Failed to update periapical data'}), 500
            
    except Exception as e:
        logger.error(f"Update periapical error: {str(e)}")
        return jsonify({'error': 'Failed to update periapical data'}), 500
