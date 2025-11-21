"""
Migration script to reorganize project structure
Run this script to move files to their new locations
"""
import os
import shutil

BASE_DIR = os.path.dirname(__file__)

def create_directories():
    """Create new directory structure"""
    directories = [
        'static',
        'static/css',
        'static/js',
        'static/images',
        'templates',
        'models',
        'logs',
    ]
    
    for directory in directories:
        path = os.path.join(BASE_DIR, directory)
        os.makedirs(path, exist_ok=True)
        print(f"[OK] Created directory: {directory}")


def move_files():
    """Move files to new locations"""
    moves = [
        # Static files
        ('styles.css', 'static/css/styles.css'),
        ('script.js', 'static/js/script.js'),
        ('index.html', 'templates/index.html'),
        
        # ML Models
        ('intraoral.pt', 'models/intraoral.pt'),
        ('periapical_large.pt', 'models/periapical_large.pt'),
        ('seg-large3.pt', 'models/seg-large3.pt'),
        ('classification.pt', 'models/classification.pt'),
        ('best.pt', 'models/best.pt'),
    ]
    
    for source, destination in moves:
        src_path = os.path.join(BASE_DIR, source)
        dst_path = os.path.join(BASE_DIR, destination)
        
        if os.path.exists(src_path):
            try:
                # Copy instead of move to preserve originals
                if os.path.isfile(src_path):
                    shutil.copy2(src_path, dst_path)
                    print(f"[OK] Copied: {source} -> {destination}")
                else:
                    print(f"[SKIP] Skipped (not a file): {source}")
            except Exception as e:
                print(f"[ERROR] Error copying {source}: {e}")
        else:
            print(f"[SKIP] File not found: {source}")


def create_gitignore():
    """Create/update .gitignore"""
    gitignore_content = """# Python
__pycache__/
*.py[cod]
*$py.class
*.so
.Python
env/
venv/
ENV/
build/
develop-eggs/
dist/
downloads/
eggs/
.eggs/
lib/
lib64/
parts/
sdist/
var/
wheels/
*.egg-info/
.installed.cfg
*.egg

# Flask
instance/
.webassets-cache

# Environment
.env
.venv

# IDE
.vscode/
.idea/
*.swp
*.swo
*~

# OS
.DS_Store
Thumbs.db

# ML Models (optional - uncomment if models are large)
# models/*.pt

# Uploads
Image/

# Logs
logs/
*.log

# Database
*.db
*.sqlite
"""
    
    gitignore_path = os.path.join(BASE_DIR, '.gitignore')
    with open(gitignore_path, 'w') as f:
        f.write(gitignore_content)
    print(f"[OK] Created .gitignore")


def main():
    """Run migration"""
    print("=" * 60)
    print("PerioDental Project Structure Migration")
    print("=" * 60)
    print()
    
    print("Step 1: Creating directories...")
    create_directories()
    print()
    
    print("Step 2: Moving files...")
    move_files()
    print()
    
    print("Step 3: Creating .gitignore...")
    create_gitignore()
    print()
    
    print("=" * 60)
    print("Migration Complete!")
    print("=" * 60)
    print()
    print("Next steps:")
    print("1. Review the new structure")
    print("2. Update config.py paths if needed")
    print("3. Test the application: python run.py")
    print("4. If everything works, you can delete old files:")
    print("   - app.py (backup first!)")
    print("   - Old static files in root")
    print()


if __name__ == '__main__':
    main()
