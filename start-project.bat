@echo off
title EventHub — Event Registration System (DevOps Lab Project)
cd /d "%~dp0"

echo ==============================================================
echo   EventHub — Event Registration System (DevOps Lab Project)
echo ==============================================================
echo.

where docker >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    docker info >nul 2>nul
    if %ERRORLEVEL% EQU 0 (
        echo [INFO] Docker Engine detected and running.
        echo [INFO] Starting EventHub container via Docker Compose...
        docker compose up -d --build
        echo.
        echo [SUCCESS] EventHub is running in Docker at: http://localhost:3000
        start http://localhost:3000
        pause
        exit /b 0
    )
)

echo [INFO] Starting EventHub locally with Node.js on Port 3000...
echo [INFO] Persistent SQLite Database: database\data\eventhub.sqlite
echo [INFO] Open http://localhost:3000 in your browser.
echo.
start http://localhost:3000
npm start
