# Rogame

Über 100 Spiele in einer App, für Android und den Browser. Ohne Werbung, ohne Käufe, offline spielbar.

## Entwickeln

```sh
npm ci
npm run dev      # http://localhost:5173
npm run build    # fertige Seite in dist/
```

## Aufbau

| Ort | Inhalt |
| --- | --- |
| `src/games/<id>.ts` | Ein Spiel pro Datei, wird erst beim Öffnen geladen |
| `src/core/list.ts` | Namen, Regeln, Symbole und Stufen aller Spiele |
| `src/core/host.ts` | Rahmen für alle Spiele: Zurück, Speichern, Tipp, Punkte, Ende |
| `src/core/*` | Gemeinsames wie Karten, Spielsteine, Computergegner, Physik, Ton |
| `src/main.ts` | Übersicht, Suche, Dialoge, Einstellungen |

Ein neues Spiel braucht eine Datei in `src/games/` und einen Eintrag in `src/core/list.ts`. Level-Spiele leiten ihr Rätsel aus Spiel, Stufe und Levelnummer ab. Wer einen Erzeuger ändert, ändert also bereits gespielte Level.

## Prüfen

Alle Werkzeuge brauchen `npm run dev` und Playwright.

```sh
node tools/check.mjs sudoku,chess 3 --shots bilder   # Testspieler spielt je Stufe 3 Level durch
node tools/arena.mjs chess 10 0,1,2,3                # Siegquote gegen den Computer je Stufe
```

`npx tsx tools/physik.ts` prüft das Katapult: Nach 600 Schüssen darf praktisch kein Teil ohne Stütze liegen bleiben.

`tools/android-smoke.sh` startet die App im Emulator. Das läuft bei jedem Push über GitHub Actions.

## Android

```sh
npm run build
cd android && gradle assembleRelease -PsigningProps=/pfad/zu/keystore.properties
```

Vor jeder neuen Ausgabe `versionCode` in `android/app/build.gradle` erhöhen. Updates lassen sich nur installieren, wenn sie mit demselben Schlüssel signiert sind. Der Schlüssel gehört nicht ins Repository.

## Browser

Den Inhalt von `dist/` auf einen Webserver mit HTTPS legen. Nach dem ersten Besuch läuft alles offline und lässt sich als App installieren.

## Krümelvolk

Liegt eine gebaute Krümelvolk-Version unter `public/kruemelvolk/`, erscheint sie automatisch als weiteres Spiel. Übernehmen mit `bash tools/kruemelvolk.sh pfad/zu/dist`, zuletzt Version 1.2.0 (Commit d9b388f).

Lizenzen fremder Teile: `public/lizenzen.txt`.
