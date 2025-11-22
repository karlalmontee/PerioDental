/* ============================================
   COMPONENTS - PATIENT MANAGEMENT
   ============================================ */

import { patientRecords, setPatientRecords } from '../config/constants.js';
import { formatDateDisplay, escapeHtml, showSuccessMessage, showErrorMessage } from '../utils/helpers.js';
import { showComparePage } from '../utils/navigation.js';
import { savePatientToDatabase, saveFindingsToDatabase } from '../api/database.js';

/**
 * Render patient table
 */
export function renderPatientTable(records = null) {
    const recordsToRender = records || patientRecords;
    const tbody = document.getElementById('patient-table-body');
    if (!tbody) return;
    
    console.log('Rendering patient table with', recordsToRender.length, 'records');
    
    if (recordsToRender.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 40px; color: #999;">
                    <div style="font-size: 48px; margin-bottom: 10px;">📋</div>
                    <div style="font-size: 16px;">No patient records found</div>
                    <div style="font-size: 14px; margin-top: 8px;">Add a patient to get started</div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = recordsToRender.map(record => {
        const firstName = escapeHtml(record.firstName || record.firstname || '');
        const lastName = escapeHtml(record.lastName || record.lastname || '');
        const age = escapeHtml(record.age || '');
        const gender = escapeHtml(record.gender || '');
        const dob = formatDateDisplay(record.dob || '');
        const currentDate = formatDateDisplay(record.currentDate || record.date_checkup || '');
        const diagnosis = escapeHtml(record.diagnosis || 'N/A');
        
        const patientId = record._id || record.id || '';
        
        return `
            <tr>
                <td>${firstName}</td>
                <td>${lastName}</td>
                <td>${age}</td>
                <td>${gender}</td>
                <td>${dob}</td>
                <td>${currentDate}</td>
                <td>${diagnosis}</td>
                <td class="action-cell">
                    <button class="btn-view" data-patient-id="${patientId}" title="View Details">
                        👁️ View
                    </button>
                    <button class="btn-delete" data-patient-id="${patientId}" title="Delete Patient">
                        🗑️ Delete
                    </button>
                </td>
            </tr>
        `;
    }).join('');
    
    console.log('✅ Patient table rendered');
}

/**
 * Filter patients based on search input
 */
export function filterPatients() {
    const searchInput = document.getElementById('patient-search');
    if (!searchInput) return;
    
    const searchTerm = searchInput.value.toLowerCase().trim();
    console.log('Filtering patients with term:', searchTerm);
    
    if (!searchTerm) {
        renderPatientTable(patientRecords);
        return;
    }
    
    const filtered = patientRecords.filter(record => {
        const firstName = (record.firstName || record.firstname || '').toLowerCase();
        const lastName = (record.lastName || record.lastname || '').toLowerCase();
        const fullName = `${firstName} ${lastName}`;
        const age = String(record.age || '');
        const gender = (record.gender || '').toLowerCase();
        const diagnosis = (record.diagnosis || '').toLowerCase();
        
        return fullName.includes(searchTerm) ||
               firstName.includes(searchTerm) ||
               lastName.includes(searchTerm) ||
               age.includes(searchTerm) ||
               gender.includes(searchTerm) ||
               diagnosis.includes(searchTerm);
    });
    
    console.log(`Found ${filtered.length} matching records`);
    renderPatientTable(filtered);
}

/**
 * Delete patient
 */
export function deletePatient(patientId) {
    console.log('Delete patient called with ID:', patientId);
    
    if (!patientId) {
        console.error('No patient ID provided');
        return;
    }
    
    const patient = patientRecords.find(p => (p._id || p.id) === patientId);
    if (!patient) {
        console.error('Patient not found:', patientId);
        showErrorMessage('Patient not found');
        return;
    }
    
    const patientName = `${patient.firstName || patient.firstname || ''} ${patient.lastName || patient.lastname || ''}`.trim();
    
    // Show confirmation modal
    const modal = document.getElementById('delete-modal');
    const patientNameSpan = document.getElementById('delete-patient-name');
    const confirmBtn = document.getElementById('confirm-delete-btn');
    
    if (modal && patientNameSpan && confirmBtn) {
        patientNameSpan.textContent = patientName;
        modal.style.display = 'flex';
        
        // Remove old listeners and add new one
        const newConfirmBtn = confirmBtn.cloneNode(true);
        confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
        
        newConfirmBtn.addEventListener('click', () => {
            confirmDeletePatient(patientId);
            modal.style.display = 'none';
        });
    }
}

/**
 * Confirm delete patient
 */
export async function confirmDeletePatient(patientId) {
    console.log('Confirming delete for patient ID:', patientId);
    
    try {
        const response = await fetch(`http://localhost:5000/delete-patient/${patientId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to delete patient');
        }
        
        // Remove from local array
        const index = patientRecords.findIndex(p => (p._id || p.id) === patientId);
        if (index > -1) {
            patientRecords.splice(index, 1);
            setPatientRecords([...patientRecords]);
        }
        
        renderPatientTable();
        showSuccessMessage('Patient deleted successfully');
        
    } catch (error) {
        console.error('Error deleting patient:', error);
        showErrorMessage('Failed to delete patient: ' + error.message);
    }
}

/**
 * Close delete modal
 */
export function closeDeleteModal() {
    const modal = document.getElementById('delete-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

/**
 * Save patient records (from Add Patient form)
 */
export async function savePatientRecords(event) {
    if (event) event.preventDefault();
    
    console.log('=== SAVE PATIENT RECORDS CALLED ===');
    
    const firstNameInput = document.getElementById('patient-firstname');
    const lastNameInput = document.getElementById('patient-lastname');
    const ageInput = document.getElementById('patient-age');
    const genderInput = document.getElementById('patient-gender');
    const dobInput = document.getElementById('patient-dob');
    const currentDateInput = document.getElementById('patient-current-date');
    const diagnosisInput = document.getElementById('patient-diagnosis');
    const confidenceInput = document.getElementById('patient-confidence');
    
    if (!firstNameInput || !lastNameInput) {
        showErrorMessage('Required form fields not found');
        return;
    }
    
    const firstName = firstNameInput.value.trim();
    const lastName = lastNameInput.value.trim();
    const age = ageInput?.value.trim() || '';
    const gender = genderInput?.value || '';
    const dob = dobInput?.value || '';
    const currentDate = currentDateInput?.value || new Date().toISOString().slice(0, 10);
    const diagnosis = diagnosisInput?.value.trim() || 'N/A';
    const confidence = confidenceInput?.value.trim() || 'N/A';
    
    if (!firstName || !lastName) {
        showErrorMessage('Please enter both first name and last name');
        return;
    }
    
    const newRecord = {
        firstName,
        lastName,
        age,
        gender,
        dob,
        currentDate,
        diagnosis,
        confidence
    };
    
    console.log('💾 SAVE PATIENT - Step 1: New record prepared:', newRecord);
    
    try {
        const patientId = await savePatientToDatabase(newRecord);
        
        if (patientId) {
            newRecord._id = patientId;
            patientRecords.push(newRecord);
            setPatientRecords([...patientRecords]);
            
            renderPatientTable();
            
            // Reset form
            if (firstNameInput) firstNameInput.value = '';
            if (lastNameInput) lastNameInput.value = '';
            if (ageInput) ageInput.value = '';
            if (genderInput) genderInput.value = '';
            if (dobInput) dobInput.value = '';
            if (currentDateInput) currentDateInput.value = '';
            if (diagnosisInput) diagnosisInput.value = '';
            if (confidenceInput) confidenceInput.value = '';
            
            showSuccessMessage('Patient record saved successfully!');
        } else {
            showErrorMessage('Failed to save patient record');
        }
    } catch (error) {
        console.error('Error in savePatientRecords:', error);
        showErrorMessage('Failed to save patient record');
    }
}
