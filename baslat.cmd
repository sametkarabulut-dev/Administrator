@echo off
cd /d "%~dp0"
if not exist frontend\node_modules (
  call npm.cmd --prefix frontend ci || exit /b 1
)
call npm.cmd --prefix frontend run build || exit /b 1
echo http://127.0.0.1:8000
uv run --project backend --locked python -m uvicorn backend.main:app --port 8000
