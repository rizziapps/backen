# Brot: Regeln und Entscheidungen

> Übernommen am 27.12.2026 aus der alten App (strakekine/panini-wm-2026). Rechnen, Zustand und Entscheidungen gelten weiter.
> Was hier über Tabs, Karten, `body[data-…]`, `prompt()` und Dateinamen steht, beschreibt die **alte Oberfläche**; die neue steht in `CLAUDE.md`.

## Brotplaner (`brot.html`) — Stand und Regeln

Nutzer: Laurent (Luxemburg), derselbe Hobbybäcker. Deutsch, Du-Form, Widerspruch erwünscht.
**`pizza.html` wird dafür nie angefasst** — Teile werden kopiert, nicht geteilt. Eigener
localStorage-Schlüssel `brot_planer_v1` (+ `_log`); die Pizza-App nutzt `pizza_teigplaner_v1`,
beide liegen auf derselben Herkunft.

**Zweck:** Nicht rechnen wie die Pizza-App, sondern „wo bin ich, was kommt als Nächstes".
**Kein Gärmodell.** Jeder Schritt hat eine Spanne `h:[min,max]` aus dem Rezept; die Spannen sind
der Spielraum für den Planer und das, was im Backen-Tab nachrückt. Lernen soll die App später
aus den echten Zeiten im Verlauf, nicht aus Konstanten.

**Fakten vom Nutzer:** Roggen-Anstellgut, 100 % Hydration, wöchentlich gefüttert (auf 50 g
reduzieren + 50 g Roggenvollkorn + 50 g Wasser, 2–3 h warm, dann Kühlschrank). Anstellgut =
10 % des Sauerteigmehls. Sauerteigmehl ≈ 20 % des Gesamtmehls bei Weizen (Roggenbrote mehr,
das Rezept gewinnt). Liegt die Fütterung beim **Ansetzen** (nicht heute) mehr als 7 Tage
zurück — gezählt in **Kalendertagen** wie die Anzeige „Tag 7“, also erst ab Tag 8 (`needsRefresh`;
in Stunden gezählt widersprach es am Fütterungstag dem Hinweis „nimm den Rest“) —, wird vorher aufgefrischt (4–8 h); das Auffrischen zählt als Fütterung. Küche ≈ 24 °C,
Backofen Ober-/Unterhitze mit Gusseisentopf, Kneter Halo Core. Arbeits- und Schlafzeiten (Ausgangswert `WEEK`, einstellbar unter „Meine Woche“). Brot darf bis ~24 h vor dem Essen
fertig sein; je Rezept als Essfenster `eat:[min,max]` h nach dem Backen (Roggen frühestens 24 h).

**Datenmodell:** `S = {tpl, flour, start, eat, sel, week, starter:{fed}, run, showHidden}` unter
`brot_planer_v1`; eigene Rezepte unter `_rez`, Verlauf unter `_log` (mit Bewertung `again`,
`kids`, `gare`, `note`), Datum der letzten Sicherung unter `_exp`, letzte Änderung unter `_chg`. `run = {name, rid, flour, eat,
eatAt, steps (eingefroren, skaliert, Auffrischen entschieden, ggf. `p`), done:[ms…]}`; `done[0]` = Start.
`WEEK` im Code ist nur der Ausgangswert für `S.week`.
`h` eines Schritts ist die Zeit **bis zum nächsten Schritt**, nicht die Dauer des Handgriffs — die
steht in `hand` (Kneten: h 45 min, hand 15 min, davon 10–12 min Halo Core). Angezeigt wird beides
getrennt über `stepTiming()`; vorher las sich „Hauptteig kneten · 45 min“ wie 45 min Kneten.
Beim letzten Schritt zeigt die App die Abkühlzeit aus `eat` („Anschneiden frühestens nach …“) —
gerechnet wird immer mit `eat`, nie mit dem Rezepttext; so fällt auf, wenn beide auseinanderlaufen.
`timeline(steps, done, start, now)`: erledigte Schritte mit echter Zeit, danach aufsummierte
Mitte/Min/Max; der nächste offene Schritt wird nie in die Vergangenheit gelegt. Abläufe sind
linear (parallele Vorstufen wie Brühstück gibt es noch nicht). Die iPhone-Regeln der Pizza-App
gelten unverändert.

**Planer („Wann wird gegessen?“):** rückwärts von der Essenszeit. Das Ende („Aus dem Ofen“)
liegt im Essfenster des Rezepts, gesucht wird je halbe Stunde ein Plan per Tiefensuche über
die Dauern in Viertelstunden, Rezeptmitte zuerst (`scheduleBack`). Regeln: jeder Handgriff
(Beginn + `hand` Minuten) ausserhalb von `S.week`; Schritte mit `stay` (Ofen an: Vorheizen,
Backen) **die ganze Dauer** zu Hause; nichts vor jetzt; Auffrischen nur, wenn beim Ansetzen
nötig. Bis zu drei Vorschläge, je der beste in einer Hinsicht — wenig Handgriffe an
Arbeitstagen, am frischesten, nah an der Rezeptmitte —, alle drei Zahlen daneben, feste
Reihenfolge, **keine Gesamtwertung** (dieselbe Lehre wie beim Pizza-Planvorschlag). Fast
gleiche Pläne (Start und Ende < 1,5 h auseinander) werden zusammengelegt. Geht nichts,
nennt `nearestEat` die nächste machbare Essenszeit davor und danach. Übernehmen schreibt
`S.sel = {tpl, refresh, ds}` und `S.start`; die Dauern landen als `p` in den Schritten und
damit im eingefrorenen Lauf (`timeline` nimmt `p` statt der Mitte). `run.eatAt` meldet im
Backen-Tab, ob die Essenszeit noch hält.
**Abweichung auffangen:** Beim Start mit übernommenem Plan merkt sich der Lauf dessen Uhrzeiten
(`run.target`). Nach Start, „Erledigt“, Zurücknehmen und Uhrzeit-Korrektur setzt `absorb()` die
Dauern der offenen Schritte so, dass jeder nächste Schritt wieder auf seine geplante Uhrzeit
kommt, begrenzt auf die Rezeptspanne — gierig von vorn: der erste dehnbare Schritt gibt nach,
danach stimmen die Zeiten wieder. Anlass: Sauerteig 27 min zu früh angesetzt (20:28 statt 20:55),
und „am ehesten“ rutschte vor den Feierabend. Reicht die Spanne nicht, zeigt der Backen-Tab die
geplante Uhrzeit und wie weit sie ausserhalb liegt. Läufe ohne übernommenen Plan bleiben wie
bisher (Mitte der Spanne ab dem echten Zeitpunkt).
Mit seiner Woche ist die `stay`-Regel nie bindend (kein Termin ist kürzer als eine
Ofenstunde) — darum prüft der Test sie mit einer eigenen Woche (Termin Sa 12:00–12:30).
Geprüft, dass er anschlägt: ohne `stay`-Regel 8 Verstöße.

**Lernen:** `learned(log, rid)` = echte Dauern je Schritttitel aus den letzten fünf Broten des
Rezepts (Auffrischen über alle Rezepte, dasselbe Glas). Angezeigt im Ablauf („Bei Dir bisher“);
liegt der Schnitt bei mindestens zwei Broten ausserhalb der Spanne (`offRange`), meldet der
Planen-Tab das und verweist aufs Rezept-Bearbeiten. **Bewusst kein automatisches Nachstellen**:
die Zeiten hängen daran, dass „Erledigt“ pünktlich getippt wird, und ein vergessener Tipp
sähe aus wie eine lange Gare. Darum fragt „Erledigt“ nach, wenn es mehr als 30 min vor dem
frühesten Zeitpunkt liegt (`doneNow`), und „Andere Uhrzeit“ / „✎“ korrigieren nachträglich.

**Kalender und Küche:** aus der Pizza-App kopiert, samt Safari/Home-Bildschirm-Weiche (dort
am Gerät geprüft, hier nicht erneut). UIDs `brotplaner-<id>-<Schritt>`; der Plan bekommt
beim ersten Export `S.calId`, der Lauf übernimmt sie, damit ein Export vor dem Start durch
den späteren ersetzt wird. Ofen-Schritte stehen mit ihrer ganzen Dauer im Kalender.
Küchenmodus zeigt den nächsten Schritt, Countdown bis zum frühesten Zeitpunkt, Reifezeichen,
Zutaten und „Erledigt“; hält Wake Lock.

**Sicherung und Erinnerung:** Speicher wie bei der Pizza-App — localStorage, getrennt zwischen
Safari und Home-Bildschirm, von iOS löschbar. Einziger Weg zum Behalten und Übertragen ist die
Sicherungsdatei (SICHERN/WIEDERHERSTELLEN in der Verlauf-Karte). `setLog`/`saveRez` schreiben
`_chg`; `needBackup(chg, exp, snooze, now)` blendet oben im Planen-Tab eine Erinnerung ein, wenn
seit der letzten Sicherung etwas geändert wurde und sie älter als 14 Tage ist (oder es keine gab);
„Später“ = 3 Tage Ruhe (`_snooze`). Wiederherstellen setzt `_chg` auf das Datum der Sicherung,
sonst erinnerte die App direkt nach dem Laden. Automatischer Abgleich mit iCloud geht nicht ohne
eigenen Server — mit dem Nutzer besprochen.

**Testen:** `node test/brot.mjs` schneidet den Block zwischen den Marken `Logik` und
`Oberfläche` aus und prüft Vorlagen (10-%-Regel, Hydration), Skalierung, Auffrischen,
Zeitachse und Wochenplan in Zeitzone Europe/Luxembourg. Dieser Block fasst kein DOM an.

**Reihenfolge (abgesprochen):** 1. laufender Teig + Anstellgut + drei Vorlagen (erledigt);
2. Rezeptsammlung mit Bewertung (nochmal backen ja/vielleicht/nie wieder, Kinder, Notiz,
optional Gare), Import über festes Format aus einem Claude-Chat, Sicherung (erledigt;
`ANLEITUNG` und `importRecipe()` gehören zusammen — wer das Format ändert, ändert beide;
Gleichzeitiges — Sauerteig, Poolish, Brühstück — steht in EINEM Schritt, die Zutaten tragen
`teil`, und die 10-%-Regel prüft nur den Sauerteig-Teil; ohne `teil` und mit Hefe im Schritt
wird nicht geprüft statt falsch gewarnt. Hefe wird nicht umgerechnet, er kauft, was das Rezept will. Nur ein einzelner
Laib wird auf den Gusseisentopf übersetzt — Buns, Brötchen, Baguettes, Kastenbrote backen wie im Rezept;
die erste Fassung der Anleitung hat auch Buns in den Topf geschickt);
3. Rückwärtsplanung auf die Essenszeit mit Wochenplan (erledigt); 4. Lernen aus echten Zeiten,
Kalender, Küchenmodus (erledigt). **Am iPhone noch nicht ausprobiert** — Stand 11.10.2026.

