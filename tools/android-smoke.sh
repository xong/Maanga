#!/usr/bin/env bash
# Startet die App im Emulator, spielt an, prüft Zurück-Taste und Neustart.
set -euo pipefail
mkdir -p smoke
PKG=app.kruemelvolk
shot() { adb exec-out screencap -p > "smoke/$1.png"; }
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb logcat -c
# Start über das Symbol im Launcher
adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1
sleep 20; shot 1-start
read -r W H < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr x ' ')
adb shell input tap $((W / 2)) $((H * 70 / 100)); sleep 4; shot 2-level
adb shell input tap $((W / 2)) $((H * 70 / 100)); sleep 2; shot 3-zug
sleep 6; adb shell am force-stop $PKG
adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1; sleep 8
adb shell input tap $((W / 2)) $((H * 70 / 100)); sleep 4; shot 4-fortgesetzt
adb shell input keyevent BACK; sleep 2; shot 5-zurueck
adb shell pidof $PKG
adb shell input keyevent BACK; sleep 2; shot 6-beendet
adb logcat -d > smoke/logcat.txt
if grep -E "FATAL EXCEPTION|chromium.*(Uncaught|SyntaxError)" smoke/logcat.txt; then exit 1; fi
