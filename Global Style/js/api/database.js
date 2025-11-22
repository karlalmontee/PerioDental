/* ============================================
   API - DATABASE OPERATIONS
   ============================================ */

import { API_BASE_URL } from '../config/constants.js';
import { showErrorMessage } from '../utils/helpers.js';

/**
 * Save patient record to MongoDB
 */
export async function savePatientToDatabase(patientRecord) {
    try {
        const patientData = {
            firstname: patientRecord.firstName,
            lastname: patientRecord.lastName,
            age: patientRecord.age,
            gender: patientRecord.gender,
            dob: patientRecord.dob || null,
            date_checkup: patientRecord.currentDate,
            diagnosis: patientRecord.diagnosis,
            confidence: patientRecord.confidence
        };

        console.log('💾 SAVE PATIENT - Step 1: Prepared data:', patientData);
        console.log('💾 SAVE PATIENT - Step 2: Sending to', `${API_BASE_URL}/save-patient`);

        const response = await fetch(`${API_BASE_URL}/save-patient`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(patientData)
        });

        console.log('💾 SAVE PATIENT - Step 3: Response status:', response.status);

        if (!response.ok) {
            const errorData = await response.json();
            console.error('❌ SAVE PATIENT - ERROR RESPONSE:', errorData);
            
            if (response.status === 401) {
                alert('Session expired. Please log in again.');
            } else if (response.status === 404) {
                alert('User not found. Please log out and log in again.');
            } else {
                alert('Failed to save patient: ' + (errorData.error || 'Unknown error'));
            }
            
            throw new Error(errorData.error || 'Failed to save patient');
        }

        const result = await response.json();
        console.log('✅ SAVE PATIENT - SUCCESS:', result);
        console.log('✅ SAVE PATIENT - Patient ID:', result.patient_id);
        return result.patient_id;
    } catch (error) {
        console.error('❌ SAVE PATIENT - EXCEPTION:', error);
        return null;
    }
}

/**
 * Save findings (compare page data) to MongoDB
 */
export async function saveFindingsToDatabase(patientId, compareData) {
    try {
        const findingsData = {
            patient_id: patientId,
            selected_image: {
                image_url: compareData.selectedImage.imageUrl,
                patient_name: compareData.selectedImage.patientName,
                date: compareData.selectedImage.date,
                age: compareData.selectedImage.age
            },
            labeled_image: {
                image_url: compareData.labeledImage.imageUrl,
                detected_conditions: compareData.labeledImage.detectedConditions,
                num_detections: compareData.labeledImage.numDetections,
                avg_confidence: compareData.labeledImage.avgConfidence,
                highest_confidence: compareData.labeledImage.highestConfidence,
                lowest_confidence: compareData.labeledImage.lowestConfidence
            },
            compare_images: compareData.compareImages
        };
        
        if (compareData.periapical) {
            console.log('=== CONVERTING PERIAPICAL DATA FOR DATABASE ===');
            findingsData.periapical = {
                original_image: compareData.periapical.originalImage,
                labeled_image: compareData.periapical.labeledImage,
                detections: compareData.periapical.detections,
                analyzed_at: compareData.periapical.analyzedAt
            };
        }

        console.log('Saving findings to database:', findingsData);

        const response = await fetch(`${API_BASE_URL}/save-findings`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(findingsData)
        });

        if (!response.ok) {
            const errorData = await response.json();
            console.error('Findings error response:', errorData);
            throw new Error(errorData.error || 'Failed to save findings');
        }

        const result = await response.json();
        console.log('Findings saved successfully:', result);
        return result.findings_id;
    } catch (error) {
        console.error('Error saving findings to database:', error);
        return null;
    }
}

/**
 * Load all patients for the logged-in dentist from MongoDB
 */
export async function loadPatientsFromDatabase() {
    try {
        console.log('Fetching patients from:', `${API_BASE_URL}/get-patients`);
        const response = await fetch(`${API_BASE_URL}/get-patients`, {
            method: 'GET',
            credentials: 'include'
        });

        console.log('Response status:', response.status);

        if (!response.ok) {
            const errorData = await response.json();
            console.error('Error response from server:', errorData);
            throw new Error(errorData.error || 'Failed to load patients');
        }

        const result = await response.json();
        console.log('Patients result from server:', result);
        return result.patients || [];
    } catch (error) {
        console.error('❌ Error loading patients from database:', error);
        return [];
    }
}

/**
 * Load findings for a specific patient from MongoDB
 */
export async function loadFindingsFromDatabase(patientId) {
    try {
        const response = await fetch(`${API_BASE_URL}/get-findings/${patientId}`, {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to load findings');
        }

        const result = await response.json();
        return result.findings || [];
    } catch (error) {
        console.error('Error loading findings from database:', error);
        return [];
    }
}
