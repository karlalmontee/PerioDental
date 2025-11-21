"""
PerioDental Web Application
Main entry point
"""
import os
from app import create_app

# Create Flask application
app = create_app('development')

if __name__ == '__main__':
    print("=" * 60)
    print("Starting PerioDental Web Application...")
    print("=" * 60)
    print(f"Environment: {app.config.get('ENV', 'development')}")
    print(f"Debug Mode: {app.config.get('DEBUG', False)}")
    print(f"Access the application at: http://localhost:5000")
    print(f"API Health Check: http://localhost:5000/health")
    print("=" * 60)
    
    app.run(
        debug=True,
        use_reloader=False,
        host='0.0.0.0',
        port=5000
    )
