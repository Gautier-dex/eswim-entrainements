@echo off
rem Fabrique l'appli et l'ouvre dans la montre simulee.   essayer.cmd [montre]   (fr265, fr255, fenix7...)
rem Le SDK de Garmin est dans C:\Garmin\sdk, la cle qui signe l'appli dans C:\Garmin\cle, Java dans C:\Android\jdk.
setlocal
cd /d "%~dp0"
set "PATH=C:\Android\jdk\bin;%PATH%"
set "MONTRE=%~1"
if "%MONTRE%"=="" set "MONTRE=fr265"
if not exist sortie mkdir sortie
call C:\Garmin\sdk\bin\monkeyc.bat -f essai.jungle -d %MONTRE% -o sortie\essai-%MONTRE%.prg -y C:\Garmin\cle\cle-eswim.der -l 2 || exit /b 1
tasklist /fi "imagename eq simulator.exe" | find /i "simulator.exe" >nul || (start "" C:\Garmin\sdk\bin\simulator.exe & timeout /t 5 /nobreak >nul)
call C:\Garmin\sdk\bin\monkeydo.bat sortie\essai-%MONTRE%.prg %MONTRE%
