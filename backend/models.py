"""
YOLO model loading and initialization
"""
from ultralytics import YOLO
import numpy as np
import os
import logging

logger = logging.getLogger(__name__)

# Global model variables
intraoral_model = None
periapical_model = None
classification_model = None

def load_models(intraoral_path, periapical_path, classification_path):
    """
    Load all YOLO models
    
    Args:
        intraoral_path: Path to intraoral model
        periapical_path: Path to periapical model
        classification_path: Path to classification model
    
    Returns:
        tuple: (intraoral_model, periapical_model, classification_model)
    """
    global intraoral_model, periapical_model, classification_model
    
    # Load intraoral model (required)
    intraoral_model = YOLO(intraoral_path)
    logger.info(f"Loaded intraoral YOLO model from: {intraoral_path}")
    logger.info(f"Intraoral model classes: {intraoral_model.names}")
    
    # Load periapical model (optional)
    if os.path.exists(periapical_path):
        periapical_model = YOLO(periapical_path)
        logger.info(f"Loaded periapical YOLO model from: {periapical_path}")
        logger.info(f"Periapical model classes: {periapical_model.names}")
    else:
        logger.warning(f"Periapical model not found at: {periapical_path}")
    
    # Load classification model (optional)
    if os.path.exists(classification_path):
        classification_model = YOLO(classification_path)
        logger.info(f"Loaded classification model from: {classification_path}")
        logger.info(f"Classification model classes: {classification_model.names}")
    else:
        logger.warning(f"Classification model not found at: {classification_path}")
    
    return intraoral_model, periapical_model, classification_model

def warmup_models():
    """
    Warm up YOLO models with dummy predictions
    """
    global intraoral_model, periapical_model
    
    # Warm up intraoral model
    try:
        _warmup_img = np.zeros((10, 10, 3), dtype=np.uint8)
        intraoral_model.predict(_warmup_img, conf=0.01, imgsz=32, verbose=False)
        logger.info("Intraoral YOLO model warm-up completed")
    except Exception as e:
        logger.warning(f"Intraoral YOLO warm-up failed (continuing): {e}")
    
    # Warm up periapical model
    if periapical_model:
        try:
            _warmup_img = np.zeros((10, 10, 3), dtype=np.uint8)
            periapical_model.predict(_warmup_img, conf=0.01, imgsz=32, verbose=False)
            logger.info("Periapical YOLO model warm-up completed")
        except Exception as e:
            logger.warning(f"Periapical YOLO warm-up failed (continuing): {e}")

def get_models():
    """
    Get loaded models
    
    Returns:
        tuple: (intraoral_model, periapical_model, classification_model)
    """
    return intraoral_model, periapical_model, classification_model
