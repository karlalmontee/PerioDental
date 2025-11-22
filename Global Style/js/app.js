/* ========================================
   PERIODENTAL - MAIN APPLICATION ENTRY POINT
   Modular JavaScript Architecture
   ======================================== */

console.log('=== APP.JS - Application Starting ===');

// Load modules in correct order:
// 1. Configuration and global state
// 2. Utility functions
// 3. Feature modules (auth, navigation, camera, etc.)
// 4. Main application logic

// Note: All modules are loaded via script tags in index.html
// This file serves as the main application initializer

document.addEventListener('DOMContentLoaded', function() {
    console.log('=== DOM CONTENT LOADED ===');
    console.log('✓ Config loaded');
    console.log('✓ Utils loaded');
    console.log('✓ Main application loaded');
    
    // Initialize application
    initializeApp();
});

function initializeApp() {
    console.log('🚀 Initializing PerioDental Application...');
    
    // Check if user is already logged in
    if (typeof checkAuthStatus === 'function') {
        checkAuthStatus();
    }
    
    // Setup event listeners
    setupEventListeners();
    
    console.log('✅ Application initialized successfully');
}

function setupEventListeners() {
    // Start button
    const startBtn = document.getElementById('start-btn');
    if (startBtn && typeof showAuthPage === 'function') {
        startBtn.addEventListener('click', showAuthPage);
    }
    
    // Auth forms
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    
    if (loginForm && typeof handleLogin === 'function') {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    if (signupForm && typeof handleSignup === 'function') {
        signupForm.addEventListener('submit', handleSignup);
    }
    
    // Account settings
    const accountSettingsForm = document.getElementById('account-settings-form');
    if (accountSettingsForm && typeof handleUpdateProfile === 'function') {
        accountSettingsForm.addEventListener('submit', handleUpdateProfile);
    }
    
    const changePasswordForm = document.getElementById('change-password-form');
    if (changePasswordForm && typeof handleChangePassword === 'function') {
        changePasswordForm.addEventListener('submit', handleChangePassword);
    }
    
    console.log('✓ Event listeners configured');
}
