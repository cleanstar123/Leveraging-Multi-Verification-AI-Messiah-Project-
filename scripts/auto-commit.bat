@echo off
cd /d D:\Messiah\server

:: Check for changes (staged, unstaged, untracked)
git status --porcelain | findstr /r "." >nul 2>&1
if errorlevel 1 (
    echo [%date% %time%] No changes detected. Skipping.
    exit /b 0
)

:: Stage all changes, commit, and push
git add -A
git commit -m "auto-commit: %date% %time%"
git push origin main

echo [%date% %time%] Auto-commit and push completed.