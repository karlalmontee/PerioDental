/* ============================================
   COMPONENTS - CAMERA
   ============================================ */

import { 
    currentStream, setCurrentStream,
    capturedImageData, setCapturedImageData,
    capturedImageBlob, setCapturedImageBlob,
    compareStream, setCompareStream,
    compareCapturedData, setCompareCapturedData
} from '../config/constants.js';

/**
 * Start camera for main upload
 */
export async function startCamera() {
    console.log('=== START CAMERA FUNCTION CALLED ===');
    
    const placeholder = document.getElementById('camera-placeholder');
    
    if (placeholder) {
        placeholder.style.opacity = '0.6';
        placeholder.style.cursor = 'wait';
    }
    
    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('Camera API not available in this browser.');
        }

        if (location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
            throw new Error('Camera access requires HTTPS or localhost.');
        }

        console.log('Browser check passed. Requesting camera access...');
        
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
            console.log('Failed with ideal constraints, trying basic...', e);
            stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false
            });
        }

        console.log('Camera access granted!');
        setCurrentStream(stream);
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

        const captureBtn = document.getElementById('capture-btn');
        const discardBtn = document.getElementById('discard-capture-btn');
        const camActions = document.getElementById('camera-action-buttons');
        
        if (captureBtn) captureBtn.style.display = 'inline-block';
        if (discardBtn) discardBtn.style.display = 'inline-block';
        if (camActions) camActions.style.display = 'flex';
        
        document.getElementById('camera-preview').style.display = 'none';
    } catch (error) {
        console.error('Error accessing camera:', error);
        
        if (placeholder) {
            placeholder.style.opacity = '1';
            placeholder.style.cursor = 'pointer';
        }
    }
}

/**
 * Capture photo from camera
 */
export function capturePhoto() {
    const video = document.getElementById('camera-video');
    const canvas = document.getElementById('camera-canvas');
    const context = canvas.getContext('2d');

    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = canvas.toDataURL('image/jpeg');
    setCapturedImageData(imageData);
    
    canvas.toBlob(function (blob) {
        setCapturedImageBlob(blob);
    }, 'image/jpeg', 0.9);

    document.getElementById('captured-image').src = imageData;
    document.getElementById('camera-preview').style.display = 'flex';
    video.style.display = 'none';
    
    const captureBtn = document.getElementById('capture-btn');
    const analyzeBtn = document.getElementById('analyze-camera-btn');
    const discardBtn = document.getElementById('discard-capture-btn');
    
    if (captureBtn) captureBtn.style.display = 'none';
    if (analyzeBtn) analyzeBtn.style.display = 'inline-block';
    if (discardBtn) discardBtn.style.display = 'inline-block';

    const stream = currentStream;
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        setCurrentStream(null);
    }
}

/**
 * Stop camera
 */
export function stopCamera() {
    const stream = currentStream;
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        setCurrentStream(null);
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

/**
 * Reset camera state
 */
export function resetCameraState() {
    const video = document.getElementById('camera-video');
    const placeholder = document.getElementById('camera-placeholder');
    const preview = document.getElementById('camera-preview');
    const camActions = document.getElementById('camera-action-buttons');
    const captureBtn = document.getElementById('capture-btn');
    const analyzeBtn = document.getElementById('analyze-camera-btn');
    const discardBtn = document.getElementById('discard-capture-btn');
    
    const stream = currentStream;
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        setCurrentStream(null);
    }
    
    if (video) {
        video.srcObject = null;
        video.style.display = 'none';
    }
    if (placeholder) placeholder.style.display = 'block';
    if (preview) preview.style.display = 'none';
    if (camActions) camActions.style.display = 'none';
    if (captureBtn) captureBtn.style.display = 'none';
    if (analyzeBtn) analyzeBtn.style.display = 'none';
    if (discardBtn) discardBtn.style.display = 'none';
}

/**
 * Start compare camera
 */
export async function startCompareCamera() {
    console.log('=== START COMPARE CAMERA CALLED ===');
    const placeholder = document.getElementById('compare-camera-placeholder');
    const video = document.getElementById('compare-camera-video');
    const preview = document.getElementById('compare-camera-preview');
    const captureBtn = document.getElementById('compare-capture-btn');
    const saveBtn = document.getElementById('compare-save-camera-btn');
    const discardBtn = document.getElementById('compare-discard-camera-btn');
    const actions = document.getElementById('compare-camera-actions');
    
    setCompareCapturedData(null);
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
        
        console.log('Requesting compare camera access...');
        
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
            console.log('Failed with ideal constraints, trying basic...', e);
            stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false
            });
        }
        
        console.log('Compare camera access granted!');
        setCompareStream(stream);
        video.srcObject = stream;
        video.onloadedmetadata = function() {
            video.play().then(() => {
                console.log('Compare video playing');
                if (placeholder) placeholder.style.display = 'none';
                if (video) video.style.display = 'block';
                if (captureBtn) captureBtn.style.display = 'inline-block';
                if (actions) actions.style.display = 'flex';
            }).catch(err => {
                console.error('Error playing compare video:', err);
                if (placeholder) {
                    placeholder.style.opacity = '1';
                    placeholder.style.cursor = 'pointer';
                }
            });
        };
    } catch (error) {
        console.error('Compare camera error:', error);
        
        if (placeholder) {
            placeholder.style.opacity = '1';
            placeholder.style.cursor = 'pointer';
        }
    }
}

/**
 * Capture compare photo
 */
export function captureComparePhoto() {
    console.log('=== CAPTURE COMPARE PHOTO CALLED ===');
    const video = document.getElementById('compare-camera-video');
    const canvas = document.getElementById('compare-camera-canvas');
    const preview = document.getElementById('compare-camera-preview');
    const capturedImg = document.getElementById('compare-captured-image');
    const captureBtn = document.getElementById('compare-capture-btn');
    const saveBtn = document.getElementById('compare-save-camera-btn');
    const discardBtn = document.getElementById('compare-discard-camera-btn');
    
    if (!video || !canvas || !capturedImg) {
        console.error('Missing required elements for capture');
        return;
    }
    
    const context = canvas.getContext('2d');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    const imageData = canvas.toDataURL('image/jpeg');
    setCompareCapturedData(imageData);
    capturedImg.src = imageData;
    
    console.log('Image captured, showing preview and buttons');
    
    if (video) video.style.display = 'none';
    if (preview) preview.style.display = 'flex';
    
    if (captureBtn) captureBtn.style.display = 'none';
    if (saveBtn) saveBtn.style.display = 'inline-block';
    if (discardBtn) discardBtn.style.display = 'inline-block';
    
    const stream = compareStream;
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        setCompareStream(null);
    }
}

/**
 * Test camera functionality
 */
export async function testCamera() {
    const resultsDiv = document.getElementById('camera-test-results');
    if (!resultsDiv) return;
    
    resultsDiv.innerHTML = '<p style="text-align: center; color: #666;">Running diagnostics...</p>';
    
    let report = '';
    let hasErrors = false;
    
    try {
        // Check 1: API support
        report += '<div style="margin: 15px 0; padding: 10px; background: #f5f5f5; border-radius: 5px;">';
        report += '<strong>📹 Camera API Support:</strong><br>';
        
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            report += '<span style="color: #f44336;">❌ Camera API not supported</span><br>';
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
        
        if (!isSecure) {
            report += '<span style="color: #f44336;">❌ INSECURE connection</span><br>';
            report += '<small>Camera requires HTTPS or localhost</small>';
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
                hasErrors = true;
            } else {
                report += `<span style="color: #4CAF50;">✅ Found ${videoDevices.length} camera(s)</span><br>`;
                videoDevices.forEach((device, index) => {
                    const label = device.label || `Camera ${index + 1}`;
                    report += `<small>&nbsp;&nbsp;${index + 1}. ${label}</small><br>`;
                });
            }
        } catch (e) {
            report += '<span style="color: #ff9800;">⚠️ Could not enumerate devices</span><br>';
        }
        report += '</div>';
        
        // Final summary
        if (hasErrors) {
            report = '<div style="padding: 15px; background: #ffebee; border-left: 4px solid #f44336; margin-bottom: 15px; border-radius: 5px;">' +
                     '<strong style="color: #c62828;">❌ Issues Found</strong><br>' +
                     '<small>Please fix the issues below.</small></div>' + report;
        } else {
            report = '<div style="padding: 15px; background: #e8f5e9; border-left: 4px solid #4CAF50; margin-bottom: 15px; border-radius: 5px;">' +
                     '<strong style="color: #2e7d32;">✅ All Checks Passed!</strong><br>' +
                     '<small>Your camera should work.</small></div>' + report;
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
