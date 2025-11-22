/* ============================================
   API - AUTHENTICATION
   ============================================ */

import { API_BASE_URL } from '../config/constants.js';
import { showSuccessMessage, showErrorMessage } from '../utils/helpers.js';

/**
 * Handle user login
 */
export async function handleLogin(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const loginData = {
        email: formData.get('email'),
        password: formData.get('password')
    };
    
    if (!loginData.email || !loginData.password) {
        showErrorMessage('Please fill in all fields');
        return;
    }
    
    const submitBtn = e.target.querySelector('.submit-button');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Logging in...';
        submitBtn.disabled = true;
        
        const response = await fetch(`${API_BASE_URL}/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(loginData),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            return {
                success: true,
                user: {
                    email: loginData.email,
                    firstname: data.user?.firstname || '',
                    lastname: data.user?.lastname || '',
                    clinic: data.user?.clinic || '',
                    phone: data.user?.phone || ''
                }
            };
        } else {
            showErrorMessage(data.error || 'Login failed. Please check your credentials.');
            return { success: false };
        }
    } catch (error) {
        console.error('Login error:', error);
        showErrorMessage('Login failed. Unable to connect to server.');
        return { success: false };
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

/**
 * Handle user signup
 */
export async function handleSignup(e) {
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
    
    // Validate all fields
    if (!signupData.firstname || !signupData.lastname || !signupData.clinic || 
        !signupData.phone || !signupData.email || !signupData.password || !signupData.confirm_password) {
        showErrorMessage('Please fill in all fields');
        return { success: false };
    }
    
    // Validate passwords match
    if (signupData.password !== signupData.confirm_password) {
        showErrorMessage('Passwords do not match');
        return { success: false };
    }
    
    // Validate password length
    if (signupData.password.length < 8) {
        showErrorMessage('Password must be at least 8 characters long');
        return { success: false };
    }
    
    const submitBtn = e.target.querySelector('.submit-button');
    const originalText = submitBtn.textContent;
    
    try {
        submitBtn.textContent = 'Creating Account...';
        submitBtn.disabled = true;
        
        const response = await fetch(`${API_BASE_URL}/signup`, {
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
            showSuccessMessage('Account created successfully!');
            return {
                success: true,
                user: {
                    email: signupData.email,
                    firstname: signupData.firstname,
                    lastname: signupData.lastname,
                    clinic: signupData.clinic,
                    phone: signupData.phone
                }
            };
        } else {
            showErrorMessage(data.error || 'Registration failed. Please try again.');
            return { success: false };
        }
    } catch (error) {
        console.error('Signup error:', error);
        showErrorMessage('Registration failed. Unable to connect to server.');
        return { success: false };
    } finally {
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
    }
}

/**
 * Handle logout
 */
export async function handleLogout() {
    try {
        const response = await fetch(`${API_BASE_URL}/logout`, {
            method: 'POST',
            credentials: 'include'
        });
        
        if (response.ok) {
            return { success: true };
        } else {
            return { success: false };
        }
    } catch (error) {
        console.error('Logout error:', error);
        return { success: false };
    }
}

/**
 * Update user profile
 */
export async function updateProfile(updateData) {
    try {
        const response = await fetch(`${API_BASE_URL}/update-profile`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(updateData),
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            showSuccessMessage('Profile updated successfully!');
            return { success: true };
        } else {
            showErrorMessage(data.error || 'Failed to update profile');
            return { success: false };
        }
    } catch (error) {
        console.error('Update profile error:', error);
        showErrorMessage('Failed to update profile. Please check your connection.');
        return { success: false };
    }
}

/**
 * Change password
 */
export async function changePassword(currentPassword, newPassword) {
    try {
        const response = await fetch(`${API_BASE_URL}/change-password`, {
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
            return { success: true };
        } else {
            showErrorMessage(data.error || 'Failed to change password');
            return { success: false };
        }
    } catch (error) {
        console.error('Change password error:', error);
        showErrorMessage('Failed to change password. Please check your connection.');
        return { success: false };
    }
}

/**
 * Delete account
 */
export async function deleteAccount() {
    try {
        const response = await fetch(`${API_BASE_URL}/delete-account`, {
            method: 'DELETE',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.status === 'success') {
            showSuccessMessage('Account deleted successfully');
            return { success: true };
        } else {
            showErrorMessage(data.error || 'Failed to delete account');
            return { success: false };
        }
    } catch (error) {
        console.error('Delete account error:', error);
        showErrorMessage('Failed to delete account. Please check your connection.');
        return { success: false };
    }
}
