/* ============================================
   API - IMAGE ANALYSIS
   ============================================ */

import { API_BASE_URL } from '../config/constants.js';
import { showErrorMessage } from '../utils/helpers.js';

/**
 * Send image to backend for analysis
 */
export async function sendImageToBackend(imageSrc, source = 'upload') {
    try {
        console.log('Sending image to backend for analysis...');
        console.log('Source:', source);
        console.log('Image src length:', imageSrc?.length || 0);
        
        const fetchResp = await fetch(imageSrc);
        const blob = await fetchResp.blob();
        console.log('Blob created, size:', blob.size);
        
        const formData = new FormData();
        formData.append('image', blob, 'image.jpg');
        formData.append('source', source);
        
        console.log('Sending POST request to /analyze...');
        const apiResp = await fetch(`${API_BASE_URL}/analyze`, {
            method: 'POST',
            body: formData
        });
        
        console.log('Response status:', apiResp.status);
        
        if (!apiResp.ok) {
            const errText = await apiResp.text();
            console.error('Backend error response:', errText);
            throw new Error('Backend error: ' + errText);
        }
        
        const analysisResult = await apiResp.json();
        console.log('Analysis result received:', analysisResult);
        
        if (analysisResult.status !== 'success') {
            throw new Error(analysisResult.message || 'Analysis failed');
        }
        
        return analysisResult;
    } catch (error) {
        console.error('Error in sendImageToBackend:', error);
        showErrorMessage('Analysis failed: ' + error.message);
        throw error;
    }
}

/**
 * Analyze periapical X-ray image
 */
export async function analyzePeriapicalImage(imageSrc) {
    try {
        const fetchResp = await fetch(imageSrc);
        const blob = await fetchResp.blob();
        
        const formData = new FormData();
        formData.append('image', blob, 'periapical.jpg');
        formData.append('source', 'periapical');
        formData.append('analysis_type', 'periapical');
        
        const apiResp = await fetch(`${API_BASE_URL}/analyze`, {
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
        
        return analysisResult;
    } catch (error) {
        console.error('Error analyzing periapical image:', error);
        showErrorMessage('Failed to analyze periapical image: ' + error.message);
        throw error;
    }
}
