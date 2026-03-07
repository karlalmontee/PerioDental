/**
 * state.js - Global State Variables
 * Centralized state management for the PerioDental application
 */

console.log('=== STATE.JS LOADED ===');

// Camera state
let currentStream = null;
let capturedImageData = null;
let capturedImageBlob = null;

// Patient context
let currentPatientName = '';
let analysisContext = 'generic';
let currentAnalysisType = 'intraoral'; // 'intraoral' or 'periapical'

// Comparison state
let compareStream = null;
let compareCapturedData = null;
let comparisonCardCounter = 0;
let savedComparisons = [];
let currentCompareRecordId = null;

// User state
let currentUser = null;
let currentUserRole = null; // 'dentist' or 'patient'

// Activity tracking
let recentActivities = [];

// Classification error tracking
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

// Edit mode state
let isPatientEditMode = false;
let patientRecordsBackup = [];

// Periapical mode
let isPeriapicalMode = false;
let currentPeriapicalPatient = null;

// Compare page periapical
let fromComparePagePeriapical = false;
let comparePagePatientId = null;

// Delete patient
let patientToDelete = null;

// Confirmation modal
let __pendingConfirmAction = null;
