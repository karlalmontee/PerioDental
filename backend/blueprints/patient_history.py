"""
Patient History Blueprint
Handles patient analysis history endpoints
"""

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
    try:
        db = get_db()
        patient_email = session.get('patient_email')
        
        # Find all history records for this patient
        history_records = list(db.patient_history.find(
            {'patient_email': patient_email}
        ).sort('date', -1))  # Sort by date, newest first
        
        # Convert ObjectId to string for JSON serialization
        for record in history_records:
            record['_id'] = str(record['_id'])
        
        return jsonify({
            'status': 'success',
            'history': history_records
        }), 200
        
    except Exception as e:
        print(f"Error getting patient history: {str(e)}")
        return jsonify({
            'status': 'error',
            'error': 'Failed to retrieve history'
        }), 500


@patient_history_bp.route('/patient/history', methods=['POST'])
@patient_login_required
def save_to_history():
    """Save a new analysis to patient history"""
    try:
        db = get_db()
        patient_email = session.get('patient_email')
        data = request.get_json()
        
        # Validate required fields
        if not data.get('diagnosis'):
            return jsonify({
                'status': 'error',
                'error': 'Diagnosis is required'
            }), 400
        
        # Create history record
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
        
        # Insert into database
        result = db.patient_history.insert_one(history_record)
        
        return jsonify({
            'status': 'success',
            'message': 'Analysis saved to history',
            'history_id': str(result.inserted_id)
        }), 201
        
    except Exception as e:
        print(f"Error saving to history: {str(e)}")
        return jsonify({
            'status': 'error',
            'error': 'Failed to save to history'
        }), 500


@patient_history_bp.route('/patient/history/<history_id>', methods=['GET'])
@patient_login_required
def get_history_item(history_id):
    """Get a specific history record"""
    try:
        db = get_db()
        patient_email = session.get('patient_email')
        
        # Find the history record
        history_record = db.patient_history.find_one({
            '_id': ObjectId(history_id),
            'patient_email': patient_email
        })
        
        if not history_record:
            return jsonify({
                'status': 'error',
                'error': 'History record not found'
            }), 404
        
        # Convert ObjectId to string
        history_record['_id'] = str(history_record['_id'])
        
        return jsonify({
            'status': 'success',
            'history': history_record
        }), 200
        
    except Exception as e:
        print(f"Error getting history item: {str(e)}")
        return jsonify({
            'status': 'error',
            'error': 'Failed to retrieve history item'
        }), 500


@patient_history_bp.route('/patient/history/<history_id>', methods=['DELETE'])
@patient_login_required
def delete_history_item(history_id):
    """Delete a specific history record"""
    try:
        db = get_db()
        patient_email = session.get('patient_email')
        
        # Delete the history record (only if it belongs to the logged-in patient)
        result = db.patient_history.delete_one({
            '_id': ObjectId(history_id),
            'patient_email': patient_email
        })
        
        if result.deleted_count == 0:
            return jsonify({
                'status': 'error',
                'error': 'History record not found or unauthorized'
            }), 404
        
        return jsonify({
            'status': 'success',
            'message': 'History record deleted successfully'
        }), 200
        
    except Exception as e:
        print(f"Error deleting history item: {str(e)}")
        return jsonify({
            'status': 'error',
            'error': 'Failed to delete history item'
        }), 500


@patient_history_bp.route('/patient/history/<history_id>', methods=['PUT'])
@patient_login_required
def update_history_item(history_id):
    """Update a specific history record"""
    try:
        db = get_db()
        patient_email = session.get('patient_email')
        data = request.get_json()
        
        # Prepare update data
        update_data = {}
        if 'diagnosis' in data:
            update_data['diagnosis'] = data['diagnosis']
        if 'confidence' in data:
            update_data['confidence'] = data['confidence']
        if 'notes' in data:
            update_data['notes'] = data['notes']
        
        if not update_data:
            return jsonify({
                'status': 'error',
                'error': 'No update data provided'
            }), 400
        
        # Update the history record
        result = db.patient_history.update_one(
            {
                '_id': ObjectId(history_id),
                'patient_email': patient_email
            },
            {'$set': update_data}
        )
        
        if result.matched_count == 0:
            return jsonify({
                'status': 'error',
                'error': 'History record not found or unauthorized'
            }), 404
        
        return jsonify({
            'status': 'success',
            'message': 'History record updated successfully'
        }), 200
        
    except Exception as e:
        print(f"Error updating history item: {str(e)}")
        return jsonify({
            'status': 'error',
            'error': 'Failed to update history item'
        }), 500


@patient_history_bp.route('/patient/history/<history_id>/comparison', methods=['POST'])
@patient_login_required
def save_comparison_image(history_id):
    """Save a comparison image to patient history"""
    print(f"=== SAVE COMPARISON IMAGE ENDPOINT HIT ===")
    print(f"history_id: {history_id}")
    try:
        db = get_db()
        patient_email = session.get('patient_email')
        print(f"patient_email from session: {patient_email}")
        
        data = request.get_json()
        print(f"Request data keys: {list(data.keys()) if data else 'None'}")
        
        image_data = data.get('imageData')
        
        if not image_data:
            print("No imageData in request")
            return jsonify({'status': 'error', 'error': 'Image data is required'}), 400
        
        print(f"imageData length: {len(image_data)}")
        
        # Create comparison image object
        comparison_image = {
            '_id': str(ObjectId()),
            'imageData': image_data,
            'dateCompared': datetime.utcnow().isoformat(),
            'addedAt': datetime.utcnow()
        }
        
        # Add to patient history (verify ownership by patient_email)
        result = db.patient_history.update_one(
            {'_id': ObjectId(history_id), 'patient_email': patient_email},
            {'$push': {'compareImages': comparison_image}}
        )
        
        print(f"Update result - matched: {result.matched_count}, modified: {result.modified_count}")
        
        if result.matched_count > 0:
            return jsonify({
                'status': 'success',
                'message': 'Comparison image saved',
                'comparisonImage': {
                    'id': comparison_image['_id'],
                    'imageData': comparison_image['imageData'],
                    'dateCompared': comparison_image['dateCompared']
                }
            }), 200
        else:
            print(f"No matching history found for id={history_id}, patient_email={patient_email}")
            return jsonify({'status': 'error', 'error': 'History item not found'}), 404
            
    except Exception as e:
        print(f"Save comparison image error: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'status': 'error', 'error': 'An error occurred'}), 500


@patient_history_bp.route('/patient/history/<history_id>/comparison/<comparison_id>', methods=['DELETE'])
@patient_login_required
def delete_comparison_image(history_id, comparison_id):
    """Delete a comparison image from patient history"""
    print(f"=== DELETE COMPARISON IMAGE ENDPOINT HIT ===")
    print(f"history_id: {history_id}, comparison_id: {comparison_id}")
    try:
        db = get_db()
        patient_email = session.get('patient_email')
        print(f"patient_email from session: {patient_email}")
        
        # Remove comparison image from patient history (verify ownership by patient_email)
        result = db.patient_history.update_one(
            {'_id': ObjectId(history_id), 'patient_email': patient_email},
            {'$pull': {'compareImages': {'_id': comparison_id}}}
        )
        
        print(f"Delete result - matched: {result.matched_count}, modified: {result.modified_count}")
        
        if result.modified_count > 0:
            return jsonify({
                'status': 'success',
                'message': 'Comparison image deleted'
            }), 200
        else:
            return jsonify({'status': 'error', 'error': 'Failed to delete comparison image'}), 500
            
    except Exception as e:
        print(f"Delete comparison image error: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'status': 'error', 'error': 'An error occurred'}), 500
