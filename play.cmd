@echo off
rem Double-click to play Average Sunday on this computer. Close the black window to stop.
cd /d "%~dp0"
if not exist dist\index.html call npx vite build
start "" cmd /c "timeout /t 8 >nul & start http://127.0.0.1:5195"
call npx wrangler dev --local --ip 127.0.0.1 --port 5195 --infer-origin-from-routes=false
