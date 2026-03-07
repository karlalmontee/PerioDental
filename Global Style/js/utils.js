/**
 * utils.js - Utility Functions
 * Common helper functions used across the application
 */

// Date formatting helper - converts YYYY-MM-DD or ISO datetime to DD/MM/YYYY
function formatDateDisplay(dateStr) {
    if (!dateStr) return '-';
    
    // Handle Date objects or ISO datetime strings from MongoDB
    let dateObj;
    if (typeof dateStr === 'object' && dateStr instanceof Date) {
        dateObj = dateStr;
    } else if (typeof dateStr === 'string') {
        // Try to parse as ISO datetime first (from MongoDB)
        if (dateStr.includes('T') || dateStr.includes('Z')) {
            dateObj = new Date(dateStr);
        } else {
            // Handle YYYY-MM-DD format
            const parts = dateStr.split('-');
            if (parts.length === 3) {
                return `${parts[2]}/${parts[1]}/${parts[0]}`; // DD/MM/YYYY
            }
        }
    }
    
    // If we have a valid date object, format it
    if (dateObj && !isNaN(dateObj.getTime())) {
        const day = String(dateObj.getDate()).padStart(2, '0');
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        const year = dateObj.getFullYear();
        return `${day}/${month}/${year}`; // DD/MM/YYYY
    }
    
    return dateStr;
}

// Date formatting helper - converts DD/MM/YYYY to YYYY-MM-DD for storage
function formatDateForStorage(dateStr) {
    if (!dateStr) return '';
    const parts = dateStr.split('/');
    if (parts.length === 3) {
        return `${parts[2]}-${parts[1]}-${parts[0]}`; // YYYY-MM-DD
    }
    return dateStr;
}

// Simple HTML escape for table cells
function escapeHtml(s) {
    if (typeof s !== 'string') return s;
    return s
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

// Small debounce utility
function debounce(fn, wait) {
    let t;
    return function(...args) {
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), wait);
    };
}

// Format activity timestamp for display
function formatActivityTime(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return '0 mins ago';
    if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    
    // Format as date for older activities
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Absolutize a relative URL to full URL
function absolutizeUrl(rel) {
    if (!rel) return rel;
    if (rel.startsWith('http://') || rel.startsWith('https://')) return rel;
    return 'http://127.0.0.1:5000' + (rel.startsWith('/') ? rel : '/' + rel);
}

// Toast / message display
function showSuccessMessage(message) {
    showMessage(message, 'success');
}

function showErrorMessage(message) {
    showMessage(message, 'error');
}

function showMessage(message, type) {
    const messageDiv = document.createElement('div');
    messageDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 25px;
        border-radius: 10px;
        color: white;
        font-weight: 600;
        z-index: 1001;
        animation: slideInRight 0.3s ease-out;
        max-width: 300px;
        word-wrap: break-word;
    `;
    
    if (type === 'success') {
        messageDiv.style.background = 'linear-gradient(135deg, #28a745, #20c997)';
    } else {
        messageDiv.style.background = 'linear-gradient(135deg, #dc3545, #fd7e14)';
    }
    
    messageDiv.textContent = message;
    document.body.appendChild(messageDiv);
    
    setTimeout(() => {
        messageDiv.style.animation = 'slideOutRight 0.3s ease-in';
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.parentNode.removeChild(messageDiv);
            }
        }, 300);
    }, 3000);
}

// Add CSS animations for messages
(function() {
    const style = document.createElement('style');
    style.textContent = `
        @keyframes slideInRight {
            from {
                transform: translateX(100%);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
        
        @keyframes slideOutRight {
            from {
                transform: translateX(0);
                opacity: 1;
            }
            to {
                transform: translateX(100%);
                opacity: 0;
            }
        }
    `;
    document.head.appendChild(style);
})();
