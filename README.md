# Krümelvolk

Ruhiges Pixel-Rätsel mit Ameisen für Android, Browser und iPhone. Ohne Werbung, Käufe oder Datensammlung, offline spielbar.

Trupps farbiger Ameisen tragen ein Bild Steinchen für Steinchen ab. Sie erreichen nur, was von außen frei liegt. Wer nichts findet, wartet auf einem der knappen Nestplätze.

## Entwickeln

```sh
npm ci
npm run dev      # Entwicklungsserver
npm test         # Regeln und Lösbarkeit aller Level
npm run build    # Browser-Version nach dist/
npm run bake     # Kampagne neu berechnen (nur fehlende Level, alles mit `-- --all`)
```

| Pfad | Inhalt |
| --- | --- |
| `src/core` | Regeln, Level-Generator, Spielstand (ohne Darstellung) |
| `src/data` | Bildmotive und vorberechnete Level |
| `src/view` | Spielfeld und Ameisen auf Canvas |
| `src/main.ts` | Oberfläche und Spielablauf |
| `android` | Schlanke Android-Hülle um die Browser-Version |

## Android-App

```sh
npm run build
cd android && gradle assembleRelease -PsigningProps=/pfad/zu/keystore.properties
```

Vor jeder neuen Ausgabe `versionCode` in `android/app/build.gradle` erhöhen. Updates lassen sich nur installieren, wenn sie mit demselben Schlüssel signiert sind. Der Schlüssel gehört nicht ins Repository.

## Automatisches Deployment

Jeder Push auf `main` wird getestet, gebaut und per rsync über SSH hochgeladen. Einzurichten unter *Settings → Secrets and variables → Actions*:

| Art | Name | Beispiel |
| --- | --- | --- |
| Variable | `DEPLOY_HOST` | `server.example.org` |
| Variable | `DEPLOY_PORT` | `22` (optional) |
| Variable | `DEPLOY_USER` | `deploy` |
| Variable | `DEPLOY_PATH` | `/var/www/ameisen` |
| Secret | `DEPLOY_KEY` | privater SSH-Schlüssel nur für diesen Zweck |
| Secret | `DEPLOY_KNOWN_HOSTS` | Ausgabe von `ssh-keyscan -p 22 server.example.org` |

Der Zielordner darf nur dieses Spiel enthalten: Fremde Dateien darin werden gelöscht. Für Offline-Betrieb und das Symbol auf dem iPhone ist HTTPS nötig.

Schriften: Grandstander und Atkinson Hyperlegible (SIL Open Font License).
