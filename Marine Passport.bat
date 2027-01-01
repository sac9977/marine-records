@echo off
rem Marine Passport launcher (Windows). Double-click this file in Explorer.
rem Always serves the app at the canonical origin http://localhost:8765,
rem so your data never splits across browser origins / launch methods.
cd /d "%~dp0"

where py >nul 2>&1
if not errorlevel 1 (
  py -3 run.py
  exit /b
)
python -c "import sys" >nul 2>&1
if not errorlevel 1 (
  python run.py
  exit /b
)

echo Python 3 is required for the local server.
echo Install it from https://www.python.org/downloads/
echo Opening the offline file copy instead (data stays on the file origin).
start "" "%~dp0index.html"
