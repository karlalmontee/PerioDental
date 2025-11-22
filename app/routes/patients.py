"""
Patient and findings management routes
"""
from flask import Blueprint, request, jsonify, session
from datetime import datetime
from bson import ObjectId
import logging

from app.database import dentists_collection, patients_collection, findings_collection
from app.utils import login_required, get_dentist_name

logger = logging.getLogger(__name__)

bp = Blueprint('patients', __name__)


def get_current_dentist():
    """Get current logged-in dentist info"""
    if dentists_collection is None:
        return None, 'Database connection unavailable'
    
    user_email = session.get('user_id')
    dentist = dentists_collection.find_one({'email': user_email})
    
    if not dentist:
        return None, 'User not found in database'
    
    dentist_name = get_dentist_name(dentist)
    if not dentist_name:
        return None, 'Invalid user data'
    
    return dentist_name, None


@bp.route('/save-patient', methods=['POST'])
@login_required
def save_patient():
    """Save patient data"""
    try:
        data = request.get_json()
        logger.info(f"Received patient data: {data}")
        
        # Validate required fields
        required_fields = ['firstname', 'lastname', 'date_checkup', 'diagnosis', 'confidence']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'Missing required field: {field}'}), 400
        
        if patients_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Get dentist info
        dentist_name, error = get_current_dentist()
        if error:
            return jsonify({'error': error}), 404 if 'not found' in error else 503
        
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
        
        result = patients_collection.insert_one(patient_data)
        patient_id = str(result.inserted_id)
        
        logger.info(f"Patient saved: {patient_id} for dentist: {dentist_name}")
        
        return jsonify({
            'status': 'success',
            'message': 'Patient saved successfully',
            'patient_id': patient_id
        })
        
    except Exception as e:
        logger.error(f"Save patient error: {str(e)}", exc_info=True)
        return jsonify({'error': f'Failed to save patient: {str(e)}'}), 500


@bp.route('/get-patients', methods=['GET'])
@login_required
def get_patients():
    """Get all patients for logged-in dentist"""
    try:
        if patients_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Get dentist info
        dentist_name, error = get_current_dentist()
        if error:
            return jsonify({'error': error}), 404 if 'not found' in error else 503
        
        # Query patients
        patients = list(patients_collection.find({'dentist_name': dentist_name}))
        
        # Convert ObjectId to string
        for patient in patients:
            patient['_id'] = str(patient['_id'])
        
        return jsonify({
            'status': 'success',
            'patients': patients
        })
        
    except Exception as e:
        logger.error(f"Get patients error: {str(e)}")
        return jsonify({'error': 'Failed to retrieve patients'}), 500


@bp.route('/update-patient', methods=['POST'])
@login_required
def update_patient():
    """Update patient information"""
    try:
        data = request.get_json()
        
        if 'patient_id' not in data:
            return jsonify({'error': 'Missing required field: patient_id'}), 400
        
        if patients_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Get dentist info
        dentist_name, error = get_current_dentist()
        if error:
            return jsonify({'error': error}), 404 if 'not found' in error else 503
        
        patient_id = data.get('patient_id')
        
        # Validate patient ID
        try:
            patient_obj_id = ObjectId(patient_id)
        except:
            return jsonify({'error': 'Invalid patient ID format'}), 400
        
        # Verify patient belongs to dentist
        patient = patients_collection.find_one({
            '_id': patient_obj_id,
            'dentist_name': dentist_name
        })
        
        if not patient:
            return jsonify({'error': 'Patient not found or access denied'}), 404
        
        # Prepare update data
        update_data = {
            'updated_at': datetime.now()
        }
        
        # Update only provided fields
        if 'first_name' in data:
            update_data['firstname'] = data['first_name']
        if 'last_name' in data:
            update_data['lastname'] = data['last_name']
        if 'age' in data:
            update_data['age'] = data['age']
        if 'gender' in data:
            update_data['gender'] = data['gender']
        if 'dob' in data:
            update_data['dob'] = data['dob']
        if 'current_date' in data:
            update_data['date_checkup'] = data['current_date']
        
        # Update patient
        result = patients_collection.update_one(
            {'_id': patient_obj_id, 'dentist_name': dentist_name},
            {'$set': update_data}
        )
        
        if result.modified_count > 0:
            logger.info(f"Updated patient {patient_id}")
            return jsonify({
                'success': True,
                'message': 'Patient updated successfully'
            })
        else:
            return jsonify({
                'success': False,
                'error': 'No changes made to patient'
            })
        
    except Exception as e:
        logger.error(f"Update patient error: {str(e)}")
        return jsonify({'success': False, 'error': f'Failed to update patient: {str(e)}'}), 500


@bp.route('/delete-patient/<patient_id>', methods=['DELETE'])
@login_required
def delete_patient(patient_id):
    """Delete patient and associated findings"""
    try:
        if patients_collection is None or findings_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Get dentist info
        dentist_name, error = get_current_dentist()
        if error:
            return jsonify({'error': error}), 404 if 'not found' in error else 503
        
        # Validate patient ID
        try:
            patient_obj_id = ObjectId(patient_id)
        except:
            return jsonify({'error': 'Invalid patient ID format'}), 400
        
        # Verify patient belongs to dentist
        patient = patients_collection.find_one({
            '_id': patient_obj_id,
            'dentist_name': dentist_name
        })
        
        if not patient:
            return jsonify({'error': 'Patient not found or access denied'}), 404
        
        # Delete findings
        findings_result = findings_collection.delete_many({
            'patient_id': patient_id,
            'dentist_name': dentist_name
        })
        
        # Delete patient
        patient_result = patients_collection.delete_one({
            '_id': patient_obj_id,
            'dentist_name': dentist_name
        })
        
        logger.info(f"Deleted patient {patient_id}: {patient_result.deleted_count} patient, "
                   f"{findings_result.deleted_count} findings")
        
        return jsonify({
            'status': 'success',
            'message': 'Patient and associated findings deleted successfully',
            'deleted_patient_count': patient_result.deleted_count,
            'deleted_findings_count': findings_result.deleted_count
        })
        
    except Exception as e:
        logger.error(f"Delete patient error: {str(e)}")
        return jsonify({'error': 'Failed to delete patient'}), 500


@bp.route('/save-findings', methods=['POST'])
@login_required
def save_findings():
    """Save findings (compare page data)"""
    try:
        data = request.get_json()
        
        if 'patient_id' not in data:
            return jsonify({'error': 'Missing required field: patient_id'}), 400
        
        if findings_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Get dentist info
        dentist_name, error = get_current_dentist()
        if error:
            return jsonify({'error': error}), 404 if 'not found' in error else 503
        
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
            'compare_images': data.get('compare_images', []),
            'created_at': datetime.now(),
            'updated_at': datetime.now()
        }
        
        # Add periapical data if exists
        if data.get('periapical'):
            periapical_data = data.get('periapical', {})
            findings_data['periapical'] = {
                'original_image': periapical_data.get('original_image') or periapical_data.get('originalImage'),
                'labeled_image': periapical_data.get('labeled_image') or periapical_data.get('labeledImage'),
                'detections': periapical_data.get('detections', []),
                'analyzed_at': periapical_data.get('analyzed_at') or periapical_data.get('analyzedAt')
            }
            logger.info(f"Periapical data included in findings")
        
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
    """Get findings for a specific patient"""
    try:
        if findings_collection is None:
            return jsonify({'error': 'Database connection unavailable'}), 503
        
        # Get dentist info
        dentist_name, error = get_current_dentist()
        if error:
            return jsonify({'error': error}), 404 if 'not found' in error else 503
        
        # Query findings
        findings = list(findings_collection.find({
            'patient_id': patient_id,
            'dentist_name': dentist_name
        }).sort('created_at', -1))
        
        # Convert ObjectId to string
        for finding in findings:
            finding['_id'] = str(finding['_id'])
        
        return jsonify({
            'status': 'success',
            'findings': findings
        })
        
    except Exception as e:
        logger.error(f"Get findings error: {str(e)}")
        return jsonify({'error': 'Failed to retrieve findings'}), 500


@bp.route('/update-periapical', methods=['POST'])
@login_required
def update_periapical():
    """Update periapical data for existing patient findings"""
    try:
        data = request.get_json()
        patient_id = data.get('patient_id')
        periapical_data = data.get('periapical_data')
        
        if not patient_id or not periapical_data:
            return jsonify({'error': 'Missing patient_id or periapical_data'}), 400
        
        # Get dentist info
        dentist_name, error = get_current_dentist()
        if error:
            return jsonify({'error': error}), 404 if 'not found' in error else 503
        
        # Find most recent finding
        finding = findings_collection.find_one(
            {'patient_id': patient_id, 'dentist_name': dentist_name},
            sort=[('created_at', -1)]
        )
        
        if not finding:
            return jsonify({'error': 'No findings found for this patient'}), 404
        
        # Update with periapical data
        result = findings_collection.update_one(
            {'_id': finding['_id']},
            {'$set': {'periapical': periapical_data}}
        )
        
        if result.modified_count > 0:
            logger.info(f"Updated periapical data for patient {patient_id}")
            return jsonify({'status': 'success', 'message': 'Periapical data updated'})
        else:
            return jsonify({'error': 'Failed to update periapical data'}), 500
            
    except Exception as e:
        logger.error(f"Update periapical error: {str(e)}")
        return jsonify({'error': 'Failed to update periapical data'}), 500
