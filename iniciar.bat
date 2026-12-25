@echo off
title DeLey
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Necesitas Node.js 22 o superior. Descargalo de https://nodejs.org e instala la version LTS.
  echo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Instalando dependencias, solo la primera vez...
  call npm ci --omit=dev
)
start "" http://localhost:3000
node server.js
pause
