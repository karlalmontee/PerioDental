"""
Image analysis routes (classification, detection, annotation)
"""
from flask import Blueprint, request, jsonify, current_app
from werkzeug.utils import secure_filename
from datetime import datetime
import cv2
import numpy as np
import torch
import gc
import os
import logging

from app.ml_models import get_intraoral_model, get_periapical_model, get_classification_model
from app.utils import allowed_file

logger = logging.getLogger(__name__)

bp = Blueprint('analysis', __name__)


def get_upload_folder():
    """Get upload folder path"""
    base_dir = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))
    upload_folder = os.path.join(base_dir, 'Image', 'captured image')
    os.makedirs(upload_folder, exist_ok=True)
    return upload_folder


@bp.route('/classify-image', methods=['POST'])
def classify_image():
    """Classify image as intraoral or periapical"""
    try:
        if 'image' not in request.files:
            return jsonify({'status': 'error', 'message': 'No image file provided'}), 400

        file = request.files['image']
        if file.filename == '':
            return jsonify({'status': 'error', 'message': 'No file selected'}), 400

        classification_model = get_classification_model()
        if classification_model is None:
            return jsonify({'status': 'error', 'message': 'Classification model not available'}), 400

        # Save temporary file
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        temp_filename = f"temp_classify_{timestamp}.jpg"
        temp_path = os.path.join(get_upload_folder(), temp_filename)
        file.save(temp_path)

        try:
            # Run classification
            results = classification_model.predict(temp_path, verbose=False)
            
            if results and len(results) > 0:
                probs = results[0].probs
                if probs is not None:
                    top_class_idx = int(probs.top1)
                    confidence = float(probs.top1conf)
                    class_name = classification_model.names[top_class_idx].lower()
                    
                    logger.info(f"Classification result: {class_name} ({confidence:.2%})")
                    
                    # Clean up temp file
                    try:
                        os.remove(temp_path)
                    except:
                        pass
                    
                    return jsonify({
                        'status': 'success',
                        'image_type': class_name,
                        'confidence': confidence
                    })
            
            return jsonify({'status': 'error', 'message': 'Classification failed'}), 500
            
        except Exception as e:
            logger.error(f"Classification error: {str(e)}")
            try:
                os.remove(temp_path)
            except:
                pass
            return jsonify({'status': 'error', 'message': str(e)}), 500

    except Exception as e:
        logger.error(f"Classify image error: {str(e)}")
        return jsonify({'status': 'error', 'message': str(e)}), 500


@bp.route('/analyze', methods=['POST'])
def analyze_image():
    """Analyze dental image for conditions"""
    try:
        if 'image' not in request.files:
            return jsonify({'status': 'error', 'message': 'No image file provided'}), 400

        file = request.files['image']
        if file.filename == '':
            return jsonify({'status': 'error', 'message': 'No file selected'}), 400

        analysis_type = request.form.get('analysis_type', 'intraoral')
        logger.info(f"Analysis type requested: {analysis_type}")
        
        # STEP 1: Validate image type with classification model
        classification_model = get_classification_model()
        if classification_model is None:
            return jsonify({
                'status': 'error',
                'message': 'Classification system unavailable'
            }), 500
        
        # Save temp file for classification
        file.seek(0)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        temp_filename = f"temp_classify_{timestamp}.jpg"
        temp_path = os.path.join(get_upload_folder(), temp_filename)
        file.save(temp_path)
        
        try:
            # Classify image
            logger.info(f"STEP 1: Classifying image")
            results = classification_model.predict(temp_path, verbose=True)
            
            if not results or len(results) == 0 or results[0].probs is None:
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Unable to classify image'
                }), 400
            
            probs = results[0].probs
            top_class_idx = int(probs.top1)
            detected_type = classification_model.names[top_class_idx].lower()
            classification_confidence = float(probs.top1conf)
            
            logger.info(f"Classification: {detected_type} ({classification_confidence:.2%})")
            
            # Validate image type
            is_intraoral = 'intraoral' in detected_type
            is_periapical = 'periapical' in detected_type
            
            if not (is_intraoral or is_periapical):
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Incorrect Image Type: Only dental X-ray images are accepted',
                    'detected_type': detected_type
                }), 400
            
            # Check if detected type matches user selection
            if analysis_type == 'intraoral' and is_periapical:
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Please upload an intraoral image',
                    'detected_type': detected_type
                }), 400
            elif analysis_type == 'periapical' and is_intraoral:
                os.remove(temp_path)
                return jsonify({
                    'status': 'error',
                    'message': 'Please upload a periapical image',
                    'detected_type': detected_type
                }), 400
            
            # Select appropriate model
            if analysis_type == 'intraoral':
                yolo_model = get_intraoral_model()
            else:
                yolo_model = get_periapical_model()
                if yolo_model is None:
                    os.remove(temp_path)
                    return jsonify({'status': 'error', 'message': 'Periapical model not available'}), 400
            
            os.remove(temp_path)
            
        except Exception as e:
            logger.error(f"Classification failed: {e}")
            try:
                os.remove(temp_path)
            except:
                pass
            return jsonify({
                'status': 'error',
                'message': 'Unable to classify image type'
            }), 400
        
        # STEP 2: Run detection/segmentation
        file.seek(0)
        
        if yolo_model is None:
            return jsonify({'status': 'error', 'message': 'Detection model not available'}), 500
        
        # Save image for analysis
        original_filename = secure_filename(file.filename)
        name, ext = os.path.splitext(original_filename)
        unique_filename = f"{name}_{timestamp}{ext}"
        filepath = os.path.join(get_upload_folder(), unique_filename)
        file.save(filepath)

        # Run detection
        conf_threshold = current_app.config['CONFIDENCE_THRESHOLD']
        iou_threshold = current_app.config['IOU_THRESHOLD']
        img_size = current_app.config['IMAGE_SIZE']
        
        logger.info(f"Running detection: conf={conf_threshold}, iou={iou_threshold}")
        
        results = yolo_model.predict(filepath, conf=conf_threshold, iou=iou_threshold, 
                                     imgsz=img_size, verbose=True)
        
        detections = []
        
        for r in results:
            names = getattr(r, 'names', None) or yolo_model.names
            
            for box in r.boxes:
                cls_id = int(box.cls.item())
                conf = float(box.conf.item())
                
                if conf < conf_threshold:
                    continue
                
                label = names.get(cls_id, str(cls_id)) if isinstance(names, dict) else \
                        (names[cls_id] if isinstance(names, (list, tuple)) and cls_id < len(names) else str(cls_id))
                
                detections.append({
                    "label": label,
                    "confidence": round(conf, 3)
                })
        
        top = max(detections, key=lambda x: x["confidence"], default=None)
        
        # Generate annotated image
        annotated_image_url = None
        try:
            original_img = cv2.imread(filepath)
            r0 = results[0]
            
            has_masks = hasattr(r0, 'masks') and r0.masks is not None
            
            if has_masks and analysis_type == 'periapical':
                # Use YOLO's built-in visualization for segmentation
                annotated = r0.plot(conf=True, line_width=2, font_size=10, 
                                   labels=True, boxes=True, masks=True)
                if len(annotated.shape) == 3 and annotated.shape[2] == 3:
                    annotated = cv2.cvtColor(annotated, cv2.COLOR_RGB2BGR)
            else:
                # Draw bounding boxes
                annotated = _draw_bounding_boxes(original_img, r0, yolo_model, conf_threshold)
            
            annotated_filename = f"{name}_{timestamp}_annotated{ext}"
            annotated_path = os.path.join(get_upload_folder(), annotated_filename)
            cv2.imwrite(annotated_path, annotated)
            annotated_image_url = f"/uploads/{annotated_filename}"
            
        except Exception as e:
            logger.warning(f"Failed to generate annotated image: {e}")

        response_data = {
            "status": "success",
            "diagnosis": top["label"] if top else "N/A",
            "confidence": top["confidence"] if top else "N/A",
            "detections": detections,
            "annotated_image_url": annotated_image_url,
            "original_image_url": f"/uploads/{unique_filename}",
            "message": "No detections above threshold" if len(detections) == 0 else "",
            "analysis_type": analysis_type
        }
        
        # Memory cleanup
        _cleanup_memory(results)
        
        return jsonify(response_data)

    except Exception as e:
        logger.error(f"Analysis error: {str(e)}", exc_info=True)
        gc.collect()
        return jsonify({"status": "error", "message": str(e)}), 500


def _draw_bounding_boxes(img, result, model, conf_threshold):
    """Draw bounding boxes on image"""
    annotated = img.copy()
    font_scale = 0.5
    font_thickness = 1
    box_thickness = 2
    
    names = getattr(result, 'names', None) or model.names
    
    for box in result.boxes:
        x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
        cls_id = int(box.cls.item())
        conf = float(box.conf.item())
        
        if conf < conf_threshold:
            continue
        
        label = names.get(cls_id, str(cls_id)) if isinstance(names, dict) else \
                (names[cls_id] if isinstance(names, (list, tuple)) and cls_id < len(names) else str(cls_id))
        
        # Determine color based on label
        label_lower = label.lower()
        if 'plaque' in label_lower or 'calculus' in label_lower or 'tartar' in label_lower:
            box_color = (102, 153, 204)  # Light brown
        elif 'healthy' in label_lower:
            box_color = (235, 206, 135)  # Light blue
        else:
            box_color = (255, 0, 0)  # Blue
        
        # Draw box
        cv2.rectangle(annotated, (int(x1), int(y1)), (int(x2), int(y2)), box_color, box_thickness)
        
        # Draw label
        label_text = f"{label} {conf*100:.1f}%"
        (text_width, text_height), _ = cv2.getTextSize(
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
    
    return annotated


def _cleanup_memory(results):
    """Cleanup memory after inference"""
    try:
        if 'results' in locals():
            del results
        
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
            torch.cuda.synchronize()
            logger.info("Cleared CUDA cache")
        
        gc.collect()
        gc.collect()
        gc.collect()
        
    except Exception as e:
        logger.warning(f"Cleanup error: {e}")


@bp.route('/save-image', methods=['POST'])
def save_image():
    """Save captured image"""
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
        file_path = os.path.join(get_upload_folder(), unique_filename)
        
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
