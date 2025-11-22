/* ============================================
   CONFIG - CONSTANTS
   ============================================ */

// API Configuration
export const API_BASE_URL = 'http://localhost:5000';

// State Variables
export let currentStream = null;
export let capturedImageData = null;
export let capturedImageBlob = null;
export let currentPatientName = '';
export let analysisContext = 'generic';
export let currentAnalysisType = 'intraoral'; // 'intraoral' or 'periapical'
export let compareStream = null;
export let compareCapturedData = null;
export let comparisonCardCounter = 0;
export let savedComparisons = [];
export let currentCompareRecordId = null;
export let currentUser = null;
export let recentActivities = [];
export let hasClassificationError = false;

// Gingivitis workflow variables
export let gingivitisWorkflowActive = false;
export let intraoral_analysis = null;
export let periapical_analysis = null;
export let currentPatientData = null;

// Patient records
export let patientRecords = [];

// Loading timer
export let loadingTimerId = null;

// Periapical mode flags
export let isPeriapicalMode = false;
export let currentPeriapicalPatient = null;

// Compare page flags
export let fromComparePagePeriapical = false;
export let comparePagePatientId = null;

// Setters for state variables
export function setCurrentStream(stream) {
    currentStream = stream;
}

export function setCapturedImageData(data) {
    capturedImageData = data;
}

export function setCapturedImageBlob(blob) {
    capturedImageBlob = blob;
}

export function setCurrentPatientName(name) {
    currentPatientName = name;
}

export function setAnalysisContext(context) {
    analysisContext = context;
}

export function setCurrentAnalysisType(type) {
    currentAnalysisType = type;
}

export function setCompareStream(stream) {
    compareStream = stream;
}

export function setCompareCapturedData(data) {
    compareCapturedData = data;
}

export function setComparisonCardCounter(counter) {
    comparisonCardCounter = counter;
}

export function setSavedComparisons(comparisons) {
    savedComparisons = comparisons;
}

export function setCurrentCompareRecordId(id) {
    currentCompareRecordId = id;
}

export function setCurrentUser(user) {
    currentUser = user;
}

export function setRecentActivities(activities) {
    recentActivities = activities;
}

export function setHasClassificationError(hasError) {
    hasClassificationError = hasError;
}

export function setGingivitisWorkflowActive(active) {
    gingivitisWorkflowActive = active;
}

export function setIntraoralAnalysis(analysis) {
    intraoral_analysis = analysis;
}

export function setPeriapicalAnalysis(analysis) {
    periapical_analysis = analysis;
}

export function setCurrentPatientData(data) {
    currentPatientData = data;
}

export function setPatientRecords(records) {
    patientRecords = records;
}

export function setLoadingTimerId(id) {
    loadingTimerId = id;
}

export function setIsPeriapicalMode(mode) {
    isPeriapicalMode = mode;
}

export function setCurrentPeriapicalPatient(patient) {
    currentPeriapicalPatient = patient;
}

export function setFromComparePagePeriapical(flag) {
    fromComparePagePeriapical = flag;
}

export function setComparePagePatientId(id) {
    comparePagePatientId = id;
}
