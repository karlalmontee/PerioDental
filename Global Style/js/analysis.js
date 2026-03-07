/**
 * analysis.js - Image Analysis Functions
 * Handles image upload, analysis, side card display, and upload page UI
 */

// Reset upload/analysis state
function resetUploadAnalysis() {
    try {
        // Reset classification error flag
        hasClassificationError = false;
        
        const sideCard = document.getElementById('analysis-side-card');
        const sideFindings = document.getElementById('side-findings-content');
        if (sideCard) sideCard.style.display = 'none';
        if (sideFindings) sideFindings.innerHTML = '';
        const nameLine = document.getElementById('patient-name-line');
        const nameText = document.getElementById('patient-name-text');
        if (nameLine) nameLine.style.display = 'none';
        if (nameText) nameText.textContent = '';
        const previewContainer = document.getElementById('preview-container');
        const uploadBox = document.querySelector('.upload-box');
        const fileInput = document.getElementById('file-input');
        const analyzeBtn = document.getElementById('analyze-btn');
        const discardBtn = document.getElementById('discard-upload-btn');
        if (previewContainer) previewContainer.style.display = 'none';
        if (uploadBox) uploadBox.style.display = 'block';
        if (fileInput) fileInput.value = '';
        if (analyzeBtn) analyzeBtn.style.display = 'none';
        if (discardBtn) discardBtn.style.display = 'none';

        resetCameraState();
    } catch (e) {
        console.warn('resetUploadAnalysis warning:', e);
    }
}

// Drag and drop functionality
function setupDragAndDrop() {
    const uploadBox = document.querySelector('.upload-box');
    
    uploadBox.addEventListener('dragover', function(e) {
        e.preventDefault();
        uploadBox.style.borderColor = '#5F9EA0';
        uploadBox.style.background = 'rgba(135, 206, 235, 0.3)';
    });
    
    uploadBox.addEventListener('dragleave', function(e) {
        e.preventDefault();
        uploadBox.style.borderColor = '#87CEEB';
        uploadBox.style.background = 'rgba(135, 206, 235, 0.1)';
    });
    
    uploadBox.addEventListener('drop', function(e) {
        e.preventDefault();
        uploadBox.style.borderColor = '#87CEEB';
        uploadBox.style.background = 'rgba(135, 206, 235, 0.1)';
        
        // Only handle drop when on upload page to avoid cross-flow leaks
        if (!document.getElementById('upload-page').classList.contains('active')) return;
        const files = e.dataTransfer.files;
        if (files.length > 0 && files[0].type.startsWith('image/')) {
            const file = files[0];
            const reader = new FileReader();
            reader.onload = function(e) {
                document.getElementById('preview-image').src = e.target.result;
                document.getElementById('preview-container').style.display = 'block';
                document.querySelector('.upload-box').style.display = 'none';
            };
            reader.readAsDataURL(file);
        }
    });
}

// File upload handling
function handleFileSelect(e) {
    // Only handle file input if upload page is active
    if (!document.getElementById('upload-page').classList.contains('active')) return;
    const file = e.target.files[0];
    if (file) {
        // Reset classification error flag when new file is selected
        hasClassificationError = false;
        
        const reader = new FileReader();
        reader.onload = function(e) {
            const previewImage = document.getElementById('preview-image');
            const previewContainer = document.getElementById('preview-container');
            const discardBtn = document.getElementById('discard-upload-btn');
            const analyzeBtn = document.getElementById('analyze-btn');
            const uploadBox = document.querySelector('.upload-box');
            
            previewImage.src = e.target.result;
            previewContainer.style.display = 'block';
            uploadBox.style.display = 'none';
            discardBtn.style.display = 'inline-block';
            analyzeBtn.style.display = 'inline-block';
        };
        reader.readAsDataURL(file);
    }
}

// Discard upload functionality
function discardUpload() {
    const previewContainer = document.getElementById('preview-container');
    const discardBtn = document.getElementById('discard-upload-btn');
    const analyzeBtn = document.getElementById('analyze-btn');
    const analysisResults = document.getElementById('analysis-results');
    const fileInput = document.getElementById('file-input');
    const uploadBox = document.querySelector('.upload-box');
    
    // Reset classification error flag
    hasClassificationError = false;
    
    // Re-enable the "Add to Patient Record" button
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) {
        addToRecordBtn.disabled = false;
        addToRecordBtn.style.opacity = '1';
        addToRecordBtn.style.cursor = 'pointer';
        addToRecordBtn.title = '';
    }
    
    // Re-enable the "Save to History" button for patients
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) {
        saveToHistoryBtn.disabled = false;
        saveToHistoryBtn.style.opacity = '1';
        saveToHistoryBtn.style.cursor = 'pointer';
        saveToHistoryBtn.title = '';
    }
    
    // Hide preview and buttons
    previewContainer.style.display = 'none';
    discardBtn.style.display = 'none';
    analyzeBtn.style.display = 'none';
    
    // Show upload box again
    uploadBox.style.display = 'block';
    
    // Hide analysis results if shown
    if (analysisResults) {
        analysisResults.style.display = 'none';
        analysisResults.classList.remove('show');
    }
    
    // Clear file input
    fileInput.value = '';

    // Hide side analysis card if visible
    const sideCard = document.getElementById('analysis-side-card');
    if (sideCard) sideCard.style.display = 'none';
    
    // Clear AI recommendation
    if (typeof hideAIRecommendation === 'function') {
        hideAIRecommendation('ai-recommendation-container');
    }
}

// Discard uploaded image
function discardUploadedImage() {
    const previewContainer = document.getElementById('preview-container');
    const uploadBox = document.querySelector('.upload-box');
    const fileInput = document.getElementById('file-input');
    
    // Reset classification error flag
    hasClassificationError = false;
    
    // Re-enable the "Add to Patient Record" button
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) {
        addToRecordBtn.disabled = false;
        addToRecordBtn.style.opacity = '1';
        addToRecordBtn.style.cursor = 'pointer';
        addToRecordBtn.title = '';
    }
    
    // Re-enable the "Save to History" button for patients
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) {
        saveToHistoryBtn.disabled = false;
        saveToHistoryBtn.style.opacity = '1';
        saveToHistoryBtn.style.cursor = 'pointer';
        saveToHistoryBtn.title = '';
    }
    
    // Clear the file input
    fileInput.value = '';
    
    // Hide preview and show upload box
    previewContainer.style.display = 'none';
    uploadBox.style.display = 'block';
    
    // Clear the preview image
    document.getElementById('preview-image').src = '';

    // Reset side analysis height when cleared
    const sideCard = document.getElementById('analysis-side-card');
    if (sideCard) {
        sideCard.style.minHeight = '';
        sideCard.style.height = '';
    }
}

// Image analysis functions
async function analyzeImage() {
    const imageElement = document.getElementById('preview-image');
    if (imageElement.src) {
        // Clear old AI recommendation before starting new analysis
        if (typeof hideAIRecommendation === 'function') {
            hideAIRecommendation('ai-recommendation-container');
        }
        
        ensureSideCardVisible();
        const imgSrc = imageElement.src;
        setSideAnalysis({ loading: true, message: 'Analyzing image... Please wait.' });
        await sendImageToBackend(imgSrc, 'upload');
    }
}

// Analyze the captured camera image
function analyzeCameraImage() {
    const imageElement = document.getElementById('captured-image');
    if (imageElement && imageElement.src) {
        if (typeof hideAIRecommendation === 'function') {
            hideAIRecommendation('ai-recommendation-container');
        }
        
        ensureSideCardVisible();
        const imgSrc = capturedImageData || imageElement.src;
        setSideAnalysis({ loading: true, message: 'Analyzing image... Please wait.' });
        sendImageToBackend(imgSrc, 'camera');
    }
}

function showAnalysisResults() {
    const analysisResults = document.getElementById('analysis-results');
    if (!analysisResults) return;
    analysisResults.style.display = 'flex';
    setTimeout(() => {
        analysisResults.classList.add('show');
    }, 10);
}

// Populate the left-side analysis card with structured content
function setSideAnalysis({ imageSrc, diagnosis, confidence, detections = [], loading = false, message = '' }) {
    const sideCard = document.getElementById('analysis-side-card');
    const sideFindings = document.getElementById('side-findings-content');
    if (!sideCard || !sideFindings) return;

    // Update patient name line when available
    const nameLine = document.getElementById('patient-name-line');
    const nameText = document.getElementById('patient-name-text');
    if (nameLine && nameText) {
        if (analysisContext === 'fromAddPatient' && currentPatientName && currentPatientName.trim().length > 0) {
            nameText.textContent = currentPatientName;
            nameLine.style.display = 'block';
        } else {
            nameLine.style.display = 'none';
            nameText.textContent = '';
        }
    }
    
    // Hide buttons initially
    const resultsActions = document.querySelector('#analysis-side-card .results-actions');
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    const periapicalBtn = document.getElementById('periapical-analysis-btn');
    
    if (periapicalBtn) {
        periapicalBtn.style.display = 'none';
    }

    if (loading) {
        if (resultsActions) {
            resultsActions.style.display = 'none';
        }
        
        sideFindings.innerHTML = `
            <div class=\"finding-columns\">
                <div class=\"finding-row\"><span class=\"finding-label\">Status</span><span class=\"finding-value\">${message || 'Analyzing...'}</span></div>
            </div>
        `;
        sideCard.style.display = 'block';
        syncAnalysisCardHeight();
        return;
    }
    
    const hasImage = Boolean(imageSrc);
    const diag = diagnosis ?? '';
    const conf = confidence ?? '';
    
    // Build detection table rows - group by unique conditions
    let detectionRows = '';
    if (detections && detections.length > 0) {
        const conditionMap = {};
        detections.forEach(detection => {
            const label = detection.label || 'Unknown';
            const confidence = parseFloat(detection.confidence) || 0;
            
            if (!conditionMap[label] || confidence > conditionMap[label]) {
                conditionMap[label] = confidence;
            }
        });
        
        Object.keys(conditionMap).forEach(label => {
            const detectionConf = (conditionMap[label] * 100).toFixed(1) + '%';
            detectionRows += `
                <div class=\"detection-row\">
                    <span class=\"detection-label\">${label}</span>
                    <span class=\"detection-confidence\">${detectionConf}</span>
                </div>
            `;
        });
    } else {
        detectionRows = `
            <div class=\"detection-row\">
                <span class=\"detection-label\">${diag}</span>
                <span class=\"detection-confidence\">${conf}</span>
            </div>
        `;
    }

    // If there's an error message, display it prominently
    if (message && (diagnosis === 'N/A' || !diagnosis)) {
        sideFindings.innerHTML = `
            <hr class=\"divider\" />
            ${hasImage ? `<div class=\"side-image\"><img src=\"${imageSrc}\" alt=\"Selected Image\"/></div>` : ''}
            <hr class=\"divider\" />
            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 60px 20px; min-height: 200px;">
                <div style="color: #dc3545; font-size: 18px; font-weight: 600; text-align: center; margin-bottom: 10px;">
                    ${message}
                </div>
            </div>
        `;
    } else {
        sideFindings.innerHTML = `
            <hr class=\"divider\" />
            ${hasImage ? `<div class=\"side-image\"><img src=\"${imageSrc}\" alt=\"Selected Image\"/></div>` : ''}
            <hr class=\"divider\" />
            <div class=\"detection-table\">
                <div class=\"detection-header\">
                    <span class=\"header-label\">Detected Diagnosis</span>
                    <span class=\"header-confidence\">Confidence</span>
                </div>
                ${detectionRows}
            </div>
        `;
    }
    sideCard.style.display = 'block';
    
    // Show buttons AFTER results are displayed
    if (resultsActions) {
        const shouldShow = (analysisContext === 'fromAddPatient' || isPeriapicalMode || analysisContext === 'fromComparePage' || currentUserRole === 'patient');
        console.log('=== BUTTON VISIBILITY (After Results) ===');
        console.log('analysisContext:', analysisContext);
        console.log('isPeriapicalMode:', isPeriapicalMode);
        console.log('currentUserRole:', currentUserRole);
        console.log('Should show button:', shouldShow);
        resultsActions.style.display = shouldShow ? 'flex' : 'none';
        
        // Handle patient vs dentist buttons
        const saveToHistoryBtn = document.getElementById('save-to-history-btn');
        
        if (currentUserRole === 'patient') {
            if (addToRecordBtn) {
                addToRecordBtn.style.display = 'none';
            }
            if (saveToHistoryBtn) {
                saveToHistoryBtn.style.display = 'inline-block';
            }
        } else {
            if (saveToHistoryBtn) {
                saveToHistoryBtn.style.display = 'none';
            }
            if (addToRecordBtn) {
                addToRecordBtn.style.display = 'inline-block';
                if (analysisContext === 'fromComparePage') {
                    addToRecordBtn.textContent = 'Store to Comparison Page';
                    console.log('✅ Changed button text to "Store to Comparison Page"');
                } else {
                    addToRecordBtn.textContent = 'Add to Patient Record';
                }
            }
        }
    }
    
    syncAnalysisCardHeight();
}

// Helper: synchronize analysis side card height to match main upload container
function syncAnalysisCardHeight() {
    const main = document.querySelector('.upload-content');
    const side = document.getElementById('analysis-side-card');
    if (!main || !side) return;
    const h = main.offsetHeight;
    if (h && h > 0) {
        side.style.minHeight = h + 'px';
        side.style.height = h + 'px';
    }
}

// Ensure right-side analysis card is visible and scrolled into view
function ensureSideCardVisible() {
    const sideCard = document.getElementById('analysis-side-card');
    if (!sideCard) return;
    sideCard.style.display = 'block';
    syncAnalysisCardHeight();
    try {
        sideCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    } catch (e) { /* noop */ }
}

async function sendImageToBackend(imageData, source) {
    const analyzeBtn = source === 'upload'
        ? document.getElementById('analyze-btn')
        : document.getElementById('analyze-camera-btn');
    const originalText = analyzeBtn.textContent;
    try {
        analyzeBtn.textContent = 'Analyzing...';
        analyzeBtn.disabled = true;

        const fetchResp = await fetch(imageData);
        const blob = await fetchResp.blob();

        const formData = new FormData();
        formData.append('image', blob, 'image.jpg');
        formData.append('source', source);
        formData.append('analysis_type', currentAnalysisType);

        const apiResp = await fetch('http://localhost:5000/analyze', {
            method: 'POST',
            body: formData
        });

        if (!apiResp.ok) {
            const errText = await apiResp.text();
            let errorData;
            try {
                errorData = JSON.parse(errText);
            } catch {
                errorData = { message: errText };
            }
            
            console.log('Error from backend:', errorData);
            
            const errorMessage = errorData.error || errorData.message || '';
            if (errorMessage) {
                hasClassificationError = true;
                const addToRecordBtn = document.getElementById('add-to-record-btn');
                if (addToRecordBtn) {
                    addToRecordBtn.disabled = true;
                    addToRecordBtn.style.opacity = '0.5';
                    addToRecordBtn.style.cursor = 'not-allowed';
                }
                
                showClassificationWarningModal(errorMessage);
                
                setSideAnalysis({ 
                    imageSrc: source === 'upload' ? (document.getElementById('preview-image')?.src || '') : (document.getElementById('captured-image')?.src || ''),
                    diagnosis: 'N/A', 
                    confidence: 'N/A', 
                    loading: false, 
                    message: errorMessage 
                });
                return;
            }
            
            throw new Error('Backend error: ' + errText);
        }
        const analysisResult = await apiResp.json();
        updateAnalysisUI(analysisResult, source);
    } catch (error) {
        console.error('Error analyzing image:', error);
        const imgSrc = source === 'upload'
            ? (document.getElementById('preview-image')?.src || '')
            : (document.getElementById('captured-image')?.src || '');
        setSideAnalysis({ imageSrc: imgSrc, diagnosis: 'N/A', confidence: 'N/A', loading: false, message: 'Backend not available' });
    } finally {
        analyzeBtn.textContent = originalText;
        analyzeBtn.disabled = false;
    }
}

function updateAnalysisUI(result, source) {
    console.log('Analysis result from backend:', result);
    console.log('Analysis result received:', result);
    console.log('Detections:', result.detections);
    console.log('Diagnosis:', result.diagnosis);
    console.log('Confidence:', result.confidence);
    console.log('Analysis Type:', result.analysis_type);
    
    if (result.status !== 'success') {
        alert(result.message || 'Analysis failed');
        return;
    }
    
    // Reset classification error flag on successful analysis
    hasClassificationError = false;
    
    // Re-enable the "Add to Patient Record" button on successful analysis
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) {
        addToRecordBtn.disabled = false;
        addToRecordBtn.style.opacity = '1';
        addToRecordBtn.style.cursor = 'pointer';
        addToRecordBtn.title = '';
    }
    
    // Re-enable the "Save to History" button for patients on successful analysis
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) {
        saveToHistoryBtn.disabled = false;
        saveToHistoryBtn.style.opacity = '1';
        saveToHistoryBtn.style.cursor = 'pointer';
        saveToHistoryBtn.title = '';
    }
    
    if (result.analysis_type) {
        console.log(`✓ Analysis completed using ${result.analysis_type} model`);
        console.log(`Image validated and matches selected analysis type: ${result.analysis_type}`);
    }
    
    const diagnosis = (typeof result.diagnosis === 'string' && result.diagnosis.trim().length > 0)
        ? result.diagnosis.trim()
        : 'N/A';

    let confNum = result.confidence;
    if (typeof confNum === 'string') {
        const parsed = parseFloat(confNum);
        confNum = isNaN(parsed) ? undefined : parsed;
    }
    const confidence = (typeof confNum === 'number')
        ? (confNum * 100).toFixed(1) + '%'
        : 'N/A';

    const originalSrc = result.original_image_url 
        ? absolutizeUrl(result.original_image_url)
        : (source === 'upload'
            ? (document.getElementById('preview-image')?.src || '')
            : (document.getElementById('captured-image')?.src || ''));

    let annotatedSrc = originalSrc;
    if (result.annotated_image_url) {
        const baseUrl = absolutizeUrl(result.annotated_image_url);
        const cacheBust = `cb=${Date.now()}`;
        annotatedSrc = baseUrl + (baseUrl.includes('?') ? '&' : '?') + cacheBust;
    }

    // Stash latest analysis for potential save/compare
    window.__lastAnalysis = {
        originalUrl: originalSrc,
        annotatedUrl: annotatedSrc,
        diagnosis,
        confidence,
        timestamp: Date.now(),
        context: analysisContext,
        detections: Array.isArray(result.detections) ? result.detections : []
    };

    // Log activity
    const patientInfo = currentPatientName ? ` for ${currentPatientName}` : '';
    logActivity('analysis', `Completed analysis${patientInfo}: ${diagnosis}`, currentPatientName || null);

    setSideAnalysis({ imageSrc: annotatedSrc, diagnosis, confidence, detections: Array.isArray(result.detections) ? result.detections : [] });
    
    // Generate AI recommendation after displaying analysis results
    if (result.detections && result.detections.length > 0) {
        if (typeof handleAIRecommendation === 'function') {
            handleAIRecommendation(result.detections, result.analysis_type || currentAnalysisType);
        }
    }
    
    // If in periapical mode (gingivitis workflow), store periapical analysis
    if (gingivitisWorkflowActive && currentAnalysisType === 'periapical') {
        periapical_analysis = {
            originalUrl: originalSrc,
            annotatedUrl: annotatedSrc,
            diagnosis,
            confidence,
            timestamp: Date.now(),
            detections: Array.isArray(result.detections) ? result.detections : []
        };
        console.log('✅ Stored periapical analysis:', periapical_analysis);
        return;
    }
    
    // Check for gingivitis in Add Patient workflow (only for intraoral images)
    console.log('📊 Checking for gingivitis:', {
        analysisContext: analysisContext,
        isFromAddPatient: analysisContext === 'fromAddPatient',
        hasDetections: !!result.detections,
        detections: result.detections
    });
    
    if (analysisContext === 'fromAddPatient' && result.detections && currentAnalysisType === 'intraoral') {
        if (hasGingivitis(result.detections)) {
            console.log('🚨 Gingivitis detected! Showing modal...');
            setTimeout(() => {
                showGingivitisModal();
            }, 500);
        } else {
            console.log('ℹ️ No gingivitis detected in detections');
        }
    } else {
        console.log('ℹ️ Not in Add Patient workflow or not intraoral - gingivitis modal will not show');
    }
}

// Check if analysis contains gingivitis
function hasGingivitis(detections) {
    if (!Array.isArray(detections)) return false;
    return detections.some(detection => {
        const label = (detection.label || '').toLowerCase();
        return label.includes('gingivitis');
    });
}

// Classification warning - show modal with OK button
function showClassificationWarningModal(message) {
    // Set flag to prevent adding to patient record
    hasClassificationError = true;
    
    // Disable the "Add to Patient Record" button
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) {
        addToRecordBtn.disabled = true;
        addToRecordBtn.style.opacity = '0.5';
        addToRecordBtn.style.cursor = 'not-allowed';
        addToRecordBtn.title = 'Cannot add to record - please upload an appropriate image';
    }
    
    // Disable the "Save to History" button for patients
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) {
        saveToHistoryBtn.disabled = true;
        saveToHistoryBtn.style.opacity = '0.5';
        saveToHistoryBtn.style.cursor = 'not-allowed';
        saveToHistoryBtn.title = 'Cannot save to history - please upload an appropriate image';
    }
    
    // Show modal with the message
    const modal = document.getElementById('classification-warning-modal');
    const messageElement = document.getElementById('classification-warning-message');
    if (modal && messageElement) {
        messageElement.textContent = message;
        modal.style.display = 'flex';
    }
}

function closeClassificationWarningModal() {
    const modal = document.getElementById('classification-warning-modal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Low confidence warning
function showLowConfidenceModal() {
    hasClassificationError = true;
    
    const addToRecordBtn = document.getElementById('add-to-record-btn');
    if (addToRecordBtn) {
        addToRecordBtn.disabled = true;
        addToRecordBtn.style.opacity = '0.5';
        addToRecordBtn.style.cursor = 'not-allowed';
        addToRecordBtn.title = 'Cannot add to record - confidence is below 90%';
    }
    
    const saveToHistoryBtn = document.getElementById('save-to-history-btn');
    if (saveToHistoryBtn) {
        saveToHistoryBtn.disabled = true;
        saveToHistoryBtn.style.opacity = '0.5';
        saveToHistoryBtn.style.cursor = 'not-allowed';
        saveToHistoryBtn.title = 'Cannot save to history - confidence is below 90%';
    }
    
    const modal = document.getElementById('classification-warning-modal');
    const messageElement = document.getElementById('classification-warning-message');
    if (modal && messageElement) {
        messageElement.textContent = 'Please upload an appropriate image';
        modal.style.display = 'flex';
    }
}
