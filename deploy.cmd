@echo off
chcp 65001 > nul
title by_yongbi 배포
cd /d "%~dp0"
echo.
echo   블로그를 인터넷(https://yongbi-artist.github.io)에 올려요
echo.
node admin\deploy.js
echo.
pause
