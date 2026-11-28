@echo off
chcp 65001 > nul
title by_yongbi 관리자 서버
cd /d "%~dp0"
node admin\server.js --open
pause
