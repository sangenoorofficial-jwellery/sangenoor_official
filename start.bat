@echo off
title Sang e Noor - Fine Jewellery
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed. Please install it from https://nodejs.org,
  echo   then double-click this file again.
  echo.
  pause
  exit /b 1
)

rem Clean local site name first; direct Node port is the automatic fallback.
for /f "usebackq delims=" %%U in (`node "lib\pick-url.js"`) do set "SITE_URL=%%U"
if not defined SITE_URL set "SITE_URL=http://sangenoor4173:4173"

rem Find Google Chrome, so the website opens in Chrome even when Edge is the Windows default.
set "CHROME="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not defined CHROME if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not defined CHROME if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not defined CHROME (
  for /f "tokens=2*" %%A in ('reg query "HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" /ve 2^>nul ^| find "REG_SZ"') do set "CHROME=%%B"
)
if not defined CHROME (
  for /f "tokens=2*" %%A in ('reg query "HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" /ve 2^>nul ^| find "REG_SZ"') do set "CHROME=%%B"
)
if defined CHROME set CHROME=%CHROME:"=%
if defined CHROME if not exist "%CHROME%" set "CHROME="

echo.
echo   Sang e Noor - Fine Jewellery is starting...
echo   Website : %SITE_URL%
echo   Admin   : %SITE_URL%/admin
echo.
echo   Keep this window open (closing it will stop the website).
echo.

if defined CHROME (
  echo   Opening Google Chrome...
  start "" /b node "lib\open-browser.js" "%CHROME%" "%SITE_URL%"
) else (
  echo   Google Chrome was not found. Opening Microsoft Edge or your default browser once the site is ready...
  start "" /b node "lib\open-browser.js" "" "%SITE_URL%"
)

node server.js

echo.
echo   The server has stopped.
pause
