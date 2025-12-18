/**
 * Patient-specific JavaScript functions
 * Handles patient authentication, dashboard, and account management
 */

// Patient Login Handler
async function handlePatientLogin(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const loginData = {
        username: formData.get('email'),
        password: formData.get('password')
    };
    
    if (!loginData.username || !loginData.password) {
        showErrorMessage('Please fill in all fields');
        return;
    }
    
    const submitBtn = e.target.querySelector('.submit-button');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Logging in...';
        submitBtn.disabled = true;
        
        const response = await fetch('http://localhost:5000/patient/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(loginData),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            currentUser = data.user;
            currentUserRole = 'patient';
            
            if (loadingTimerId) { 
                clearTimeout(loadingTimerId); 
                loadingTimerId = null; 
            }
            
            const loadingScreen = document.getElementById('loading-screen');
            if (loadingScreen) {
                loadingScreen.classList.remove('active');
            }
            
            showPatientDashboardPage();
            showPatientDashboardSection('analysis');
        } else {
            if (loadingTimerId) {
                clearTimeout(loadingTimerId);
                loadingTimerId = null;
            }
            showErrorMessage(data.error || 'Invalid email or password');
        }
    } catch (error) {
        console.error('Patient login error:', error);
        if (loadingTimerId) {
            clearTimeout(loadingTimerId);
            loadingTimerId = null;
        }
        showErrorMessage('Login failed. Unable to connect to server.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

// Patient Signup Handler
async function handlePatientSignup(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const signupData = {
        firstname: formData.get('firstname'),
        lastname: formData.get('lastname'),
        address: formData.get('address'),
        phone: formData.get('phone'),
        age: formData.get('age'),
        gender: formData.get('gender'),
        email: formData.get('email'),
        password: formData.get('password'),
        confirm_password: formData.get('confirm_password')
    };
    
    if (!signupData.firstname || !signupData.lastname || !signupData.address || 
        !signupData.phone || !signupData.age || !signupData.gender ||
        !signupData.email || !signupData.password || !signupData.confirm_password) {
        showErrorMessage('Please fill in all fields');
        return;
    }
    
    if (signupData.password !== signupData.confirm_password) {
        showErrorMessage('Passwords do not match');
        return;
    }
    
    if (signupData.password.length < 8) {
        showErrorMessage('Password must be at least 8 characters long');
        return;
    }
    
    const submitBtn = e.target.querySelector('.submit-button');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Creating Account...';
        submitBtn.disabled = true;
        
        const response = await fetch('http://localhost:5000/patient/signup', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: signupData.email,
                password: signupData.password,
                firstname: signupData.firstname,
                lastname: signupData.lastname,
                address: signupData.address,
                phone: signupData.phone,
                age: signupData.age,
                gender: signupData.gender
            }),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            currentUser = {
                email: signupData.email,
                firstname: signupData.firstname,
                lastname: signupData.lastname,
                address: signupData.address,
                phone: signupData.phone,
                age: signupData.age,
                gender: signupData.gender
            };
            currentUserRole = 'patient';
            
            showSuccessMessage('Account created successfully!');
            
            if (loadingTimerId) { 
                clearTimeout(loadingTimerId); 
                loadingTimerId = null; 
            }
            
            const loadingScreen = document.getElementById('loading-screen');
            if (loadingScreen && loadingScreen.classList.contains('active')) {
                loadingScreen.classList.remove('active');
            }
            
            showPatientDashboardPage();
            showPatientDashboardSection('analysis');
        } else {
            if (loadingTimerId) {
                clearTimeout(loadingTimerId);
                loadingTimerId = null;
            }
            showErrorMessage(data.error || 'Registration failed. Please try again.');
        }
    } catch (error) {
        console.error('Patient signup error:', error);
        if (loadingTimerId) {
            clearTimeout(loadingTimerId);
            loadingTimerId = null;
        }
        showErrorMessage('Registration failed. Unable to connect to server.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

// Show patient auth page
function showPatientAuthPage() {
    hideAllPages();
    if (loadingTimerId) { clearTimeout(loadingTimerId); loadingTimerId = null; }
    const patientAuthPage = document.getElementById('patient-auth-page');
    patientAuthPage.style.display = 'flex';
    patientAuthPage.classList.add('active');
    
    // Reset to login tab
    openAuthTab('patient-login-tab');
}

// Show patient dashboard page
function showPatientDashboardPage() {
    hideAllPages();
    if (loadingTimerId) { clearTimeout(loadingTimerId); loadingTimerId = null; }
    const patientDashboardPage = document.getElementById('patient-dashboard-page');
    if (patientDashboardPage) {
        patientDashboardPage.style.display = 'flex';
        patientDashboardPage.classList.add('active');
    }
    resetUploadAnalysis();
}

// Show patient dashboard section
function showPatientDashboardSection(sectionName) {
    console.log('Showing patient dashboard section:', sectionName);
    
    // Hide all patient sections
    const allSections = document.querySelectorAll('#patient-dashboard-page .dashboard-section');
    allSections.forEach(section => {
        section.classList.remove('active');
    });
    
    // Remove active class from all nav items
    const allNavItems = document.querySelectorAll('#patient-dashboard-page .nav-item');
    allNavItems.forEach(item => {
        item.classList.remove('active');
    });
    
    // Show the requested section
    const targetSection = document.getElementById(`patient-${sectionName}-section`);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Add active class to corresponding nav item
    const navItems = document.querySelectorAll('#patient-dashboard-page .nav-item');
    navItems.forEach(item => {
        const link = item.querySelector('.nav-link');
        if (link && link.getAttribute('onclick') && link.getAttribute('onclick').includes(sectionName)) {
            item.classList.add('active');
        }
    });
    
    // Load data based on section
    if (sectionName === 'dashboard') {
        loadPatientDashboardData();
    } else if (sectionName === 'account-settings') {
        loadPatientAccountSettings();
    } else if (sectionName === 'history') {
        // Load patient history
        if (typeof loadPatientHistory === 'function') {
            loadPatientHistory();
        }
    }
}

// Load patient dashboard data
function loadPatientDashboardData() {
    if (!currentUser) {
        console.error('No current user data available');
        return;
    }
    
    // Update welcome message
    const dashboardName = document.getElementById('patient-dashboard-name');
    if (dashboardName) {
        dashboardName.textContent = currentUser.firstname || 'Patient';
    }
    
    // Update personal information
    const infoName = document.getElementById('patient-info-name');
    const infoAge = document.getElementById('patient-info-age');
    const infoGender = document.getElementById('patient-info-gender');
    const infoEmail = document.getElementById('patient-info-email');
    const infoPhone = document.getElementById('patient-info-phone');
    const infoAddress = document.getElementById('patient-info-address');
    
    if (infoName) infoName.textContent = `${currentUser.firstname || ''} ${currentUser.lastname || ''}`.trim() || '-';
    if (infoAge) infoAge.textContent = currentUser.age || '-';
    if (infoGender) infoGender.textContent = currentUser.gender || '-';
    if (infoEmail) infoEmail.textContent = currentUser.email || '-';
    if (infoPhone) infoPhone.textContent = currentUser.phone || '-';
    if (infoAddress) infoAddress.textContent = currentUser.address || '-';
}

// Load patient account settings
function loadPatientAccountSettings() {
    console.log('Loading patient account settings');
    
    if (!currentUser) {
        console.error('No current user data available');
        return;
    }
    
    // Populate display fields (Card 1)
    const displayFirstname = document.getElementById('patient-display-firstname');
    const displayLastname = document.getElementById('patient-display-lastname');
    const displayAddress = document.getElementById('patient-display-address');
    const displayPhone = document.getElementById('patient-display-phone');
    const displayAge = document.getElementById('patient-display-age');
    const displayGender = document.getElementById('patient-display-gender');
    const displayEmail = document.getElementById('patient-display-email');
    
    if (displayFirstname) displayFirstname.textContent = currentUser.firstname || '-';
    if (displayLastname) displayLastname.textContent = currentUser.lastname || '-';
    if (displayAddress) displayAddress.textContent = currentUser.address || '-';
    if (displayPhone) displayPhone.textContent = currentUser.phone || '-';
    if (displayAge) displayAge.textContent = currentUser.age || '-';
    if (displayGender) displayGender.textContent = currentUser.gender || '-';
    if (displayEmail) displayEmail.textContent = currentUser.email || '-';
    
    // Populate update form fields with current values (Card 2)
    const firstnameField = document.getElementById('patient-settings-firstname');
    const lastnameField = document.getElementById('patient-settings-lastname');
    const addressField = document.getElementById('patient-settings-address');
    const phoneField = document.getElementById('patient-settings-phone');
    const ageField = document.getElementById('patient-settings-age');
    const genderField = document.getElementById('patient-settings-gender');
    const emailField = document.getElementById('patient-settings-email');
    
    if (firstnameField) firstnameField.value = currentUser.firstname || '';
    if (lastnameField) lastnameField.value = currentUser.lastname || '';
    if (addressField) addressField.value = currentUser.address || '';
    if (phoneField) phoneField.value = currentUser.phone || '';
    if (ageField) ageField.value = currentUser.age || '';
    if (genderField) genderField.value = currentUser.gender || '';
    if (emailField) emailField.value = currentUser.email || '';
}

// Update patient profile
async function handleUpdatePatientProfile(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    
    const updateData = {};
    const firstname = formData.get('firstname')?.trim();
    const lastname = formData.get('lastname')?.trim();
    const address = formData.get('address')?.trim();
    const phone = formData.get('phone')?.trim();
    const age = formData.get('age')?.trim();
    const gender = formData.get('gender')?.trim();
    
    if (firstname) updateData.firstname = firstname;
    if (lastname) updateData.lastname = lastname;
    if (address) updateData.address = address;
    if (phone) updateData.phone = phone;
    if (age) updateData.age = age;
    if (gender) updateData.gender = gender;
    
    if (Object.keys(updateData).length === 0) {
        showErrorMessage('Please fill in at least one field to update');
        return;
    }
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Updating...';
        submitBtn.disabled = true;
        
        const response = await fetch('http://localhost:5000/patient/update-profile', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(updateData),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            if (updateData.firstname) currentUser.firstname = updateData.firstname;
            if (updateData.lastname) currentUser.lastname = updateData.lastname;
            if (updateData.address) currentUser.address = updateData.address;
            if (updateData.phone) currentUser.phone = updateData.phone;
            if (updateData.age) currentUser.age = updateData.age;
            if (updateData.gender) currentUser.gender = updateData.gender;
            
            loadPatientAccountSettings();
            showSuccessMessage('Profile updated successfully!');
        } else {
            showErrorMessage(data.error || 'Failed to update profile');
        }
    } catch (error) {
        console.error('Update patient profile error:', error);
        showErrorMessage('Failed to update profile. Please check your connection.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

// Change patient password
async function handleChangePatientPassword(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const currentPassword = formData.get('current_password');
    const newPassword = formData.get('new_password');
    const confirmNewPassword = formData.get('confirm_new_password');
    
    if (!currentPassword || !newPassword || !confirmNewPassword) {
        showErrorMessage('Please fill in all fields');
        return;
    }
    
    if (newPassword !== confirmNewPassword) {
        showErrorMessage('New passwords do not match');
        return;
    }
    
    if (newPassword.length < 8) {
        showErrorMessage('New password must be at least 8 characters long');
        return;
    }
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Changing Password...';
        submitBtn.disabled = true;
        
        const response = await fetch('http://localhost:5000/patient/change-password', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                current_password: currentPassword,
                new_password: newPassword
            }),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            e.target.reset();
            showSuccessMessage('Password changed successfully!');
        } else {
            showErrorMessage(data.error || 'Failed to change password');
        }
    } catch (error) {
        console.error('Change patient password error:', error);
        showErrorMessage('Failed to change password. Please check your connection.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

// Patient logout
function handlePatientLogout() {
    console.log('=== PATIENT LOGOUT CALLED ===');
    
    try {
        fetch('http://localhost:5000/logout', {
            method: 'POST',
            credentials: 'include'
        }).then(response => response.json())
          .then(data => console.log('Logout response:', data))
          .catch(error => console.error('Logout error:', error));
        
        currentUser = null;
        currentUserRole = null;
        
        const patientLoginForm = document.getElementById('patient-login-form');
        const patientSignupForm = document.getElementById('patient-signup-form');
        if (patientLoginForm) patientLoginForm.reset();
        if (patientSignupForm) patientSignupForm.reset();
        
        showPatientAuthPage();
        openAuthTab('patient-login-tab');
    } catch (error) {
        console.error('Error during patient logout:', error);
    }
}

// Show patient logout confirmation
function showPatientLogoutConfirm() {
    __pendingConfirmAction = handlePatientLogout;
    showConfirmationModal('Do you want to logout?');
}
