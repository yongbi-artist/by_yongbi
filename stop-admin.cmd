@echo off
chcp 65001 > nul
rem 관리자 서버(보이지 않게 켜진 것 포함)와 터널을 끄기
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"
taskkill /im cloudflared.exe /f > nul 2>&1
echo 관리자 서버를 껐어요. 다시 켜려면 start-admin.cmd 를 더블클릭하거나 컴퓨터를 다시 켜세요.
pause
