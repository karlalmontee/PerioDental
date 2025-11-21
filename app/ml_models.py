"""
Machine Learning models initialization and management
"""
from ultralytics import YOLO
import numpy as np
import os
import logging

logger = logging.getLogger(__name__)

# Global model objects
intraoral_model = None
periapical_model = None
classification_model = None


def init_models(app):
    """Initialize YOLO models"""
    global intraoral_model, periapical_model, classification_model
    
    base_dir = os.path.dirname(os.path.dirname(__file__))
    
    # Load intraoral model
    intraoral_path = os.path.join(base_dir, app.config['INTRAORAL_MODEL_PATH'])
    if os.path.exists(intraoral_path):
        intraoral_model = YOLO(intraoral_path)
        logger.info(f"Loaded intraoral model: {intraoral_path}")
        logger.info(f"Intraoral classes: {intraoral_model.names}")
        _warmup_model(intraoral_model, "Intraoral")
    else:
        logger.error(f"Intraoral model not found: {intraoral_path}")
    
    # Load periapical model
    periapical_path = os.path.join(base_dir, app.config['PERIAPICAL_MODEL_PATH'])
    if os.path.exists(periapical_path):
        periapical_model = YOLO(periapical_path)
        logger.info(f"Loaded periapical model: {periapical_path}")
        logger.info(f"Periapical classes: {periapical_model.names}")
        _warmup_model(periapical_model, "Periapical")
    else:
        logger.warning(f"Periapical model not found: {periapical_path}")
    
    # Load classification model
    classification_path = os.path.join(base_dir, app.config['CLASSIFICATION_MODEL_PATH'])
    if os.path.exists(classification_path):
        classification_model = YOLO(classification_path)
        logger.info(f"Loaded classification model: {classification_path}")
        logger.info(f"Classification classes: {classification_model.names}")
    else:
        logger.warning(f"Classification model not found: {classification_path}")


def _warmup_model(model, name):
    """Warm up a YOLO model with a dummy prediction"""
    try:
        warmup_img = np.zeros((10, 10, 3), dtype=np.uint8)
        model.predict(warmup_img, conf=0.01, imgsz=32, verbose=False)
        logger.info(f"{name} model warm-up completed")
    except Exception as e:
        logger.warning(f"{name} model warm-up failed: {e}")


def get_intraoral_model():
    """Get intraoral detection model"""
    return intraoral_model


def get_periapical_model():
    """Get periapical segmentation model"""
    return periapical_model


def get_classification_model():
    """Get image classification model"""
    return classification_model
