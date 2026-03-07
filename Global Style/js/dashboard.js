/**
 * dashboard.js - Dashboard Functions
 * Handles dashboard initialization, metrics, charts, activities, and section navigation
 */

// Dashboard Functions
function initializeDashboard() {
    // Initialize the diagnosis chart
    createDiagnosisChart();
    // Update metrics
    updateDashboardMetrics();
}

// Update dashboard metrics based on patient data
function updateDashboardMetrics() {
    // Total Patients
    const totalPatients = patientRecords.length;
    const totalPatientsEl = document.querySelector('.kpi-card:nth-child(1) .kpi-value');
    if (totalPatientsEl) {
        totalPatientsEl.textContent = totalPatients;
    }
    
    // Periodontitis Cases
    const periodontitisCases = patientRecords.filter(p => 
        p.diagnosis && p.diagnosis.toLowerCase().includes('periodontitis')
    ).length;
    const periodontitisCasesEl = document.querySelector('.kpi-card:nth-child(2) .kpi-value');
    if (periodontitisCasesEl) {
        periodontitisCasesEl.textContent = periodontitisCases;
    }
    
    // Average AI Confidence
    let avgConfidence = 0;
    if (patientRecords.length > 0) {
        const confidences = patientRecords
            .map(p => {
                if (typeof p.confidence === 'string') {
                    return parseFloat(p.confidence.replace('%', ''));
                }
                return p.confidence;
            })
            .filter(c => !isNaN(c));
        
        if (confidences.length > 0) {
            avgConfidence = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1);
        }
    }
    const avgConfidenceEl = document.querySelector('.kpi-card:nth-child(3) .kpi-value');
    if (avgConfidenceEl) {
        avgConfidenceEl.textContent = avgConfidence > 0 ? avgConfidence + '%' : '0%';
    }
    
    // Update Recent Activities
    updateRecentActivities();
}

// Log a new activity
function logActivity(type, description, patientName = null) {
    const activity = {
        id: 'activity_' + Date.now(),
        type: type,
        description: description,
        patientName: patientName,
        timestamp: new Date().toISOString(),
        displayTime: formatActivityTime(new Date())
    };
    
    // Add to beginning of array (most recent first)
    recentActivities.unshift(activity);
    
    // Keep only last 10 activities
    if (recentActivities.length > 10) {
        recentActivities = recentActivities.slice(0, 10);
    }
    
    // Update the display
    updateRecentActivities();
}

// Update the Recent Activities display
function updateRecentActivities() {
    const activityList = document.querySelector('.activity-list');
    if (!activityList) return;
    
    if (recentActivities.length === 0) {
        activityList.innerHTML = `
            <div class="activity-placeholder">
                <p style="color: #999; text-align: center; padding: 20px;">No recent activities</p>
            </div>
        `;
        return;
    }
    
    // Generate activity items HTML
    const activitiesHTML = recentActivities.map(activity => {
        let colorClass = 'activity-default';
        
        switch(activity.type) {
            case 'patient_added':
                colorClass = 'activity-success';
                break;
            case 'analysis':
                colorClass = 'activity-info';
                break;
            case 'patient_deleted':
                colorClass = 'activity-danger';
                break;
            case 'login':
                colorClass = 'activity-primary';
                break;
            case 'profile_update':
                colorClass = 'activity-warning';
                break;
        }
        
        return `
            <div class="activity-item ${colorClass}">
                <div class="activity-content">
                    <div class="activity-description">${escapeHtml(activity.description)}</div>
                </div>
            </div>
        `;
    }).join('');
    
    activityList.innerHTML = activitiesHTML;
}

function showDashboardSection(sectionName) {
    // Hide all dashboard sections
    const sections = document.querySelectorAll('.dashboard-section');
    sections.forEach(section => section.classList.remove('active'));
    
    // Show selected section
    const targetSection = document.getElementById(sectionName + '-section');
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // If showing account settings, populate with current user data
    if (sectionName === 'account-settings') {
        console.log('=== ACCOUNT SETTINGS SECTION TRIGGERED ===');
        console.log('currentUser before loadAccountSettings:', currentUser);
        loadAccountSettings();
    }
    
    // If showing add-patient, set current date automatically
    if (sectionName === 'add-patient') {
        const currentDateInput = document.getElementById('ap-current-date');
        if (currentDateInput && !currentDateInput.value) {
            const today = new Date();
            const yyyy = today.getFullYear();
            const mm = String(today.getMonth() + 1).padStart(2, '0');
            const dd = String(today.getDate()).padStart(2, '0');
            currentDateInput.value = `${yyyy}-${mm}-${dd}`;
        }
    }
    
    // If showing periapical analysis, clear the form
    if (sectionName === 'periapical-analysis') {
        const periapicalForm = document.getElementById('periapical-patient-form');
        if (periapicalForm) {
            periapicalForm.reset();
        }
    }
    
    // Update active nav item
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => item.classList.remove('active'));
    
    // Prefer matching top-level nav-link
    let matchedTopLevel = false;
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        if (link.getAttribute('onclick') && link.getAttribute('onclick').includes(sectionName)) {
            const item = link.closest('.nav-item');
            if (item) {
                item.classList.add('active');
                matchedTopLevel = true;
            }
        }
    });
    
    // If section triggered from submenu, keep Patients highlighted/expanded
    if (!matchedTopLevel) {
        const patientsItem = document.getElementById('patients-nav-item');
        if (patientsItem) {
            patientsItem.classList.add('active');
            patientsItem.classList.add('expanded');
        }
    }
    
    // Render table when navigating to patient-list
    if (sectionName === 'patient-list') {
        renderPatientTable();
    }
    
    // Reset form when navigating to add-patient
    if (sectionName === 'add-patient') {
        const form = document.getElementById('add-patient-form');
        if (form) {
            form.reset();
        }
    }
    
    // Load account settings when navigating to account-settings
    if (sectionName === 'account-settings') {
        loadAccountSettings();
    }
}

// Toggle Patients submenu
function togglePatientsMenu(e) {
    e.preventDefault();
    const navItem = document.getElementById('patients-nav-item');
    const submenu = navItem ? navItem.querySelector('.submenu') : null;
    if (!submenu) return;
    
    const isExpanded = navItem.classList.contains('expanded');
    if (isExpanded) {
        navItem.classList.remove('expanded');
        showDashboardSection('overview');
    } else {
      navItem.classList.add('expanded');
      showDashboardSection('patients');
  }
}

// Add Patient form controls
function discardAddPatientForm() {
    const form = document.getElementById('add-patient-form');
    if (!form) return;
    form.reset();
}

function proceedAddPatient() {
    const form = document.getElementById('add-patient-form');
    if (!form) return;

    const firstName = document.getElementById('ap-firstname')?.value?.trim() || '';
    const lastName = document.getElementById('ap-lastname')?.value?.trim() || '';
    const ageStr = document.getElementById('ap-age')?.value?.trim() || '';
    const gender = document.getElementById('ap-gender')?.value || '';
    const dob = document.getElementById('ap-dob')?.value?.trim() || '';
    const curDate = document.getElementById('ap-current-date')?.value?.trim() || '';

    // Basic required checks
    if (!firstName || !lastName || !ageStr || !gender || !dob || !curDate) {
        showErrorMessage('Please fill in all fields');
        return;
    }

    // Numeric age only (integer)
    const ageOk = /^\d+$/.test(ageStr) && Number(ageStr) >= 0 && Number(ageStr) <= 150;

    if (!ageOk) {
        showErrorMessage('Please enter a valid age (0-150).');
        return;
    }
    
    // Validate date format (YYYY-MM-DD)
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (!datePattern.test(dob)) {
        showErrorMessage('Please enter Date of Birth in YYYY-MM-DD format.');
        return;
    }
    if (!datePattern.test(curDate)) {
        showErrorMessage('Please enter Current Date in YYYY-MM-DD format.');
        return;
    }

    // If all good, store name and go to analysis upload
    analysisContext = 'fromAddPatient';
    currentPatientName = `${firstName} ${lastName}`.trim();
    
    // Get selected analysis type from dropdown
    const selectedAnalysisType = document.getElementById('ap-analysis-type')?.value || 'intraoral';
    currentAnalysisType = selectedAnalysisType;
    isPeriapicalMode = (selectedAnalysisType === 'periapical');
    
    const data = { firstName, lastName, age: Number(ageStr), gender, dob, currentDate: curDate };
    console.log('Add Patient data:', data);
    console.log(`Set analysis type to ${selectedAnalysisType} for Add Patient`);
    showSuccessMessage(`Patient info captured. Proceed to ${selectedAnalysisType} analysis.`);
    showUploadPage('fromAddPatient');
}

// Upload Checkup Functions
function goToAnalysis(analysisType = 'intraoral') {
    // Set the analysis type (intraoral or periapical)
    currentAnalysisType = analysisType;
    
    // Reset periapical mode for quick analysis
    isPeriapicalMode = false;
    currentPeriapicalPatient = null;
    analysisContext = 'generic';
    currentPatientName = '';
    
    // Clear any existing analysis to prevent back button modal
    window.__lastAnalysis = null;
    
    showUploadPage('generic');
    
    // Update upload page title based on analysis type
    const uploadTitle = document.querySelector('#upload-page .upload-header h1');
    if (uploadTitle) {
        uploadTitle.textContent = analysisType === 'periapical' ? 'Periapical X-ray Analysis' : 'Intraoral X-ray Analysis';
    }
}

// Periapical Analysis Functions
function handlePeriapicalAnalysis(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const firstname = formData.get('firstname');
    const lastname = formData.get('lastname');
    const patientData = {
        firstname: firstname,
        lastname: lastname,
        age: formData.get('age'),
        gender: formData.get('gender'),
        dob: formData.get('dob'),
        currentDate: formData.get('currentDate')
    };
    
    console.log('Periapical analysis patient data:', patientData);
    
    currentPeriapicalPatient = patientData;
    currentPatientName = `${firstname} ${lastname}`;
    
    isPeriapicalMode = true;
    currentAnalysisType = 'periapical';
    analysisContext = 'fromAddPatient';
    
    showUploadPage();
    
    const uploadTitle = document.querySelector('#upload-page .upload-header h1');
    if (uploadTitle) {
        uploadTitle.textContent = 'Periapical Analysis';
    }
    
    showSuccessMessage(`Patient ${currentPatientName} registered. Please upload X-ray image.`);
}

// Diagnosis chart
function createDiagnosisChart() {
    const canvas = document.getElementById('diagnosisChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const diagnosisCounts = {
        'healthy': 0,
        'gingivitis': 0,
        'plaque': 0,
        'periodontitis': 0
    };
    
    patientRecords.forEach(patient => {
        const diagnosis = (patient.diagnosis || '').toLowerCase();
        const diagnoses = diagnosis.split(',').map(d => d.trim());
        
        diagnoses.forEach(diag => {
            if (diag.includes('healthy')) diagnosisCounts.healthy++;
            if (diag.includes('gingivitis')) diagnosisCounts.gingivitis++;
            if (diag.includes('plaque') || diag.includes('tartar') || diag.includes('calculus')) diagnosisCounts.plaque++;
            if (diag.includes('periodontitis')) diagnosisCounts.periodontitis++;
        });
    });
    
    const total = Object.values(diagnosisCounts).reduce((a, b) => a + b, 0);
    
    if (total === 0) {
        drawEmptyPiePlaceholder(ctx, canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) / 2 - 40);
        return;
    }
    
    const data = {
        labels: ['Healthy Gums', 'Gingivitis', 'Plaque/Tartar', 'Periodontitis'],
        datasets: [{
            data: [diagnosisCounts.healthy, diagnosisCounts.gingivitis, diagnosisCounts.plaque, diagnosisCounts.periodontitis],
            backgroundColor: ['#28a745', '#dc3545', '#fd7e14', '#8b5cf6'],
            borderWidth: 0,
            cutout: '60%'
        }]
    };
    drawPieChartWithLegend(ctx, data, canvas);
}

function drawPieChartWithLegend(ctx, data, canvas) {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2 - 20;
    const radius = Math.min(canvas.width, canvas.height) / 2 - 80;
    
    const total = data.datasets[0].data.reduce((sum, value) => sum + value, 0);
    let currentAngle = -Math.PI / 2;
    
    data.datasets[0].data.forEach((value, index) => {
        const sliceAngle = (value / total) * 2 * Math.PI;
        
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + sliceAngle);
        ctx.closePath();
        ctx.fillStyle = data.datasets[0].backgroundColor[index];
        ctx.fill();
        
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        
        currentAngle += sliceAngle;
    });
    
    const legendY = centerY + radius + 40;
    const legendItemWidth = canvas.width / 2;
    const legendItemHeight = 20;
    
    data.labels.forEach((label, index) => {
        const value = data.datasets[0].data[index];
        const percentage = ((value / total) * 100).toFixed(1) + '%';
        
        const col = index % 2;
        const row = Math.floor(index / 2);
        const x = col * legendItemWidth + 20;
        const y = legendY + row * legendItemHeight;
        
        ctx.fillStyle = data.datasets[0].backgroundColor[index];
        ctx.fillRect(x, y - 10, 15, 15);
        
        ctx.fillStyle = '#333';
        ctx.font = '13px Arial';
        ctx.textAlign = 'left';
        ctx.fillText(`${label}: ${percentage}`, x + 20, y + 2);
    });
}

function drawEmptyPiePlaceholder(ctx, centerX, centerY, radius) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    ctx.fillStyle = '#f8f9fa';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#e9ecef';
    ctx.stroke();
    
    ctx.fillStyle = '#666';
    ctx.font = '14px Segoe UI, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('No data', centerX, centerY);
}

// Populate year dropdown with available years from patient records
function populateYearFilter() {
    const yearSelect = document.getElementById('filter-year');
    if (!yearSelect) return;
    
    const years = new Set();
    patientRecords.forEach(rec => {
        if (rec.currentDate || rec.date) {
            const date = rec.currentDate || rec.date;
            const year = date.split('-')[0];
            if (year) years.add(year);
        }
    });
    
    const sortedYears = Array.from(years).sort((a, b) => b - a);
    yearSelect.innerHTML = '<option value="">All</option>';
    
    sortedYears.forEach(year => {
        const option = document.createElement('option');
        option.value = year;
        option.textContent = year;
        yearSelect.appendChild(option);
    });
}

// Filter compare page by selected year, month, day
function filterCompareByDate() {
    const yearInput = document.getElementById('filter-year');
    const monthInput = document.getElementById('filter-month');
    const dayInput = document.getElementById('filter-day');
    
    if (!yearInput || !monthInput || !dayInput) return;
    
    const selectedYear = yearInput.value;
    const selectedMonth = monthInput.value ? monthInput.value.padStart(2, '0') : '';
    const selectedDay = dayInput.value ? dayInput.value.padStart(2, '0') : '';
    
    const rec = patientRecords.find(r => r.id === currentCompareRecordId);
    if (!rec) return;
    
    let filteredComparisons = rec.comparisons || [];
    
    if (selectedYear || selectedMonth || selectedDay) {
        filteredComparisons = filteredComparisons.filter(comp => {
            if (comp.dateCompared && (selectedYear || selectedMonth || selectedDay)) {
                const [year, month, day] = comp.dateCompared.split('-');
                
                if (selectedYear && year !== selectedYear) return false;
                if (selectedMonth && month !== selectedMonth) return false;
                if (selectedDay && day !== selectedDay) return false;
            }
            
            return true;
        });
    }
    
    savedComparisons = [...filteredComparisons];
    comparisonCardCounter = 0;
    
    restoreSavedComparisons();
    
    console.log(`Filtered to ${filteredComparisons.length} comparisons (year: ${selectedYear || 'all'}, month: ${selectedMonth || 'all'}, day: ${selectedDay || 'all'})`);
}
