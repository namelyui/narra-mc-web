@echo off
setlocal
cd /d "%~dp0"
echo Starting NarraMC Web at http://localhost:3000 ...
node server.js
