@echo off
setlocal
where node.exe >nul 2>nul
if errorlevel 1 set "PATH=%~dp0..\.tools\node-v22.23.5-win-x64;%PATH%"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 22+ is required. Install Node.js, then run npm ci.
  exit /b 1
)
set "TASK=%~1"
if not defined TASK set "TASK=dev"
if "%TASK%"=="dev" goto run
if "%TASK%"=="public:dev" goto run
if "%TASK%"=="local:prepare" goto run
if "%TASK%"=="local:build" goto run
if "%TASK%"=="local:preview" goto run
if "%TASK%"=="local:check" goto run
if "%TASK%"=="test:local" goto run
if "%TASK%"=="check" goto run
if "%TASK%"=="build" goto run
if "%TASK%"=="typecheck" goto run
if "%TASK%"=="preview" goto run
if "%TASK%"=="private:init" goto run
if "%TASK%"=="private:dev" goto run
if "%TASK%"=="private:build" goto run
if "%TASK%"=="private:preview" goto run
if "%TASK%"=="private:check" goto run
if "%TASK%"=="test:privacy" goto run
if "%TASK%"=="test:catalog" goto run
if "%TASK%"=="test:build" goto run
if "%TASK%"=="test:workbench" goto run
echo Valid tasks: dev, public:dev, local:prepare, local:build, local:preview, local:check, test:local, check, build, typecheck, preview, private:init, private:dev, private:build, private:preview, private:check, test:privacy, test:catalog, test:build, test:workbench
exit /b 1
:run
pushd "%~dp0.."
call npm.cmd run %TASK%
set "TASK_EXIT=%ERRORLEVEL%"
popd
exit /b %TASK_EXIT%
