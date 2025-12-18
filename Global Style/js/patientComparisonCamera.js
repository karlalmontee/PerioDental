/**
 * Patient Comparison Camera Functions
 * Handles camera functionality for patient history comparison page
 */

let patientComparisonStream = null;

/**
 * Start camera for patient comparison
 */
async function startPatientComparisonCamera() {
    console.log('=== Starting patient comparison camera ===');
    
    const video = document.getElementById('patient-comparison-video');
    const placeholder = document.getElementById('patient-camera-placeholder');
    const actions = document.getElementById('patient-camera-actions');
    const captureBtn = document.getElementById('patient-capture-btn');
    
    if (!video) {
        console.error('Video element not found');
        return;
    }
    
    try {
        // Request camera access
        patientComparisonStream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: 'environment' } 
        });
        
        video.srcObject = patientComparisonStream;
        
        // Hide placeholder, show video and capture button
        if (placeholder) placeholder.style.display = 'none';
        video.style.display = 'block';
        if (actions) actions.style.display = 'flex';
        if (captureBtn) captureBtn.style.display = 'inline-block';
        
        console.log('Camera started successfully');
    } catch (error) {
        console.error('Error accessing camera:', error);
        alert('Unable to access camera. Please check permissions.');
    }
}

/**
 * Capture image from patient comparison camera
 */
function capturePatientComparisonImage() {
    console.log('=== Capturing patient comparison image ===');
    
    const video = document.getElementById('patient-comparison-video');
    const canvas = document.getElementById('patient-comparison-canvas');
    const preview = document.getElementById('patient-comparison-preview');
    const captureBtn = document.getElementById('patient-capture-btn');
    const saveBtn = document.getElementById('patient-camera-save-btn');
    const discardBtn = document.getElementById('patient-camera-discard-btn');
    
    if (!video || !canvas || !preview) {
        console.error('Required elements not found');
        return;
    }
    
    // Set canvas dimensions to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    // Draw video frame to canvas
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Get image data
    const imageData = canvas.toDataURL('image/jpeg', 0.9);
    
    // Store temporarily
    window.__tempComparisonImage = imageData;
    
    // Stop camera
    if (patientComparisonStream) {
        patientComparisonStream.getTracks().forEach(track => track.stop());
        patientComparisonStream = null;
    }
    
    // Hide video, show preview
    video.style.display = 'none';
    preview.src = imageData;
    preview.style.display = 'block';
    
    // Update buttons
    if (captureBtn) captureBtn.style.display = 'none';
    if (saveBtn) saveBtn.style.display = 'inline-block';
    if (discardBtn) discardBtn.style.display = 'inline-block';
    
    console.log('Image captured successfully');
}

/**
 * Discard captured camera image
 */
function discardPatientCameraImage() {
    console.log('=== Discarding patient camera image ===');
    
    const video = document.getElementById('patient-comparison-video');
    const preview = document.getElementById('patient-comparison-preview');
    const placeholder = document.getElementById('patient-camera-placeholder');
    const actions = document.getElementById('patient-camera-actions');
    
    // Stop camera if running
    if (patientComparisonStream) {
        patientComparisonStream.getTracks().forEach(track => track.stop());
        patientComparisonStream = null;
    }
    
    // Reset display
    if (video) video.style.display = 'none';
    if (preview) {
        preview.style.display = 'none';
        preview.src = '';
    }
    if (placeholder) placeholder.style.display = 'flex';
    if (actions) actions.style.display = 'none';
    
    // Clear temp image
    window.__tempComparisonImage = null;
    
    console.log('Camera image discarded');
}

/**
 * Switch between upload and camera tabs
 */
function switchPatientCompareTab(tabName) {
    const uploadTab = document.getElementById('patient-upload-tab');
    const cameraTab = document.getElementById('patient-camera-tab');
    const tabButtons = document.querySelectorAll('#patient-upload-card .tab-button');
    
    // Remove active class from all tabs
    tabButtons.forEach(btn => btn.classList.remove('active'));
    
    if (tabName === 'upload') {
        if (uploadTab) uploadTab.style.display = 'block';
        if (cameraTab) cameraTab.style.display = 'none';
        if (tabButtons[0]) tabButtons[0].classList.add('active');
        
        // Stop camera if running
        discardPatientCameraImage();
    } else if (tabName === 'camera') {
        if (uploadTab) uploadTab.style.display = 'none';
        if (cameraTab) cameraTab.style.display = 'block';
        if (tabButtons[1]) tabButtons[1].classList.add('active');
    }
}

// Make functions globally accessible
window.startPatientComparisonCamera = startPatientComparisonCamera;
window.capturePatientComparisonImage = capturePatientComparisonImage;
window.discardPatientCameraImage = discardPatientCameraImage;
window.switchPatientCompareTab = switchPatientCompareTab;
