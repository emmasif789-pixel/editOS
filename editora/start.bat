@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo First run: installing packages. This needs internet and may take a few minutes...
  call npm install
  if errorlevel 1 (
    echo Install failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)
start "" http://127.0.0.1:5173
call npm run dev
pause
