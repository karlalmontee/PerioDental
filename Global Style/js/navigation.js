/**
 * navigation.js - Page Navigation
 * Handles all page transitions and visibility
 */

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

// Set analysis mode (context)
function setAnalysisMode(mode) {
    analysisContext = mode;
    if (mode === 'generic') {
        currentPatientName = '';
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
