"""
Patients Blueprint
Handles patient CRUD operations
"""
from flask import Blueprint, request, jsonify, session
from datetime import datetime
from bson import ObjectId
import logging

from ..database import get_collections
from ..utils.decorators import login_required

logger = logging.getLogger(__name__)

bp = Blueprint('patients', __name__)

@bp.route('/save-patient', methods=['POST'])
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
        
        dentists_collection, patients_collection, _, _, _ = get_collections()
        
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

@bp.route('/update-patient', methods=['POST'])
@login_required
def update_patient():
    """
    Update patient information and related findings
    """
    try:
        dentists_collection, patients_collection, findings_collection, _, _ = get_collections()
        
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
        
        # Verify patient belongs to this dentist
        patient = patients_collection.find_one({
            '_id': patient_obj_id,
            'dentist_name': dentist_name
        })
        
        if not patient:
            return jsonify({'success': False, 'error': 'Patient not found or access denied'}), 404
        
        # Build update document
        update_doc = {'updated_at': datetime.now()}
        if first_name:
            update_doc['firstname'] = first_name
        if last_name:
            update_doc['lastname'] = last_name
        if age:
            update_doc['age'] = age
        if gender:
            update_doc['gender'] = gender
        if dob:
            update_doc['dob'] = dob
        if current_date:
            update_doc['date_checkup'] = current_date
        
        # Update patient record
        result = patients_collection.update_one(
            {'_id': patient_obj_id, 'dentist_name': dentist_name},
            {'$set': update_doc}
        )
        
        # Update related findings if patient name changed
        if first_name or last_name:
            full_name = f"{first_name or patient.get('firstname', '')} {last_name or patient.get('lastname', '')}".strip()
            findings_collection.update_many(
                {'patient_id': patient_id, 'dentist_name': dentist_name},
                {'$set': {'selected_image.patient_name': full_name}}
            )
        
        if result.modified_count > 0 or result.matched_count > 0:
            return jsonify({'success': True, 'message': 'Patient updated successfully'})
        else:
            return jsonify({'success': False, 'error': 'No changes made'}), 400
            
    except Exception as e:
        logger.error(f"Update patient error: {str(e)}")
        return jsonify({'success': False, 'error': 'Failed to update patient'}), 500

@bp.route('/get-patients', methods=['GET'])
@login_required
def get_patients():
    """
    Get all patients for the logged-in dentist
    """
    try:
        dentists_collection, patients_collection, _, _, _ = get_collections()
        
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

@bp.route('/delete-patient/<patient_id>', methods=['DELETE'])
@login_required
def delete_patient(patient_id):
    """
    Delete a patient and all associated findings from the database
    """
    try:
        dentists_collection, patients_collection, findings_collection, _, _ = get_collections()
        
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
