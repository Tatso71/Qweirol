@echo off
setlocal
cd /d "%~dp0"
set "QWEIROL_NODE=node"
where node >nul 2>nul
if errorlevel 1 set "QWEIROL_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "node_modules\three\build\three.module.js" (
  echo Installa le dipendenze del progetto con pnpm install.
  pause
  exit /b 1
)
"%QWEIROL_NODE%" -e "fetch('http://127.0.0.1:4173').then(r=>r.text()).then(t=>process.exit(t.includes('Qweirol')?0:1)).catch(()=>process.exit(1))"
if errorlevel 1 start "Qweirol Studio" /min "%QWEIROL_NODE%" server.mjs
start "" "http://127.0.0.1:4173"
