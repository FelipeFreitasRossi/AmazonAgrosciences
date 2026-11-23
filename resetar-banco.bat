@echo off
cd /d "%~dp0backend"
if not exist .venv (
    echo Ambiente virtual nao encontrado. Execute setup.bat primeiro.
    pause
    exit /b 1
)
call .venv\Scripts\activate.bat
python -m app.scripts.reset_database
pause
