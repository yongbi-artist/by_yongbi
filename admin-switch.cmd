@echo off
chcp 65001 > nul
title by_yongbi 관리자 서버 스위치
cd /d "%~dp0"
rem 관리자 서버 켜기/끄기 스위치: 켜져 있으면 끄고, 꺼져 있으면 켜요 (바탕화면 바로가기가 이 파일을 실행해요)

powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) { exit 1 } else { exit 0 }"
if errorlevel 1 goto STOP

:START
echo.
echo   관리자 서버를 켜는 중이에요...
wscript "admin\start-hidden.vbs"
powershell -NoProfile -Command "for ($i=0; $i -lt 30; $i++) { if (Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue) { exit 0 }; Start-Sleep -Milliseconds 500 }; exit 1"
if errorlevel 1 (
  echo   [!] 서버가 켜지지 않았어요. admin\data\server.log 를 확인해 주세요.
  echo.
  pause
  exit /b
)
echo.
echo   [켜짐] 관리자 서버가 켜졌어요.
echo          https://admin.yongbi.cloud  /  http://localhost:3000/admin/
goto END

:STOP
echo.
echo   관리자 서버를 끄는 중이에요...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"
taskkill /im cloudflared.exe /f > nul 2>&1
echo.
echo   [꺼짐] 관리자 서버를 껐어요. admin.yongbi.cloud 는 이제 안 열려요.

:END
echo.
echo   (이 창은 5초 뒤에 저절로 닫혀요)
timeout /t 5 > nul
