#!/usr/bin/env bash
# Startet Rogame im Emulator, öffnet Spiele, prüft Zurück-Taste, Drehen, Neustart und Log.
# Jeder Schritt prüft den sichtbaren Text, nicht nur, dass nichts abstürzt.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p smoke
PKG=app.rogame
launch() { adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 > /dev/null; }
dump() { adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1 || true; adb shell cat /sdcard/ui.xml 2> /dev/null || true; }
# Wartet bis zu 60 s auf einen Text in der Oberfläche
expect() {
  for _ in $(seq 20); do
    dump > "smoke/$1.xml"
    if grep -qE "$2" "smoke/$1.xml"; then adb exec-out screencap -p > "smoke/$1.png"; echo "::notice::$1 in Ordnung"; return; fi
    # Der Emulator ist beim Hochfahren oft überlastet. Meldungen über andere Apps wegtippen, über Rogame nicht.
    if grep -q "isn't responding" "smoke/$1.xml"; then
      if grep -q "Rogame isn't responding" "smoke/$1.xml"; then echo "::error::Rogame reagiert nicht"; exit 1; fi
      tap Wait; sleep 2; launch
    fi
    sleep 3
  done
  adb exec-out screencap -p > "smoke/$1.png"
  echo "::error::$1: '$2' nicht gefunden. Sichtbar: $(grep -oE 'text="[^"]+"' "smoke/$1.xml" | head -20 | tr '\n' ' ')"; exit 1
}
# Tippt auf die Mitte des letzten Elements mit genau diesem Text
tap() { tapnode "text=\"$1\""; }
tapnode() {
  local b; b=$(dump | tr '>' '\n' | grep -E "$1" | grep -oE 'bounds="[^"]+"' | tail -1 | grep -oE '[0-9]+' | tr '\n' ' ')
  [ -n "$b" ] || { echo "::error::'$1' zum Tippen nicht gefunden"; exit 1; }
  read -r x1 y1 x2 y2 <<< "$b"; adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
}
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
# Der Startbildschirm des Emulators hängt beim Hochfahren manchmal dauerhaft, seine Meldung verdeckt dann die App.
# Dialoge daher ausblenden; ob Rogame selbst hängt oder abstürzt, zeigt am Ende das Log.
adb shell settings put global hide_error_dialogs 1; adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null || true
adb logcat -c
launch
expect 1-start 'text="Rogame"'
# Suche mit einem Wort ohne Umlaute. Die Tastatur braucht beim ersten Mal manchmal etwas Anlauf.
for _ in 1 2 3; do
  tapnode 'class="android.widget.EditText"'; sleep 3
  adb shell input text chess; sleep 3
  if dump | grep -q 'Treffer'; then break; fi
done
adb shell input keyevent KEYCODE_ENTER; sleep 2
expect 2-suche 'Treffer'
tap Schach
expect 3-auswahl 'text="Meister"'
tap Spielen
expect 4-schach 'text="Du bist dran"'
read -r W H < <(adb shell wm size | grep -oE '[0-9]+x[0-9]+' | tail -1 | tr x ' ')
# Quer drehen: das Spiel muss weiterlaufen
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 3
expect 5-quer 'text="Du bist dran"'
adb shell settings put system user_rotation 0; sleep 2
adb shell input keyevent BACK
expect 6-zurueck 'text="Einstellungen"|text="Schach"'
adb shell am force-stop $PKG; launch
expect 7-neustart 'text="Zuletzt gespielt"'
adb shell input keyevent BACK; sleep 3
if adb shell dumpsys activity activities | grep -E 'ResumedActivity' | grep -q $PKG; then echo "::error::Zurück beendet die App nicht"; exit 1; fi
adb logcat -d > smoke/logcat.txt
# Nur Abstürze der App selbst zählen, nicht die der Testwerkzeuge
if grep -E "Process: $PKG|ANR in $PKG|chromium.*(Uncaught|SyntaxError)" smoke/logcat.txt; then echo "::error::Fehler im Log"; exit 1; fi
echo "::notice::WebView $(adb shell dumpsys package com.google.android.webview | grep -m1 versionName | tr -d ' ')"
# Kleine Bilder ins Protokoll, damit man sie auch ohne Artefakt-Zugriff ansehen kann
command -v convert > /dev/null || sudo apt-get install -y -qq imagemagick > /dev/null
convert smoke/1-start.png smoke/3-auswahl.png smoke/4-schach.png smoke/5-quer.png -resize x560 +append -quality 60 smoke/alle.jpg
echo "BILD-ANFANG"; base64 -w 3000 smoke/alle.jpg; echo "BILD-ENDE"
