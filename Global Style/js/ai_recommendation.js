/**
 * AI Recommendation Module
 * Handles fetching and displaying AI-powered recommendations for dental diagnoses
 */

/**
 * Fetch AI recommendation from backend
 * @param {Array} detections - Array of detection objects with label and confidence
 * @param {string} analysisType - Type of analysis (intraoral or periapical)
 * @returns {Promise<Object>} - Promise resolving to recommendation data
 */
async function fetchAIRecommendation(detections, analysisType = 'intraoral') {
    try {
        console.log('🤖 Fetching AI recommendation for detections:', detections);
        console.log('Analysis type:', analysisType);
        
        const requestBody = {
            detections: detections,
            analysis_type: analysisType
        };
        console.log('Request body:', JSON.stringify(requestBody, null, 2));
        
        const response = await fetch('http://localhost:5000/api/ai-recommendation', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });
        
        console.log('Response status:', response.status);
        
        if (!response.ok) {
            let errorData;
            try {
                errorData = await response.json();
            } catch (e) {
                errorData = { message: `HTTP ${response.status}: ${response.statusText}` };
            }
            console.error('Error response:', errorData);
            throw new Error(errorData.message || 'Failed to fetch AI recommendation');
        }
        
        const data = await response.json();
        console.log('✅ AI recommendation received:', data);
        return data;
        
    } catch (error) {
        console.error('❌ Error fetching AI recommendation:', error);
        console.error('Error stack:', error.stack);
        return {
            status: 'error',
            message: error.message || 'Failed to generate AI recommendation'
        };
    }
}

/**
 * Display AI recommendation in the analysis results card
 * @param {string} recommendation - The AI-generated recommendation text
 * @param {string} containerId - ID of the container to display recommendation in
 */
function displayAIRecommendation(recommendation, containerId = 'ai-recommendation-container') {
    const container = document.getElementById(containerId);
    
    if (!container) {
        console.error('AI recommendation container not found');
        return;
    }
    
    // Show loading state
    container.innerHTML = `
        <div class="ai-recommendation-loading">
            <div class="loading-spinner"></div>
            <p>Generating AI recommendation...</p>
        </div>
    `;
    container.style.display = 'block';
}

/**
 * Update AI recommendation container with actual recommendation
 * @param {string} recommendation - The AI-generated recommendation text
 * @param {string} containerId - ID of the container to display recommendation in
 */
function updateAIRecommendation(recommendation, containerId = 'ai-recommendation-container') {
    const container = document.getElementById(containerId);
    
    if (!container) {
        console.error('AI recommendation container not found');
        return;
    }
    
    // Format the recommendation text with proper line breaks and sections
    const formattedRecommendation = formatRecommendationText(recommendation);
    
    container.innerHTML = `
        <div class="ai-recommendation-header">
            <h4>Recommendations</h4>
        </div>
        <div class="ai-recommendation-content">
            ${formattedRecommendation}
        </div>
    `;
    container.style.display = 'block';
}

/**
 * Format recommendation text with proper HTML structure
 * @param {string} text - Raw recommendation text
 * @returns {string} - Formatted HTML string
 */
function formatRecommendationText(text) {
    if (!text) return '<p>No recommendation available.</p>';
    
    // Strip all markdown formatting
    text = text.replace(/\*\*/g, ''); // Remove bold asterisks
    text = text.replace(/\*/g, '');   // Remove italic asterisks
    text = text.replace(/^["']|["']$/gm, ''); // Remove quotation marks at start/end of lines
    text = text.replace(/["']/g, ''); // Remove all remaining quotes
    
    // Split by lines and process
    const lines = text.split('\n').filter(line => line.trim().length > 0);
    
    let formattedHtml = '';
    let inList = false;
    
    lines.forEach(line => {
        let trimmed = line.trim();
        
        // Check if it's a section header (numbered like "1. Condition Overview")
        const headerMatch = trimmed.match(/^(\d+)\.\s*(.+)$/);
        if (headerMatch && !trimmed.includes(':')) {
            // Close any open list
            if (inList) {
                formattedHtml += '</ul>';
                inList = false;
            }
            // It's a section header - make it bold and remove the number
            const headerText = headerMatch[2].trim();
            formattedHtml += `<div class="recommendation-section"><strong>${headerText}</strong></div>`;
        } else if (trimmed.startsWith('-') || trimmed.startsWith('•')) {
            // Bullet point
            if (!inList) {
                formattedHtml += '<ul>';
                inList = true;
            }
            const bulletText = trimmed.substring(1).trim();
            formattedHtml += `<li>${bulletText}</li>`;
        } else if (trimmed.length > 0) {
            // Close any open list
            if (inList) {
                formattedHtml += '</ul>';
                inList = false;
            }
            // Regular paragraph
            formattedHtml += `<p>${trimmed}</p>`;
        }
    });
    
    // Close any remaining open list
    if (inList) {
        formattedHtml += '</ul>';
    }
    
    return formattedHtml;
}

/**
 * Hide AI recommendation container
 * @param {string} containerId - ID of the container to hide
 */
function hideAIRecommendation(containerId = 'ai-recommendation-container') {
    const container = document.getElementById(containerId);
    if (container) {
        container.style.display = 'none';
        container.innerHTML = '';
    }
}

/**
 * Handle AI recommendation generation after analysis
 * This function should be called after the analyze button is clicked
 * @param {Array} detections - Array of detection objects
 * @param {string} analysisType - Type of analysis
 */
async function handleAIRecommendation(detections, analysisType = 'intraoral') {
    console.log('🎯 handleAIRecommendation called');
    console.log('Detections:', detections);
    console.log('Analysis Type:', analysisType);
    
    if (!detections || detections.length === 0) {
        console.log('❌ No detections available for AI recommendation');
        hideAIRecommendation();
        return;
    }
    
    console.log('✅ Showing loading state...');
    // Show loading state
    displayAIRecommendation('', 'ai-recommendation-container');
    
    console.log('📡 Fetching AI recommendation...');
    // Fetch recommendation
    const result = await fetchAIRecommendation(detections, analysisType);
    
    console.log('📥 Result received:', result);
    
    if (result.status === 'success' && result.recommendation) {
        console.log('✅ Success! Updating recommendation display');
        console.log('Recommendation length:', result.recommendation.length);
        updateAIRecommendation(result.recommendation, 'ai-recommendation-container');
    } else {
        console.error('❌ Failed to get recommendation:', result);
        // Show error message
        const container = document.getElementById('ai-recommendation-container');
        if (container) {
            container.innerHTML = `
                <div class="ai-recommendation-header">
                    <h4>Recommendations</h4>
                </div>
                <div class="ai-recommendation-error">
                    <p>⚠️ Unable to generate recommendation at this time.</p>
                    <p class="error-detail">${result.message || 'Please try again later.'}</p>
                </div>
            `;
            container.style.display = 'block';
        }
    }
}
