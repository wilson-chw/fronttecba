@echo off
cd /d %~dp0
call ..\backend\.venv\Scripts\activate.bat
python serve_dist_spa.py
