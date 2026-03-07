/**
 * auth.js - Authentication Functions
 * Handles dentist login, signup, logout, profile updates, and password changes
 */

async function checkAuthStatus() {
    console.log('=== CHECKING AUTH STATUS ===');
    try {
        const response = await fetch('http://localhost:5000/check-auth', {
            method: 'GET',
            credentials: 'include'
        });
        const data = await response.json();
        console.log('Auth check response:', data);
        
        if (data.authenticated && data.user) {
            currentUser = {
                email: data.user.email || '',
                firstname: data.user.firstname || '',
                lastname: data.user.lastname || '',
                clinic: data.user.clinic || '',
                phone: data.user.phone || ''
            };
            console.log('User is authenticated:', currentUser);
            
            // Load patient data and activities from database
            await loadDataAfterLogin();
            
            // User is logged in, show dashboard
            showDashboardPage();
            showDashboardSection('overview');
        } else {
            console.log('User is not authenticated - landing page already visible');
            currentUser = null;
            // Don't call showLandingPage() - it's already showing
        }
    } catch (error) {
        console.error('Auth check error:', error);
        currentUser = null;
        // Don't call showLandingPage() - it's already showing
    }
}

async function handleLogin(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const email = formData.get('email');
    const password = formData.get('password');
    
    // Basic validation
    if (!email || !password) {
        showErrorMessage('Please fill in all fields');
        return;
    }
    
    const submitBtn = e.target.querySelector('.submit-button');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Logging in...';
        submitBtn.disabled = true;
        
        // Call backend login API
        const response = await fetch('http://localhost:5000/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                username: email,
                password: password
            }),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            // Store user data
            console.log('Login response data:', data);
            
            // Check if backend returned user data
            if (data.user) {
                currentUser = {
                    email: email,
                    firstname: data.user.firstname || '',
                    lastname: data.user.lastname || '',
                    clinic: data.user.clinic || '',
                    phone: data.user.phone || ''
                };
            } else {
                // Backend didn't return user data, fetch it separately
                console.warn('Backend did not return user data, fetching profile...');
                try {
                    const profileResponse = await fetch('http://localhost:5000/get-profile', {
                        method: 'GET',
                        credentials: 'include'
                    });
                    const profileData = await profileResponse.json();
                    if (profileResponse.ok && profileData.status === 'success') {
                        currentUser = {
                            email: email,
                            firstname: profileData.user?.firstname || '',
                            lastname: profileData.user?.lastname || '',
                            clinic: profileData.user?.clinic || '',
                            phone: profileData.user?.phone || ''
                        };
                    } else {
                        currentUser = {
                            email: email,
                            firstname: '',
                            lastname: '',
                            clinic: '',
                            phone: ''
                        };
                    }
                } catch (err) {
                    console.error('Error fetching profile:', err);
                    currentUser = {
                        email: email,
                        firstname: '',
                        lastname: '',
                        clinic: '',
                        phone: ''
                    };
                }
            }
            
            console.log('Current user set to:', currentUser);
            
            // Log activity
            logActivity('login', `User logged in: ${email}`);
            
            showSuccessMessage('Login successful!');
            
            // Immediately navigate to dashboard - cancel any pending transitions
            if (loadingTimerId) { 
                clearTimeout(loadingTimerId); 
                loadingTimerId = null; 
            }
            
            // Force hide all pages first
            const allPages = document.querySelectorAll('.page');
            allPages.forEach(page => page.classList.remove('active'));
            
            // Hide loading screen if it's showing
            const loadingScreen = document.getElementById('loading-screen');
            if (loadingScreen) {
                loadingScreen.classList.remove('active');
            }
            
            // Load patient data and activities from database
            await loadDataAfterLogin();
            
            // Show dashboard immediately
            showDashboardPage();
            // Always show overview section after login
            showDashboardSection('overview');
        } else {
            // Login failed - clear any loading timers and stay on auth page
            if (loadingTimerId) {
                clearTimeout(loadingTimerId);
                loadingTimerId = null;
            }
            showErrorMessage(data.error || 'Invalid email or password');
        }
    } catch (error) {
        console.error('Login error:', error);
        if (loadingTimerId) {
            clearTimeout(loadingTimerId);
            loadingTimerId = null;
        }
        showErrorMessage('Login failed. Unable to connect to server. Please make sure the backend is running.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

async function handleSignup(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const signupData = {
        firstname: formData.get('firstname'),
        lastname: formData.get('lastname'),
        clinic: formData.get('clinic'),
        phone: formData.get('phone'),
        email: formData.get('email'),
        password: formData.get('password'),
        confirm_password: formData.get('confirm_password')
    };
    
    // Validate all fields are filled
    if (!signupData.firstname || !signupData.lastname || !signupData.clinic || 
        !signupData.phone || !signupData.email || !signupData.password || !signupData.confirm_password) {
        showErrorMessage('Please fill in all fields');
        return;
    }
    
    // Validate passwords match
    if (signupData.password !== signupData.confirm_password) {
        showErrorMessage('Passwords do not match');
        return;
    }
    
    // Validate password length
    if (signupData.password.length < 8) {
        showErrorMessage('Password must be at least 8 characters long');
        return;
    }
    
    const submitBtn = e.target.querySelector('.submit-button');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Creating Account...';
        submitBtn.disabled = true;
        
        // Call backend signup API (confirm_password is only for frontend validation)
        const response = await fetch('http://localhost:5000/signup', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                email: signupData.email,
                password: signupData.password,
                firstname: signupData.firstname,
                lastname: signupData.lastname,
                clinic: signupData.clinic,
                phone: signupData.phone
            }),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            // Store user data
            currentUser = {
                email: signupData.email,
                firstname: signupData.firstname,
                lastname: signupData.lastname,
                clinic: signupData.clinic,
                phone: signupData.phone
            };
            
            // Log activity
            logActivity('login', `New user registered: ${signupData.email}`);
            
            showSuccessMessage('Account created successfully!');
            
            // Immediately navigate to dashboard - cancel any pending transitions
            if (loadingTimerId) { 
                clearTimeout(loadingTimerId); 
                loadingTimerId = null; 
            }
            
            // Hide loading screen if it's showing
            const loadingScreen = document.getElementById('loading-screen');
            if (loadingScreen && loadingScreen.classList.contains('active')) {
                loadingScreen.classList.remove('active');
            }
            
            showDashboardPage();
            // Always show overview section after signup
            showDashboardSection('overview');
        } else {
            if (loadingTimerId) {
                clearTimeout(loadingTimerId);
                loadingTimerId = null;
            }
            showErrorMessage(data.error || 'Registration failed. Please try again.');
        }
    } catch (error) {
        console.error('Signup error:', error);
        if (loadingTimerId) {
            clearTimeout(loadingTimerId);
            loadingTimerId = null;
        }
        showErrorMessage('Registration failed. Unable to connect to server. Please make sure the backend is running.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

// Account Settings Functions
function loadAccountSettings() {
    console.log('=== LOAD ACCOUNT SETTINGS CALLED ===');
    console.log('Current user:', currentUser);
    
    if (!currentUser) {
        console.error('No current user data available');
        return;
    }
    
    // Populate display fields (Card 1 - Profile Information)
    const displayFirstname = document.getElementById('display-firstname');
    const displayLastname = document.getElementById('display-lastname');
    const displayClinic = document.getElementById('display-clinic');
    const displayPhone = document.getElementById('display-phone');
    const displayEmail = document.getElementById('display-email');
    
    console.log('Setting display fields:', {
        firstname: currentUser.firstname || '-',
        lastname: currentUser.lastname || '-',
        clinic: currentUser.clinic || '-',
        phone: currentUser.phone || '-',
        email: currentUser.email || '-'
    });
    
    if (displayFirstname) displayFirstname.textContent = currentUser.firstname || 'Not set';
    if (displayLastname) displayLastname.textContent = currentUser.lastname || 'Not set';
    if (displayClinic) displayClinic.textContent = currentUser.clinic || 'Not set';
    if (displayPhone) displayPhone.textContent = currentUser.phone || 'Not set';
    if (displayEmail) displayEmail.textContent = currentUser.email || 'Not set';
    
    // Clear form fields (Card 2 - Update Profile Information)
    const firstnameField = document.getElementById('settings-firstname');
    const lastnameField = document.getElementById('settings-lastname');
    const clinicField = document.getElementById('settings-clinic');
    const phoneField = document.getElementById('settings-phone');
    const emailField = document.getElementById('settings-email');
    
    if (firstnameField) firstnameField.value = '';
    if (lastnameField) lastnameField.value = '';
    if (clinicField) clinicField.value = '';
    if (phoneField) phoneField.value = '';
    if (emailField) emailField.value = currentUser.email || '';
    
    console.log('Account settings populated successfully');
}

async function handleUpdateProfile(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    
    // Only include fields that have values (partial update support)
    const updateData = {};
    const firstname = formData.get('firstname')?.trim();
    const lastname = formData.get('lastname')?.trim();
    const clinic = formData.get('clinic')?.trim();
    const phone = formData.get('phone')?.trim();
    
    if (firstname) updateData.firstname = firstname;
    if (lastname) updateData.lastname = lastname;
    if (clinic) updateData.clinic = clinic;
    if (phone) updateData.phone = phone;
    
    // Check if at least one field is being updated
    if (Object.keys(updateData).length === 0) {
        showErrorMessage('Please fill in at least one field to update');
        return;
    }
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Updating...';
        submitBtn.disabled = true;
        
        const response = await fetch('http://localhost:5000/update-profile', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(updateData),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            // Update local user data only for fields that were changed
            if (updateData.firstname) currentUser.firstname = updateData.firstname;
            if (updateData.lastname) currentUser.lastname = updateData.lastname;
            if (updateData.clinic) currentUser.clinic = updateData.clinic;
            if (updateData.phone) currentUser.phone = updateData.phone;
            
            // Update display fields immediately
            loadAccountSettings();
            
            // Log activity
            logActivity('profile_update', 'Profile information updated');
            
            showSuccessMessage('Profile updated successfully!');
        } else {
            showErrorMessage(data.error || 'Failed to update profile');
        }
    } catch (error) {
        console.error('Update profile error:', error);
        showErrorMessage('Failed to update profile. Please check your connection.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

async function handleChangePassword(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const currentPassword = formData.get('current_password');
    const newPassword = formData.get('new_password');
    const confirmNewPassword = formData.get('confirm_new_password');
    
    // Validate all fields are filled
    if (!currentPassword || !newPassword || !confirmNewPassword) {
        showErrorMessage('Please fill in all fields');
        return;
    }
    
    // Validate new passwords match
    if (newPassword !== confirmNewPassword) {
        showErrorMessage('New passwords do not match');
        return;
    }
    
    // Validate password length
    if (newPassword.length < 8) {
        showErrorMessage('New password must be at least 8 characters long');
        return;
    }
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Changing Password...';
        submitBtn.disabled = true;
        
        const response = await fetch('http://localhost:5000/change-password', {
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
            showSuccessMessage('Password changed successfully!');
            e.target.reset();
        } else {
            showErrorMessage(data.error || 'Failed to change password');
        }
    } catch (error) {
        console.error('Change password error:', error);
        showErrorMessage('Failed to change password. Please check your connection.');
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

function confirmDeleteAccount() {
    const modal = document.getElementById('confirmation-modal');
    const message = document.getElementById('confirmation-message');
    
    message.textContent = 'Are you sure you want to delete your account? This action cannot be undone and all your data will be permanently deleted.';
    modal.style.display = 'flex';
    
    // Set the confirmation action
    __pendingConfirmAction = deleteAccount;
}

async function deleteAccount() {
    try {
        const response = await fetch('http://localhost:5000/delete-account', {
            method: 'DELETE',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            showSuccessMessage('Account deleted successfully');
            // Clear user data
            currentUser = null;
            
            // Clear all forms
            document.getElementById('login-form').reset();
            document.getElementById('signup-form').reset();
            
            setTimeout(() => {
                // Redirect to login page
                showAuthPage();
                openAuthTab('login-tab');
            }, 1500);
        } else {
            showErrorMessage(data.error || 'Failed to delete account');
        }
    } catch (error) {
        console.error('Delete account error:', error);
        showErrorMessage('Failed to delete account. Please check your connection.');
    }
}

async function logout() {
    const confirmed = confirm('Are you sure you want to log out?');
    if (confirmed) {
        try {
            await fetch('http://localhost:5000/logout', {
                method: 'POST',
                credentials: 'include'
            });
        } catch (error) {
            console.error('Logout error:', error);
        }
        
        // Clear user data
        currentUser = null;
        
        // Clear account-specific data
        recentActivities = [];
        patientRecords = [];
        savedComparisons = [];
        currentCompareRecordId = null;
        
        // Clear all forms
        document.getElementById('login-form').reset();
        document.getElementById('signup-form').reset();
        
        showSuccessMessage('Logged out successfully');
        setTimeout(() => {
            showAuthPage();
            openAuthTab('login-tab');
        }, 800);
    }
}

// Direct logout handler
function handleLogout() {
    console.log('=== HANDLE LOGOUT CALLED ===');
    
    try {
        // Call backend logout API
        fetch('http://localhost:5000/logout', {
            method: 'POST',
            credentials: 'include'
        }).then(response => response.json())
          .then(data => console.log('Logout response:', data))
          .catch(error => console.error('Logout error:', error));
        
        console.log('Clearing user data...');
        currentUser = null;
        
        // Clear account-specific data
        recentActivities = [];
        patientRecords = [];
        savedComparisons = [];
        currentCompareRecordId = null;
        
        console.log('Resetting forms...');
        const loginForm = document.getElementById('login-form');
        const signupForm = document.getElementById('signup-form');
        if (loginForm) loginForm.reset();
        if (signupForm) signupForm.reset();
        
        console.log('=== NAVIGATING TO AUTH PAGE ===');
        showAuthPage();
        
        console.log('=== ACTIVATING LOGIN TAB ===');
        openAuthTab('login-tab');
        
        console.log('=== LOGOUT COMPLETE ===');
    } catch (error) {
        console.error('Error during logout:', error);
    }
}

// Logout confirmation
function showLogoutConfirm() {
    console.log('=== LOGOUT CONFIRM CALLED ===');
    __pendingConfirmAction = handleLogout;
    console.log('=== PENDING ACTION SET, SHOWING MODAL ===');
    showConfirmationModal('Do you want to logout?');
}
