@echo off
REM MedShield one-command start (Windows). Needs Python 3.10+.
cd /d "%~dp0backend"
if exist .venv\Scripts\activate.bat goto activate
if exist "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" (
    "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" -m venv .venv
    goto activate
)
if exist "%LOCALAPPDATA%\Programs\Python\Python311\python.exe" (
    "%LOCALAPPDATA%\Programs\Python\Python311\python.exe" -m venv .venv
    goto activate
)
py -3.13 -m venv .venv 2>nul || py -3.11 -m venv .venv 2>nul || python -m venv .venv
:activate
call .venv\Scripts\activate.bat
pip install -q -r requirements.txt
echo Starting MedShield on http://localhost:8000  (Ctrl+C to stop)
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
