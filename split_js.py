"""
Script to split main.js into modular component files
"""

# Read the main.js file
with open('Global Style/js/main.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Define sections based on function names and comments
sections = {
    'config.js': {
        'start': 0,
        'end': 23,
        'description': 'Global variables and configuration'
    },
    'utils.js': {
        'functions': [
            'formatDateDisplay',
            'formatDateForStorage',
            'escapeHtml',
            'debounce',
        ],
        'description': 'Utility helper functions'
    },
    'auth.js': {
        'functions': [
            'checkAuthStatus',
            'handleLogin',
            'handleSignup',
            'handleLogout',
            'handleUpdateProfile',
            'handleChangePassword',
            'handleDeleteAccount',
            'openAuthTab',
            'togglePassword',
        ],
        'description': 'Authentication and user management'
    },
    'navigation.js': {
        'functions': [
            'showLandingPage',
            'showAuthPage',
            'showDashboardPage',
            'showUploadPage',
            'showComparePage',
            'hideAllPages',
            'goBackToLanding',
            'showDashboardSection',
            'handleUploadBackButton',
            'showBackConfirmationModal',
            'closeBackConfirmationModal',
            'confirmBackNavigation',
            'performBackNavigation',
            'compareBack',
        ],
        'description': 'Page navigation and routing'
    },
    'camera.js': {
        'functions': [
            'startCamera',
            'stopCamera',
            'captureImage',
            'resetCameraState',
            'startCompareCamera',
            'stopCompareCamera',
            'captureCompareImage',
        ],
        'description': 'Camera functionality'
    },
    'upload.js': {
        'functions': [
            'handleFileUpload',
            'handleCompareUpload',
            'resetUploadAnalysis',
            'resetCompareSelection',
        ],
        'description': 'File upload handling'
    },
    'analysis.js': {
        'functions': [
            'analyzeImage',
            'classifyImage',
            'handleAnalyze',
            'displayAnalysisResults',
            'addCurrentAnalysisToRecord',
            'setAnalysisMode',
        ],
        'description': 'Image analysis and ML processing'
    },
    'patient.js': {
        'functions': [
            'renderPatientTable',
            'filterPatients',
            'savePatientRecords',
            'deletePatient',
            'confirmDeletePatient',
            'closeDeleteModal',
            'loadPatientRecords',
            'goToCompareById',
        ],
        'description': 'Patient management'
    },
    'compare.js': {
        'functions': [
            'addPeriapicalCards',
            'removePeriapicalCards',
            'startPeriapicalFromCompare',
            'storePeriapicalToComparePage',
            'handleCompareAnalysis',
        ],
        'description': 'Comparison functionality'
    },
    'tabs.js': {
        'functions': [
            'openTab',
            'openPeriapicalTab',
        ],
        'description': 'Tab switching'
    },
}

# Create config.js with global variables
config_content = """/* ========================================
   GLOBAL CONFIGURATION & STATE
   ======================================== */

console.log('=== CONFIG.JS LOADED ===');

// Global state variables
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
let recentActivities = [];
let hasClassificationError = false;

// Gingivitis workflow variables
let gingivitisWorkflowActive = false;
let intraoral_analysis = null;
let periapical_analysis = null;
let currentPatientData = null;

// Patient records
let patientRecords = [];

// Loading timer
let loadingTimerId = null;

// Compare page variables
let fromComparePagePeriapical = false;
let comparePagePatientId = null;

// Delete modal
let patientToDelete = null;
"""

with open('Global Style/js/config.js', 'w', encoding='utf-8') as f:
    f.write(config_content)
print('Created config.js')

# Create utils.js with utility functions
utils_content = """/* ========================================
   UTILITY FUNCTIONS
   ======================================== */

console.log('=== UTILS.JS LOADED ===');

// Date formatting helper - converts YYYY-MM-DD to DD/MM/YYYY
function formatDateDisplay(dateStr) {
    if (!dateStr) return '-';
    const parts = dateStr.split('-');
    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`; // DD/MM/YYYY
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

// Simple HTML escape for table cells
function escapeHtml(s) {
    if (typeof s !== 'string') return s;
    return s
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

// Debounce function
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}
"""

with open('Global Style/js/utils.js', 'w', encoding='utf-8') as f:
    f.write(utils_content)
print('Created utils.js')

print('JavaScript files split successfully!')
print('Note: Remaining functions need to be extracted from main.js manually')
print('The main.js file should be kept as the entry point that loads all modules')
