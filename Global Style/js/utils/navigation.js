/* ============================================
   UTILS - NAVIGATION
   ============================================ */

/**
 * Hide all pages
 */
export function hideAllPages() {
    const pages = document.querySelectorAll('.page');
    pages.forEach(page => {
        page.classList.remove('active');
        page.style.display = 'none';
    });
}

/**
 * Show landing page
 */
export function showLandingPage() {
    console.log('Showing landing page');
    hideAllPages();
    const landingPage = document.getElementById('landing-page');
    if (landingPage) {
        landingPage.classList.add('active');
        landingPage.style.display = 'flex';
    }
}

/**
 * Show auth page
 */
export function showAuthPage() {
    console.log('Showing auth page');
    hideAllPages();
    const authPage = document.getElementById('auth-page');
    if (authPage) {
        authPage.classList.add('active');
        authPage.style.display = 'flex';
    }
}

/**
 * Show dashboard page
 */
export function showDashboardPage() {
    console.log('Showing dashboard page');
    hideAllPages();
    const dashboardPage = document.getElementById('dashboard-page');
    if (dashboardPage) {
        dashboardPage.classList.add('active');
        dashboardPage.style.display = 'flex';
    }
}

/**
 * Show upload page
 */
export function showUploadPage() {
    console.log('Showing upload page');
    hideAllPages();
    const uploadPage = document.getElementById('upload-page');
    if (uploadPage) {
        uploadPage.classList.add('active');
        uploadPage.style.display = 'flex';
    }
}

/**
 * Show compare page
 */
export function showComparePage() {
    console.log('Showing compare page');
    hideAllPages();
    const comparePage = document.getElementById('compare-page');
    if (comparePage) {
        comparePage.classList.add('active');
        comparePage.style.display = 'flex';
    }
}

/**
 * Show periapical upload section
 */
export function showPeriapicalUploadSection() {
    console.log('Showing periapical upload section');
    hideAllPages();
    const periapicalSection = document.getElementById('periapical-upload-section');
    if (periapicalSection) {
        periapicalSection.classList.add('active');
        periapicalSection.style.display = 'flex';
    }
}

/**
 * Show dashboard section
 */
export function showDashboardSection(sectionName) {
    console.log('Showing dashboard section:', sectionName);
    
    // Hide all sections
    const sections = document.querySelectorAll('.dashboard-section');
    sections.forEach(section => {
        section.classList.remove('active');
        section.style.display = 'none';
    });
    
    // Remove active class from all nav links
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.classList.remove('active');
    });
    
    // Show selected section
    const targetSection = document.getElementById(sectionName);
    if (targetSection) {
        targetSection.classList.add('active');
        targetSection.style.display = 'block';
    }
    
    // Add active class to corresponding nav link
    const activeLink = document.querySelector(`.nav-link[data-section="${sectionName}"]`);
    if (activeLink) {
        activeLink.classList.add('active');
    }
}

/**
 * Open tab (for auth page)
 */
export function openAuthTab(tabName) {
    console.log('Opening auth tab:', tabName);
    
    const tabContents = document.querySelectorAll('.auth-tab-content');
    tabContents.forEach(content => {
        content.classList.remove('active');
        content.style.display = 'none';
    });
    
    const tabButtons = document.querySelectorAll('.auth-tab-button');
    tabButtons.forEach(button => {
        button.classList.remove('active');
    });
    
    const targetTab = document.getElementById(tabName);
    if (targetTab) {
        targetTab.classList.add('active');
        targetTab.style.display = 'block';
    }
    
    const activeButton = document.querySelector(`.auth-tab-button[data-tab="${tabName}"]`);
    if (activeButton) {
        activeButton.classList.add('active');
    }
}

/**
 * Open general tab
 */
export function openTab(evt, tabName) {
    const tabContents = document.querySelectorAll('.tab-content');
    tabContents.forEach(content => {
        content.style.display = 'none';
    });
    
    const tabButtons = document.querySelectorAll('.tab-button');
    tabButtons.forEach(button => {
        button.classList.remove('active');
    });
    
    const targetTab = document.getElementById(tabName);
    if (targetTab) {
        targetTab.style.display = 'block';
    }
    
    if (evt && evt.currentTarget) {
        evt.currentTarget.classList.add('active');
    }
}
