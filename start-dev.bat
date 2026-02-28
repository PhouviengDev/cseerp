@echo off
title CSE ERP - Dev Server
cd /d "%~dp0"

echo Starting Next.js dev server...
echo.
echo When you see "Ready" below, open: http://localhost:3000
echo Press Ctrl+C to stop the server.
echo.

call npm.cmd run dev

if errorlevel 1 (
  echo.
  echo Failed to start. Make sure Node.js is installed and in your PATH.
  echo Download from: https://nodejs.org/
  pause
)
