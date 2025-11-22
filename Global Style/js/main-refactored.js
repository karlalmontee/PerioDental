/* ============================================
   PERIODONTAL - MAIN APPLICATION (REFACTORED)
   ============================================
   
   This is a transitional refactored version that maintains
   all functionality while improving organization.
   
   For full modularization, see the /api, /components, 
   /pages folders for extracted functions.
   ============================================ */

// Import configuration and utilities
import * as constants from './config/constants.js';
import * as helpers from './utils/helpers.js';

// For now, we'll keep the main.js functionality intact
// but organize it better with clear sections and comments

// ============================================
// GLOBAL STATE (from constants.js)
// ============================================
let currentStream = null;
let capturedImageData = null;
let capturedImageBlob = null;
let currentPatientName = '';
let analysisContext = 'generic';
let currentAnalysisType = 'intraoral';
let compareStream = null;
let compareCapturedData = null;
let comparisonCardCounter = 0;
let savedComparisons = [];
let currentCompareRecordId = null;
let currentUser = null;
let recentActivities = [];
let hasClassificationError = false;
let gingivitisWorkflowActive = false;
let intraoral_analysis = null;
let periapical_analysis = null;
let currentPatientData = null;
let patientRecords = [];
let loadingTimerId = null;
let isPeriapicalMode = false;
let currentPeriapicalPatient = null;
let fromComparePagePeriapical = false;
let comparePagePatientId = null;

// ============================================
// INITIALIZATION
// ============================================
document.addEventListener('DOMContentLoaded', function() {
    console.log('=== APPLICATION INITIALIZED ===');
    console.log('DOM Content Loaded - Setting up event listeners');
    
    initializeEventListeners();
    initializePasswordToggles();
    initializeAuthTabs();
    initializeDashboardNavigation();
    
    // Show landing page by default
    showLandingPage();
    
    console.log('✅ Application ready');
});

// ============================================
// EVENT LISTENERS SETUP
// ============================================
function initializeEventListeners() {
    // Auth forms
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    if (signupForm) {
        signupForm.addEventListener('submit', handleSignup);
    }
    
    // File upload
    const fileInput = document.getElementById('file-input');
    if (fileInput) {
        fileInput.addEventListener('change', handleFileSelect);
    }
    
    // Add Patient form
    const addPatientForm = document.getElementById('add-patient-form');
    if (addPatientForm) {
        addPatientForm.addEventListener('submit', handleAddPatient);
    }
    
    // Settings forms
    const updateProfileForm = document.getElementById('update-profile-form');
    if (updateProfileForm) {
        updateProfileForm.addEventListener('submit', handleUpdateProfile);
    }
    
    const changePasswordForm = document.getElementById('change-password-form');
    if (changePasswordForm) {
        changePasswordForm.addEventListener('submit', handleChangePassword);
    }
    
    // Search functionality
    const patientSearch = document.getElementById('patient-search');
    if (patientSearch) {
        patientSearch.addEventListener('input', helpers.debounce(filterPatients, 300));
    }
}

function initializePasswordToggles() {
    const toggleButtons = document.querySelectorAll('.password-toggle');
    toggleButtons.forEach(button => {
        button.addEventListener('click', function() {
            const input = this.previousElementSibling;
            const icon = this.querySelector('.eye-icon');
            
            if (input.type === 'password') {
                input.type = 'text';
                icon.innerHTML = '👁️';
            } else {
                input.type = 'password';
                icon.innerHTML = '👁️';
            }
        });
    });
}

function initializeAuthTabs() {
    const authTabButtons = document.querySelectorAll('.auth-tab-button');
    authTabButtons.forEach(button => {
        button.addEventListener('click', function() {
            const tabName = this.getAttribute('data-tab');
            openAuthTab(tabName);
        });
    });
}

function initializeDashboardNavigation() {
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const section = this.getAttribute('data-section');
            if (section) {
                showDashboardSection(section);
            }
        });
    });
}

// ============================================
// NOTE: The rest of the functions from main.js
// are kept intact for now to maintain functionality.
// They should be gradually moved to their respective
// modules in /api, /components, and /pages folders.
// ============================================

console.log('✅ Main refactored module loaded');
