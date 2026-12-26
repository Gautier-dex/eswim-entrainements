@echo off
chcp 65001 >nul
title Montre ESWIM
setlocal
set "ANDROID_AVD_HOME=C:\Android\avd"
set "ANDROID_SDK_ROOT=C:\Android\sdk"
set "ANDROID_HOME=C:\Android\sdk"
set "ADB=C:\Android\sdk\platform-tools\adb.exe"
set "EMU=C:\Android\sdk\emulator\emulator.exe"
set "MONTRE=emulator-5580"
set "APK=%~dp0sortie\eswim-essai-pc.apk"
set "SITE=http://127.0.0.1:5190"
set "SITE_LANCE="
set "APPLI=dev.pages.eswim.essai"

if not exist "%EMU%" (echo La montre simulée n'est pas installée dans C:\Android. & goto rate)
if not exist "%APK%" (echo L'appli n'est pas encore fabriquée : sortie\eswim-essai-pc.apk manque. & goto rate)

if not exist "%~dp0..\node_modules\vite" (echo Il manque les outils du site : lancer d'abord npm install dans son dossier. & goto rate)

rem Le site tourne sur ce PC, avec sa propre petite base : rien ne va en ligne.
curl -s -o nul %SITE%/ && goto montre
rem CI : sans ça, le site lit aussi le clavier de cette fenêtre et avale les touches O, S et Q.
set "CI=true"
start "" /b /d "%~dp0.." node node_modules\vite\bin\vite.js --host 127.0.0.1 --port 5190 --strictPort <nul >"%~dp0sortie\site.log" 2>&1
set "SITE_LANCE=1"

:montre
"%ADB%" start-server >nul 2>&1
echo Je prépare la montre (compte 1-2 minutes)...
set /a TOURS=0

rem Tant que l'appli n'est pas ouverte : allumer la montre si elle est éteinte, puis attendre.
rem Une montre en train de s'éteindre est laissée finir avant d'en allumer une autre.
:tour
set /a TOURS+=1
if %TOURS% geq 120 (echo La montre ne répond pas. Le détail est dans sortie\montre.log. & goto rate)
"%ADB%" -s %MONTRE% get-state >nul 2>&1
if not errorlevel 1 goto poser
tasklist /fi "imagename eq emulator.exe" 2>nul | find /i "emulator.exe" >nul
if errorlevel 1 start "" /b "%EMU%" -avd watch6 -port 5580 -no-audio -no-boot-anim -no-snapshot -no-metrics -gpu swiftshader_indirect >"%~dp0sortie\montre.log" 2>&1
goto patienter

:poser
set "PRETE="
for /f %%a in ('"%ADB%" -s %MONTRE% shell -n getprop sys.boot_completed 2^>nul') do set "PRETE=%%a"
if not "%PRETE%"=="1" goto patienter
"%ADB%" -s %MONTRE% install -r "%APK%" >nul 2>&1
if errorlevel 1 goto patienter
"%ADB%" -s %MONTRE% shell -n svc power stayon true >nul 2>&1
"%ADB%" -s %MONTRE% shell -n input keyevent KEYCODE_WAKEUP >nul 2>&1
"%ADB%" -s %MONTRE% shell -n am start -n %APPLI%/.Liste >nul 2>&1
if not errorlevel 1 goto pret

:patienter
ping -n 3 127.0.0.1 >nul
goto tour

:pret
start "" "%SITE%/?favoris=1"
echo.
echo C'est prêt : la montre est dans sa fenêtre, le site dans le navigateur.
echo.
echo   Pour les relier : sur la montre, « Relier au téléphone » donne un code.
echo   Sur le site, mets une séance en favori, puis Favoris, « Envoyer sur ma montre ».
echo.
echo   Toucher           cliquer
echo   Faire défiler     la molette, ou garder le clic et glisser
echo   Bouton Retour     la flèche en haut de la barre, à droite du cadran
echo   Garder Retour     la même flèche, une seconde
echo.
echo   Ici : touche O pour rouvrir l'appli, S pour rouvrir le site, Q pour tout éteindre.
echo.
:touches
choice /c OSQ /n >nul
if errorlevel 4 exit /b 1
if errorlevel 3 goto eteindre
if errorlevel 2 (start "" "%SITE%/?favoris=1" & goto touches)
"%ADB%" -s %MONTRE% shell -n am start -n %APPLI%/.Liste >nul 2>&1
goto touches

:eteindre
echo J'éteins la montre et le site.
"%ADB%" -s %MONTRE% emu kill >nul 2>&1
rem seulement le site lancé par cette fenêtre
if defined SITE_LANCE for /f "tokens=5" %%p in ('netstat -ano ^| findstr /c:"127.0.0.1:5190 " ^| findstr /c:" 0.0.0.0:0 "') do taskkill /f /pid %%p >nul 2>&1
exit /b 0

:rate
echo.
pause
exit /b 1
