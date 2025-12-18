"""
Gemini AI Service for generating dental diagnosis recommendations
"""
import google.generativeai as genai
import logging
from typing import Dict, List, Optional

logger = logging.getLogger(__name__)

class GeminiService:
    """Service class for interacting with Google Gemini API"""
    
    def __init__(self, api_key: str):
        """
        Initialize Gemini service with API key
        
        Args:
            api_key: Google Gemini API key
        """
        self.api_key = api_key
        genai.configure(api_key=api_key)
        
        # Try multiple model names for compatibility (prioritize stable models with better quota)
        # Note: Use simple model names without 'models/' prefix for newer API versions
        model_names = [
            'gemini-1.5-flash',
            'gemini-1.5-pro',
            'gemini-pro',
            'gemini-1.5-flash-latest',
            'gemini-1.5-pro-latest'
        ]
        
        self.model = None
        last_error = None
        
        # First, try to list available models
        try:
            available_models = []
            for m in genai.list_models():
                if 'generateContent' in m.supported_generation_methods:
                    available_models.append(m.name)
            logger.info(f"Available models for this API key: {available_models}")
        except Exception as e:
            logger.error(f"Failed to list available models: {e}")
            available_models = []
        
        # Try to initialize with available models first
        for model_name in model_names:
            try:
                # Try both with and without 'models/' prefix
                for prefix in ['', 'models/']:
                    full_model_name = f"{prefix}{model_name}"
                    # Check if this model is in available models (if we got the list)
                    if available_models and full_model_name not in available_models:
                        continue
                    
                    try:
                        # Use the full_model_name that matches the available models list
                        self.model = genai.GenerativeModel(full_model_name)
                        # Test the model with a simple generation
                        test_response = self.model.generate_content("Hello")
                        logger.info(f"Successfully initialized and tested Gemini with model: {full_model_name}")
                        break
                    except Exception as e:
                        last_error = str(e)
                        logger.warning(f"Failed to initialize {full_model_name}: {e}")
                        continue
                
                if self.model is not None:
                    break
                    
            except Exception as e:
                last_error = str(e)
                logger.warning(f"Failed to initialize {model_name}: {e}")
                continue
        
        if self.model is None:
            error_msg = f"Failed to initialize any Gemini model. Last error: {last_error}. "
            if available_models:
                error_msg += f"Available models: {', '.join(available_models)}"
            else:
                error_msg += "No models available. Please ensure the Generative Language API is enabled at https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com"
            raise Exception(error_msg)
    
    def generate_recommendation(self, detections: List[Dict], analysis_type: str = 'intraoral') -> Dict:
        """
        Generate AI recommendations based on detected dental conditions
        
        Args:
            detections: List of detected conditions with labels and confidence scores
            analysis_type: Type of analysis (intraoral or periapical)
            
        Returns:
            Dictionary containing recommendation text and metadata
        """
        try:
            if not detections or len(detections) == 0:
                return {
                    'status': 'error',
                    'message': 'No detections provided for recommendation'
                }
            
            # Build prompt for Gemini
            prompt = self._build_prompt(detections, analysis_type)
            
            # Generate recommendation
            logger.info(f"Generating AI recommendation for {len(detections)} detections")
            response = self.model.generate_content(prompt)
            
            if not response or not response.text:
                return {
                    'status': 'error',
                    'message': 'Failed to generate recommendation'
                }
            
            recommendation_text = response.text.strip()
            
            return {
                'status': 'success',
                'recommendation': recommendation_text,
                'detections_count': len(detections),
                'analysis_type': analysis_type
            }
            
        except Exception as e:
            logger.error(f"Error generating recommendation: {str(e)}", exc_info=True)
            return {
                'status': 'error',
                'message': f'Failed to generate recommendation: {str(e)}'
            }
    
    def _build_prompt(self, detections: List[Dict], analysis_type: str) -> str:
        """
        Build a detailed prompt for Gemini based on detections
        
        Args:
            detections: List of detected conditions
            analysis_type: Type of analysis
            
        Returns:
            Formatted prompt string
        """
        # Extract unique conditions and their highest confidence
        conditions = {}
        for detection in detections:
            label = detection.get('label', 'Unknown')
            confidence = detection.get('confidence', 0)
            
            if label not in conditions or confidence > conditions[label]:
                conditions[label] = confidence
        
        # Format conditions for prompt
        conditions_text = "\n".join([
            f"- {label}: {conf*100:.1f}% confidence"
            for label, conf in conditions.items()
        ])
        
        prompt = f"""You are a professional dental AI assistant. Based on your uploaded dental image analysis, provide specific, actionable recommendations.

Detected Conditions:
{conditions_text}

Provide professional recommendations using this exact format:

1. Condition Overview
Explain the detected condition and its significance.

2. Daily Care Recommendations
- Brushing: Specific techniques and frequency
- Flossing: Proper technique and daily routine
- Mouthwash: Type and usage if recommended
- Diet: Foods to consume and avoid

3. Treatment Recommendations
- Professional treatments needed if applicable
- Recommended dental care products
- Suggested frequency of dental checkups

4. Preventive Measures
- Lifestyle modifications for optimal oral health
- Foods that support dental health
- Habits to avoid

5. When to See a Dentist
Indicate urgency level and specific concerns.

CRITICAL FORMATTING RULES:
- DO NOT use asterisks or any markdown symbols
- DO NOT put quotation marks around section titles
- Use only plain text
- Use hyphens for bullet points
- Keep numbered sections as shown above
- Keep response under 300 words"""

        return prompt
