/* ========================================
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
