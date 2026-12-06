@echo off
title ERS Launcher
echo Starting End Semester Requirements System...
echo (Make sure WAMP/XAMPP MySQL is running and schema.sql was imported.)
cd /d "%~dp0backend"
if not exist .env copy .env.example .env >nul
if not exist node_modules call npm install
start "ERS Backend" cmd /k npm start
cd /d "%~dp0frontend"
if not exist node_modules call npm install
start "ERS Frontend" cmd /k npm run dev
timeout /t 10 >nul
start http://localhost:5173