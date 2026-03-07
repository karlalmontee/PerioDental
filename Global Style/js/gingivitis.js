/**
 * gingivitis.js - Gingivitis Workflow & Periapical Analysis
 * Handles gingivitis detection modal, periapical upload/analysis, combined analysis,
 * and all periapical-related back navigation
 */

// Show gingivitis warning modal
function showGingivitisModal() {
    const modal = document.getElementById('gingivitis-warning-modal');
    if (modal) {
        modal.style.display = 'flex';
        console.log('✅ Gingivitis modal displayed');
    }
}

function closeGingivitisModal() {
    const modal = document.getElementById('gingivitis-warning-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Cancel gingivitis workflow
function cancelGingivitisWorkflow() {
    closeGingivitisModal();
    gingivitisWorkflowActive = false;
    console.log('Gingivitis workflow cancelled - user can add intraoral analysis without periapical');
    
    // Show Periapical Analysis button
    const periapicalBtn = document.getElementById('periapical-analysis-btn');
    if (periapicalBtn) {
        periapicalBtn.style.display = 'block';
    }
}

// Proceed to periapical upload
function proceedToPeriapicalUpload() {
    closeGingivitisModal();
    
    // Hide Periapical Analysis button after clicking
    const periapicalBtn = document.getElementById('periapical-analysis-btn');
    if (periapicalBtn) {
        periapicalBtn.style.display = 'none';
    }
    
    if (window.__lastAnalysis) {
        intraoral_analysis = { ...window.__lastAnalysis };
        console.log('Stored intraoral analysis:', intraoral_analysis);
    }
    
    currentPatientData = {
        firstName: document.getElementById('ap-firstname')?.value?.trim() || '',
        lastName: document.getElementById('ap-lastname')?.value?.trim() || '',
        age: document.getElementById('ap-age')?.value?.trim() || '',
        gender: document.getElementById('ap-gender')?.value || '',
        dob: document.getElementById('ap-dob')?.value?.trim() || '',
        currentDate: document.getElementById('ap-current-date')?.value?.trim() || ''
    };
    
    console.log('Stored patient data:', currentPatientData);
    
    // Set periapical mode flag
    gingivitisWorkflowActive = true;
    currentAnalysisType = 'periapical';
    
    // Reset the upload page for periapical image
    resetUploadAnalysis();
    
    console.log('✅ Switched to periapical upload mode');
}

// Handle periapical back button - show warning
function handlePeriapicalBackButton() {
    const hasAnalysis = periapical_analysis && periapical_analysis.timestamp;
    const periapicalPreviewImg = document.getElementById('periapical-preview-image');
    const hasUploadedImage = periapicalPreviewImg && periapicalPreviewImg.src && periapicalPreviewImg.src !== '';
    
    if (gingivitisWorkflowActive && intraoral_analysis) {
        console.log('🔙 Back from periapical upload (gingivitis workflow) - returning to gingivitis detection');
        closePeriapicalUpload();
        return;
    }
    
    if (hasAnalysis || hasUploadedImage) {
        const modal = document.getElementById('back-confirmation-modal');
        if (modal) {
            modal.style.display = 'flex';
            window.__periapicalBackPending = true;
        }
    } else {
        closePeriapicalUpload();
    }
}

// Close periapical upload
function closePeriapicalUpload() {
    currentAnalysisType = 'intraoral';
    periapical_analysis = null;
    
    if (analysisContext === 'fromAddPatient' && !gingivitisWorkflowActive) {
        console.log('🔙 Closing periapical from Add Patient (direct) - going back to Add Patient form');
        gingivitisWorkflowActive = false;
        resetPeriapicalUpload();
        performBackNavigation();
        return;
    }
    
    // FORCE hide ALL pages first
    const allPages = document.querySelectorAll('.page');
    allPages.forEach(page => {
        page.classList.remove('active');
        page.style.display = 'none';
    });
    
    // Show ONLY upload page
    const uploadPage = document.getElementById('upload-page');
    if (uploadPage) {
        uploadPage.classList.add('active');
        uploadPage.style.display = 'flex';
    }
    
    resetPeriapicalUpload();
    
    // Restore intraoral analysis if it exists (only for gingivitis workflow)
    if (intraoral_analysis && gingivitisWorkflowActive) {
        console.log('Restoring gingivitis detection from periapical upload:', intraoral_analysis);
        
        window.__lastAnalysis = { ...intraoral_analysis };
        
        const previewImg = document.getElementById('preview-image');
        const annotatedImg = document.getElementById('annotated-image');
        const previewContainer = document.getElementById('preview-container');
        const uploadBox = document.querySelector('#upload-page .upload-box');
        const analyzeBtn = document.getElementById('analyze-btn');
        const discardBtn = document.getElementById('discard-upload-btn');
        
        if (previewContainer) previewContainer.style.display = 'block';
        if (uploadBox) uploadBox.style.display = 'none';
        if (analyzeBtn) analyzeBtn.style.display = 'none';
        if (discardBtn) discardBtn.style.display = 'block';
        
        if (previewImg && intraoral_analysis.originalUrl) {
            previewImg.src = '';
            setTimeout(() => {
                previewImg.src = intraoral_analysis.originalUrl;
                console.log('✅ Restored preview image:', intraoral_analysis.originalUrl);
            }, 10);
        }
        if (annotatedImg && intraoral_analysis.annotatedUrl) {
            annotatedImg.src = '';
            setTimeout(() => {
                annotatedImg.src = intraoral_analysis.annotatedUrl;
                console.log('✅ Restored annotated image:', intraoral_analysis.annotatedUrl);
            }, 10);
        }
        
        setSideAnalysis({
            imageSrc: intraoral_analysis.annotatedUrl || '',
            diagnosis: intraoral_analysis.diagnosis || '',
            confidence: intraoral_analysis.confidence || '',
            detections: intraoral_analysis.detections || []
        });
        
        const periapicalBtnEl = document.getElementById('periapical-analysis-btn');
        if (periapicalBtnEl) {
            periapicalBtnEl.style.display = 'block';
        }
        
        console.log('✅ Returned to gingivitis detection with images and Periapical Analysis button visible');
    }
    
    window.__periapicalBackPending = false;
}

// Reset periapical upload section
function resetPeriapicalUpload() {
    const previewContainer = document.getElementById('periapical-preview-container');
    const uploadBox = document.querySelector('#periapical-upload-section .upload-box');
    const fileInput = document.getElementById('periapical-file-input');
    const analyzeBtn = document.getElementById('periapical-analyze-btn');
    const discardBtn = document.getElementById('periapical-discard-btn');
    const sideCard = document.getElementById('periapical-analysis-side-card');
    const resultsContent = document.getElementById('periapical-results-content');
    
    if (previewContainer) previewContainer.style.display = 'none';
    if (uploadBox) uploadBox.style.display = 'block';
    if (fileInput) fileInput.value = '';
    if (analyzeBtn) analyzeBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';
    if (sideCard) sideCard.style.display = 'none';
    if (resultsContent) resultsContent.innerHTML = '';
    
    periapical_analysis = null;
}

// Handle periapical file selection
function handlePeriapicalFileSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(event) {
        const previewContainer = document.getElementById('periapical-preview-container');
        const previewImage = document.getElementById('periapical-preview-image');
        const uploadBox = document.querySelector('#periapical-upload-section .upload-box');
        const analyzeBtn = document.getElementById('periapical-analyze-btn');
        const discardBtn = document.getElementById('periapical-discard-btn');
        
        if (previewImage) previewImage.src = event.target.result;
        if (previewContainer) previewContainer.style.display = 'block';
        if (uploadBox) uploadBox.style.display = 'none';
        if (analyzeBtn) analyzeBtn.style.display = 'inline-block';
        if (discardBtn) discardBtn.style.display = 'inline-block';
    };
    reader.readAsDataURL(file);
}

// Discard periapical upload
function discardPeriapical() {
    resetPeriapicalUpload();
}

// Placeholder camera functions for periapical
function startPeriapicalCamera() {
    showErrorMessage('Camera feature coming soon for periapical X-rays');
}

// Analyze periapical image
async function analyzePeriapical() {
    const imageElement = document.getElementById('periapical-preview-image');
    if (!imageElement || !imageElement.src) {
        showErrorMessage('No image to analyze');
        return;
    }
    
    const analyzeBtn = document.getElementById('periapical-analyze-btn');
    const originalText = analyzeBtn ? analyzeBtn.textContent : 'Analyze';
    
    try {
        if (analyzeBtn) {
            analyzeBtn.textContent = 'Analyzing...';
            analyzeBtn.disabled = true;
        }
        
        const sideCard = document.getElementById('periapical-analysis-side-card');
        const resultsContent = document.getElementById('periapical-results-content');
        
        if (sideCard) sideCard.style.display = 'block';
        if (resultsContent) {
            resultsContent.innerHTML = `
                <div class="finding-columns">
                    <div class="finding-row">
                        <span class="finding-label">Status</span>
                        <span class="finding-value">Analyzing periapical X-ray...</span>
                    </div>
                </div>
            `;
        }
        
        const fetchResp = await fetch(imageElement.src);
        const blob = await fetchResp.blob();
        
        const formData = new FormData();
        formData.append('image', blob, 'periapical.jpg');
        formData.append('source', 'periapical');
        formData.append('analysis_type', 'periapical');
        
        const apiResp = await fetch('http://localhost:5000/analyze', {
            method: 'POST',
            body: formData
        });
        
        if (!apiResp.ok) {
            const errText = await apiResp.text();
            throw new Error('Backend error: ' + errText);
        }
        
        const analysisResult = await apiResp.json();
        console.log('Periapical analysis result:', analysisResult);
        
        if (analysisResult.status !== 'success') {
            throw new Error(analysisResult.message || 'Analysis failed');
        }
        
        const diagnosis = (typeof analysisResult.diagnosis === 'string' && analysisResult.diagnosis.trim().length > 0)
            ? analysisResult.diagnosis.trim()
            : 'N/A';
        
        let confNum = analysisResult.confidence;
        if (typeof confNum === 'string') {
            const parsed = parseFloat(confNum);
            confNum = isNaN(parsed) ? undefined : parsed;
        }
        const confidence = (typeof confNum === 'number')
            ? (confNum * 100).toFixed(1) + '%'
            : 'N/A';
        
        const originalSrc = analysisResult.original_image_url 
            ? absolutizeUrl(analysisResult.original_image_url)
            : imageElement.src;
        
        let annotatedSrc = originalSrc;
        if (analysisResult.annotated_image_url) {
            const baseUrl = absolutizeUrl(analysisResult.annotated_image_url);
            const cacheBust = `cb=${Date.now()}`;
            annotatedSrc = baseUrl + (baseUrl.includes('?') ? '&' : '?') + cacheBust;
        }
        
        periapical_analysis = {
            originalUrl: originalSrc,
            annotatedUrl: annotatedSrc,
            diagnosis,
            confidence,
            timestamp: Date.now(),
            detections: Array.isArray(analysisResult.detections) ? analysisResult.detections : []
        };
        
        console.log('Stored periapical analysis:', periapical_analysis);
        displayPeriapicalResults(periapical_analysis);
        
    } catch (error) {
        console.error('Error analyzing periapical image:', error);
        showErrorMessage('Failed to analyze periapical image: ' + error.message);
        
        const resultsContent = document.getElementById('periapical-results-content');
        if (resultsContent) {
            resultsContent.innerHTML = `
                <div class="finding-columns">
                    <div class="finding-row">
                        <span class="finding-label">Status</span>
                        <span class="finding-value">Analysis failed</span>
                    </div>
                </div>
            `;
        }
    } finally {
        if (analyzeBtn) {
            analyzeBtn.textContent = originalText;
            analyzeBtn.disabled = false;
        }
    }
}

// Display periapical analysis results
function displayPeriapicalResults(analysis) {
    const resultsContent = document.getElementById('periapical-results-content');
    if (!resultsContent) return;
    
    let detectionRows = '';
    if (analysis.detections && analysis.detections.length > 0) {
        const conditionMap = {};
        analysis.detections.forEach(detection => {
            const label = detection.label || 'Unknown';
            const confidence = parseFloat(detection.confidence) || 0;
            
            if (!conditionMap[label] || confidence > conditionMap[label]) {
                conditionMap[label] = confidence;
            }
        });
        
        Object.keys(conditionMap).forEach(label => {
            const detectionConf = (conditionMap[label] * 100).toFixed(1) + '%';
            detectionRows += `
                <div class="finding-row">
                    <span class="finding-label">${label}</span>
                    <span class="finding-value">${detectionConf}</span>
                </div>
            `;
        });
    } else {
        detectionRows = `
            <div class="finding-row">
                <span class="finding-label">${analysis.diagnosis}</span>
                <span class="finding-value">${analysis.confidence}</span>
            </div>
        `;
    }
    
    resultsContent.innerHTML = `
        <div class="side-image">
            <img src="${analysis.annotatedUrl}" alt="Periapical Analysis"/>
        </div>
        <hr class="divider" />
        <div class="finding-columns">
            ${detectionRows}
        </div>
    `;
}

// Add combined analysis (gingivitis + periodontitis) to patient record
async function addCombinedAnalysisToRecord() {
    console.log('=== ADD COMBINED ANALYSIS TO RECORD ===');
    console.log('currentPatientData:', currentPatientData);
    console.log('intraoral_analysis:', intraoral_analysis);
    console.log('periapical_analysis:', periapical_analysis);
    
    try {
        if (!currentPatientData) {
            showErrorMessage('Patient data not found');
            return;
        }
        
        if (!intraoral_analysis || !periapical_analysis) {
            showErrorMessage('Both analyses are required');
            return;
        }
        
        const firstName = currentPatientData.firstName;
        const lastName = currentPatientData.lastName;
        const ageVal = currentPatientData.age;
        const genderVal = currentPatientData.gender;
        const dobVal = currentPatientData.dob;
        const currentDateVal = currentPatientData.currentDate;
        
        const intraoralDetections = intraoral_analysis.detections || [];
        const periapicalDetections = periapical_analysis.detections || [];
        
        // Build combined diagnosis
        const conditionMap = {};
        
        intraoralDetections.forEach(detection => {
            const label = detection.label || 'Unknown';
            const conf = parseFloat(detection.confidence) || 0;
            if (!conditionMap[label] || conf > conditionMap[label]) {
                conditionMap[label] = conf;
            }
        });
        
        periapicalDetections.forEach(detection => {
            const label = detection.label || 'Unknown';
            const conf = parseFloat(detection.confidence) || 0;
            if (!conditionMap[label] || conf > conditionMap[label]) {
                conditionMap[label] = conf;
            }
        });
        
        const uniqueLabels = Object.keys(conditionMap);
        const diagnosis = uniqueLabels.join(', ');
        const confidences = uniqueLabels.map(label => 
            (conditionMap[label] * 100).toFixed(1) + '%'
        );
        const confidence = confidences.join(', ');
        
        const rec = {
            id: 'rec_' + Math.random().toString(36).slice(2),
            firstName,
            lastName,
            age: ageVal ? Number(ageVal) : null,
            gender: genderVal,
            dob: dobVal || null,
            currentDate: currentDateVal,
            diagnosis,
            confidence,
            imageUrl: intraoral_analysis.annotatedUrl || intraoral_analysis.imageUrl || '',
            originalImageUrl: intraoral_analysis.originalUrl || '',
            detections: intraoralDetections,
            comparisons: [],
            analysisType: 'Periodontal'
        };
        
        patientRecords.unshift(rec);
        
        const patientId = await savePatientToDatabase(rec);
        if (patientId) {
            rec.patient_id = patientId;
            rec.id = patientId;
            console.log('✅ Patient saved to database with ID:', patientId);
            
            // Calculate intraoral stats for findings
            let intraoralConditions = 'N/A';
            let intraoralNumDetections = '0';
            let intraoralAvgConf = 'N/A';
            let intraoralHighestConf = 'N/A';
            let intraoralLowestConf = 'N/A';
            
            if (intraoralDetections.length > 0) {
                const uniqueIntraoralLabels = [...new Set(intraoralDetections.map(d => d.label || 'Unknown'))];
                intraoralConditions = uniqueIntraoralLabels.join(', ');
                intraoralNumDetections = intraoralDetections.length.toString();
                
                const confs = intraoralDetections.map(d => parseFloat(d.confidence) * 100);
                intraoralAvgConf = (confs.reduce((a, b) => a + b, 0) / confs.length).toFixed(1) + '%';
                intraoralHighestConf = Math.max(...confs).toFixed(1) + '%';
                intraoralLowestConf = Math.min(...confs).toFixed(1) + '%';
            }
            
            const compareData = {
                selectedImage: {
                    imageUrl: rec.originalImageUrl || rec.imageUrl,
                    patientName: `${firstName} ${lastName}`,
                    date: currentDateVal,
                    age: ageVal ? Number(ageVal) : null
                },
                labeledImage: {
                    imageUrl: rec.imageUrl,
                    detectedConditions: intraoralConditions,
                    numDetections: intraoralNumDetections,
                    avgConfidence: intraoralAvgConf,
                    highestConfidence: intraoralHighestConf,
                    lowestConfidence: intraoralLowestConf,
                    detections: intraoralDetections,
                    analyzedAt: new Date().toISOString()
                },
                compareImages: [],
                periapical: {
                    originalImage: periapical_analysis.originalUrl,
                    labeledImage: periapical_analysis.annotatedUrl,
                    detections: periapicalDetections,
                    analyzedAt: new Date().toISOString()
                }
            };
            
            const findingsId = await saveFindingsToDatabase(patientId, compareData);
            if (findingsId) {
                console.log('✅ Combined findings auto-saved with ID:', findingsId);
            }
            
            renderPatientTable();
        }
        
        logActivity('patient_added', `Added patient with combined analysis: ${firstName} ${lastName}`, `${firstName} ${lastName}`);
        
        // Clean up workflow data
        gingivitisWorkflowActive = false;
        intraoral_analysis = null;
        periapical_analysis = null;
        currentPatientData = null;
        analysisContext = 'generic';
        currentPatientName = '';
        currentAnalysisType = 'intraoral';
        window.__lastAnalysis = null;
        
        resetUploadAnalysis();
        resetPeriapicalUpload();
        
        showSuccessMessage('Patient added with combined analysis');
        showDashboardPage();
        showDashboardSection('patient-list');
        updateDashboardMetrics();
        createDiagnosisChart();
        
    } catch (error) {
        console.error('Error adding combined analysis:', error);
        showErrorMessage('Failed to add patient record: ' + error.message);
    }
}

// Upload back button handler (handles all modes)
function handleUploadBackButton() {
    // Check if we're in periapical mode (gingivitis workflow)
    if (currentAnalysisType === 'periapical' && gingivitisWorkflowActive && intraoral_analysis) {
        console.log('🔙 Back from periapical mode (gingivitis workflow) - returning to gingivitis detection');
        
        currentAnalysisType = 'intraoral';
        periapical_analysis = null;
        window.__lastAnalysis = null;
        
        resetUploadAnalysis();
        
        window.__lastAnalysis = { ...intraoral_analysis };
        
        const previewImg = document.getElementById('preview-image');
        const annotatedImg = document.getElementById('annotated-image');
        const previewContainer = document.getElementById('preview-container');
        const uploadBox = document.querySelector('.upload-box');
        const analyzeBtn = document.getElementById('analyze-btn');
        const discardBtn = document.getElementById('discard-upload-btn');
        
        if (previewContainer) previewContainer.style.display = 'block';
        if (uploadBox) uploadBox.style.display = 'none';
        if (analyzeBtn) analyzeBtn.style.display = 'none';
        if (discardBtn) discardBtn.style.display = 'block';
        
        if (previewImg && intraoral_analysis.originalUrl) {
            previewImg.src = intraoral_analysis.originalUrl;
        }
        if (annotatedImg && intraoral_analysis.annotatedUrl) {
            annotatedImg.src = intraoral_analysis.annotatedUrl;
        }
        
        setSideAnalysis({
            imageSrc: intraoral_analysis.annotatedUrl || '',
            diagnosis: intraoral_analysis.diagnosis || '',
            confidence: intraoral_analysis.confidence || '',
            detections: intraoral_analysis.detections || []
        });
        
        const periapicalBtn = document.getElementById('periapical-analysis-btn');
        if (periapicalBtn) {
            periapicalBtn.style.display = 'block';
        }
        
        console.log('✅ Returned to gingivitis detection');
        return;
    }
    
    // Check if we're in intraoral mode with analysis (gingivitis detection results)
    if (currentAnalysisType === 'intraoral' && analysisContext === 'fromAddPatient') {
        const hasAnalysis = window.__lastAnalysis && window.__lastAnalysis.timestamp;
        const previewImg = document.getElementById('preview-image');
        const hasUploadedImage = previewImg && previewImg.src && previewImg.src !== '';
        
        if (hasAnalysis || hasUploadedImage) {
            showBackConfirmationModal();
            window.__fromIntraoralMode = true;
            return;
        }
    }
    
    // For Quick Analysis (generic mode), always go back directly
    if (analysisContext === 'generic') {
        performBackNavigation();
        return;
    }
    
    // Check if there's an ongoing analysis OR uploaded image
    const hasAnalysis = window.__lastAnalysis && window.__lastAnalysis.timestamp;
    const previewImg = document.getElementById('preview-image');
    const hasUploadedImage = previewImg && previewImg.src && previewImg.src !== '';
    
    if (hasAnalysis || hasUploadedImage) {
        showBackConfirmationModal();
    } else {
        performBackNavigation();
    }
}

// Show back confirmation modal
function showBackConfirmationModal() {
    const modal = document.getElementById('back-confirmation-modal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

// Close back confirmation modal
function closeBackConfirmationModal() {
    const modal = document.getElementById('back-confirmation-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Confirm back navigation
function confirmBackNavigation() {
    closeBackConfirmationModal();
    
    // Check if this is from intraoral mode (gingivitis detection)
    if (window.__fromIntraoralMode) {
        window.__fromIntraoralMode = false;
        console.log('🔙 Back from intraoral (gingivitis) - going back to Add Patient form');
        
        window.__lastAnalysis = null;
        intraoral_analysis = null;
        periapical_analysis = null;
        gingivitisWorkflowActive = false;
        currentAnalysisType = 'intraoral';
        
        resetUploadAnalysis();
        performBackNavigation();
        return;
    }
    
    // Check if this is from periapical results back button
    if (window.__periapicalBackPending) {
        window.__periapicalBackPending = false;
        
        // Check if this is from Add Patient workflow with periapical selected (no gingivitis workflow)
        if (analysisContext === 'fromAddPatient' && !gingivitisWorkflowActive && currentAnalysisType === 'periapical') {
            periapical_analysis = null;
            window.__lastAnalysis = null;
            resetUploadAnalysis();
            performBackNavigation();
            return;
        }
        
        // Return to intraoral analysis (gingivitis workflow)
        if (intraoral_analysis && gingivitisWorkflowActive) {
            console.log('Returning to gingivitis detection from periapical results:', intraoral_analysis);
            
            currentAnalysisType = 'intraoral';
            periapical_analysis = null;
            
            const allPages = document.querySelectorAll('.page');
            allPages.forEach(page => {
                page.classList.remove('active');
                page.style.display = 'none';
            });
            
            const uploadPage = document.getElementById('upload-page');
            if (uploadPage) {
                uploadPage.classList.add('active');
                uploadPage.style.display = 'flex';
            }
            
            resetPeriapicalUpload();
            
            window.__lastAnalysis = { ...intraoral_analysis };
            
            const previewImg = document.getElementById('preview-image');
            const annotatedImg = document.getElementById('annotated-image');
            const previewContainer = document.getElementById('preview-container');
            const uploadBox = document.querySelector('#upload-page .upload-box');
            const analyzeBtn = document.getElementById('analyze-btn');
            const discardBtn = document.getElementById('discard-upload-btn');
            
            if (previewContainer) previewContainer.style.display = 'block';
            if (uploadBox) uploadBox.style.display = 'none';
            if (analyzeBtn) analyzeBtn.style.display = 'none';
            if (discardBtn) discardBtn.style.display = 'block';
            
            if (previewImg && intraoral_analysis.originalUrl) {
                previewImg.src = '';
                setTimeout(() => { previewImg.src = intraoral_analysis.originalUrl; }, 10);
            }
            if (annotatedImg && intraoral_analysis.annotatedUrl) {
                annotatedImg.src = '';
                setTimeout(() => { annotatedImg.src = intraoral_analysis.annotatedUrl; }, 10);
            }
            
            setSideAnalysis({
                imageSrc: intraoral_analysis.annotatedUrl || '',
                diagnosis: intraoral_analysis.diagnosis || '',
                confidence: intraoral_analysis.confidence || '',
                detections: intraoral_analysis.detections || []
            });
            
            const periapicalBtn = document.getElementById('periapical-analysis-btn');
            if (periapicalBtn) {
                periapicalBtn.style.display = 'block';
            }
        }
        return;
    }
    
    // Check if this is from periapical mode
    if (window.__fromPeriapicalMode) {
        window.__fromPeriapicalMode = false;
        
        if (intraoral_analysis && gingivitisWorkflowActive) {
            currentAnalysisType = 'intraoral';
            
            window.__lastAnalysis = { ...intraoral_analysis };
            
            const previewImg = document.getElementById('preview-image');
            const annotatedImg = document.getElementById('annotated-image');
            const previewContainer = document.getElementById('preview-container');
            const uploadBox = document.querySelector('.upload-box');
            const analyzeBtn = document.getElementById('analyze-btn');
            const discardBtn = document.getElementById('discard-upload-btn');
            
            if (previewContainer) previewContainer.style.display = 'block';
            if (uploadBox) uploadBox.style.display = 'none';
            if (analyzeBtn) analyzeBtn.style.display = 'none';
            if (discardBtn) discardBtn.style.display = 'block';
            
            if (previewImg && intraoral_analysis.originalUrl) {
                previewImg.src = intraoral_analysis.originalUrl;
            }
            if (annotatedImg && intraoral_analysis.annotatedUrl) {
                annotatedImg.src = intraoral_analysis.annotatedUrl;
            }
            
            setSideAnalysis({
                imageSrc: intraoral_analysis.annotatedUrl || '',
                diagnosis: intraoral_analysis.diagnosis || '',
                confidence: intraoral_analysis.confidence || '',
                detections: intraoral_analysis.detections || []
            });
            
            const periapicalBtn = document.getElementById('periapical-analysis-btn');
            if (periapicalBtn) {
                periapicalBtn.style.display = 'block';
            }
        }
        return;
    }
    
    performBackNavigation();
}

console.log('✅ Gingivitis workflow initialized');
