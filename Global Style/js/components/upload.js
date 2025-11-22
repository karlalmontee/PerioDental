/* ============================================
   COMPONENTS - UPLOAD & ANALYSIS
   ============================================ */

import { 
    setCapturedImageData, 
    setCapturedImageBlob,
    setHasClassificationError,
    hasClassificationError
} from '../config/constants.js';
import { showErrorMessage } from '../utils/helpers.js';
import { sendImageToBackend } from '../api/analysis.js';
import { resetCameraState } from './camera.js';

/**
 * Handle file select for upload
 */
export function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    console.log('File selected:', file.name, file.type, file.size);
    
    if (!file.type.startsWith('image/')) {
        showErrorMessage('Please select a valid image file');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = function(e) {
        const previewImg = document.getElementById('preview-image');
        const previewContainer = document.getElementById('preview-container');
        const uploadBox = document.querySelector('.upload-box');
        const analyzeBtn = document.getElementById('analyze-btn');
        const discardBtn = document.getElementById('discard-upload-btn');
        
        if (previewImg) previewImg.src = e.target.result;
        if (previewContainer) previewContainer.style.display = 'flex';
        if (uploadBox) uploadBox.style.display = 'none';
        if (analyzeBtn) analyzeBtn.style.display = 'inline-block';
        if (discardBtn) discardBtn.style.display = 'inline-block';
        
        console.log('Image preview displayed');
    };
    reader.readAsDataURL(file);
}

/**
 * Discard uploaded image
 */
export function discardUploadedImage() {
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
    
    console.log('Upload discarded');
}

/**
 * Discard captured image from camera
 */
export function discardCapturedImage() {
    const preview = document.getElementById('camera-preview');
    const video = document.getElementById('camera-video');
    const placeholder = document.getElementById('camera-placeholder');
    const captureBtn = document.getElementById('capture-btn');
    const analyzeBtn = document.getElementById('analyze-camera-btn');
    const discardBtn = document.getElementById('discard-capture-btn');
    
    setCapturedImageData(null);
    setCapturedImageBlob(null);
    
    if (preview) preview.style.display = 'none';
    if (video) video.style.display = 'none';
    if (placeholder) placeholder.style.display = 'block';
    if (captureBtn) captureBtn.style.display = 'none';
    if (analyzeBtn) analyzeBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';
    
    resetCameraState();
    console.log('Captured image discarded');
}

/**
 * Analyze uploaded image
 */
export async function analyzeImage() {
    console.log('=== ANALYZE IMAGE CALLED ===');
    
    const previewImg = document.getElementById('preview-image');
    if (!previewImg || !previewImg.src) {
        showErrorMessage('No image to analyze');
        return;
    }
    
    const analyzeBtn = document.getElementById('analyze-btn');
    if (analyzeBtn) {
        analyzeBtn.disabled = true;
        analyzeBtn.textContent = 'Analyzing...';
    }
    
    try {
        const analysisResult = await sendImageToBackend(previewImg.src, 'upload');
        
        if (analysisResult.status === 'success') {
            displayAnalysisResults(analysisResult);
        } else {
            throw new Error(analysisResult.message || 'Analysis failed');
        }
    } catch (error) {
        console.error('Analysis error:', error);
        showErrorMessage('Analysis failed: ' + error.message);
    } finally {
        if (analyzeBtn) {
            analyzeBtn.disabled = false;
            analyzeBtn.textContent = 'Analyze';
        }
    }
}

/**
 * Analyze camera captured image
 */
export async function analyzeCameraImage() {
    console.log('=== ANALYZE CAMERA IMAGE CALLED ===');
    
    const capturedImg = document.getElementById('captured-image');
    if (!capturedImg || !capturedImg.src) {
        showErrorMessage('No captured image to analyze');
        return;
    }
    
    const analyzeBtn = document.getElementById('analyze-camera-btn');
    if (analyzeBtn) {
        analyzeBtn.disabled = true;
        analyzeBtn.textContent = 'Analyzing...';
    }
    
    try {
        const analysisResult = await sendImageToBackend(capturedImg.src, 'camera');
        
        if (analysisResult.status === 'success') {
            displayAnalysisResults(analysisResult);
        } else {
            throw new Error(analysisResult.message || 'Analysis failed');
        }
    } catch (error) {
        console.error('Camera analysis error:', error);
        showErrorMessage('Analysis failed: ' + error.message);
    } finally {
        if (analyzeBtn) {
            analyzeBtn.disabled = false;
            analyzeBtn.textContent = 'Analyze';
        }
    }
}

/**
 * Display analysis results
 */
export function displayAnalysisResults(analysisResult) {
    console.log('=== DISPLAYING ANALYSIS RESULTS ===');
    console.log('Analysis result:', analysisResult);
    
    // Store analysis globally for later use
    window.__lastAnalysis = analysisResult;
    
    // Check for classification error
    if (analysisResult.classification_error) {
        setHasClassificationError(true);
        console.warn('⚠️ Classification error detected');
    } else {
        setHasClassificationError(false);
    }
    
    const sideCard = document.getElementById('analysis-side-card');
    const findingsContent = document.getElementById('side-findings-content');
    const analyzedImage = document.getElementById('side-analyzed-image');
    
    if (!sideCard || !findingsContent) {
        console.error('Analysis side card elements not found');
        return;
    }
    
    // Display analyzed image
    if (analyzedImage && analysisResult.labeled_image_url) {
        analyzedImage.src = analysisResult.labeled_image_url;
    }
    
    // Build findings HTML
    let findingsHTML = '';
    
    if (analysisResult.classification_error) {
        findingsHTML = `
            <div style="padding: 20px; text-align: center; background: #fff3cd; border-radius: 8px; border: 1px solid #ffc107;">
                <div style="font-size: 48px; margin-bottom: 10px;">⚠️</div>
                <h3 style="color: #856404; margin: 0 0 10px 0;">Classification Error</h3>
                <p style="color: #856404; margin: 0; line-height: 1.6;">
                    ${analysisResult.message || 'The uploaded image does not appear to be a valid dental image. Please upload an intraoral or periapical X-ray image.'}
                </p>
            </div>
        `;
    } else if (analysisResult.detections && analysisResult.detections.length > 0) {
        // Create detection table
        findingsHTML = `
            <div class="detection-table">
                <div class="detection-header">
                    <div class="header-label">Detected Diagnosis</div>
                    <div class="header-confidence">Confidence</div>
                </div>
        `;
        
        analysisResult.detections.forEach(detection => {
            const label = detection.label || 'Unknown';
            const confidence = detection.confidence ? `${(detection.confidence * 100).toFixed(1)}%` : 'N/A';
            
            findingsHTML += `
                <div class="detection-row">
                    <div class="detection-label">${label}</div>
                    <div class="detection-confidence">${confidence}</div>
                </div>
            `;
        });
        
        findingsHTML += '</div>';
    } else {
        findingsHTML = `
            <div style="padding: 20px; text-align: center; color: #666;">
                <div style="font-size: 48px; margin-bottom: 10px;">✅</div>
                <p style="margin: 0;">No dental conditions detected</p>
            </div>
        `;
    }
    
    findingsContent.innerHTML = findingsHTML;
    sideCard.style.display = 'block';
    
    console.log('✅ Analysis results displayed');
}

/**
 * Setup drag and drop for file upload
 */
export function setupDragAndDrop() {
    const uploadBox = document.querySelector('.upload-box');
    const fileInput = document.getElementById('file-input');
    
    if (!uploadBox || !fileInput) return;
    
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        uploadBox.addEventListener(eventName, preventDefaults, false);
    });
    
    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }
    
    ['dragenter', 'dragover'].forEach(eventName => {
        uploadBox.addEventListener(eventName, () => {
            uploadBox.classList.add('dragover');
        }, false);
    });
    
    ['dragleave', 'drop'].forEach(eventName => {
        uploadBox.addEventListener(eventName, () => {
            uploadBox.classList.remove('dragover');
        }, false);
    });
    
    uploadBox.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        
        if (files && files[0]) {
            fileInput.files = files;
            const event = new Event('change', { bubbles: true });
            fileInput.dispatchEvent(event);
        }
    }, false);
    
    console.log('✅ Drag and drop setup complete');
}
