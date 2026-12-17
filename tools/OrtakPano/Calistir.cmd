@echo off
setlocal
cd /d "%~dp0"
set "out=%LOCALAPPDATA%\KisKalkaniPano\Ortak"
if not exist "%out%" mkdir "%out%"
"%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:winexe /out:"%out%\OrtakPano.exe" "OrtakPano.cs"
if errorlevel 1 (
  echo Derleme basarisiz. Acik Ortak Pano penceresini kapatin ve .NET Framework 4.8 kurulumunu kontrol edin.
  pause
  exit /b 1
)
start "" "%out%\OrtakPano.exe"
