/**
 * main.js - Application Entry Point
 * Slim bootstrap file that wires up DOM event listeners on load.
 * All logic lives in dedicated modules loaded before this file:
 *   state.js, utils.js, navigation.js, auth.js, camera.js,
 *   analysis.js, modals.js, dashboard.js, database.js,
 *   patientRecords.js, comparison.js, gingivitis.js
 */

console.log('=== MAIN.JS (ENTRY POINT) LOADED ===');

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
    
    console.log('✅ All event listeners attached');
});
