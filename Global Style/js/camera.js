/**
 * camera.js - Camera Functions
 * Handles camera start, capture, discard, diagnostics for the main upload page
 */

// Reset camera to initial state
function resetCameraState() {
    const video = document.getElementById('camera-video');
    const placeholder = document.getElementById('camera-placeholder');
    const preview = document.getElementById('camera-preview');
    const actions = document.getElementById('camera-action-buttons');
    
    // Stop any existing stream
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
    
    // Reset video element
    if (video) {
        video.srcObject = null;
        video.style.display = 'none';
    }
    if (placeholder) {
        placeholder.style.display = 'block';
        placeholder.style.opacity = '1';
        placeholder.style.cursor = 'pointer';
    }
    
    // Reset captured data
    capturedImageData = null;
    capturedImageBlob = null;
    
    // Hide all buttons and preview
    if (preview) preview.style.display = 'none';
    if (actions) actions.style.display = 'none';
    
    const captureBtn = document.getElementById('capture-btn');
    const analyzeCameraBtn = document.getElementById('analyze-camera-btn');
    const discardCaptureBtn = document.getElementById('discard-capture-btn');
    if (captureBtn) captureBtn.style.display = 'none';
    if (analyzeCameraBtn) analyzeCameraBtn.style.display = 'none';
    if (discardCaptureBtn) discardCaptureBtn.style.display = 'none';
}

async function startCamera() {
    console.log('=== START CAMERA FUNCTION CALLED ===');
    
    const placeholder = document.getElementById('camera-placeholder');
    
    // Show loading state on placeholder
    if (placeholder) {
        placeholder.style.opacity = '0.6';
        placeholder.style.cursor = 'wait';
    }
    
    try {
        // Check if browser supports camera API
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Camera API not available in this browser. Please use a modern browser like Chrome, Firefox, or Edge.');
        }

        // Check if we're on a secure context (HTTPS or localhost)
        if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
            throw new Error('Camera access requires HTTPS or localhost. Please access the application via https:// or http://localhost');
        }

        console.log('Browser check passed. Requesting camera access...');
        console.log('Protocol:', location.protocol, 'Hostname:', location.hostname);
        
        // Request camera with multiple fallback options
        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                video: { 
                    width: { ideal: 640 }, 
                    height: { ideal: 480 }, 
                    facingMode: 'user' 
                },
                audio: false
            });
        } catch (e) {
            console.log('Failed with ideal constraints, trying basic constraints...', e);
            stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false
            });
        }

        console.log('Camera access granted!');
        currentStream = stream;
        const video = document.getElementById('camera-video');

        video.srcObject = stream;
        video.onloadedmetadata = function () {
            video.play().then(() => {
                console.log('Video playing successfully');
                placeholder.style.display = 'none';
                video.style.display = 'block';
                video.style.position = 'relative';
                video.style.left = '0';
                video.style.top = '0';
            }).catch(err => {
                console.error('Error playing video:', err);
                if (placeholder) {
                    placeholder.style.opacity = '1';
                    placeholder.style.cursor = 'pointer';
                }
            });
        };

        // Show only Capture and Discard buttons
        const captureBtn = document.getElementById('capture-btn');
        const discardBtn = document.getElementById('discard-capture-btn');
        const camActions = document.getElementById('camera-action-buttons');
        
        if (captureBtn) captureBtn.style.display = 'inline-block';
        if (discardBtn) discardBtn.style.display = 'inline-block';
        if (camActions) camActions.style.display = 'flex';
        
        // Hide preview initially
        document.getElementById('camera-preview').style.display = 'none';
    } catch (error) {
        console.error('Error accessing camera:', error);
        
        if (placeholder) {
            placeholder.style.opacity = '1';
            placeholder.style.cursor = 'pointer';
        }
    }
}

function capturePhoto() {
    const video = document.getElementById('camera-video');
    const canvas = document.getElementById('camera-canvas');
    const context = canvas.getContext('2d');

    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    capturedImageData = canvas.toDataURL('image/jpeg');
    canvas.toBlob(function (blob) {
        capturedImageBlob = blob;
    }, 'image/jpeg', 0.9);

    // Show preview, hide video
    document.getElementById('captured-image').src = capturedImageData;
    document.getElementById('camera-preview').style.display = 'flex';
    video.style.display = 'none';
    
    // After capture: hide Capture, show Analyze and Discard
    const captureBtn = document.getElementById('capture-btn');
    const analyzeBtn = document.getElementById('analyze-camera-btn');
    const discardBtn = document.getElementById('discard-capture-btn');
    
    if (captureBtn) captureBtn.style.display = 'none';
    if (analyzeBtn) analyzeBtn.style.display = 'inline-block';
    if (discardBtn) discardBtn.style.display = 'inline-block';

    // Stop camera after capture to switch off device LED
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
}

function stopCamera() {
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
    
    const video = document.getElementById('camera-video');
    const placeholder = document.querySelector('.camera-placeholder');
    
    video.srcObject = null;
    video.style.display = 'none';
    placeholder.style.display = 'block';
    
    document.getElementById('camera-preview').style.display = 'none';
    const camActions = document.getElementById('camera-action-buttons');
    if (camActions) camActions.style.display = 'flex';
    document.getElementById('start-camera-btn').style.display = 'inline-block';
    document.getElementById('capture-btn').style.display = 'none';
    document.getElementById('stop-camera-btn').style.display = 'none';
    document.getElementById('analyze-camera-btn').style.display = 'none';
    document.getElementById('discard-capture-btn').style.display = 'none';
}

// Save captured image
async function saveCapturedImage() {
    if (!capturedImageBlob) {
        console.log('No blob available, trying to create from data URL...');
        if (capturedImageData) {
            try {
                const response = await fetch(capturedImageData);
                capturedImageBlob = await response.blob();
            } catch (error) {
                console.error('Error creating blob from data URL:', error);
                alert('No image to save');
                return;
            }
        } else {
            alert('No image to save');
            return;
        }
    }
    
    try {
        console.log('Saving image blob:', capturedImageBlob);
        const formData = new FormData();
        formData.append('image', capturedImageBlob, 'captured_image.jpg');
        formData.append('action', 'save');
        
        const response = await fetch('/save-image', {
            method: 'POST',
            body: formData
        });
        
        if (response.ok) {
            const result = await response.json();
            alert('Image saved successfully!');
            console.log('Image saved:', result);
        } else {
            const errorData = await response.json();
            console.error('Server error:', errorData);
            throw new Error(`Failed to save image: ${errorData.error || 'Unknown error'}`);
        }
    } catch (error) {
        console.error('Error saving image:', error);
        alert('Error saving image. Please try again.');
    }
}

// Discard captured image
function discardCapturedImage() {
    const video = document.getElementById('camera-video');
    const preview = document.getElementById('camera-preview');
    const placeholder = document.getElementById('camera-placeholder');
    const camActions = document.getElementById('camera-action-buttons');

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
    
    capturedImageData = null;
    capturedImageBlob = null;

    if (preview) preview.style.display = 'none';
    if (camActions) camActions.style.display = 'none';
    if (placeholder) placeholder.style.display = 'block';

    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
    if (video) {
        video.srcObject = null;
        video.style.display = 'none';
    }

    const captureBtn = document.getElementById('capture-btn');
    const analyzeBtn = document.getElementById('analyze-camera-btn');
    const discardBtn = document.getElementById('discard-capture-btn');
    if (captureBtn) captureBtn.style.display = 'none';
    if (analyzeBtn) analyzeBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';

    const cameraResults = document.getElementById('camera-analysis-results');
    if (cameraResults) {
        cameraResults.classList.remove('show');
        cameraResults.style.display = 'none';
    }

    const sideCard = document.getElementById('analysis-side-card');
    const sideFindings = document.getElementById('side-findings-content');
    if (sideCard) sideCard.style.display = 'none';
    if (sideFindings) sideFindings.innerHTML = '';
}

function showCameraAnalysisResults() {
    const analysisCard = document.getElementById('camera-analysis-results');
    analysisCard.style.display = 'flex';
    setTimeout(() => analysisCard.classList.add('show'), 10);
}

// Camera diagnostic modal
function closeDiagnosticModal() {
    document.getElementById('camera-diagnostic-modal').style.display = 'none';
}

function showCameraErrorModal(error, reason) {
    const modal = document.getElementById('camera-diagnostic-modal');
    const resultsDiv = document.getElementById('diagnostic-results');
    
    if (!modal || !resultsDiv) {
        alert('Camera Error: ' + (error.message || reason));
        return;
    }
    
    let errorHTML = '';
    
    if (reason === 'NotAllowedError' || reason === 'PermissionDeniedError') {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ Camera Access Denied</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #fff3e0; border-radius: 5px;">
                <strong>🔧 How to Fix:</strong><br><br>
                <strong>Step 1:</strong> Look for the camera icon <span style="background: #eee; padding: 2px 6px; border-radius: 3px;">🎥</span> in your browser's address bar (next to the URL)<br><br>
                <strong>Step 2:</strong> Click on it and select <strong>"Allow"</strong> for camera access<br><br>
                <strong>Step 3:</strong> Refresh the page and try again<br><br>
                <hr style="margin: 15px 0; border: none; border-top: 1px solid #ddd;">
                <strong>Alternative Method:</strong><br>
                • Chrome: Settings → Privacy and security → Site Settings → Camera<br>
                • Firefox: Settings → Privacy & Security → Permissions → Camera<br>
                • Edge: Settings → Cookies and site permissions → Camera<br><br>
                Find <code>${location.hostname}</code> and set to <strong>Allow</strong>
            </div>
        `;
    } else if (reason === 'NotFoundError' || reason === 'DevicesNotFoundError') {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ No Camera Found</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #fff3e0; border-radius: 5px;">
                <strong>🔧 How to Fix:</strong><br><br>
                1. Make sure your webcam is properly connected<br>
                2. Check if the camera is enabled in Device Manager (Windows)<br>
                3. Try unplugging and reconnecting your camera<br>
                4. Restart your browser<br>
                5. If using a laptop, check if there's a physical camera switch or Fn key combination
            </div>
        `;
    } else if (reason === 'NotReadableError' || reason === 'TrackStartError') {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ Camera Already in Use</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #fff3e0; border-radius: 5px;">
                <strong>🔧 How to Fix:</strong><br><br>
                Your camera is being used by another application.<br><br>
                <strong>Close these apps if running:</strong><br>
                • Zoom, Microsoft Teams, Skype<br>
                • Discord, Google Meet<br>
                • Other browser tabs using the camera<br>
                • Camera/Photo apps<br><br>
                Then try again.
            </div>
        `;
    } else if (reason === 'OverconstrainedError') {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ Camera Settings Not Supported</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #fff3e0; border-radius: 5px;">
                Your camera doesn't support the requested resolution or settings.<br><br>
                This is a compatibility issue. Please try using a different camera or contact support.
            </div>
        `;
    } else if (error.message && error.message.includes('HTTPS')) {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ Insecure Connection</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #fff3e0; border-radius: 5px;">
                ${error.message}<br><br>
                <strong>Current URL:</strong> <code>${location.protocol}//${location.hostname}:${location.port}</code><br><br>
                <strong>Required:</strong> Use <code>http://localhost:5000</code> or <code>https://</code>
            </div>
        `;
    } else {
        errorHTML = `
            <div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">
                <strong style="color: #c62828;">❌ Camera Error</strong>
            </div>
            <div style="margin: 15px 0; padding: 15px; background: #f5f5f5; border-radius: 5px;">
                <strong>Error Details:</strong><br>
                <code>${error.message || reason}</code><br><br>
                <strong>Common Solutions:</strong><br>
                1. Check camera permissions in browser settings<br>
                2. Make sure camera is connected and working<br>
                3. Close other apps using the camera<br>
                4. Restart your browser<br>
                5. Try a different browser
            </div>
        `;
    }
    
    resultsDiv.innerHTML = errorHTML;
    modal.style.display = 'flex';
}

async function testCameraAvailability() {
    console.log('Testing camera availability...');
    
    const modal = document.getElementById('camera-diagnostic-modal');
    const resultsDiv = document.getElementById('diagnostic-results');
    modal.style.display = 'flex';
    resultsDiv.innerHTML = '<p style="color: #2196F3;">🔍 Running diagnostics...</p>';
    
    let report = '';
    let hasErrors = false;
    
    try {
        // Check 1: Browser API
        report += '<div style="margin: 15px 0; padding: 10px; background: #f5f5f5; border-radius: 5px;">';
        report += '<strong>📱 Browser API Check:</strong><br>';
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            report += '<span style="color: #f44336;">❌ Camera API NOT supported</span><br>';
            report += '<small>Please use Chrome 53+, Firefox 36+, Edge 12+, or Safari 11+</small>';
            hasErrors = true;
        } else {
            report += '<span style="color: #4CAF50;">✅ Camera API supported</span>';
        }
        report += '</div>';
        
        // Check 2: Secure context
        report += '<div style="margin: 15px 0; padding: 10px; background: #f5f5f5; border-radius: 5px;">';
        report += '<strong>🔒 Connection Security:</strong><br>';
        const protocol = location.protocol;
        const hostname = location.hostname;
        const isSecure = protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1';
        
        report += `Protocol: <code>${protocol}</code><br>`;
        report += `Hostname: <code>${hostname}</code><br>`;
        report += `Port: <code>${location.port}</code><br>`;
        
        if (!isSecure) {
            report += '<span style="color: #f44336;">❌ INSECURE connection</span><br>';
            report += '<small>Camera requires HTTPS or localhost. Use: http://localhost:5000</small>';
            hasErrors = true;
        } else {
            report += '<span style="color: #4CAF50;">✅ Secure connection</span>';
        }
        report += '</div>';
        
        // Check 3: Enumerate devices
        report += '<div style="margin: 15px 0; padding: 10px; background: #f5f5f5; border-radius: 5px;">';
        report += '<strong>📹 Camera Devices:</strong><br>';
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoDevices = devices.filter(d => d.kind === 'videoinput');
            
            if (videoDevices.length === 0) {
                report += '<span style="color: #f44336;">❌ No camera devices found</span><br>';
                report += '<small>Please connect a webcam and make sure drivers are installed</small>';
                hasErrors = true;
            } else {
                report += `<span style="color: #4CAF50;">✅ Found ${videoDevices.length} camera(s):</span><br>`;
                videoDevices.forEach((device, index) => {
                    const label = device.label || `Camera ${index + 1}`;
                    report += `<small>&nbsp;&nbsp;${index + 1}. ${label}</small><br>`;
                });
            }
        } catch (e) {
            report += '<span style="color: #ff9800;">⚠️ Could not enumerate devices</span><br>';
            report += '<small>This is normal before granting permission. Try "Start Camera".</small>';
        }
        report += '</div>';
        
        // Check 4: Browser info
        report += '<div style="margin: 15px 0; padding: 10px; background: #f5f5f5; border-radius: 5px;">';
        report += '<strong>🌐 Browser Info:</strong><br>';
        const ua = navigator.userAgent;
        let browser = 'Unknown';
        if (ua.includes('Chrome')) browser = 'Chrome';
        else if (ua.includes('Firefox')) browser = 'Firefox';
        else if (ua.includes('Safari')) browser = 'Safari';
        else if (ua.includes('Edge')) browser = 'Edge';
        report += `Browser: <code>${browser}</code>`;
        report += '</div>';
        
        // Final summary
        if (hasErrors) {
            report = '<div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">' +
                     '<strong style="color: #c62828;">❌ Issues Found</strong><br>' +
                     '<small>Please fix the issues below before using the camera.</small></div>' + report;
        } else {
            report = '<div style="padding: 15px; background: #e8f5e9; border-left: 4px solid #4CAF50; margin-bottom: 15px; border-radius: 5px;">' +
                     '<strong style="color: #2e7d32;">✅ All Checks Passed!</strong><br>' +
                     '<small>Your camera should work. Click "Start Camera" to begin.</small></div>' + report;
        }
        
        resultsDiv.innerHTML = report;
        
    } catch (error) {
        console.error('Test camera error:', error);
        resultsDiv.innerHTML = `<div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; border-radius: 5px;">
            <strong style="color: #c62828;">❌ Test Failed</strong><br>
            <small>${error.message}</small>
        </div>`;
    }
}
