@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22.12 or newer & pause & exit /b 1)
echo Open http://127.0.0.1:5080/    Swagger: http://127.0.0.1:5080/docs
echo Press Ctrl+C to stop.
node src/demo.mjs
pause
