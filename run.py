"""
PerioDental Web Application
Main entry point
"""
import os
from app import app

if __name__ == '__main__':
    print("Starting PerioDental Web Application...")
    print(f"Debug Mode: {app.config.get('DEBUG', False)}")
    print(f"Access the application at: http://localhost:5000")
    print(f"Access the application at: http://127.0.0.1:5000")

    
    app.run(
        debug=True,
        use_reloader=False,
        host='0.0.0.0',
        port=5000
    )
