# backen — Pizza und Brot in einer App

Nutzer: Laurent (Deutsch, Du-Form, iPhone vom Home-Bildschirm). Repo der Organisation rizziapps, öffentlich wegen GitHub Pages.
Änderungen direkt auf `main`. Keine Schlüssel oder Daten committen.
Am 27.12.2026 neu gebaut aus `pizza.html` und `brot.html` (strakekine/panini-wm-2026). Die alten Dateien bleiben dort unverändert.
**Vorgabe: Funktionen nicht ändern, nur einfacher und schöner** — am Anfang Pizza oder Brot, Kacheln mit Symbolen, Einzelheiten
als Karte von unten, Leiste unten (Start ganz links). Kein Durchscrollen.
**Vor Änderungen am Rechnen lesen:** `REGELN-pizza.md` (Gärmodell, Hefe-Anker, Sollwerte), `REGELN-brot.md` (Planer, Auffrischen).

| Datei | Was |
|---|---|
| `index.html` | Gerüst und Karteninhalte: `<template id="t-pizza\|t-brot\|t-cloud">`, je Karte ein `.pane[data-pane]` (`data-i` Symbol, `data-t` Titel) |
| `huelle.js` | `HU`: Tabs, Karten, Kacheln, Nachfragen (`HU.frage`, `HU.eingabe` statt `confirm`/`prompt`), Speicherung, `FASSUNG` (bei jeder Änderung hochzählen) |
| `pizza.js`, `brot.js` | `PIZZA`, `BROT`: Rechenteil wörtlich aus den alten Apps, die Marken (`Gärmodell`, `===== Logik` …) braucht der Test |
| `stil.css` | Farben je Art über `body[data-k]`, hell und dunkel |
| `cloud.js` | Kopie aus `rizziapps/turnier`, dort ändern und herkopieren; `test/speicher-worker.mjs` = Kopie von dessen `cloud/worker.js` |
| `sw.js` | offline: erst Netz (3 s), dann Zwischenspeicher. Neue Datei → in `DATEIEN` eintragen |

## Regeln
- Die Panes bleiben im Dokument und werden in die Karte gehängt, nicht neu gebaut. Felder mit Fokus nie neu bauen, nie `.value`
  setzen (`focusIn(box) && typing()`). `viewport-fit=cover` + Abstände `--so`/`--su` + fester
  Farbstreifen `#oben` gehören zusammen. **Nie `apple-mobile-web-app-status-bar-style: black-translucent`** (am iPhone des Nutzers ausprobiert:
  heller Schleier über dem Kopf) und `#oben` immer **höher als 10px**, deckend, volle Breite, **nichts Festes darüber, auch nicht unsichtbar** (`#dim`, `#dlg` beginnen darum erst darunter): nur dann malt iOS die Fläche hinter der Uhr in
  dieser Farbe statt zu verwischen (Regeln: github.com/rexdotsh/ios-pwa-top-blur). Den Statusleisten-Stil liest iOS nur beim Ablegen.
  Uhr-Fläche am iPhone bestätigt (27.12.2026). `zugFarbe`: Farbe beim Runterziehen = Farbe von `<body>`
  (nur `<html>` zu färben half am iPhone nicht), oben wie der Streifen; den Seitengrund malt darum `#app`.
- Kalender: Safari = Download, Home-Bildschirm = Teilen-Leiste (am iPhone mit der alten App geprüft).
- Ein Pizzateig und ein Brot dürfen gleichzeitig laufen, je Art nur einer.
- Speicher: `backen_pizza` (Rezepte), `_last` (Plan, laufender Teig), `_log`; `backen_brot`, `_rez`, `_log`.
- Umzug: Sicherungsdatei der alten Apps unter Speicherung → Sicherungsdatei laden. Zweimal laden verdoppelt nichts.
- Kacheln (vom Nutzer nach Vorher-Nachher-Bildern bestätigt, 27.12.2026): Pizza → Planen in drei Gruppen „Dein Plan“, „Das kommt heraus“, „Dazu“;
  klein steht der Name, groß die Antwort, und die Karte heißt wie die Kachel. „Gärplan“ bleibt so (nicht „Gehzeit“). „Passt der Plan?“ ist nur
  bei Hinweisen eine Kachel, sonst steht sie unten in Ablauf (Planen) und Teig jetzt (Backen), `data-mit`. Brot: Essenszeit nur im Kopf.
- App-Symbol (vom Nutzer bestätigt, 27.12.2026): links Pizza, rechts Brot, weil beides drin ist.

## Cloud
Regeln im `CLAUDE.md` von `rizziapps/turnier`. App-Name `backen`, Dokumente `pizza`, `pizza-rezepte`, `pizza-log`, `brot`, `brot-rez`,
`brot-log`. Protokolle und Rezepte liegen dort als Objekt nach Schlüssel (nicht als Liste), damit Einträge zweier Geräte beide
bleiben. `run.tid` ist je Teig zufällig: zwei verschiedene laufende Teige werden nie gemischt. **Eingerichtet vom Nutzer, am 27.12.2026 live geprüft** (zwei Browser). **Jede App hat ihren eigenen Code** (vom Nutzer): `backen_konto_v1`.

## Tests (alle vier vor jedem Push, laufen parallel)
`node test/modell.mjs` · `node test/brot.mjs` · `node test/cloud.mjs` (`--gegenprobe` muss anschlagen) ·
`node test/oberflaeche.mjs [--bilder ordner]` (Playwright, ganzer Ablauf mit fester Uhrzeit, zwei Handys, Umzug, 320 px).
Am iPhone noch nicht ausprobiert.

## iPhone: Farbe hinter der Uhr und beim Ziehen (Rezept, auch für neue Apps)
Vom Nutzer am iPhone bestätigt (27.12.2026, hell und dunkel). Nach vielen Fehlversuchen so, nicht neu ausprobieren:
1. Kein `apple-mobile-web-app-status-bar-style: black-translucent`. iOS liest das nur beim Ablegen auf dem Home-Bildschirm;
   alles andere hier wirkt nach Schließen und Öffnen, **neu ablegen ist dann nicht nötig**.
2. Oben ein fester Kasten in Kopffarbe (`#oben`: `position:fixed`, volle Breite, höher als 10px, deckend). Aus ihm nimmt iOS die Farbe.
3. Nichts Festes darf darüber liegen, auch nichts Unsichtbares: Ein `#dim` mit `opacity:0` machte die Fläche grau.
   Geschlossen `visibility:hidden`, offen erst unterhalb von `#oben` beginnen.
4. Wechselt die Farbe (Seite, Pizza/Brot), `#oben` neu einsetzen (`replaceWith(cloneNode())`), sonst liest iOS sie nicht neu.
5. Lücke beim Runterziehen: Farbe von **`body`** (nur `html` half nicht). `zugFarbe()` setzt oben die Kopffarbe, weiter unten
   keine; den Seitengrund malt `#app`. Nur bis 480px Breite, sonst werden am Computer die Ränder bunt.
6. Kein Browser hier zeigt das. Tests prüfen nur die Regeln; Aussehen immer per Bild vom Nutzer bestätigen lassen und vorher nach der
   Fassung unten in der App schauen. Ist die ganze Seite einfarbig (Listen, Recipes), fällt das Problem gar nicht auf.
