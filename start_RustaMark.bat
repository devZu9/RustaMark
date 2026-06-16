@echo off
chcp 65001 >nul 2>&1
cd /d "%~dp0"

echo [1/3] Copying frontend files to dist...
if not exist "dist" mkdir "dist"
copy /Y "index.html" "dist\" >nul
copy /Y "style.css" "dist\" >nul
copy /Y "script.js" "dist\" >nul

echo [2/3] Copying resources to dist/resources...
if not exist "dist\resources" mkdir "dist\resources"
if exist "dist\resources\icons" rmdir /S /Q "dist\resources\icons"
if exist "dist\resources\images" rmdir /S /Q "dist\resources\images"
if exist "dist\resources\fonts" rmdir /S /Q "dist\resources\fonts"
if exist "dist\resources\themes" rmdir /S /Q "dist\resources\themes"
xcopy /E /I /Y "resources\icons" "dist\resources\icons" >nul
xcopy /E /I /Y "resources\images" "dist\resources\images" >nul
xcopy /E /I /Y "resources\fonts" "dist\resources\fonts" >nul
copy /Y "resources\default_dark_theme.json" "dist\resources\" >nul
copy /Y "resources\default_light_theme.json" "dist\resources\" >nul
copy /Y "resources\default_css.json" "dist\resources\" >nul

echo [3/3] Building and starting RustaMark...
cd src-tauri
cargo build
if %errorlevel% NEQ 0 (
    echo [ERROR] Build failed!
    pause
    exit /b 1
)

cargo run
pause
