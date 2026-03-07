/**
 * comparison.js - Comparison Page Functions
 * Handles compare page navigation, image uploads, save/restore comparisons,
 * dynamic cards, periapical cards, and camera functions for comparison
 */

// Go to compare page for a specific patient
async function goToCompareById(recId) {
    console.log('🔍 goToCompareById called with ID:', recId);
    
    // FIRST: Hide all pages to prevent glitching
    hideAllPages();
    
    const rec = patientRecords.find(r => r.id === recId);
    if (!rec) {
        console.error('❌ Patient not found with ID:', recId);
        return;
    }
    console.log('✅ Found patient record:', rec);
    
    currentCompareRecordId = recId;
    
    // CRITICAL: Clear previous patient's data
    savedComparisons = [];
    comparisonCardCounter = 0;
    
    // CRITICAL: Remove periapical cards from previous patient
    removePeriapicalCards();
    
    // CRITICAL: Clear all images from DOM FIRST
    const selectedImg = document.getElementById('compare-selected-image');
    const labeledImg = document.getElementById('compare-labeled-image');
    if (selectedImg) selectedImg.src = '';
    if (labeledImg) labeledImg.src = '';
    
    const normalImg = document.getElementById('compare-normal-img');
    const labeledImg2 = document.getElementById('compare-annotated-img');
    if (normalImg) normalImg.src = '';
    if (labeledImg2) labeledImg2.src = '';
    console.log('🧹 Cleared previous patient images');
    
    try {
        // Load findings from database
        const findings = await loadFindingsFromDatabase(recId);
        console.log(`=== LOADING FINDINGS FOR PATIENT ${recId} ===`);
        console.log('Loaded findings:', findings);
        
        if (findings && findings.length > 0) {
            const latestFinding = findings[0];
            
            // Restore selected image data
            if (latestFinding.selected_image) {
                rec.originalImageUrl = latestFinding.selected_image.image_url || '';
                if (latestFinding.selected_image.patient_name) {
                    const nameParts = latestFinding.selected_image.patient_name.split(' ');
                    rec.firstName = nameParts[0] || rec.firstName;
                    rec.lastName = nameParts.slice(1).join(' ') || rec.lastName;
                }
                if (latestFinding.selected_image.date) {
                    rec.currentDate = latestFinding.selected_image.date;
                    rec.date = latestFinding.selected_image.date;
                }
                if (latestFinding.selected_image.age) {
                    rec.age = latestFinding.selected_image.age;
                }
            }
            
            // Restore labeled image data and analysis results
            if (latestFinding.labeled_image) {
                rec.imageUrl = latestFinding.labeled_image.image_url || '';
                
                rec.analysisData = {
                    detected_conditions: latestFinding.labeled_image.detected_conditions || '',
                    num_detections: latestFinding.labeled_image.num_detections || '0',
                    avg_confidence: latestFinding.labeled_image.avg_confidence || '0%',
                    highest_confidence: latestFinding.labeled_image.highest_confidence || '0%',
                    lowest_confidence: latestFinding.labeled_image.lowest_confidence || '0%'
                };
                
                if (latestFinding.labeled_image.detections && latestFinding.labeled_image.detections.length > 0) {
                    rec.detections = latestFinding.labeled_image.detections;
                } else if (latestFinding.labeled_image.detected_conditions) {
                    const conditions = latestFinding.labeled_image.detected_conditions.split(',').map(c => c.trim());
                    const avgConf = parseFloat(latestFinding.labeled_image.avg_confidence) / 100 || 0;
                    rec.detections = conditions.map(label => ({
                        label: label,
                        confidence: avgConf
                    }));
                }
            }
            
            // Restore comparison images
            if (latestFinding.compare_images && latestFinding.compare_images.length > 0) {
                console.log(`Found ${latestFinding.compare_images.length} comparison images for patient ${recId}`);
                rec.comparisons = latestFinding.compare_images.map((img, idx) => ({
                    id: `compare-${idx + 3}`,
                    imageData: img.image_url,
                    dateCompared: img.date_compared
                }));
            } else {
                rec.comparisons = [];
            }
            
            // Restore periapical data if it exists
            if (latestFinding.periapical) {
                console.log('📊 Loading periapical data from findings');
                
                let originalUrl = '';
                let annotatedUrl = '';
                
                if (latestFinding.periapical.original_image) {
                    if (typeof latestFinding.periapical.original_image === 'string') {
                        originalUrl = absolutizeUrl(latestFinding.periapical.original_image);
                    } else if (latestFinding.periapical.original_image.image_url) {
                        originalUrl = absolutizeUrl(latestFinding.periapical.original_image.image_url);
                    }
                }
                
                if (latestFinding.periapical.labeled_image) {
                    if (typeof latestFinding.periapical.labeled_image === 'string') {
                        annotatedUrl = absolutizeUrl(latestFinding.periapical.labeled_image);
                    } else if (latestFinding.periapical.labeled_image.image_url) {
                        annotatedUrl = absolutizeUrl(latestFinding.periapical.labeled_image.image_url);
                    }
                }
                
                let periapicalStats = {};
                if (latestFinding.periapical.labeled_image && typeof latestFinding.periapical.labeled_image === 'object') {
                    periapicalStats = {
                        detected_conditions: latestFinding.periapical.labeled_image.detected_conditions,
                        num_detections: latestFinding.periapical.labeled_image.num_detections,
                        avg_confidence: latestFinding.periapical.labeled_image.avg_confidence,
                        highest_confidence: latestFinding.periapical.labeled_image.highest_confidence,
                        lowest_confidence: latestFinding.periapical.labeled_image.lowest_confidence
                    };
                }
                
                rec.periapicalData = {
                    originalUrl: originalUrl,
                    annotatedUrl: annotatedUrl,
                    detections: latestFinding.periapical.detections || [],
                    ...periapicalStats
                };
                console.log('✅ Periapical data loaded:', rec.periapicalData);
            } else {
                rec.periapicalData = null;
            }
        } else {
            rec.comparisons = [];
            rec.analysisData = null;
        }
    } catch (error) {
        console.error('Error loading findings:', error);
        rec.comparisons = [];
    }
    
    // Load comparisons
    savedComparisons = [...rec.comparisons];
    comparisonCardCounter = 0;
    
    // Reset filters
    const yearInput = document.getElementById('filter-year');
    const monthInput = document.getElementById('filter-month');
    const dayInput = document.getElementById('filter-day');
    if (yearInput) yearInput.value = '';
    if (monthInput) monthInput.value = '';
    if (dayInput) dayInput.value = '';
    
    const normal = document.getElementById('compare-normal-img');
    const labeled = document.getElementById('compare-annotated-img');
    if (normal) normal.src = rec.originalImageUrl || rec.imageUrl || '';
    if (labeled) labeled.src = rec.imageUrl || rec.originalImageUrl || '';
    
    // Check if periapical data exists and add cards
    if (rec.periapicalData && rec.periapicalData.originalUrl && rec.periapicalData.annotatedUrl) {
        console.log('📊 Periapical data found, adding periapical cards');
        await addPeriapicalCards(rec.periapicalData);
    } else {
        removePeriapicalCards();
    }
    
    const fullnameEl = document.getElementById('patient-fullname');
    const dateEl = document.getElementById('patient-date');
    const ageEl = document.getElementById('patient-age');
    if (fullnameEl) fullnameEl.textContent = `${rec.firstName || ''} ${rec.lastName || ''}`.trim() || '-';
    if (dateEl) dateEl.textContent = formatDateDisplay(rec.currentDate) || '-';
    if (ageEl) ageEl.textContent = rec.age || '-';
    
    const detections = rec.detections || [];
    const conditionsEl = document.getElementById('detected-conditions');
    const numDetectionsEl = document.getElementById('num-detections');
    const avgConfidenceEl = document.getElementById('avg-confidence');
    const highestConfidenceEl = document.getElementById('highest-confidence');
    const lowestConfidenceEl = document.getElementById('lowest-confidence');
    
    if (rec.analysisData) {
        if (conditionsEl) conditionsEl.textContent = rec.analysisData.detected_conditions || '-';
        if (numDetectionsEl) numDetectionsEl.textContent = rec.analysisData.num_detections || '0';
        if (avgConfidenceEl) avgConfidenceEl.textContent = rec.analysisData.avg_confidence || '-';
        if (highestConfidenceEl) highestConfidenceEl.textContent = rec.analysisData.highest_confidence || '-';
        if (lowestConfidenceEl) lowestConfidenceEl.textContent = rec.analysisData.lowest_confidence || '-';
    } else {
        if (detections.length > 0) {
            const uniqueLabels = [...new Set(detections.map(d => d.label || 'Unknown'))];
            if (conditionsEl) conditionsEl.textContent = uniqueLabels.join(', ');
            if (numDetectionsEl) numDetectionsEl.textContent = detections.length.toString();
            
            const confidences = detections.map(d => parseFloat(d.confidence) * 100);
            const avgConf = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1);
            const maxConf = Math.max(...confidences).toFixed(1);
            const minConf = Math.min(...confidences).toFixed(1);
            
            if (avgConfidenceEl) avgConfidenceEl.textContent = avgConf + '%';
            if (highestConfidenceEl) highestConfidenceEl.textContent = maxConf + '%';
            if (lowestConfidenceEl) lowestConfidenceEl.textContent = minConf + '%';
        } else {
            if (conditionsEl) conditionsEl.textContent = rec.diagnosis || '-';
            if (numDetectionsEl) numDetectionsEl.textContent = '0';
            if (avgConfidenceEl) avgConfidenceEl.textContent = '-';
            if (highestConfidenceEl) highestConfidenceEl.textContent = '-';
            if (lowestConfidenceEl) lowestConfidenceEl.textContent = '-';
        }
    }
    
    switchCompareTab('upload');
    attachCompareSaveButtonListener();
    restoreSavedComparisons();
    
    // Check if patient has gingivitis but no periapical analysis
    const periapicalAnalysisBtn = document.getElementById('periapical-analysis-compare-btn');
    const hasGingivitisCondition = rec.analysisData && 
                          rec.analysisData.detected_conditions && 
                          rec.analysisData.detected_conditions.toLowerCase().includes('gingivitis');
    const hasPeriapicalData = rec.periapicalData && rec.periapicalData.originalUrl && rec.periapicalData.annotatedUrl;
    
    if (periapicalAnalysisBtn) {
        if (hasGingivitisCondition && !hasPeriapicalData) {
            periapicalAnalysisBtn.style.display = 'block';
        } else {
            periapicalAnalysisBtn.style.display = 'none';
        }
    }
    
    // FINALLY: Show the compare page
    hideAllPages();
    const page = document.getElementById('compare-page');
    if (page) {
        page.style.display = 'flex';
        page.classList.add('active');
    }
    console.log('✅ Compare page shown with new patient data');
}

// Add periapical cards to compare page
async function addPeriapicalCards(periapicalData) {
    console.log('🎨 addPeriapicalCards called with data:', periapicalData);
    removePeriapicalCards();
    
    const compareWrapper = document.querySelector('.compare-wrapper');
    if (!compareWrapper) return;
    
    const uploadCard = compareWrapper.children[2];
    if (!uploadCard) return;
    
    // Calculate periapical stats
    let periapicalConditions = periapicalData.detected_conditions || '-';
    let periapicalNumDetections = periapicalData.num_detections || '0';
    let periapicalAvgConf = periapicalData.avg_confidence || '-';
    let periapicalHighestConf = periapicalData.highest_confidence || '-';
    let periapicalLowestConf = periapicalData.lowest_confidence || '-';
    
    if (periapicalConditions === '-' && periapicalData.detections && periapicalData.detections.length > 0) {
        const detections = periapicalData.detections;
        const uniqueLabels = [...new Set(detections.map(d => d.label || 'Unknown'))];
        periapicalConditions = uniqueLabels.join(', ');
        periapicalNumDetections = detections.length.toString();
        
        const confidences = detections.map(d => parseFloat(d.confidence) * 100);
        periapicalAvgConf = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1) + '%';
        periapicalHighestConf = Math.max(...confidences).toFixed(1) + '%';
        periapicalLowestConf = Math.min(...confidences).toFixed(1) + '%';
    }
    
    // Preload images
    try {
        await Promise.all([
            new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = resolve;
                img.onerror = reject;
                img.src = periapicalData.originalUrl;
            }),
            new Promise((resolve, reject) => {
                const img = new Image();
                img.onload = resolve;
                img.onerror = reject;
                img.src = periapicalData.annotatedUrl;
            })
        ]);
    } catch (error) {
        console.error('⚠️ Error preloading images, continuing anyway:', error);
    }
    
    const periapicalImageCard = document.createElement('div');
    periapicalImageCard.className = 'compare-card periapical-card';
    periapicalImageCard.innerHTML = `
        <div class="compare-header">
            <h3 style="text-align:center; width:100%;">Periapical Image</h3>
        </div>
        <div class="img-frame">
            <img src="${periapicalData.originalUrl}" alt="Periapical" onerror="console.error('Failed to load periapical original:', this.src)" />
        </div>
        <div class="compare-info">
            <div class="info-row"><strong>Type:</strong> <span>Periapical X-ray</span></div>
            <div class="info-row"><strong>Status:</strong> <span>Original Image</span></div>
        </div>
    `;
    
    const periapicalLabeledCard = document.createElement('div');
    periapicalLabeledCard.className = 'compare-card periapical-card';
    periapicalLabeledCard.innerHTML = `
        <div class="compare-header">
            <h3 style="text-align:center; width:100%;">Periapical Labeled Image</h3>
        </div>
        <div class="img-frame">
            <img src="${periapicalData.annotatedUrl}" alt="Periapical Labeled" onerror="console.error('Failed to load periapical labeled:', this.src)" />
        </div>
        <div class="compare-info">
            <div class="info-row"><strong>Detected Conditions:</strong> <span>${periapicalConditions}</span></div>
            <div class="info-row"><strong>Number of Detections:</strong> <span>${periapicalNumDetections}</span></div>
            <div class="info-row"><strong>Average Confidence:</strong> <span>${periapicalAvgConf}</span></div>
            <div class="info-row"><strong>Highest Confidence:</strong> <span>${periapicalHighestConf}</span></div>
            <div class="info-row"><strong>Lowest Confidence:</strong> <span>${periapicalLowestConf}</span></div>
        </div>
    `;
    
    compareWrapper.insertBefore(periapicalImageCard, uploadCard);
    compareWrapper.insertBefore(periapicalLabeledCard, uploadCard);
    console.log('✅ Periapical cards added to compare page');
}

function removePeriapicalCards() {
    const periapicalCards = document.querySelectorAll('.periapical-card');
    periapicalCards.forEach(card => card.remove());
}

function handleCompareUpload(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    
    const isSecondCard = e.target.id === 'compare-file-2';
    const uploadTab = document.getElementById(isSecondCard ? 'compare-upload-tab-2' : 'compare-upload-tab');
    const drop = document.getElementById(isSecondCard ? 'compare-dropzone-2' : 'compare-dropzone');
    const actions = document.getElementById(isSecondCard ? 'compare-upload-actions-2' : 'compare-upload-actions');
    
    const reader = new FileReader();
    reader.onload = function(ev) {
        compareCapturedData = ev.target.result;
        
        const tempPreview = document.createElement('div');
        tempPreview.className = 'image-preview';
        tempPreview.id = isSecondCard ? 'temp-compare-preview-2' : 'temp-compare-preview';
        tempPreview.style.marginTop = '20px';
        const tempImg = document.createElement('img');
        tempImg.src = ev.target.result;
        tempPreview.appendChild(tempImg);
        
        if (drop) drop.style.display = 'none';
        if (uploadTab) uploadTab.appendChild(tempPreview);
        if (actions) actions.style.display = 'flex';
    };
    reader.readAsDataURL(file);
}

function resetCompareSelection() {
    const preview = document.getElementById('compare-preview');
    const right = document.getElementById('compare-right-img');
    const file = document.getElementById('compare-file');
    const drop = document.getElementById('compare-dropzone');
    const changeBtn = document.getElementById('compare-change-btn');
    const tempPreview = document.getElementById('temp-compare-preview');
    const actions = document.getElementById('compare-upload-actions');
    
    if (right) right.src = '';
    if (file) file.value = '';
    if (preview) preview.style.display = 'none';
    if (drop) drop.style.display = 'block';
    if (changeBtn) changeBtn.style.display = 'none';
    if (tempPreview) tempPreview.remove();
    if (actions) actions.style.display = 'none';
    compareCapturedData = null;
}

function compareBack() {
    showDashboardPage();
    showDashboardSection('patient-list');
}

// Start periapical analysis from compare page
function startPeriapicalFromCompare() {
    console.log('🔬 Starting periapical analysis from compare page');
    fromComparePagePeriapical = true;
    comparePagePatientId = currentCompareRecordId;
    currentAnalysisType = 'periapical';
    analysisContext = 'fromComparePage';
    
    const rec = patientRecords.find(r => r.id === currentCompareRecordId);
    if (rec) {
        currentPatientName = `${rec.firstName || ''} ${rec.lastName || ''}`.trim();
    }
    
    showUploadPage('fromComparePage');
    
    const uploadTitle = document.querySelector('#upload-page .upload-header h1');
    if (uploadTitle) {
        uploadTitle.textContent = 'Periapical Analysis';
    }
}

// Store periapical analysis to comparison page
async function storePeriapicalToComparePage() {
    console.log('💾 Storing periapical analysis to comparison page');
    
    if (!window.__lastAnalysis) {
        showErrorMessage('No analysis available to store.');
        return;
    }
    
    const rec = patientRecords.find(r => r.id === comparePagePatientId);
    if (!rec) {
        showErrorMessage('Patient record not found.');
        return;
    }
    
    rec.periapicalData = {
        originalUrl: window.__lastAnalysis.originalUrl || '',
        annotatedUrl: window.__lastAnalysis.annotatedUrl || window.__lastAnalysis.imageUrl || '',
        detections: window.__lastAnalysis.detections || []
    };
    
    // Calculate periapical confidence statistics
    const periapicalDetections = rec.periapicalData.detections || [];
    let periapicalConditions = 'N/A';
    let periapicalNumDetections = '0';
    let periapicalAvgConf = 'N/A';
    let periapicalHighestConf = 'N/A';
    let periapicalLowestConf = 'N/A';
    
    if (periapicalDetections.length > 0) {
        const uniqueLabels = [...new Set(periapicalDetections.map(d => d.label || 'Unknown'))];
        periapicalConditions = uniqueLabels.join(', ');
        periapicalNumDetections = periapicalDetections.length.toString();
        
        const confidences = periapicalDetections.map(d => parseFloat(d.confidence) * 100);
        periapicalAvgConf = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1) + '%';
        periapicalHighestConf = Math.max(...confidences).toFixed(1) + '%';
        periapicalLowestConf = Math.min(...confidences).toFixed(1) + '%';
    }
    
    // Save periapical data to database
    try {
        const response = await fetch('http://localhost:5000/update-periapical', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
                patient_id: comparePagePatientId,
                periapical_data: {
                    original_image: rec.periapicalData.originalUrl,
                    labeled_image: rec.periapicalData.annotatedUrl,
                    detected_conditions: periapicalConditions,
                    num_detections: periapicalNumDetections,
                    avg_confidence: periapicalAvgConf,
                    highest_confidence: periapicalHighestConf,
                    lowest_confidence: periapicalLowestConf,
                    detections: rec.periapicalData.detections
                }
            })
        });
        
        if (response.ok) {
            console.log('✅ Periapical data saved to database');
        }
    } catch (error) {
        console.error('❌ Error saving periapical data:', error);
    }
    
    fromComparePagePeriapical = false;
    analysisContext = 'generic';
    currentAnalysisType = 'intraoral';
    
    showSuccessMessage('Periapical analysis stored successfully!');
    await goToCompareById(comparePagePatientId);
}

// Re-attach save button event listener for comparison page
function attachCompareSaveButtonListener() {
    const compareSaveBtn = document.getElementById('compare-save-btn');
    if (compareSaveBtn) {
        const newBtn = compareSaveBtn.cloneNode(true);
        compareSaveBtn.parentNode.replaceChild(newBtn, compareSaveBtn);
        newBtn.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            saveCompareImage();
        });
    }
}

// Comparison page tab switching
function switchCompareTab(tab) {
    const uploadTab = document.getElementById('compare-upload-tab');
    const cameraTab = document.getElementById('compare-camera-tab');
    const buttons = document.querySelectorAll('.compare-card .tab-button');
    
    if (tab === 'upload') {
        uploadTab.style.display = 'block';
        cameraTab.style.display = 'none';
        buttons[0].classList.add('active');
        buttons[1].classList.remove('active');
        if (compareStream) {
            compareStream.getTracks().forEach(track => track.stop());
            compareStream = null;
        }
    } else {
        uploadTab.style.display = 'none';
        cameraTab.style.display = 'block';
        buttons[0].classList.remove('active');
        buttons[1].classList.add('active');
    }
}

// Compare camera functions
async function startCompareCamera() {
    console.log('=== START COMPARE CAMERA CALLED ===');
    const placeholder = document.getElementById('compare-camera-placeholder');
    const video = document.getElementById('compare-camera-video');
    const preview = document.getElementById('compare-camera-preview');
    const captureBtn = document.getElementById('compare-capture-btn');
    const saveBtn = document.getElementById('compare-save-camera-btn');
    const discardBtn = document.getElementById('compare-discard-camera-btn');
    const actions = document.getElementById('compare-camera-actions');
    
    compareCapturedData = null;
    if (preview) preview.style.display = 'none';
    if (saveBtn) saveBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';
    if (captureBtn) captureBtn.style.display = 'none';
    if (actions) actions.style.display = 'none';
    
    if (placeholder) {
        placeholder.style.opacity = '0.6';
        placeholder.style.cursor = 'wait';
    }
    
    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Camera API not available');
        }
        if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
            throw new Error('Camera requires HTTPS or localhost');
        }
        
        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
                audio: false
            });
        } catch (e) {
            stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        
        compareStream = stream;
        video.srcObject = stream;
        video.onloadedmetadata = function() {
            video.play().then(() => {
                if (placeholder) placeholder.style.display = 'none';
                if (video) video.style.display = 'block';
                if (captureBtn) captureBtn.style.display = 'inline-block';
                if (actions) actions.style.display = 'flex';
            }).catch(err => {
                console.error('Error playing compare video:', err);
                if (placeholder) { placeholder.style.opacity = '1'; placeholder.style.cursor = 'pointer'; }
            });
        };
    } catch (error) {
        console.error('Compare camera error:', error);
        if (placeholder) { placeholder.style.opacity = '1'; placeholder.style.cursor = 'pointer'; }
    }
}

function captureComparePhoto() {
    const video = document.getElementById('compare-camera-video');
    const canvas = document.getElementById('compare-camera-canvas');
    const preview = document.getElementById('compare-camera-preview');
    const capturedImg = document.getElementById('compare-captured-image');
    const captureBtn = document.getElementById('compare-capture-btn');
    const saveBtn = document.getElementById('compare-save-camera-btn');
    const discardBtn = document.getElementById('compare-discard-camera-btn');
    
    if (!video || !canvas || !capturedImg) return;
    
    const context = canvas.getContext('2d');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    compareCapturedData = canvas.toDataURL('image/jpeg');
    capturedImg.src = compareCapturedData;
    
    if (video) video.style.display = 'none';
    if (preview) preview.style.display = 'flex';
    if (captureBtn) captureBtn.style.display = 'none';
    if (saveBtn) saveBtn.style.display = 'inline-block';
    if (discardBtn) discardBtn.style.display = 'inline-block';
    
    if (compareStream) {
        compareStream.getTracks().forEach(track => track.stop());
        compareStream = null;
    }
}

function saveCompareImage() {
    console.log('=== SAVE COMPARE IMAGE CALLED ===');
    if (!compareCapturedData) {
        alert('Please upload or capture an image first');
        return;
    }
    
    const tempPreview = document.getElementById('temp-compare-preview');
    const cameraPreview = document.getElementById('compare-camera-preview');
    const isThirdCard = tempPreview !== null || (cameraPreview && cameraPreview.style.display !== 'none');
    
    if (isThirdCard) {
        const uploadTab = document.getElementById('compare-upload-tab');
        const cameraTab = document.getElementById('compare-camera-tab');
        const comparePreview = document.getElementById('compare-preview');
        const compareRightImg = document.getElementById('compare-right-img');
        const cameraPreviewEl = document.getElementById('compare-camera-preview');
        const cameraVideo = document.getElementById('compare-camera-video');
        const cameraPlaceholder = document.getElementById('compare-camera-placeholder');
        const uploadActions = document.getElementById('compare-upload-actions');
        const cameraActions = document.getElementById('compare-camera-actions');
        
        const uploadCard = uploadTab ? uploadTab.closest('.compare-card') : null;
        const tabContainer = uploadCard ? uploadCard.querySelector('.tab-container') : null;
        const compareHeader = uploadCard ? uploadCard.querySelector('.compare-header h3') : null;
        
        if (compareRightImg) compareRightImg.src = compareCapturedData;
        if (comparePreview) comparePreview.style.display = 'block';
        if (compareHeader) compareHeader.textContent = 'Selected Image for Comparison';
        
        const compareDateSpan = document.getElementById('compare-date');
        if (compareDateSpan) {
            const now = new Date();
            compareDateSpan.textContent = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        }
        
        if (tempPreview) tempPreview.remove();
        if (cameraPreviewEl) cameraPreviewEl.style.display = 'none';
        if (cameraVideo) { cameraVideo.style.display = 'none'; cameraVideo.srcObject = null; }
        if (cameraPlaceholder) cameraPlaceholder.style.display = 'block';
        if (uploadTab) uploadTab.style.display = 'none';
        if (cameraTab) cameraTab.style.display = 'none';
        if (tabContainer) tabContainer.style.display = 'none';
        if (uploadActions) uploadActions.style.display = 'none';
        if (cameraActions) cameraActions.style.display = 'none';
        
        if (compareStream) {
            compareStream.getTracks().forEach(track => track.stop());
            compareStream = null;
        }
        
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        
        savedComparisons.push({ id: 'compare-3', imageData: compareCapturedData, dateCompared: dateStr });
        syncComparisonsToPatientRecord();
        createNewComparisonCard();
    } else {
        saveDynamicCardComparison();
    }
    
    compareCapturedData = null;
}

function syncComparisonsToPatientRecord() {
    if (currentCompareRecordId) {
        const rec = patientRecords.find(r => r.id === currentCompareRecordId);
        if (rec) {
            if (!rec.comparisons) rec.comparisons = [];
            rec.comparisons = [...savedComparisons];
        }
    }
}

function restoreSavedComparisons() {
    const compareWrapper = document.querySelector('.compare-wrapper');
    const noResultsMessage = document.getElementById('compare-no-results');
    
    const allCards = compareWrapper ? Array.from(compareWrapper.querySelectorAll('.compare-card')) : [];
    const uploadCardIndex = allCards.findIndex(card => {
        const header = card.querySelector('.compare-header h3');
        return header && (header.textContent.includes('Upload for Comparison') || header.textContent.includes('Selected Image for Comparison'));
    });
    const thirdCard = uploadCardIndex >= 0 ? allCards[uploadCardIndex] : null;
    
    // Remove ALL existing dynamic cards
    const allDynamicCards = compareWrapper ? compareWrapper.querySelectorAll('[data-card-id^="dynamic-compare-"]') : [];
    allDynamicCards.forEach(card => card.remove());
    
    const allCompareCards = compareWrapper ? compareWrapper.querySelectorAll('.compare-card') : [];
    allCompareCards.forEach(card => {
        const cardId = card.id || card.getAttribute('data-card-id');
        if (cardId && cardId.startsWith('compare-') && cardId !== 'compare-3') {
            card.remove();
        }
    });
    
    comparisonCardCounter = 0;
    
    const yearInput = document.getElementById('filter-year');
    const monthInput = document.getElementById('filter-month');
    const dayInput = document.getElementById('filter-day');
    const filtersActive = (yearInput && yearInput.value) || (monthInput && monthInput.value) || (dayInput && dayInput.value);
    
    if (savedComparisons.length === 0) {
        if (filtersActive && noResultsMessage) {
            noResultsMessage.style.display = 'block';
            if (thirdCard) thirdCard.style.display = 'none';
        } else {
            if (noResultsMessage) noResultsMessage.style.display = 'none';
            if (thirdCard) thirdCard.style.display = 'block';
            
            const preview = document.getElementById('compare-preview');
            const right = document.getElementById('compare-right-img');
            const file = document.getElementById('compare-file');
            const drop = document.getElementById('compare-dropzone');
            const uploadTab = document.getElementById('compare-upload-tab');
            const cameraTab = document.getElementById('compare-camera-tab');
            const tabContainer = thirdCard ? thirdCard.querySelector('.tab-container') : null;
            const compareHeader = thirdCard ? thirdCard.querySelector('.compare-header h3') : null;
            const uploadActions = document.getElementById('compare-upload-actions');
            
            if (right) right.src = '';
            if (preview) preview.style.display = 'none';
            if (drop) drop.style.display = 'block';
            if (file) file.value = '';
            if (uploadTab) uploadTab.style.display = 'block';
            if (cameraTab) cameraTab.style.display = 'none';
            if (tabContainer) tabContainer.style.display = 'flex';
            if (compareHeader) compareHeader.textContent = 'Upload for Comparison';
            if (uploadActions) uploadActions.style.display = 'none';
        }
        return;
    }
    
    if (noResultsMessage) noResultsMessage.style.display = 'none';
    
    // Restore third card (first comparison)
    const thirdCardComparison = savedComparisons.find(c => c.id === 'compare-3');
    if (thirdCardComparison && thirdCard) {
        thirdCard.style.display = 'block';
        const comparePreview = document.getElementById('compare-preview');
        const compareRightImg = document.getElementById('compare-right-img');
        const uploadTab = document.getElementById('compare-upload-tab');
        const cameraTab = document.getElementById('compare-camera-tab');
        const tabContainer = thirdCard.querySelector('.tab-container');
        const compareHeader = thirdCard.querySelector('.compare-header h3');
        const uploadActions = document.getElementById('compare-upload-actions');
        const cameraActions = document.getElementById('compare-camera-actions');
        
        if (compareRightImg) compareRightImg.src = thirdCardComparison.imageData;
        const compareDateSpan = document.getElementById('compare-date');
        if (compareDateSpan && thirdCardComparison.dateCompared) {
            compareDateSpan.textContent = formatDateDisplay(thirdCardComparison.dateCompared);
        }
        if (comparePreview) comparePreview.style.display = 'block';
        if (compareHeader) compareHeader.textContent = 'Selected Image for Comparison';
        if (uploadTab) uploadTab.style.display = 'none';
        if (cameraTab) cameraTab.style.display = 'none';
        if (tabContainer) tabContainer.style.display = 'none';
        if (uploadActions) uploadActions.style.display = 'none';
        if (cameraActions) cameraActions.style.display = 'none';
    } else if (thirdCard) {
        thirdCard.style.display = 'none';
    }
    
    // Restore dynamic cards
    const dynamicComparisons = savedComparisons.filter(c => c.id !== 'compare-3');
    dynamicComparisons.forEach((comparison) => {
        comparisonCardCounter++;
        const cardId = comparison.id;
        
        const newCard = document.createElement('div');
        newCard.className = 'compare-card';
        newCard.id = cardId;
        newCard.setAttribute('data-card-id', cardId);
        
        newCard.innerHTML = `
            <div class="compare-header"><h3 style="text-align:center; width:100%;">Selected Image for Comparison</h3></div>
            <div class="tab-container" data-card="${cardId}" style="display: none;">
                <button class="tab-button active" onclick="switchDynamicTab('${cardId}', 'upload')">UPLOAD IMAGE</button>
                <button class="tab-button" onclick="switchDynamicTab('${cardId}', 'camera')">OPEN CAMERA</button>
            </div>
            <div class="compare-tab-content" data-tab="upload" data-card="${cardId}" style="display: none;">
                <div class="upload-box" data-dropzone="${cardId}"><div class="upload-icon">📁</div><p style="margin: 8px 0 4px 0; font-weight: 500;">Click to upload image or drag and drop</p><p style="font-size: 13px; color: #999; margin: 0;">PNG, JPG up to 16MB</p></div>
                <input type="file" accept="image/*" style="display:none;" data-file="${cardId}" />
                <div class="action-buttons" data-actions="${cardId}" style="display: none; margin-top: 12px;">
                    <button class="btn-primary" type="button" onclick="saveDynamicCardComparison('${cardId}')">Save</button>
                    <button class="btn-secondary" type="button" onclick="discardDynamicComparison('${cardId}')">Discard</button>
                </div>
            </div>
            <div class="compare-tab-content" data-tab="camera" data-card="${cardId}" style="display: none;">
                <div class="camera-stage"><video autoplay playsinline class="camera-frame" style="display: none;" data-video="${cardId}"></video><div class="camera-placeholder" data-placeholder="${cardId}" onclick="startDynamicCamera('${cardId}')"><div class="camera-placeholder-inner"><div class="camera-icon">📷</div><p>Click to start camera</p></div></div><div class="image-preview" style="display: none;" data-camera-preview="${cardId}"><img src="" alt="Captured Image" data-captured-img="${cardId}"></div></div>
                <div class="action-buttons" data-camera-actions="${cardId}" style="display: none;">
                    <button class="btn-secondary" data-capture-btn="${cardId}" onclick="captureDynamicPhoto('${cardId}')">Capture</button>
                    <button class="btn-primary" style="display: none;" data-save-camera-btn="${cardId}" onclick="saveDynamicCardComparison('${cardId}')">Save</button>
                    <button class="btn-secondary" style="display: none;" data-discard-camera-btn="${cardId}" onclick="discardDynamicCapture('${cardId}')">Discard</button>
                </div>
                <canvas style="display: none;" data-canvas="${cardId}"></canvas>
            </div>
            <div style="display: block;" data-saved-preview="${cardId}">
                <div class="img-frame"><img src="${comparison.imageData}" alt="Comparison" data-saved-img="${cardId}" /></div>
                <div class="compare-info"><div class="info-row"><strong>Date Compared:</strong> <span>${formatDateDisplay(comparison.dateCompared)}</span></div></div>
                <div style="text-align: center; margin-top: 15px;"><button class="btn-secondary" onclick="deleteDynamicComparison('${cardId}')">Delete</button></div>
            </div>
        `;
        
        if (compareWrapper) compareWrapper.appendChild(newCard);
        setupDynamicCardListeners(cardId);
    });
    
    createNewComparisonCard();
}

function createNewComparisonCard() {
    comparisonCardCounter++;
    const cardId = `dynamic-compare-${comparisonCardCounter}`;
    
    const compareWrapper = document.querySelector('.compare-wrapper');
    if (!compareWrapper) return;
    
    const newCard = document.createElement('div');
    newCard.className = 'compare-card';
    newCard.id = cardId;
    newCard.setAttribute('data-card-id', cardId);
    
    newCard.innerHTML = `
        <div class="compare-header"><h3 style="text-align:center; width:100%;">Upload for Comparison</h3></div>
        <div class="tab-container" data-card="${cardId}">
            <button class="tab-button active" onclick="switchDynamicTab('${cardId}', 'upload')">UPLOAD IMAGE</button>
            <button class="tab-button" onclick="switchDynamicTab('${cardId}', 'camera')">OPEN CAMERA</button>
        </div>
        <div class="compare-tab-content" data-tab="upload" data-card="${cardId}">
            <div class="upload-box" data-dropzone="${cardId}"><div class="upload-icon">📁</div><p style="margin: 8px 0 4px 0; font-weight: 500;">Click to upload image or drag and drop</p><p style="font-size: 13px; color: #999; margin: 0;">PNG, JPG up to 16MB</p></div>
            <input type="file" accept="image/*" style="display:none;" data-file="${cardId}" />
            <div class="action-buttons" data-actions="${cardId}" style="display: none; margin-top: 12px;">
                <button class="btn-primary" type="button" onclick="saveDynamicCardComparison('${cardId}')">Save</button>
                <button class="btn-secondary" type="button" onclick="discardDynamicComparison('${cardId}')">Discard</button>
            </div>
        </div>
        <div class="compare-tab-content" data-tab="camera" data-card="${cardId}" style="display: none;">
            <div class="camera-stage"><video autoplay playsinline class="camera-frame" style="display: none;" data-video="${cardId}"></video><div class="camera-placeholder" data-placeholder="${cardId}" onclick="startDynamicCamera('${cardId}')"><div class="camera-placeholder-inner"><div class="camera-icon">📷</div><p>Click to start camera</p></div></div><div class="image-preview" style="display: none;" data-camera-preview="${cardId}"><img src="" alt="Captured Image" data-captured-img="${cardId}"></div></div>
            <div class="action-buttons" data-camera-actions="${cardId}" style="display: none;">
                <button class="btn-secondary" data-capture-btn="${cardId}" onclick="captureDynamicPhoto('${cardId}')">Capture</button>
                <button class="btn-primary" style="display: none;" data-save-camera-btn="${cardId}" onclick="saveDynamicCardComparison('${cardId}')">Save</button>
                <button class="btn-secondary" style="display: none;" data-discard-camera-btn="${cardId}" onclick="discardDynamicCapture('${cardId}')">Discard</button>
            </div>
            <canvas style="display: none;" data-canvas="${cardId}"></canvas>
        </div>
        <div style="display: none;" data-saved-preview="${cardId}">
            <div class="img-frame"><img src="" alt="Comparison" data-saved-img="${cardId}" /></div>
            <div class="compare-info"><div class="info-row"><strong>Date Compared:</strong> <span data-date="${cardId}">-</span></div></div>
            <div style="text-align: center; margin-top: 15px;"><button class="btn-secondary" onclick="deleteDynamicComparison('${cardId}')">Delete</button></div>
        </div>
    `;
    
    compareWrapper.appendChild(newCard);
    setupDynamicCardListeners(cardId);
}

function setupDynamicCardListeners(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    const dropzone = card.querySelector(`[data-dropzone="${cardId}"]`);
    const fileInput = card.querySelector(`[data-file="${cardId}"]`);
    if (dropzone && fileInput) {
        dropzone.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => handleDynamicUpload(e, cardId));
        ['dragenter', 'dragover'].forEach(ev => { dropzone.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); dropzone.classList.add('dragover'); }); });
        ['dragleave', 'drop'].forEach(ev => { dropzone.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); dropzone.classList.remove('dragover'); }); });
        dropzone.addEventListener('drop', e => { const files = e.dataTransfer && e.dataTransfer.files; if (files && files[0]) { fileInput.files = files; fileInput.dispatchEvent(new Event('change')); } });
    }
}

function handleDynamicUpload(e, cardId) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev) {
        compareCapturedData = ev.target.result;
        const card = document.getElementById(cardId);
        if (!card) return;
        const uploadTab = card.querySelector(`[data-tab="upload"][data-card="${cardId}"]`);
        const drop = card.querySelector(`[data-dropzone="${cardId}"]`);
        const actions = card.querySelector(`[data-actions="${cardId}"]`);
        const existingPreview = card.querySelector(`#temp-preview-${cardId}`);
        if (existingPreview) existingPreview.remove();
        const tempPreview = document.createElement('div');
        tempPreview.className = 'image-preview';
        tempPreview.id = `temp-preview-${cardId}`;
        tempPreview.style.marginTop = '20px';
        const tempImg = document.createElement('img');
        tempImg.src = ev.target.result;
        tempPreview.appendChild(tempImg);
        if (drop) drop.style.display = 'none';
        if (uploadTab) uploadTab.appendChild(tempPreview);
        if (actions) actions.style.display = 'flex';
    };
    reader.readAsDataURL(file);
}

function saveDynamicCardComparison(cardId) {
    if (!compareCapturedData) return;
    const card = document.getElementById(cardId);
    if (!card) return;
    const uploadTab = card.querySelector(`[data-tab="upload"][data-card="${cardId}"]`);
    const cameraTab = card.querySelector(`[data-tab="camera"][data-card="${cardId}"]`);
    const tabContainer = card.querySelector(`[data-card="${cardId}"].tab-container`);
    const savedPreview = card.querySelector(`[data-saved-preview="${cardId}"]`);
    const savedImg = card.querySelector(`[data-saved-img="${cardId}"]`);
    const tempPreview = card.querySelector(`#temp-preview-${cardId}`);
    const cameraPreview = card.querySelector(`[data-camera-preview="${cardId}"]`);
    const header = card.querySelector('.compare-header h3');
    const uploadActions = card.querySelector(`[data-actions="${cardId}"]`);
    const cameraActions = card.querySelector(`[data-camera-actions="${cardId}"]`);
    
    if (savedImg) savedImg.src = compareCapturedData;
    if (savedPreview) savedPreview.style.display = 'block';
    if (header) header.textContent = 'Selected Image for Comparison';
    const dateSpan = card.querySelector(`[data-date="${cardId}"]`);
    if (dateSpan) {
        const now = new Date();
        dateSpan.textContent = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }
    if (tempPreview) tempPreview.remove();
    if (cameraPreview) cameraPreview.style.display = 'none';
    if (uploadTab) uploadTab.style.display = 'none';
    if (cameraTab) cameraTab.style.display = 'none';
    if (tabContainer) tabContainer.style.display = 'none';
    if (uploadActions) uploadActions.style.display = 'none';
    if (cameraActions) cameraActions.style.display = 'none';
    const video = card.querySelector(`[data-video="${cardId}"]`);
    if (video && video.srcObject) { video.srcObject.getTracks().forEach(track => track.stop()); video.srcObject = null; }
    
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    savedComparisons.push({ id: cardId, imageData: compareCapturedData, dateCompared: dateStr });
    syncComparisonsToPatientRecord();
    createNewComparisonCard();
    compareCapturedData = null;
}

function discardDynamicComparison(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    const drop = card.querySelector(`[data-dropzone="${cardId}"]`);
    const actions = card.querySelector(`[data-actions="${cardId}"]`);
    const fileInput = card.querySelector(`[data-file="${cardId}"]`);
    const tempPreview = document.getElementById(`temp-preview-${cardId}`);
    if (tempPreview) tempPreview.remove();
    if (drop) drop.style.display = 'block';
    if (actions) actions.style.display = 'none';
    if (fileInput) fileInput.value = '';
    compareCapturedData = null;
}

function switchDynamicTab(cardId, tab) {
    const card = document.getElementById(cardId);
    if (!card) return;
    const tabs = card.querySelectorAll('.compare-tab-content');
    const buttons = card.querySelectorAll('.tab-button');
    tabs.forEach(t => { t.style.display = t.getAttribute('data-tab') === tab ? 'flex' : 'none'; });
    buttons.forEach((btn, idx) => { if ((idx === 0 && tab === 'upload') || (idx === 1 && tab === 'camera')) { btn.classList.add('active'); } else { btn.classList.remove('active'); } });
}

function deleteCompareImage() {
    const allCards = document.querySelectorAll('.compare-card');
    let thirdCard = null;
    for (const card of allCards) {
        const header = card.querySelector('.compare-header h3');
        if (header && (header.textContent.includes('Upload for Comparison') || header.textContent.includes('Selected Image for Comparison'))) {
            thirdCard = card; break;
        }
    }
    if (!thirdCard) return;
    if (compareStream) { compareStream.getTracks().forEach(track => track.stop()); compareStream = null; }
    const video = thirdCard.querySelector('video');
    if (video && video.srcObject) { video.srcObject.getTracks().forEach(track => track.stop()); video.srcObject = null; }
    compareCapturedData = null;
    savedComparisons = savedComparisons.filter(c => c.id !== 'compare-3');
    syncComparisonsToPatientRecord();
    thirdCard.remove();
}

function deleteDynamicComparison(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    const video = card.querySelector(`[data-video="${cardId}"]`);
    if (video && video.srcObject) { video.srcObject.getTracks().forEach(track => track.stop()); video.srcObject = null; }
    savedComparisons = savedComparisons.filter(c => c.id !== cardId);
    compareCapturedData = null;
    syncComparisonsToPatientRecord();
    card.remove();
}

async function startDynamicCamera(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    const placeholder = card.querySelector(`[data-placeholder="${cardId}"]`);
    const video = card.querySelector(`[data-video="${cardId}"]`);
    const captureBtn = card.querySelector(`[data-capture-btn="${cardId}"]`);
    const actions = card.querySelector(`[data-camera-actions="${cardId}"]`);
    if (placeholder) placeholder.style.opacity = '0.6';
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (video) { video.srcObject = stream; video.style.display = 'block'; }
        if (placeholder) placeholder.style.display = 'none';
        if (captureBtn) captureBtn.style.display = 'inline-block';
        if (actions) actions.style.display = 'flex';
    } catch (err) {
        console.error('Camera error:', err);
        alert('Unable to access camera. Please check permissions.');
        if (placeholder) placeholder.style.opacity = '1';
    }
}

function captureDynamicPhoto(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    const video = card.querySelector(`[data-video="${cardId}"]`);
    const canvas = card.querySelector(`[data-canvas="${cardId}"]`);
    const preview = card.querySelector(`[data-camera-preview="${cardId}"]`);
    const capturedImg = card.querySelector(`[data-captured-img="${cardId}"]`);
    const captureBtn = card.querySelector(`[data-capture-btn="${cardId}"]`);
    const saveBtn = card.querySelector(`[data-save-camera-btn="${cardId}"]`);
    const discardBtn = card.querySelector(`[data-discard-camera-btn="${cardId}"]`);
    if (!video || !canvas) return;
    const context = canvas.getContext('2d');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => {
        const reader = new FileReader();
        reader.onload = function(e) {
            compareCapturedData = e.target.result;
            if (capturedImg) capturedImg.src = compareCapturedData;
            if (preview) preview.style.display = 'block';
            if (video) video.style.display = 'none';
            if (captureBtn) captureBtn.style.display = 'none';
            if (saveBtn) saveBtn.style.display = 'inline-block';
            if (discardBtn) discardBtn.style.display = 'inline-block';
        };
        reader.readAsDataURL(blob);
    }, 'image/jpeg', 0.95);
}

function discardDynamicCapture(cardId) {
    const card = document.getElementById(cardId);
    if (!card) return;
    const video = card.querySelector(`[data-video="${cardId}"]`);
    const placeholder = card.querySelector(`[data-placeholder="${cardId}"]`);
    const preview = card.querySelector(`[data-camera-preview="${cardId}"]`);
    const actions = card.querySelector(`[data-camera-actions="${cardId}"]`);
    const captureBtn = card.querySelector(`[data-capture-btn="${cardId}"]`);
    const saveBtn = card.querySelector(`[data-save-camera-btn="${cardId}"]`);
    const discardBtn = card.querySelector(`[data-discard-camera-btn="${cardId}"]`);
    compareCapturedData = null;
    if (video && video.srcObject) { video.srcObject.getTracks().forEach(track => track.stop()); video.srcObject = null; video.style.display = 'none'; }
    if (placeholder) placeholder.style.display = 'block';
    if (preview) preview.style.display = 'none';
    if (actions) actions.style.display = 'none';
    if (captureBtn) captureBtn.style.display = 'none';
    if (saveBtn) saveBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';
}

function discardCompareCapture() {
    const video = document.getElementById('compare-camera-video');
    const placeholder = document.getElementById('compare-camera-placeholder');
    const preview = document.getElementById('compare-camera-preview');
    const actions = document.getElementById('compare-camera-actions');
    const captureBtn = document.getElementById('compare-capture-btn');
    const saveBtn = document.getElementById('compare-save-camera-btn');
    const discardBtn = document.getElementById('compare-discard-camera-btn');
    compareCapturedData = null;
    if (compareStream) { compareStream.getTracks().forEach(track => track.stop()); compareStream = null; }
    if (video) { video.srcObject = null; video.style.display = 'none'; }
    if (placeholder) { placeholder.style.display = 'block'; placeholder.style.opacity = '1'; placeholder.style.cursor = 'pointer'; }
    if (preview) preview.style.display = 'none';
    if (actions) actions.style.display = 'none';
    if (captureBtn) captureBtn.style.display = 'none';
    if (saveBtn) saveBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';
}
