// node test/oberflaeche.mjs [--bilder ordner] — im Browser, gegen den echten Worker-Code (nachgebautes D1).
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
import worker from "./speicher-worker.mjs"; import { fakeD1 } from "./d1.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const W = new URL("..", import.meta.url).pathname, env = { DB: fakeD1() }, bi = process.argv.indexOf("--bilder"), ordner = bi > 0 && process.argv[bi + 1];
let fehler = 0, n = 0, nr = 0; const ok = (b, t) => { n++; if (!b) { fehler++; console.log("✗ " + t); } };
const srv = http.createServer(async (q, s) => {
  const u = new URL(q.url, "http://x");
  if (u.pathname.startsWith("/api/")) { let b = ""; for await (const c of q) b += c; const r = await worker.fetch(new Request("http://x" + u.pathname, { method: "POST", body: b }), env); s.writeHead(r.status); return s.end(await r.text()); }
  const f = path.join(W, u.pathname === "/" ? "index.html" : u.pathname); if (!fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "content-type": { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" }[path.extname(f)] || "text/plain" }); s.end(fs.readFileSync(f));
}).listen(0); await new Promise(r => srv.on("listening", r));
const url = "http://localhost:" + srv.address().port + "/", br = await chromium.launch();
/* Feste Uhrzeit: Mittwoch, 13. Januar 2027, 17:10 — nach Feierabend */
const JETZT = new Date("2027-01-13T17:10:00+01:00");
async function handy(o = {}, adresse = url) {
  const c = await br.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: ordner ? 2 : 1, timezoneId: "Europe/Luxembourg", locale: "de-DE", acceptDownloads: true, ...o });
  await c.route(/googleapis|gstatic/, r => ordner ? r.continue() : r.abort());
  await c.addInitScript(u => { window.TEST_URL = u; }, url);
  const p = await c.newPage(); await p.clock.install({ time: JETZT }); p.setDefaultTimeout(5000); p.on("pageerror", e => ok(false, "Seitenfehler: " + e.message)); await p.goto(adresse); return p;
}
const bild = async (p, name, voll) => { if (!ordner) return; await p.clock.runFor(400); await p.waitForTimeout(350);
  if (voll) await p.addStyleTag({ content: "#sheet{max-height:none!important}" }).then(async h => { await p.setViewportSize({ width: 390, height: Math.min(2600, 60 + await p.evaluate(() => document.getElementById("sb").scrollHeight + 90)) }); await p.waitForTimeout(350); await p.screenshot({ path: `${ordner}/${String(++nr).padStart(2, "0")}-${name}.png` }); await h.evaluate(e => e.remove()); await p.setViewportSize({ width: 390, height: 780 }); });
  else await p.screenshot({ path: `${ordner}/${String(++nr).padStart(2, "0")}-${name}.png` }); };
const breit = async (p, w) => ok(await p.evaluate(() => { const s = document.getElementById("sb"); return document.documentElement.scrollWidth <= innerWidth && s.scrollWidth <= s.clientWidth; }), "zu breit: " + w);
const zu = async p => { if (await p.evaluate(() => document.body.classList.contains("open"))) await p.click("#sh .x"); await p.waitForTimeout(ordner ? 320 : 30); };
const auf = async (p, k) => { await p.click(`#m [data-s=${k}]`); await p.waitForTimeout(ordner ? 320 : 30); };
const karte = p => p.innerText("#sb"), seite = p => p.innerText("#m"), tab = (p, t) => p.click(`#nav [data-tab=${t}]`);
const ja = p => p.click("#dlg .go"), nein = p => p.click("#dlg .l");
const lies = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem(k)), k);
const setz = (p, id, v) => p.evaluate(([id, v]) => { const e = document.querySelector("#sb #" + id); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); }, [id, v]);
const alleKarten = async (p, wo) => { for (const k of await p.$$eval("#m [data-s]", b => [...new Set(b.map(x => x.dataset.s))])) { await auf(p, k); ok((await p.innerText("#stt")).length > 2 && (await karte(p)).length > 10, wo + ": Karte " + k + " ist leer"); await breit(p, wo + "/" + k); await bild(p, wo + "-" + k, true); await zu(p); } };
try {
  /* ---------- Start ---------- */
  const p = await handy(); await bild(p, "start"); await breit(p, "Start");
  // Uhr am iPhone: fester, deckender Streifen über 10px, kein black-translucent (sonst legt iOS einen Schleier darüber)
  ok(await p.evaluate(() => { const o = document.getElementById("oben"), r = o.getBoundingClientRect(), c = getComputedStyle(o); return c.position === "fixed" && r.top === 0 && r.height > 10 && r.width >= innerWidth && /^rgb\(/.test(c.backgroundColor) && !document.querySelector("[content=black-translucent]"); }), "Farbstreifen hinter der Uhr");
  const zug = () => p.evaluate(() => [document.body.style.backgroundColor, getComputedStyle(document.getElementById("oben")).backgroundColor, document.getElementById("app").getBoundingClientRect().height >= innerHeight, getComputedStyle(document.getElementById("app")).backgroundColor]);
  { const [h, o, voll, b] = await zug(); ok(h && h === o && voll && /^rgb\(/.test(b), "Runterziehen: Farbe des Streifens, Seite deckt sie sonst ab"); }
  { const v = p.viewportSize(); await p.setViewportSize({ width: 1100, height: 800 }); await p.waitForTimeout(150); ok((await zug())[0] === "", "Computer: Seitenränder bleiben hell"); await p.setViewportSize(v); await p.waitForTimeout(150); ok((await zug())[0], "Handy wieder gefärbt"); }
  const drueber = () => [...document.querySelectorAll("body *")].filter(e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return e.id !== "oben" && c.position === "fixed" && c.visibility !== "hidden" && r.width && r.top < 12 && r.bottom > 0; }).map(e => e.id).join();
  ok(await p.evaluate(drueber) === "", "nichts Festes über dem Farbstreifen"); await auf(p, "cloud"); ok(await p.evaluate(drueber) === "", "auch nicht mit offener Karte"); await zu(p);
  for (const so of ["0px", "62px"]) ok(await p.evaluate(so => { document.documentElement.style.setProperty("--so", so); const r = document.querySelector("[data-s=cloud]").getBoundingClientRect(), o = document.getElementById("oben").getBoundingClientRect(); document.documentElement.style.removeProperty("--so"); return r.top >= o.bottom; }, so), "Wolke nicht unter dem Farbstreifen " + so);
  ok(/Pizza/.test(await seite(p)) && /Brot/.test(await seite(p)), "Auswahl Pizza oder Brot");
  ok(await p.evaluate(() => !localStorage.getItem("backen_konto_v1")), "Frische App legt kein Cloud-Konto an");
  await p.click("[data-art=pizza]"); await p.waitForTimeout(100); { const [h] = await zug(); ok(h === "rgb(194, 48, 28)", "Pizza: oben rot beim Runterziehen, war " + h); }
  await p.evaluate(() => scrollTo(0, 9999)); await p.waitForTimeout(150); ok((await zug())[0] === "", "unten wieder Seitenfarbe"); await p.click("[data-tab=start]");
  /* ---------- Pizza planen ---------- */
  await p.click("[data-art=pizza]"); await bild(p, "pizza-planen"); await breit(p, "Pizza planen"); await alleKarten(p, "pizza-planen");
  ok(await p.locator("#m .gl").count() === 3 && await p.locator("#m .tile[data-s=ein]").count() === 0, "Drei Gruppen, ohne Hinweis keine Plan-Kachel");
  await auf(p, "abl"); ok(/Passt der Plan\?[^]*Plan sieht stimmig aus[^]*Gesamtgare/.test(await karte(p)), "Einschätzung steht unten im Ablauf"); await zu(p);
  await auf(p, "vor"); await p.click("[data-preset=nap48]"); ok(/Napoletana 48 h/.test(await seite(p)), "Vorlage steht auf der Kachel");
  ok(/6 × 260 g[^]*48 h, 42 h kalt/.test(await seite(p)), "Vorlage setzt den Teig");
  await auf(p, "teig"); await p.click("#sb #bw"); await p.keyboard.press("Control+A"); await p.keyboard.type("280"); ok(await p.evaluate(() => document.activeElement.id === "bw" && document.activeElement.value === "280"), "Tippen verliert den Fokus nicht");
  await p.click("#sb label:has(#n) [data-schritt='1']"); ok(await p.inputValue("#sb #n") === "7", "Plus-Knopf zählt hoch"); await zu(p); ok(/7 × 280 g/.test(await seite(p)), "Kachel folgt der Eingabe");
  await auf(p, "gaer"); const ph = p.locator("#sb .ph[data-k=h]").nth(1); await ph.click(); await p.keyboard.press("Control+A"); await p.keyboard.type("30"); ok(await p.evaluate(() => document.activeElement.value === "30"), "Gärphase tippen, Fokus bleibt");
  await p.click("#sb #addPhase"); ok(await p.locator("#sb #phases .phase").count() === 4, "Phase hinzufügen"); await p.click("#sb [data-del='3']"); await p.click("#sb [data-ball='2']"); await zu(p);
  await auf(p, "vort"); await p.click("#sb [data-pf=biga]"); await p.click("#sb #addPfPhase"); ok(await p.locator("#sb .pfph").count() === 4, "Vorteig mit zwei Phasen"); await bild(p, "biga", true); await breit(p, "Biga"); await zu(p); ok(/Biga/.test(await seite(p)), "Vorteig auf der Kachel");
  await auf(p, "vort"); await p.click("#sb [data-pf=none]"); await zu(p);
  await auf(p, "knet"); await p.selectOption("#sb .mx[data-k=k] >> nth=0", "rest"); ok(await p.isDisabled("#sb .mx[data-k=st] >> nth=0"), "Rast hat keine Striche"); await p.selectOption("#sb .mx[data-k=k] >> nth=0", "mix"); await zu(p);
  await auf(p, "zut"); await p.click("#sb #yOv"); await p.keyboard.type("0.5"); ok(/statt/.test(await karte(p)) && await p.evaluate(() => document.activeElement.id === "yOv"), "Eigene Hefemenge verschiebt das Fenster"); await p.click("#sb #yOvReset"); ok(!/statt/.test(await karte(p)), "Zurück zum Vorschlag"); await zu(p);
  await auf(p, "zeit"); await p.click("[data-genh='24']"); ok(await p.locator("#sb .gen").count() === 3, "Planvorschläge für 24 h"); await bild(p, "vorschlaege", true); await p.click("[data-gen='0']"); await p.waitForTimeout(50); ok(/24 h, 20,5 h kalt/.test(await seite(p)), "Vorschlag übernommen"); 
  await auf(p, "zeit"); await setz(p, "bake", "2027-01-13T20:00"); await zu(p); ok(/schon anfangen müssen/.test(await seite(p)), "Zu knappe Zeit wird gemeldet"); await bild(p, "zu-spaet");
  await auf(p, "vor"); await p.click("[data-preset=nap24a]"); ok(!/schon anfangen/.test(await seite(p)), "Vorlage zieht die Backzeit nach");
  await auf(p, "abl"); await p.click("#sb #steps summary >> nth=0"); ok(/Schüttwasser/.test(await karte(p)), "Schritt aufklappen"); await p.clock.runFor(31000); ok(/Schüttwasser/.test(await karte(p)), "Bleibt nach 30 s offen");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#sb #icsBtn")]); const ics = fs.readFileSync(await dl.path(), "utf8"); ok(/BEGIN:VEVENT/.test(ics) && !/<small|<br/.test(ics) && /UID:teigplaner-/.test(ics), "Kalenderdatei"); await zu(p);
  /* ---------- Rezept ---------- */
  await tab(p, "sam"); await bild(p, "pizza-sammlung"); await alleKarten(p, "pizza-sammlung"); await auf(p, "rez"); await p.fill("#sb #recName", '<img src=x onerror="window.boes=1">'); await p.click("#sb #saveBtn"); ok(await p.locator("#sb [data-load]").count() === 1 && !(await p.evaluate(() => window.boes)), "Rezept gesichert, Name bleibt Text");
  await p.click("#sb [data-drop]"); await bild(p, "nachfrage"); await nein(p); ok(await p.locator("#sb [data-load]").count() === 1, "Abbrechen löscht nicht"); await p.click("#sb [data-drop]"); await ja(p); ok(await p.locator("#sb [data-load]").count() === 0, "Rezept gelöscht");
  await p.fill("#sb #recName", "Freitag"); await p.keyboard.press("Enter"); await zu(p); await tab(p, "plan"); await auf(p, "vor"); await p.click("[data-preset=teglia]"); await tab(p, "sam"); await auf(p, "rez"); await p.click("[data-load=Freitag]"); ok(/6 × 250 g/.test(await seite(p)), "Rezept laden");
  /* ---------- Pizza backen ---------- */
  await p.click("[data-x=geknetet]"); ok(/ALS NÄCHSTES/i.test(await seite(p)), "Teig läuft"); ok(/% gegangen/.test(await seite(p)), "Teig jetzt"); await auf(p, "lauf"); ok(/Läuft seit[^]*Passt der Plan\?[^]*Reifegrad/i.test(await karte(p)), "Einschätzung unter Teig jetzt"); await zu(p); await auf(p, "abl"); ok(!/Passt der Plan/.test(await karte(p)), "dort nicht doppelt"); await zu(p); await bild(p, "pizza-laeuft"); await breit(p, "Pizza läuft"); await alleKarten(p, "pizza-laeuft");
  await p.click("[data-x=kueche]"); ok(/noch \d/.test(await p.innerText("#kin")) && /Zutaten/i.test(await p.innerText("#kin")), "Küchenmodus"); await bild(p, "pizza-kueche"); await p.click("[data-kzu]");
  await auf(p, "um"); await setz(p, "realStart", "2027-01-13T14:10"); ok(/3 h/.test(await karte(p)) && await p.locator("#sb #replanApply").count() === 1, "Umplanen schlägt etwas vor"); await bild(p, "umplanen", true); await p.click("#sb #replanApply"); await p.waitForTimeout(50);
  ok(!/geknetet als geplant/.test(await seite(p)), "Nach Übernehmen keine Abweichung mehr"); ok((await lies(p, "backen_pizza_last")).run.orig, "Ursprünglicher Plan bleibt");
  await tab(p, "plan"); await p.click("[data-x=geknetet]"); ok(/läuft schon ein Teig/.test(await p.innerText("#dlg")), "Zweiter Start fragt nach"); await nein(p);
  await p.clock.setFixedTime(new Date("2027-01-15T12:00:00+01:00")); await tab(p, "run"); ok(/Wie war er/i.test(await seite(p)), "Nach dem Fenster wird gefragt"); await bild(p, "pizza-durch"); await p.click(".hero [data-s=bew]"); await p.fill("#sb #bakedNote", "Rand gut"); await p.click("#sb [data-pane=bew] [data-baked=young]");
  ok(await p.evaluate(() => !JSON.parse(localStorage.getItem("backen_pizza_last")).run), "Teig abgeschlossen"); await tab(p, "sam"); await auf(p, "prot"); ok(/zu jung/.test(await karte(p)) && /Rand gut/.test(await karte(p)) && /1,15/.test(await karte(p)), "Protokoll und Kalibrierung"); await bild(p, "protokoll", true);
  await p.click("#sb [data-notelog]"); await p.fill("#dfeld", "Boden blass"); await ja(p); ok(/Boden blass/.test(await karte(p)), "Notiz ändern"); await p.click("#sb [data-relog]"); await p.waitForTimeout(50); ok(/Planen/.test(await p.innerText("#nav .on")), "Protokoll wieder als Plan");
  /* ---------- Brot ---------- */
  await p.clock.setFixedTime(JETZT); await tab(p, "start"); await p.click("[data-art=brot]"); await bild(p, "brot-planen"); await breit(p, "Brot planen"); await alleKarten(p, "brot-planen");
  await auf(p, "anst"); await p.click("#sb #fedOther"); ok(await p.getAttribute("#dfeld", "type") === "date", "Datum wählen"); await p.fill("#dfeld", "2027-01-10"); await ja(p); await zu(p); ok(/Tag 3/.test(await seite(p)), "Anstellgut Tag 3");
  await auf(p, "ess"); await setz(p, "eatAt", "2027-01-16T12:00"); ok(await p.locator("#sb [data-pick]").count() >= 1, "Essens-Planer findet Wege"); await bild(p, "wege", true); await breit(p, "Wege"); await p.click("#sb [data-pick='0']"); await p.waitForTimeout(50); ok(!/Such Dir/.test(await seite(p)) && /Sa, 12:00/.test(await seite(p)), "Weg übernommen"); await bild(p, "brot-plan-steht");
  await auf(p, "woche"); await p.fill("#sb [data-wd='6'][data-i='0']", "08:00"); await p.fill("#sb [data-wd='6'][data-i='1']", "11:00"); await p.locator("#sb [data-wd='6'][data-i='1']").blur(); ok((await lies(p, "backen_brot")).week.work[6][0] === 8, "Woche ändern"); await zu(p);
  await auf(p, "bteig"); await p.click("#sb [data-schritt='1']"); ok(await p.inputValue("#sb #flour") === "550", "Mehl in Schritten"); await zu(p);
  await p.click("[data-x=los]"); ok(/Hauptteig kneten/.test(await seite(p)), "Brot läuft"); await bild(p, "brot-laeuft"); await alleKarten(p, "brot-laeuft");
  await p.click(".hero [data-x=fertig]"); ok(/Trotzdem/i.test(await p.innerText("#dlg")), "Zu früh erledigt fragt nach"); await nein(p); ok((await lies(p, "backen_brot")).run.done.length === 1, "Nein ändert nichts");
  await p.click("[data-x=kueche]"); await bild(p, "brot-kueche"); await p.clock.setFixedTime(new Date("2027-01-14T05:30:00+01:00")); await p.click("#kit [data-x=kfertig]"); ok(/Dehnen und falten/.test(await p.innerText("#kin")), "Erledigt im Küchenmodus"); await p.click("[data-kzu]");
  await auf(p, "lauf"); await p.click("#sb #undoBtn"); ok((await lies(p, "backen_brot")).run.done.length === 1, "Zurücknehmen"); await p.click("#sb #doneAtBtn"); await p.fill("#dfeld", "05:10"); await ja(p); ok(new Date((await lies(p, "backen_brot")).run.done[1]).getMinutes() === 10, "Andere Uhrzeit"); await zu(p);
  let t = new Date("2027-01-14T05:55:00+01:00").getTime(); for (let i = 0; i < 6; i++) { await p.clock.setFixedTime(t); await p.click(".hero [data-x=fertig]"); if (await p.locator("#dlg.s").count()) await ja(p); t += (i === 2 ? 16 : 1) * 36e5; }
  ok(/Wie war/.test(await seite(p)), "Alle Schritte erledigt"); await bild(p, "brot-fertig"); await p.click(".hero [data-s=bbew]"); await p.click("#sb [data-rate='again:ja']"); await p.click("#sb [data-rate='kids:geliebt']"); await p.fill("#sb #rateNote", "Super"); await bild(p, "brot-bewerten", true); await p.click("#sb #finishBtn"); await p.waitForTimeout(50);
  await auf(p, "verl"); ok(/nochmal/.test(await karte(p)) && /Super/.test(await karte(p)), "Verlauf mit Bewertung"); await bild(p, "verlauf", true); await zu(p);
  /* ---------- Import ---------- */
  await auf(p, "brez"); await p.click("#sb #rezEdit"); ok((await p.inputValue("#sb #impText")).includes('"schritte"'), "Rezept als Text"); await p.fill("#sb #impText", (await p.inputValue("#sb #impText")).replace(/"name": "[^"]+"/, '"name": "Mein Brot"')); await p.click("#sb #impCheck"); await bild(p, "import", true); await breit(p, "Import"); await p.click("#sb #impSave"); await p.waitForTimeout(50); ok(/Mein Brot/.test(await seite(p)), "Eigenes Rezept gewählt");
  /* ---------- Cloud: zweites Handy ---------- */
  await p.clock.resume(); await tab(p, "sam"); await auf(p, "cloud"); await p.click("[data-x=code]"); await p.waitForSelector(".code:not(.k)"); await bild(p, "cloud", true); await breit(p, "Cloud"); const code = await p.innerText(".code:not(.k)"); await zu(p);
  const q = await handy({ colorScheme: "dark" }); await q.clock.resume(); await q.click("#m [data-s=cloud]"); await q.fill("#ccode", "falsch12"); await q.click("[data-x=verbinden]"); await q.waitForFunction(() => /gibt es nicht/.test(document.getElementById("cfehler").textContent));
  await q.fill("#ccode", code); await q.click("[data-x=verbinden]"); await q.waitForFunction(() => localStorage.getItem("backen_brot_rez") && localStorage.getItem("backen_pizza_log")); await zu(q);
  for (const k of ["backen_pizza", "backen_pizza_log", "backen_brot_rez", "backen_brot_log"]) ok(JSON.stringify(await lies(p, k)) === JSON.stringify(await lies(q, k)), "Zweites Handy gleich: " + k);
  ok((await lies(q, "backen_brot")).tpl === (await lies(p, "backen_brot")).tpl, "Gewähltes Rezept kommt mit");
  /* beide tragen gleichzeitig etwas ein: nichts geht verloren */
  for (const [x, r] of [[p, "good"], [q, "over"]]) { await x.evaluate(r => HU.zeig("sam", "pizza"), r); await auf(x, "prot"); await x.click("#sb [data-pane=prot] details summary"); await x.click(`#sb [data-log=${r}]`); await zu(x); }
  await p.evaluate(() => HU.cloud().abgleich()); await q.evaluate(() => HU.cloud().abgleich()); await p.evaluate(() => HU.cloud().abgleich());
  ok((await lies(p, "backen_pizza_log")).length === 3 && (await lies(q, "backen_pizza_log")).length === 3, "Einträge beider Handys bleiben");
  await q.evaluate(() => HU.zeig("plan", "pizza")); await bild(q, "dunkel-pizza"); await auf(q, "abl"); await bild(q, "dunkel-ablauf", true); await zu(q); await q.evaluate(() => HU.zeig("plan", "brot")); await bild(q, "dunkel-brot");
  /* ---------- Sicherungen der alten Apps ---------- */
  const r = await handy(); const plan = { n: 4, bw: 270, h: 64, salt: 3, oil: 0, sugar: 0, flourW: "325", phases: [{ h: 2, t: 21 }, { h: 20, t: 5 }, { h: 4, t: 21 }], ballAfter: 1, pf: { type: "poolish", share: 30, hyd: 100, h: 16, t: 19 }, bake: "2027-01-14T18:00", yeast: "fresh", mix: { steps: [{ k: "mix", min: 10, rpm: 120 }] } };
  const alt = (o, name) => ({ name, mimeType: "application/json", buffer: Buffer.from(JSON.stringify(o)) }), lade = async f => { await r.evaluate(() => HU.zeig("start")); await r.click("#m [data-s=cloud]"); await r.setInputFiles("#sdatei", f); await r.waitForSelector("#dlg.s"); };
  await lade(alt({ app: "teigplaner", v: 1, exported: "2027-01-12T10:00:00Z", cal: 1.15, log: [{ d: "10.01.", r: "good", m: "x" }, { d: "11.01.", r: "young", m: "y", ts: "2027-01-11T10:00:00Z", plan }], recipes: { Alt: plan }, last: { ...plan, run: { start: "2027-01-13T15:00", newBake: "2027-01-14T18:00", plan } } }, "teigplaner.json"));
  ok(/1 Rezepte, 2 Protokolleinträge, ein laufender Teig/.test(await r.innerText("#dlg")), "Sagt, was in der Datei ist"); await ja(r); await r.waitForTimeout(50); ok((await lies(r, "backen_pizza_log")).length === 2 && (await lies(r, "backen_pizza")).Alt && (await lies(r, "backen_pizza_last")).run, "Alter Teigplaner eingelesen, Teig läuft weiter");
  await lade(alt({ app: "teigplaner", v: 1, log: [{ d: "10.01.", r: "good", m: "x" }, { d: "11.01.", r: "young", m: "y", ts: "2027-01-11T10:00:00Z", plan }], recipes: {} }, "a.json")); await ja(r); ok((await lies(r, "backen_pizza_log")).length === 2, "Zweimal einlesen verdoppelt nichts");
  await lade(alt({ app: "brotplaner", v: 1, state: { tpl: "roggen", flour: 800, starter: { fed: JETZT.getTime() - 864e5 } }, rez: [], log: [{ name: "Roggen", rid: "roggen", flour: 500, titles: ["a", "b"], times: [1767000000000, 1767040000000] }] }, "brot.json")); await ja(r); await r.waitForTimeout(50); ok((await lies(r, "backen_brot")).flour === 800 && (await lies(r, "backen_brot_log")).length === 1, "Alter Brotplaner eingelesen");
  await lade(alt({ app: "x" }, "x.json")); ok(/keine Sicherung/.test(await r.innerText("#dlg")), "Fremde Datei wird abgelehnt"); await ja(r);
  await r.click("#sb [data-pane=cloud] summary"); const [d2] = await Promise.all([r.waitForEvent("download"), r.click("#sb [data-x=sichern]")]); const s2 = JSON.parse(fs.readFileSync(await d2.path())); ok(s2.app === "backen" && s2.pizza.log.length === 2 && s2.brot.log.length === 1, "Eigene Sicherung enthält beides");
  /* ---------- Link ---------- */
  const link = await p.evaluate(() => { let u; navigator.share = async o => { u = o.url; }; HU.zeig("plan", "pizza"); HU.oeffnen("link"); document.querySelector("#sb #linkBtn").click(); return u; }); const s = await handy({}, link); ok(/BACKEN AM/i.test(await seite(s)) && !(await s.evaluate(() => location.hash)), "Link öffnet den Plan und räumt die Adresse auf");
  /* ---------- Schmales Handy ---------- */
  await p.setViewportSize({ width: 320, height: 600 }); for (const a of ["pizza", "brot"]) for (const v of ["plan", "sam"]) { await p.evaluate(([v, a]) => HU.zeig(v, a), [v, a]); await breit(p, "320 px " + a + v); for (const k of await p.$$eval("#m [data-s]", b => [...new Set(b.map(x => x.dataset.s))])) { await auf(p, k); await breit(p, "320 px " + a + "/" + k); await zu(p); } }
} catch (e) { ok(false, e.message.split("\n").slice(0, 5).join(" ") + " " + (e.stack.match(/oberflaeche\.mjs:\d+/) || "")); }
await br.close(); srv.close(); console.log(fehler ? fehler + " Fehler" : `✓ ${n} Prüfungen`); process.exit(fehler ? 1 : 0);
