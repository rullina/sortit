@echo off
setlocal
set "NODE_OPTIONS="
set "NODE_PATH="
set "NoDefaultCurrentDirectoryInExePath=1"
node.exe "%~dp0serve.cjs" --open
if errorlevel 1 (
  echo Extract all files and check that Node.js 24 is on PATH.
  pause
)
