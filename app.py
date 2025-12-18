from backend import create_app

# Create the Flask application using the factory pattern
# This creates the app at module level so run.py can import it
app = create_app()

# Health check endpoint
@app.route('/health')
def health_check():
    return {'status': 'healthy', 'message': 'PerioDental API is running'}

if __name__ == '__main__':
    print("Starting PerioDental Web Application...")
    print(f"Debug Mode: {app.config.get('DEBUG', True)}")
    print(f"Access the application at: http://localhost:5000")
    print(f"Access the application at: http://127.0.0.1:5000")
    
    app.run(
        debug=True,
        use_reloader=False,
        host='0.0.0.0',
        port=5000
    )
