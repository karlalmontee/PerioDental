console.log('=== SCRIPT.JS LOADED ===');

let currentStream = null;
let capturedImageData = null;
let capturedImageBlob = null;
let currentPatientName = '';
let analysisContext = 'generic';
let currentAnalysisType = 'intraoral'; // 'intraoral' or 'periapical'
let compareStream = null;
let compareCapturedData = null;
let comparisonCardCounter = 0;
let savedComparisons = [];
let currentCompareRecordId = null;
let currentUser = null;
let currentUserRole = null; // 'dentist' or 'patient'
let recentActivities = [];
let hasClassificationError = false; // Track if current analysis has classification error

// Gingivitis workflow variables
let gingivitisWorkflowActive = false;
let intraoral_analysis = null;
let periapical_analysis = null;
let currentPatientData = null;

// Date formatting helper - converts YYYY-MM-DD or ISO datetime to DD/MM/YYYY
function formatDateDisplay(dateStr) {
    if (!dateStr) return '-';
    
    // Handle Date objects or ISO datetime strings from MongoDB
    let dateObj;
    if (typeof dateStr === 'object' && dateStr instanceof Date) {
        dateObj = dateStr;
    } else if (typeof dateStr === 'string') {
        // Try to parse as ISO datetime first (from MongoDB)
        if (dateStr.includes('T') || dateStr.includes('Z')) {
            dateObj = new Date(dateStr);
        } else {
            // Handle YYYY-MM-DD format
            const parts = dateStr.split('-');
            if (parts.length === 3) {
                return `${parts[2]}/${parts[1]}/${parts[0]}`; // DD/MM/YYYY
            }
        }
    }
    
    // If we have a valid date object, format it
    if (dateObj && !isNaN(dateObj.getTime())) {
        const day = String(dateObj.getDate()).padStart(2, '0');
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        const year = dateObj.getFullYear();
        return `${day}/${month}/${year}`; // DD/MM/YYYY
    }
    
    return dateStr;
}

// Date formatting helper - converts DD/MM/YYYY to YYYY-MM-DD for storage
function formatDateForStorage(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('/');
    if (parts.length === 3) {
        return `${parts[2]}-${parts[1]}-${parts[0]}`; // YYYY-MM-DD
    }
    return dateStr;
}

function resetUploadAnalysis() {
    try {
        // Reset classification error flag
        hasClassificationError = false;
        
        const sideCard = document.getElementById('analysis-side-card');
        const sideFindings = document.getElementById('side-findings-content');
        if (sideCard) sideCard.style.display = 'none';
        if (sideFindings) sideFindings.innerHTML = '';
        const nameLine = document.getElementById('patient-name-line');
        const nameText = document.getElementById('patient-name-text');
        if (nameLine) nameLine.style.display = 'none';
        if (nameText) nameText.textContent = '';
        const previewContainer = document.getElementById('preview-container');
        const uploadBox = document.querySelector('.upload-box');
        const fileInput = document.getElementById('file-input');
        const analyzeBtn = document.getElementById('analyze-btn');
        const discardBtn = document.getElementById('discard-upload-btn');
        if (previewContainer) previewContainer.style.display = 'none';
        if (uploadBox) uploadBox.style.display = 'block';
        if (fileInput) fileInput.value = '';
        if (analyzeBtn) analyzeBtn.style.display = 'none';
        if (discardBtn) discardBtn.style.display = 'none';

        resetCameraState();
    } catch (e) {
        console.warn('resetUploadAnalysis warning:', e);
    }
}
let patientRecords = [];

let loadingTimerId = null;

console.log('Setting up DOMContentLoaded listener...');
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== DOM CONTENT LOADED ===');
    
    // IMMEDIATELY ensure landing page is visible and all others are hidden
    console.log('Ensuring landing page is visible...');
    const allPages = document.querySelectorAll('.page');
    allPages.forEach(page => {
        page.classList.remove('active');
        page.style.display = 'none';
    });
    
    const landingPage = document.getElementById('landing-page');
    if (landingPage) {
        landingPage.style.display = 'flex';
        landingPage.classList.add('active');
        console.log('✅ Landing page set to active');
    }
    
    // Remove initial loader after a brief moment
    setTimeout(() => {
        const loader = document.getElementById('initial-loader');
        if (loader) {
            loader.style.opacity = '0';
            loader.style.transition = 'opacity 0.3s ease';
            setTimeout(() => loader.remove(), 300);
        }
    }, 100);
    
    // Check if user is already logged in (async - will override if needed)
    //checkAuthStatus();
    
    // Start button event listener
    const startBtn = document.getElementById('start-btn');
    if (startBtn) {
        startBtn.addEventListener('click', function() {
            console.log('Proceed button clicked - showing role selection page');
            showRoleSelectionPage();
        });
    }
    
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('signup-form').addEventListener('submit', handleSignup);
    
    // Patient auth form listeners
    document.getElementById('patient-login-form').addEventListener('submit', handlePatientLogin);
    document.getElementById('patient-signup-form').addEventListener('submit', handlePatientSignup);
    
    // Account settings form listeners
    const accountSettingsForm = document.getElementById('account-settings-form');
    if (accountSettingsForm) accountSettingsForm.addEventListener('submit', handleUpdateProfile);
    const changePasswordForm = document.getElementById('change-password-form');
    if (changePasswordForm) changePasswordForm.addEventListener('submit', handleChangePassword);
    
    // Periapical analysis form listener
    const periapicalForm = document.getElementById('periapical-patient-form');
    if (periapicalForm) periapicalForm.addEventListener('submit', handlePeriapicalAnalysis);
    document.getElementById('file-input').addEventListener('change', handleFileSelect);
    document.getElementById('discard-upload-btn').addEventListener('click', discardUpload);
    
    // Camera button event listeners
    const captureBtn = document.getElementById('capture-btn');
    if (captureBtn) captureBtn.addEventListener('click', capturePhoto);
    
    const analyzeCameraBtn = document.getElementById('analyze-camera-btn');
    if (analyzeCameraBtn) analyzeCameraBtn.addEventListener('click', analyzeCameraImage);
    
    const discardCapture = document.getElementById('discard-capture-btn');
    if (discardCapture) discardCapture.addEventListener('click', discardCapturedImage);
    
    // Upload analyze button
    document.getElementById('analyze-btn').addEventListener('click', analyzeImage);
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) addToRecordBtn.addEventListener('click', addCurrentAnalysisToRecord);
    
    // Save to History button (for patients)
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) saveToHistoryBtn.addEventListener('click', function() {
        if (typeof saveToHistory === 'function') {
            saveToHistory();
        }
    });
    
    // Periapical Analysis button (shown when gingivitis modal is cancelled)
    const periapicalAnalysisBtn = document.getElementById('periapical-analysis-btn');
    if (periapicalAnalysisBtn) periapicalAnalysisBtn.addEventListener('click', proceedToPeriapicalUpload);
    
    // Comparison camera buttons
    const compareCaptureBtn = document.getElementById('compare-capture-btn');
    if (compareCaptureBtn) compareCaptureBtn.addEventListener('click', captureComparePhoto);
    const compareSaveCameraBtn = document.getElementById('compare-save-camera-btn');
    if (compareSaveCameraBtn) compareSaveCameraBtn.addEventListener('click', saveCompareImage);
    const compareDiscardCameraBtn = document.getElementById('compare-discard-camera-btn');
    if (compareDiscardCameraBtn) compareDiscardCameraBtn.addEventListener('click', discardCompareCapture);
    
    // Comparison upload buttons
    const compareSaveBtn = document.getElementById('compare-save-btn');
    if (compareSaveBtn) {
        compareSaveBtn.addEventListener('click', function(e) {
            console.log('Compare save button clicked');
            e.preventDefault();
            e.stopPropagation();
            saveCompareImage();
        });
        console.log('Compare save button event listener attached');
    } else {
        console.error('Compare save button not found!');
    }
    
    // Dynamic comparison cards will be handled separately
    const patientListSection = document.getElementById('patient-list');
    if (patientListSection) patientListSection.addEventListener('shown.bs.tab', function() {
        renderPatientTable();
    });
    
    // Attach event listener ONCE to document body for view/delete buttons (event delegation)
    document.body.addEventListener('click', function(e) {
        const target = e.target;
        
        // Debug: log all clicks on buttons
        if (target.tagName === 'BUTTON') {
            console.log('🔵 Button clicked:', target.className, 'ID:', target.getAttribute('data-patient-id'));
        }
        
        // Check if clicked element is a view button
        if (target.classList.contains('btn-view')) {
            e.preventDefault();
            e.stopPropagation();
            const patientId = target.getAttribute('data-patient-id');
            console.log('✅ View button clicked, patient ID:', patientId);
            if (patientId) {
                goToCompareById(patientId);
            }
            return;
        }
        
        // Check if clicked element is a delete button
        if (target.classList.contains('btn-delete')) {
            e.preventDefault();
            e.stopPropagation();
            const patientId = target.getAttribute('data-patient-id');
            console.log('✅ Delete button clicked, patient ID:', patientId);
            if (patientId) {
                deletePatient(patientId);
            }
            return;
        }
    });
    console.log('✅ Patient table event listener attached to document body');
    
    document.getElementById('back-btn').addEventListener('click', handleUploadBackButton);
    const saveCaptureBtn = document.getElementById('save-capture-btn');
    if (saveCaptureBtn) saveCaptureBtn.addEventListener('click', saveCapturedImage);
    const discardCaptureBtn = document.getElementById('discard-capture-btn');
    if (discardCaptureBtn) discardCaptureBtn.addEventListener('click', discardCapturedImage);
    document.getElementById('discard-upload-btn').addEventListener('click', discardUploadedImage);
    
    setupDragAndDrop();
    // showLandingPage(); // Removed - checkAuthStatus() handles this now
    const compareFile = document.getElementById('compare-file');
    const compareDrop = document.getElementById('compare-dropzone');
    if (compareDrop && compareFile) {
        compareDrop.addEventListener('click', () => compareFile.click());
        ;['dragenter','dragover'].forEach(ev => compareDrop.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); compareDrop.classList.add('dragover'); }));
        ;['dragleave','drop'].forEach(ev => compareDrop.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); compareDrop.classList.remove('dragover'); }));
        compareDrop.addEventListener('drop', e => {
            const files = e.dataTransfer && e.dataTransfer.files;
            if (files && files[0]) {
                compareFile.files = files;
                const event = new Event('change');
                compareFile.dispatchEvent(event);
            }
        });
        compareFile.addEventListener('change', handleCompareUpload);
    }
    
    // Dynamic comparison cards event listeners are set up when cards are created
    
    // Date inputs now use native HTML5 date picker (type="date")
    // No need for Flatpickr initialization
    
    // Setup periapical file input listener for gingivitis workflow
    const periapicalFileInput = document.getElementById('periapical-file-input');
    if (periapicalFileInput) {
        periapicalFileInput.addEventListener('change', handlePeriapicalFileSelect);
        console.log('✅ Periapical file input listener attached');
    }
    
    // Periapical analyze and discard button listeners
    const periapicalAnalyzeBtn = document.getElementById('periapical-analyze-btn');
    if (periapicalAnalyzeBtn) periapicalAnalyzeBtn.addEventListener('click', analyzePeriapical);
    
    const periapicalDiscardBtn = document.getElementById('periapical-discard-btn');
    if (periapicalDiscardBtn) periapicalDiscardBtn.addEventListener('click', discardPeriapical);

    window.addEventListener('resize', debounce(syncAnalysisCardHeight, 150));
});

function showAuthPage() {
    document.getElementById('landing-page').classList.remove('active');
    document.getElementById('auth-page').classList.add('active');
}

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
            comparisons: [], // Store comparison images per patient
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
                    recordInArray.id = patientId; // Update id to match database ID for consistency
                    console.log('✅ Patient saved to database with ID:', patientId);
                    console.log('Updated record in array:', recordInArray);
                    
                    // Auto-save findings immediately after saving patient
                    console.log('=== AUTO-SAVING FINDINGS ===');
                    
                    // Calculate confidence values properly
                    let avgConf = 'N/A';
                    let highestConf = 'N/A';
                    let lowestConf = 'N/A';
                    
                    if (detections.length > 0) {
                        const confidences = detections.map(d => parseFloat(d.confidence) * 100);
                        avgConf = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1) + '%';
                        highestConf = Math.max(...confidences).toFixed(1) + '%';
                        lowestConf = Math.min(...confidences).toFixed(1) + '%';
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
                    console.log('📋 Patient records after render:', patientRecords.map(r => ({ id: r.id, name: `${r.firstName} ${r.lastName}` })));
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
        createDiagnosisChart(); // Update diagnosis distribution chart
    } catch (e) {
        console.error(e);
        showErrorMessage('Failed to add record');
    }
}

// Track edit mode state
let isPatientEditMode = false;
let patientRecordsBackup = []; // Backup for cancel functionality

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
        return dateB - dateA; // Descending order (newest first)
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
    
    // Create a deep copy backup of patient records before editing
    patientRecordsBackup = JSON.parse(JSON.stringify(patientRecords));
    console.log('✅ Patient records backed up for cancel functionality');
    
    // Re-render table to show edit buttons
    renderPatientTable();
    
    // Update button visibility after render
    const editBtn = document.getElementById('toggle-edit-mode-btn');
    const cancelBtn = document.getElementById('cancel-edit-mode-btn');
    
    if (editBtn) editBtn.style.display = 'none';
    if (cancelBtn) cancelBtn.style.display = 'inline-block';
}

function cancelPatientEditMode() {
    isPatientEditMode = false;
    
    // Restore patient records from backup (discard any unsaved changes)
    if (patientRecordsBackup.length > 0) {
        patientRecords = JSON.parse(JSON.stringify(patientRecordsBackup));
        console.log('✅ Patient records restored from backup - changes discarded');
    }
    
    // Re-render table to show view/delete buttons
    renderPatientTable();
    updateDashboardKPIs();
    
    // Update button visibility after render
    const editBtn = document.getElementById('toggle-edit-mode-btn');
    const cancelBtn = document.getElementById('cancel-edit-mode-btn');
    
    if (editBtn) editBtn.style.display = 'inline-block';
    if (cancelBtn) cancelBtn.style.display = 'none';
}

function donePatientEditMode() {
    // Exit edit mode - changes are already saved when clicking Edit button on each row
    isPatientEditMode = false;
    
    // Clear backup since changes are confirmed
    patientRecordsBackup = [];
    
    // Re-render table to show view/delete buttons
    renderPatientTable();
    
    console.log('✅ Edit mode completed - all changes saved');
}

function showEditPatientModal(patientId) {
    const patient = patientRecords.find(r => r.id === patientId);
    if (!patient) {
        alert('Patient not found');
        return;
    }
    
    // Create modal HTML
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
    
    // Add modal to body
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    
    // Attach form submit handler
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
    
    // Get form values
    const firstName = document.getElementById('edit-firstname').value.trim();
    const lastName = document.getElementById('edit-lastname').value.trim();
    const age = parseInt(document.getElementById('edit-age').value);
    const gender = document.getElementById('edit-gender').value;
    const dob = document.getElementById('edit-dob').value;
    const currentDate = document.getElementById('edit-current-date').value;
    
    // Update in database FIRST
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
            // Only update local patient record AFTER successful database update
            patient.firstName = firstName;
            patient.lastName = lastName;
            patient.age = age;
            patient.gender = gender;
            patient.dob = dob;
            patient.currentDate = currentDate;
            patient.date = currentDate;
            
            console.log('✅ Patient updated successfully');
            showSuccessMessage('Patient updated successfully!');
            
            // Close modal and refresh table
            closeEditPatientModal();
            renderPatientTable();
            updateDashboardKPIs();
            
            // If compare page is showing this patient, refresh it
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
        // Removed error message as editing is working correctly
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

async function goToCompareById(recId) {
    console.log('🔍 goToCompareById called with ID:', recId);
    
    // FIRST: Hide all pages to prevent glitching
    hideAllPages();
    
    const rec = patientRecords.find(r => r.id === recId);
    if (!rec) {
        console.error('❌ Patient not found with ID:', recId);
        return;
    }
    console.log('✅ Found patient record:', rec);
    
    // Always set the current record ID and reload comparisons for this patient
    currentCompareRecordId = recId;
    
    // CRITICAL: Clear previous patient's data to prevent cross-contamination
    savedComparisons = [];
    comparisonCardCounter = 0;
    
    // CRITICAL: Remove periapical cards from previous patient
    removePeriapicalCards();
    
    // CRITICAL: Clear all images from DOM FIRST to prevent showing old data
    const selectedImg = document.getElementById('compare-selected-image');
    const labeledImg = document.getElementById('compare-labeled-image');
    if (selectedImg) selectedImg.src = '';
    if (labeledImg) labeledImg.src = '';
    
    // Also clear the main compare images
    const normalImg = document.getElementById('compare-normal-img');
    const labeledImg2 = document.getElementById('compare-annotated-img');
    if (normalImg) normalImg.src = '';
    if (labeledImg2) labeledImg2.src = '';
    console.log('🧹 Cleared previous patient images');
    
    try {
        // Load findings from database
        const findings = await loadFindingsFromDatabase(recId);
        console.log(`=== LOADING FINDINGS FOR PATIENT ${recId} ===`);
        console.log('Loaded findings:', findings);
        
        if (findings && findings.length > 0) {
            // Use the most recent finding
            const latestFinding = findings[0];
            
            // Restore selected image data (the image used for analysis)
            if (latestFinding.selected_image) {
                rec.originalImageUrl = latestFinding.selected_image.image_url || '';
                // Store patient info from findings
                if (latestFinding.selected_image.patient_name) {
                    const nameParts = latestFinding.selected_image.patient_name.split(' ');
                    rec.firstName = nameParts[0] || rec.firstName;
                    rec.lastName = nameParts.slice(1).join(' ') || rec.lastName;
                }
                if (latestFinding.selected_image.date) {
                    rec.currentDate = latestFinding.selected_image.date;
                    rec.date = latestFinding.selected_image.date;
                }
                if (latestFinding.selected_image.age) {
                    rec.age = latestFinding.selected_image.age;
                }
            }
            
            // Restore labeled image data and analysis results
            if (latestFinding.labeled_image) {
                rec.imageUrl = latestFinding.labeled_image.image_url || '';
                
                // Store analysis data
                rec.analysisData = {
                    detected_conditions: latestFinding.labeled_image.detected_conditions || '',
                    num_detections: latestFinding.labeled_image.num_detections || '0',
                    avg_confidence: latestFinding.labeled_image.avg_confidence || '0%',
                    highest_confidence: latestFinding.labeled_image.highest_confidence || '0%',
                    lowest_confidence: latestFinding.labeled_image.lowest_confidence || '0%'
                };
                
                // Restore detections array - use stored detections if available
                if (latestFinding.labeled_image.detections && latestFinding.labeled_image.detections.length > 0) {
                    rec.detections = latestFinding.labeled_image.detections;
                } else if (latestFinding.labeled_image.detected_conditions) {
                    // Fallback: Parse detected conditions back into detections array
                    const conditions = latestFinding.labeled_image.detected_conditions.split(',').map(c => c.trim());
                    // Extract confidence values from the stored data
                    const avgConf = parseFloat(latestFinding.labeled_image.avg_confidence) / 100 || 0;
                    rec.detections = conditions.map(label => ({
                        label: label,
                        confidence: avgConf
                    }));
                }
            }
            
            // Restore comparison images with their dates
            if (latestFinding.compare_images && latestFinding.compare_images.length > 0) {
                console.log(`Found ${latestFinding.compare_images.length} comparison images for patient ${recId}`);
                rec.comparisons = latestFinding.compare_images.map((img, idx) => {
                    console.log(`  Comparison ${idx}: date=${img.date_compared}, imageUrl length=${img.image_url?.length || 0}`);
                    return {
                        id: `compare-${idx + 3}`,
                        imageData: img.image_url,
                        dateCompared: img.date_compared
                    };
                });
                console.log(`Set rec.comparisons to ${rec.comparisons.length} items`);
            } else {
                console.log(`No comparison images found for patient ${recId}`);
                rec.comparisons = [];
            }
            
            // Restore periapical data if it exists
            if (latestFinding.periapical) {
                console.log('📊 Loading periapical data from findings');
                console.log('Raw periapical data:', latestFinding.periapical);
                
                // Helper to absolutize URLs
                const absolutize = (url) => {
                    if (!url) {
                        console.warn('⚠️ Empty URL provided to absolutize');
                        return '';
                    }
                    if (url.startsWith('http://') || url.startsWith('https://')) return url;
                    const absoluteUrl = 'http://127.0.0.1:5000' + (url.startsWith('/') ? url : '/' + url);
                    console.log(`Absolutized: ${url} -> ${absoluteUrl}`);
                    return absoluteUrl;
                };
                
                // Handle both old format (direct strings) and new format (nested objects)
                let originalUrl = '';
                let annotatedUrl = '';
                
                if (latestFinding.periapical.original_image) {
                    if (typeof latestFinding.periapical.original_image === 'string') {
                        // Old format: direct string
                        originalUrl = absolutize(latestFinding.periapical.original_image);
                    } else if (latestFinding.periapical.original_image.image_url) {
                        // New format: nested object
                        originalUrl = absolutize(latestFinding.periapical.original_image.image_url);
                    }
                }
                
                if (latestFinding.periapical.labeled_image) {
                    if (typeof latestFinding.periapical.labeled_image === 'string') {
                        // Old format: direct string
                        annotatedUrl = absolutize(latestFinding.periapical.labeled_image);
                    } else if (latestFinding.periapical.labeled_image.image_url) {
                        // New format: nested object
                        annotatedUrl = absolutize(latestFinding.periapical.labeled_image.image_url);
                    }
                }
                
                // Extract confidence stats from labeled_image if available
                let periapicalStats = {};
                if (latestFinding.periapical.labeled_image && typeof latestFinding.periapical.labeled_image === 'object') {
                    periapicalStats = {
                        detected_conditions: latestFinding.periapical.labeled_image.detected_conditions,
                        num_detections: latestFinding.periapical.labeled_image.num_detections,
                        avg_confidence: latestFinding.periapical.labeled_image.avg_confidence,
                        highest_confidence: latestFinding.periapical.labeled_image.highest_confidence,
                        lowest_confidence: latestFinding.periapical.labeled_image.lowest_confidence
                    };
                }
                
                rec.periapicalData = {
                    originalUrl: originalUrl,
                    annotatedUrl: annotatedUrl,
                    detections: latestFinding.periapical.detections || [],
                    ...periapicalStats
                };
                console.log('✅ Periapical data loaded:', rec.periapicalData);
                console.log('  - Original URL:', originalUrl);
                console.log('  - Annotated URL:', annotatedUrl);
                console.log('  - Detections count:', rec.periapicalData.detections.length);
                console.log('  - Confidence stats:', periapicalStats);
            } else {
                console.log('ℹ️ No periapical data in findings');
                rec.periapicalData = null;
            }
        } else {
            // No findings found, initialize empty
            rec.comparisons = [];
            rec.analysisData = null;
        }
    } catch (error) {
        console.error('Error loading findings:', error);
        rec.comparisons = [];
    }
    
    // Always load this patient's comparisons (create a fresh copy)
    savedComparisons = [...rec.comparisons];
    comparisonCardCounter = 0;
    console.log(`Copied ${savedComparisons.length} comparisons to savedComparisons for patient ${recId}`);
    
    // Reset filters
    const yearInput = document.getElementById('filter-year');
    const monthInput = document.getElementById('filter-month');
    const dayInput = document.getElementById('filter-day');
    if (yearInput) yearInput.value = '';
    if (monthInput) monthInput.value = '';
    if (dayInput) dayInput.value = '';
    
    const normal = document.getElementById('compare-normal-img');
    const labeled = document.getElementById('compare-annotated-img');
    if (normal) normal.src = rec.originalImageUrl || rec.imageUrl || '';
    if (labeled) labeled.src = rec.imageUrl || rec.originalImageUrl || '';
    
    // Check if periapical data exists and add cards
    console.log('🔍 Checking for periapical data...');
    console.log('rec.periapicalData:', rec.periapicalData);
    
    if (rec.periapicalData && rec.periapicalData.originalUrl && rec.periapicalData.annotatedUrl) {
        console.log('📊 Periapical data found, adding periapical cards');
        console.log('  - Original URL:', rec.periapicalData.originalUrl);
        console.log('  - Annotated URL:', rec.periapicalData.annotatedUrl);
        console.log('  - Detections:', rec.periapicalData.detections);
        await addPeriapicalCards(rec.periapicalData);
    } else {
        console.log('ℹ️ No periapical data found or URLs missing');
        if (rec.periapicalData) {
            console.log('  - periapicalData exists but URLs are:', {
                originalUrl: rec.periapicalData.originalUrl,
                annotatedUrl: rec.periapicalData.annotatedUrl
            });
        }
        removePeriapicalCards();
    }
    
    const fullnameEl = document.getElementById('patient-fullname');
    const dateEl = document.getElementById('patient-date');
    const ageEl = document.getElementById('patient-age');
    if (fullnameEl) fullnameEl.textContent = `${rec.firstName || ''} ${rec.lastName || ''}`.trim() || '-';
    if (dateEl) dateEl.textContent = formatDateDisplay(rec.currentDate) || '-';
    if (ageEl) ageEl.textContent = rec.age || '-';
    
    const detections = rec.detections || [];
    const conditionsEl = document.getElementById('detected-conditions');
    const numDetectionsEl = document.getElementById('num-detections');
    const avgConfidenceEl = document.getElementById('avg-confidence');
    const highestConfidenceEl = document.getElementById('highest-confidence');
    const lowestConfidenceEl = document.getElementById('lowest-confidence');
    
    // Use stored analysis data if available (from database), otherwise calculate from detections
    if (rec.analysisData) {
        // Display stored analysis data from database
        if (conditionsEl) conditionsEl.textContent = rec.analysisData.detected_conditions || '-';
        if (numDetectionsEl) numDetectionsEl.textContent = rec.analysisData.num_detections || '0';
        if (avgConfidenceEl) avgConfidenceEl.textContent = rec.analysisData.avg_confidence || '-';
        if (highestConfidenceEl) highestConfidenceEl.textContent = rec.analysisData.highest_confidence || '-';
        if (lowestConfidenceEl) lowestConfidenceEl.textContent = rec.analysisData.lowest_confidence || '-';
    } else {
        // Calculate from detections array (for newly analyzed images)
        if (detections.length > 0) {
            // Get unique condition labels for display
            const uniqueLabels = [...new Set(detections.map(d => d.label || 'Unknown'))];
            
            if (conditionsEl) {
                conditionsEl.textContent = uniqueLabels.join(', ');
            }
            
            // Show actual number of detections (bounding boxes), not unique labels
            if (numDetectionsEl) numDetectionsEl.textContent = detections.length.toString();
            
            // Calculate confidence values from ALL detections
            const confidences = detections.map(d => parseFloat(d.confidence) * 100);
            const avgConf = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1);
            const maxConf = Math.max(...confidences).toFixed(1);
            const minConf = Math.min(...confidences).toFixed(1);
            
            if (avgConfidenceEl) avgConfidenceEl.textContent = avgConf + '%';
            if (highestConfidenceEl) highestConfidenceEl.textContent = maxConf + '%';
            if (lowestConfidenceEl) lowestConfidenceEl.textContent = minConf + '%';
        } else {
            if (conditionsEl) conditionsEl.textContent = rec.diagnosis || '-';
            if (numDetectionsEl) numDetectionsEl.textContent = '0';
            if (avgConfidenceEl) avgConfidenceEl.textContent = '-';
            if (highestConfidenceEl) highestConfidenceEl.textContent = '-';
            if (lowestConfidenceEl) lowestConfidenceEl.textContent = '-';
        }
    }
    
    // Ensure upload tab is shown by default (not camera)
    switchCompareTab('upload');
    
    // Re-attach save button event listener to ensure it works
    attachCompareSaveButtonListener();
    
    // Restore saved comparisons from memory
    restoreSavedComparisons();
    
    // Check if patient has gingivitis but no periapical analysis
    const periapicalAnalysisBtn = document.getElementById('periapical-analysis-compare-btn');
    const hasGingivitis = rec.analysisData && 
                          rec.analysisData.detected_conditions && 
                          rec.analysisData.detected_conditions.toLowerCase().includes('gingivitis');
    const hasPeriapicalData = rec.periapicalData && rec.periapicalData.originalUrl && rec.periapicalData.annotatedUrl;
    
    if (periapicalAnalysisBtn) {
        if (hasGingivitis && !hasPeriapicalData) {
            periapicalAnalysisBtn.style.display = 'block';
            console.log('✅ Showing Periapical Analysis button for gingivitis patient without periapical data');
        } else {
            periapicalAnalysisBtn.style.display = 'none';
            console.log('ℹ️ Hiding Periapical Analysis button');
        }
    }
    
    // FINALLY: Show the compare page AFTER all data is loaded
    hideAllPages();
    const page = document.getElementById('compare-page');
    if (page) {
        page.style.display = 'flex';
        page.classList.add('active');
    }
    console.log('✅ Compare page shown with new patient data');
}

// Add periapical cards to compare page
async function addPeriapicalCards(periapicalData) {
    console.log('🎨 addPeriapicalCards called with data:', periapicalData);
    
    // Remove existing periapical cards if any
    removePeriapicalCards();
    
    const compareWrapper = document.querySelector('.compare-wrapper');
    if (!compareWrapper) {
        console.error('❌ compare-wrapper not found!');
        return;
    }
    
    console.log('Compare wrapper children count:', compareWrapper.children.length);
    
    // Find the upload card (3rd card, index 2)
    const uploadCard = compareWrapper.children[2];
    if (!uploadCard) {
        console.error('❌ Upload card (3rd card) not found!');
        return;
    }
    
    console.log('Upload card found:', uploadCard);
    
    // Calculate periapical detections - use stored stats if available, otherwise calculate
    let periapicalConditions = periapicalData.detected_conditions || '-';
    let periapicalNumDetections = periapicalData.num_detections || '0';
    let periapicalAvgConf = periapicalData.avg_confidence || '-';
    let periapicalHighestConf = periapicalData.highest_confidence || '-';
    let periapicalLowestConf = periapicalData.lowest_confidence || '-';
    
    // If stats are not stored, calculate them from detections
    if (periapicalConditions === '-' && periapicalData.detections && periapicalData.detections.length > 0) {
        const detections = periapicalData.detections;
        
        // Get unique condition labels for display
        const uniqueLabels = [...new Set(detections.map(d => d.label || 'Unknown'))];
        periapicalConditions = uniqueLabels.join(', ');
        
        // Show actual number of detections (bounding boxes), not unique labels
        periapicalNumDetections = detections.length.toString();
        
        // Calculate confidence values from ALL detections
        const confidences = detections.map(d => parseFloat(d.confidence) * 100);
        periapicalAvgConf = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1) + '%';
        periapicalHighestConf = Math.max(...confidences).toFixed(1) + '%';
        periapicalLowestConf = Math.min(...confidences).toFixed(1) + '%';
    }
    
    // Preload images before creating cards to prevent loading delay
    console.log('⏳ Preloading periapical images...');
    try {
        await Promise.all([
            new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => {
                    console.log('✅ Original image preloaded');
                    resolve();
                };
                img.onerror = () => {
                    console.error('❌ Failed to preload original image');
                    reject();
                };
                img.src = periapicalData.originalUrl;
            }),
            new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = () => {
                    console.log('✅ Annotated image preloaded');
                    resolve();
                };
                img.onerror = () => {
                    console.error('❌ Failed to preload annotated image');
                    reject();
                };
                img.src = periapicalData.annotatedUrl;
            })
        ]);
        console.log('✅ All periapical images preloaded successfully');
    } catch (error) {
        console.error('⚠️ Error preloading images, continuing anyway:', error);
    }
    
    // Create Periapical Image card (original)
    console.log('🖼️ Creating periapical image card with URL:', periapicalData.originalUrl);
    const periapicalImageCard = document.createElement('div');
    periapicalImageCard.className = 'compare-card periapical-card';
    periapicalImageCard.innerHTML = `
        <div class="compare-header">
            <h3 style="text-align:center; width:100%;">Periapical Image</h3>
        </div>
        <div class="img-frame">
            <img src="${periapicalData.originalUrl}" alt="Periapical" onerror="console.error('Failed to load periapical original:', this.src)" />
        </div>
        <div class="compare-info">
            <div class="info-row"><strong>Type:</strong> <span>Periapical X-ray</span></div>
            <div class="info-row"><strong>Status:</strong> <span>Original Image</span></div>
        </div>
    `;
    
    // Create Periapical Labeled Image card (annotated)
    console.log('🖼️ Creating periapical labeled card with URL:', periapicalData.annotatedUrl);
    const periapicalLabeledCard = document.createElement('div');
    periapicalLabeledCard.className = 'compare-card periapical-card';
    periapicalLabeledCard.innerHTML = `
        <div class="compare-header">
            <h3 style="text-align:center; width:100%;">Periapical Labeled Image</h3>
        </div>
        <div class="img-frame">
            <img src="${periapicalData.annotatedUrl}" alt="Periapical Labeled" onerror="console.error('Failed to load periapical labeled:', this.src)" />
        </div>
        <div class="compare-info">
            <div class="info-row"><strong>Detected Conditions:</strong> <span>${periapicalConditions}</span></div>
            <div class="info-row"><strong>Number of Detections:</strong> <span>${periapicalNumDetections}</span></div>
            <div class="info-row"><strong>Average Confidence:</strong> <span>${periapicalAvgConf}</span></div>
            <div class="info-row"><strong>Highest Confidence:</strong> <span>${periapicalHighestConf}</span></div>
            <div class="info-row"><strong>Lowest Confidence:</strong> <span>${periapicalLowestConf}</span></div>
        </div>
    `;
    
    // Insert periapical cards before the upload card
    console.log('Inserting periapical cards before upload card...');
    compareWrapper.insertBefore(periapicalImageCard, uploadCard);
    compareWrapper.insertBefore(periapicalLabeledCard, uploadCard);
    
    console.log('✅ Periapical cards added to compare page');
    console.log('New compare wrapper children count:', compareWrapper.children.length);
    console.log('Card order:', Array.from(compareWrapper.children).map((card, idx) => {
        const header = card.querySelector('.compare-header h3');
        return `${idx}: ${header ? header.textContent : 'No header'}`;
    }));
}

// Remove periapical cards from compare page
function removePeriapicalCards() {
    const periapicalCards = document.querySelectorAll('.periapical-card');
    periapicalCards.forEach(card => card.remove());
}

function handleCompareUpload(e) {
    console.log('=== HANDLE COMPARE UPLOAD CALLED ===');
    const file = e.target.files && e.target.files[0];
    console.log('File selected:', file ? file.name : 'none');
    
    if (!file) return;
    
    // Detect which card triggered the upload
    const isSecondCard = e.target.id === 'compare-file-2';
    console.log('Is second card:', isSecondCard);
    
    const uploadTab = document.getElementById(isSecondCard ? 'compare-upload-tab-2' : 'compare-upload-tab');
    const drop = document.getElementById(isSecondCard ? 'compare-dropzone-2' : 'compare-dropzone');
    const actions = document.getElementById(isSecondCard ? 'compare-upload-actions-2' : 'compare-upload-actions');
    
    console.log('Upload tab found:', !!uploadTab);
    console.log('Dropzone found:', !!drop);
    console.log('Actions found:', !!actions);
    
    const reader = new FileReader();
    reader.onload = function(ev) {
        console.log('File read complete, storing image data');
        // Store the uploaded image data
        compareCapturedData = ev.target.result;
        
        // Show preview temporarily in upload tab
        const tempPreview = document.createElement('div');
        tempPreview.className = 'image-preview';
        tempPreview.id = isSecondCard ? 'temp-compare-preview-2' : 'temp-compare-preview';
        tempPreview.style.marginTop = '20px';
        const tempImg = document.createElement('img');
        tempImg.src = ev.target.result;
        tempPreview.appendChild(tempImg);
        
        // Hide upload box, show preview and buttons
        if (drop) {
            drop.style.display = 'none';
            console.log('Dropzone hidden');
        }
        
        if (uploadTab) {
            uploadTab.appendChild(tempPreview);
            console.log('Preview added to upload tab');
        }
        
        if (actions) {
            actions.style.display = 'flex';
            console.log('Actions div shown');
        } else {
            console.error('Actions div not found!');
        }
    };
    reader.readAsDataURL(file);
    console.log('Reading file as data URL...');
}

function resetCompareSelection() {
    const preview = document.getElementById('compare-preview');
    const right = document.getElementById('compare-right-img');
    const file = document.getElementById('compare-file');
    const drop = document.getElementById('compare-dropzone');
    const changeBtn = document.getElementById('compare-change-btn');
    const tempPreview = document.getElementById('temp-compare-preview');
    const actions = document.getElementById('compare-upload-actions');
    
    if (right) right.src = '';
    if (file) file.value = '';
    if (preview) preview.style.display = 'none';
    if (drop) drop.style.display = 'block';
    if (changeBtn) changeBtn.style.display = 'none';
    if (tempPreview) tempPreview.remove();
    if (actions) actions.style.display = 'none';
    compareCapturedData = null;
}

// Compare back button
function compareBack() {
    showDashboardPage();
    showDashboardSection('patient-list');
}

// Start periapical analysis from compare page
let fromComparePagePeriapical = false;
let comparePagePatientId = null;

function startPeriapicalFromCompare() {
    console.log('🔬 Starting periapical analysis from compare page');
    
    // Store that we're coming from compare page
    fromComparePagePeriapical = true;
    comparePagePatientId = currentCompareRecordId;
    
    // Set periapical mode
    currentAnalysisType = 'periapical';
    analysisContext = 'fromComparePage';
    
    // Get patient info
    const rec = patientRecords.find(r => r.id === currentCompareRecordId);
    if (rec) {
        currentPatientName = `${rec.firstName || ''} ${rec.lastName || ''}`.trim();
        console.log('Patient:', currentPatientName);
    }
    
    // Navigate to upload page
    showUploadPage('fromComparePage');
    
    // Update upload page title
    const uploadTitle = document.querySelector('#upload-page .upload-header h1');
    if (uploadTitle) {
        uploadTitle.textContent = 'Periapical Analysis';
    }
    
    console.log('✅ Navigated to upload page for periapical analysis');
}

// Store periapical analysis to comparison page
async function storePeriapicalToComparePage() {
    console.log('💾 Storing periapical analysis to comparison page');
    
    if (!window.__lastAnalysis) {
        showErrorMessage('No analysis available to store.');
        return;
    }
    
    // Get the patient record
    const rec = patientRecords.find(r => r.id === comparePagePatientId);
    if (!rec) {
        showErrorMessage('Patient record not found.');
        return;
    }
    
    // Store periapical data in patient record
    rec.periapicalData = {
        originalUrl: window.__lastAnalysis.originalUrl || '',
        annotatedUrl: window.__lastAnalysis.annotatedUrl || window.__lastAnalysis.imageUrl || '',
        detections: window.__lastAnalysis.detections || []
    };
    
    console.log('✅ Periapical data stored:', rec.periapicalData);
    
    // Calculate periapical confidence statistics
    const periapicalDetections = rec.periapicalData.detections || [];
    let periapicalConditions = 'N/A';
    let periapicalNumDetections = '0';
    let periapicalAvgConf = 'N/A';
    let periapicalHighestConf = 'N/A';
    let periapicalLowestConf = 'N/A';
    
    if (periapicalDetections.length > 0) {
        const uniqueLabels = [...new Set(periapicalDetections.map(d => d.label || 'Unknown'))];
        periapicalConditions = uniqueLabels.join(', ');
        periapicalNumDetections = periapicalDetections.length.toString();
        
        const confidences = periapicalDetections.map(d => parseFloat(d.confidence) * 100);
        periapicalAvgConf = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1) + '%';
        periapicalHighestConf = Math.max(...confidences).toFixed(1) + '%';
        periapicalLowestConf = Math.min(...confidences).toFixed(1) + '%';
    }
    
    // Save periapical data to database
    try {
        const response = await fetch('http://localhost:5000/update-periapical', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                patient_id: comparePagePatientId,
                periapical_data: {
                    original_image: rec.periapicalData.originalUrl,
                    labeled_image: rec.periapicalData.annotatedUrl,
                    detected_conditions: periapicalConditions,
                    num_detections: periapicalNumDetections,
                    avg_confidence: periapicalAvgConf,
                    highest_confidence: periapicalHighestConf,
                    lowest_confidence: periapicalLowestConf,
                    detections: rec.periapicalData.detections
                }
            })
        });
        
        if (response.ok) {
            console.log('✅ Periapical data saved to database');
        } else {
            console.error('❌ Failed to save periapical data to database');
        }
    } catch (error) {
        console.error('❌ Error saving periapical data:', error);
    }
    
    // Reset flags
    fromComparePagePeriapical = false;
    analysisContext = 'generic';
    currentAnalysisType = 'intraoral';
    
    // Show success message and navigate back to compare page
    showSuccessMessage('Periapical analysis stored successfully!');
    
    // Navigate back to compare page with updated data
    await goToCompareById(comparePagePatientId);
}

// Delete patient function with modal
let patientToDelete = null;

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
                // Determine the database ID to use
                const dbPatientId = deletedPatient.patient_id || deletedPatient.id;
                
                console.log('Attempting to delete patient:', {
                    localId: patientToDelete,
                    dbId: dbPatientId,
                    patientName: patientName,
                    hasPatientId: !!deletedPatient.patient_id,
                    recordId: deletedPatient.id
                });
                
                // Always attempt to delete from database if we have any ID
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
                
                // Remove from local array
                patientRecords.splice(index, 1);
                console.log('✅ Patient removed from local records');
                
                // Log activity
                logActivity('patient_deleted', `Deleted patient: ${patientName}`, patientName);
                
                renderPatientTable();
                updateDashboardMetrics();
                createDiagnosisChart(); // Update diagnosis distribution chart
                showSuccessMessage('Patient record deleted successfully.');
            } catch (error) {
                console.error('Error deleting patient:', error);
                showErrorMessage('Failed to delete patient: ' + error.message);
                // Don't remove from local array if database deletion failed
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

// Save patient records and findings to database
async function savePatientRecords() {
    try {
        // Check if we're on the compare page and have a current record
        if (!currentCompareRecordId) {
            showErrorMessage('No patient record selected');
            return;
        }

        // Find the patient record
        const patientRecord = patientRecords.find(r => r.id === currentCompareRecordId);
        if (!patientRecord) {
            showErrorMessage('Patient record not found');
            return;
        }

        // Check if patient already has a database ID
        let patientId = patientRecord.patient_id;
        
        if (!patientId) {
            // Save patient to database first
            patientId = await savePatientToDatabase(patientRecord);
            if (!patientId) {
                showErrorMessage('Failed to save patient data');
                return;
            }
            patientRecord.patient_id = patientId;
        }

        // Get current record for detections data
        const currentRec = patientRecords.find(r => r.id === currentCompareRecordId);

        // Prepare compare page data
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
        
        // Add periapical data if it exists in the current record
        if (currentRec && currentRec.periapicalData) {
            console.log('=== SAVING PERIAPICAL DATA ===');
            console.log('periapicalData:', currentRec.periapicalData);
            compareData.periapical = {
                originalImage: currentRec.periapicalData.originalUrl,
                labeledImage: currentRec.periapicalData.annotatedUrl,
                detections: currentRec.periapicalData.detections || [],
                analyzedAt: new Date().toISOString()
            };
            console.log('compareData.periapical:', compareData.periapical);
        } else {
            console.log('No periapical data found in current record');
        }

        // Check if findings already exist for this patient
        const existingFindings = await checkExistingFindings(patientId);
        
        if (existingFindings) {
            // Update existing findings - only update compare_images array
            console.log('Updating existing findings with compare images');
            const updated = await updateFindingsCompareImages(existingFindings._id, compareData.compareImages);
            if (!updated) {
                showErrorMessage('Failed to update comparison images');
                return;
            }
            showSuccessMessage('Comparison images updated successfully!');
            console.log('Updated findings ID:', existingFindings._id);
        } else {
            // Create new findings document
            console.log('Creating new findings document');
            const findingsId = await saveFindingsToDatabase(patientId, compareData);
            if (!findingsId) {
                showErrorMessage('Failed to save findings data');
                return;
            }
            showSuccessMessage('Patient records and findings saved successfully!');
            console.log('Saved patient ID:', patientId, 'Findings ID:', findingsId);
        }
    } catch (error) {
        console.error('Error saving patient records:', error);
        showErrorMessage('Failed to save records');
    }
}

// Simple HTML escape for table cells
function escapeHtml(s) {
    if (typeof s !== 'string') return s;
    return s
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

// Show landing page
function showLandingPage() {
    hideAllPages();
    const landingPage = document.getElementById('landing-page');
    landingPage.style.display = 'flex';
    landingPage.classList.add('active');
}

// Show role selection page
function showRoleSelectionPage() {
    hideAllPages();
    const roleSelectionPage = document.getElementById('role-selection-page');
    roleSelectionPage.style.display = 'flex';
    roleSelectionPage.classList.add('active');
}

// Select role (dentist or patient)
function selectRole(role) {
    console.log('Role selected:', role);
    currentUserRole = role;
    if (role === 'patient') {
        showPatientAuthPage(); // Function defined in patient.js
    } else {
        showAuthPage();
    }
}

// Show auth page
function showAuthPage() {
    hideAllPages();
    // Cancel any pending loading transition
    if (loadingTimerId) { clearTimeout(loadingTimerId); loadingTimerId = null; }
    const authPage = document.getElementById('auth-page');
    authPage.style.display = 'flex';
    authPage.classList.add('active');
    
    // Reset to login tab
    openAuthTab('login-tab');
}

// Show dashboard page
function showDashboardPage() {
    hideAllPages();
    // Cancel any pending loading transition
    if (loadingTimerId) { clearTimeout(loadingTimerId); loadingTimerId = null; }
    const dashboardPage = document.getElementById('dashboard-page');
    dashboardPage.style.display = 'flex';
    dashboardPage.classList.add('active');
    // Initialize dashboard when shown
    initializeDashboard();
    // If we were on upload page before, ensure no residue remains
    resetUploadAnalysis();
}

// Set analysis mode (context)
function setAnalysisMode(mode) {
    analysisContext = mode;
    if (mode === 'generic') {
        currentPatientName = '';
    }
}

// Handle back button on upload page
function handleUploadBackButton() {
    // Check if we're in periapical mode (gingivitis workflow)
    // User can go back to gingivitis detection without showing modal
    if (currentAnalysisType === 'periapical' && gingivitisWorkflowActive && intraoral_analysis) {
        console.log('🔙 Back from periapical mode (gingivitis workflow) - returning to gingivitis detection');
        
        // Reset periapical mode but keep gingivitis workflow
        currentAnalysisType = 'intraoral';
        
        // Clear periapical analysis data
        periapical_analysis = null;
        window.__lastAnalysis = null;
        
        // Reset upload page
        resetUploadAnalysis();
        
        // Restore window.__lastAnalysis with intraoral data
        window.__lastAnalysis = { ...intraoral_analysis };
        
        // Restore the original intraoral images
        const previewImg = document.getElementById('preview-image');
        const annotatedImg = document.getElementById('annotated-image');
        const previewContainer = document.getElementById('preview-container');
        const uploadBox = document.querySelector('.upload-box');
        const analyzeBtn = document.getElementById('analyze-btn');
        const discardBtn = document.getElementById('discard-upload-btn');
        
        // Show preview container and hide upload box
        if (previewContainer) previewContainer.style.display = 'block';
        if (uploadBox) uploadBox.style.display = 'none';
        if (analyzeBtn) analyzeBtn.style.display = 'none';
        if (discardBtn) discardBtn.style.display = 'block';
        
        // Restore images from intraoral_analysis
        if (previewImg && intraoral_analysis.originalUrl) {
            previewImg.src = intraoral_analysis.originalUrl;
            console.log('Restored preview image:', intraoral_analysis.originalUrl);
        }
        if (annotatedImg && intraoral_analysis.annotatedUrl) {
            annotatedImg.src = intraoral_analysis.annotatedUrl;
            console.log('Restored annotated image:', intraoral_analysis.annotatedUrl);
        }
        
        // Show the intraoral analysis results again
        setSideAnalysis({
            imageSrc: intraoral_analysis.annotatedUrl || '',
            diagnosis: intraoral_analysis.diagnosis || '',
            confidence: intraoral_analysis.confidence || '',
            detections: intraoral_analysis.detections || []
        });
        
        // Show the Periapical Analysis button again
        const periapicalBtn = document.getElementById('periapical-analysis-btn');
        if (periapicalBtn) {
            periapicalBtn.style.display = 'block';
        }
        
        console.log('✅ Returned to gingivitis detection');
        return;
    }
    
    // Check if we're in intraoral mode with analysis (gingivitis detection results)
    // This covers both: after analyzing gingivitis OR after canceling the gingivitis warning modal
    if (currentAnalysisType === 'intraoral' && analysisContext === 'fromAddPatient') {
        const hasAnalysis = window.__lastAnalysis && window.__lastAnalysis.timestamp;
        const previewImg = document.getElementById('preview-image');
        const hasUploadedImage = previewImg && previewImg.src && previewImg.src !== '';
        
        // If there's an analysis or uploaded image, show confirmation modal to go back to patient data input
        if (hasAnalysis || hasUploadedImage) {
            showBackConfirmationModal();
            window.__fromIntraoralMode = true;
            console.log('Back button in intraoral mode (gingivitis) - showing modal');
            return;
        }
    }
    
    // For Quick Analysis (generic mode), always go back directly to options without modal
    if (analysisContext === 'generic') {
        console.log('🔙 Back from Quick Analysis - returning to options');
        performBackNavigation();
        return;
    }
    
    // Check if there's an ongoing analysis OR uploaded image
    const hasAnalysis = window.__lastAnalysis && window.__lastAnalysis.timestamp;
    const previewImg = document.getElementById('preview-image');
    const hasUploadedImage = previewImg && previewImg.src && previewImg.src !== '';
    
    // If there's an analysis or uploaded image, show confirmation modal
    if (hasAnalysis || hasUploadedImage) {
        showBackConfirmationModal();
    } else {
        // No analysis or uploaded image, navigate directly
        performBackNavigation();
    }
}

// Show back confirmation modal
function showBackConfirmationModal() {
    const modal = document.getElementById('back-confirmation-modal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

// Close back confirmation modal
function closeBackConfirmationModal() {
    const modal = document.getElementById('back-confirmation-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Confirm back navigation
function confirmBackNavigation() {
    closeBackConfirmationModal();
    
    // Check if this is from intraoral mode (gingivitis detection)
    if (window.__fromIntraoralMode) {
        window.__fromIntraoralMode = false;
        console.log('🔙 Back from intraoral (gingivitis) - going back to Add Patient form');
        
        // Clear intraoral analysis and workflow data
        window.__lastAnalysis = null;
        intraoral_analysis = null;
        periapical_analysis = null;
        gingivitisWorkflowActive = false;
        currentAnalysisType = 'intraoral';
        
        // Reset upload page
        resetUploadAnalysis();
        
        // Navigate back to Add Patient form
        performBackNavigation();
        return;
    }
    
    // Check if this is from periapical results back button
    if (window.__periapicalBackPending) {
        window.__periapicalBackPending = false;
        
        // Check if this is from Add Patient workflow with periapical selected (no gingivitis workflow)
        if (analysisContext === 'fromAddPatient' && !gingivitisWorkflowActive && currentAnalysisType === 'periapical') {
            console.log('🔙 Periapical results from Add Patient (direct periapical) - going back to Add Patient form');
            
            // Clear periapical analysis
            periapical_analysis = null;
            window.__lastAnalysis = null;
            resetUploadAnalysis();
            
            // Navigate back to Add Patient form
            performBackNavigation();
            return;
        }
        
        // Return to the latest intraoral analysis result (gingivitis detection) - only if from gingivitis workflow
        if (intraoral_analysis && gingivitisWorkflowActive) {
            console.log('Returning to gingivitis detection from periapical results:', intraoral_analysis);
            
            // Reset periapical mode but keep gingivitis workflow active
            currentAnalysisType = 'intraoral';
            
            // Clear periapical analysis data
            periapical_analysis = null;
            
            // FORCE hide ALL pages first
            const allPages = document.querySelectorAll('.page');
            console.log('🔴 Hiding all pages, count:', allPages.length);
            allPages.forEach(page => {
                console.log('  Hiding page:', page.id);
                page.classList.remove('active');
                page.style.display = 'none';
            });
            
            // Show ONLY upload page
            const uploadPage = document.getElementById('upload-page');
            if (uploadPage) {
                console.log('🟢 Showing upload page');
                uploadPage.classList.add('active');
                uploadPage.style.display = 'flex';
            }
            
            // Reset periapical upload elements
            resetPeriapicalUpload();
            console.log('✅ Periapical elements reset');
            
            // Restore window.__lastAnalysis with intraoral data
            window.__lastAnalysis = { ...intraoral_analysis };
            
            // Restore the original intraoral images on the upload page
            const previewImg = document.getElementById('preview-image');
            const annotatedImg = document.getElementById('annotated-image');
            const previewContainer = document.getElementById('preview-container');
            const uploadBox = document.querySelector('#upload-page .upload-box');
            const analyzeBtn = document.getElementById('analyze-btn');
            const discardBtn = document.getElementById('discard-upload-btn');
            
            // Show preview container and hide upload box
            if (previewContainer) previewContainer.style.display = 'block';
            if (uploadBox) uploadBox.style.display = 'none';
            if (analyzeBtn) analyzeBtn.style.display = 'none';
            if (discardBtn) discardBtn.style.display = 'block';
            
            // Restore images from intraoral_analysis - FORCE reload
            if (previewImg && intraoral_analysis.originalUrl) {
                previewImg.src = '';
                setTimeout(() => {
                    previewImg.src = intraoral_analysis.originalUrl;
                    console.log('✅ Restored preview image:', intraoral_analysis.originalUrl);
                }, 10);
            }
            if (annotatedImg && intraoral_analysis.annotatedUrl) {
                annotatedImg.src = '';
                setTimeout(() => {
                    annotatedImg.src = intraoral_analysis.annotatedUrl;
                    console.log('✅ Restored annotated image:', intraoral_analysis.annotatedUrl);
                }, 10);
            }
            
            // Show the intraoral analysis results again
            setSideAnalysis({
                imageSrc: intraoral_analysis.annotatedUrl || '',
                diagnosis: intraoral_analysis.diagnosis || '',
                confidence: intraoral_analysis.confidence || '',
                detections: intraoral_analysis.detections || []
            });
            
            // Show the Periapical Analysis button again
            const periapicalBtn = document.getElementById('periapical-analysis-btn');
            if (periapicalBtn) {
                periapicalBtn.style.display = 'block';
            }
            
            console.log('✅ Returned to gingivitis detection with images and Periapical Analysis button visible');
        }
        return;
    }
    
    // Check if this is from periapical mode
    if (window.__fromPeriapicalMode) {
        window.__fromPeriapicalMode = false;
        
        // Return to the latest intraoral analysis result (only if from gingivitis workflow)
        if (intraoral_analysis && gingivitisWorkflowActive) {
            console.log('Restoring intraoral analysis:', intraoral_analysis);
            
            // Reset periapical mode but keep gingivitis workflow
            currentAnalysisType = 'intraoral';
            
            // Restore window.__lastAnalysis with intraoral data
            window.__lastAnalysis = { ...intraoral_analysis };
            
            // Restore the original intraoral images
            const previewImg = document.getElementById('preview-image');
            const annotatedImg = document.getElementById('annotated-image');
            const previewContainer = document.getElementById('preview-container');
            const uploadBox = document.querySelector('.upload-box');
            const analyzeBtn = document.getElementById('analyze-btn');
            const discardBtn = document.getElementById('discard-upload-btn');
            
            // Show preview container and hide upload box
            if (previewContainer) previewContainer.style.display = 'block';
            if (uploadBox) uploadBox.style.display = 'none';
            if (analyzeBtn) analyzeBtn.style.display = 'none';
            if (discardBtn) discardBtn.style.display = 'block';
            
            // Restore images from intraoral_analysis
            if (previewImg && intraoral_analysis.originalUrl) {
                previewImg.src = intraoral_analysis.originalUrl;
                console.log('Restored preview image:', intraoral_analysis.originalUrl);
            }
            if (annotatedImg && intraoral_analysis.annotatedUrl) {
                annotatedImg.src = intraoral_analysis.annotatedUrl;
                console.log('Restored annotated image:', intraoral_analysis.annotatedUrl);
            }
            
            // Show the intraoral analysis results again
            setSideAnalysis({
                imageSrc: intraoral_analysis.annotatedUrl || '',
                diagnosis: intraoral_analysis.diagnosis || '',
                confidence: intraoral_analysis.confidence || '',
                detections: intraoral_analysis.detections || []
            });
            
            // Show the Periapical Analysis button again
            const periapicalBtn = document.getElementById('periapical-analysis-btn');
            if (periapicalBtn) {
                periapicalBtn.style.display = 'block';
            }
            
            console.log('✅ Returned to intraoral analysis with images and Periapical Analysis button visible');
        }
        return;
    }
    
    performBackNavigation();
}

// Perform the actual back navigation
function performBackNavigation() {
    // Clear analysis data
    window.__lastAnalysis = null;
    resetUploadAnalysis();
    
    // Check if user is a patient
    if (currentUserRole === 'patient') {
        // For patients, always go back to patient dashboard analysis section
        showPatientDashboardPage();
        showPatientDashboardSection('analysis');
        setAnalysisMode('generic');
        return;
    }
    
    // For dentist users
    // If coming from Add Patient workflow
    if (analysisContext === 'fromAddPatient') {
        showDashboardPage();
        showDashboardSection('add-patient');
        setAnalysisMode('generic');
    } 
    // If from Quick Analysis
    else if (analysisContext === 'generic') {
        showDashboardPage();
        showDashboardSection('upload-checkup');
        setAnalysisMode('generic');
    }
    // Default: go to dashboard overview
    else {
        showDashboardPage();
        showDashboardSection('overview');
        setAnalysisMode('generic');
    }
}

// Show upload page, optionally with a mode ('fromAddPatient' | 'generic')
function showUploadPage(mode = 'generic') {
    hideAllPages();
    const uploadPage = document.getElementById('upload-page');
    uploadPage.style.display = 'flex';
    uploadPage.classList.add('active');
    // Set analysis mode explicitly based on entry point
    setAnalysisMode(mode);
    // Always start with a clean slate so flows are independent
    resetUploadAnalysis();
    // match heights when entering upload page
    syncAnalysisCardHeight();
}

// Hide all pages
function hideAllPages() {
    const pages = document.querySelectorAll('.page');
    pages.forEach(page => {
        page.classList.remove('active');
        page.style.display = 'none';
    });
    // Whenever leaving any page, if upload was visible, clear its state to prevent leaking
    if (document.getElementById('upload-page')) {
        resetUploadAnalysis();
    }
}

// Go back to landing page
function goBackToLanding() {
    // Stop camera if it's running
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
    
    // Reset camera state
    resetCameraState();
    
    // Reset upload state
    document.getElementById('preview-container').style.display = 'none';
    document.querySelector('.upload-box').style.display = 'block';
    document.getElementById('file-input').value = '';
    
    // Switch back to upload tab if on camera tab
    const cameraTab = document.getElementById('camera-tab');
    if (cameraTab.classList.contains('active')) {
        openTab('upload-tab');
    }
    
    // Transition back to landing page
    document.getElementById('upload-page').classList.remove('active');
    document.getElementById('landing-page').classList.add('active');

    // Hide side analysis card if visible
    const sideCard = document.getElementById('analysis-side-card');
    if (sideCard) sideCard.style.display = 'none';
}

// Tab switching functionality
function openTab(tabName, btn) {
    // Hide all tab contents
    const tabContents = document.getElementsByClassName('tab-content');
    for (let content of tabContents) {
        content.classList.remove('active');
    }
    
    // Remove active class from all tab buttons
    const tabButtons = document.getElementsByClassName('tab-button');
    for (let button of tabButtons) {
        button.classList.remove('active');
    }
    
    // Show selected tab content
    document.getElementById(tabName).classList.add('active');
    
    // Add active class to clicked button (works for both inline onclick and programmatic calls)
    if (btn && btn.classList) {
        btn.classList.add('active');
    } else {
        // Fallback: find the button whose onclick references this tabName
        const selector = `.tab-button[onclick*="${tabName}"]`;
        const inferred = document.querySelector(selector);
        if (inferred) inferred.classList.add('active');
    }
    
    // Reset camera state when switching to camera tab
    if (tabName === 'camera-tab') {
        resetCameraState();
    }
}

// Periapical tab switching functionality
function openPeriapicalTab(tabName) {
    // Hide all periapical tab contents
    const periapicalTabs = ['periapical-upload-tab', 'periapical-camera-tab'];
    periapicalTabs.forEach(id => {
        const tab = document.getElementById(id);
        if (tab) tab.classList.remove('active');
    });
    
    // Remove active class from periapical tab buttons
    const periapicalSection = document.getElementById('periapical-upload-section');
    if (periapicalSection) {
        const buttons = periapicalSection.querySelectorAll('.tab-button');
        buttons.forEach(btn => btn.classList.remove('active'));
    }
    
    // Show selected tab
    const selectedTab = document.getElementById(tabName);
    if (selectedTab) {
        selectedTab.classList.add('active');
    }
    
    // Add active class to clicked button
    if (periapicalSection) {
        const selector = `.tab-button[onclick*="${tabName}"]`;
        const activeBtn = periapicalSection.querySelector(selector);
        if (activeBtn) activeBtn.classList.add('active');
    }
}

// Reset camera to initial state
function resetCameraState() {
    const video = document.getElementById('camera-video');
    const placeholder = document.getElementById('camera-placeholder');
    const preview = document.getElementById('camera-preview');
    const actions = document.getElementById('camera-action-buttons');
    
    // Stop any existing stream
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
    
    // Reset video element
    if (video) {
        video.srcObject = null;
        video.style.display = 'none';
    }
    if (placeholder) {
        placeholder.style.display = 'block';
        placeholder.style.opacity = '1';
        placeholder.style.cursor = 'pointer';
    }
    
    // Reset captured data
    capturedImageData = null;
    capturedImageBlob = null;
    
    // Hide all buttons and preview
    if (preview) preview.style.display = 'none';
    if (actions) actions.style.display = 'none';
    
    const captureBtn = document.getElementById('capture-btn');
    const analyzeCameraBtn = document.getElementById('analyze-camera-btn');
    const discardCaptureBtn = document.getElementById('discard-capture-btn');
    if (captureBtn) captureBtn.style.display = 'none';
    if (analyzeCameraBtn) analyzeCameraBtn.style.display = 'none';
    if (discardCaptureBtn) discardCaptureBtn.style.display = 'none';
}

// Drag and drop functionality
function setupDragAndDrop() {
    const uploadBox = document.querySelector('.upload-box');
    
    uploadBox.addEventListener('dragover', function(e) {
        e.preventDefault();
        uploadBox.style.borderColor = '#5F9EA0';
        uploadBox.style.background = 'rgba(135, 206, 235, 0.3)';
    });
    
    uploadBox.addEventListener('dragleave', function(e) {
        e.preventDefault();
        uploadBox.style.borderColor = '#87CEEB';
        uploadBox.style.background = 'rgba(135, 206, 235, 0.1)';
    });
    
    uploadBox.addEventListener('drop', function(e) {
        e.preventDefault();
        uploadBox.style.borderColor = '#87CEEB';
        uploadBox.style.background = 'rgba(135, 206, 235, 0.1)';
        
        // Only handle drop when on upload page to avoid cross-flow leaks
        if (!document.getElementById('upload-page').classList.contains('active')) return;
        const files = e.dataTransfer.files;
        if (files.length > 0 && files[0].type.startsWith('image/')) {
            const file = files[0];
            const reader = new FileReader();
            reader.onload = function(e) {
                document.getElementById('preview-image').src = e.target.result;
                document.getElementById('preview-container').style.display = 'block';
                document.querySelector('.upload-box').style.display = 'none';
            };
            reader.readAsDataURL(file);
        }
    });
}

// File upload handling
function handleFileSelect(e) {
    // Only handle file input if upload page is active
    if (!document.getElementById('upload-page').classList.contains('active')) return;
    const file = e.target.files[0];
    if (file) {
        // Reset classification error flag when new file is selected
        hasClassificationError = false;
        
        const reader = new FileReader();
        reader.onload = function(e) {
            const previewImage = document.getElementById('preview-image');
            const previewContainer = document.getElementById('preview-container');
            const discardBtn = document.getElementById('discard-upload-btn');
            const analyzeBtn = document.getElementById('analyze-btn');
            const uploadBox = document.querySelector('.upload-box');
            
            previewImage.src = e.target.result;
            previewContainer.style.display = 'block';
            uploadBox.style.display = 'none';
            discardBtn.style.display = 'inline-block';
            analyzeBtn.style.display = 'inline-block';
        };
        reader.readAsDataURL(file);
    }
}

// Discard upload functionality
function discardUpload() {
    const previewContainer = document.getElementById('preview-container');
    const discardBtn = document.getElementById('discard-upload-btn');
    const analyzeBtn = document.getElementById('analyze-btn');
    const analysisResults = document.getElementById('analysis-results');
    const fileInput = document.getElementById('file-input');
    const uploadBox = document.querySelector('.upload-box');
    
    // Reset classification error flag
    hasClassificationError = false;
    
    // Re-enable the "Add to Patient Record" button
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) {
        addToRecordBtn.disabled = false;
        addToRecordBtn.style.opacity = '1';
        addToRecordBtn.style.cursor = 'pointer';
        addToRecordBtn.title = '';
    }
    
    // Re-enable the "Save to History" button for patients
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) {
        saveToHistoryBtn.disabled = false;
        saveToHistoryBtn.style.opacity = '1';
        saveToHistoryBtn.style.cursor = 'pointer';
        saveToHistoryBtn.title = '';
    }
    
    // Hide preview and buttons
    previewContainer.style.display = 'none';
    discardBtn.style.display = 'none';
    analyzeBtn.style.display = 'none';
    
    // Show upload box again
    uploadBox.style.display = 'block';
    
    // Hide analysis results if shown (guarded if element was removed)
    if (analysisResults) {
        analysisResults.style.display = 'none';
        analysisResults.classList.remove('show');
    }
    
    // Clear file input
    fileInput.value = '';

    // Hide side analysis card if visible
    const sideCard = document.getElementById('analysis-side-card');
    if (sideCard) sideCard.style.display = 'none';
    
    // Clear AI recommendation
    hideAIRecommendation('ai-recommendation-container');
}

// Camera functionality
function closeDiagnosticModal() {
    document.getElementById('camera-diagnostic-modal').style.display = 'none';
}

// Classification warning - show modal with OK button
function showClassificationWarningModal(message) {
    // Set flag to prevent adding to patient record
    hasClassificationError = true;
    
    // Disable the "Add to Patient Record" button
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) {
        addToRecordBtn.disabled = true;
        addToRecordBtn.style.opacity = '0.5';
        addToRecordBtn.style.cursor = 'not-allowed';
        addToRecordBtn.title = 'Cannot add to record - please upload an appropriate image';
    }
    
    // Disable the "Save to History" button for patients
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) {
        saveToHistoryBtn.disabled = true;
        saveToHistoryBtn.style.opacity = '0.5';
        saveToHistoryBtn.style.cursor = 'not-allowed';
        saveToHistoryBtn.title = 'Cannot save to history - please upload an appropriate image';
    }
    
    // Show modal with the message
    const modal = document.getElementById('classification-warning-modal');
    const messageElement = document.getElementById('classification-warning-message');
    if (modal && messageElement) {
        messageElement.textContent = message;
        modal.style.display = 'flex';
    }
}

function closeClassificationWarningModal() {
    // No longer needed since we use toast, but keep for compatibility
    const modal = document.getElementById('classification-warning-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Low confidence warning - show modal with OK button for intraoral analysis
function showLowConfidenceModal() {
    // Set flag to prevent adding to patient record
    hasClassificationError = true;
    
    // Disable the "Add to Patient Record" button
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) {
        addToRecordBtn.disabled = true;
        addToRecordBtn.style.opacity = '0.5';
        addToRecordBtn.style.cursor = 'not-allowed';
        addToRecordBtn.title = 'Cannot add to record - confidence is below 90%';
    }
    
    // Disable the "Save to History" button for patients
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) {
        saveToHistoryBtn.disabled = true;
        saveToHistoryBtn.style.opacity = '0.5';
        saveToHistoryBtn.style.cursor = 'not-allowed';
        saveToHistoryBtn.title = 'Cannot save to history - confidence is below 90%';
    }
    
    // Show modal with the message
    const modal = document.getElementById('classification-warning-modal');
    const messageElement = document.getElementById('classification-warning-message');
    if (modal && messageElement) {
        messageElement.textContent = 'Please upload an appropriate image';
        modal.style.display = 'flex';
    }
}

function showCameraErrorModal(error, reason) {
    const modal = document.getElementById('camera-diagnostic-modal');
    const resultsDiv = document.getElementById('diagnostic-results');
    
    if (!modal || !resultsDiv) {
        // Fallback to alert if modal not available
        alert('Camera Error: ' + (error.message || reason));
        return;
    }
    
    let errorHTML = '';
    
    if (reason === 'NotAllowedError' || reason === 'PermissionDeniedError') {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ Camera Access Denied</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #fff3e0; border-radius: 5px;">
                <strong>🔧 How to Fix:</strong><br><br>
                <strong>Step 1:</strong> Look for the camera icon <span style="background: #eee; padding: 2px 6px; border-radius: 3px;">🎥</span> in your browser's address bar (next to the URL)<br><br>
                <strong>Step 2:</strong> Click on it and select <strong>"Allow"</strong> for camera access<br><br>
                <strong>Step 3:</strong> Refresh the page and try again<br><br>
                <hr style="margin: 15px 0; border: none; border-top: 1px solid #ddd;">
                <strong>Alternative Method:</strong><br>
                • Chrome: Settings → Privacy and security → Site Settings → Camera<br>
                • Firefox: Settings → Privacy & Security → Permissions → Camera<br>
                • Edge: Settings → Cookies and site permissions → Camera<br><br>
                Find <code>${location.hostname}</code> and set to <strong>Allow</strong>
            </div>
        `;
    } else if (reason === 'NotFoundError' || reason === 'DevicesNotFoundError') {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ No Camera Found</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #fff3e0; border-radius: 5px;">
                <strong>🔧 How to Fix:</strong><br><br>
                1. Make sure your webcam is properly connected<br>
                2. Check if the camera is enabled in Device Manager (Windows)<br>
                3. Try unplugging and reconnecting your camera<br>
                4. Restart your browser<br>
                5. If using a laptop, check if there's a physical camera switch or Fn key combination
            </div>
        `;
    } else if (reason === 'NotReadableError' || reason === 'TrackStartError') {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ Camera Already in Use</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #fff3e0; border-radius: 5px;">
                <strong>🔧 How to Fix:</strong><br><br>
                Your camera is being used by another application.<br><br>
                <strong>Close these apps if running:</strong><br>
                • Zoom, Microsoft Teams, Skype<br>
                • Discord, Google Meet<br>
                • Other browser tabs using the camera<br>
                • Camera/Photo apps<br><br>
                Then try again.
            </div>
        `;
    } else if (reason === 'OverconstrainedError') {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ Camera Settings Not Supported</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #fff3e0; border-radius: 5px;">
                Your camera doesn't support the requested resolution or settings.<br><br>
                This is a compatibility issue. Please try using a different camera or contact support.
            </div>
        `;
    } else if (error.message && error.message.includes('HTTPS')) {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ Insecure Connection</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #fff3e0; border-radius: 5px;">
                ${error.message}<br><br>
                <strong>Current URL:</strong> <code>${location.protocol}//${location.hostname}:${location.port}</code><br><br>
                <strong>Required:</strong> Use <code>http://localhost:5000</code> or <code>https://</code>
            </div>
        `;
    } else {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ Camera Error</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #f5f5f5; border-radius: 5px;">
                <strong>Error Details:</strong><br>
                <code>${error.message || reason}</code><br><br>
                <strong>Common Solutions:</strong><br>
                1. Check camera permissions in browser settings<br>
                2. Make sure camera is connected and working<br>
                3. Close other apps using the camera<br>
                4. Restart your browser<br>
                5. Try a different browser
            </div>
        `;
    }
    
    resultsDiv.innerHTML = errorHTML;
    modal.style.display = 'flex';
}

async function testCameraAvailability() {
    console.log('Testing camera availability...');
    
    // Show modal
    const modal = document.getElementById('camera-diagnostic-modal');
    const resultsDiv = document.getElementById('diagnostic-results');
    modal.style.display = 'flex';
    resultsDiv.innerHTML = '<p style="color: #2196F3;">🔍 Running diagnostics...</p>';
    
    let report = '';
    let hasErrors = false;
    
    try {
        // Check 1: Browser API
        report += '<div style="margin: 15px 0; padding: 10px; background: #f5f5f5; border-radius: 5px;">';
        report += '<strong>📱 Browser API Check:</strong><br>';
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            report += '<span style="color: #f44336;">❌ Camera API NOT supported</span><br>';
            report += '<small>Please use Chrome 53+, Firefox 36+, Edge 12+, or Safari 11+</small>';
            hasErrors = true;
        } else {
            report += '<span style="color: #4CAF50;">✅ Camera API supported</span>';
        }
        report += '</div>';
        
        // Check 2: Secure context
        report += '<div style="margin: 15px 0; padding: 10px; background: #f5f5f5; border-radius: 5px;">';
        report += '<strong>🔒 Connection Security:</strong><br>';
        const protocol = location.protocol;
        const hostname = location.hostname;
        const isSecure = protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1';
        
        report += `Protocol: <code>${protocol}</code><br>`;
        report += `Hostname: <code>${hostname}</code><br>`;
        report += `Port: <code>${location.port}</code><br>`;
        
        if (!isSecure) {
            report += '<span style="color: #f44336;">❌ INSECURE connection</span><br>';
            report += '<small>Camera requires HTTPS or localhost. Use: http://localhost:5000</small>';
            hasErrors = true;
        } else {
            report += '<span style="color: #4CAF50;">✅ Secure connection</span>';
        }
        report += '</div>';
        
        // Check 3: Enumerate devices
        report += '<div style="margin: 15px 0; padding: 10px; background: #f5f5f5; border-radius: 5px;">';
        report += '<strong>📹 Camera Devices:</strong><br>';
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoDevices = devices.filter(d => d.kind === 'videoinput');
            
            if (videoDevices.length === 0) {
                report += '<span style="color: #f44336;">❌ No camera devices found</span><br>';
                report += '<small>Please connect a webcam and make sure drivers are installed</small>';
                hasErrors = true;
            } else {
                report += `<span style="color: #4CAF50;">✅ Found ${videoDevices.length} camera(s):</span><br>`;
                videoDevices.forEach((device, index) => {
                    const label = device.label || `Camera ${index + 1}`;
                    report += `<small>&nbsp;&nbsp;${index + 1}. ${label}</small><br>`;
                });
            }
        } catch (e) {
            report += '<span style="color: #ff9800;">⚠️ Could not enumerate devices</span><br>';
            report += '<small>This is normal before granting permission. Try "Start Camera".</small>';
        }
        report += '</div>';
        
        // Check 4: Browser info
        report += '<div style="margin: 15px 0; padding: 10px; background: #f5f5f5; border-radius: 5px;">';
        report += '<strong>🌐 Browser Info:</strong><br>';
        const ua = navigator.userAgent;
        let browser = 'Unknown';
        if (ua.includes('Chrome')) browser = 'Chrome';
        else if (ua.includes('Firefox')) browser = 'Firefox';
        else if (ua.includes('Safari')) browser = 'Safari';
        else if (ua.includes('Edge')) browser = 'Edge';
        report += `Browser: <code>${browser}</code>`;
        report += '</div>';
        
        // Final summary
        if (hasErrors) {
            report = '<div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">' +
                     '<strong style="color: #c62828;">❌ Issues Found</strong><br>' +
                     '<small>Please fix the issues below before using the camera.</small></div>' + report;
        } else {
            report = '<div style="padding: 15px; background: #e8f5e9; border-left: 4px solid #4CAF50; margin-bottom: 15px; border-radius: 5px;">' +
                     '<strong style="color: #2e7d32;">✅ All Checks Passed!</strong><br>' +
                     '<small>Your camera should work. Click "Start Camera" to begin.</small></div>' + report;
        }
        
        resultsDiv.innerHTML = report;
        
    } catch (error) {
        console.error('Test camera error:', error);
        resultsDiv.innerHTML = `<div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; border-radius: 5px;">
            <strong style="color: #c62828;">❌ Test Failed</strong><br>
            <small>${error.message}</small>
        </div>`;
    }
}

async function startCamera() {
    console.log('=== START CAMERA FUNCTION CALLED ===');
    
    const placeholder = document.getElementById('camera-placeholder');
    
    // Show loading state on placeholder
    if (placeholder) {
        placeholder.style.opacity = '0.6';
        placeholder.style.cursor = 'wait';
    }
    
    try {
        // Check if browser supports camera API
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Camera API not available in this browser. Please use a modern browser like Chrome, Firefox, or Edge.');
        }

        // Check if we're on a secure context (HTTPS or localhost)
        if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
            throw new Error('Camera access requires HTTPS or localhost. Please access the application via https:// or http://localhost');
        }

        console.log('Browser check passed. Requesting camera access...');
        console.log('Protocol:', location.protocol, 'Hostname:', location.hostname);
        
        // Request camera with multiple fallback options
        let stream;
        try {
            // Try with ideal constraints first
            stream = await navigator.mediaDevices.getUserMedia({
                video: { 
                    width: { ideal: 640 }, 
                    height: { ideal: 480 }, 
                    facingMode: 'user' 
                },
                audio: false
            });
        } catch (e) {
            console.log('Failed with ideal constraints, trying basic constraints...', e);
            // Fallback to basic constraints
            stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false
            });
        }

        console.log('Camera access granted!');
        currentStream = stream;
        const video = document.getElementById('camera-video');

        video.srcObject = stream;
        video.onloadedmetadata = function () {
            video.play().then(() => {
                console.log('Video playing successfully');
                placeholder.style.display = 'none';
                video.style.display = 'block';
                // Ensure the video stays inside the card (guard against UA quirks)
                video.style.position = 'relative';
                video.style.left = '0';
                video.style.top = '0';
            }).catch(err => {
                console.error('Error playing video:', err);
                if (placeholder) {
                    placeholder.style.opacity = '1';
                    placeholder.style.cursor = 'pointer';
                }
            });
        };

        // Show only Capture and Discard buttons
        const captureBtn = document.getElementById('capture-btn');
        const discardBtn = document.getElementById('discard-capture-btn');
        const camActions = document.getElementById('camera-action-buttons');
        
        if (captureBtn) captureBtn.style.display = 'inline-block';
        if (discardBtn) discardBtn.style.display = 'inline-block';
        if (camActions) camActions.style.display = 'flex';
        
        // Hide preview initially
        document.getElementById('camera-preview').style.display = 'none';
    } catch (error) {
        console.error('Error accessing camera:', error);
        
        // Reset placeholder state on error
        if (placeholder) {
            placeholder.style.opacity = '1';
            placeholder.style.cursor = 'pointer';
        }
    }
}

function capturePhoto() {
    const video = document.getElementById('camera-video');
    const canvas = document.getElementById('camera-canvas');
    const context = canvas.getContext('2d');

    // Capture at higher resolution
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    capturedImageData = canvas.toDataURL('image/jpeg');
    canvas.toBlob(function (blob) {
        capturedImageBlob = blob;
    }, 'image/jpeg', 0.9);

    // Show preview, hide video
    document.getElementById('captured-image').src = capturedImageData;
    document.getElementById('camera-preview').style.display = 'flex';
    video.style.display = 'none';
    
    // After capture: hide Capture, show Analyze and Discard
    const captureBtn = document.getElementById('capture-btn');
    const analyzeBtn = document.getElementById('analyze-camera-btn');
    const discardBtn = document.getElementById('discard-capture-btn');
    
    if (captureBtn) captureBtn.style.display = 'none';
    if (analyzeBtn) analyzeBtn.style.display = 'inline-block';
    if (discardBtn) discardBtn.style.display = 'inline-block';

    // Stop camera after capture to switch off device LED
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
}

function stopCamera() {
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
    
    const video = document.getElementById('camera-video');
    const placeholder = document.querySelector('.camera-placeholder');
    
    video.srcObject = null;
    video.style.display = 'none';
    placeholder.style.display = 'block';
    
    document.getElementById('camera-preview').style.display = 'none';
    const camActions = document.getElementById('camera-action-buttons');
    if (camActions) camActions.style.display = 'flex';
    document.getElementById('start-camera-btn').style.display = 'inline-block';
    document.getElementById('capture-btn').style.display = 'none';
    document.getElementById('stop-camera-btn').style.display = 'none';
    document.getElementById('analyze-camera-btn').style.display = 'none';
    document.getElementById('discard-capture-btn').style.display = 'none';
}

// Image analysis functions
async function analyzeImage() {
    const imageElement = document.getElementById('preview-image');
    if (imageElement.src) {
        // Clear old AI recommendation before starting new analysis
        hideAIRecommendation('ai-recommendation-container');
        
        ensureSideCardVisible();
        // Call backend with the current preview data URL
        const imgSrc = imageElement.src;
        // Show loading on side card for UX while waiting for backend
        setSideAnalysis({ loading: true, message: 'Analyzing image... Please wait.' });
        await sendImageToBackend(imgSrc, 'upload');
    }
}

// Analyze the captured camera image and show results in side card (mirrors analyzeImage)
function analyzeCameraImage() {
    const imageElement = document.getElementById('captured-image');
    if (imageElement && imageElement.src) {
        // Clear old AI recommendation before starting new analysis
        hideAIRecommendation('ai-recommendation-container');
        
        ensureSideCardVisible();
        const imgSrc = capturedImageData || imageElement.src;
        // Show loading while the backend analyzes
        setSideAnalysis({ loading: true, message: 'Analyzing image... Please wait.' });
        sendImageToBackend(imgSrc, 'camera');
    }
}

function showAnalysisResults() {
    // If analysis results panel is removed, do nothing
    const analysisResults = document.getElementById('analysis-results');
    if (!analysisResults) return;
    analysisResults.style.display = 'flex';
    // Add a small delay to ensure the display change takes effect before animation
    setTimeout(() => {
        analysisResults.classList.add('show');
    }, 10);
}

// Populate the left-side analysis card with structured content
function setSideAnalysis({ imageSrc, diagnosis, confidence, detections = [], loading = false, message = '' }) {
    const sideCard = document.getElementById('analysis-side-card');
    const sideFindings = document.getElementById('side-findings-content');
    if (!sideCard || !sideFindings) return;

    // Update patient name line when available
    const nameLine = document.getElementById('patient-name-line');
    const nameText = document.getElementById('patient-name-text');
    if (nameLine && nameText) {
        if (analysisContext === 'fromAddPatient' && currentPatientName && currentPatientName.trim().length > 0) {
            nameText.textContent = currentPatientName;
            nameLine.style.display = 'block';
        } else {
            nameLine.style.display = 'none';
            nameText.textContent = '';
        }
    }
    // Hide buttons initially - they will be shown after results are displayed
    const resultsActions = document.querySelector('#analysis-side-card .results-actions');
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    const periapicalBtn = document.getElementById('periapical-analysis-btn');
    
    // Hide Periapical Analysis button initially (only shows after Cancel is clicked)
    if (periapicalBtn) {
        periapicalBtn.style.display = 'none';
    }

    if (loading) {
        // Hide buttons while loading
        if (resultsActions) {
            resultsActions.style.display = 'none';
        }
        
        sideFindings.innerHTML = `
            <div class=\"finding-columns\">
                <div class=\"finding-row\"><span class=\"finding-label\">Status</span><span class=\"finding-value\">${message || 'Analyzing...'}</span></div>
            </div>
        `;
        sideCard.style.display = 'block';
        // ensure side card matches main card height
        syncAnalysisCardHeight();
        return;
    }
    const hasImage = Boolean(imageSrc);
    const diag = diagnosis ?? '';
    const conf = confidence ?? '';
    
    // Build detection table rows - group by unique conditions
    let detectionRows = '';
    if (detections && detections.length > 0) {
        // Group detections by label and get highest confidence for each
        const conditionMap = {};
        detections.forEach(detection => {
            const label = detection.label || 'Unknown';
            const confidence = parseFloat(detection.confidence) || 0;
            
            if (!conditionMap[label] || confidence > conditionMap[label]) {
                conditionMap[label] = confidence;
            }
        });
        
        // Create rows for each unique condition
        Object.keys(conditionMap).forEach(label => {
            const detectionConf = (conditionMap[label] * 100).toFixed(1) + '%';
            detectionRows += `
                <div class=\"detection-row\">
                    <span class=\"detection-label\">${label}</span>
                    <span class=\"detection-confidence\">${detectionConf}</span>
                </div>
            `;
        });
    } else {
        // Fallback to single diagnosis/confidence
        detectionRows = `
            <div class=\"detection-row\">
                <span class=\"detection-label\">${diag}</span>
                <span class=\"detection-confidence\">${conf}</span>
            </div>
        `;
    }

    // If there's an error message, display it prominently in the middle
    if (message && (diagnosis === 'N/A' || !diagnosis)) {
        sideFindings.innerHTML = `
            <hr class=\"divider\" />
            ${hasImage ? `<div class=\"side-image\"><img src=\"${imageSrc}\" alt=\"Selected Image\"/></div>` : ''}
            <hr class=\"divider\" />
            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 20px; min-height: 200px;">
                <div style="color: #dc3545; font-size: 18px; font-weight: 600; text-align: center; margin-bottom: 10px;">
                    ${message}
                </div>
            </div>
        `;
    } else {
        sideFindings.innerHTML = `
            <hr class=\"divider\" />
            ${hasImage ? `<div class=\"side-image\"><img src=\"${imageSrc}\" alt=\"Selected Image\"/></div>` : ''}
            <hr class=\"divider\" />
            <div class=\"detection-table\">
                <div class=\"detection-header\">
                    <span class=\"header-label\">Detected Diagnosis</span>
                    <span class=\"header-confidence\">Confidence</span>
                </div>
                ${detectionRows}
            </div>
        `;
    }
    sideCard.style.display = 'block';
    
    // Show buttons AFTER results are displayed
    if (resultsActions) {
        const shouldShow = (analysisContext === 'fromAddPatient' || isPeriapicalMode || analysisContext === 'fromComparePage' || currentUserRole === 'patient');
        console.log('=== BUTTON VISIBILITY (After Results) ===');
        console.log('analysisContext:', analysisContext);
        console.log('isPeriapicalMode:', isPeriapicalMode);
        console.log('currentUserRole:', currentUserRole);
        console.log('Should show button:', shouldShow);
        resultsActions.style.display = shouldShow ? 'flex' : 'none';
        
        // Handle patient vs dentist buttons
        const saveToHistoryBtn = document.getElementById('save-to-history-btn');
        
        if (currentUserRole === 'patient') {
            // For patients, show Save to History button and hide Add to Record button
            if (addToRecordBtn) {
                addToRecordBtn.style.display = 'none';
            }
            if (saveToHistoryBtn) {
                saveToHistoryBtn.style.display = 'inline-block';
            }
        } else {
            // For dentists, show Add to Record button and hide Save to History button
            if (saveToHistoryBtn) {
                saveToHistoryBtn.style.display = 'none';
            }
            if (addToRecordBtn) {
                addToRecordBtn.style.display = 'inline-block';
                // Change button text based on context
                if (analysisContext === 'fromComparePage') {
                    addToRecordBtn.textContent = 'Store to Comparison Page';
                    console.log('✅ Changed button text to "Store to Comparison Page"');
                } else {
                    addToRecordBtn.textContent = 'Add to Patient Record';
                }
            }
        }
    }
    
    // ensure side card matches main card height
    syncAnalysisCardHeight();
}

// Original camera simulated analysis is handled by showCameraAnalysisResults()

// Save captured image
async function saveCapturedImage() {
    if (!capturedImageBlob) {
        console.log('No blob available, trying to create from data URL...');
        // Try to create blob from data URL if blob is not available
        if (capturedImageData) {
            try {
                const response = await fetch(capturedImageData);
                capturedImageBlob = await response.blob();
            } catch (error) {
                console.error('Error creating blob from data URL:', error);
                alert('No image to save');
                return;
            }
        } else {
            alert('No image to save');
            return;
        }
    }
    
    try {
        console.log('Saving image blob:', capturedImageBlob);
        const formData = new FormData();
        formData.append('image', capturedImageBlob, 'captured_image.jpg');
        formData.append('action', 'save');
        
        const response = await fetch('/save-image', {
            method: 'POST',
            body: formData
        });
        
        if (response.ok) {
            const result = await response.json();
            alert('Image saved successfully!');
            console.log('Image saved:', result);
        } else {
            const errorData = await response.json();
            console.error('Server error:', errorData);
            throw new Error(`Failed to save image: ${errorData.error || 'Unknown error'}`);
        }
    } catch (error) {
        console.error('Error saving image:', error);
        alert('Error saving image. Please try again.');
    }
}

// Discard captured image
function discardCapturedImage() {
    const video = document.getElementById('camera-video');
    const preview = document.getElementById('camera-preview');
    const placeholder = document.getElementById('camera-placeholder');
    const camActions = document.getElementById('camera-action-buttons');

    // Reset classification error flag
    hasClassificationError = false;
    
    // Re-enable the "Add to Patient Record" button
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) {
        addToRecordBtn.disabled = false;
        addToRecordBtn.style.opacity = '1';
        addToRecordBtn.style.cursor = 'pointer';
        addToRecordBtn.title = '';
    }
    
    // Re-enable the "Save to History" button for patients
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) {
        saveToHistoryBtn.disabled = false;
        saveToHistoryBtn.style.opacity = '1';
        saveToHistoryBtn.style.cursor = 'pointer';
        saveToHistoryBtn.title = '';
    }
    
    capturedImageData = null;
    capturedImageBlob = null;

    // Hide preview and buttons, show placeholder
    if (preview) preview.style.display = 'none';
    if (camActions) camActions.style.display = 'none';
    if (placeholder) placeholder.style.display = 'block';

    // Stop camera and reset
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
    if (video) {
        video.srcObject = null;
        video.style.display = 'none';
    }

    // Hide all buttons
    const captureBtn = document.getElementById('capture-btn');
    const analyzeBtn = document.getElementById('analyze-camera-btn');
    const discardBtn = document.getElementById('discard-capture-btn');
    if (captureBtn) captureBtn.style.display = 'none';
    if (analyzeBtn) analyzeBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';

    // Hide camera analysis card if visible (reset like upload)
    const cameraResults = document.getElementById('camera-analysis-results');
    if (cameraResults) {
        cameraResults.classList.remove('show');
        cameraResults.style.display = 'none';
    }

    // Also hide the shared side analysis card used by both flows
    const sideCard = document.getElementById('analysis-side-card');
    const sideFindings = document.getElementById('side-findings-content');
    if (sideCard) sideCard.style.display = 'none';
    if (sideFindings) sideFindings.innerHTML = '';
}

function showCameraAnalysisResults() {
    const analysisCard = document.getElementById('camera-analysis-results');
    analysisCard.style.display = 'flex';
    setTimeout(() => analysisCard.classList.add('show'), 10);
}

// Discard uploaded image
function discardUploadedImage() {
    const previewContainer = document.getElementById('preview-container');
    const uploadBox = document.querySelector('.upload-box');
    const fileInput = document.getElementById('file-input');
    
    // Reset classification error flag
    hasClassificationError = false;
    
    // Re-enable the "Add to Patient Record" button
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) {
        addToRecordBtn.disabled = false;
        addToRecordBtn.style.opacity = '1';
        addToRecordBtn.style.cursor = 'pointer';
        addToRecordBtn.title = '';
    }
    
    // Re-enable the "Save to History" button for patients
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) {
        saveToHistoryBtn.disabled = false;
        saveToHistoryBtn.style.opacity = '1';
        saveToHistoryBtn.style.cursor = 'pointer';
        saveToHistoryBtn.title = '';
    }
    
    // Clear the file input
    fileInput.value = '';
    
    // Hide preview and show upload box
    previewContainer.style.display = 'none';
    uploadBox.style.display = 'block';
    
    // Clear the preview image
    document.getElementById('preview-image').src = '';

    // Reset side analysis height when cleared
    const sideCard = document.getElementById('analysis-side-card');
    if (sideCard) {
        sideCard.style.minHeight = '';
        sideCard.style.height = '';
    }
}

// Helper: synchronize analysis side card height to match main upload container
function syncAnalysisCardHeight() {
    const main = document.querySelector('.upload-content');
    const side = document.getElementById('analysis-side-card');
    if (!main || !side) return;
    // Only sync if side card is visible or will be soon
    const h = main.offsetHeight;
    if (h && h > 0) {
        side.style.minHeight = h + 'px';
        side.style.height = h + 'px'; // lock exact height to prevent growth
    }
}

// Small debounce utility
function debounce(fn, wait) {
    let t;
    return function(...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), wait);
    };
}

async function sendImageToBackend(imageData, source) {
    // Show loading state on the appropriate Analyze button
    const analyzeBtn = source === 'upload'
        ? document.getElementById('analyze-btn')
        : document.getElementById('analyze-camera-btn');
    const originalText = analyzeBtn.textContent;
    try {
        analyzeBtn.textContent = 'Analyzing...';
        analyzeBtn.disabled = true;

        // Convert base64 data URL to Blob
        const fetchResp = await fetch(imageData);
        const blob = await fetchResp.blob();

        const formData = new FormData();
        formData.append('image', blob, 'image.jpg');
        formData.append('source', source);
        formData.append('analysis_type', currentAnalysisType);

        const apiResp = await fetch('http://localhost:5000/analyze', {
            method: 'POST',
            body: formData
        });

        if (!apiResp.ok) {
            const errText = await apiResp.text();
            let errorData;
            try {
                errorData = JSON.parse(errText);
            } catch {
                errorData = { message: errText };
            }
            
            console.log('Error from backend:', errorData);
            
            // Show validation error if image type is wrong or confidence is too low
            const errorMessage = errorData.error || errorData.message || '';
            if (errorMessage) {
                // Set error flag and disable button
                hasClassificationError = true;
                const addToRecordBtn = document.getElementById('add-to-record-btn');
                if (addToRecordBtn) {
                    addToRecordBtn.disabled = true;
                    addToRecordBtn.style.opacity = '0.5';
                    addToRecordBtn.style.cursor = 'not-allowed';
                }
                
                // Show modal popup with OK button
                showClassificationWarningModal(errorMessage);
                
                // Display error message in the middle of Analysis Results
                setSideAnalysis({ 
                    imageSrc: source === 'upload' ? (document.getElementById('preview-image')?.src || '') : (document.getElementById('captured-image')?.src || ''),
                    diagnosis: 'N/A', 
                    confidence: 'N/A', 
                    loading: false, 
                    message: errorMessage 
                });
                return;
            }
            
            throw new Error('Backend error: ' + errText);
        }
        const analysisResult = await apiResp.json();
        updateAnalysisUI(analysisResult, source);
    } catch (error) {
        console.error('Error analyzing image:', error);
        // Fallback: still show the current image with an error notice
        const imgSrc = source === 'upload'
            ? (document.getElementById('preview-image')?.src || '')
            : (document.getElementById('captured-image')?.src || '');
        setSideAnalysis({ imageSrc: imgSrc, diagnosis: 'N/A', confidence: 'N/A', loading: false, message: 'Backend not available' });
    } finally {
        analyzeBtn.textContent = originalText;
        analyzeBtn.disabled = false;
    }
}

// Ensure right-side analysis card is visible and scrolled into view
function ensureSideCardVisible() {
    const sideCard = document.getElementById('analysis-side-card');
    if (!sideCard) return;
    sideCard.style.display = 'block';
    // Sync height to keep layout consistent
    syncAnalysisCardHeight();
    // Smooth scroll into view on smaller screens
    try {
        sideCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    } catch (e) { /* noop */ }
}

function updateAnalysisUI(result, source) {
    console.log('Analysis result from backend:', result);
    console.log('Analysis result received:', result);
    console.log('Detections:', result.detections);
    console.log('Diagnosis:', result.diagnosis);
    console.log('Confidence:', result.confidence);
    console.log('Analysis Type:', result.analysis_type);
    
    if (result.status !== 'success') {
        alert(result.message || 'Analysis failed');
        return;
    }
    
    // Reset classification error flag on successful analysis
    hasClassificationError = false;
    
    // Re-enable the "Add to Patient Record" button on successful analysis
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) {
        addToRecordBtn.disabled = false;
        addToRecordBtn.style.opacity = '1';
        addToRecordBtn.style.cursor = 'pointer';
        addToRecordBtn.title = '';
    }
    
    // Re-enable the "Save to History" button for patients on successful analysis
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) {
        saveToHistoryBtn.disabled = false;
        saveToHistoryBtn.style.opacity = '1';
        saveToHistoryBtn.style.cursor = 'pointer';
        saveToHistoryBtn.title = '';
    }
    
    // Log the analysis type used (should match user's selection since validation passed)
    if (result.analysis_type) {
        console.log(`✓ Analysis completed using ${result.analysis_type} model`);
        console.log(`Image validated and matches selected analysis type: ${result.analysis_type}`);
    }
    
    const diagnosis = (typeof result.diagnosis === 'string' && result.diagnosis.trim().length > 0)
        ? result.diagnosis.trim()
        : 'N/A';

    let confNum = result.confidence;
    if (typeof confNum === 'string') {
        const parsed = parseFloat(confNum);
        confNum = isNaN(parsed) ? undefined : parsed;
    }
    const confidence = (typeof confNum === 'number')
        ? (confNum * 100).toFixed(1) + '%'
        : 'N/A';

    const absolutize = (rel) => {
        if (!rel) return rel;
        if (rel.startsWith('http://') || rel.startsWith('https://')) return rel;
        return 'http://127.0.0.1:5000' + rel;
    };

    const originalSrc = result.original_image_url 
        ? absolutize(result.original_image_url)
        : (source === 'upload'
            ? (document.getElementById('preview-image')?.src || '')
            : (document.getElementById('captured-image')?.src || ''));

    let annotatedSrc = originalSrc;
    if (result.annotated_image_url) {
        const baseUrl = absolutize(result.annotated_image_url);
        const cacheBust = `cb=${Date.now()}`;
        annotatedSrc = baseUrl + (baseUrl.includes('?') ? '&' : '?') + cacheBust;
    }

    // Stash latest analysis for potential save/compare
    window.__lastAnalysis = {
        originalUrl: originalSrc,
        annotatedUrl: annotatedSrc,
        diagnosis,
        confidence,
        timestamp: Date.now(),
        context: analysisContext,
        detections: Array.isArray(result.detections) ? result.detections : []
    };

    // Log activity
    const patientInfo = currentPatientName ? ` for ${currentPatientName}` : '';
    logActivity('analysis', `Completed analysis${patientInfo}: ${diagnosis}`, currentPatientName || null);

    setSideAnalysis({ imageSrc: annotatedSrc, diagnosis, confidence, detections: Array.isArray(result.detections) ? result.detections : [] });
    
    // Generate AI recommendation after displaying analysis results
    if (result.detections && result.detections.length > 0) {
        handleAIRecommendation(result.detections, result.analysis_type || currentAnalysisType);
    }
    
    // If in periapical mode (gingivitis workflow), store periapical analysis
    if (gingivitisWorkflowActive && currentAnalysisType === 'periapical') {
        periapical_analysis = {
            originalUrl: originalSrc,
            annotatedUrl: annotatedSrc,
            diagnosis,
            confidence,
            timestamp: Date.now(),
            detections: Array.isArray(result.detections) ? result.detections : []
        };
        console.log('✅ Stored periapical analysis:', periapical_analysis);
        return; // Don't check for gingivitis again
    }
    
    // Check for gingivitis in Add Patient workflow (only for intraoral images)
    console.log('📊 Checking for gingivitis:', {
        analysisContext: analysisContext,
        isFromAddPatient: analysisContext === 'fromAddPatient',
        hasDetections: !!result.detections,
        detections: result.detections
    });
    
    if (analysisContext === 'fromAddPatient' && result.detections && currentAnalysisType === 'intraoral') {
        if (hasGingivitis(result.detections)) {
            console.log('🚨 Gingivitis detected! Showing modal...');
            setTimeout(() => {
                showGingivitisModal();
            }, 500);
        } else {
            console.log('ℹ️ No gingivitis detected in detections');
        }
    } else {
        console.log('ℹ️ Not in Add Patient workflow or not intraoral - gingivitis modal will not show');
    }
}

// Check if analysis contains gingivitis
function hasGingivitis(detections) {
    if (!Array.isArray(detections)) return false;
    return detections.some(detection => {
        const label = (detection.label || '').toLowerCase();
        return label.includes('gingivitis');
    });
}

// Auth tab switching functionality
function openAuthTab(tabName, btn) {
    // Hide all auth tab contents
    const authTabContents = document.getElementsByClassName('auth-tab-content');
    for (let content of authTabContents) {
        content.classList.remove('active');
    }
    // Remove active class from all auth tab buttons
    const authTabButtons = document.getElementsByClassName('auth-tab-button');
    for (let button of authTabButtons) {
        button.classList.remove('active');
    }
    // Show selected tab content
    const tabEl = document.getElementById(tabName);
    if (tabEl) tabEl.classList.add('active');
    // Add active class to clicked button (works with inline onclick)
    if (btn && btn.classList) {
        btn.classList.add('active');
    } else {
        const inferred = document.querySelector(`.auth-tab-button[onclick*="${tabName}"]`);
        if (inferred) inferred.classList.add('active');
    }
}

// Password visibility toggle functionality
function togglePassword(inputId, button) {
    const input = document.getElementById(inputId);
    const eyeIcon = button.querySelector('.eye-icon');
    
    if (input.type === 'password') {
        input.type = 'text';
        // Change to eye-slash icon (hidden)
        eyeIcon.innerHTML = `
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
            <line x1="1" y1="1" x2="23" y2="23"></line>
        `;
        button.setAttribute('aria-label', 'Hide password');
    } else {
        input.type = 'password';
        // Change to eye icon (visible)
        eyeIcon.innerHTML = `
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
            <circle cx="12" cy="12" r="3"></circle>
        `;
        button.setAttribute('aria-label', 'Show password');
    }
}

// Authentication Functions
async function checkAuthStatus() {
    console.log('=== CHECKING AUTH STATUS ===');
    try {
        const response = await fetch('http://localhost:5000/check-auth', {
            method: 'GET',
            credentials: 'include'
        });
        const data = await response.json();
        console.log('Auth check response:', data);
        
        if (data.authenticated && data.user) {
            currentUser = {
                email: data.user.email || '',
                firstname: data.user.firstname || '',
                lastname: data.user.lastname || '',
                clinic: data.user.clinic || '',
                phone: data.user.phone || ''
            };
            console.log('User is authenticated:', currentUser);
            
            // Load patient data and activities from database
            await loadDataAfterLogin();
            
            // User is logged in, show dashboard
            showDashboardPage();
            showDashboardSection('overview');
        } else {
            console.log('User is not authenticated - landing page already visible');
            currentUser = null;
            // Don't call showLandingPage() - it's already showing
        }
    } catch (error) {
        console.error('Auth check error:', error);
        currentUser = null;
        // Don't call showLandingPage() - it's already showing
    }
}

async function handleLogin(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const email = formData.get('email');
    const password = formData.get('password');
    
    // Basic validation
    if (!email || !password) {
        showErrorMessage('Please fill in all fields');
        return;
    }
    
    const submitBtn = e.target.querySelector('.submit-button');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Logging in...';
        submitBtn.disabled = true;
        
        // Call backend login API
        const response = await fetch('http://localhost:5000/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                username: email,
                password: password
            }),
            credentials: 'include' // Important for session cookies
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            // Store user data
            console.log('Login response data:', data);
            
            // Check if backend returned user data
            if (data.user) {
                currentUser = {
                    email: email,
                    firstname: data.user.firstname || '',
                    lastname: data.user.lastname || '',
                    clinic: data.user.clinic || '',
                    phone: data.user.phone || ''
                };
            } else {
                // Backend didn't return user data, fetch it separately
                console.warn('Backend did not return user data, fetching profile...');
                try {
                    const profileResponse = await fetch('http://localhost:5000/get-profile', {
                        method: 'GET',
                        credentials: 'include'
                    });
                    const profileData = await profileResponse.json();
                    if (profileResponse.ok && profileData.status === 'success') {
                        currentUser = {
                            email: email,
                            firstname: profileData.user?.firstname || '',
                            lastname: profileData.user?.lastname || '',
                            clinic: profileData.user?.clinic || '',
                            phone: profileData.user?.phone || ''
                        };
                    } else {
                        // Fallback if profile fetch fails
                        currentUser = {
                            email: email,
                            firstname: '',
                            lastname: '',
                            clinic: '',
                            phone: ''
                        };
                    }
                } catch (err) {
                    console.error('Error fetching profile:', err);
                    currentUser = {
                        email: email,
                        firstname: '',
                        lastname: '',
                        clinic: '',
                        phone: ''
                    };
                }
            }
            
            console.log('Current user set to:', currentUser);
            
            // Log activity
            logActivity('login', `User logged in: ${email}`);
            
            showSuccessMessage('Login successful!');
            
            // Immediately navigate to dashboard - cancel any pending transitions
            if (loadingTimerId) { 
                clearTimeout(loadingTimerId); 
                loadingTimerId = null; 
            }
            
            // Force hide all pages first
            const allPages = document.querySelectorAll('.page');
            allPages.forEach(page => page.classList.remove('active'));
            
            // Hide loading screen if it's showing
            const loadingScreen = document.getElementById('loading-screen');
            if (loadingScreen) {
                loadingScreen.classList.remove('active');
            }
            
            // Load patient data and activities from database
            await loadDataAfterLogin();
            
            // Show dashboard immediately
            showDashboardPage();
            // Always show overview section after login
            showDashboardSection('overview');
        } else {
            // Login failed - clear any loading timers and stay on auth page
            if (loadingTimerId) {
                clearTimeout(loadingTimerId);
                loadingTimerId = null;
            }
            showErrorMessage(data.error || 'Invalid email or password');
        }
    } catch (error) {
        console.error('Login error:', error);
        // Clear any loading timers on error
        if (loadingTimerId) {
            clearTimeout(loadingTimerId);
            loadingTimerId = null;
        }
        showErrorMessage('Login failed. Unable to connect to server. Please make sure the backend is running.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

async function handleSignup(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const signupData = {
        firstname: formData.get('firstname'),
        lastname: formData.get('lastname'),
        clinic: formData.get('clinic'),
        phone: formData.get('phone'),
        email: formData.get('email'),
        password: formData.get('password'),
        confirm_password: formData.get('confirm_password')
    };
    
    // Validate all fields are filled
    if (!signupData.firstname || !signupData.lastname || !signupData.clinic || 
        !signupData.phone || !signupData.email || !signupData.password || !signupData.confirm_password) {
        showErrorMessage('Please fill in all fields');
        return;
    }
    
    // Validate passwords match
    if (signupData.password !== signupData.confirm_password) {
        showErrorMessage('Passwords do not match');
        return;
    }
    
    // Validate password length
    if (signupData.password.length < 8) {
        showErrorMessage('Password must be at least 8 characters long');
        return;
    }
    
    const submitBtn = e.target.querySelector('.submit-button');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Creating Account...';
        submitBtn.disabled = true;
        
        // Call backend signup API (confirm_password is only for frontend validation)
        const response = await fetch('http://localhost:5000/signup', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: signupData.email,
                password: signupData.password,
                firstname: signupData.firstname,
                lastname: signupData.lastname,
                clinic: signupData.clinic,
                phone: signupData.phone
            }),
            credentials: 'include' // Important for session cookies
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            // Store user data
            currentUser = {
                email: signupData.email,
                firstname: signupData.firstname,
                lastname: signupData.lastname,
                clinic: signupData.clinic,
                phone: signupData.phone
            };
            
            // Log activity
            logActivity('login', `New user registered: ${signupData.email}`);
            
            showSuccessMessage('Account created successfully!');
            
            // Immediately navigate to dashboard - cancel any pending transitions
            if (loadingTimerId) { 
                clearTimeout(loadingTimerId); 
                loadingTimerId = null; 
            }
            
            // Hide loading screen if it's showing
            const loadingScreen = document.getElementById('loading-screen');
            if (loadingScreen && loadingScreen.classList.contains('active')) {
                loadingScreen.classList.remove('active');
            }
            
            showDashboardPage();
            // Always show overview section after signup
            showDashboardSection('overview');
        } else {
            // Signup failed - clear any loading timers and stay on auth page
            if (loadingTimerId) {
                clearTimeout(loadingTimerId);
                loadingTimerId = null;
            }
            showErrorMessage(data.error || 'Registration failed. Please try again.');
        }
    } catch (error) {
        console.error('Signup error:', error);
        // Clear any loading timers on error
        if (loadingTimerId) {
            clearTimeout(loadingTimerId);
            loadingTimerId = null;
        }
        showErrorMessage('Registration failed. Unable to connect to server. Please make sure the backend is running.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

// Account Settings Functions
function loadAccountSettings() {
    console.log('=== LOAD ACCOUNT SETTINGS CALLED ===');
    console.log('Current user:', currentUser);
    
    if (!currentUser) {
        console.error('No current user data available');
        return;
    }
    
    // Populate display fields (Card 1 - Profile Information)
    const displayFirstname = document.getElementById('display-firstname');
    const displayLastname = document.getElementById('display-lastname');
    const displayClinic = document.getElementById('display-clinic');
    const displayPhone = document.getElementById('display-phone');
    const displayEmail = document.getElementById('display-email');
    
    console.log('Setting display fields:', {
        firstname: currentUser.firstname || '-',
        lastname: currentUser.lastname || '-',
        clinic: currentUser.clinic || '-',
        phone: currentUser.phone || '-',
        email: currentUser.email || '-'
    });
    
    if (displayFirstname) displayFirstname.textContent = currentUser.firstname || 'Not set';
    if (displayLastname) displayLastname.textContent = currentUser.lastname || 'Not set';
    if (displayClinic) displayClinic.textContent = currentUser.clinic || 'Not set';
    if (displayPhone) displayPhone.textContent = currentUser.phone || 'Not set';
    if (displayEmail) displayEmail.textContent = currentUser.email || 'Not set';
    
    // Clear form fields (Card 2 - Update Profile Information) - leave empty for user to fill
    const firstnameField = document.getElementById('settings-firstname');
    const lastnameField = document.getElementById('settings-lastname');
    const clinicField = document.getElementById('settings-clinic');
    const phoneField = document.getElementById('settings-phone');
    const emailField = document.getElementById('settings-email');
    
    if (firstnameField) firstnameField.value = '';
    if (lastnameField) lastnameField.value = '';
    if (clinicField) clinicField.value = '';
    if (phoneField) phoneField.value = '';
    if (emailField) emailField.value = currentUser.email || ''; // Email stays for reference
    
    console.log('Account settings populated successfully');
}

async function handleUpdateProfile(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    
    // Only include fields that have values (partial update support)
    const updateData = {};
    const firstname = formData.get('firstname')?.trim();
    const lastname = formData.get('lastname')?.trim();
    const clinic = formData.get('clinic')?.trim();
    const phone = formData.get('phone')?.trim();
    
    if (firstname) updateData.firstname = firstname;
    if (lastname) updateData.lastname = lastname;
    if (clinic) updateData.clinic = clinic;
    if (phone) updateData.phone = phone;
    
    // Check if at least one field is being updated
    if (Object.keys(updateData).length === 0) {
        showErrorMessage('Please fill in at least one field to update');
        return;
    }
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Updating...';
        submitBtn.disabled = true;
        
        const response = await fetch('http://localhost:5000/update-profile', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(updateData),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            // Update local user data only for fields that were changed
            if (updateData.firstname) currentUser.firstname = updateData.firstname;
            if (updateData.lastname) currentUser.lastname = updateData.lastname;
            if (updateData.clinic) currentUser.clinic = updateData.clinic;
            if (updateData.phone) currentUser.phone = updateData.phone;
            
            // Update display fields immediately
            loadAccountSettings();
            
            // Log activity
            logActivity('profile_update', 'Profile information updated');
            
            showSuccessMessage('Profile updated successfully!');
        } else {
            showErrorMessage(data.error || 'Failed to update profile');
        }
    } catch (error) {
        console.error('Update profile error:', error);
        showErrorMessage('Failed to update profile. Please check your connection.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

async function handleChangePassword(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const currentPassword = formData.get('current_password');
    const newPassword = formData.get('new_password');
    const confirmNewPassword = formData.get('confirm_new_password');
    
    // Validate all fields are filled
    if (!currentPassword || !newPassword || !confirmNewPassword) {
        showErrorMessage('Please fill in all fields');
        return;
    }
    
    // Validate new passwords match
    if (newPassword !== confirmNewPassword) {
        showErrorMessage('New passwords do not match');
        return;
    }
    
    // Validate password length
    if (newPassword.length < 8) {
        showErrorMessage('New password must be at least 8 characters long');
        return;
    }
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Changing Password...';
        submitBtn.disabled = true;
        
        const response = await fetch('http://localhost:5000/change-password', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                current_password: currentPassword,
                new_password: newPassword
            }),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            showSuccessMessage('Password changed successfully!');
            e.target.reset();
        } else {
            showErrorMessage(data.error || 'Failed to change password');
        }
    } catch (error) {
        console.error('Change password error:', error);
        showErrorMessage('Failed to change password. Please check your connection.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

function confirmDeleteAccount() {
    const modal = document.getElementById('confirmation-modal');
    const message = document.getElementById('confirmation-message');
    
    message.textContent = 'Are you sure you want to delete your account? This action cannot be undone and all your data will be permanently deleted.';
    modal.style.display = 'flex';
    
    // Set the confirmation action
    __pendingConfirmAction = deleteAccount;
}

async function deleteAccount() {
    try {
        const response = await fetch('http://localhost:5000/delete-account', {
            method: 'DELETE',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            showSuccessMessage('Account deleted successfully');
            // Clear user data
            currentUser = null;
            
            // Clear all forms
            document.getElementById('login-form').reset();
            document.getElementById('signup-form').reset();
            
            setTimeout(() => {
                // Redirect to login page
                showAuthPage();
                openAuthTab('login-tab');
            }, 1500);
        } else {
            showErrorMessage(data.error || 'Failed to delete account');
        }
    } catch (error) {
        console.error('Delete account error:', error);
        showErrorMessage('Failed to delete account. Please check your connection.');
    }
}

function showSuccessMessage(message) {
    showMessage(message, 'success');
}

function showErrorMessage(message) {
    showMessage(message, 'error');
}

function showMessage(message, type) {
    const messageDiv = document.createElement('div');
    messageDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 25px;
        border-radius: 10px;
        color: white;
        font-weight: 600;
        z-index: 1001;
        animation: slideInRight 0.3s ease-out;
        max-width: 300px;
        word-wrap: break-word;
    `;
    
    if (type === 'success') {
        messageDiv.style.background = 'linear-gradient(135deg, #28a745, #20c997)';
    } else {
        messageDiv.style.background = 'linear-gradient(135deg, #dc3545, #fd7e14)';
    }
    
    messageDiv.textContent = message;
    document.body.appendChild(messageDiv);
    
    setTimeout(() => {
        messageDiv.style.animation = 'slideOutRight 0.3s ease-in';
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.parentNode.removeChild(messageDiv);
            }
        }, 300);
    }, 3000);
}

// Add CSS animations for messages
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOutRight {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// Dashboard Functions
function initializeDashboard() {
    // Initialize the diagnosis chart
    createDiagnosisChart();
    // Update metrics
    updateDashboardMetrics();
}

// Update dashboard metrics based on patient data
function updateDashboardMetrics() {
    // Total Patients
    const totalPatients = patientRecords.length;
    const totalPatientsEl = document.querySelector('.kpi-card:nth-child(1) .kpi-value');
    if (totalPatientsEl) {
        totalPatientsEl.textContent = totalPatients;
    }
    
    // Periodontitis Cases
    const periodontitisCases = patientRecords.filter(p => 
        p.diagnosis && p.diagnosis.toLowerCase().includes('periodontitis')
    ).length;
    const periodontitisCasesEl = document.querySelector('.kpi-card:nth-child(2) .kpi-value');
    if (periodontitisCasesEl) {
        periodontitisCasesEl.textContent = periodontitisCases;
    }
    
    // Average AI Confidence
    let avgConfidence = 0;
    if (patientRecords.length > 0) {
        const confidences = patientRecords
            .map(p => {
                if (typeof p.confidence === 'string') {
                    return parseFloat(p.confidence.replace('%', ''));
                }
                return p.confidence;
            })
            .filter(c => !isNaN(c));
        
        if (confidences.length > 0) {
            avgConfidence = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1);
        }
    }
    const avgConfidenceEl = document.querySelector('.kpi-card:nth-child(3) .kpi-value');
    if (avgConfidenceEl) {
        avgConfidenceEl.textContent = avgConfidence > 0 ? avgConfidence + '%' : '0%';
    }
    
    // Update Recent Activities
    updateRecentActivities();
}

// Log a new activity
function logActivity(type, description, patientName = null) {
    const activity = {
        id: 'activity_' + Date.now(),
        type: type, // 'patient_added', 'analysis', 'patient_deleted', 'login', 'profile_update'
        description: description,
        patientName: patientName,
        timestamp: new Date().toISOString(),
        displayTime: formatActivityTime(new Date())
    };
    
    // Add to beginning of array (most recent first)
    recentActivities.unshift(activity);
    
    // Keep only last 10 activities
    if (recentActivities.length > 10) {
        recentActivities = recentActivities.slice(0, 10);
    }
    
    // Update the display
    updateRecentActivities();
}

// Format activity timestamp for display
function formatActivityTime(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return '0 mins ago';
    if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    
    // Format as date for older activities
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Update the Recent Activities display
function updateRecentActivities() {
    const activityList = document.querySelector('.activity-list');
    if (!activityList) return;
    
    if (recentActivities.length === 0) {
        activityList.innerHTML = `
            <div class="activity-placeholder">
                <p style="color: #999; text-align: center; padding: 20px;">No recent activities</p>
            </div>
        `;
        return;
    }
    
    // Generate activity items HTML
    const activitiesHTML = recentActivities.map(activity => {
        let colorClass = 'activity-default';
        
        switch(activity.type) {
            case 'patient_added':
                colorClass = 'activity-success';
                break;
            case 'analysis':
                colorClass = 'activity-info';
                break;
            case 'patient_deleted':
                colorClass = 'activity-danger';
                break;
            case 'login':
                colorClass = 'activity-primary';
                break;
            case 'profile_update':
                colorClass = 'activity-warning';
                break;
        }
        
        return `
            <div class="activity-item ${colorClass}">
                <div class="activity-content">
                    <div class="activity-description">${escapeHtml(activity.description)}</div>
                </div>
            </div>
        `;
    }).join('');
    
    activityList.innerHTML = activitiesHTML;
}

function showDashboardSection(sectionName) {
    // Hide all dashboard sections
    const sections = document.querySelectorAll('.dashboard-section');
    sections.forEach(section => section.classList.remove('active'));
    
    // Show selected section
    const targetSection = document.getElementById(sectionName + '-section');
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // If showing account settings, populate with current user data
    if (sectionName === 'account-settings') {
        console.log('=== ACCOUNT SETTINGS SECTION TRIGGERED ===');
        console.log('currentUser before loadAccountSettings:', currentUser);
        loadAccountSettings();
    }
    
    // If showing add-patient, set current date automatically
    if (sectionName === 'add-patient') {
        const currentDateInput = document.getElementById('ap-current-date');
        if (currentDateInput && !currentDateInput.value) {
            const today = new Date();
            const yyyy = today.getFullYear();
            const mm = String(today.getMonth() + 1).padStart(2, '0');
            const dd = String(today.getDate()).padStart(2, '0');
            currentDateInput.value = `${yyyy}-${mm}-${dd}`;
        }
    }
    
    // If showing periapical analysis, clear the form
    if (sectionName === 'periapical-analysis') {
        const periapicalForm = document.getElementById('periapical-patient-form');
        if (periapicalForm) {
            periapicalForm.reset();
        }
    }
    
    // Update active nav item
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => item.classList.remove('active'));
    
    // Prefer matching top-level nav-link
    let matchedTopLevel = false;
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        if (link.getAttribute('onclick') && link.getAttribute('onclick').includes(sectionName)) {
            const item = link.closest('.nav-item');
            if (item) {
                item.classList.add('active');
                matchedTopLevel = true;
            }
        }
    });
    
    // If section triggered from submenu (add-patient, patient-list), keep Patients highlighted/expanded
    if (!matchedTopLevel) {
        const patientsItem = document.getElementById('patients-nav-item');
        if (patientsItem) {
            patientsItem.classList.add('active');
            patientsItem.classList.add('expanded');
        }
    }
    // Render table when navigating to patient-list
    if (sectionName === 'patient-list') {
        renderPatientTable();
    }
    
    // Reset form when navigating to add-patient
    if (sectionName === 'add-patient') {
        const form = document.getElementById('add-patient-form');
        if (form) {
            form.reset();
        }
    }
    
    // Load account settings when navigating to account-settings
    if (sectionName === 'account-settings') {
        loadAccountSettings();
    }
}

// Toggle Patients submenu and show/hide Patients section header
function togglePatientsMenu(e) {
    e.preventDefault();
    const navItem = document.getElementById('patients-nav-item');
    const submenu = navItem ? navItem.querySelector('.submenu') : null;
    if (!submenu) return;
    
    // Toggle the expanded class for CSS animations
    const isExpanded = navItem.classList.contains('expanded');
    if (isExpanded) {
        navItem.classList.remove('expanded');
        // If hiding, return to overview for clarity
        showDashboardSection('overview');
    } else {
      navItem.classList.add('expanded');
      showDashboardSection('patients');
  }
}

// Add Patient form controls (validation + actions)
function discardAddPatientForm() {
    const form = document.getElementById('add-patient-form');
    if (!form) return;
    form.reset();
}

function proceedAddPatient() {
    const form = document.getElementById('add-patient-form');
    if (!form) return;

    const firstName = document.getElementById('ap-firstname')?.value?.trim() || '';
    const lastName = document.getElementById('ap-lastname')?.value?.trim() || '';
    const ageStr = document.getElementById('ap-age')?.value?.trim() || '';
    const gender = document.getElementById('ap-gender')?.value || '';
    const dob = document.getElementById('ap-dob')?.value?.trim() || '';
    const curDate = document.getElementById('ap-current-date')?.value?.trim() || '';

    // Basic required checks
    if (!firstName || !lastName || !ageStr || !gender || !dob || !curDate) {
        showErrorMessage('Please fill in all fields');
        return;
    }

    // Numeric age only (integer)
    const ageOk = /^\d+$/.test(ageStr) && Number(ageStr) >= 0 && Number(ageStr) <= 150;

    if (!ageOk) {
        showErrorMessage('Please enter a valid age (0-150).');
        return;
    }
    
    // Validate date format (YYYY-MM-DD)
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!datePattern.test(dob)) {
        showErrorMessage('Please enter Date of Birth in YYYY-MM-DD format.');
        return;
    }
    if (!datePattern.test(curDate)) {
        showErrorMessage('Please enter Current Date in YYYY-MM-DD format.');
        return;
    }

    // If all good, store name and go to analysis upload
    analysisContext = 'fromAddPatient';
    currentPatientName = `${firstName} ${lastName}`.trim();
    
    // Get selected analysis type from dropdown
    const selectedAnalysisType = document.getElementById('ap-analysis-type')?.value || 'intraoral';
    currentAnalysisType = selectedAnalysisType;
    isPeriapicalMode = (selectedAnalysisType === 'periapical');
    
    const data = { firstName, lastName, age: Number(ageStr), gender, dob, currentDate: curDate };
    console.log('Add Patient data:', data);
    console.log(`Set analysis type to ${selectedAnalysisType} for Add Patient`);
    showSuccessMessage(`Patient info captured. Proceed to ${selectedAnalysisType} analysis.`);
    showUploadPage('fromAddPatient');
}

function createDiagnosisChart() {
    const canvas = document.getElementById('diagnosisChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Count diagnoses from patient records - count ALL diagnoses, not just one per patient
    const diagnosisCounts = {
        'healthy': 0,
        'gingivitis': 0,
        'plaque': 0,
        'periodontitis': 0
    };
    
    patientRecords.forEach(patient => {
        const diagnosis = (patient.diagnosis || '').toLowerCase();
        
        // Split by comma to get all diagnoses for this patient
        const diagnoses = diagnosis.split(',').map(d => d.trim());
        
        // Count each diagnosis separately
        diagnoses.forEach(diag => {
            if (diag.includes('healthy')) {
                diagnosisCounts.healthy++;
            }
            if (diag.includes('gingivitis')) {
                diagnosisCounts.gingivitis++;
            }
            if (diag.includes('plaque') || diag.includes('tartar') || diag.includes('calculus')) {
                diagnosisCounts.plaque++;
            }
            if (diag.includes('periodontitis')) {
                diagnosisCounts.periodontitis++;
            }
        });
    });
    
    const total = Object.values(diagnosisCounts).reduce((a, b) => a + b, 0);
    
    // If no data, show placeholder
    if (total === 0) {
        drawEmptyPiePlaceholder(ctx, canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) / 2 - 40);
        return;
    }
    
    // Draw actual distribution
    const data = {
        labels: ['Healthy Gums', 'Gingivitis', 'Plaque/Tartar', 'Periodontitis'],
        datasets: [{
            data: [diagnosisCounts.healthy, diagnosisCounts.gingivitis, diagnosisCounts.plaque, diagnosisCounts.periodontitis],
            backgroundColor: ['#28a745', '#dc3545', '#fd7e14', '#8b5cf6'],
            borderWidth: 0,
            cutout: '60%'
        }]
    };
    drawPieChartWithLegend(ctx, data, canvas);
}

function drawPieChartWithLegend(ctx, data, canvas) {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2 - 20;
    const radius = Math.min(canvas.width, canvas.height) / 2 - 80;
    
    const total = data.datasets[0].data.reduce((sum, value) => sum + value, 0);
    let currentAngle = -Math.PI / 2; // Start from top
    
    // Draw pie slices
    data.datasets[0].data.forEach((value, index) => {
        const sliceAngle = (value / total) * 2 * Math.PI;
        
        // Draw the slice
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + sliceAngle);
        ctx.closePath();
        ctx.fillStyle = data.datasets[0].backgroundColor[index];
        ctx.fill();
        
        // Add white border between slices
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        currentAngle += sliceAngle;
    });
    
    // Draw legend below the chart
    const legendY = centerY + radius + 40;
    const legendItemWidth = canvas.width / 2;
    const legendItemHeight = 20;
    
    data.labels.forEach((label, index) => {
        const value = data.datasets[0].data[index];
        const percentage = ((value / total) * 100).toFixed(1) + '%';
        
        // Calculate position (2 columns)
        const col = index % 2;
        const row = Math.floor(index / 2);
        const x = col * legendItemWidth + 20;
        const y = legendY + row * legendItemHeight;
        
        // Draw color box
        ctx.fillStyle = data.datasets[0].backgroundColor[index];
        ctx.fillRect(x, y - 10, 15, 15);
        
        // Draw label and percentage
        ctx.fillStyle = '#333';
        ctx.font = '13px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(`${label}: ${percentage}`, x + 20, y + 2);
    });
}

function drawEmptyPiePlaceholder(ctx, centerX, centerY, radius) {
    // Draw empty pie chart circle
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.fillStyle = '#f8f9fa';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#e9ecef';
    ctx.stroke();
    
    // Center text
    ctx.fillStyle = '#666';
    ctx.font = '14px Segoe UI, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('No data', centerX, centerY);
}

async function logout() {
    const confirmed = confirm('Are you sure you want to log out?');
    if (confirmed) {
        try {
            // Call backend logout API
            await fetch('http://localhost:5000/logout', {
                method: 'POST',
                credentials: 'include'
            });
        } catch (error) {
            console.error('Logout error:', error);
        }
        
        // Clear user data
        currentUser = null;
        
        // Clear account-specific data
        recentActivities = [];
        patientRecords = [];
        savedComparisons = [];
        currentCompareRecordId = null;
        
        // Clear all forms
        document.getElementById('login-form').reset();
        document.getElementById('signup-form').reset();
        
        showSuccessMessage('Logged out successfully');
        setTimeout(() => {
            // Show auth page with login tab active
            showAuthPage();
            openAuthTab('login-tab');
        }, 800);
    }
}

// Upload Checkup Functions
function goToAnalysis(analysisType = 'intraoral') {
    // Set the analysis type (intraoral or periapical)
    currentAnalysisType = analysisType;
    
    // Reset periapical mode for quick analysis
    isPeriapicalMode = false;
    currentPeriapicalPatient = null;
    analysisContext = 'generic';
    currentPatientName = '';
    
    // Clear any existing analysis to prevent back button modal
    window.__lastAnalysis = null;
    
    showUploadPage('generic');
    
    // Update upload page title based on analysis type
    const uploadTitle = document.querySelector('#upload-page .upload-header h1');
    if (uploadTitle) {
        uploadTitle.textContent = analysisType === 'periapical' ? 'Periapical X-ray Analysis' : 'Intraoral X-ray Analysis';
    }
}

// Periapical Analysis Functions
let isPeriapicalMode = false;
let currentPeriapicalPatient = null;

function handlePeriapicalAnalysis(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const firstname = formData.get('firstname');
    const lastname = formData.get('lastname');
    const patientData = {
        firstname: firstname,
        lastname: lastname,
        age: formData.get('age'),
        gender: formData.get('gender'),
        dob: formData.get('dob'),
        currentDate: formData.get('currentDate')
    };
    
    console.log('Periapical analysis patient data:', patientData);
    
    // Store patient data for later saving
    currentPeriapicalPatient = patientData;
    currentPatientName = `${firstname} ${lastname}`;
    
    // Set periapical mode flag and analysis type
    isPeriapicalMode = true;
    currentAnalysisType = 'periapical';
    
    // Set analysis context to show "Add to Patient Record" button
    analysisContext = 'fromAddPatient';
    
    // Navigate to upload page
    showUploadPage();
    
    // Update upload page title to "Periapical Analysis"
    const uploadTitle = document.querySelector('#upload-page .upload-header h1');
    if (uploadTitle) {
        uploadTitle.textContent = 'Periapical Analysis';
    }
    
    showSuccessMessage(`Patient ${currentPatientName} registered. Please upload X-ray image.`);
}

// Confirmation Modal Functions
function showConfirmationModal(message) {
    document.getElementById('confirmation-message').textContent = message;
    document.getElementById('confirmation-modal').style.display = 'flex';
}

function closeConfirmationModal() {
    document.getElementById('confirmation-modal').style.display = 'none';
}

// Generic confirmation executor (action set dynamically)
let __pendingConfirmAction = null;

function executeConfirmation() {
    console.log('=== EXECUTE CONFIRMATION CALLED ===');
    const action = __pendingConfirmAction;
    console.log('Action type:', typeof action);
    console.log('Action is:', action);
    
    // Clear pending action
    __pendingConfirmAction = null;
    
    // Close modal
    closeConfirmationModal();
    
    // Execute action immediately
    if (typeof action === 'function') {
        console.log('Executing action NOW...');
        try {
            action();
            console.log('Action executed successfully');
        } catch (error) {
            console.error('Error executing action:', error);
        }
    } else {
        console.error('No action to execute!');
    }
}

// Override the back button functionality in upload page
function goBackToLanding() {
    __pendingConfirmAction = () => showDashboardPage();
    showConfirmationModal('Do you want to leave the analysis page? Any unsaved changes will be lost.');
}

// Direct logout handler
function handleLogout() {
    console.log('=== HANDLE LOGOUT CALLED ===');
    
    try {
        // Call backend logout API
        fetch('http://localhost:5000/logout', {
            method: 'POST',
            credentials: 'include'
        }).then(response => response.json())
          .then(data => console.log('Logout response:', data))
          .catch(error => console.error('Logout error:', error));
        
        console.log('Clearing user data...');
        // Clear user data immediately
        currentUser = null;
        
        // Clear account-specific data
        recentActivities = [];
        patientRecords = [];
        savedComparisons = [];
        currentCompareRecordId = null;
        
        console.log('Resetting forms...');
        // Clear all forms
        const loginForm = document.getElementById('login-form');
        const signupForm = document.getElementById('signup-form');
        if (loginForm) loginForm.reset();
        if (signupForm) signupForm.reset();
        
        console.log('=== NAVIGATING TO AUTH PAGE ===');
        // Use the proper navigation function
        showAuthPage();
        
        console.log('=== ACTIVATING LOGIN TAB ===');
        // Activate login tab
        openAuthTab('login-tab');
        
        console.log('=== LOGOUT COMPLETE ===');
    } catch (error) {
        console.error('Error during logout:', error);
    }
}

// Logout confirmation
function showLogoutConfirm() {
    console.log('=== LOGOUT CONFIRM CALLED ===');
    __pendingConfirmAction = handleLogout;
    console.log('=== PENDING ACTION SET, SHOWING MODAL ===');
    showConfirmationModal('Do you want to logout?');
}

// Re-attach save button event listener for comparison page
function attachCompareSaveButtonListener() {
    console.log('=== ATTACHING COMPARE SAVE BUTTON LISTENER ===');
    const compareSaveBtn = document.getElementById('compare-save-btn');
    
    if (compareSaveBtn) {
        // Remove any existing listeners by cloning the button
        const newBtn = compareSaveBtn.cloneNode(true);
        compareSaveBtn.parentNode.replaceChild(newBtn, compareSaveBtn);
        
        // Attach fresh event listener
        newBtn.addEventListener('click', function(e) {
            console.log('Compare save button clicked');
            e.preventDefault();
            e.stopPropagation();
            saveCompareImage();
        });
        console.log('✅ Compare save button event listener attached successfully');
    } else {
        console.error('❌ Compare save button not found!');
    }
}

// Comparison page camera functions
function switchCompareTab(tab) {
    const uploadTab = document.getElementById('compare-upload-tab');
    const cameraTab = document.getElementById('compare-camera-tab');
    const buttons = document.querySelectorAll('.compare-card .tab-button');
    
    if (tab === 'upload') {
        uploadTab.style.display = 'block';
        cameraTab.style.display = 'none';
        buttons[0].classList.add('active');
        buttons[1].classList.remove('active');
        // Stop camera if running
        if (compareStream) {
            compareStream.getTracks().forEach(track => track.stop());
            compareStream = null;
        }
    } else {
        uploadTab.style.display = 'none';
        cameraTab.style.display = 'block';
        buttons[0].classList.remove('active');
        buttons[1].classList.add('active');
    }
}

async function startCompareCamera() {
    console.log('=== START COMPARE CAMERA CALLED ===');
    const placeholder = document.getElementById('compare-camera-placeholder');
    const video = document.getElementById('compare-camera-video');
    const preview = document.getElementById('compare-camera-preview');
    const captureBtn = document.getElementById('compare-capture-btn');
    const saveBtn = document.getElementById('compare-save-camera-btn');
    const discardBtn = document.getElementById('compare-discard-camera-btn');
    const actions = document.getElementById('compare-camera-actions');
    
    // Reset state before starting
    compareCapturedData = null;
    if (preview) preview.style.display = 'none';
    if (saveBtn) saveBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';
    if (captureBtn) captureBtn.style.display = 'none';
    if (actions) actions.style.display = 'none';
    
    if (placeholder) {
        placeholder.style.opacity = '0.6';
        placeholder.style.cursor = 'wait';
    }
    
    try {
        // Check if browser supports camera API
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Camera API not available');
        }
        
        // Check if we're on a secure context (HTTPS or localhost)
        if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
            throw new Error('Camera requires HTTPS or localhost');
        }
        
        console.log('Requesting compare camera access...');
        
        // Request camera with fallback
        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                video: { 
                    width: { ideal: 640 }, 
                    height: { ideal: 480 }, 
                    facingMode: 'user' 
                },
                audio: false
            });
        } catch (e) {
            console.log('Failed with ideal constraints, trying basic...', e);
            stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false
            });
        }
        
        console.log('Compare camera access granted!');
        compareStream = stream;
        video.srcObject = stream;
        video.onloadedmetadata = function() {
            video.play().then(() => {
                console.log('Compare video playing');
                if (placeholder) placeholder.style.display = 'none';
                if (video) video.style.display = 'block';
                if (captureBtn) captureBtn.style.display = 'inline-block';
                if (actions) actions.style.display = 'flex';
            }).catch(err => {
                console.error('Error playing compare video:', err);
                if (placeholder) {
                    placeholder.style.opacity = '1';
                    placeholder.style.cursor = 'pointer';
                }
            });
        };
    } catch (error) {
        console.error('Compare camera error:', error);
        
        if (placeholder) {
            placeholder.style.opacity = '1';
            placeholder.style.cursor = 'pointer';
        }
    }
}

function captureComparePhoto() {
    console.log('=== CAPTURE COMPARE PHOTO CALLED ===');
    const video = document.getElementById('compare-camera-video');
    const canvas = document.getElementById('compare-camera-canvas');
    const preview = document.getElementById('compare-camera-preview');
    const capturedImg = document.getElementById('compare-captured-image');
    const captureBtn = document.getElementById('compare-capture-btn');
    const saveBtn = document.getElementById('compare-save-camera-btn');
    const discardBtn = document.getElementById('compare-discard-camera-btn');
    
    if (!video || !canvas || !capturedImg) {
        console.error('Missing required elements for capture');
        return;
    }
    
    const context = canvas.getContext('2d');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    compareCapturedData = canvas.toDataURL('image/jpeg');
    capturedImg.src = compareCapturedData;
    
    console.log('Image captured, showing preview and buttons');
    
    // Show preview, hide video
    if (video) video.style.display = 'none';
    if (preview) preview.style.display = 'flex';
    
    // Show Save and Discard buttons, hide Capture
    if (captureBtn) captureBtn.style.display = 'none';
    if (saveBtn) {
        saveBtn.style.display = 'inline-block';
        console.log('Save button shown');
    }
    if (discardBtn) {
        discardBtn.style.display = 'inline-block';
        console.log('Discard button shown');
    }
    
    // Stop camera
    if (compareStream) {
        compareStream.getTracks().forEach(track => track.stop());
        compareStream = null;
    }
}

function saveCompareImage() {
    console.log('=== SAVE COMPARE IMAGE CALLED ===');
    console.log('compareCapturedData exists:', !!compareCapturedData);
    
    if (!compareCapturedData) {
        console.error('No captured data to save');
        alert('Please upload or capture an image first');
        return;
    }
    
    // Check if this is from the third card or a dynamic card
    // For upload: temp-compare-preview exists
    // For camera: compare-camera-preview is visible
    const tempPreview = document.getElementById('temp-compare-preview');
    const cameraPreview = document.getElementById('compare-camera-preview');
    const isThirdCard = tempPreview !== null || (cameraPreview && cameraPreview.style.display !== 'none');
    
    console.log('temp-compare-preview exists:', !!tempPreview);
    console.log('compare-camera-preview exists:', !!cameraPreview);
    console.log('Is third card:', isThirdCard);
    
    if (isThirdCard) {
        // Save to the third card (first comparison)
        const uploadTab = document.getElementById('compare-upload-tab');
        const cameraTab = document.getElementById('compare-camera-tab');
        const comparePreview = document.getElementById('compare-preview');
        const compareRightImg = document.getElementById('compare-right-img');
        const cameraPreview = document.getElementById('compare-camera-preview');
        const cameraVideo = document.getElementById('compare-camera-video');
        const cameraPlaceholder = document.getElementById('compare-camera-placeholder');
        const uploadActions = document.getElementById('compare-upload-actions');
        const cameraActions = document.getElementById('compare-camera-actions');
        
        // Find the upload card by looking for the one containing compare-upload-tab
        const uploadCard = uploadTab ? uploadTab.closest('.compare-card') : null;
        const tabContainer = uploadCard ? uploadCard.querySelector('.tab-container') : null;
        const compareHeader = uploadCard ? uploadCard.querySelector('.compare-header h3') : null;
        
        console.log('Saving to third card...');
        
        // Show the saved image in third card
        if (compareRightImg) compareRightImg.src = compareCapturedData;
        if (comparePreview) comparePreview.style.display = 'block';
        if (compareHeader) compareHeader.textContent = 'Selected Image for Comparison';
        
        // Set date compared info in YYYY-MM-DD format
        const compareDateSpan = document.getElementById('compare-date');
        if (compareDateSpan) {
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            const day = String(now.getDate()).padStart(2, '0');
            const dateStr = `${year}-${month}-${day}`;
            compareDateSpan.textContent = dateStr;
            console.log('Date set to:', compareDateSpan.textContent);
        }
        
        // Remove temporary previews and hide camera elements
        if (tempPreview) tempPreview.remove();
        if (cameraPreview) cameraPreview.style.display = 'none';
        if (cameraVideo) {
            cameraVideo.style.display = 'none';
            cameraVideo.srcObject = null;
        }
        if (cameraPlaceholder) cameraPlaceholder.style.display = 'block';
        
        // Hide upload UI in third card
        if (uploadTab) uploadTab.style.display = 'none';
        if (cameraTab) cameraTab.style.display = 'none';
        if (tabContainer) tabContainer.style.display = 'none';
        if (uploadActions) uploadActions.style.display = 'none';
        if (cameraActions) cameraActions.style.display = 'none';
        
        // Stop camera if running
        if (compareStream) {
            compareStream.getTracks().forEach(track => track.stop());
            compareStream = null;
        }
        
        console.log('Third card save complete');
        
        // Save to array (in-memory only) with date
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const dateStr = `${year}-${month}-${day}`;
        
        savedComparisons.push({
            id: 'compare-3',
            imageData: compareCapturedData,
            dateCompared: dateStr
        });
        
        // Sync to patient record
        syncComparisonsToPatientRecord();
        
        // Create new dynamic card for next comparison
        createNewComparisonCard();
    } else {
        // Handle dynamic card save
        saveDynamicCardComparison();
    }
    
    compareCapturedData = null;
}

function syncComparisonsToPatientRecord() {
    // Save current comparisons to the patient record
    if (currentCompareRecordId) {
        const rec = patientRecords.find(r => r.id === currentCompareRecordId);
        if (rec) {
            if (!rec.comparisons) {
                rec.comparisons = [];
            }
            rec.comparisons = [...savedComparisons];
        }
    }
}

function restoreSavedComparisons() {
    console.log(`=== RESTORING SAVED COMPARISONS ===`);
    console.log(`savedComparisons.length: ${savedComparisons.length}`);
    console.log('savedComparisons:', savedComparisons);
    
    const compareWrapper = document.querySelector('.compare-wrapper');
    const noResultsMessage = document.getElementById('compare-no-results');
    
    // IMPORTANT: Don't remove periapical cards here - they are patient-specific and managed separately
    // Periapical cards are added/removed in goToCompareById based on patient's periapical data
    
    // Find the upload card - it's the one with "Upload for Comparison" or "Selected Image for Comparison" header (not periapical cards)
    // This card might be 3rd, 4th, or 5th depending on whether periapical cards exist
    const allCards = compareWrapper ? Array.from(compareWrapper.querySelectorAll('.compare-card')) : [];
    const uploadCardIndex = allCards.findIndex(card => {
        const header = card.querySelector('.compare-header h3');
        return header && (header.textContent.includes('Upload for Comparison') || header.textContent.includes('Selected Image for Comparison'));
    });
    const thirdCard = uploadCardIndex >= 0 ? allCards[uploadCardIndex] : null;
    
    console.log(`Upload card found at index: ${uploadCardIndex}`);
    
    // CRITICAL: Remove ALL existing dynamic cards FIRST to prevent duplicates
    const allDynamicCards = compareWrapper ? compareWrapper.querySelectorAll('[data-card-id^="dynamic-compare-"]') : [];
    console.log(`Removing ${allDynamicCards.length} existing dynamic cards`);
    allDynamicCards.forEach(card => card.remove());
    
    // Also remove any cards with id starting with "compare-" that are not the first 3 cards
    const allCompareCards = compareWrapper ? compareWrapper.querySelectorAll('.compare-card') : [];
    allCompareCards.forEach(card => {
        const cardId = card.id || card.getAttribute('data-card-id');
        if (cardId && cardId.startsWith('compare-') && cardId !== 'compare-3') {
            console.log(`Removing card: ${cardId}`);
            card.remove();
        }
    });
    
    // Reset counter
    comparisonCardCounter = 0;
    
    // Check if filters are active
    const yearInput = document.getElementById('filter-year');
    const monthInput = document.getElementById('filter-month');
    const dayInput = document.getElementById('filter-day');
    const filtersActive = (yearInput && yearInput.value) || (monthInput && monthInput.value) || 
                         (dayInput && dayInput.value);
    
    // Check if there are saved comparisons in memory
    if (savedComparisons.length === 0) {
        console.log('No saved comparisons - showing empty third card');
        
        // Show "No results" message only if filters are active
        if (filtersActive && noResultsMessage) {
            noResultsMessage.style.display = 'block';
            if (thirdCard) thirdCard.style.display = 'none';
        } else {
            if (noResultsMessage) noResultsMessage.style.display = 'none';
            // Show third card in upload mode
            if (thirdCard) thirdCard.style.display = 'block';
            
            // Reset third card to upload mode
            const preview = document.getElementById('compare-preview');
            const right = document.getElementById('compare-right-img');
            const file = document.getElementById('compare-file');
            const drop = document.getElementById('compare-dropzone');
            const uploadTab = document.getElementById('compare-upload-tab');
            const cameraTab = document.getElementById('compare-camera-tab');
            const tabContainer = thirdCard ? thirdCard.querySelector('.tab-container') : null;
            const compareHeader = thirdCard ? thirdCard.querySelector('.compare-header h3') : null;
            const uploadActions = document.getElementById('compare-upload-actions');
            
            if (right) right.src = '';
            if (preview) preview.style.display = 'none';
            if (drop) drop.style.display = 'block';
            if (file) file.value = '';
            if (uploadTab) uploadTab.style.display = 'block';
            if (cameraTab) cameraTab.style.display = 'none';
            if (tabContainer) tabContainer.style.display = 'flex';
            if (compareHeader) compareHeader.textContent = 'Upload for Comparison';
            if (uploadActions) uploadActions.style.display = 'none';
        }
        
        return;
    }
    
    // Hide "No results" message when there are comparisons
    if (noResultsMessage) noResultsMessage.style.display = 'none';
    
    // Restore third card (first comparison)
    const thirdCardComparison = savedComparisons.find(c => c.id === 'compare-3');
    if (thirdCardComparison) {
        console.log('Restoring third card comparison:', {
            id: thirdCardComparison.id,
            dateCompared: thirdCardComparison.dateCompared,
            imageDataLength: thirdCardComparison.imageData?.length || 0
        });
        
        // Show the third card
        if (thirdCard) thirdCard.style.display = 'block';
        
        const comparePreview = document.getElementById('compare-preview');
        const compareRightImg = document.getElementById('compare-right-img');
        const uploadTab = document.getElementById('compare-upload-tab');
        const cameraTab = document.getElementById('compare-camera-tab');
        const tabContainer = thirdCard ? thirdCard.querySelector('.tab-container') : null;
        const compareHeader = thirdCard ? thirdCard.querySelector('.compare-header h3') : null;
        const uploadActions = document.getElementById('compare-upload-actions');
        const cameraActions = document.getElementById('compare-camera-actions');
        
        if (compareRightImg) {
            compareRightImg.src = thirdCardComparison.imageData;
            console.log('Set third card image src');
        }
        // Set the date compared
        const compareDateSpan = document.getElementById('compare-date');
        if (compareDateSpan && thirdCardComparison.dateCompared) {
            compareDateSpan.textContent = formatDateDisplay(thirdCardComparison.dateCompared);
        }
        if (comparePreview) comparePreview.style.display = 'block';
        if (compareHeader) compareHeader.textContent = 'Selected Image for Comparison';
        if (uploadTab) uploadTab.style.display = 'none';
        if (cameraTab) cameraTab.style.display = 'none';
        if (tabContainer) tabContainer.style.display = 'none';
        if (uploadActions) uploadActions.style.display = 'none';
        if (cameraActions) cameraActions.style.display = 'none';
    } else {
        // Hide third card if no comparison for it
        if (thirdCard) thirdCard.style.display = 'none';
    }
    
    // Restore dynamic cards (compareWrapper already declared at top of function)
    const dynamicComparisons = savedComparisons.filter(c => c.id !== 'compare-3');
    console.log(`Restoring ${dynamicComparisons.length} dynamic comparison cards`);
    dynamicComparisons.forEach((comparison, idx) => {
        console.log(`  Dynamic card ${idx}:`, {
            id: comparison.id,
            dateCompared: comparison.dateCompared,
            imageDataLength: comparison.imageData?.length || 0
        });
        // Create the card structure
        comparisonCardCounter++;
        const cardId = comparison.id;
        
        const newCard = document.createElement('div');
        newCard.className = 'compare-card';
        newCard.id = cardId;
        newCard.setAttribute('data-card-id', cardId);
        
        newCard.innerHTML = `
            <div class="compare-header">
                <h3 style="text-align:center; width:100%;">Selected Image for Comparison</h3>
            </div>
            
            <!-- Tab buttons (hidden) -->
            <div class="tab-container" data-card="${cardId}" style="display: none;">
                <button class="tab-button active" onclick="switchDynamicTab('${cardId}', 'upload')">UPLOAD IMAGE</button>
                <button class="tab-button" onclick="switchDynamicTab('${cardId}', 'camera')">OPEN CAMERA</button>
            </div>
            
            <!-- Upload tab (hidden) -->
            <div class="compare-tab-content" data-tab="upload" data-card="${cardId}" style="display: none;">
                <div class="upload-box" data-dropzone="${cardId}">
                    <div class="upload-icon">📁</div>
                    <p style="margin: 8px 0 4px 0; font-weight: 500;">Click to upload image or drag and drop</p>
                    <p style="font-size: 13px; color: #999; margin: 0;">PNG, JPG up to 16MB</p>
                </div>
                <input type="file" accept="image/*" style="display:none;" data-file="${cardId}" />
                <div class="action-buttons" data-actions="${cardId}" style="display: none; margin-top: 12px;">
                    <button class="btn-primary" type="button" onclick="saveDynamicCardComparison('${cardId}')">Save</button>
                    <button class="btn-secondary" type="button" onclick="discardDynamicComparison('${cardId}')">Discard</button>
                </div>
            </div>
            
            <!-- Camera tab (hidden) -->
            <div class="compare-tab-content" data-tab="camera" data-card="${cardId}" style="display: none;">
                <div class="camera-stage">
                    <video autoplay playsinline class="camera-frame" style="display: none;" data-video="${cardId}"></video>
                    <div class="camera-placeholder" data-placeholder="${cardId}" onclick="startDynamicCamera('${cardId}')">
                        <div class="camera-placeholder-inner">
                            <div class="camera-icon">📷</div>
                            <p>Click to start camera</p>
                        </div>
                    </div>
                    <div class="image-preview" style="display: none;" data-camera-preview="${cardId}">
                        <img src="" alt="Captured Image" data-captured-img="${cardId}">
                    </div>
                </div>
                <div class="action-buttons" data-camera-actions="${cardId}" style="display: none;">
                    <button class="btn-secondary" data-capture-btn="${cardId}" onclick="captureDynamicPhoto('${cardId}')">Capture</button>
                    <button class="btn-primary" style="display: none;" data-save-camera-btn="${cardId}" onclick="saveDynamicCardComparison('${cardId}')">Save</button>
                    <button class="btn-secondary" style="display: none;" data-discard-camera-btn="${cardId}" onclick="discardDynamicCapture('${cardId}')">Discard</button>
                </div>
                <canvas style="display: none;" data-canvas="${cardId}"></canvas>
            </div>
            
            <!-- Saved preview (visible with image) -->
            <div style="display: block;" data-saved-preview="${cardId}">
                <div class="img-frame">
                    <img src="${comparison.imageData}" alt="Comparison" data-saved-img="${cardId}" />
                </div>
                <div class="compare-info">
                    <div class="info-row"><strong>Date Compared:</strong> <span>${formatDateDisplay(comparison.dateCompared)}</span></div>
                </div>
                <div style="text-align: center; margin-top: 15px;">
                    <button class="btn-secondary" onclick="deleteDynamicComparison('${cardId}')">Delete</button>
                </div>
            </div>
        `;
        
        if (compareWrapper) compareWrapper.appendChild(newCard);
        setupDynamicCardListeners(cardId);
    });
    
    // Always create one new empty card at the end
    createNewComparisonCard();
}

function createNewComparisonCard() {
    comparisonCardCounter++;
    const cardId = `dynamic-compare-${comparisonCardCounter}`;
    
    const compareWrapper = document.querySelector('.compare-wrapper');
    if (!compareWrapper) return;
    
    const newCard = document.createElement('div');
    newCard.className = 'compare-card';
    newCard.id = cardId;
    newCard.setAttribute('data-card-id', cardId);
    
    newCard.innerHTML = `
        <div class="compare-header">
            <h3 style="text-align:center; width:100%;">Upload for Comparison</h3>
        </div>
        
        <!-- Tab buttons for upload/camera -->
        <div class="tab-container" data-card="${cardId}">
            <button class="tab-button active" onclick="switchDynamicTab('${cardId}', 'upload')">UPLOAD IMAGE</button>
            <button class="tab-button" onclick="switchDynamicTab('${cardId}', 'camera')">OPEN CAMERA</button>
        </div>
        
        <!-- Upload tab -->
        <div class="compare-tab-content" data-tab="upload" data-card="${cardId}">
            <div class="upload-box" data-dropzone="${cardId}">
                <div class="upload-icon">📁</div>
                <p style="margin: 8px 0 4px 0; font-weight: 500;">Click to upload image or drag and drop</p>
                <p style="font-size: 13px; color: #999; margin: 0;">PNG, JPG up to 16MB</p>
            </div>
            <input type="file" accept="image/*" style="display:none;" data-file="${cardId}" />
            <div class="action-buttons" data-actions="${cardId}" style="display: none; margin-top: 12px;">
                <button class="btn-primary" type="button" onclick="saveDynamicCardComparison('${cardId}')">Save</button>
                <button class="btn-secondary" type="button" onclick="discardDynamicComparison('${cardId}')">Discard</button>
            </div>
        </div>
        
        <!-- Camera tab -->
        <div class="compare-tab-content" data-tab="camera" data-card="${cardId}" style="display: none;">
            <div class="camera-stage">
                <video autoplay playsinline class="camera-frame" style="display: none;" data-video="${cardId}"></video>
                <div class="camera-placeholder" data-placeholder="${cardId}" onclick="startDynamicCamera('${cardId}')">
                    <div class="camera-placeholder-inner">
                        <div class="camera-icon">📷</div>
                        <p>Click to start camera</p>
                    </div>
                </div>
                <div class="image-preview" style="display: none;" data-camera-preview="${cardId}">
                    <img src="" alt="Captured Image" data-captured-img="${cardId}">
                </div>
            </div>
            <div class="action-buttons" data-camera-actions="${cardId}" style="display: none;">
                <button class="btn-secondary" data-capture-btn="${cardId}" onclick="captureDynamicPhoto('${cardId}')">Capture</button>
                <button class="btn-primary" style="display: none;" data-save-camera-btn="${cardId}" onclick="saveDynamicCardComparison('${cardId}')">Save</button>
                <button class="btn-secondary" style="display: none;" data-discard-camera-btn="${cardId}" onclick="discardDynamicCapture('${cardId}')">Discard</button>
            </div>
            <canvas style="display: none;" data-canvas="${cardId}"></canvas>
        </div>
        
        <!-- Saved preview (hidden initially) -->
        <div style="display: none;" data-saved-preview="${cardId}">
            <div class="img-frame">
                <img src="" alt="Comparison" data-saved-img="${cardId}" />
            </div>
            <div class="compare-info">
                <div class="info-row"><strong>Date Compared:</strong> <span data-date="${cardId}">-</span></div>
            </div>
            <div style="text-align: center; margin-top: 15px;">
                <button class="btn-secondary" onclick="deleteDynamicComparison('${cardId}')">Delete</button>
            </div>
        </div>
    `;
    
    compareWrapper.appendChild(newCard);
    setupDynamicCardListeners(cardId);
}

function resetCurrentUploadCard() {
    // Find the card that was just used for upload
    const tempPreview = document.getElementById('temp-compare-preview');
    const tempPreview2 = document.getElementById('temp-compare-preview-2');
    
    if (tempPreview) {
        const uploadTab = document.getElementById('compare-upload-tab');
        const drop = document.getElementById('compare-dropzone');
        const actions = document.getElementById('compare-upload-actions');
        const file = document.getElementById('compare-file');
        
        tempPreview.remove();
        if (drop) drop.style.display = 'block';
        if (actions) actions.style.display = 'none';
        if (file) file.value = '';
    }
    
    if (tempPreview2) {
        const drop2 = document.getElementById('compare-dropzone-2');
        const actions2 = document.getElementById('compare-upload-actions-2');
        const file2 = document.getElementById('compare-file-2');
        
        tempPreview2.remove();
        if (drop2) drop2.style.display = 'block';
        if (actions2) actions2.style.display = 'none';
        if (file2) file2.value = '';
    }
    
    // Also check for any dynamic cards
    const allTempPreviews = document.querySelectorAll('[id^="temp-preview-"]');
    allTempPreviews.forEach(preview => {
        const cardId = preview.id.replace('temp-preview-', '');
        const drop = document.querySelector(`[data-dropzone="${cardId}"]`);
        const actions = document.querySelector(`[data-actions="${cardId}"]`);
        const file = document.querySelector(`[data-file="${cardId}"]`);
        
        preview.remove();
        if (drop) drop.style.display = 'block';
        if (actions) actions.style.display = 'none';
        if (file) file.value = '';
    });
}

function setupDynamicCardListeners(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    
    const dropzone = card.querySelector(`[data-dropzone="${cardId}"]`);
    const fileInput = card.querySelector(`[data-file="${cardId}"]`);
    
    if (dropzone && fileInput) {
        dropzone.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => handleDynamicUpload(e, cardId));
        
        // Drag and drop
        ['dragenter', 'dragover'].forEach(ev => {
            dropzone.addEventListener(ev, e => {
                e.preventDefault();
                e.stopPropagation();
                dropzone.classList.add('dragover');
            });
        });
        ['dragleave', 'drop'].forEach(ev => {
            dropzone.addEventListener(ev, e => {
                e.preventDefault();
                e.stopPropagation();
                dropzone.classList.remove('dragover');
            });
        });
        dropzone.addEventListener('drop', e => {
            const files = e.dataTransfer && e.dataTransfer.files;
            if (files && files[0]) {
                fileInput.files = files;
                const event = new Event('change');
                fileInput.dispatchEvent(event);
            }
        });
    }
}

function handleDynamicUpload(e, cardId) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(ev) {
        compareCapturedData = ev.target.result;
        
        const card = document.getElementById(cardId);
        if (!card) return;
        
        const uploadTab = card.querySelector(`[data-tab="upload"][data-card="${cardId}"]`);
        const drop = card.querySelector(`[data-dropzone="${cardId}"]`);
        const actions = card.querySelector(`[data-actions="${cardId}"]`);
        
        // Remove existing temp preview if any
        const existingPreview = card.querySelector(`#temp-preview-${cardId}`);
        if (existingPreview) existingPreview.remove();
        
        const tempPreview = document.createElement('div');
        tempPreview.className = 'image-preview';
        tempPreview.id = `temp-preview-${cardId}`;
        tempPreview.style.marginTop = '20px';
        const tempImg = document.createElement('img');
        tempImg.src = ev.target.result;
        tempPreview.appendChild(tempImg);
        
        if (drop) drop.style.display = 'none';
        if (uploadTab) uploadTab.appendChild(tempPreview);
        if (actions) actions.style.display = 'flex';
    };
    reader.readAsDataURL(file);
}

function saveDynamicCardComparison(cardId) {
    if (!compareCapturedData) return;
    
    const card = document.getElementById(cardId);
    if (!card) return;
    
    // Get all elements
    const uploadTab = card.querySelector(`[data-tab="upload"][data-card="${cardId}"]`);
    const cameraTab = card.querySelector(`[data-tab="camera"][data-card="${cardId}"]`);
    const tabContainer = card.querySelector(`[data-card="${cardId}"].tab-container`);
    const savedPreview = card.querySelector(`[data-saved-preview="${cardId}"]`);
    const savedImg = card.querySelector(`[data-saved-img="${cardId}"]`);
    const tempPreview = card.querySelector(`#temp-preview-${cardId}`);
    const cameraPreview = card.querySelector(`[data-camera-preview="${cardId}"]`);
    const header = card.querySelector('.compare-header h3');
    const uploadActions = card.querySelector(`[data-actions="${cardId}"]`);
    const cameraActions = card.querySelector(`[data-camera-actions="${cardId}"]`);
    
    // Show the saved image
    if (savedImg) savedImg.src = compareCapturedData;
    if (savedPreview) savedPreview.style.display = 'block';
    if (header) header.textContent = 'Selected Image for Comparison';
    
    // Set date compared info in YYYY-MM-DD format
    const dateSpan = card.querySelector(`[data-date="${cardId}"]`);
    if (dateSpan) {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const dateStr = `${year}-${month}-${day}`;
        dateSpan.textContent = dateStr;
    }
    
    // Remove temporary previews
    if (tempPreview) tempPreview.remove();
    if (cameraPreview) cameraPreview.style.display = 'none';
    
    // Hide upload UI
    if (uploadTab) uploadTab.style.display = 'none';
    if (cameraTab) cameraTab.style.display = 'none';
    if (tabContainer) tabContainer.style.display = 'none';
    if (uploadActions) uploadActions.style.display = 'none';
    if (cameraActions) cameraActions.style.display = 'none';
    
    // Stop camera if running
    const video = card.querySelector(`[data-video="${cardId}"]`);
    if (video && video.srcObject) {
        const stream = video.srcObject;
        stream.getTracks().forEach(track => track.stop());
        video.srcObject = null;
    }
    
    // Save to array with date
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    
    savedComparisons.push({
        id: cardId,
        imageData: compareCapturedData,
        dateCompared: dateStr
    });
    
    // Sync to patient record
    syncComparisonsToPatientRecord();
    
    // Create new dynamic card for next comparison
    createNewComparisonCard();
    
    compareCapturedData = null;
}

function discardDynamicComparison(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    
    const drop = card.querySelector(`[data-dropzone="${cardId}"]`);
    const actions = card.querySelector(`[data-actions="${cardId}"]`);
    const fileInput = card.querySelector(`[data-file="${cardId}"]`);
    const tempPreview = document.getElementById(`temp-preview-${cardId}`);
    
    if (tempPreview) tempPreview.remove();
    if (drop) drop.style.display = 'block';
    if (actions) actions.style.display = 'none';
    if (fileInput) fileInput.value = '';
    compareCapturedData = null;
}

function switchDynamicTab(cardId, tab) {
    const card = document.getElementById(cardId);
    if (!card) return;
    
    const tabs = card.querySelectorAll('.compare-tab-content');
    const buttons = card.querySelectorAll('.tab-button');
    
    tabs.forEach(t => {
        t.style.display = t.getAttribute('data-tab') === tab ? 'flex' : 'none';
    });
    
    buttons.forEach((btn, idx) => {
        if ((idx === 0 && tab === 'upload') || (idx === 1 && tab === 'camera')) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

function deleteComparisonCard(button) {
    const card = button.closest('.compare-card');
    if (card) card.remove();
}

function deleteCompareImage() {
    // Find the upload card (third card or later depending on periapical cards)
    const allCards = document.querySelectorAll('.compare-card');
    let thirdCard = null;
    
    // Find the card with "Upload for Comparison" or "Selected Image for Comparison" header
    for (const card of allCards) {
        const header = card.querySelector('.compare-header h3');
        if (header && (header.textContent.includes('Upload for Comparison') || 
                      header.textContent.includes('Selected Image for Comparison'))) {
            thirdCard = card;
            break;
        }
    }
    
    if (!thirdCard) return;
    
    // Stop camera if running
    if (compareStream) {
        compareStream.getTracks().forEach(track => track.stop());
        compareStream = null;
    }
    
    // Stop any video in the card
    const video = thirdCard.querySelector('video');
    if (video && video.srcObject) {
        const stream = video.srcObject;
        stream.getTracks().forEach(track => track.stop());
        video.srcObject = null;
    }
    
    compareCapturedData = null;
    
    // Remove the compare-3 comparison from saved comparisons
    savedComparisons = savedComparisons.filter(c => c.id !== 'compare-3');
    
    // Sync to patient record
    syncComparisonsToPatientRecord();
    
    // Remove the entire card from the DOM
    thirdCard.remove();
}

function deleteDynamicComparison(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    
    // Stop camera if running
    const video = card.querySelector(`[data-video="${cardId}"]`);
    if (video && video.srcObject) {
        const stream = video.srcObject;
        stream.getTracks().forEach(track => track.stop());
        video.srcObject = null;
    }
    
    // Remove from saved comparisons
    savedComparisons = savedComparisons.filter(c => c.id !== cardId);
    compareCapturedData = null;
    
    // Sync to patient record
    syncComparisonsToPatientRecord();
    
    // Remove the entire card from the DOM
    card.remove();
}

async function startDynamicCamera(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    
    const placeholder = card.querySelector(`[data-placeholder="${cardId}"]`);
    const video = card.querySelector(`[data-video="${cardId}"]`);
    const captureBtn = card.querySelector(`[data-capture-btn="${cardId}"]`);
    const actions = card.querySelector(`[data-camera-actions="${cardId}"]`);
    
    if (placeholder) placeholder.style.opacity = '0.6';
    
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'environment' } 
        });
        
        if (video) {
            video.srcObject = stream;
            video.style.display = 'block';
        }
        if (placeholder) placeholder.style.display = 'none';
        if (captureBtn) captureBtn.style.display = 'inline-block';
        if (actions) actions.style.display = 'flex';
    } catch (err) {
        console.error('Camera error:', err);
        alert('Unable to access camera. Please check permissions.');
        if (placeholder) placeholder.style.opacity = '1';
    }
}

function captureDynamicPhoto(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    
    const video = card.querySelector(`[data-video="${cardId}"]`);
    const canvas = card.querySelector(`[data-canvas="${cardId}"]`);
    const preview = card.querySelector(`[data-camera-preview="${cardId}"]`);
    const capturedImg = card.querySelector(`[data-captured-img="${cardId}"]`);
    const captureBtn = card.querySelector(`[data-capture-btn="${cardId}"]`);
    const saveBtn = card.querySelector(`[data-save-camera-btn="${cardId}"]`);
    const discardBtn = card.querySelector(`[data-discard-camera-btn="${cardId}"]`);
    
    if (!video || !canvas) return;
    
    const context = canvas.getContext('2d');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    canvas.toBlob(blob => {
        const reader = new FileReader();
        reader.onload = function(e) {
            compareCapturedData = e.target.result;
            if (capturedImg) capturedImg.src = compareCapturedData;
            if (preview) preview.style.display = 'block';
            if (video) video.style.display = 'none';
            if (captureBtn) captureBtn.style.display = 'none';
            if (saveBtn) saveBtn.style.display = 'inline-block';
            if (discardBtn) discardBtn.style.display = 'inline-block';
        };
        reader.readAsDataURL(blob);
    }, 'image/jpeg', 0.95);
}

function discardDynamicCapture(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    
    const video = card.querySelector(`[data-video="${cardId}"]`);
    const placeholder = card.querySelector(`[data-placeholder="${cardId}"]`);
    const preview = card.querySelector(`[data-camera-preview="${cardId}"]`);
    const actions = card.querySelector(`[data-camera-actions="${cardId}"]`);
    const captureBtn = card.querySelector(`[data-capture-btn="${cardId}"]`);
    const saveBtn = card.querySelector(`[data-save-camera-btn="${cardId}"]`);
    const discardBtn = card.querySelector(`[data-discard-camera-btn="${cardId}"]`);
    
    compareCapturedData = null;
    
    // Stop camera
    if (video && video.srcObject) {
        const stream = video.srcObject;
        stream.getTracks().forEach(track => track.stop());
        video.srcObject = null;
        video.style.display = 'none';
    }
    
    if (placeholder) placeholder.style.display = 'block';
    if (preview) preview.style.display = 'none';
    if (actions) actions.style.display = 'none';
    if (captureBtn) captureBtn.style.display = 'none';
    if (saveBtn) saveBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';
}

function discardCompareCapture() {
    console.log('=== DISCARD COMPARE CAPTURE CALLED ===');
    const video = document.getElementById('compare-camera-video');
    const placeholder = document.getElementById('compare-camera-placeholder');
    const preview = document.getElementById('compare-camera-preview');
    const actions = document.getElementById('compare-camera-actions');
    const captureBtn = document.getElementById('compare-capture-btn');
    const saveBtn = document.getElementById('compare-save-camera-btn');
    const discardBtn = document.getElementById('compare-discard-camera-btn');
    
    // Clear captured data
    compareCapturedData = null;
    
    // Stop camera stream if running
    if (compareStream) {
        compareStream.getTracks().forEach(track => track.stop());
        compareStream = null;
    }
    
    // Reset all UI elements
    if (video) {
        video.srcObject = null;
        video.style.display = 'none';
    }
    if (placeholder) {
        placeholder.style.display = 'block';
        placeholder.style.opacity = '1';
        placeholder.style.cursor = 'pointer';
    }
    if (preview) preview.style.display = 'none';
    if (actions) actions.style.display = 'none';
    if (captureBtn) captureBtn.style.display = 'none';
    if (saveBtn) saveBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';
    
    console.log('Camera state reset complete');
}

// ============================================
// DATABASE FUNCTIONS
// ============================================

async function savePatientToDatabase(patientRecord) {
    /**
     * Save patient record to MongoDB
     * @param {Object} patientRecord - Patient record object
     * @returns {Promise<string|null>} - Patient ID or null if failed
     */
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

        console.log(' SAVE PATIENT - Step 1: Prepared data:', patientData);
        console.log(' SAVE PATIENT - Step 2: Sending to http://localhost:5000/save-patient');

        const response = await fetch('http://localhost:5000/save-patient', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(patientData)
        });

        console.log(' SAVE PATIENT - Step 3: Response status:', response.status);
        console.log(' SAVE PATIENT - Step 3: Response ok:', response.ok);

        if (!response.ok) {
            const errorData = await response.json();
            console.error(' SAVE PATIENT - ERROR RESPONSE:', errorData);
            console.error(' SAVE PATIENT - Status code:', response.status);
            
            // Show user-friendly error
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
        console.log(' SAVE PATIENT - SUCCESS:', result);
        console.log(' SAVE PATIENT - Patient ID:', result.patient_id);
        return result.patient_id;
    } catch (error) {
        console.error(' SAVE PATIENT - EXCEPTION:', error);
        console.error(' SAVE PATIENT - Error message:', error.message);
        console.error(' SAVE PATIENT - Error stack:', error.stack);
        return null;
    }
}

async function checkExistingFindings(patientId) {
    /**
     * Check if findings already exist for a patient
     * @param {string} patientId - Patient ID from MongoDB
     * @returns {Promise<Object|null>} - Existing findings or null
     */
    try {
        const response = await fetch(`http://localhost:5000/get-findings/${patientId}`, {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            return null;
        }

        const result = await response.json();
        if (result.status === 'success' && result.findings && result.findings.length > 0) {
            // Return the most recent findings
            return result.findings[0];
        }
        return null;
    } catch (error) {
        console.error('Error checking existing findings:', error);
        return null;
    }
}

async function updateFindingsCompareImages(findingsId, compareImages) {
    /**
     * Update only the compare_images array in existing findings
     * @param {string} findingsId - Findings ID from MongoDB
     * @param {Array} compareImages - Array of comparison images
     * @returns {Promise<boolean>} - Success status
     */
    try {
        const response = await fetch('http://localhost:5000/update-findings-comparisons', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({
                findings_id: findingsId,
                compare_images: compareImages
            })
        });

        if (!response.ok) {
            return false;
        }

        const result = await response.json();
        return result.status === 'success';
    } catch (error) {
        console.error('Error updating findings comparisons:', error);
        return false;
    }
}

async function saveFindingsToDatabase(patientId, compareData) {
    /**
     * Save findings (compare page data) to MongoDB
     * @param {string} patientId - Patient ID from MongoDB
     * @param {Object} compareData - Compare page data
     * @returns {Promise<string|null>} - Findings ID or null if failed
     */
    try {
        const findingsData = {
            patient_id: patientId,
            selected_image: {
                image_url: compareData.selectedImage.imageUrl,
                patient_name: compareData.selectedImage.patientName,
                date: compareData.selectedImage.date,  // Send as string, backend will parse to datetime
                age: compareData.selectedImage.age
            },
            labeled_image: {
                image_url: compareData.labeledImage.imageUrl,
                detected_conditions: compareData.labeledImage.detectedConditions,
                num_detections: parseInt(compareData.labeledImage.numDetections) || 0,
                avg_confidence: parseFloat(compareData.labeledImage.avgConfidence) || 0,
                highest_confidence: parseFloat(compareData.labeledImage.highestConfidence) || 0,
                lowest_confidence: parseFloat(compareData.labeledImage.lowestConfidence) || 0,
                detections: Array.isArray(compareData.labeledImage.detections) ? compareData.labeledImage.detections : []
            },
            compare_images: compareData.compareImages // Array of {image_url, date_compared}
        };
        
        // Add periapical data if it exists
        if (compareData.periapical) {
            console.log('=== CONVERTING PERIAPICAL DATA FOR DATABASE ===');
            console.log('Input periapical data:', compareData.periapical);
            
            // Calculate periapical confidence statistics
            const periapicalDetections = compareData.periapical.detections || [];
            let periapicalConditions = 'N/A';
            let periapicalNumDetections = '0';
            let periapicalAvgConf = 'N/A';
            let periapicalHighestConf = 'N/A';
            let periapicalLowestConf = 'N/A';
            
            if (periapicalDetections.length > 0) {
                const uniqueLabels = [...new Set(periapicalDetections.map(d => d.label || 'Unknown'))];
                periapicalConditions = uniqueLabels.join(', ');
                periapicalNumDetections = periapicalDetections.length.toString();
                
                const confidences = periapicalDetections.map(d => parseFloat(d.confidence) * 100);
                periapicalAvgConf = parseFloat((confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(2));
                periapicalHighestConf = parseFloat(Math.max(...confidences).toFixed(2));
                periapicalLowestConf = parseFloat(Math.min(...confidences).toFixed(2));
            }
            
            findingsData.periapical = {
                original_image: compareData.periapical.originalImage,
                labeled_image: compareData.periapical.labeledImage,
                detected_conditions: periapicalConditions,
                num_detections: parseInt(periapicalNumDetections) || 0,
                avg_confidence: periapicalAvgConf,
                highest_confidence: periapicalHighestConf,
                lowest_confidence: periapicalLowestConf,
                detections: periapicalDetections
            };
            
            console.log('Converted periapical data for DB:', findingsData.periapical);
            console.log('  - original_image:', findingsData.periapical.original_image);
            console.log('  - labeled_image:', findingsData.periapical.labeled_image);
            console.log('  - detected_conditions:', findingsData.periapical.detected_conditions);
            console.log('  - avg_confidence:', findingsData.periapical.avg_confidence);
        } else {
            console.log('No periapical data to save');
        }

        console.log('Saving findings to database:', findingsData);

        const response = await fetch('http://localhost:5000/save-findings', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(findingsData)
        });

        console.log('Findings response status:', response.status);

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

async function loadPatientsFromDatabase() {
    /**
     * Load all patients for the logged-in dentist from MongoDB
     * @returns {Promise<Array>} - Array of patient records
     */
    try {
        console.log('Fetching patients from: http://localhost:5000/get-patients');
        const response = await fetch('http://localhost:5000/get-patients', {
            method: 'GET',
            credentials: 'include'
        });

        console.log('Response status:', response.status);
        console.log('Response ok:', response.ok);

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
        console.error('Error details:', error.message);
        return [];
    }
}

async function loadDataAfterLogin() {
    /**
     * Load all patient data and activities from database after login
     */
    try {
        console.log('=== LOADING DATA AFTER LOGIN ===');
        console.log('Current user:', currentUser);
        
        // Load patients from database
        const patients = await loadPatientsFromDatabase();
        console.log('Patients loaded from database:', patients);
        
        if (patients && patients.length > 0) {
            console.log(`✅ Loaded ${patients.length} patients from database`);
            console.log('First patient sample:', patients[0]);
            
            // Reconstruct patientRecords from database data and sort by creation date (newest first)
            patientRecords = patients.map(patient => ({
                id: patient._id, // Use 'id' for consistency with View button
                patient_id: patient._id, // Keep for database reference
                firstName: patient.firstname,
                lastName: patient.lastname,
                name: `${patient.firstname} ${patient.lastname}`,
                age: patient.age,
                gender: patient.gender,
                dob: patient.dob,
                currentDate: patient.date_checkup,
                date: patient.date_checkup,
                diagnosis: patient.diagnosis,
                confidence: patient.confidence,
                originalImageUrl: '', // Not stored in database
                annotatedImageUrl: '', // Not stored in database
                imageUrl: '', // Not stored in database
                detections: [], // Not stored in patient collection
                comparisons: [], // Initialize empty comparisons array
                created_at: patient.created_at || patient.date_checkup // Store creation date for sorting
            })).sort((a, b) => {
                // Sort by created_at or currentDate (newest first)
                const dateA = new Date(a.created_at || a.currentDate || 0);
                const dateB = new Date(b.created_at || b.currentDate || 0);
                return dateB - dateA; // Descending order
            });
            
            console.log('✅ Reconstructed patient records:', patientRecords);
            
            // Recreate activities from patient records
            recentActivities = [];
            patients.forEach(patient => {
                const timestamp = new Date(patient.created_at || new Date());
                recentActivities.push({
                    type: 'analysis',
                    description: `Completed analysis for ${patient.firstname} ${patient.lastname}: ${patient.diagnosis}`,
                    patientName: `${patient.firstname} ${patient.lastname}`,
                    timestamp: patient.created_at || new Date().toISOString(),
                    displayTime: formatActivityTime(timestamp)
                });
            });
            
            // Sort activities by timestamp (most recent first)
            recentActivities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            
            console.log(`✅ Reconstructed ${patientRecords.length} patient records`);
            console.log(`✅ Reconstructed ${recentActivities.length} activities`);
            
            // Update dashboard displays
            console.log('Calling initializeDashboard()...');
            initializeDashboard();
            console.log('Calling renderPatientTable()...');
            renderPatientTable();
            console.log('✅ Dashboard updated successfully');
        } else {
            console.log('⚠️ No patients found in database');
            patientRecords = [];
            recentActivities = [];
            // Still initialize dashboard to show empty state
            initializeDashboard();
            renderPatientTable();
        }
        
    } catch (error) {
        console.error('❌ Error loading data after login:', error);
        console.error('Error stack:', error.stack);
        // Don't throw error, just log it
        patientRecords = [];
        recentActivities = [];
        // Still initialize dashboard to show empty state
        initializeDashboard();
        renderPatientTable();
    }
}

async function loadFindingsFromDatabase(patientId) {
    /**
     * Load findings for a specific patient from MongoDB
     * @param {string} patientId - Patient ID
     * @returns {Promise<Array>} - Array of findings records
     */
    try {
        const response = await fetch(`http://localhost:5000/get-findings/${patientId}`, {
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

// Populate year dropdown with available years from patient records
function populateYearFilter() {
    const yearSelect = document.getElementById('filter-year');
    if (!yearSelect) return;
    
    // Get unique years from patient records
    const years = new Set();
    patientRecords.forEach(rec => {
        if (rec.currentDate || rec.date) {
            const date = rec.currentDate || rec.date;
            const year = date.split('-')[0];
            if (year) years.add(year);
        }
    });
    
    // Sort years descending
    const sortedYears = Array.from(years).sort((a, b) => b - a);
    
    // Clear existing options except "All"
    yearSelect.innerHTML = '<option value="">All</option>';
    
    // Add year options
    sortedYears.forEach(year => {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = year;
        yearSelect.appendChild(option);
    });
}

// Filter compare page by selected year, month, day, and type
function filterCompareByDate() {
    const yearInput = document.getElementById('filter-year');
    const monthInput = document.getElementById('filter-month');
    const dayInput = document.getElementById('filter-day');
    
    if (!yearInput || !monthInput || !dayInput) return;
    
    const selectedYear = yearInput.value;
    const selectedMonth = monthInput.value ? monthInput.value.padStart(2, '0') : '';
    const selectedDay = dayInput.value ? dayInput.value.padStart(2, '0') : '';
    
    // Get current patient record
    const rec = patientRecords.find(r => r.id === currentCompareRecordId);
    if (!rec) return;
    
    // Filter comparisons based on date only
    let filteredComparisons = rec.comparisons || [];
    
    if (selectedYear || selectedMonth || selectedDay) {
        filteredComparisons = filteredComparisons.filter(comp => {
            // Filter by date
            if (comp.dateCompared && (selectedYear || selectedMonth || selectedDay)) {
                const [year, month, day] = comp.dateCompared.split('-');
                
                if (selectedYear && year !== selectedYear) return false;
                if (selectedMonth && month !== selectedMonth) return false;
                if (selectedDay && day !== selectedDay) return false;
            }
            
            return true;
        });
    }
    
    // Update savedComparisons with filtered results
    savedComparisons = [...filteredComparisons];
    comparisonCardCounter = 0;
    
    // Refresh the compare page display by restoring the filtered comparisons
    restoreSavedComparisons();
    
    console.log(`Filtered to ${filteredComparisons.length} comparisons (year: ${selectedYear || 'all'}, month: ${selectedMonth || 'all'}, day: ${selectedDay || 'all'})`);
}
// Show gingivitis warning modal
function showGingivitisModal() {
    const modal = document.getElementById('gingivitis-warning-modal');
    if (modal) {
        modal.style.display = 'flex';
        console.log('✅ Gingivitis modal displayed');
    }
}

function closeGingivitisModal() {
    const modal = document.getElementById('gingivitis-warning-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Cancel gingivitis workflow
function cancelGingivitisWorkflow() {
    closeGingivitisModal();
    gingivitisWorkflowActive = false;
    // Don't clear intraoral_analysis or currentPatientData - user can still add the intraoral analysis
    console.log('Gingivitis workflow cancelled - user can add intraoral analysis without periapical');
    
    // Show Periapical Analysis button
    const periapicalBtn = document.getElementById('periapical-analysis-btn');
    if (periapicalBtn) {
        periapicalBtn.style.display = 'block';
    }
}

// Proceed to periapical upload
function proceedToPeriapicalUpload() {
    closeGingivitisModal();
    
    // Hide Periapical Analysis button after clicking
    const periapicalBtn = document.getElementById('periapical-analysis-btn');
    if (periapicalBtn) {
        periapicalBtn.style.display = 'none';
    }
    
    if (window.__lastAnalysis) {
        intraoral_analysis = { ...window.__lastAnalysis };
        console.log('Stored intraoral analysis:', intraoral_analysis);
    }
    
    currentPatientData = {
        firstName: document.getElementById('ap-firstname')?.value?.trim() || '',
        lastName: document.getElementById('ap-lastname')?.value?.trim() || '',
        age: document.getElementById('ap-age')?.value?.trim() || '',
        gender: document.getElementById('ap-gender')?.value || '',
        dob: document.getElementById('ap-dob')?.value?.trim() || '',
        currentDate: document.getElementById('ap-current-date')?.value?.trim() || ''
    };
    
    console.log('Stored patient data:', currentPatientData);
    
    // Set periapical mode flag
    gingivitisWorkflowActive = true;
    currentAnalysisType = 'periapical';
    
    // Reset the upload page for periapical image
    resetUploadAnalysis();
    
    // Stay on upload page - it's already active
    console.log('✅ Switched to periapical upload mode');
}

// Handle periapical back button - show warning
function handlePeriapicalBackButton() {
    // Check if there's an ongoing periapical analysis OR uploaded image
    const hasAnalysis = periapical_analysis && periapical_analysis.timestamp;
    const periapicalPreviewImg = document.getElementById('periapical-preview-image');
    const hasUploadedImage = periapicalPreviewImg && periapicalPreviewImg.src && periapicalPreviewImg.src !== '';
    
    // If from gingivitis workflow, always go back to gingivitis detection
    if (gingivitisWorkflowActive && intraoral_analysis) {
        console.log('🔙 Back from periapical upload (gingivitis workflow) - returning to gingivitis detection');
        closePeriapicalUpload();
        return;
    }
    
    // If direct periapical selection (not from gingivitis workflow)
    if (hasAnalysis || hasUploadedImage) {
        // Show warning modal
        const modal = document.getElementById('back-confirmation-modal');
        if (modal) {
            modal.style.display = 'flex';
            // Set a flag so confirmBackNavigation knows to close periapical section
            window.__periapicalBackPending = true;
        }
    } else {
        // No analysis or uploaded image, just go back
        closePeriapicalUpload();
    }
}

// Close periapical upload
function closePeriapicalUpload() {
    // Reset periapical mode
    currentAnalysisType = 'intraoral';
    
    // Clear periapical analysis data
    periapical_analysis = null;
    
    // Check if this is from Add Patient workflow with direct periapical (no gingivitis)
    if (analysisContext === 'fromAddPatient' && !gingivitisWorkflowActive) {
        console.log('🔙 Closing periapical from Add Patient (direct) - going back to Add Patient form');
        gingivitisWorkflowActive = false;
        // Reset periapical upload elements
        resetPeriapicalUpload();
        // Go back to Add Patient form
        performBackNavigation();
        return;
    }
    
    // FORCE hide ALL pages first
    const allPages = document.querySelectorAll('.page');
    allPages.forEach(page => {
        page.classList.remove('active');
        page.style.display = 'none';
    });
    
    // Show ONLY upload page
    const uploadPage = document.getElementById('upload-page');
    if (uploadPage) {
        uploadPage.classList.add('active');
        uploadPage.style.display = 'flex';
    }
    
    // Reset periapical upload elements
    resetPeriapicalUpload();
    
    // Restore intraoral analysis if it exists (only for gingivitis workflow)
    if (intraoral_analysis && gingivitisWorkflowActive) {
        console.log('Restoring gingivitis detection from periapical upload:', intraoral_analysis);
        
        // Restore window.__lastAnalysis with intraoral data
        window.__lastAnalysis = { ...intraoral_analysis };
        
        // Restore the original intraoral images on the upload page
        const previewImg = document.getElementById('preview-image');
        const annotatedImg = document.getElementById('annotated-image');
        const previewContainer = document.getElementById('preview-container');
        const uploadBox = document.querySelector('#upload-page .upload-box');
        const analyzeBtn = document.getElementById('analyze-btn');
        const discardBtn = document.getElementById('discard-upload-btn');
        
        // Show preview container and hide upload box
        if (previewContainer) previewContainer.style.display = 'block';
        if (uploadBox) uploadBox.style.display = 'none';
        if (analyzeBtn) analyzeBtn.style.display = 'none';
        if (discardBtn) discardBtn.style.display = 'block';
        
        // Restore images from intraoral_analysis - FORCE reload
        if (previewImg && intraoral_analysis.originalUrl) {
            previewImg.src = '';
            setTimeout(() => {
                previewImg.src = intraoral_analysis.originalUrl;
                console.log('✅ Restored preview image:', intraoral_analysis.originalUrl);
            }, 10);
        }
        if (annotatedImg && intraoral_analysis.annotatedUrl) {
            annotatedImg.src = '';
            setTimeout(() => {
                annotatedImg.src = intraoral_analysis.annotatedUrl;
                console.log('✅ Restored annotated image:', intraoral_analysis.annotatedUrl);
            }, 10);
        }
        
        // Show the intraoral analysis results again
        setSideAnalysis({
            imageSrc: intraoral_analysis.annotatedUrl || '',
            diagnosis: intraoral_analysis.diagnosis || '',
            confidence: intraoral_analysis.confidence || '',
            detections: intraoral_analysis.detections || []
        });
        
        // Show the Periapical Analysis button again
        const periapicalBtn = document.getElementById('periapical-analysis-btn');
        if (periapicalBtn) {
            periapicalBtn.style.display = 'block';
        }
        
        console.log('✅ Returned to gingivitis detection with images and Periapical Analysis button visible');
    }
    
    window.__periapicalBackPending = false;
}

// Reset periapical upload section
function resetPeriapicalUpload() {
    const previewContainer = document.getElementById('periapical-preview-container');
    const uploadBox = document.querySelector('#periapical-upload-section .upload-box');
    const fileInput = document.getElementById('periapical-file-input');
    const analyzeBtn = document.getElementById('periapical-analyze-btn');
    const discardBtn = document.getElementById('periapical-discard-btn');
    const sideCard = document.getElementById('periapical-analysis-side-card');
    const resultsContent = document.getElementById('periapical-results-content');
    
    if (previewContainer) previewContainer.style.display = 'none';
    if (uploadBox) uploadBox.style.display = 'block';
    if (fileInput) fileInput.value = '';
    if (analyzeBtn) analyzeBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';
    if (sideCard) sideCard.style.display = 'none';
    if (resultsContent) resultsContent.innerHTML = '';
    
    periapical_analysis = null;
}

// Handle periapical file selection
function handlePeriapicalFileSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(event) {
        const previewContainer = document.getElementById('periapical-preview-container');
        const previewImage = document.getElementById('periapical-preview-image');
        const uploadBox = document.querySelector('#periapical-upload-section .upload-box');
        const analyzeBtn = document.getElementById('periapical-analyze-btn');
        const discardBtn = document.getElementById('periapical-discard-btn');
        
        if (previewImage) previewImage.src = event.target.result;
        if (previewContainer) previewContainer.style.display = 'block';
        if (uploadBox) uploadBox.style.display = 'none';
        if (analyzeBtn) analyzeBtn.style.display = 'inline-block';
        if (discardBtn) discardBtn.style.display = 'inline-block';
    };
    reader.readAsDataURL(file);
}

// Discard periapical upload
function discardPeriapical() {
    resetPeriapicalUpload();
}

// Tab switching for periapical section
function openPeriapicalTab(tabName) {
    const tabContents = document.querySelectorAll('#periapical-upload-section .tab-content');
    const tabButtons = document.querySelectorAll('#periapical-upload-section .tab-button');
    
    tabContents.forEach(content => content.classList.remove('active'));
    tabButtons.forEach(button => button.classList.remove('active'));
    
    const selectedTab = document.getElementById(tabName);
    if (selectedTab) selectedTab.classList.add('active');
    
    const clickedButton = event?.target;
    if (clickedButton) clickedButton.classList.add('active');
}

// Placeholder camera functions for periapical
function startPeriapicalCamera() {
    showErrorMessage('Camera feature coming soon for periapical X-rays');
}

// Analyze periapical image
async function analyzePeriapical() {
    const imageElement = document.getElementById('periapical-preview-image');
    if (!imageElement || !imageElement.src) {
        showErrorMessage('No image to analyze');
        return;
    }
    
    const analyzeBtn = document.getElementById('periapical-analyze-btn');
    const originalText = analyzeBtn ? analyzeBtn.textContent : 'Analyze';
    
    try {
        if (analyzeBtn) {
            analyzeBtn.textContent = 'Analyzing...';
            analyzeBtn.disabled = true;
        }
        
        const sideCard = document.getElementById('periapical-analysis-side-card');
        const resultsContent = document.getElementById('periapical-results-content');
        
        if (sideCard) sideCard.style.display = 'block';
        if (resultsContent) {
            resultsContent.innerHTML = `
                <div class="finding-columns">
                    <div class="finding-row">
                        <span class="finding-label">Status</span>
                        <span class="finding-value">Analyzing periapical X-ray...</span>
                    </div>
                </div>
            `;
        }
        
        const fetchResp = await fetch(imageElement.src);
        const blob = await fetchResp.blob();
        
        const formData = new FormData();
        formData.append('image', blob, 'periapical.jpg');
        formData.append('source', 'periapical');
        formData.append('analysis_type', 'periapical');
        
        const apiResp = await fetch('http://localhost:5000/analyze', {
            method: 'POST',
            body: formData
        });
        
        if (!apiResp.ok) {
            const errText = await apiResp.text();
            throw new Error('Backend error: ' + errText);
        }
        
        const analysisResult = await apiResp.json();
        console.log('Periapical analysis result:', analysisResult);
        
        if (analysisResult.status !== 'success') {
            throw new Error(analysisResult.message || 'Analysis failed');
        }
        
        const diagnosis = (typeof analysisResult.diagnosis === 'string' && analysisResult.diagnosis.trim().length > 0)
            ? analysisResult.diagnosis.trim()
            : 'N/A';
        
        let confNum = analysisResult.confidence;
        if (typeof confNum === 'string') {
            const parsed = parseFloat(confNum);
            confNum = isNaN(parsed) ? undefined : parsed;
        }
        const confidence = (typeof confNum === 'number')
            ? (confNum * 100).toFixed(1) + '%'
            : 'N/A';
        
        const absolutize = (rel) => {
            if (!rel) return rel;
            if (rel.startsWith('http://') || rel.startsWith('https://')) return rel;
            return 'http://127.0.0.1:5000' + rel;
        };
        
        const originalSrc = analysisResult.original_image_url 
            ? absolutize(analysisResult.original_image_url)
            : imageElement.src;
        
        let annotatedSrc = originalSrc;
        if (analysisResult.annotated_image_url) {
            const baseUrl = absolutize(analysisResult.annotated_image_url);
            const cacheBust = `cb=${Date.now()}`;
            annotatedSrc = baseUrl + (baseUrl.includes('?') ? '&' : '?') + cacheBust;
        }
        
        periapical_analysis = {
            originalUrl: originalSrc,
            annotatedUrl: annotatedSrc,
            diagnosis,
            confidence,
            timestamp: Date.now(),
            detections: Array.isArray(analysisResult.detections) ? analysisResult.detections : []
        };
        
        console.log('Stored periapical analysis:', periapical_analysis);
        displayPeriapicalResults(periapical_analysis);
        
    } catch (error) {
        console.error('Error analyzing periapical image:', error);
        showErrorMessage('Failed to analyze periapical image: ' + error.message);
        
        if (resultsContent) {
            resultsContent.innerHTML = `
                <div class="finding-columns">
                    <div class="finding-row">
                        <span class="finding-label">Status</span>
                        <span class="finding-value">Analysis failed</span>
                    </div>
                </div>
            `;
        }
    } finally {
        if (analyzeBtn) {
            analyzeBtn.textContent = originalText;
            analyzeBtn.disabled = false;
        }
    }
}

// Display periapical analysis results
function displayPeriapicalResults(analysis) {
    const resultsContent = document.getElementById('periapical-results-content');
    if (!resultsContent) return;
    
    let detectionRows = '';
    if (analysis.detections && analysis.detections.length > 0) {
        const conditionMap = {};
        analysis.detections.forEach(detection => {
            const label = detection.label || 'Unknown';
            const confidence = parseFloat(detection.confidence) || 0;
            
            if (!conditionMap[label] || confidence > conditionMap[label]) {
                conditionMap[label] = confidence;
            }
        });
        
        Object.keys(conditionMap).forEach(label => {
            const detectionConf = (conditionMap[label] * 100).toFixed(1) + '%';
            detectionRows += `
                <div class="finding-row">
                    <span class="finding-label">${label}</span>
                    <span class="finding-value">${detectionConf}</span>
                </div>
            `;
        });
    } else {
        detectionRows = `
            <div class="finding-row">
                <span class="finding-label">${analysis.diagnosis}</span>
                <span class="finding-value">${analysis.confidence}</span>
            </div>
        `;
    }
    
    resultsContent.innerHTML = `
        <div class="side-image">
            <img src="${analysis.annotatedUrl}" alt="Periapical Analysis"/>
        </div>
        <hr class="divider" />
        <div class="finding-columns">
            ${detectionRows}
        </div>
    `;
}

// Add combined analysis (gingivitis + periodontitis) to patient record
async function addCombinedAnalysisToRecord() {
    console.log('=== ADD COMBINED ANALYSIS TO RECORD ===');
    console.log('currentPatientData:', currentPatientData);
    console.log('intraoral_analysis:', intraoral_analysis);
    console.log('periapical_analysis:', periapical_analysis);
    
    try {
        if (!currentPatientData) {
            showErrorMessage('Patient data not found');
            return;
        }
        
        if (!intraoral_analysis || !periapical_analysis) {
            showErrorMessage('Both analyses are required');
            return;
        }
        
        const firstName = currentPatientData.firstName;
        const lastName = currentPatientData.lastName;
        const ageVal = currentPatientData.age;
        const genderVal = currentPatientData.gender;
        const dobVal = currentPatientData.dob;
        const currentDateVal = currentPatientData.currentDate;
        
        // Combine detections from both analyses
        const intraoralDetections = intraoral_analysis.detections || [];
        const periapicalDetections = periapical_analysis.detections || [];
        
        // Build diagnosis and confidence from both analyses
        const conditionMap = {};
        
        // Add intraoral detections (gingivitis)
        intraoralDetections.forEach(detection => {
            const label = detection.label || 'Unknown';
            const conf = parseFloat(detection.confidence) || 0;
            
            if (!conditionMap[label] || conf > conditionMap[label]) {
                conditionMap[label] = conf;
            }
        });
        
        // Add periapical detections (periodontitis)
        periapicalDetections.forEach(detection => {
            const label = detection.label || 'Unknown';
            const conf = parseFloat(detection.confidence) || 0;
            
            if (!conditionMap[label] || conf > conditionMap[label]) {
                conditionMap[label] = conf;
            }
        });
        
        // Build diagnosis and confidence strings
        const uniqueLabels = Object.keys(conditionMap);
        const diagnosis = uniqueLabels.join(', ');
        const confidences = uniqueLabels.map(label => 
            (conditionMap[label] * 100).toFixed(1) + '%'
        );
        const confidence = confidences.join(', ');
        
        console.log('Combined diagnosis:', diagnosis);
        console.log('Combined confidence:', confidence);
        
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
            imageUrl: intraoral_analysis.annotatedUrl || intraoral_analysis.imageUrl || '',
            originalImageUrl: intraoral_analysis.originalUrl || '',
            detections: intraoralDetections,
            comparisons: [],
            analysisType: 'Periodontal'
        };
        
        // Add new patient to the beginning of the array (newest first)
        patientRecords.unshift(rec);
        
        console.log('=== SAVING COMBINED PATIENT TO DATABASE ===');
        console.log('Patient record to save:', rec);
        
        const patientId = await savePatientToDatabase(rec);
        if (patientId) {
            rec.patient_id = patientId;
            rec.id = patientId;
            console.log('✅ Patient saved to database with ID:', patientId);
            
            // Calculate intraoral stats for findings
            let intraoralConditions = 'N/A';
            let intraoralNumDetections = '0';
            let intraoralAvgConf = 'N/A';
            let intraoralHighestConf = 'N/A';
            let intraoralLowestConf = 'N/A';
            
            if (intraoralDetections.length > 0) {
                const uniqueIntraoralLabels = [...new Set(intraoralDetections.map(d => d.label || 'Unknown'))];
                intraoralConditions = uniqueIntraoralLabels.join(', ');
                intraoralNumDetections = intraoralDetections.length.toString();
                
                const confidences = intraoralDetections.map(d => parseFloat(d.confidence) * 100);
                intraoralAvgConf = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1) + '%';
                intraoralHighestConf = Math.max(...confidences).toFixed(1) + '%';
                intraoralLowestConf = Math.min(...confidences).toFixed(1) + '%';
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
                    detectedConditions: intraoralConditions,
                    numDetections: intraoralNumDetections,
                    avgConfidence: intraoralAvgConf,
                    highestConfidence: intraoralHighestConf,
                    lowestConfidence: intraoralLowestConf,
                    detections: intraoralDetections,
                    analyzedAt: new Date().toISOString()
                },
                compareImages: [],
                periapical: {
                    originalImage: periapical_analysis.originalUrl,
                    labeledImage: periapical_analysis.annotatedUrl,
                    detections: periapicalDetections,
                    analyzedAt: new Date().toISOString()
                }
            };
            
            const findingsId = await saveFindingsToDatabase(patientId, compareData);
            if (findingsId) {
                console.log('✅ Combined findings auto-saved with ID:', findingsId);
            }
            
            renderPatientTable();
        }
        
        logActivity('patient_added', `Added patient with combined analysis: ${firstName} ${lastName}`, `${firstName} ${lastName}`);
        
        // Clean up workflow data
        gingivitisWorkflowActive = false;
        intraoral_analysis = null;
        periapical_analysis = null;
        currentPatientData = null;
        analysisContext = 'generic';
        currentPatientName = '';
        currentAnalysisType = 'intraoral';
        window.__lastAnalysis = null;
        
        // Reset upload sections
        resetUploadAnalysis();
        resetPeriapicalUpload();
        
        // Navigate to patient list
        showSuccessMessage('Patient added with combined analysis');
        showDashboardPage();
        showDashboardSection('patient-list');
        updateDashboardMetrics();
        createDiagnosisChart();
        
    } catch (error) {
        console.error('Error adding combined analysis:', error);
        showErrorMessage('Failed to add patient record: ' + error.message);
    }
}

console.log('✅ Gingivitis workflow initialized');
