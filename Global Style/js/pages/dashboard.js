/* ============================================
   PAGES - DASHBOARD
   ============================================ */

import { currentUser, recentActivities, setRecentActivities, patientRecords } from '../config/constants.js';

/**
 * Initialize dashboard with user data
 */
export function initializeDashboard(user) {
    console.log('=== INITIALIZING DASHBOARD ===');
    console.log('User:', user);
    
    // Update welcome message
    const welcomeMsg = document.getElementById('welcome-message');
    if (welcomeMsg && user) {
        const firstName = user.firstname || user.firstName || 'User';
        welcomeMsg.textContent = `Welcome back, Dr. ${firstName}!`;
    }
    
    // Update dashboard metrics
    updateDashboardMetrics();
    
    // Initialize charts if needed
    createDiagnosisChart();
    
    // Update recent activities
    updateRecentActivities();
    
    console.log('✅ Dashboard initialized');
}

/**
 * Update dashboard metrics (KPI cards)
 */
export function updateDashboardMetrics() {
    const totalPatientsEl = document.getElementById('total-patients');
    const totalAnalysesEl = document.getElementById('total-analyses');
    const recentActivityEl = document.getElementById('recent-activity-count');
    
    if (totalPatientsEl) {
        totalPatientsEl.textContent = patientRecords.length;
    }
    
    if (totalAnalysesEl) {
        // Count total analyses (each patient can have multiple findings)
        let totalAnalyses = 0;
        patientRecords.forEach(patient => {
            if (patient.findings && Array.isArray(patient.findings)) {
                totalAnalyses += patient.findings.length;
            } else {
                totalAnalyses += 1; // Count the patient record itself
            }
        });
        totalAnalysesEl.textContent = totalAnalyses;
    }
    
    if (recentActivityEl) {
        recentActivityEl.textContent = recentActivities.length;
    }
}

/**
 * Create diagnosis distribution chart
 */
export function createDiagnosisChart() {
    const chartCanvas = document.getElementById('diagnosis-chart');
    if (!chartCanvas) return;
    
    // Count diagnoses
    const diagnosisCounts = {};
    patientRecords.forEach(patient => {
        const diagnosis = patient.diagnosis || 'Unknown';
        diagnosisCounts[diagnosis] = (diagnosisCounts[diagnosis] || 0) + 1;
    });
    
    // If Chart.js is available, create chart
    if (typeof Chart !== 'undefined') {
        const ctx = chartCanvas.getContext('2d');
        
        // Destroy existing chart if any
        if (window.diagnosisChartInstance) {
            window.diagnosisChartInstance.destroy();
        }
        
        window.diagnosisChartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(diagnosisCounts),
                datasets: [{
                    data: Object.values(diagnosisCounts),
                    backgroundColor: [
                        '#4CAF50',
                        '#2196F3',
                        '#FFC107',
                        '#FF5722',
                        '#9C27B0',
                        '#00BCD4'
                    ]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }
}

/**
 * Log activity to recent activities
 */
export function logActivity(message, type = 'info') {
    const timestamp = new Date().toLocaleString();
    const activity = {
        message,
        type,
        timestamp,
        id: Date.now()
    };
    
    recentActivities.unshift(activity);
    
    // Keep only last 10 activities
    if (recentActivities.length > 10) {
        recentActivities.pop();
    }
    
    setRecentActivities([...recentActivities]);
    updateRecentActivities();
}

/**
 * Update recent activities display
 */
export function updateRecentActivities() {
    const activityList = document.getElementById('activity-list');
    if (!activityList) return;
    
    if (recentActivities.length === 0) {
        activityList.innerHTML = `
            <div style="text-align: center; padding: 40px; color: #999;">
                <div style="font-size: 48px; margin-bottom: 10px;">📊</div>
                <div>No recent activities</div>
            </div>
        `;
        return;
    }
    
    activityList.innerHTML = recentActivities.map(activity => {
        const icon = activity.type === 'success' ? '✅' : 
                     activity.type === 'error' ? '❌' : 
                     activity.type === 'warning' ? '⚠️' : 'ℹ️';
        
        return `
            <div class="activity-item">
                <span class="activity-icon">${icon}</span>
                <div class="activity-details">
                    <div class="activity-message">${activity.message}</div>
                    <div class="activity-time">${activity.timestamp}</div>
                </div>
            </div>
        `;
    }).join('');
}

/**
 * Load account settings
 */
export function loadAccountSettings(user) {
    if (!user) return;
    
    const firstnameInput = document.getElementById('settings-firstname');
    const lastnameInput = document.getElementById('settings-lastname');
    const clinicInput = document.getElementById('settings-clinic');
    const phoneInput = document.getElementById('settings-phone');
    const emailInput = document.getElementById('settings-email');
    
    if (firstnameInput) firstnameInput.value = user.firstname || '';
    if (lastnameInput) lastnameInput.value = user.lastname || '';
    if (clinicInput) clinicInput.value = user.clinic || '';
    if (phoneInput) phoneInput.value = user.phone || '';
    if (emailInput) emailInput.value = user.email || '';
}
