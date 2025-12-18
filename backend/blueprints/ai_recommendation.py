"""
AI Recommendation Blueprint
Handles AI-powered recommendations for dental diagnoses using Gemini API
"""
from flask import Blueprint, request, jsonify
import logging
from backend.services.gemini_service import GeminiService

logger = logging.getLogger(__name__)

bp = Blueprint('ai_recommendation', __name__)

# Gemini API key
GEMINI_API_KEY = "AIzaSyC3V6MBWzNfhH1t3oJVB2e46UdLHfAIO6w"
gemini_service = None

def get_gemini_service():
    """Lazy initialization of Gemini service"""
    global gemini_service
    # Force reinitialize to pick up new model priority
    try:
        gemini_service = GeminiService(GEMINI_API_KEY)
        logger.info("Gemini service initialized successfully")
    except Exception as e:
        logger.error(f"Failed to initialize Gemini service: {str(e)}")
        raise
    return gemini_service

@bp.route('/api/test-models', methods=['GET'])
def test_available_models():
    """Test which Gemini models are available for the API key"""
    try:
        import google.generativeai as genai
        genai.configure(api_key=GEMINI_API_KEY)
        
        # List available models
        available_models = []
        try:
            for model in genai.list_models():
                if 'generateContent' in model.supported_generation_methods:
                    available_models.append({
                        'name': model.name,
                        'display_name': model.display_name,
                        'description': model.description
                    })
        except Exception as e:
            logger.error(f"Error listing models: {str(e)}")
            return jsonify({
                'status': 'error',
                'message': f'Failed to list models: {str(e)}',
                'available_models': []
            }), 500
        
        return jsonify({
            'status': 'success',
            'available_models': available_models,
            'count': len(available_models)
        }), 200
        
    except Exception as e:
        logger.error(f"Error testing models: {str(e)}")
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

@bp.route('/api/ai-recommendation', methods=['POST'])
def get_ai_recommendation():
    """
    Generate AI recommendation based on detected dental conditions
    
    Expected JSON payload:
    {
        "detections": [
            {"label": "gingivitis", "confidence": 0.95},
            {"label": "plaque", "confidence": 0.87}
        ],
        "analysis_type": "intraoral"
    }
    
    Returns:
        JSON response with AI-generated recommendation
    """
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({
                'status': 'error',
                'message': 'No data provided'
            }), 400
        
        detections = data.get('detections', [])
        analysis_type = data.get('analysis_type', 'intraoral')
        
        if not detections or len(detections) == 0:
            return jsonify({
                'status': 'error',
                'message': 'No detections provided'
            }), 400
        
        logger.info(f"Generating AI recommendation for {len(detections)} detections")
        
        # Get Gemini service and generate recommendation
        service = get_gemini_service()
        result = service.generate_recommendation(detections, analysis_type)
        
        if result['status'] == 'error':
            return jsonify(result), 500
        
        return jsonify(result), 200
        
    except Exception as e:
        logger.error(f"Error in AI recommendation endpoint: {str(e)}", exc_info=True)
        return jsonify({
            'status': 'error',
            'message': f'Internal server error: {str(e)}'
        }), 500
