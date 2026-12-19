@echo off
chcp 65001 >nul
title Sale Tracking Ultimate
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\khoi-dong.ps1" %*
pause
