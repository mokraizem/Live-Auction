@echo off
setlocal
cd /d "%~dp0"

for %%c in (up start down restart status logs test db admin mail reset) do if /i "%~1"=="%%c" goto ready
goto help

:ready
docker info >nul 2>&1
if errorlevel 1 (
  echo Docker is not running. Open Docker Desktop, wait until it is ready, and try again.
  exit /b 1
)
if not exist .env copy .env.example .env >nul
goto %~1

:up
call :stopsync
docker compose up --build --watch
exit /b

:start
call :stopsync
docker compose up --build --detach --wait
if errorlevel 1 exit /b 1
call :startsync
echo.
echo Going Twice is running at http://localhost:8080
exit /b 0

:down
call :stopsync
docker compose down
exit /b

:restart
call :stopsync
docker compose down
if errorlevel 1 exit /b 1
goto start

:status
docker compose ps
exit /b

:logs
docker compose logs --follow --tail 100 %2
exit /b

:test
docker compose run --build --rm test
exit /b

:db
docker compose exec db psql -U postgres auction
exit /b

:admin
if "%~2"=="" (
  echo Usage: dev admin EMAIL
  echo Register on the site with that email first.
  exit /b 1
)
docker compose exec realtime node realtime/make-admin.ts "%~2"
exit /b

:mail
start "" http://localhost:8025
exit /b 0

:reset
echo This deletes the database: every account, lot, bid and picture.
set "answer="
set /p "answer=Type DELETE to continue: "
if not "%answer%"=="DELETE" (
  echo Nothing was deleted.
  exit /b 1
)
call :stopsync
docker compose down --volumes
exit /b

rem Copies code edits into the running containers. "up" does this itself;
rem "start" needs a hidden process, whose id is kept so it can be stopped.
:startsync
powershell -NoProfile -Command "(Start-Process docker 'compose watch --no-up' -WindowStyle Hidden -PassThru).Id" > .sync.pid
exit /b

:stopsync
if not exist .sync.pid exit /b 0
set "pid="
set /p pid=<.sync.pid
taskkill /f /t /fi "PID eq %pid%" /fi "IMAGENAME eq docker.exe" >nul 2>&1
del .sync.pid
exit /b 0

:help
echo Usage: dev COMMAND
echo.
echo   up        Run everything and show the output here. Ctrl+C stops it.
echo   start     Run everything in the background and give the terminal back.
echo   down      Stop and remove the containers. The data is kept.
echo   restart   down, then start.
echo   status    Show what is running.
echo   logs      Follow the output. Add a name for one service: dev logs web
echo   test      Run the checks.
echo   db        Open a database prompt. Type \q to leave.
echo   admin     Make an account an admin: dev admin you@example.com
echo   mail      Open the mails the site has sent. None leaves this computer.
echo   reset     Remove the containers AND the data. Asks first.
if "%~1"=="" exit /b 0
exit /b 1
