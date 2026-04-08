# PerioDental – AI-Powered Periodontal Disease Detection Web Application

## Description

PerioDental is a web-based application designed to assist dental professionals in detecting and analyzing periodontal diseases using artificial intelligence. The system leverages YOLOv8 deep learning models to analyze intraoral and periapical dental images, classify conditions, and provide AI-generated recommendations through Google Gemini integration — enabling faster and more accurate dental diagnostics.

## Features

- **AI-Powered Image Analysis** – Upload and analyze dental radiographs using YOLOv8 object detection and classification models
- **Periodontal Disease Detection** – Automatically detect and localize periodontal conditions in intraoral and periapical images
- **AI Recommendations** – Receive intelligent treatment suggestions powered by Google Gemini
- **Patient Management** – Register, manage, and track patient records and dental history
- **Patient History Tracking** – Maintain a comprehensive history of diagnoses and findings per patient
- **Findings Management** – Record, review, and manage clinical findings from image analyses
- **User Authentication** – Secure login system for both dental professionals and patients
- **RESTful API** – Clean, modular API architecture built with Flask Blueprints

## Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/karlalmontee/PerioDental.git
   cd PerioDental
   ```

2. **Create a virtual environment**
   ```bash
   python -m venv venv
   source venv/bin/activate        # On macOS/Linux
   venv\Scripts\activate           # On Windows
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment variables**
   - Set up your database connection and API keys (e.g., Google Gemini API key) as needed in the backend configuration.

5. **Run the application**
   ```bash
   python app.py
   ```

6. **Access the application**
   - Open your browser and navigate to `http://localhost:5000`

## Usage

1. **Log in** as a dental professional or patient using the authentication system.
2. **Register patients** and manage their profiles through the patient management module.
3. **Upload dental images** (intraoral or periapical radiographs) for AI-powered analysis.
4. **Review detection results** including identified periodontal conditions and their locations.
5. **View AI-generated recommendations** for treatment based on the analysis findings.
6. **Track patient history** to monitor conditions over time.

## Technologies Used

- **Backend:** Python, Flask
- **AI/ML:** YOLOv8 (Ultralytics), PyTorch
- **AI Recommendations:** Google Gemini API
- **Frontend:** HTML, CSS, JavaScript
- **Database:** MongoDB Database
- **Architecture:** Flask Blueprints, Factory Pattern, RESTful API

## Authors

- **Benz Karl Almonte**
- **Jechelle Mae Maquiling**
- **Jannica Trivino**
