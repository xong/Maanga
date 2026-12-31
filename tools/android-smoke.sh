#!/usr/bin/env bash
# Startet die App im Emulator, spielt an, prüft Zurück-Taste und Neustart.
# Jeder Schritt prüft den sichtbaren Text, nicht nur, dass nichts abstürzt.
set -euo pipefail
mkdir -p smoke
PKG=app.kruemelvolk
launch() { adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 > /dev/null; }
dump() { adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true; adb shell cat /sdcard/ui.xml 2> /dev/null || true; }
# Wartet bis zu 60 s auf einen Text in der Oberfläche
expect() {
  for _ in $(seq 20); do
    dump > "smoke/$1.xml"
    if grep -qE "$2" "smoke/$1.xml"; then adb exec-out screencap -p > "smoke/$1.png"; echo "::notice::$1 in Ordnung"; return; fi
    sleep 3
  done
  adb exec-out screencap -p > "smoke/$1.png"
  echo "::error::$1: '$2' nicht gefunden. Sichtbar: $(grep -oE 'text="[^"]+"' "smoke/$1.xml" | head -20 | tr '\n' ' ')"; exit 1
}
# Tippt auf die Mitte des Elements mit genau diesem Text
tap() {
  local b; b=$(dump | tr '>' '\n' | grep -E "text=\"$1\"" | grep -oE 'bounds="[^"]+"' | tail -1 | grep -oE '[0-9]+' | tr '\n' ' ')
  read -r x1 y1 x2 y2 <<< "$b"; adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
}
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb logcat -c
launch
expect 1-start 'text="Level 1"'
tap 'Level 1'
expect 2-level 'text="Greifer"'
read -r W H < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr x ' ')
adb shell input tap $((W / 2)) $((H * 68 / 100)); sleep 8
adb exec-out screencap -p > smoke/3-zug.png
# Der Hinweis verschwindet erst nach einem gültigen Zug
if dump | grep -q 'Tippe auf einen Trupp'; then echo "::error::Zug kam nicht an"; exit 1; fi
echo "::notice::3-zug in Ordnung"
adb shell input keyevent BACK
expect 4-zurueck 'text="Tagesbild spielen"'
adb shell am force-stop $PKG; launch
expect 5-neustart 'text="Level 1"'
adb shell input keyevent BACK; sleep 3
if adb shell dumpsys activity activities | grep -E 'ResumedActivity' | grep -q $PKG; then echo "::error::Zurück beendet die App nicht"; exit 1; fi
adb logcat -d > smoke/logcat.txt
if grep -E "FATAL EXCEPTION|chromium.*(Uncaught|SyntaxError)" smoke/logcat.txt; then echo "::error::Fehler im Log"; exit 1; fi
echo "::notice::WebView $(adb shell dumpsys package com.google.android.webview | grep -m1 versionName | tr -d ' ')"
