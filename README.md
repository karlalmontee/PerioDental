# PerioDental Web Application

A comprehensive AI-powered web application for periodontal disease detection and patient management designed for dental professionals.

## Overview

PerioDental is a decision-support tool that assists dentists and oral health professionals in the early detection and monitoring of periodontal diseases including gingivitis and periodontitis. The system uses YOLO (You Only Look Once) deep learning model for real-time image analysis of oral cavity images.

**Important**: This system is intended as a decision-support tool, not a replacement for professional diagnosis. All AI-generated results should be verified by professional examination.

## Key Features

### 🎨 **User Interface**
- Modern, responsive design with gradient themes
- Smooth page transitions and animations
- Professional branding with custom logo
- Mobile-friendly interface

### 🔐 **Authentication System**
- User registration and login
- Session-based authentication
- Secure password handling
- Email validation

### 📊 **Dashboard**
- Overview of patient statistics
- KPI cards showing total patients, periodontitis cases, and average AI confidence
- Diagnosis distribution chart
- Recent activity tracking
- Quick access to analysis tools

### 🦷 **AI-Powered Analysis**
- Real-time periodontal disease detection using YOLO model
- Support for multiple image input methods (upload or camera capture)
- Detects four main conditions:
  - Healthy Gums
  - Plaque/Tartar/Calculus
  - Gingivitis
  - Periodontitis
- Confidence scoring for each detection
- Annotated images showing detected regions
- Two-pass inference system for improved accuracy

### 👥 **Patient Management**
- Add new patient records with demographic information
- View and search patient list
- Delete patient records
- Link analysis results to patient profiles
- Compare images side-by-side

### 📸 **Image Capture & Upload**
- Drag-and-drop file upload
- Real-time camera capture
- Support for multiple image formats (PNG, JPG, JPEG, GIF, BMP)
- Maximum file size: 16MB
- Image preview before analysis

## Application Architecture

### File Structure

```
PerioDental/
├── app.py                  # Flask backend server with YOLO integration
├── index.html              # Main HTML structure
├── styles.css              # Complete styling and animations
├── script.js               # Frontend logic and interactivity
├── best.pt                 # YOLO model weights
├── requirements.txt        # Python dependencies
├── README.md              # This documentation
├── Image/                 # Application assets
│   ├── PerioDental_transparent and with text.png
│   ├── PerioDental_transparent.png
│   └── captured image/    # Saved camera captures
├── uploads/               # Temporary uploaded images
└── db/                    # Database files (optional)
```

## Setup Instructions

### Prerequisites
- Python 3.7 or higher
- Modern web browser with camera access

### Installation

1. **Install Python dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

2. **Run the application:**
   ```bash
   python app.py
   ```

3. **Access the application:**
   - Open your browser and go to: `http://localhost:5000`
   - The application will start with the landing page

## Application Flow

### 1. Landing Page
- **Purpose**: Welcome screen and application entry point
- **Features**:
  - Animated PerioDental logo with glow effects
  - "Proceed" button to start the application
  - Dark gradient background for professional appearance
- **User Action**: Click "Proceed" to continue

### 2. Loading Screen
- **Purpose**: Transition screen between pages
- **Duration**: 2 seconds
- **Features**: Animated spinner with loading text
- **Flow**: Automatically transitions to Description Page

### 3. Description Page
- **Purpose**: Inform users about the application and obtain consent
- **Content**:
  - Application overview and purpose
  - Classification categories (Healthy, Plaque/Tartar, Gingivitis, Periodontitis)
  - AI model capabilities and limitations
  - Terms and conditions
  - User agreement checkbox
- **User Actions**:
  - Read terms and conditions
  - Check the agreement checkbox
  - Click "Continue" to proceed or "Exit" to return to landing page
- **Validation**: Continue button is disabled until checkbox is checked

### 4. Authentication Page
- **Purpose**: User login and registration
- **Features**:
  - **Login Tab**:
    - Email and password fields
    - Password visibility toggle
    - Back button to return to description page
    - Submit button to authenticate
  - **Sign Up Tab**:
    - First name and last name fields
    - Dental clinic name
    - Phone number
    - Email address
    - Password and confirm password fields
    - Password visibility toggles
    - Form validation (password length, matching passwords, email format)
- **Backend Integration**:
  - POST `/login` - Authenticates user and creates session
  - POST `/signup` - Registers new user and creates session
  - Session-based authentication using Flask sessions
- **User Actions**:
  - Switch between Login and Sign Up tabs
  - Fill in credentials
  - Submit form
  - On success: Navigate to Dashboard
  - On error: Display error message

### 5. Dashboard Page
- **Purpose**: Central hub for all application features
- **Layout**: Sidebar navigation + Main content area

#### Sidebar Navigation
- **Dashboard**: Overview and statistics
- **Patients**: Dropdown menu
  - Add Patient
  - View Patient List
- **Quick Analysis**: Direct access to image analysis
- **Account Settings**: User profile management
- **Logout**: End session

#### Dashboard Overview Section
- **KPI Cards**:
  - Total Patients: Count of all patient records
  - Periodontitis Cases: Count of periodontitis diagnoses
  - Average AI Confidence: Mean confidence score across all analyses
- **Charts**:
  - Diagnosis Distribution: Donut chart showing breakdown of conditions
  - Recent Activity: List of recent patient additions and analyses
- **Quick Analysis Button**: Navigate directly to analysis page

#### Add Patient Section
- **Purpose**: Create new patient record before analysis
- **Form Fields**:
  - First Name (required)
  - Last Name (required)
  - Age (required, numeric, 0-150)
  - Gender (required, dropdown: Male/Female/Other)
  - Date of Birth (required, format: YYYY-MM-DD)
  - Current Date (required, format: YYYY-MM-DD)
- **Validation**:
  - All fields required
  - Age must be numeric
  - Dates must be valid YYYY-MM-DD format
- **User Actions**:
  - Fill in patient information
  - Click "Proceed" to navigate to Analysis Page
  - Click "Discard" to clear form
  - Click back button to return to Patients section
- **Flow**: After clicking Proceed, patient name is stored and user is directed to Analysis Page in "fromAddPatient" mode

#### Patient List Section
- **Purpose**: View and manage all patient records
- **Features**:
  - Searchable table with real-time filtering
  - Columns: First Name, Last Name, Age, Gender, Date, Diagnosis, Confidence, Actions
  - **Actions per row**:
    - View: Navigate to Compare Page showing analysis results
    - Delete: Remove patient record (with confirmation modal)
- **Search**: Real-time filtering across all table columns
- **Empty State**: Shows message when no records exist

#### Upload Checkup Section
- **Purpose**: Quick access to analysis without creating patient record
- **Features**: Large button to navigate to Analysis Page
- **Flow**: Navigate to Analysis Page in "generic" mode

### 6. Analysis Page (Upload Page)
- **Purpose**: Capture or upload images for AI analysis
- **Layout**: Two tabs (Upload Image / Open Camera) + Analysis Results Card

#### Upload Image Tab
- **Features**:
  - Drag-and-drop upload zone
  - Click to browse files
  - Image preview after selection
  - Analyze and Discard buttons
- **Supported Formats**: PNG, JPG, JPEG, GIF, BMP
- **Max File Size**: 16MB
- **User Flow**:
  1. Upload or drag-drop image
  2. Preview appears with action buttons
  3. Click "Analyze" to send to backend
  4. Results appear in side card
  5. Click "Discard" to remove and start over

#### Open Camera Tab
- **Features**:
  - Live camera feed
  - Capture button
  - Stop camera button
  - Preview of captured image
  - Analyze and Discard buttons
- **User Flow**:
  1. Click "Start Camera" to activate webcam
  2. Position camera for dental image
  3. Click "Capture" to take photo
  4. Camera stops automatically
  5. Preview appears with action buttons
  6. Click "Analyze" to send to backend
  7. Results appear in side card
  8. Click "Discard" to retake photo

#### Analysis Results Card
- **Displays**:
  - Patient name (if from Add Patient flow)
  - Annotated image with bounding boxes
  - Detection table showing:
    - Detected conditions
    - Confidence scores for each detection
- **Actions**:
  - "Add to Patient Record" button (only in fromAddPatient mode)
    - Saves analysis results linked to patient
    - Navigates to Patient List
    - Updates dashboard metrics

#### Backend Analysis Process
1. **Image Upload**: Frontend sends image as FormData to `/analyze` endpoint
2. **YOLO Inference Pass 1**:
   - Confidence threshold: 0.10
   - Image size: 640px
   - Detects periodontal conditions
3. **YOLO Inference Pass 2** (if no detections):
   - Confidence threshold: 0.01 (more permissive)
   - Image size: 960px (larger for better detection)
   - Retry detection
4. **Annotation Generation**:
   - Creates annotated image with bounding boxes
   - Saves to uploads folder
   - Returns URL to frontend
5. **Response Format**:
   ```json
   {
     "status": "success",
     "diagnosis": "Gingivitis",
     "confidence": 0.85,
     "detections": [
       {"label": "Gingivitis", "confidence": 0.85},
       {"label": "Plaque", "confidence": 0.72}
     ],
     "annotated_image_url": "/uploads/image_annotated.jpg",
     "inference_params": {"pass": 1, "conf": 0.10, "imgsz": 640}
   }
   ```

### 7. Compare Page
- **Purpose**: View detailed analysis results with side-by-side comparison
- **Triggered**: When clicking "View" on a patient record
- **Layout**: Three cards in a row

#### Card 1: Selected Image
- **Displays**:
  - Original (non-annotated) image
  - Patient information:
    - Full name
    - Date of analysis
    - Age
- **Back Button**: Returns to Patient List

#### Card 2: Labeled Image
- **Displays**:
  - Annotated image with bounding boxes
  - Analysis information:
    - Detected conditions (unique labels)
    - Number of detections
    - Average confidence
    - Highest confidence
    - Lowest confidence

#### Card 3: Upload for Comparison
- **Purpose**: Upload another image to compare with current analysis
- **Features**:
  - Drag-and-drop upload zone
  - Click to browse files
  - Image preview after selection
  - Change Image button
- **Use Case**: Compare current image with previous checkup images

### 8. Modals

#### Confirmation Modal
- **Purpose**: Confirm navigation away from analysis page
- **Trigger**: Clicking back button during analysis
- **Actions**: Yes (proceed) / No (cancel)

#### Delete Patient Modal
- **Purpose**: Confirm deletion of patient record
- **Trigger**: Clicking Delete button in Patient List
- **Warning**: "This action cannot be undone"
- **Actions**: Delete (confirm) / Cancel

## Data Flow

### Patient Record Structure
```javascript
{
  id: 'rec_abc123',
  firstName: 'John',
  lastName: 'Doe',
  age: 45,
  gender: 'Male',
  currentDate: '2024-01-15',
  diagnosis: 'Gingivitis',
  confidence: '85.0%',
  imageUrl: '/uploads/image_annotated.jpg',
  originalImageUrl: '/uploads/image.jpg',
  detections: [
    {label: 'Gingivitis', confidence: 0.85},
    {label: 'Plaque', confidence: 0.72}
  ]
}
```

### Session Management
- **Storage**: Flask server-side sessions
- **Duration**: Until logout or browser close
- **Data Stored**:
  - user_id (username/email)
  - user_email
- **Protected Routes**: None currently (all routes accessible)

### In-Memory Storage
- **Patient Records**: Stored in JavaScript array `patientRecords[]`
- **Persistence**: Session only (clears on page refresh)
- **Future Enhancement**: Integrate with database for permanent storage

## Backend API Endpoints

### Authentication Endpoints

#### `POST /login`
- **Purpose**: Authenticate user and create session
- **Request Body**:
  ```json
  {
    "username": "user@example.com",
    "password": "password123"
  }
  ```
- **Success Response** (200):
  ```json
  {
    "status": "success",
    "message": "Login successful",
    "user": {
      "username": "user@example.com",
      "email": "user@example.com"
    }
  }
  ```
- **Error Responses**:
  - 400: Missing username or password
  - 401: Invalid credentials
  - 500: Server error

#### `POST /signup`
- **Purpose**: Register new user and create session
- **Request Body**:
  ```json
  {
    "username": "user@example.com",
    "email": "user@example.com",
    "password": "password123",
    "confirm_password": "password123"
  }
  ```
- **Validation**:
  - All fields required
  - Passwords must match
  - Password minimum 6 characters
  - Username and email must be unique
- **Success Response** (200):
  ```json
  {
    "status": "success",
    "message": "Account created successfully",
    "user": {
      "username": "user@example.com",
      "email": "user@example.com"
    }
  }
  ```
- **Error Responses**:
  - 400: Validation error
  - 409: Username or email already exists
  - 500: Server error

#### `POST /logout`
- **Purpose**: Clear user session
- **Response** (200):
  ```json
  {
    "status": "success",
    "message": "Logged out successfully"
  }
  ```

#### `GET /check-auth`
- **Purpose**: Check if user is authenticated
- **Response** (200):
  ```json
  {
    "authenticated": true,
    "user": {
      "username": "user@example.com",
      "email": "user@example.com"
    }
  }
  ```

### Analysis Endpoints

#### `POST /analyze`
- **Purpose**: Analyze dental image using YOLO model
- **Request**: Multipart form data with image file
- **Process**:
  1. Validate image file
  2. Save to uploads folder
  3. Run YOLO inference (two-pass system)
  4. Generate annotated image
  5. Return results
- **Success Response** (200):
  ```json
  {
    "status": "success",
    "diagnosis": "Gingivitis",
    "confidence": 0.85,
    "detections": [
      {"label": "Gingivitis", "confidence": 0.850},
      {"label": "Plaque", "confidence": 0.720}
    ],
    "annotated_image_url": "/uploads/image_annotated.jpg",
    "message": "",
    "inference_params": {
      "pass": 1,
      "conf": 0.10,
      "imgsz": 640
    }
  }
  ```
- **Error Responses**:
  - 400: No image file provided or no file selected
  - 500: Analysis error

#### `POST /save-image`
- **Purpose**: Save captured camera image to disk
- **Request**: Multipart form data with image file
- **Success Response** (200):
  ```json
  {
    "status": "success",
    "message": "Image saved successfully",
    "filename": "captured_20240115_143022_image.jpg",
    "path": "/path/to/saved/image.jpg"
  }
  ```
- **Error Responses**:
  - 400: No image file or invalid file type
  - 500: Save error

### Utility Endpoints

#### `GET /`
- **Purpose**: Serve main HTML application
- **Response**: index.html file

#### `GET /<path:filename>`
- **Purpose**: Serve static files (CSS, JS, images)
- **Response**: Requested file from project directory

#### `GET /uploads/<path:filename>`
- **Purpose**: Serve uploaded and annotated images
- **Response**: Image file from uploads folder

#### `GET /health`
- **Purpose**: Health check for monitoring
- **Response** (200):
  ```json
  {
    "status": "healthy",
    "message": "PerioDental API is running"
  }
  ```

### Error Handlers

#### 413 - File Too Large
```json
{
  "error": "File too large. Maximum size is 16MB"
}
```

#### 404 - Not Found
```json
{
  "error": "Endpoint not found"
}
```

#### 500 - Internal Server Error
```json
{
  "error": "Internal server error"
}
```

## Technical Details

### Frontend Technologies
- **HTML5**: Semantic markup with modern features
- **CSS3**: 
  - Responsive design with flexbox and grid
  - Gradient backgrounds and animations
  - Custom animations (fadeIn, slideIn, pulse effects)
  - Modal overlays and transitions
- **JavaScript (ES6+)**: 
  - Async/await for API calls
  - Event-driven architecture
  - DOM manipulation
  - Form validation
  - Session storage management
- **Camera API**: Uses `getUserMedia()` for webcam access
- **File API**: FileReader for image preview
- **Canvas API**: Image capture from video stream

### Backend Technologies
- **Flask 2.x**: Lightweight Python web framework
- **Flask-CORS**: Cross-origin resource sharing
- **Ultralytics YOLO**: Deep learning model for object detection
- **OpenCV (cv2)**: Image processing and annotation
- **NumPy**: Array operations for image data
- **Werkzeug**: Secure filename handling

### YOLO Model Implementation
- **Model**: YOLOv8 (Ultralytics)
- **Model File**: `best.pt` (trained weights)
- **Classes Detected**:
  1. Healthy Gums
  2. Plaque/Tartar/Calculus
  3. Gingivitis
  4. Periodontitis
- **Inference Strategy**:
  - **Pass 1**: conf=0.10, imgsz=640 (balanced precision/recall)
  - **Pass 2**: conf=0.01, imgsz=960 (high recall for difficult cases)
- **Model Warm-up**: Performed at startup to reduce first-request latency
- **Output**: Bounding boxes with class labels and confidence scores

### Security Features
- **File Validation**:
  - Allowed extensions: PNG, JPG, JPEG, GIF, BMP
  - Maximum file size: 16MB
  - Secure filename sanitization
- **Session Management**:
  - Server-side sessions
  - Secret key for session encryption
  - Session timeout on browser close
- **CORS Configuration**: Enabled for all routes
- **Error Handling**: Comprehensive error responses with appropriate HTTP status codes

### Dependencies

#### Python Requirements (requirements.txt)
```
Flask==2.3.0
Flask-CORS==4.0.0
ultralytics==8.0.0
opencv-python==4.8.0
numpy==1.24.0
Werkzeug==2.3.0
```

#### Browser Requirements
- Modern browser with ES6+ support
- WebRTC support for camera access
- Canvas API support
- Minimum versions:
  - Chrome 60+
  - Firefox 55+
  - Safari 11+
  - Edge 79+

## Browser Compatibility

- Chrome 60+
- Firefox 55+
- Safari 11+
- Edge 79+

## Development

### Running in Development Mode
```bash
python app.py
```

### Production Deployment
For production deployment, consider:
- Using a production WSGI server (Gunicorn, uWSGI)
- Setting up proper environment variables
- Configuring HTTPS
- Implementing proper logging
- Adding database integration if needed

## Troubleshooting

### Common Issues

1. **Camera not working:**
   - Ensure HTTPS is enabled (required for camera access)
   - Check browser permissions
   - Try refreshing the page

2. **File upload fails:**
   - Check file size (max 16MB)
   - Ensure file type is supported
   - Check browser console for errors

3. **Backend connection issues:**
   - Verify Flask server is running
   - Check port 5000 is available
   - Review console logs for errors

## License

This project is created for educational and development purposes.

## Support

For technical support or questions, please check the console logs and browser developer tools for error messages. 