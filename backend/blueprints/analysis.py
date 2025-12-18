"""
Analysis Blueprint
Handles image classification and YOLO analysis
"""
from flask import Blueprint, request, jsonify
from werkzeug.utils import secure_filename
from datetime import datetime
import cv2
import numpy as np
import torch
import gc
import os
import logging
from PIL import Image

from ..models import get_models
from ..config import UPLOAD_FOLDER, ALLOWED_EXTENSIONS

logger = logging.getLogger(__name__)

bp = Blueprint('analysis', __name__)

def allowed_file(filename):
    """Check if file extension is allowed"""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@bp.route('/classify-image', methods=['POST'])
def classify_image():
    """
    Classify image as intraoral, periapical, or invalid using YoloV8n-cls_Classification.pt
    """
    try:
        if 'image' not in request.files:
            return jsonify({'status': 'error', 'message': 'No image file provided'}), 400

        file = request.files['image']
        if file.filename == '':
            return jsonify({'status': 'error', 'message': 'No file selected'}), 400

        _, _, classification_model = get_models()
        
        if classification_model is None:
            return jsonify({'status': 'error', 'message': 'Classification model not available'}), 400

        # Save temporary file
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        temp_filename = f"temp_classify_{timestamp}.jpg"
        temp_path = os.path.join(UPLOAD_FOLDER, temp_filename)
        file.save(temp_path)

        try:
            # Run classification
            results = classification_model.predict(temp_path, verbose=False)
            
            if results and len(results) > 0:
                # Get the predicted class
                probs = results[0].probs
                if probs is not None:
                    top_class_idx = int(probs.top1)
                    confidence = float(probs.top1conf)
                    class_name = classification_model.names[top_class_idx].lower()
                    
                    logger.info(f"Classification result: {class_name} ({confidence:.2%})")
                    
                    # Determine if the image is valid
                    is_valid = 'invalid' not in class_name
                    
                    # Clean up temp file
                    try:
                        os.remove(temp_path)
                    except:
                        pass
                    
                    return jsonify({
                        'status': 'success',
                        'image_type': class_name,
                        'confidence': confidence,
                        'is_valid': is_valid
                    })
            
            return jsonify({
                'status': 'error', 
                'message': 'Classification failed',
                'is_valid': False
            }), 500
            
        except Exception as e:
            logger.error(f"Classification error: {str(e)}")
            # Clean up temp file
            try:
                os.remove(temp_path)
            except:
                pass
            return jsonify({
                'status': 'error', 
                'message': str(e),
                'is_valid': False
            }), 500

    except Exception as e:
        logger.error(f"Classify image error: {str(e)}")
        return jsonify({
            'status': 'error', 
            'message': str(e),
            'is_valid': False
        }), 500

@bp.route('/analyze', methods=['POST'])
def analyze_image():
    """
    Analyze dental X-ray image using YOLO models
    Supports both intraoral and periapical analysis
    """
    try:
        if 'image' not in request.files:
            return jsonify({'status': 'error', 'message': 'No image file provided'}), 400

        file = request.files['image']
        if file.filename == '':
            return jsonify({'status': 'error', 'message': 'No file selected'}), 400

        analysis_type = request.form.get('analysis_type', 'intraoral')
        logger.info(f"Analysis type requested by user: {analysis_type}")
        
        intraoral_model, periapical_model, classification_model = get_models()
        
        if classification_model is None:
            logger.error("Classification model not loaded! Cannot validate image type.")
            return jsonify({
                'status': 'error',
                'message': 'Classification system unavailable. Please contact support.'
            }), 500
        
        # Classify image first
        file.seek(0)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        temp_filename = f"temp_classify_{timestamp}.jpg"
        temp_path = os.path.join(UPLOAD_FOLDER, temp_filename)
        file.save(temp_path)
        
        try:
            logger.info(f"Running classification model on: {temp_path}")
            results = classification_model.predict(temp_path, verbose=True)
            
            if not results or len(results) == 0:
                logger.error("Classification returned no results")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Unable to classify image. Please use a clear dental X-ray image.'
                }), 400
            
            probs = results[0].probs
            if probs is None:
                logger.error("Classification returned no probabilities")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Unable to classify image. Please use a clear dental X-ray image.'
                }), 400
            
            top_class_idx = int(probs.top1)
            detected_type = classification_model.names[top_class_idx].lower()
            classification_confidence = float(probs.top1conf)
            
            # Define classification threshold
            CLASSIFICATION_THRESHOLD = 0.60  # 60% confidence threshold for classification
            
            logger.info(f"CLASSIFICATION RESULT: {detected_type} (confidence: {classification_confidence:.2%})")
            logger.info(f"User selected analysis type: {analysis_type}")
            logger.info(f"Classification threshold: {CLASSIFICATION_THRESHOLD:.0%}")
            
            is_intraoral = 'intraoral' in detected_type.lower()
            is_periapical = 'periapical' in detected_type.lower()
            is_invalid = 'invalid' in detected_type.lower()
            is_valid_dental = is_intraoral or is_periapical
            
            # Check if confidence meets threshold
            if classification_confidence < CLASSIFICATION_THRESHOLD:
                logger.warning(f"REJECTED: Classification confidence {classification_confidence:.2%} below {CLASSIFICATION_THRESHOLD:.0%} threshold")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Please upload an appropriate image',
                    'detected_type': detected_type,
                    'confidence': classification_confidence,
                    'hasClassificationError': True,
                    'isInvalidImage': True
                }), 400
            
            # Handle invalid images
            if is_invalid:
                logger.warning(f"REJECTED: Invalid image detected: {detected_type}")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Please upload an appropriate image',
                    'detected_type': detected_type,
                    'confidence': classification_confidence,
                    'hasClassificationError': True,
                    'isInvalidImage': True
                }), 400
                
            if not is_valid_dental:
                logger.warning(f"REJECTED: Non-dental image detected: {detected_type}")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Please upload an appropriate image',
                    'detected_type': detected_type,
                    'confidence': classification_confidence,
                    'hasClassificationError': True,
                    'isInvalidImage': True
                }), 400
            
            if analysis_type == 'intraoral' and is_periapical:
                logger.warning(f"REJECTED: User selected intraoral but uploaded periapical image")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Please upload an appropriate image',
                    'detected_type': detected_type,
                    'confidence': classification_confidence,
                    'hasClassificationError': True
                }), 400
            elif analysis_type == 'periapical' and is_intraoral:
                logger.warning(f"REJECTED: User selected periapical but uploaded intraoral image")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Please upload an appropriate image',
                    'detected_type': detected_type,
                    'confidence': classification_confidence,
                    'hasClassificationError': True
                }), 400
            
            if analysis_type == 'intraoral':
                yolo_model = intraoral_model
                logger.info(f"Using intraoral detection model")
            elif analysis_type == 'periapical':
                if periapical_model is None:
                    os.remove(temp_path)
                    return jsonify({'status': 'error', 'message': 'Periapical model not available'}), 400
                yolo_model = periapical_model
                logger.info(f"Using periapical detection model")
            else:
                logger.error(f"Invalid analysis type: {analysis_type}")
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Invalid analysis type specified.'
                }), 400
            
            os.remove(temp_path)
            
        except Exception as classify_error:
            logger.error(f"Classification failed: {classify_error}", exc_info=True)
            try:
                os.remove(temp_path)
            except:
                pass
            return jsonify({
                'status': 'error',
                'message': 'Unable to classify image type. Please ensure you are uploading a clear intraoral or periapical X-ray image.'
            }), 400
        
        # Reset file pointer for actual analysis
        file.seek(0)
        
        # Verify model is valid
        if yolo_model is None:
            logger.error(f"Model is None for analysis_type: {analysis_type}")
            return jsonify({'status': 'error', 'message': 'Detection model not available'}), 500
        
        logger.info(f"Using {analysis_type} detection model for analysis")

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        original_filename = secure_filename(file.filename)
        name, ext = os.path.splitext(original_filename)
        unique_filename = f"{name}_{timestamp}{ext}"
        filepath = os.path.join(UPLOAD_FOLDER, unique_filename)
        file.save(filepath)

        # Set confidence threshold
        conf_used = 0.25  # 25% threshold
        MIN_CONFIDENCE = 0.25
        imgsz_used = 640
        iou_threshold = 0.45  # NMS IOU threshold
        
        logger.info(f"Starting YOLO prediction with confidence threshold: {conf_used}, IOU: {iou_threshold}")
        
        results = yolo_model.predict(filepath, conf=conf_used, iou=iou_threshold, imgsz=imgsz_used, verbose=True)
        detections = []
        annotated_image_url = None
        
        logger.info(f"YOLO prediction complete. Results: {len(results)} result objects")
        if results and len(results) > 0:
            logger.info(f"First result has {len(results[0].boxes)} boxes")
            
        for r in results:
            try:
                names = getattr(r, 'names', None) or getattr(results, 'names', None) or yolo_model.names
            except Exception:
                names = yolo_model.names
            
            logger.info(f"Number of boxes in result: {len(r.boxes)}")
            
            num_boxes = 0
            for box in r.boxes:
                cls_id = int(box.cls.item())
                conf = float(box.conf.item())
                
                # Skip detections below minimum confidence threshold
                if conf < MIN_CONFIDENCE:
                    continue
                    
                label = names.get(cls_id, str(cls_id)) if isinstance(names, dict) else (
                    names[cls_id] if isinstance(names, (list, tuple)) and cls_id < len(names) else str(cls_id)
                )
                logger.info(f"Detection: class_id={cls_id}, label={label}, confidence={conf}")
                detections.append({
                    "label": label,
                    "confidence": round(conf, 3)
                })
                num_boxes += 1
            logger.info(f"YOLO detections: {num_boxes} boxes")

        # Define detection confidence threshold
        DETECTION_THRESHOLD = 0.40  # 40% threshold for displaying detections
        
        # For both intraoral and periapical analysis, filter to only show detections with 80%+ confidence
        if analysis_type in ['intraoral', 'periapical']:
            # Get highest confidence before filtering
            highest_conf = max([d["confidence"] for d in detections], default=0) if detections else 0
            
            # Filter detections to only include those with 80%+ confidence
            detections = [d for d in detections if d["confidence"] >= DETECTION_THRESHOLD]
            logger.info(f"Filtered {analysis_type} detections ({DETECTION_THRESHOLD*100:.0f}%+): {len(detections)} detections")
            logger.info(f"Highest detection confidence: {highest_conf*100:.1f}%")
            
            # Check if there are any detections with 80%+ confidence
            if len(detections) == 0:
                logger.warning(f"{analysis_type.capitalize()} analysis: No detections with {DETECTION_THRESHOLD*100:.0f}%+ confidence")
                if os.path.exists(filepath):
                    os.remove(filepath)
                return jsonify({
                    "status": "error",
                    "message": f"No dental conditions detected with sufficient confidence. Highest confidence: {highest_conf*100:.1f}%. Please upload a clearer {analysis_type} X-ray image.",
                    "error": "Please upload an appropriate image",
                    "highest_confidence": highest_conf,
                    "threshold_used": DETECTION_THRESHOLD,
                    "hasClassificationError": True
                }), 400
        
        top = max(detections, key=lambda x: x["confidence"], default=None)
        logger.info(f"Top detection: {top}")

        # Generate annotated image
        annotated_image_url = None
        try:
            original_img = cv2.imread(filepath)
            r0 = results[0]
            
            font_scale = 0.5
            font_thickness = 1
            box_thickness = 2
            
            # Check if this is a segmentation model (has masks)
            has_masks = hasattr(r0, 'masks') and r0.masks is not None
            logger.info(f"Checking for masks: has_masks={has_masks}, analysis_type={analysis_type}")
            
            # Use YOLO's built-in plot method for segmentation models
            if has_masks:
                # Start with original image to preserve colors
                annotated = original_img.copy()
                
                # Get mask data
                masks = r0.masks.data.cpu().numpy()
                boxes = r0.boxes
                
                # Define colors for each class (BGR format)
                # Mask colors (light for overlay)
                class_colors = {
                    'gingivitis': (0, 0, 255),          # Red
                    'healthy': (255, 200, 150),         # Light blue
                    'plaque': (200, 220, 240),          # Light beige
                    'calculus': (200, 220, 240),        # Light beige
                    'plaque-calculus': (200, 220, 240)  # Light beige
                }
                
                # Label background colors (darker for readability)
                label_bg_colors = {
                    'gingivitis': (0, 0, 200),          # Darker red
                    'healthy': (180, 120, 60),          # Much darker blue
                    'plaque': (120, 140, 160),          # Darker beige
                    'calculus': (120, 140, 160),        # Darker beige
                    'plaque-calculus': (120, 140, 160)  # Darker beige
                }
                
                # Draw each mask
                for i, (mask, box) in enumerate(zip(masks, boxes)):
                    conf = float(box.conf.item())
                    # For intraoral and periapical, show detections with 50%+ confidence
                    min_conf_for_display = DETECTION_THRESHOLD if analysis_type in ['intraoral', 'periapical'] else conf_used
                    if conf < min_conf_for_display:
                        continue
                    
                    cls_id = int(box.cls.item())
                    try:
                        names = getattr(r0, 'names', None) or yolo_model.names
                    except:
                        names = yolo_model.names
                    label = names.get(cls_id, str(cls_id)) if isinstance(names, dict) else (
                        names[cls_id] if isinstance(names, (list, tuple)) and cls_id < len(names) else str(cls_id)
                    )
                    
                    # Get color for this class
                    label_lower = label.lower()
                    color = class_colors.get(label_lower, (255, 0, 0))  # Default blue
                    
                    # Resize mask to image size
                    mask_resized = cv2.resize(mask, (annotated.shape[1], annotated.shape[0]))
                    mask_bool = mask_resized > 0.5
                    
                    # Apply colored overlay only on mask regions (30% opacity)
                    alpha = 0.3
                    for c in range(3):  # For each color channel
                        annotated[mask_bool, c] = (
                            annotated[mask_bool, c] * (1 - alpha) + color[c] * alpha
                        ).astype(np.uint8)
                    
                    # Draw bounding box
                    x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                    cv2.rectangle(annotated, (int(x1), int(y1)), (int(x2), int(y2)), color, 2)
                    
                    # Draw label with better readability
                    label_text = f"{label} {conf*100:.1f}%"
                    font_scale_label = 2.0
                    font_thickness_label = 4
                    (text_width, text_height), baseline = cv2.getTextSize(
                        label_text, cv2.FONT_HERSHEY_SIMPLEX, font_scale_label, font_thickness_label
                    )
                    
                    label_y = int(y1) - 12
                    if label_y < text_height + 12:
                        label_y = int(y1) + text_height + 12
                    
                    padding = 8
                    # Get darker background color for label
                    label_bg_color = label_bg_colors.get(label_lower, (100, 100, 100))
                    
                    # Draw darker colored background for label
                    cv2.rectangle(
                        annotated,
                        (int(x1), label_y - text_height - padding),
                        (int(x1) + text_width + padding * 2, label_y + padding),
                        label_bg_color,
                        -1
                    )
                    # Draw white text for better contrast
                    cv2.putText(
                        annotated,
                        label_text,
                        (int(x1) + padding, label_y),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        font_scale_label,
                        (255, 255, 255),
                        font_thickness_label
                    )
            else:
                # Draw bounding boxes for detection models
                annotated = original_img.copy()
                for box in r0.boxes:
                    x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                    cls_id = int(box.cls.item())
                    conf = float(box.conf.item())
                    
                    # For intraoral and periapical, show detections with 50%+ confidence
                    min_conf_for_display = DETECTION_THRESHOLD if analysis_type in ['intraoral', 'periapical'] else conf_used
                    if conf < min_conf_for_display:
                        continue
                    
                    try:
                        names = getattr(r0, 'names', None) or getattr(results, 'names', None) or yolo_model.names
                    except Exception:
                        names = yolo_model.names
                    label = names.get(cls_id, str(cls_id)) if isinstance(names, dict) else (
                        names[cls_id] if isinstance(names, (list, tuple)) and cls_id < len(names) else str(cls_id)
                    )
                    
                    # Determine color based on label
                    label_lower = label.lower()
                    if 'plaque' in label_lower or 'calculus' in label_lower or 'tartar' in label_lower:
                        box_color = (102, 153, 204)
                    elif 'healthy' in label_lower:
                        box_color = (235, 206, 135)
                    else:
                        box_color = (255, 0, 0)
                    
                    cv2.rectangle(annotated, (int(x1), int(y1)), (int(x2), int(y2)), box_color, box_thickness)
                    
                    label_text = f"{label} {conf*100:.1f}%"
                    (text_width, text_height), baseline = cv2.getTextSize(
                        label_text, cv2.FONT_HERSHEY_SIMPLEX, font_scale, font_thickness
                    )
                    
                    label_y = int(y1) - 5
                    if label_y < text_height + 5:
                        label_y = int(y1) + text_height + 5
                    
                    padding = 3
                    cv2.rectangle(
                        annotated,
                        (int(x1), label_y - text_height - padding),
                        (int(x1) + text_width + padding * 2, label_y + padding),
                        box_color,
                        -1
                    )
                    
                    cv2.putText(
                        annotated,
                        label_text,
                        (int(x1) + padding, label_y),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        font_scale,
                        (255, 255, 255),
                        font_thickness
                    )
            
            annotated_filename = f"{name}_{timestamp}_annotated{ext}"
            annotated_path = os.path.join(UPLOAD_FOLDER, annotated_filename)
            
            # Save image using cv2 (all images are in BGR format)
            cv2.imwrite(annotated_path, annotated)
            
            annotated_image_url = f"/uploads/{annotated_filename}"
        except Exception as ann_e:
            logger.warning(f"Failed to generate annotated image: {ann_e}")

        response_data = {
            "status": "success",
            "diagnosis": top["label"] if top else "N/A",
            "confidence": top["confidence"] if top else "N/A",
            "detections": detections,
            "annotated_image_url": annotated_image_url,
            "original_image_url": f"/uploads/{unique_filename}",
            "message": "No detections above threshold" if len(detections) == 0 else "",
            "analysis_type": analysis_type,
            "inference_params": {"conf": conf_used, "imgsz": imgsz_used}
        }
        
        # Memory cleanup
        try:
            if 'results' in locals():
                del results
            if 'original_img' in locals():
                del original_img
            if 'annotated' in locals():
                del annotated
            
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
                torch.cuda.synchronize()
                logger.info("Cleared CUDA cache")
            
            gc.collect()
            gc.collect()
            gc.collect()
            
            logger.info(f"Memory cleanup completed for {analysis_type} model")
        except Exception as cleanup_error:
            logger.warning(f"Cleanup error: {cleanup_error}")
        
        return jsonify(response_data)

    except Exception as e:
        logger.error(f"Analysis error: {str(e)}", exc_info=True)
        gc.collect()
        return jsonify({"status": "error", "message": str(e)}), 500

@bp.route('/save-image', methods=['POST'])
def save_image():
    """
    Save uploaded image to server
    """
    try:
        if 'image' not in request.files:
            return jsonify({'error': 'No image file provided'}), 400
        
        file = request.files['image']
        
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'error': 'File type not allowed'}), 400
        
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = secure_filename(file.filename)
        unique_filename = f"captured_{timestamp}_{filename}"
        file_path = os.path.join(UPLOAD_FOLDER, unique_filename)
        
        file.save(file_path)
        logger.info(f"Image saved: {file_path}")
        
        return jsonify({
            'status': 'success',
            'message': 'Image saved successfully',
            'filename': unique_filename,
            'path': file_path
        })
        
    except Exception as e:
        logger.error(f"Save image error: {str(e)}")
        return jsonify({'error': 'Failed to save image'}), 500
