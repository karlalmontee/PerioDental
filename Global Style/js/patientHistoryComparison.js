/**
 * Patient History Comparison Module
 * Handles viewing and comparing patient analysis history
 */

// Store comparison images
let comparisonImages = [];
let currentViewedHistory = null;
let savedComparisonImages = []; // Array to store multiple saved comparison images

/**
 * View history item with comparison functionality
 */
function viewHistoryItem(historyId) {
    const item = patientHistoryData.find(h => h._id === historyId);
    
    if (!item) {
        showErrorMessage('History item not found');
        return;
    }
    
    currentViewedHistory = item;
    window.currentViewedHistory = item;  // Also set on window for inline scripts
    comparisonImages = [];
    
    // Load saved comparison images from database (check both field names)
    const comparisons = item.compareImages || item.comparisonImages || [];
    
    if (Array.isArray(comparisons) && comparisons.length > 0) {
        savedComparisonImages = comparisons.map(img => ({
            id: img._id,
            src: img.imageData,
            date: new Date(img.dateCompared).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            }).replace(/\//g, '/')
        }));
        console.log('Loaded comparison images:', savedComparisonImages.length);
    } else {
        savedComparisonImages = [];
        console.log('No comparison images found in history item');
    }
    
    // Show comparison page
    showPatientHistoryComparisonPage(item);
}

/**
 * Show patient history comparison page
 */
function showPatientHistoryComparisonPage(item) {
    // Hide patient dashboard completely
    const patientDashboard = document.getElementById('patient-dashboard-page');
    if (patientDashboard) {
        patientDashboard.style.display = 'none';
    }
    
    // Create or get comparison page
    let comparisonPage = document.getElementById('patient-history-compare-page');
    
    if (!comparisonPage) {
        comparisonPage = document.createElement('div');
        comparisonPage.id = 'patient-history-compare-page';
        comparisonPage.className = 'page';
        // Apply the EXACT same styling as #compare-page
        comparisonPage.style.cssText = `
            background: #0e2242 !important;
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            height: 100vh !important;
            padding: 40px;
            box-sizing: border-box;
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 9999;
        `;
        document.body.appendChild(comparisonPage);
    }
    
    // Build the comparison page HTML (EXACT copy of dentist compare-page)
    comparisonPage.innerHTML = buildHistoryComparisonHTML(item);
    comparisonPage.style.display = 'flex';
    
    // Load saved comparison images from history item (check both field names)
    const comparisons = item.compareImages || item.comparisonImages || [];
    savedComparisonImages = [];
    
    if (Array.isArray(comparisons) && comparisons.length > 0) {
        comparisons.forEach(img => {
            const dateObj = new Date(img.dateCompared);
            savedComparisonImages.push({
                id: img._id,
                src: img.imageData,
                date: `${dateObj.getDate()}/${dateObj.getMonth() + 1}/${dateObj.getFullYear()}`
            });
        });
        console.log('Loaded saved comparison images in showPage:', savedComparisonImages.length);
    } else {
        console.log('No saved comparison images to load in showPage');
    }
    
    // Setup event listeners after a short delay to ensure DOM is ready
    setTimeout(() => {
        setupHistoryComparisonListeners();
        // Render saved comparison images from database
        renderSavedComparisonCards();
    }, 100);
}

/**
 * Build HTML for history comparison page
 */
function buildHistoryComparisonHTML(item) {
    const date = new Date(item.date);
    const formattedDate = `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
    
    // Get unique conditions with highest confidence
    const conditionMap = {};
    if (item.detections && item.detections.length > 0) {
        item.detections.forEach(detection => {
            const condition = detection.label || detection.class || 'Unknown';
            const conf = parseFloat(detection.confidence) || 0;
            if (!conditionMap[condition] || conditionMap[condition] < conf) {
                conditionMap[condition] = conf;
            }
        });
    }
    
    const uniqueConditions = Object.keys(conditionMap);
    const detectedConditionsText = uniqueConditions.length > 0 ? uniqueConditions.join(', ') : 'N/A';
    const numDetections = item.detections ? item.detections.length : 0;
    
    // Calculate statistics
    let avgConfidence = 'N/A';
    let highestConfidence = 'N/A';
    let lowestConfidence = 'N/A';
    
    if (item.detections && item.detections.length > 0) {
        const confidences = item.detections.map(d => {
            const conf = parseFloat(d.confidence) || 0;
            // If confidence is less than 1, it's in decimal format (0-1), convert to percentage
            return conf < 1 ? conf * 100 : conf;
        });
        
        if (confidences.length > 0) {
            avgConfidence = (confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(1);
            highestConfidence = Math.max(...confidences).toFixed(1);
            lowestConfidence = Math.min(...confidences).toFixed(1);
        }
    }
    
    return `
        <style>
            #patient-history-compare-page .compare-scroll-container {
                width: 100%;
                max-width: 1850px;
                height: 100%;
                background: linear-gradient(135deg, #b8c6db 0%, #d5dfe8 100%);
                border-radius: 24px;
                padding: 40px;
                box-sizing: border-box;
                overflow-y: auto;
                overflow-x: hidden;
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.1);
            }
            
            #patient-history-compare-page .compare-scroll-container::-webkit-scrollbar {
                width: 12px;
            }
            
            #patient-history-compare-page .compare-scroll-container::-webkit-scrollbar-track {
                background: rgba(255, 255, 255, 0.1);
                border-radius: 10px;
                margin: 8px 0;
            }
            
            #patient-history-compare-page .compare-scroll-container::-webkit-scrollbar-thumb {
                background: rgba(255, 255, 255, 0.3);
                border-radius: 10px;
                border: 2px solid transparent;
                background-clip: padding-box;
            }
            
            #patient-history-compare-page .compare-page-header {
                display: flex;
                flex-direction: column;
                gap: 4px;
                padding: 20px;
                margin-bottom: 16px;
                background: #fff;
                border-radius: 12px;
                border: 1px solid #e7edf5;
                box-shadow: 0 2px 8px rgba(0,0,0,0.05);
            }
            
            #patient-history-compare-page .header-top-row {
                display: flex;
                align-items: flex-end;
                justify-content: space-between;
                margin-bottom: 4px;
                position: relative;
            }
            
            #patient-history-compare-page .compare-page-title {
                margin: 0 0 8px 0;
                font-size: 24px;
                font-weight: 700;
                color: #2c3e50;
                text-align: center;
                position: absolute;
                left: 50%;
                transform: translateX(-50%);
                top: 0;
            }
            
            #patient-history-compare-page .compare-action-buttons {
                display: flex;
                gap: 10px;
                z-index: 10;
            }
            
            #patient-history-compare-page .btn-apply-filter {
                background: white;
                color: #4682B4;
                border: 2px solid #4682B4;
                border-radius: 8px;
                padding: 10px 24px;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.3s ease;
                box-shadow: 0 4px 12px rgba(70, 130, 180, 0.3);
            }
            
            #patient-history-compare-page .btn-save-findings {
                background: linear-gradient(135deg, #87CEEB, #4682B4);
                color: white;
                border: none;
                border-radius: 8px;
                padding: 10px 24px;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.3s ease;
                box-shadow: 0 4px 12px rgba(70, 130, 180, 0.3);
            }
            
            #patient-history-compare-page .header-bottom-row {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 20px;
            }
            
            #patient-history-compare-page .compare-filters {
                display: flex;
                align-items: center;
                gap: 12px;
            }
            
            #patient-history-compare-page .compare-filters label {
                font-weight: 600;
                color: #495057;
                font-size: 14px;
            }
            
            #patient-history-compare-page .compare-filters input {
                padding: 8px 12px;
                border: 1px solid #ced4da;
                border-radius: 6px;
                width: 80px;
                text-align: center;
                font-size: 14px;
            }
            
            #patient-history-compare-page .compare-wrapper {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 16px;
            }
            
            @media (max-width: 1400px) {
                #patient-history-compare-page .compare-wrapper {
                    grid-template-columns: repeat(2, 1fr);
                }
            }
            
            @media (max-width: 900px) {
                #patient-history-compare-page .compare-wrapper {
                    grid-template-columns: 1fr;
                }
            }
            
            #patient-history-compare-page .compare-card {
                background: #fff;
                border-radius: 12px;
                padding: 16px;
                border: 1px solid #e7edf5;
                display: flex;
                flex-direction: column;
            }
            
            #patient-history-compare-page .compare-header {
                display: flex;
                align-items: center;
                justify-content: center;
                margin-bottom: 12px;
                padding: 8px 0;
            }
            
            #patient-history-compare-page .compare-header h3 {
                margin: 0;
                text-align: center;
                font-weight: 700;
                font-size: 18px;
            }
            
            #patient-history-compare-page .img-frame {
                display: flex;
                justify-content: center;
                align-items: center;
                height: 280px;
                overflow: hidden;
            }
            
            #patient-history-compare-page .img-frame img {
                max-width: 100%;
                max-height: 280px;
                width: auto;
                height: auto;
                object-fit: contain;
            }
            
            #patient-history-compare-page .compare-info {
                margin-top: 16px;
                font-size: 13px;
            }
            
            #patient-history-compare-page .compare-info .info-row {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 12px;
                padding: 6px 0;
                border-bottom: 1px solid #e9ecef;
            }
            
            #patient-history-compare-page .compare-info .info-row:last-child {
                border-bottom: none;
            }
            
            #patient-history-compare-page .compare-info .info-row strong {
                color: #495057;
                font-weight: 600;
                text-align: left;
            }
            
            #patient-history-compare-page .compare-info .info-row span {
                color: #212529;
                text-align: right;
            }
            
            #patient-history-compare-page .ap-back-btn {
                width: 36px;
                height: 36px;
                border-radius: 10px;
                border: none;
                background: #e9f3ff;
                color: #1b4f9c;
                font-weight: 700;
                cursor: pointer;
                transform: rotate(180deg);
            }
            
            #patient-history-compare-page .tab-container {
                display: flex;
                gap: 12px;
                margin-bottom: 16px;
            }
            
            #patient-history-compare-page .tab-button {
                flex: 1;
                padding: 12px 20px;
                background: #e9ecef;
                border: none;
                border-radius: 8px;
                cursor: pointer;
                font-weight: 600;
                color: #6c757d;
                transition: all 0.3s;
                font-size: 13px;
            }
            
            #patient-history-compare-page .tab-button.active {
                background: linear-gradient(135deg, #87CEEB, #4682B4);
                color: white;
            }
            
            #patient-history-compare-page .tab-button:hover:not(.active) {
                background: #d3d9df;
            }
            
            #patient-history-compare-page .upload-box {
                border: 2px dashed #c8d6e5;
                border-radius: 12px;
                padding: 40px 20px;
                text-align: center;
                color: #6c757d;
                background: #f9fbff;
                cursor: pointer;
            }
            
            #patient-history-compare-page .upload-icon {
                font-size: 48px;
                margin-bottom: 12px;
            }
            
            #patient-history-compare-page .action-buttons {
                display: flex;
                gap: 12px;
                justify-content: center;
                align-items: center;
            }
            
            #patient-history-compare-page .btn-primary {
                background: linear-gradient(135deg, #87CEEB, #4682B4);
                color: white;
                border: none;
                border-radius: 8px;
                padding: 10px 24px;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.3s ease;
            }
            
            #patient-history-compare-page .btn-primary:hover {
                transform: translateY(-2px);
                box-shadow: 0 4px 12px rgba(70, 130, 180, 0.4);
            }
            
            #patient-history-compare-page .btn-secondary {
                background: #6c757d;
                color: white;
                border: none;
                border-radius: 8px;
                padding: 10px 24px;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.3s ease;
            }
            
            #patient-history-compare-page .btn-secondary:hover {
                background: #5a6268;
            }
            
            #patient-history-compare-page .btn-discard {
                background: #dc3545;
            }
            
            #patient-history-compare-page .btn-discard:hover {
                background: #c82333;
            }
        </style>
        <div class="compare-scroll-container">
            <div class="compare-page-header">
                <div class="header-top-row">
                    <div class="compare-left-buttons">
                        <button class="ap-back-btn" title="Back" onclick="backToHistoryList()">&gt;</button>
                    </div>
                    <h2 class="compare-page-title">Patient Analysis Comparison</h2>
                    <div class="compare-action-buttons">
                        <button class="btn-apply-filter">Apply Filter</button>
                        <button class="btn-save-findings">Save</button>
                    </div>
                </div>
                <div class="header-bottom-row">
                    <div class="compare-filters">
                        <label>Day:</label>
                        <input type="number" placeholder="DD" min="1" max="31" readonly>
                        <label>Month:</label>
                        <input type="number" placeholder="MM" min="1" max="12" readonly>
                        <label>Year:</label>
                        <input type="number" placeholder="YYYY" min="1900" max="2100" readonly>
                    </div>
                </div>
            </div>
            <div class="compare-wrapper" id="patient-compare-wrapper">
                <div class="compare-card">
                    <div class="compare-header">
                        <h3>Selected Image</h3>
                    </div>
                    <div class="img-frame">
                        <img src="${item.originalImageUrl}" alt="Normal" />
                    </div>
                    <div class="compare-info">
                        <div class="info-row"><strong>Patient's Name:</strong> <span>${currentUser?.firstname || ''} ${currentUser?.lastname || ''}</span></div>
                        <div class="info-row"><strong>Date:</strong> <span>${formattedDate}</span></div>
                        <div class="info-row"><strong>Age:</strong> <span>${currentUser?.age || 'N/A'}</span></div>
                    </div>
                </div>
                <div class="compare-card">
                    <div class="compare-header">
                        <h3 style="text-align:center; width:100%;">Labeled Image</h3>
                    </div>
                    <div class="img-frame">
                        <img src="${item.annotatedImageUrl}" alt="Labeled" />
                    </div>
                    <div class="compare-info">
                        <div class="info-row"><strong>Detected Conditions:</strong> <span>${detectedConditionsText}</span></div>
                        <div class="info-row"><strong>Number of Detections:</strong> <span>${numDetections}</span></div>
                        <div class="info-row"><strong>Average Confidence:</strong> <span>${avgConfidence}</span></div>
                        <div class="info-row"><strong>Highest Confidence:</strong> <span>${highestConfidence}</span></div>
                        <div class="info-row"><strong>Lowest Confidence:</strong> <span>${lowestConfidence}</span></div>
                    </div>
                </div>
                
                <!-- Upload card -->
                <div class="compare-card" id="patient-upload-card">
                    <div class="compare-header">
                        <h3 style="text-align:center; width:100%;">Upload for Comparison</h3>
                    </div>
                    
                    <div class="tab-container">
                        <button class="tab-button active" onclick="switchPatientCompareTab('upload')">UPLOAD IMAGE</button>
                        <button class="tab-button" onclick="switchPatientCompareTab('camera')">OPEN CAMERA</button>
                    </div>
                    
                    <div id="patient-upload-tab" class="compare-tab-content">
                        <div class="upload-box" id="patient-compare-dropzone" onclick="document.getElementById('history-comparison-upload').click()">
                            <div class="upload-icon">📁</div>
                            <p style="margin: 8px 0 4px 0; font-weight: 500;">Click to upload image or drag and drop</p>
                            <p style="font-size: 13px; color: #999; margin: 0;">PNG, JPG up to 16MB</p>
                        </div>
                        <input id="history-comparison-upload" type="file" accept="image/*" style="display:none;" />
                        <div class="action-buttons" id="patient-upload-actions" style="display: none; margin-top: 12px;">
                            <button id="patient-save-btn" class="btn-primary" type="button" onclick="savePatientComparisonToDb()">Save</button>
                            <button id="patient-discard-btn" class="btn-secondary btn-discard" type="button" onclick="discardPatientComparison()">Discard</button>
                        </div>
                    </div>
                    
                    <div id="patient-camera-tab" class="compare-tab-content" style="display: none;">
                        <div class="camera-stage" style="position: relative; width: 100%; height: 280px; background: #000; border-radius: 8px; overflow: hidden;">
                            <div class="camera-placeholder" id="patient-camera-placeholder" onclick="startPatientComparisonCamera()" style="cursor: pointer; display: flex; align-items: center; justify-content: center; height: 100%; color: white;">
                                <div class="camera-placeholder-inner">
                                    <div class="camera-icon">📷</div>
                                    <p>Click to start camera</p>
                                </div>
                            </div>
                            <video id="patient-comparison-video" autoplay playsinline style="display: none; width: 100%; height: 100%; object-fit: cover;"></video>
                            <canvas id="patient-comparison-canvas" style="display: none;"></canvas>
                            <img id="patient-comparison-preview" style="display: none; width: 100%; height: 100%; object-fit: contain;" />
                        </div>
                        <div class="action-buttons" id="patient-camera-actions" style="display: none; margin-top: 12px;">
                            <button id="patient-capture-btn" class="btn-primary" onclick="capturePatientComparisonImage()">Capture</button>
                            <button id="patient-camera-save-btn" class="btn-primary" style="display: none;" onclick="savePatientComparisonToDb()">Save</button>
                            <button id="patient-camera-discard-btn" class="btn-secondary btn-discard" style="display: none;" onclick="discardPatientCameraImage()">Discard</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

/**
 * Setup event listeners for history comparison page
 */
function setupHistoryComparisonListeners() {
    console.log('=== Setting up event listeners ===');
    
    const uploadInput = document.getElementById('history-comparison-upload');
    const saveBtn = document.getElementById('patient-save-btn');
    const discardBtn = document.getElementById('patient-discard-btn');
    
    console.log('Upload input found:', !!uploadInput);
    console.log('Save btn found:', !!saveBtn);
    console.log('Discard btn found:', !!discardBtn);
    
    if (uploadInput) {
        uploadInput.onchange = handlePatientComparisonUpload;
        console.log('Upload input handler attached');
    }
    
    // Directly set onclick on buttons
    if (saveBtn) {
        saveBtn.onclick = function() {
            console.log('SAVE CLICKED');
            savePatientComparisonToDb();
        };
        console.log('Save button onclick attached');
    }
    
    if (discardBtn) {
        discardBtn.onclick = function() {
            console.log('DISCARD CLICKED');
            discardPatientComparison();
        };
        console.log('Discard button onclick attached');
    }
    
    console.log('=== Event listeners setup complete ===');
}

/**
 * Handle button clicks using event delegation
 */
function handlePatientComparisonButtonClick(e) {
    const target = e.target;
    console.log('Click detected on:', target.tagName, target.id, target.className);
    
    // Check if Save button was clicked
    if (target.id === 'patient-save-btn' || target.classList.contains('btn-primary')) {
        console.log('=== SAVE BUTTON CLICKED (via delegation) ===');
        e.preventDefault();
        e.stopPropagation();
        savePatientComparisonToDb();
        return;
    }
    
    // Check if Discard button was clicked
    if (target.id === 'patient-discard-btn' || (target.classList.contains('btn-secondary') && target.classList.contains('btn-discard'))) {
        console.log('=== DISCARD BUTTON CLICKED (via delegation) ===');
        e.preventDefault();
        e.stopPropagation();
        discardPatientComparison();
        return;
    }
}

/**
 * Handle patient comparison image upload
 */
function handlePatientComparisonUpload(event) {
    const file = event.target.files[0];
    
    if (!file) {
        return;
    }
    
    if (!file.type.startsWith('image/')) {
        showErrorMessage('Please select an image file');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
        // Show preview in dropzone
        const dropzone = document.getElementById('patient-compare-dropzone');
        if (dropzone) {
            dropzone.innerHTML = `<img src="${e.target.result}" style="max-width: 100%; max-height: 200px; object-fit: contain;">`;
        }
        
        // Show save/discard buttons
        const actions = document.getElementById('patient-upload-actions');
        if (actions) {
            actions.style.display = 'flex';
        }
        
        // Store the image data temporarily
        window.__tempComparisonImage = e.target.result;
    };
    reader.readAsDataURL(file);
}

/**
 * Save patient comparison image to MongoDB
 */
async function savePatientComparisonToDb() {
    console.log('=== SAVE PATIENT COMPARISON TO DB ===');
    console.log('window.__tempComparisonImage exists:', !!window.__tempComparisonImage);
    console.log('currentViewedHistory:', currentViewedHistory);
    console.log('currentViewedHistory._id:', currentViewedHistory?._id);
    
    if (!window.__tempComparisonImage) {
        showNotification('Please upload an image first', 'error');
        return;
    }
    
    if (!currentViewedHistory || !currentViewedHistory._id) {
        showNotification('No history item selected', 'error');
        return;
    }
    
    const url = `http://localhost:5000/patient/history/${currentViewedHistory._id}/comparison`;
    console.log('Fetching URL:', url);
    
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ imageData: window.__tempComparisonImage })
        });
        
        console.log('Response status:', response.status);
        const data = await response.json();
        console.log('Response data:', data);
        
        if (response.ok && data.comparisonImage) {
            const dateObj = new Date(data.comparisonImage.dateCompared);
            const formattedDate = `${dateObj.getDate()}/${dateObj.getMonth() + 1}/${dateObj.getFullYear()}`;
            
            // Add to local array
            savedComparisonImages.push({
                id: data.comparisonImage.id,
                src: data.comparisonImage.imageData,
                date: formattedDate
            });
            
            // Transform upload card to saved card
            const uploadCard = document.getElementById('patient-upload-card');
            if (uploadCard) {
                uploadCard.outerHTML = `
                    <div class="compare-card" data-saved-comparison="${data.comparisonImage.id}">
                        <div class="compare-header">
                            <h3 style="text-align:center; width:100%;">Saved Comparison</h3>
                        </div>
                        <div class="img-frame">
                            <img src="${data.comparisonImage.imageData}" alt="Comparison" style="max-width: 100%; max-height: 280px; object-fit: contain;" />
                        </div>
                        <div class="compare-info">
                            <div class="info-row"><strong>Date Compared:</strong> <span>${formattedDate}</span></div>
                        </div>
                        <div style="text-align: center; margin-top: 15px;">
                            <button class="btn-secondary btn-discard" onclick="deletePatientComparisonFromDb('${data.comparisonImage.id}')">Delete</button>
                        </div>
                    </div>
                `;
                
                // Create new upload card
                createNewPatientUploadCard();
            }
            
            window.__tempComparisonImage = null;
            
            // Reload the history item from database to get updated compareImages
            await reloadCurrentHistoryItem();
            
            showNotification('Comparison image saved!', 'success');
        } else {
            showNotification(data.error || 'Failed to save', 'error');
        }
    } catch (error) {
        console.error('Error saving comparison:', error);
        showNotification('Failed to save comparison image', 'error');
    }
}

/**
 * Reload current history item from database
 */
async function reloadCurrentHistoryItem() {
    if (!currentViewedHistory || !currentViewedHistory._id) {
        return;
    }
    
    try {
        const response = await fetch(`http://localhost:5000/patient/history/${currentViewedHistory._id}`, {
            method: 'GET',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success' && data.history) {
            // Update current viewed history with fresh data from database
            currentViewedHistory = data.history;
            
            // Update the item in patientHistoryData array
            const index = patientHistoryData.findIndex(h => h._id === currentViewedHistory._id);
            if (index !== -1) {
                patientHistoryData[index] = currentViewedHistory;
            }
            
            console.log('Reloaded history item with compareImages:', currentViewedHistory.compareImages?.length || 0);
        }
    } catch (error) {
        console.error('Error reloading history item:', error);
    }
}

/**
 * Delete comparison image from MongoDB
 */
async function deletePatientComparisonFromDb(imageId) {
    console.log('=== DELETE COMPARISON FROM DB ===', imageId);
    
    if (!currentViewedHistory || !currentViewedHistory._id) {
        showNotification('No history item selected', 'error');
        return;
    }
    
    try {
        const response = await fetch(`http://localhost:5000/patient/history/${currentViewedHistory._id}/comparison/${imageId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok) {
            // Remove from local array
            savedComparisonImages = savedComparisonImages.filter(img => img.id !== imageId);
            
            // Remove the card from DOM
            const card = document.querySelector(`[data-saved-comparison="${imageId}"]`);
            if (card) {
                card.remove();
            }
            
            // Reload the history item from database to get updated compareImages
            await reloadCurrentHistoryItem();
            
            showNotification('Comparison image deleted', 'success');
        } else {
            showNotification(data.error || 'Failed to delete', 'error');
        }
    } catch (error) {
        console.error('Error deleting comparison:', error);
        showNotification('Failed to delete comparison image', 'error');
    }
}

/**
 * Discard the current uploaded comparison image
 */
function discardPatientComparison() {
    const dropzone = document.getElementById('patient-compare-dropzone');
    if (dropzone) {
        dropzone.innerHTML = `
            <div class="upload-icon">📁</div>
            <p style="margin: 8px 0 4px 0; font-weight: 500;">Click to upload image or drag and drop</p>
            <p style="font-size: 13px; color: #999; margin: 0;">PNG, JPG up to 16MB</p>
        `;
    }
    const actions = document.getElementById('patient-upload-actions');
    if (actions) actions.style.display = 'none';
    const input = document.getElementById('history-comparison-upload');
    if (input) input.value = '';
    window.__tempComparisonImage = null;
}

/**
 * Show notification instead of alert
 */
function showNotification(message, type) {
    // Remove existing notification
    const existing = document.querySelector('.patient-notification');
    if (existing) existing.remove();
    
    const notification = document.createElement('div');
    notification.className = 'patient-notification';
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 25px;
        border-radius: 8px;
        color: white;
        font-weight: 500;
        z-index: 99999;
        animation: slideIn 0.3s ease;
        background: ${type === 'success' ? '#28a745' : '#dc3545'};
    `;
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => notification.remove(), 3000);
}

// Make functions globally accessible
window.savePatientComparisonToDb = savePatientComparisonToDb;
window.deletePatientComparisonFromDb = deletePatientComparisonFromDb;
window.discardPatientComparison = discardPatientComparison;
window.switchPatientCompareTab = switchPatientCompareTab;
window.backToHistoryList = backToHistoryList;

/**
 * Create new upload card for next comparison
 */
function createNewPatientUploadCard() {
    console.log('=== Creating new upload card ===');
    
    const wrapper = document.getElementById('patient-compare-wrapper');
    if (!wrapper) {
        console.error('Wrapper not found!');
        return;
    }
    
    const newCard = document.createElement('div');
    newCard.className = 'compare-card';
    newCard.id = 'patient-upload-card';
    
    newCard.innerHTML = `
        <div class="compare-header">
            <h3 style="text-align:center; width:100%;">Upload for Comparison</h3>
        </div>
        
        <div class="tab-container">
            <button class="tab-button active" onclick="switchPatientCompareTab('upload')">UPLOAD IMAGE</button>
            <button class="tab-button" onclick="switchPatientCompareTab('camera')">OPEN CAMERA</button>
        </div>
        
        <div id="patient-upload-tab" class="compare-tab-content">
            <div class="upload-box" id="patient-compare-dropzone" onclick="document.getElementById('history-comparison-upload').click()">
                <div class="upload-icon">📁</div>
                <p style="margin: 8px 0 4px 0; font-weight: 500;">Click to upload image or drag and drop</p>
                <p style="font-size: 13px; color: #999; margin: 0;">PNG, JPG up to 16MB</p>
            </div>
            <input id="history-comparison-upload" type="file" accept="image/*" style="display:none;" />
            <div class="action-buttons" id="patient-upload-actions" style="display: none; margin-top: 12px;">
                <button id="patient-save-btn" class="btn-primary" type="button" onclick="savePatientComparisonToDb()">Save</button>
                <button id="patient-discard-btn" class="btn-secondary btn-discard" type="button" onclick="discardPatientComparison()">Discard</button>
            </div>
        </div>
        
        <div id="patient-camera-tab" class="compare-tab-content" style="display: none;">
            <div class="camera-stage" style="position: relative; width: 100%; height: 280px; background: #000; border-radius: 8px; overflow: hidden;">
                <div class="camera-placeholder" id="patient-camera-placeholder" onclick="startPatientComparisonCamera()" style="cursor: pointer; display: flex; align-items: center; justify-content: center; height: 100%; color: white;">
                    <div class="camera-placeholder-inner">
                        <div class="camera-icon">📷</div>
                        <p>Click to start camera</p>
                    </div>
                </div>
                <video id="patient-comparison-video" autoplay playsinline style="display: none; width: 100%; height: 100%; object-fit: cover;"></video>
                <canvas id="patient-comparison-canvas" style="display: none;"></canvas>
                <img id="patient-comparison-preview" style="display: none; width: 100%; height: 100%; object-fit: contain;" />
            </div>
            <div class="action-buttons" id="patient-camera-actions" style="display: none; margin-top: 12px;">
                <button id="patient-capture-btn" class="btn-primary" onclick="capturePatientComparisonImage()">Capture</button>
                <button id="patient-camera-save-btn" class="btn-primary" style="display: none;" onclick="savePatientComparisonToDb()">Save</button>
                <button id="patient-camera-discard-btn" class="btn-secondary btn-discard" style="display: none;" onclick="discardPatientCameraImage()">Discard</button>
            </div>
        </div>
    `;
    
    wrapper.appendChild(newCard);
    
    // Re-attach event listeners for new card
    setupHistoryComparisonListeners();
    
    console.log('=== New upload card created ===');
}

/**
 * Discard patient comparison image
 */
function discardPatientComparisonImage() {
    // Reset dropzone
    const dropzone = document.getElementById('patient-compare-dropzone');
    if (dropzone) {
        dropzone.innerHTML = `
            <div class="upload-icon">📁</div>
            <p style="margin: 8px 0 4px 0; font-weight: 500;">Click to upload image or drag and drop</p>
            <p style="font-size: 13px; color: #999; margin: 0;">PNG, JPG up to 16MB</p>
        `;
    }
    
    // Hide actions
    const actions = document.getElementById('patient-upload-actions');
    if (actions) {
        actions.style.display = 'none';
    }
    
    // Reset file input
    const input = document.getElementById('history-comparison-upload');
    if (input) {
        input.value = '';
    }
    
    window.__tempComparisonImage = null;
}

/**
 * Delete patient compare image
 */
async function deletePatientCompareImage(imageId) {
    if (!currentViewedHistory) {
        return;
    }
    
    try {
        // Delete from database
        const response = await fetch(`http://localhost:5000/patient/history/${currentViewedHistory._id}/comparison/${imageId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok) {
            // Remove from local array
            savedComparisonImages = savedComparisonImages.filter(img => img.id !== imageId);
            
            // Re-render cards
            renderSavedComparisonCards();
            
            showSuccessMessage('Comparison image deleted');
        } else {
            showErrorMessage(data.error || 'Failed to delete comparison image');
        }
    } catch (error) {
        console.error('Error deleting comparison image:', error);
        showErrorMessage('Failed to delete comparison image');
    }
}

// switchPatientCompareTab function moved to patientComparisonCamera.js

/**
 * Render saved comparison cards
 */
function renderSavedComparisonCards() {
    console.log('=== Rendering saved comparison cards ===');
    console.log('Saved images count:', savedComparisonImages.length);
    
    const wrapper = document.getElementById('patient-compare-wrapper');
    if (!wrapper) {
        console.error('Wrapper not found!');
        return;
    }
    
    // Remove all existing saved comparison cards (keep original and labeled cards)
    const existingCards = wrapper.querySelectorAll('[data-saved-comparison]');
    existingCards.forEach(card => card.remove());
    
    // Remove existing upload card
    const uploadCard = document.getElementById('patient-upload-card');
    if (uploadCard) {
        uploadCard.remove();
    }
    
    // Add saved comparison cards
    savedComparisonImages.forEach((img, index) => {
        const card = document.createElement('div');
        card.className = 'compare-card';
        card.setAttribute('data-saved-comparison', img.id);
        
        card.innerHTML = `
            <div class="compare-header">
                <h3 style="text-align:center; width:100%;">Selected Image for Comparison</h3>
            </div>
            <div class="img-frame">
                <img src="${img.src}" alt="Comparison ${index + 1}" />
            </div>
            <div class="compare-info">
                <div class="info-row"><strong>Date Compared:</strong> <span>${img.date}</span></div>
            </div>
            <div style="text-align: center; margin-top: 15px;">
                <button class="btn-secondary btn-discard" onclick="deletePatientComparisonFromDb('${img.id}')">Delete</button>
            </div>
        `;
        
        wrapper.appendChild(card);
    });
    
    // Create new upload card at the end
    createNewPatientUploadCard();
    
    console.log('=== Saved comparison cards rendered ===');
}

/**
 * Back to history list
 */
function backToHistoryList() {
    currentViewedHistory = null;
    comparisonImages = [];
    savedComparisonImages = [];
    
    // Hide comparison page
    const comparisonPage = document.getElementById('patient-history-compare-page');
    if (comparisonPage) {
        comparisonPage.style.display = 'none';
    }
    
    // Show patient dashboard
    const patientDashboard = document.getElementById('patient-dashboard-page');
    if (patientDashboard) {
        patientDashboard.style.display = 'block';
    }
    
    // Show history section
    showPatientDashboardSection('history');
}
