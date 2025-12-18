function updateDashboardMetrics() {
    // Calculate Total Patients
    const totalPatients = patientRecords.length;
    const totalPatientsEl = document.querySelector('.kpi-card:nth-child(1) .kpi-value');
    if (totalPatientsEl) {
        totalPatientsEl.textContent = totalPatients;
    }
    
    // Calculate Periodontitis Cases
    const periodontitisCases = patientRecords.filter(p => 
        p.diagnosis && p.diagnosis.toLowerCase().includes('periodontitis')
    ).length;
    const periodontitisCasesEl = document.querySelector('.kpi-card:nth-child(2) .kpi-value');
    if (periodontitisCasesEl) {
        periodontitisCasesEl.textContent = periodontitisCases;
    }
    
    // Calculate Average AI Confidence
    let avgConfidence = 0;
    if (patientRecords.length > 0) {
        const confidences = patientRecords
            .map(p => {
                // Handle both string and numeric confidence values
                if (typeof p.confidence === 'string') {
                    return parseFloat(p.confidence.replace('%', ''));
                }
                return p.confidence;
            })
            .filter(c => !isNaN(c)); // Filter out invalid values
        
        if (confidences.length > 0) {
            // Calculate average and round to 1 decimal place
            avgConfidence = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1);
        }
    }
    const avgConfidenceEl = document.querySelector('.kpi-card:nth-child(3) .kpi-value');
    if (avgConfidenceEl) {
        avgConfidenceEl.textContent = avgConfidence > 0 ? avgConfidence + '%' : '0%';
    }
    
    // Update Recent Activities section
    updateRecentActivities();
}

/**
 * Calculate and return total number of patients
 * @returns {number} Total patient count
 */
function getTotalPatients() {
    return patientRecords.length;
}

/**
 * Calculate and return number of periodontitis cases
 * @returns {number} Periodontitis case count
 */
function getPeriodontitisCases() {
    return patientRecords.filter(p => 
        p.diagnosis && p.diagnosis.toLowerCase().includes('periodontitis')
    ).length;
}

/**
 * Calculate and return average AI confidence across all patients
 * @returns {string} Average confidence as percentage string (e.g., "85.5%")
 */
function getAverageConfidence() {
    if (patientRecords.length === 0) {
        return '0%';
    }
    
    const confidences = patientRecords
        .map(p => {
            if (typeof p.confidence === 'string') {
                return parseFloat(p.confidence.replace('%', ''));
            }
            return p.confidence;
        })
        .filter(c => !isNaN(c));
    
    if (confidences.length === 0) {
        return '0%';
    }
    
    const avgConfidence = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1);
    return avgConfidence + '%';
}

/**
 * Get metrics summary object
 * @returns {Object} Object containing all metric values
 */
function getMetricsSummary() {
    return {
        totalPatients: getTotalPatients(),
        periodontitisCases: getPeriodontitisCases(),
        averageConfidence: getAverageConfidence(),
        timestamp: new Date().toISOString()
    };
}

/**
 * Initialize dashboard metrics on page load
 */
function initializeDashboardMetrics() {
    updateDashboardMetrics();
    console.log('Dashboard metrics initialized:', getMetricsSummary());
}

/**
 * Export metrics to console for debugging
 */
function exportMetricsToConsole() {
    const metrics = getMetricsSummary();
    console.log('=== Dashboard Metrics ===');
    console.log('Total Patients:', metrics.totalPatients);
    console.log('Periodontitis Cases:', metrics.periodontitisCases);
    console.log('Average AI Confidence:', metrics.averageConfidence);
    console.log('Timestamp:', metrics.timestamp);
    console.log('========================');
}

// Export functions if using module system
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        updateDashboardMetrics,
        getTotalPatients,
        getPeriodontitisCases,
        getAverageConfidence,
        getMetricsSummary,
        initializeDashboardMetrics,
        exportMetricsToConsole
    };
}
