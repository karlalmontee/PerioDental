/**
 * patientRecords.js - Patient Records Management
 * Handles patient table rendering, CRUD operations, edit modal, search/filter, and delete
 */

function renderPatientTable() {
    const container = document.getElementById('patient-table-container');
    if (!container) return;
    if (patientRecords.length === 0) {
        container.innerHTML = '<div class="placeholder-content"><h3>No records yet</h3><p>Add a patient via analysis to see them here.</p></div>';
        return;
    }
    
    // Sort patients by date (newest first)
    const sortedPatients = [...patientRecords].sort((a, b) => {
        const dateA = new Date(a.currentDate || a.date || 0);
        const dateB = new Date(b.currentDate || b.date || 0);
        return dateB - dateA;
    });
    
    const rows = sortedPatients.map(r => `
        <tr>
            <td>${escapeHtml(r.firstName)}</td>
            <td>${escapeHtml(r.lastName)}</td>
            <td>${r.age ?? ''}</td>
            <td>${escapeHtml(r.gender || '')}</td>
            <td>${formatDateDisplay(r.currentDate || '')}</td>
            <td>${escapeHtml(r.diagnosis || '')}</td>
            <td>${escapeHtml(r.confidence || '')}</td>
            <td class="action-cell">
                <div class="normal-actions" style="display: ${isPatientEditMode ? 'none' : 'inline-block'};">
                    <button class="btn-view" data-patient-id="${r.id}" data-action="view" style="pointer-events: auto; cursor: pointer;">View</button>
                    <button class="btn-delete" data-patient-id="${r.id}" style="pointer-events: auto; cursor: pointer;">Delete</button>
                </div>
                <div class="edit-actions" style="display: ${isPatientEditMode ? 'inline-block' : 'none'};">
                    <button class="btn-view" data-patient-id="${r.id}" data-action="edit" style="pointer-events: auto; cursor: pointer;">Edit</button>
                </div>
            </td>
        </tr>
    `).join('');
    container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
            <h3 style="margin:0;">Patient Records</h3>
            <div style="display:flex; gap:10px; align-items:center;">
                <div class="search-bar-container">
                    <input type="text" id="patient-search" class="patient-search-input" placeholder="Search patients..." oninput="filterPatients()">
                </div>
                <button id="toggle-edit-mode-btn" class="btn-view" onclick="togglePatientEditMode()" style="white-space: nowrap; min-width: 80px; display: ${isPatientEditMode ? 'none' : 'inline-block'};">Edit</button>
                <button id="done-edit-mode-btn" class="btn-view" onclick="donePatientEditMode()" style="display: ${isPatientEditMode ? 'inline-block' : 'none'}; white-space: nowrap; min-width: 80px;">Done</button>
                <button id="cancel-edit-mode-btn" class="btn-delete" onclick="cancelPatientEditMode()" style="display: ${isPatientEditMode ? 'inline-block' : 'none'}; white-space: nowrap; min-width: 80px;">Cancel</button>
            </div>
        </div>
        <div style="overflow:auto;">
            <table id="patient-table" style="width:100%; border-collapse:collapse;">
                <thead>
                    <tr>
                        <th style="text-align:left;">First Name</th>
                        <th style="text-align:left;">Last Name</th>
                        <th style="text-align:left;">Age</th>
                        <th style="text-align:left;">Gender</th>
                        <th style="text-align:left;">Date</th>
                        <th style="text-align:left;">Diagnosis</th>
                        <th style="text-align:left;">Confidence</th>
                        <th style="text-align:right;">Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows}
                </tbody>
            </table>
        </div>
    `;
    console.log('✅ Patient table rendered with', patientRecords.length, 'records');
    
    // Attach event listeners
    attachPatientTableListeners();
}

function togglePatientEditMode() {
    isPatientEditMode = true;
    patientRecordsBackup = JSON.parse(JSON.stringify(patientRecords));
    console.log('✅ Patient records backed up for cancel functionality');
    renderPatientTable();
    
    const editBtn = document.getElementById('toggle-edit-mode-btn');
    const cancelBtn = document.getElementById('cancel-edit-mode-btn');
    if (editBtn) editBtn.style.display = 'none';
    if (cancelBtn) cancelBtn.style.display = 'inline-block';
}

function cancelPatientEditMode() {
    isPatientEditMode = false;
    if (patientRecordsBackup.length > 0) {
        patientRecords = JSON.parse(JSON.stringify(patientRecordsBackup));
        console.log('✅ Patient records restored from backup - changes discarded');
    }
    renderPatientTable();
    updateDashboardMetrics();
    
    const editBtn = document.getElementById('toggle-edit-mode-btn');
    const cancelBtn = document.getElementById('cancel-edit-mode-btn');
    if (editBtn) editBtn.style.display = 'inline-block';
    if (cancelBtn) cancelBtn.style.display = 'none';
}

function donePatientEditMode() {
    isPatientEditMode = false;
    patientRecordsBackup = [];
    renderPatientTable();
    console.log('✅ Edit mode completed - all changes saved');
}

function showEditPatientModal(patientId) {
    const patient = patientRecords.find(r => r.id === patientId);
    if (!patient) {
        alert('Patient not found');
        return;
    }
    
    const modalHTML = `
        <div id="edit-patient-modal" style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); z-index: 10000; display: flex; align-items: center; justify-content: center;">
            <div class="add-patient-card" style="max-width: 600px; width: 90%; max-height: 90vh; overflow-y: auto;">
                <div class="ap-card-header">
                    <h2>Edit Patient Information</h2>
                </div>
                <form id="edit-patient-form" class="ap-form">
                    <div class="ap-grid">
                        <div class="ap-field">
                            <label for="edit-firstname">First Name</label>
                            <input id="edit-firstname" name="first_name" type="text" value="${escapeHtml(patient.firstName || '')}" required>
                        </div>
                        <div class="ap-field">
                            <label for="edit-lastname">Last Name</label>
                            <input id="edit-lastname" name="last_name" type="text" value="${escapeHtml(patient.lastName || '')}" required>
                        </div>
                        <div class="ap-field">
                            <label for="edit-age">Age</label>
                            <input id="edit-age" name="age" type="number" min="0" max="150" value="${patient.age || ''}" required>
                        </div>
                        <div class="ap-field">
                            <label for="edit-gender">Gender</label>
                            <select id="edit-gender" name="gender" required>
                                <option value="" disabled>Select</option>
                                <option ${patient.gender === 'Male' ? 'selected' : ''}>Male</option>
                                <option ${patient.gender === 'Female' ? 'selected' : ''}>Female</option>
                                <option ${patient.gender === 'Other' ? 'selected' : ''}>Other</option>
                            </select>
                        </div>
                        <div class="ap-field">
                            <label for="edit-dob">Date of Birth</label>
                            <input id="edit-dob" name="dob" type="date" value="${patient.dob || ''}" required>
                        </div>
                        <div class="ap-field">
                            <label for="edit-current-date">Current Date</label>
                            <input id="edit-current-date" name="current_date" type="date" value="${patient.currentDate || ''}" required>
                        </div>
                    </div>
                    
                    <div class="info-section" style="margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 8px;">
                        <h4 style="margin: 0 0 10px 0; color: #2c3e50;">Current Diagnosis Information</h4>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
                            <div>
                                <label style="font-weight: 600; color: #666; font-size: 13px;">Diagnosis:</label>
                                <p style="margin: 5px 0; color: #2c3e50;">${escapeHtml(patient.diagnosis || 'N/A')}</p>
                            </div>
                            <div>
                                <label style="font-weight: 600; color: #666; font-size: 13px;">Confidence:</label>
                                <p style="margin: 5px 0; color: #2c3e50;">${escapeHtml(patient.confidence || 'N/A')}</p>
                            </div>
                        </div>
                        <p style="margin: 10px 0 0 0; font-size: 12px; color: #666; font-style: italic;">Note: Diagnosis and confidence cannot be edited</p>
                    </div>
                    
                    <div class="ap-actions" style="margin-top: 20px;">
                        <button type="submit" class="btn btn-primary">Save</button>
                        <button type="button" class="btn" style="background: #dc3545; color: white;" onclick="closeEditPatientModal()">Cancel</button>
                    </div>
                </form>
            </div>
        </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    const form = document.getElementById('edit-patient-form');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            saveEditedPatient(patientId);
        });
    }
}

function closeEditPatientModal() {
    const modal = document.getElementById('edit-patient-modal');
    if (modal) {
        modal.remove();
    }
}

async function saveEditedPatient(patientId) {
    const patient = patientRecords.find(r => r.id === patientId);
    if (!patient) {
        alert('Patient not found');
        return;
    }
    
    const firstName = document.getElementById('edit-firstname').value.trim();
    const lastName = document.getElementById('edit-lastname').value.trim();
    const age = parseInt(document.getElementById('edit-age').value);
    const gender = document.getElementById('edit-gender').value;
    const dob = document.getElementById('edit-dob').value;
    const currentDate = document.getElementById('edit-current-date').value;
    
    try {
        const response = await fetch('/update-patient', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                patient_id: patientId,
                first_name: firstName,
                last_name: lastName,
                age: age,
                gender: gender,
                dob: dob,
                current_date: currentDate
            })
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const result = await response.json();
        if (result.success) {
            patient.firstName = firstName;
            patient.lastName = lastName;
            patient.age = age;
            patient.gender = gender;
            patient.dob = dob;
            patient.currentDate = currentDate;
            patient.date = currentDate;
            
            console.log('✅ Patient updated successfully');
            showSuccessMessage('Patient updated successfully!');
            
            closeEditPatientModal();
            renderPatientTable();
            updateDashboardMetrics();
            
            const comparePage = document.getElementById('compare-page');
            if (comparePage && comparePage.classList.contains('active') && currentCompareRecordId === patientId) {
                await goToCompareById(patientId);
            }
        } else {
            console.error('❌ Failed to update patient:', result.error);
            showErrorMessage('Failed to update patient: ' + result.error);
        }
    } catch (error) {
        console.error('❌ Error updating patient:', error);
    }
}

function attachPatientTableListeners() {
    // View buttons (in normal mode) and Edit buttons (in edit mode)
    document.querySelectorAll('.btn-view').forEach(btn => {
        if (btn.id === 'toggle-edit-mode-btn' || btn.id === 'done-edit-mode-btn') return;
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            
            const patientId = this.getAttribute('data-patient-id');
            const action = this.getAttribute('data-action');
            if (!patientId) return;
            
            if (action === 'edit') {
                showEditPatientModal(patientId);
            } else if (action === 'view') {
                goToCompareById(patientId);
            }
        });
    });
    
    // Delete buttons
    document.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', function() {
            const patientId = this.getAttribute('data-patient-id');
            if (patientId) deletePatientRecord(patientId);
        });
    });
}

// Delete patient function with modal
function deletePatientRecord(patientId) {
    patientToDelete = patientId;
    const modal = document.getElementById('delete-patient-modal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

function deletePatient(patientId) {
    patientToDelete = patientId;
    const modal = document.getElementById('delete-patient-modal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

function closeDeleteModal() {
    const modal = document.getElementById('delete-patient-modal');
    if (modal) {
        modal.style.display = 'none';
    }
    patientToDelete = null;
}

async function confirmDeletePatient() {
    if (patientToDelete) {
        const index = patientRecords.findIndex(r => r.id === patientToDelete);
        if (index !== -1) {
            const deletedPatient = patientRecords[index];
            const patientName = `${deletedPatient.firstName} ${deletedPatient.lastName}`;
            
            try {
                const dbPatientId = deletedPatient.patient_id || deletedPatient.id;
                
                console.log('Attempting to delete patient:', {
                    localId: patientToDelete,
                    dbId: dbPatientId,
                    patientName: patientName,
                    hasPatientId: !!deletedPatient.patient_id,
                    recordId: deletedPatient.id
                });
                
                if (dbPatientId) {
                    console.log(`Deleting patient from database with ID: ${dbPatientId}`);
                    const response = await fetch(`http://localhost:5000/delete-patient/${dbPatientId}`, {
                        method: 'DELETE',
                        credentials: 'include'
                    });
                    
                    if (!response.ok) {
                        const errorData = await response.json();
                        console.error('Database deletion failed:', errorData);
                        throw new Error(errorData.error || 'Failed to delete patient from database');
                    }
                    
                    const result = await response.json();
                    console.log('✅ Patient deleted from database:', result);
                } else {
                    console.warn('No database ID found for patient, skipping database deletion');
                }
                
                patientRecords.splice(index, 1);
                console.log('✅ Patient removed from local records');
                
                logActivity('patient_deleted', `Deleted patient: ${patientName}`, patientName);
                
                renderPatientTable();
                updateDashboardMetrics();
                createDiagnosisChart();
                showSuccessMessage('Patient record deleted successfully.');
            } catch (error) {
                console.error('Error deleting patient:', error);
                showErrorMessage('Failed to delete patient: ' + error.message);
                return;
            }
        }
    }
    closeDeleteModal();
}

// Filter patients based on search input
function filterPatients() {
    const searchInput = document.getElementById('patient-search');
    if (!searchInput) return;
    
    const searchTerm = searchInput.value.toLowerCase();
    const table = document.querySelector('#patient-table-container table');
    if (!table) return;
    
    const rows = table.querySelectorAll('tbody tr');
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        if (text.includes(searchTerm)) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
}

// Add current analysis to patient record
function addCurrentAnalysisToRecord() {
    try {
        // Check if coming from compare page - store to comparison page
        if (analysisContext === 'fromComparePage' && fromComparePagePeriapical) {
            console.log('💾 Storing periapical analysis to comparison page');
            storePeriapicalToComparePage();
            return;
        }
        
        // Check if in gingivitis workflow with periapical analysis - combine both
        if (gingivitisWorkflowActive && intraoral_analysis && periapical_analysis) {
            console.log('🔄 Combining gingivitis and periapical analyses');
            addCombinedAnalysisToRecord();
            return;
        }
        
        // Check if there was a classification error
        if (hasClassificationError) {
            showErrorMessage('Cannot add to patient record. Please use a valid dental image.');
            return;
        }
        
        if (!window.__lastAnalysis) {
            showErrorMessage('No analysis available to add.');
            return;
        }
        
        let firstName = '';
        let lastName = '';
        let ageVal = '';
        let genderVal = '';
        let dobVal = '';
        let currentDateVal = new Date().toISOString().slice(0,10);
        
        // Check if this is from periapical analysis
        if (isPeriapicalMode && currentPeriapicalPatient) {
            firstName = currentPeriapicalPatient.firstname || '';
            lastName = currentPeriapicalPatient.lastname || '';
            ageVal = currentPeriapicalPatient.age || '';
            genderVal = currentPeriapicalPatient.gender || '';
            dobVal = currentPeriapicalPatient.dob || '';
            currentDateVal = currentPeriapicalPatient.currentDate || currentDateVal;
        } else {
            // Regular mode - split patient name and get form data
            [firstName = '', lastName = ''] = (currentPatientName || '').split(' ');
            ageVal = document.getElementById('ap-age')?.value || '';
            genderVal = document.getElementById('ap-gender')?.value || '';
            dobVal = document.getElementById('ap-dob')?.value || '';
            currentDateVal = document.getElementById('ap-current-date')?.value || currentDateVal;
        }
        
        // Build diagnosis string from all detections
        const detections = window.__lastAnalysis.detections || [];
        let diagnosis = 'N/A';
        let confidence = 'N/A';
        
        if (detections.length > 0) {
            // Group detections by label and get highest confidence for each
            const conditionMap = {};
            detections.forEach(detection => {
                const label = detection.label || 'Unknown';
                const conf = parseFloat(detection.confidence) || 0;
                
                if (!conditionMap[label] || conf > conditionMap[label]) {
                    conditionMap[label] = conf;
                }
            });
            
            // Build diagnosis and confidence strings
            const uniqueLabels = Object.keys(conditionMap);
            diagnosis = uniqueLabels.join(', ');
            
            // Build confidence string with each diagnosis's highest confidence
            const confidences = uniqueLabels.map(label => 
                (conditionMap[label] * 100).toFixed(1) + '%'
            );
            confidence = confidences.join(', ');
        } else {
            // Fallback to single diagnosis if detections array is empty
            diagnosis = window.__lastAnalysis.diagnosis || 'N/A';
            confidence = window.__lastAnalysis.confidence || 'N/A';
        }

        const rec = {
            id: 'rec_' + Math.random().toString(36).slice(2),
            firstName,
            lastName,
            age: ageVal ? Number(ageVal) : null,
            gender: genderVal,
            dob: dobVal || null,
            currentDate: currentDateVal,
            diagnosis,
            confidence,
            imageUrl: window.__lastAnalysis.annotatedUrl || window.__lastAnalysis.imageUrl || '',
            originalImageUrl: window.__lastAnalysis.originalUrl || '',
            detections: window.__lastAnalysis.detections || [],
            comparisons: [],
            analysisType: isPeriapicalMode ? 'Periapical' : 'Periodontal'
        };
        // Add new patient to the beginning of the array (newest first)
        patientRecords.unshift(rec);

        // Save to MongoDB
        console.log('=== SAVING PATIENT TO DATABASE ===');
        console.log('Patient record to save:', rec);
        savePatientToDatabase(rec).then(async patientId => {
            if (patientId) {
                // Update the record in the array (not just the local variable)
                const recordInArray = patientRecords.find(r => r.id === rec.id);
                if (recordInArray) {
                    recordInArray.patient_id = patientId;
                    recordInArray.id = patientId;
                    console.log('✅ Patient saved to database with ID:', patientId);
                    
                    // Auto-save findings immediately after saving patient
                    console.log('=== AUTO-SAVING FINDINGS ===');
                    
                    // Calculate confidence values properly
                    let avgConf = 'N/A';
                    let highestConf = 'N/A';
                    let lowestConf = 'N/A';
                    
                    if (detections.length > 0) {
                        const confs = detections.map(d => parseFloat(d.confidence) * 100);
                        avgConf = (confs.reduce((a, b) => a + b, 0) / confs.length).toFixed(1) + '%';
                        highestConf = Math.max(...confs).toFixed(1) + '%';
                        lowestConf = Math.min(...confs).toFixed(1) + '%';
                    }
                    
                    const compareData = {
                        selectedImage: {
                            imageUrl: rec.originalImageUrl || rec.imageUrl,
                            patientName: `${firstName} ${lastName}`,
                            date: currentDateVal,
                            age: ageVal ? Number(ageVal) : null
                        },
                        labeledImage: {
                            imageUrl: rec.imageUrl,
                            detectedConditions: diagnosis,
                            numDetections: detections.length.toString(),
                            avgConfidence: avgConf,
                            highestConfidence: highestConf,
                            lowestConfidence: lowestConf,
                            detections: detections,
                            analyzedAt: new Date().toISOString()
                        },
                        compareImages: []
                    };
                    
                    const findingsId = await saveFindingsToDatabase(patientId, compareData);
                    if (findingsId) {
                        console.log('✅ Findings auto-saved with ID:', findingsId);
                    } else {
                        console.error('❌ Failed to auto-save findings');
                    }
                    
                    // Render table AFTER ID is updated
                    renderPatientTable();
                } else {
                    console.error('❌ Could not find record in patientRecords array');
                }
            } else {
                console.error('❌ No patient ID returned from database');
            }
        }).catch(err => {
            console.error('❌ Failed to save patient to database:', err);
        });

        // Log activity
        logActivity('patient_added', `Added patient: ${firstName} ${lastName}`, `${firstName} ${lastName}`);

        // Reset periapical mode and analysis context
        isPeriapicalMode = false;
        currentPeriapicalPatient = null;
        analysisContext = 'generic';
        currentPatientName = '';

        showSuccessMessage('Added to Patient Record');
        showDashboardPage();
        showDashboardSection('patient-list');
        
        updateDashboardMetrics();
        createDiagnosisChart();
    } catch (e) {
        console.error(e);
        showErrorMessage('Failed to add record');
    }
}

// Save patient records and findings to database (from compare page)
async function savePatientRecords() {
    try {
        if (!currentCompareRecordId) {
            showErrorMessage('No patient record selected');
            return;
        }

        const patientRecord = patientRecords.find(r => r.id === currentCompareRecordId);
        if (!patientRecord) {
            showErrorMessage('Patient record not found');
            return;
        }

        let patientId = patientRecord.patient_id;
        
        if (!patientId) {
            patientId = await savePatientToDatabase(patientRecord);
            if (!patientId) {
                showErrorMessage('Failed to save patient data');
                return;
            }
            patientRecord.patient_id = patientId;
        }

        const currentRec = patientRecords.find(r => r.id === currentCompareRecordId);

        const compareData = {
            selectedImage: {
                imageUrl: document.getElementById('compare-normal-img')?.src || '',
                patientName: document.getElementById('patient-fullname')?.textContent || '',
                date: document.getElementById('patient-date')?.textContent || '',
                age: document.getElementById('patient-age')?.textContent ? Number(document.getElementById('patient-age')?.textContent) : null
            },
            labeledImage: {
                imageUrl: document.getElementById('compare-annotated-img')?.src || '',
                detectedConditions: document.getElementById('detected-conditions')?.textContent || '',
                numDetections: document.getElementById('num-detections')?.textContent || '',
                avgConfidence: document.getElementById('avg-confidence')?.textContent || '',
                highestConfidence: document.getElementById('highest-confidence')?.textContent || '',
                lowestConfidence: document.getElementById('lowest-confidence')?.textContent || '',
                detections: currentRec?.detections || []
            },
            compareImages: savedComparisons.map(comp => ({
                image_url: comp.imageData,
                date_compared: comp.dateCompared
            }))
        };
        
        // Add periapical data if it exists
        if (currentRec && currentRec.periapicalData) {
            console.log('=== SAVING PERIAPICAL DATA ===');
            compareData.periapical = {
                originalImage: currentRec.periapicalData.originalUrl,
                labeledImage: currentRec.periapicalData.annotatedUrl,
                detections: currentRec.periapicalData.detections || [],
                analyzedAt: new Date().toISOString()
            };
        }

        const existingFindings = await checkExistingFindings(patientId);
        
        if (existingFindings) {
            console.log('Updating existing findings with compare images');
            const updated = await updateFindingsCompareImages(existingFindings._id, compareData.compareImages);
            if (!updated) {
                showErrorMessage('Failed to update comparison images');
                return;
            }
            showSuccessMessage('Comparison images updated successfully!');
        } else {
            console.log('Creating new findings document');
            const findingsId = await saveFindingsToDatabase(patientId, compareData);
            if (!findingsId) {
                showErrorMessage('Failed to save findings data');
                return;
            }
            showSuccessMessage('Patient records and findings saved successfully!');
        }
    } catch (error) {
        console.error('Error saving patient records:', error);
        showErrorMessage('Failed to save records');
    }
}
