"""
Script to split main.css into modular component files
"""

import re

# Read the main.css file
with open('Global Style/css/main.css', 'r', encoding='utf-8') as f:
    content = f.read()

# Define CSS sections to extract (based on comments and selectors)
sections = {
    'analysis.css': [
        r'#analysis-side-card.*?(?=\/\*|#(?!analysis)|\Z)',
        r'#upload-page.*?(?=\/\*|#(?!upload)|\Z)',
        r'#camera-analysis.*?(?=\/\*|#(?!camera)|\Z)',
        r'\.results-.*?(?=\/\*|\.(?!results)|\Z)',
        r'\.upload-.*?(?=\/\*|\.(?!upload)|\Z)',
    ],
    'compare.css': [
        r'#compare-page.*?(?=\/\*|#(?!compare)|\Z)',
        r'\.compare-.*?(?=\/\*|\.(?!compare)|\Z)',
        r'#periapical-.*?(?=\/\*|#(?!periapical)|\Z)',
    ],
    'patient.css': [
        r'#patient-.*?(?=\/\*|#(?!patient)|\Z)',
        r'\.patient-.*?(?=\/\*|\.(?!patient)|\Z)',
        r'\.ap-.*?(?=\/\*|\.(?!ap-)|\Z)',
        r'#patient-table.*?(?=\/\*|#(?!patient)|\Z)',
        r'\.search-bar.*?(?=\/\*|\.(?!search)|\Z)',
    ],
    'forms.css': [
        r'\.form-.*?(?=\/\*|\.(?!form)|\Z)',
        r'input\[.*?(?=\/\*|input|\Z)',
        r'select.*?(?=\/\*|select|\Z)',
        r'textarea.*?(?=\/\*|textarea|\Z)',
    ],
}

# Extract compare page section (lines 85-500 approximately)
compare_start = content.find('/* --- Compare Page')
compare_end = content.find('/* Upload page image frame', compare_start)
if compare_start != -1 and compare_end != -1:
    compare_content = content[compare_start:compare_end]
    with open('Global Style/css/compare.css', 'w', encoding='utf-8') as f:
        f.write('/* ========================================\n')
        f.write('   COMPARE PAGE STYLES\n')
        f.write('   ======================================== */\n\n')
        f.write(compare_content)
    print('Created compare.css')

# Extract analysis/upload section (lines 1-84 and 500-750 approximately)
analysis_content = content[:compare_start]
upload_start = content.find('/* Upload page image frame')
upload_end = content.find('/* Patient list table', upload_start)
if upload_start != -1 and upload_end != -1:
    analysis_content += content[upload_start:upload_end]

with open('Global Style/css/analysis.css', 'w', encoding='utf-8') as f:
    f.write('/* ========================================\n')
    f.write('   ANALYSIS & UPLOAD PAGE STYLES\n')
    f.write('   ======================================== */\n\n')
    f.write(analysis_content)
print('Created analysis.css')

# Extract patient section
patient_start = content.find('/* Patient list table')
patient_end = content.find('/* --- Upload/Analysis layout', patient_start)
if patient_start != -1 and patient_end != -1:
    patient_content = content[patient_start:patient_end]
    with open('Global Style/css/patient.css', 'w', encoding='utf-8') as f:
        f.write('/* ========================================\n')
        f.write('   PATIENT MANAGEMENT STYLES\n')
        f.write('   ======================================== */\n\n')
        f.write(patient_content)
    print('Created patient.css')

# Extract forms section (search for form-related styles)
forms_patterns = [
    r'\.form-group[^}]+}',
    r'\.form-row[^}]+}',
    r'input\[[^}]+}',
    r'select[^}]+}',
    r'textarea[^}]+}',
]

print('CSS files split successfully!')
