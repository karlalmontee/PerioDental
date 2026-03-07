/**
 * database.js - Database API Functions
 * All fetch calls to the backend for data persistence
 */

async function savePatientToDatabase(patientRecord) {
    /**
     * Save patient record to MongoDB
     * @param {Object} patientRecord - Patient record object
     * @returns {Promise<string|null>} - Patient ID or null if failed
     */
    try {
        const patientData = {
            firstname: patientRecord.firstName,
            lastname: patientRecord.lastName,
            age: patientRecord.age,
            gender: patientRecord.gender,
            dob: patientRecord.dob || null,
            date_checkup: patientRecord.currentDate,
            diagnosis: patientRecord.diagnosis,
            confidence: patientRecord.confidence
        };

        console.log(' SAVE PATIENT - Step 1: Prepared data:', patientData);
        console.log(' SAVE PATIENT - Step 2: Sending to http://localhost:5000/save-patient');

        const response = await fetch('http://localhost:5000/save-patient', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(patientData)
        });

        console.log(' SAVE PATIENT - Step 3: Response status:', response.status);
        console.log(' SAVE PATIENT - Step 3: Response ok:', response.ok);

        if (!response.ok) {
            const errorData = await response.json();
            console.error(' SAVE PATIENT - ERROR RESPONSE:', errorData);
            console.error(' SAVE PATIENT - Status code:', response.status);
            
            // Show user-friendly error
            if (response.status === 401) {
                alert('Session expired. Please log in again.');
            } else if (response.status === 404) {
                alert('User not found. Please log out and log in again.');
            } else {
                alert('Failed to save patient: ' + (errorData.error || 'Unknown error'));
            }
            
            throw new Error(errorData.error || 'Failed to save patient');
        }

        const result = await response.json();
        console.log(' SAVE PATIENT - SUCCESS:', result);
        console.log(' SAVE PATIENT - Patient ID:', result.patient_id);
        return result.patient_id;
    } catch (error) {
        console.error(' SAVE PATIENT - EXCEPTION:', error);
        console.error(' SAVE PATIENT - Error message:', error.message);
        console.error(' SAVE PATIENT - Error stack:', error.stack);
        return null;
    }
}

async function checkExistingFindings(patientId) {
    /**
     * Check if findings already exist for a patient
     * @param {string} patientId - Patient ID from MongoDB
     * @returns {Promise<Object|null>} - Existing findings or null
     */
    try {
        const response = await fetch(`http://localhost:5000/get-findings/${patientId}`, {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            return null;
        }

        const result = await response.json();
        if (result.status === 'success' && result.findings && result.findings.length > 0) {
            // Return the most recent findings
            return result.findings[0];
        }
        return null;
    } catch (error) {
        console.error('Error checking existing findings:', error);
        return null;
    }
}

async function updateFindingsCompareImages(findingsId, compareImages) {
    /**
     * Update only the compare_images array in existing findings
     * @param {string} findingsId - Findings ID from MongoDB
     * @param {Array} compareImages - Array of comparison images
     * @returns {Promise<boolean>} - Success status
     */
    try {
        const response = await fetch('http://localhost:5000/update-findings-comparisons', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({
                findings_id: findingsId,
                compare_images: compareImages
            })
        });

        if (!response.ok) {
            return false;
        }

        const result = await response.json();
        return result.status === 'success';
    } catch (error) {
        console.error('Error updating findings comparisons:', error);
        return false;
    }
}

async function saveFindingsToDatabase(patientId, compareData) {
    /**
     * Save findings (compare page data) to MongoDB
     * @param {string} patientId - Patient ID from MongoDB
     * @param {Object} compareData - Compare page data
     * @returns {Promise<string|null>} - Findings ID or null if failed
     */
    try {
        const findingsData = {
            patient_id: patientId,
            selected_image: {
                image_url: compareData.selectedImage.imageUrl,
                patient_name: compareData.selectedImage.patientName,
                date: compareData.selectedImage.date,
                age: compareData.selectedImage.age
            },
            labeled_image: {
                image_url: compareData.labeledImage.imageUrl,
                detected_conditions: compareData.labeledImage.detectedConditions,
                num_detections: parseInt(compareData.labeledImage.numDetections) || 0,
                avg_confidence: parseFloat(compareData.labeledImage.avgConfidence) || 0,
                highest_confidence: parseFloat(compareData.labeledImage.highestConfidence) || 0,
                lowest_confidence: parseFloat(compareData.labeledImage.lowestConfidence) || 0,
                detections: Array.isArray(compareData.labeledImage.detections) ? compareData.labeledImage.detections : []
            },
            compare_images: compareData.compareImages
        };
        
        // Add periapical data if it exists
        if (compareData.periapical) {
            console.log('=== CONVERTING PERIAPICAL DATA FOR DATABASE ===');
            console.log('Input periapical data:', compareData.periapical);
            
            // Calculate periapical confidence statistics
            const periapicalDetections = compareData.periapical.detections || [];
            let periapicalConditions = 'N/A';
            let periapicalNumDetections = '0';
            let periapicalAvgConf = 'N/A';
            let periapicalHighestConf = 'N/A';
            let periapicalLowestConf = 'N/A';
            
            if (periapicalDetections.length > 0) {
                const uniqueLabels = [...new Set(periapicalDetections.map(d => d.label || 'Unknown'))];
                periapicalConditions = uniqueLabels.join(', ');
                periapicalNumDetections = periapicalDetections.length.toString();
                
                const confidences = periapicalDetections.map(d => parseFloat(d.confidence) * 100);
                periapicalAvgConf = parseFloat((confidences.reduce((a, b) => a + b, 0) / confidences.length).toFixed(2));
                periapicalHighestConf = parseFloat(Math.max(...confidences).toFixed(2));
                periapicalLowestConf = parseFloat(Math.min(...confidences).toFixed(2));
            }
            
            findingsData.periapical = {
                original_image: compareData.periapical.originalImage,
                labeled_image: compareData.periapical.labeledImage,
                detected_conditions: periapicalConditions,
                num_detections: parseInt(periapicalNumDetections) || 0,
                avg_confidence: periapicalAvgConf,
                highest_confidence: periapicalHighestConf,
                lowest_confidence: periapicalLowestConf,
                detections: periapicalDetections
            };
            
            console.log('Converted periapical data for DB:', findingsData.periapical);
        } else {
            console.log('No periapical data to save');
        }

        console.log('Saving findings to database:', findingsData);

        const response = await fetch('http://localhost:5000/save-findings', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(findingsData)
        });

        console.log('Findings response status:', response.status);

        if (!response.ok) {
            const errorData = await response.json();
            console.error('Findings error response:', errorData);
            throw new Error(errorData.error || 'Failed to save findings');
        }

        const result = await response.json();
        console.log('Findings saved successfully:', result);
        return result.findings_id;
    } catch (error) {
        console.error('Error saving findings to database:', error);
        return null;
    }
}

async function loadPatientsFromDatabase() {
    /**
     * Load all patients for the logged-in dentist from MongoDB
     * @returns {Promise<Array>} - Array of patient records
     */
    try {
        console.log('Fetching patients from: http://localhost:5000/get-patients');
        const response = await fetch('http://localhost:5000/get-patients', {
            method: 'GET',
            credentials: 'include'
        });

        console.log('Response status:', response.status);
        console.log('Response ok:', response.ok);

        if (!response.ok) {
            const errorData = await response.json();
            console.error('Error response from server:', errorData);
            throw new Error(errorData.error || 'Failed to load patients');
        }

        const result = await response.json();
        console.log('Patients result from server:', result);
        return result.patients || [];
    } catch (error) {
        console.error('❌ Error loading patients from database:', error);
        console.error('Error details:', error.message);
        return [];
    }
}

async function loadFindingsFromDatabase(patientId) {
    /**
     * Load findings for a specific patient from MongoDB
     * @param {string} patientId - Patient ID
     * @returns {Promise<Array>} - Array of findings records
     */
    try {
        const response = await fetch(`http://localhost:5000/get-findings/${patientId}`, {
            method: 'GET',
            credentials: 'include'
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Failed to load findings');
        }

        const result = await response.json();
        return result.findings || [];
    } catch (error) {
        console.error('Error loading findings from database:', error);
        return [];
    }
}

async function loadDataAfterLogin() {
    /**
     * Load all patient data and activities from database after login
     */
    try {
        console.log('=== LOADING DATA AFTER LOGIN ===');
        console.log('Current user:', currentUser);
        
        // Load patients from database
        const patients = await loadPatientsFromDatabase();
        console.log('Patients loaded from database:', patients);
        
        if (patients && patients.length > 0) {
            console.log(`✅ Loaded ${patients.length} patients from database`);
            console.log('First patient sample:', patients[0]);
            
            // Reconstruct patientRecords from database data and sort by creation date (newest first)
            patientRecords = patients.map(patient => ({
                id: patient._id,
                patient_id: patient._id,
                firstName: patient.firstname,
                lastName: patient.lastname,
                name: `${patient.firstname} ${patient.lastname}`,
                age: patient.age,
                gender: patient.gender,
                dob: patient.dob,
                currentDate: patient.date_checkup,
                date: patient.date_checkup,
                diagnosis: patient.diagnosis,
                confidence: patient.confidence,
                originalImageUrl: '',
                annotatedImageUrl: '',
                imageUrl: '',
                detections: [],
                comparisons: [],
                created_at: patient.created_at || patient.date_checkup
            })).sort((a, b) => {
                const dateA = new Date(a.created_at || a.currentDate || 0);
                const dateB = new Date(b.created_at || b.currentDate || 0);
                return dateB - dateA;
            });
            
            console.log('✅ Reconstructed patient records:', patientRecords);
            
            // Recreate activities from patient records
            recentActivities = [];
            patients.forEach(patient => {
                const timestamp = new Date(patient.created_at || new Date());
                recentActivities.push({
                    type: 'analysis',
                    description: `Completed analysis for ${patient.firstname} ${patient.lastname}: ${patient.diagnosis}`,
                    patientName: `${patient.firstname} ${patient.lastname}`,
                    timestamp: patient.created_at || new Date().toISOString(),
                    displayTime: formatActivityTime(timestamp)
                });
            });
            
            // Sort activities by timestamp (most recent first)
            recentActivities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            
            console.log(`✅ Reconstructed ${patientRecords.length} patient records`);
            console.log(`✅ Reconstructed ${recentActivities.length} activities`);
            
            // Update dashboard displays
            console.log('Calling initializeDashboard()...');
            initializeDashboard();
            console.log('Calling renderPatientTable()...');
            renderPatientTable();
            console.log('✅ Dashboard updated successfully');
        } else {
            console.log('⚠️ No patients found in database');
            patientRecords = [];
            recentActivities = [];
            initializeDashboard();
            renderPatientTable();
        }
        
    } catch (error) {
        console.error('❌ Error loading data after login:', error);
        console.error('Error stack:', error.stack);
        patientRecords = [];
        recentActivities = [];
        initializeDashboard();
        renderPatientTable();
    }
}
