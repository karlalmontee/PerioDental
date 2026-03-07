/**
 * modals.js - Modal Functions
 * Handles confirmation modals, back navigation modals, and delete modals
 */

// Confirmation Modal Functions
function showConfirmationModal(message) {
    document.getElementById('confirmation-message').textContent = message;
    document.getElementById('confirmation-modal').style.display = 'flex';
}

function closeConfirmationModal() {
    document.getElementById('confirmation-modal').style.display = 'none';
}

// Generic confirmation executor (action set dynamically)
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

// Back button navigation with warning
function handleBackButton() {
    // Check if there's an ongoing analysis (gingivitis workflow)
    if (gingivitisWorkflowActive && intraoral_analysis) {
        // Show warning about leaving gingivitis workflow
        const modal = document.getElementById('back-confirmation-modal');
        if (modal) {
            modal.style.display = 'flex';
            return;
        }
    }
    
    // Check if there's analysis data that would be lost
    if (window.__lastAnalysis) {
        // Show the back confirmation modal
        const modal = document.getElementById('back-confirmation-modal');
        if (modal) {
            modal.style.display = 'flex';
            return;
        }
    }
    
    // If periapical upload is open and has data
    const periapicalSection = document.getElementById('periapical-upload-section');
    if (periapicalSection && periapicalSection.style.display !== 'none') {
        handlePeriapicalBackButton();
        return;
    }
    
    performBackNavigation();
}

// NOTE: confirmBackNavigation() is defined in gingivitis.js (handles all workflow cases)

// Cancel back navigation
function cancelBackNavigation() {
    const modal = document.getElementById('back-confirmation-modal');
    if (modal) modal.style.display = 'none';
    window.__periapicalBackPending = false;
}

// Perform the actual back navigation
function performBackNavigation() {
    // Clear analysis data
    window.__lastAnalysis = null;
    resetUploadAnalysis();
    
    // Check if user is a patient
    if (currentUserRole === 'patient') {
        showPatientDashboardPage();
        showPatientDashboardSection('analysis');
        setAnalysisMode('generic');
        return;
    }
    
    // For dentist users
    if (analysisContext === 'fromAddPatient') {
        showDashboardPage();
        showDashboardSection('add-patient');
        setAnalysisMode('generic');
    } 
    else if (analysisContext === 'generic') {
        showDashboardPage();
        showDashboardSection('upload-checkup');
        setAnalysisMode('generic');
    }
    else {
        showDashboardPage();
        showDashboardSection('overview');
        setAnalysisMode('generic');
    }
}

// NOTE: closeDeleteModal() and confirmDeletePatient() are defined in patientRecords.js
// showDeleteModal kept here for generic delete confirmation modal
function showDeleteModal(patientId) {
    patientToDelete = patientId;
    const modal = document.getElementById('delete-confirmation-modal');
    if (modal) {
        modal.style.display = 'flex';
    }
}
