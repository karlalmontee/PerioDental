/**
 * Patient History Management
 * Handles patient analysis history functionality
 */

// Patient history data array
let patientHistoryData = [];

// Current history item being viewed
let currentHistoryItem = null;

/**
 * Load patient history from backend
 */
async function loadPatientHistory() {
    try {
        const response = await fetch('http://localhost:5000/patient/history', {
            method: 'GET',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            patientHistoryData = data.history || [];
            renderHistoryTable();
        } else {
            console.error('Failed to load history:', data.error);
        }
    } catch (error) {
        console.error('Error loading patient history:', error);
    }
}

/**
 * Render history table
 */
function renderHistoryTable() {
    const tbody = document.getElementById('history-table-body');
    
    if (!tbody) {
        console.error('History table body not found');
        return;
    }
    
    if (patientHistoryData.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align: center; padding: 40px; color: #6c757d;">
                    No analysis history found. Start an analysis to see your records here.
                </td>
            </tr>
        `;
        return;
    }
    
    // Sort by date (newest first)
    const sortedHistory = [...patientHistoryData].sort((a, b) => {
        return new Date(b.date) - new Date(a.date);
    });
    
    tbody.innerHTML = sortedHistory.map(item => {
        const date = new Date(item.date);
        const formattedDate = `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
        
        // Get unique conditions with their highest confidence
        let uniqueConditions = 'N/A';
        let highestConfidences = 'N/A';
        
        if (item.detections && item.detections.length > 0) {
            // Group by condition and get highest confidence for each
            const conditionMap = {};
            item.detections.forEach(detection => {
                const condition = detection.label || detection.class || 'Unknown';
                let conf = parseFloat(detection.confidence) || 0;
                // If confidence is less than 1, it's in decimal format (0-1), convert to percentage
                if (conf < 1) {
                    conf = conf * 100;
                }
                
                if (!conditionMap[condition] || conditionMap[condition] < conf) {
                    conditionMap[condition] = conf;
                }
            });
            
            // Build display strings
            const conditions = Object.keys(conditionMap);
            const confidences = conditions.map(c => conditionMap[c].toFixed(1) + '%');
            
            uniqueConditions = conditions.join(', ');
            highestConfidences = confidences.join(', ');
        } else {
            // Fallback to single diagnosis
            uniqueConditions = item.diagnosis || 'N/A';
            highestConfidences = item.confidence ? `${item.confidence}%` : 'N/A';
        }
        
        return `
            <tr>
                <td>${formattedDate}</td>
                <td>${uniqueConditions}</td>
                <td>${highestConfidences}</td>
                <td>
                    <button class="btn-view" onclick="viewHistoryItem('${item._id}')">View</button>
                    <button class="btn-delete" onclick="deleteHistoryItem('${item._id}')">Delete</button>
                </td>
            </tr>
        `;
    }).join('');
}

/**
 * Save current analysis to history
 */
async function saveToHistory() {
    if (!window.__lastAnalysis) {
        showErrorMessage('No analysis data to save');
        return;
    }
    
    const analysis = window.__lastAnalysis;
    
    // Build diagnosis string from ALL detections
    let diagnosisText = 'Unknown';
    let confidenceValue = 0;
    
    if (analysis.detections && analysis.detections.length > 0) {
        // Create comma-separated list of all diagnoses
        const diagnoses = analysis.detections.map(d => d.label || d.class).filter(Boolean);
        diagnosisText = diagnoses.join(', ');
        
        // Calculate average confidence
        const confidences = analysis.detections.map(d => parseFloat(d.confidence) || 0);
        confidenceValue = confidences.length > 0 
            ? (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(2)
            : 0;
    } else {
        // Fallback to single diagnosis
        diagnosisText = analysis.diagnosis || 'Unknown';
        confidenceValue = analysis.confidence || 0;
    }
    
    // Prepare history data
    const historyData = {
        date: new Date().toISOString(),
        diagnosis: diagnosisText,
        confidence: confidenceValue,
        analysisType: currentAnalysisType || 'intraoral',
        originalImageUrl: analysis.originalUrl || '',
        annotatedImageUrl: analysis.annotatedUrl || '',
        detections: analysis.detections || [],
        compareImages: analysis.compareImages || []
    };
    
    try {
        const response = await fetch('http://localhost:5000/patient/history', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(historyData),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            showSuccessMessage('Analysis saved to history successfully!');
            
            // Reload history
            await loadPatientHistory();
            
            // Navigate to history page
            showPatientDashboardPage();
            showPatientDashboardSection('history');
        } else {
            showErrorMessage(data.error || 'Failed to save to history');
        }
    } catch (error) {
        console.error('Error saving to history:', error);
        showErrorMessage('Failed to save to history. Please check your connection.');
    }
}

// viewHistoryItem function is now in patientHistoryComparison.js

/**
 * Delete a history item
 */
async function deleteHistoryItem(historyId) {
    if (!confirm('Are you sure you want to delete this analysis record?')) {
        return;
    }
    
    try {
        const response = await fetch(`http://localhost:5000/patient/history/${historyId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            showSuccessMessage('History item deleted successfully');
            
            // Reload history
            await loadPatientHistory();
        } else {
            showErrorMessage(data.error || 'Failed to delete history item');
        }
    } catch (error) {
        console.error('Error deleting history item:', error);
        showErrorMessage('Failed to delete history item. Please check your connection.');
    }
}

/**
 * Initialize history when section is shown
 */
function initializePatientHistory() {
    if (currentUserRole === 'patient') {
        loadPatientHistory();
    }
}

// Export functions for use in other files
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        loadPatientHistory,
        renderHistoryTable,
        saveToHistory,
        viewHistoryItem,
        deleteHistoryItem,
        initializePatientHistory
    };
}
