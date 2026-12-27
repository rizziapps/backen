/* Brot: Logik und Anzeigen, übernommen aus dem Brotplaner (strakekine/panini-wm-2026, brot.html).
   Vorlagen, Zeitachse, Essens-Planer, Auffrischen und Lernen sind unverändert; neu ist nur, wohin sie
   zeichnen: in die Karten der Hülle (huelle.js). Entscheidungen dahinter: CLAUDE.md. */
const BROT = (function(){
"use strict";
const ROOT = HU.wurzel("t-brot");

/* ===================== Logik =====================
   Alles bis zur Marke "Oberfläche" fasst kein DOM an und wird von test/brot.mjs
   ausgeschnitten und geprüft. Kein Gärmodell: Die Zeiten kommen aus dem Rezept,
   als Spanne [min, max] in Stunden. Die Spannen sind der Spielraum, den der Planer
   später braucht, und das, was im Backen-Tab nachrückt. */
const H = 3600e3, DAY = 24*H;
const BASE = 500;                 /* alle Vorlagen sind für 500 g Mehl geschrieben */
const REFRESH_DAYS = 7;           /* länger im Kühlschrank → vor dem Sauerteig auffrischen */

/* Wochenplan: Zeiten, in denen kein Handgriff möglich ist (Stunden, Wanduhr).
   Arbeit inkl. Weg: los um 7, zu Hause Mo/Di/Do um 16, Mi/Fr um 13. Schlaf 21–6.
   Noch fest eingetragen; eine Einstellung dafür kommt mit dem Planer. */
const WEEK = {
  work: { 1:[7,16], 2:[7,16], 3:[7,13], 4:[7,16], 5:[7,13] },
  sleep: [21, 6]
};

/* Schritt: h = [min,max] Stunden bis zum nächsten Schritt, hand = Minuten Arbeit,
   what = was zu tun ist, sign = woran man merkt, dass es weitergeht,
   ing = Zutaten (k: mehl | wasser | salz | hefe | asg | sd), sour = Sauerteig-Ansatz,
   stay = man muss die ganze Dauer zu Hause sein (Ofen an: Vorheizen, Backen).
   ACHTUNG: h ist NICHT die Dauer des Handgriffs, sondern die Zeit bis zum nächsten Schritt.
   Beim Kneten sind das 45 min, davon 10–12 min in der Halo Core (hand: 15 mit Abwiegen),
   der Rest ist Ruhe bis zum ersten Falten. Die Anzeige trennt das (stepTiming). */
const TPL = [
  { id:"weizen", name:"Weizenbrot mit Sauerteig", eat:[2,30],
    desc:"Weizenbrot mit 20 % Roggensauerteig, Stückgare über Nacht im Kühlschrank, gebacken im Gusseisentopf. "+
         "Der Kühlschrank ist der Puffer: 12–20 h, gebacken wird, wenn Du Zeit hast. Schmeckt am Backtag und am Tag danach.",
    steps:[
      { title:"Sauerteig ansetzen", sour:true, h:[10,14], hand:5,
        what:"Anstellgut, Mehl und lauwarmes Wasser glatt verrühren, abdecken, bei Küchentemperatur stehen lassen.",
        sign:"verdoppelt, gewölbt, voller Blasen, riecht säuerlich-frisch",
        ing:[{n:"Roggenvollkornmehl",g:100,k:"mehl"},{n:"Wasser, lauwarm",g:100,k:"wasser"},{n:"Anstellgut",g:10,k:"asg"}] },
      { title:"Hauptteig kneten", h:[0.75,0.75], hand:15,
        what:"Halo Core: 5 min langsam mischen, dann 5–7 min schneller, bis sich der Teig vom Schüsselrand löst. "+
             "Fenstertest: ein Stück dünn ziehen — scheint Licht durch, ohne dass es reißt, ist er fertig. "+
             "Dann abgedeckt ruhen lassen (Stockgare = Gare des ganzen Teigs vor dem Formen).",
        ing:[{n:"Sauerteig (ganz)",g:210,k:"sd"},{n:"Weizenmehl 550",g:400,k:"mehl"},{n:"Wasser, kühl",g:250,k:"wasser"},{n:"Salz",g:10,k:"salz"}] },
      { title:"1. Dehnen und falten", h:[0.75,0.75], hand:3,
        what:"Mit nasser Hand den Teig an einer Seite hochziehen und über die Mitte legen, Schüssel drehen, viermal rundherum. Strafft den Teig ohne Kneten." },
      { title:"2. Dehnen und falten", h:[1.5,2.5], hand:3,
        what:"Wie eben. Danach in Ruhe lassen.",
        sign:"Teig etwa um die Hälfte größer, Oberfläche gewölbt, Blasen am Rand" },
      { title:"Formen, in den Kühlschrank", h:[12,20], hand:15,
        what:"Auf leicht bemehlter Fläche rund formen und straff ziehen. Mit dem Schluss (der Naht) nach oben in den bemehlten Gärkorb, abdecken, in den Kühlschrank. "+
             "Dort läuft die Stückgare (Gare nach dem Formen) langsam weiter." },
      { title:"Ofen mit Topf vorheizen", h:[0.75,1], hand:2, stay:true,
        what:"Gusseisentopf mit Deckel in den Ofen, 250 °C Ober-/Unterhitze. Der Teig bleibt so lange im Kühlschrank." },
      { title:"Backen", h:[0.75,0.75], hand:10, stay:true,
        what:"Teig direkt aus dem Kühlschrank auf Backpapier stürzen, einmal längs einschneiden, mit dem Papier in den heißen Topf. "+
             "20 min mit Deckel bei 250 °C, dann ohne Deckel 25–30 min bei 230 °C, bis die Kruste kräftig braun ist.",
        sign:"klingt hohl, wenn man von unten klopft" },
      { title:"Aus dem Ofen", h:[0,0], hand:2,
        what:"Auf ein Gitter, nicht zudecken. Nicht warm anschneiden — innen gart es noch." }
    ]},
  { id:"roggen", name:"Roggenmischbrot", eat:[24,96],
    desc:"60 % Roggen, 40 % Weizen, 40 % des Mehls versäuert. Roggenteig wird nicht geknetet, nur gemischt, und bleibt klebrig — das ist richtig. "+
         "Erst am Tag nach dem Backen anschneiden, vorher ist die Krume schmierig. Hält dann 3–4 Tage.",
    steps:[
      { title:"Sauerteig ansetzen", sour:true, h:[10,14], hand:5,
        what:"Anstellgut, Mehl und lauwarmes Wasser glatt verrühren, abdecken, bei Küchentemperatur stehen lassen.",
        sign:"deutlich aufgegangen, Oberfläche rissig und blasig, riecht kräftig säuerlich",
        ing:[{n:"Roggenvollkornmehl",g:200,k:"mehl"},{n:"Wasser, lauwarm",g:200,k:"wasser"},{n:"Anstellgut",g:20,k:"asg"}] },
      { title:"Hauptteig mischen", h:[0.5,0.75], hand:15,
        what:"Halo Core: nur mischen, 6–8 min langsam. Nicht schnell kneten, sonst wird Roggenteig schmierig. "+
             "Abgedeckt ruhen lassen (Stockgare).",
        ing:[{n:"Sauerteig (ganz)",g:420,k:"sd"},{n:"Roggenmehl 1150",g:100,k:"mehl"},{n:"Weizenmehl 1050",g:200,k:"mehl"},{n:"Wasser, warm (ca. 35 °C)",g:170,k:"wasser"},{n:"Salz",g:10,k:"salz"}] },
      { title:"Formen, in den Gärkorb", h:[0.25,0.5], hand:10,
        what:"Mit nassen Händen rund formen, mit dem Schluss nach unten in den gut bemehlten Gärkorb. "+
             "Beim Stürzen liegt die bemehlte Seite oben und reißt beim Backen von selbst schön auf." },
      { title:"Ofen mit Topf vorheizen", h:[0.75,1], hand:2, stay:true,
        what:"Gusseisentopf mit Deckel in den Ofen, 250 °C Ober-/Unterhitze. Der Teig gärt währenddessen weiter.",
        sign:"Oberfläche zeigt feine Risse, Teig sichtbar größer — lieber etwas zu früh als zu spät" },
      { title:"Backen", h:[1,1], hand:10, stay:true,
        what:"Teig auf Backpapier stürzen, mit dem Papier in den heißen Topf. 15 min mit Deckel bei 250 °C, dann ohne Deckel ca. 45 min bei 200 °C.",
        sign:"klingt hohl, wenn man von unten klopft" },
      { title:"Aus dem Ofen", h:[0,0], hand:2,
        what:"Auf ein Gitter, nicht zudecken. Frühestens morgen anschneiden." }
    ]},
  { id:"hefe", name:"Weizenbrot mit Frischhefe", eat:[1.5,12],
    desc:"Ohne Sauerteig, an einem Nachmittag: rund 3,5 h vom Kneten bis aus dem Ofen, dazu 1,5 h Auskühlen. Mildes, weiches Weißbrot. "+
         "Am besten am Backtag essen — Hefebrot wird schneller altbacken als Sauerteigbrot.",
    steps:[
      { title:"Teig kneten", h:[0.75,0.75], hand:15,
        what:"Hefe im Wasser auflösen. Halo Core: 5 min langsam, dann 5–7 min schneller, bis der Teig glatt ist und sich vom Rand löst (Fenstertest). Abgedeckt ruhen lassen.",
        ing:[{n:"Weizenmehl 550",g:500,k:"mehl"},{n:"Wasser, kühl",g:340,k:"wasser"},{n:"Salz",g:10,k:"salz"},{n:"Frischhefe",g:5,k:"hefe"}] },
      { title:"Dehnen und falten", h:[0.75,1.25], hand:3,
        what:"Mit nasser Hand den Teig an einer Seite hochziehen und über die Mitte legen, viermal rundherum.",
        sign:"Teig fast doppelt so groß" },
      { title:"Formen, in den Gärkorb", h:[0.1,0.25], hand:10,
        what:"Rund formen, straff ziehen, mit dem Schluss nach oben in den bemehlten Gärkorb, abdecken." },
      { title:"Ofen mit Topf vorheizen", h:[0.75,1], hand:2, stay:true,
        what:"Gusseisentopf mit Deckel in den Ofen, 250 °C Ober-/Unterhitze. Der Teig gärt währenddessen weiter.",
        sign:"Fingerprobe: eine Delle füllt sich langsam und nicht ganz wieder" },
      { title:"Backen", h:[0.75,0.75], hand:10, stay:true,
        what:"Auf Backpapier stürzen, einschneiden, mit dem Papier in den heißen Topf. 20 min mit Deckel bei 250 °C, dann ohne Deckel 20–25 min bei 220 °C.",
        sign:"goldbraun, klingt hohl beim Klopfen" },
      { title:"Aus dem Ofen", h:[0,0], hand:2,
        what:"Auf ein Gitter, nicht zudecken, mindestens 1,5 h auskühlen lassen." }
    ]}
];

/* Auffrischen = seine normale Fütterung, nur bleibt das Glas draussen, bis es reif ist.
   Mengen fest, nicht mit dem Teig skaliert. */
const REFRESH = { title:"Anstellgut auffrischen", refresh:true, h:[4,8], hand:5,
  what:"Wie beim wöchentlichen Füttern: auf 50 g reduzieren, 50 g Mehl und 50 g lauwarmes Wasser dazu. "+
       "Diesmal nicht in den Kühlschrank, sondern in der Küche stehen lassen. Zählt als Fütterung.",
  sign:"verdoppelt, blasig, riecht säuerlich-frisch",
  ing:[{n:"Anstellgut, reduziert auf",g:50,k:"fix"},{n:"Roggenvollkornmehl",g:50,k:"fix"},{n:"Wasser, lauwarm",g:50,k:"fix"}] };

function tplById(id){ return TPL.find(t => t.id === id) || TPL[0]; }
function mid(h){ return (h[0] + h[1]) / 2; }

/* ----- Import: Rezept im festen Format aus einem Claude-Chat -----
   Das Format steht in ANLEITUNG (Oberfläche). Hier wird nur geprüft und übersetzt;
   alles, was nicht passt, wird Fehler (nicht übernehmbar) oder Hinweis (übernehmbar).
   Der Chat ist eine fremde Quelle — nichts davon wird ungeprüft übernommen. */
const ART = { mehl:"mehl", wasser:"wasser", salz:"salz", hefe:"hefe", anstellgut:"asg", sauerteig:"sd", vorteig:"sd" };
function importRecipe(o){
  const err = [], warn = [];
  const str = (v, max) => typeof v === "string" ? v.trim().slice(0, max) : "";
  const numOr = (v, d) => (typeof v === "number" && isFinite(v)) ? v : d;
  const range = (v, lo, hi) => {
    if(typeof v === "number") v = [v, v];
    if(!Array.isArray(v) || v.length !== 2 || !v.every(x => typeof x === "number" && isFinite(x))) return null;
    const a = Math.min(v[0], v[1]), b = Math.max(v[0], v[1]);
    return (a < lo || b > hi) ? null : [a, b];
  };
  if(!o || typeof o !== "object" || Array.isArray(o)) return { recipe:null, err:["Kein Rezept-Objekt gefunden."], warn };
  const name = str(o.name, 80);
  if(!name) err.push("Es fehlt ein Name.");
  const raw = Array.isArray(o.schritte) ? o.schritte : [];
  if(!raw.length) err.push("Es fehlen die Schritte.");
  if(raw.length > 25) err.push("Mehr als 25 Schritte — das ist kein Brotrezept mehr.");
  const steps = [];
  raw.slice(0, 25).forEach((s, i) => {
    const nr = "Schritt " + (i+1);
    if(!s || typeof s !== "object"){ err.push(nr + ": kein gültiger Schritt."); return; }
    const title = str(s.titel, 60);
    const h = range(s.dauer, 0, 72);
    if(!title) err.push(nr + ": Titel fehlt.");
    if(!h) err.push(nr + " („" + title + "“): Dauer muss [min, max] in Stunden sein, zwischen 0 und 72.");
    const ing = [];
    (Array.isArray(s.zutaten) ? s.zutaten : []).forEach(z => {
      const n = z && str(z.name, 60), g = z && numOr(z.g, NaN), teil = z && str(z.teil, 30);
      if(!n || !(g > 0 && g < 10000)){ warn.push(nr + ": eine Zutat ohne Name oder Menge wurde weggelassen."); return; }
      /* teil: bei gleichzeitig angesetzten Vorstufen (Sauerteig + Poolish in einem Schritt) */
      ing.push({ n: teil ? teil + ": " + n : n, g, k: ART[String(z.art||"").toLowerCase()] || "x", teil: teil || undefined });
    });
    steps.push({ title, h: h || [0,0], hand: Math.round(Math.min(180, Math.max(0, numOr(s.arbeit, 5)))),
      what: str(s.was, 600), sign: str(s.weiter_wenn, 300) || undefined,
      sour: s.sauerteig === true || ing.some(x => x.k === "asg") || undefined,
      /* Ofen an = zu Hause bleiben. Steht "dabei" nicht da, am Titel erkennen — lieber einmal zu vorsichtig. */
      stay: (s.dabei === true || (s.dabei !== false && /vorheiz|backen/i.test(title) && !/aus dem ofen/i.test(title))) || undefined,
      ing: ing.length ? ing : undefined });
  });
  if(err.length) return { recipe:null, err, warn };

  const last = steps[steps.length - 1];
  if(last.h[1] > 0){
    steps.push({ title:"Aus dem Ofen", h:[0,0], hand:2, what:"Auf ein Gitter, nicht zudecken." });
    warn.push("Am Ende fehlte „Aus dem Ofen“ — ergänzt.");
  }
  const mehlSum = steps.reduce((a, s) => a + (s.ing||[]).filter(x => x.k === "mehl").reduce((b, x) => b + x.g, 0), 0);
  if(!(mehlSum > 0)) return { recipe:null, err:["Keine Zutat ist als Mehl (art: mehl) markiert — so lässt sich nichts skalieren."], warn };
  const mehl = numOr(o.mehl, mehlSum);
  if(Math.abs(mehl - mehlSum) > 0.03 * mehlSum)
    warn.push("Angegeben sind " + Math.round(mehl) + " g Mehl, die Zutaten ergeben " + Math.round(mehlSum) + " g. Gerechnet wird mit den Zutaten.");
  const sourSteps = steps.filter(s => s.sour);
  if(sourSteps.length > 1) warn.push("Mehr als ein Sauerteig-Ansatz — aufgefrischt wird vor dem ersten.");
  sourSteps.slice(0, 1).forEach(s => {
    /* Teilt sich der Sauerteig den Schritt mit Poolish oder Brühstück, zählt nur sein eigenes Mehl —
       sonst meldete die 10-%-Regel falschen Alarm. Ohne "teil" lässt sich das nicht trennen: dann
       keine Prüfung, sobald Hefe im Schritt ist (ein Hefe-Vorteig teilt ihn sich). */
    const all = s.ing || [], tagged = all.some(x => x.teil);
    if(!tagged && all.some(x => x.k === "hefe")) return;
    const own = tagged ? all.filter(x => x.teil && /sauer/i.test(x.teil)) : all;
    const m = own.filter(x => x.k === "mehl").reduce((a, x) => a + x.g, 0);
    const asg = own.filter(x => x.k === "asg").reduce((a, x) => a + x.g, 0);
    if(m && asg && Math.abs(asg / m - 0.10) > 0.03)
      warn.push("Anstellgut ist " + Math.round(asg / m * 100) + " % des Sauerteigmehls — Deine Regel sagt 10 %.");
  });
  const eat = range(o.essen, 0, 240) || [2, 30];
  const temp = (typeof o.temperatur === "number" && o.temperatur >= 10 && o.temperatur <= 40) ? o.temperatur : null;
  return { err, warn, recipe: { name, desc: str(o.beschreibung, 600), src: str(o.quelle, 200),
    base: mehlSum, eat, temp, steps } };
}

/* Rezept zurück ins Import-Format — zum Bearbeiten als Text. */
const ART_BACK = { mehl:"mehl", wasser:"wasser", salz:"salz", hefe:"hefe", asg:"anstellgut", sd:"sauerteig", x:"sonstiges" };
function toImportText(r){
  const o = { name:r.name, quelle:r.src || "", beschreibung:r.desc || "", mehl:Math.round(r.base || BASE),
    temperatur: r.temp === undefined ? null : r.temp, essen:r.eat,
    schritte: r.steps.map(s => {
      const x = { titel:s.title };
      if(s.sour) x.sauerteig = true;
      x.dauer = s.h; x.arbeit = s.hand; if(s.stay) x.dabei = true; x.was = s.what;
      if(s.sign) x.weiter_wenn = s.sign;
      if(s.ing) x.zutaten = s.ing.map(i => {
        const z = { name: i.teil && i.n.indexOf(i.teil + ": ") === 0 ? i.n.slice(i.teil.length + 2) : i.n, g:Math.round(i.g*10)/10, art:ART_BACK[i.k] || "sonstiges" };
        if(i.teil) z.teil = i.teil;
        return z;
      });
      return x;
    }) };
  return JSON.stringify(o, null, 2);
}
/* JSON aus einer Chat-Antwort holen: Codezäune und Text drumherum stören nicht. */
function extractJSON(t){
  t = String(t||"");
  const i = t.indexOf("{"), j = t.lastIndexOf("}");
  if(i < 0 || j <= i) return null;
  try { return JSON.parse(t.slice(i, j+1)); } catch(e){ return null; }
}

/* Schritte für einen Teig: skaliert auf die Mehlmenge, mit oder ohne Auffrischen. */
function makeSteps(tpl, flour, refresh){
  const f = flour / (tpl.base || BASE);
  const steps = tpl.steps.map(s => Object.assign({}, s, {
    h: s.h.slice(),
    ing: s.ing ? s.ing.map(i => ({ n:i.n, k:i.k, g: i.g * f, teil:i.teil })) : undefined
  }));
  if(refresh && steps.some(s => s.sour)){
    const i = steps.findIndex(s => s.sour);
    steps.splice(i, 0, Object.assign({}, REFRESH, { h:REFRESH.h.slice(), ing:REFRESH.ing.map(x => Object.assign({}, x)) }));
  }
  return steps;
}

/* Zeitachse. done = echte Zeiten der erledigten Schritte (ms). Ohne erledigte Schritte
   beginnt Schritt 0 bei start. Danach je Schritt t (Mitte), lo und hi (Rahmen aus dem
   Rezept, aufsummiert ab dem letzten erledigten Schritt). Mit now (Backen-Tab) kann der
   nächste offene Schritt nicht in der Vergangenheit liegen — ist er überfällig, rückt
   alles danach mit. */
function timeline(steps, done, start, now){
  const out = [];
  for(let i = 0; i < steps.length; i++){
    if(i < done.length){ out.push({ t:done[i], lo:done[i], hi:done[i], done:true }); continue; }
    let r;
    if(i === 0) r = { t:start, lo:start, hi:start, done:false };
    else {
      const p = out[i-1], h = steps[i-1].h;
      const d = steps[i-1].p !== undefined ? steps[i-1].p : mid(h);   /* p = Dauer aus einem Planvorschlag */
      r = { t:p.t + d*H, lo:p.lo + h[0]*H, hi:p.hi + h[1]*H, done:false };
    }
    if(now !== undefined && i === done.length){
      r.t = Math.max(r.t, now); r.lo = Math.max(r.lo, now); r.hi = Math.max(r.hi, now);
    }
    out.push(r);
  }
  return out;
}

/* Abweichung auffangen. target = die geplanten Uhrzeiten aller Schritte (aus einem übernommenen
   Vorschlag). Ab dem letzten erledigten Schritt bekommt jeder offene Schritt die Dauer, die den
   nächsten Schritt wieder auf seine geplante Uhrzeit bringt — begrenzt auf die Rezeptspanne. So
   fängt der erste dehnbare Schritt die Abweichung auf, und danach stimmen die Uhrzeiten wieder.
   Gierig von vorn mit Absicht: Die geplanten Zeiten waren frei von Arbeit und Schlaf; am
   schnellsten wieder dort zu sein, ist wichtiger, als welcher Schritt dafür nachgibt.
   Anlass: Sauerteig 27 min zu früh angesetzt, und das Kneten rutschte vor den Feierabend. */
function absorb(steps, done, target){
  if(!Array.isArray(target) || target.length !== steps.length || !done.length) return;
  let cur = done[done.length - 1];
  for(let j = done.length - 1; j < steps.length - 1; j++){
    const want = (target[j+1] - cur) / H, h = steps[j].h;
    const d = Math.min(h[1], Math.max(h[0], want));
    steps[j].p = d;
    cur += d * H;
  }
}

/* Auffrischen nötig? Nach Kalendertagen wie die Anzeige „Tag 7": erst ab Tag 8 beim Ansetzen.
   Vorher in Stunden (> 7 × 24 h) — das widersprach am Fütterungstag dem Hinweis „nimm den Rest
   vom Reduzieren, dann sparst Du das Auffrischen" (20.11.: gefüttert 13.11., Auffrischen um 16:34). */
function needsRefresh(fed, sourStart){ return !!fed && starterDays(fed, sourStart) > REFRESH_DAYS; }

/* Vorschau eines Plans: entscheidet, ob vorher aufgefrischt werden muss. Gemessen wird
   am Zeitpunkt des Sauerteig-Ansatzes, nicht an heute. fed = letzte Fütterung (ms) oder null.
   sel = übernommener Planvorschlag {refresh, ds}: dessen Dauern und Auffrisch-Entscheidung gelten. */
function planFor(tpl, flour, start, fed, sel){
  if(sel){
    let refresh = sel.refresh, ds = sel.ds;
    /* Der übernommene Plan wollte auffrischen, nötig ist es inzwischen nicht mehr (gerade gefüttert,
       oder der Plan stammt aus der alten Stundenrechnung): Auffrischen samt seiner Dauer streichen. */
    if(refresh && Array.isArray(ds) && fed && !needsRefresh(fed, start)){ refresh = false; ds = ds.slice(1); }
    const steps = makeSteps(tpl, flour, refresh);
    if(Array.isArray(ds) && ds.length === steps.length){
      steps.forEach((st, i) => { if(i < steps.length - 1) st.p = ds[i]; });
      return { steps, tl:timeline(steps, [], start), refresh, sel:true };
    }
  }
  let steps = makeSteps(tpl, flour, false);
  let tl = timeline(steps, [], start);
  const si = steps.findIndex(s => s.sour);
  let refresh = false;
  if(si >= 0 && fed) refresh = needsRefresh(fed, tl[si].t);
  if(refresh){ steps = makeSteps(tpl, flour, true); tl = timeline(steps, [], start); }
  return { steps, tl, refresh };
}

/* Handgriff in Arbeit oder Schlaf? Gibt "Arbeitszeit", "Schlafenszeit" oder null. */
function blockAt(ms, week){
  week = week || WEEK;
  const d = new Date(ms), h = d.getHours() + d.getMinutes()/60;
  const sl = week.sleep;
  if(sl && (sl[0] > sl[1] ? (h >= sl[0] || h < sl[1]) : (h >= sl[0] && h < sl[1]))) return "Schlafenszeit";
  const w = week.work[d.getDay()];
  if(w && h >= w[0] && h < w[1]) return "Arbeitszeit";
  return null;
}
/* Erster freie Zeitpunkt in [lo, hi], in 15-min-Schritten; null, wenn keiner. */
function firstFree(lo, hi, week){
  for(let t = lo; t <= hi; t += 15*60e3) if(!blockAt(t, week)) return t;
  return null;
}

/* ----- Planer: rückwärts von der Essenszeit -----
   Kein Optimum, sondern mehrere Wege mit Begründung (siehe CLAUDE.md, Planvorschlag der
   Pizza-App: wer nach einer einzigen Kennzahl sortiert, versteckt die Abwägung). Gesucht wird
   innerhalb der Rezeptspannen, rückwärts ab "Aus dem Ofen", in Viertelstunden. Bedingungen:
   jeder Handgriff (Beginn bis Beginn + Arbeitsminuten) ausserhalb von Arbeit und Schlaf, bei
   stay-Schritten (Ofen an) die ganze Dauer, und nichts vor jetzt. */
function makeBlocked(week){
  const cache = new Map();
  return t => {
    const k = Math.floor(t / 300e3);
    let v = cache.get(k);
    if(v === undefined){ v = !!blockAt(k * 300e3, week); cache.set(k, v); }
    return v;
  };
}
function freeSpan(isB, a, b){
  for(let t = a; t < b; t += 300e3) if(isB(t)) return false;
  return !isB(a);
}
function durOptions(h){
  const m = mid(h), o = [h[0]];
  for(let q = Math.ceil(h[0]*4 - 1e-9)/4; q <= h[1] + 1e-9; q += 0.25) if(q > h[0] + 1e-9) o.push(Math.min(q, h[1]));
  if(h[1] > o[o.length-1] + 1e-9) o.push(h[1]);
  const offGrid = x => Math.abs(x*4 - Math.round(x*4)) > 1e-9 ? 1 : 0;
  /* nah an der Rezeptmitte zuerst; bei Gleichstand die Viertelstunde (sonst "Los um 16:09") */
  const dist = x => Math.round(Math.abs(x - m) * 1e6);    /* gerundet: 0,175 − 0,1 ist sonst 0,07499… */
  return o.sort((a, b) => dist(a) - dist(b) || offGrid(a) - offGrid(b));
}
function scheduleBack(steps, endT, isB, now, cap){
  const n = steps.length, t = new Array(n), d = new Array(n).fill(0);
  const handFree = (i, ti) => freeSpan(isB, ti, ti + Math.max(1, steps[i].hand || 0) * 60e3);
  const opts = steps.map(s => durOptions(s.h));
  const minBefore = []; let acc = 0;
  steps.forEach((s, i) => { minBefore[i] = acc; acc += s.h[0]; });
  let nodes = 0;
  t[n-1] = endT;
  if(endT - minBefore[n-1]*H < now || !handFree(n-1, endT)) return null;
  const rec = i => {
    if(i < 0) return true;
    for(const x of opts[i]){
      if(++nodes > cap) return false;
      const ti = t[i+1] - x*H;
      if(ti - minBefore[i]*H < now) continue;
      if(!handFree(i, ti)) continue;
      if(steps[i].stay && !freeSpan(isB, ti, ti + x*H)) continue;
      t[i] = ti; d[i] = x;
      if(rec(i-1)) return true;
    }
    return false;
  };
  return rec(n-2) ? { t, d } : null;
}
/* Alle machbaren Pläne mit Ende ("Aus dem Ofen") zwischen endLo und endHi, je halbe Stunde einer.
   Auffrischen nur, wenn es beim Ansetzen nötig ist — sonst wäre es Arbeit für nichts. */
function feasibleEnds(tpl, flour, endLo, endHi, fed, week, now){
  const isB = makeBlocked(week);
  const plain = makeSteps(tpl, flour, false);
  const si = plain.findIndex(s => s.sour);
  const withRef = (si >= 0 && fed) ? makeSteps(tpl, flour, true) : null;
  const out = [], step = 30*60e3;
  for(let e = Math.floor(endHi / step) * step; e >= endLo; e -= step){
    let sc = scheduleBack(plain, e, isB, now, 2500), steps = plain;
    if(sc && withRef && needsRefresh(fed, sc.t[si])) sc = null;
    if(!sc && withRef){
      sc = scheduleBack(withRef, e, isB, now, 2500); steps = withRef;
      if(sc && !needsRefresh(fed, sc.t[si+1])) sc = null;
    }
    if(sc) out.push({ steps, t:sc.t, d:sc.d, end:e, refresh:steps === withRef });
  }
  return out;
}
function workday(ms, week){ return !!(week || WEEK).work[new Date(ms).getDay()]; }
/* Bis zu drei Vorschläge, jeder der beste in einer Hinsicht, mit allen drei Zahlen daneben.
   Reihenfolge fest, nicht nach Güte sortiert. */
function suggest(tpl, flour, eatT, fed, week, now){
  const all = feasibleEnds(tpl, flour, eatT - tpl.eat[1]*H, eatT - tpl.eat[0]*H, fed, week, now).map(p => {
    p.wk = p.steps.filter((s, i) => (s.hand || 0) > 0 && workday(p.t[i], week)).length;
    p.age = (eatT - p.end) / H;
    p.dev = p.d.reduce((a, x, i) => a + (i < p.steps.length - 1 ? Math.abs(x - mid(p.steps[i].h)) : 0), 0);
    return p;
  });
  const crit = [
    ["wenig",  (a, b) => a.wk - b.wk || a.dev - b.dev || a.age - b.age],
    ["frisch", (a, b) => a.age - b.age || a.wk - b.wk || a.dev - b.dev],
    ["rezept", (a, b) => a.dev - b.dev || a.wk - b.wk || a.age - b.age]
  ];
  const out = [];
  crit.forEach(([k, f]) => {
    const p = all.slice().sort(f)[0]; if(!p) return;
    /* Fast derselbe Plan (Start und Ende je unter 1,5 h auseinander) zählt nicht als zweiter Weg. */
    const same = out.find(o => Math.abs(o.t[0] - p.t[0]) < 1.5*H && Math.abs(o.end - p.end) < 1.5*H);
    if(same) same.keys.push(k); else out.push(Object.assign({ keys:[k] }, p));
  });
  return out;
}
/* Geht es zur Wunschzeit nicht: die nächste Essenszeit davor und danach, die geht. */
function nearestEat(tpl, flour, eatT, fed, week, now){
  const ends = feasibleEnds(tpl, flour, now, eatT + 96*H, fed, week, now);
  let after = null, before = null;
  ends.forEach(p => {
    const a = p.end + tpl.eat[0]*H, b = p.end + tpl.eat[1]*H;
    if(a > eatT && (after === null || a < after)) after = a;
    if(b < eatT && (before === null || b > before)) before = b;
  });
  return { after, before };
}

/* ----- Lernen aus dem Verlauf -----
   Echte Dauern je Schritt (Zeit bis zum nächsten erledigten Schritt), je Rezept und Titel.
   Auffrischen zählt über alle Rezepte, weil es immer dasselbe Glas ist. Kein Eingriff in den
   Plan: die App zeigt, was bei Dir passiert ist, und sagt es, wenn das regelmässig ausserhalb
   der Rezeptspanne liegt. Ändern tust Du das Rezept selbst ("Als Text bearbeiten"). */
function learned(log, rid){
  const out = {};
  (log || []).forEach(e => {
    if(!Array.isArray(e.titles) || !Array.isArray(e.times)) return;
    const own = (e.rid || e.tpl) === rid;
    for(let i = 0; i + 1 < e.times.length && i < e.titles.length; i++){
      const title = e.titles[i];
      if(!own && title !== REFRESH.title) continue;
      const d = (e.times[i+1] - e.times[i]) / H;
      if(!(d >= 0 && d < 96)) continue;
      (out[title] = out[title] || []).push(d);
    }
  });
  Object.keys(out).forEach(k => {
    const a = out[k].slice(-5);                    /* die letzten fünf: Küche und Jahreszeit ändern sich */
    out[k] = { n:a.length, avg:a.reduce((x, y) => x + y, 0) / a.length, min:Math.min(...a), max:Math.max(...a) };
  });
  return out;
}
/* Liegt der Schnitt bei mindestens zwei Broten ausserhalb der Rezeptspanne? */
function offRange(l, h){
  if(!l || l.n < 2) return 0;
  if(l.avg > h[1] + 0.25) return 1;
  if(l.avg < h[0] - 0.25) return -1;
  return 0;
}

/* ----- Erinnerung an die Sicherung -----
   iOS darf den Speicher einer Webseite löschen, und Safari und Home-Bildschirm haben
   getrennte Speicher. Die Sicherungsdatei ist der einzige Weg, Rezepte und Verlauf zu
   behalten. Erinnert wird, wenn sich seit der letzten Sicherung etwas geändert hat und
   diese älter als 14 Tage ist (oder es nie eine gab) — nach "Später" 3 Tage Ruhe.
   chg = letzte Änderung an Rezepten/Verlauf, exp = letzte Sicherung, snooze = Später bis (ms oder null). */
const BACKUP_DAYS = 14, SNOOZE_DAYS = 3;
function needBackup(chg, exp, snooze, now){
  if(!chg) return false;
  if(exp && chg <= exp) return false;
  if(snooze && now < snooze) return false;
  return !exp || now - exp > BACKUP_DAYS*DAY;
}

/* Zutaten zusammengefasst: Gesamtmehl, Gesamtwasser, Hydration (Wasser : Mehl).
   Anstellgut und der fertige Sauerteig zählen nicht doppelt; das Auffrischen gar nicht. */
function totals(steps){
  let mehl = 0, wasser = 0;
  steps.forEach(s => (s.ing||[]).forEach(i => {
    if(i.k === "mehl") mehl += i.g;
    if(i.k === "wasser") wasser += i.g;
  }));
  return { mehl, wasser, hyd: mehl ? wasser / mehl : 0 };
}

/* Tage seit der Fütterung, nach Kalendertagen (Fütterung gestern Abend = Tag 1). */
function starterDays(fed, now){
  if(!fed) return null;
  const a = new Date(fed); a.setHours(0,0,0,0);
  const b = new Date(now); b.setHours(0,0,0,0);
  return Math.round((b - a) / DAY);
}

/* "HH:MM" → letzter Zeitpunkt mit dieser Uhrzeit, der nicht in der Zukunft liegt.
   null, wenn er vor notBefore läge. */
function parseClock(str, now, notBefore){
  const m = String(str||"").trim().match(/^(\d{1,2})[:.,h ]?(\d{2})$/);
  if(!m) return null;
  const hh = +m[1], mm = +m[2];
  if(hh > 23 || mm > 59) return null;
  const d = new Date(now); d.setHours(hh, mm, 0, 0);
  let t = d.getTime();
  if(t > now) t -= DAY;
  if(notBefore !== undefined && t < notBefore) return null;
  return t;
}

/* ===================== Oberfläche ===================== */
const KEY = "backen_brot";      /* Plan und laufendes Brot; _rez = eigene Rezepte, _log = Verlauf */
const KITCHEN = 24;               /* Küchentemperatur, °C — nur für den Hinweis bei Rezepten mit anderer Temperatur */
const $ = id => ROOT.querySelector("#"+id);
const WD = ["So","Mo","Di","Mi","Do","Fr","Sa"];
const p2 = n => String(n).padStart(2,"0");
function fmtClock(ms){ const d = new Date(ms); return p2(d.getHours())+":"+p2(d.getMinutes()); }
function round5(ms){ return Math.round(ms / 300e3) * 300e3; }
function fmtWhen(ms, ref){
  const d = new Date(ms), r = new Date(ref === undefined ? Date.now() : ref);
  return (d.toDateString() === r.toDateString() ? "" : WD[d.getDay()]+" ")+fmtClock(ms);
}
function fmtDay(ms){ const d = new Date(ms); return WD[d.getDay()]+" "+d.getDate()+"."+(d.getMonth()+1)+"."; }
function fmtG(v){ return v >= 20 ? Math.round(v)+" g" : (Math.round(v*10)/10).toString().replace(".",",")+" g"; }
function fmtH(v){
  const tm = Math.round(v*60), h = Math.floor(tm/60), m = tm - 60*h;
  if(m === 0) return h+" h";
  if(h === 0) return m+" min";
  return h+" h "+m+" min";
}
/* Was die Dauer eines Schritts bedeutet, in Worten — Arbeit und Wartezeit getrennt.
   Ohne das las sich "Hauptteig kneten · 45 min" wie 45 min Kneten. */
function stepTiming(s){
  const work = s.hand >= 5 ? "≈ "+s.hand+" min Arbeit" : "";
  if(!(s.h[1] > 0)) return work;
  if(s.stay) return "dauert "+fmtR(s.h)+" — so lange zu Hause bleiben, der Ofen ist an";
  const hh = s.hand / 60;
  if(work && hh >= s.h[1] - 1e-9) return work+", danach gleich weiter";
  if(work && hh > s.h[0]) return work+" — nächster Schritt "+fmtR(s.h)+" nach Beginn";
  return (work ? work+", dann warten — " : "")+"nächster Schritt "+fmtR(s.h)+" nach Beginn";
}
function fmtR(h){ return h[0] === h[1] ? fmtH(h[0]) : fmtH(h[0])+"–"+fmtH(h[1]); }
function esc(s){ return String(s).replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }
function typing(){ const a = document.activeElement; return !!a && (a.tagName === "INPUT" || a.tagName === "SELECT" || a.tagName === "TEXTAREA"); }
function msg(kind, ic, html){ return '<div class="msg '+kind+'"><span class="ic">'+ic+'</span><span>'+html+'</span></div>'; }
/* Anleitung für den Claude-Chat. Sie legt das Format fest, das importRecipe() prüft —
   wer das eine ändert, ändert das andere mit. Die Zeiten bleiben die des Rezepts; die
   App weist nur darauf hin, wenn das Rezept für eine andere Temperatur geschrieben ist.
   Zeiten von einem Sprachmodell "auf 24 °C umrechnen" zu lassen, wäre geraten. */
const ANLEITUNG = `Du zerlegst ein Brotrezept für meine Backplaner-App. Antworte NUR mit einem JSON-Block im Format unten, ohne Text davor oder danach.

Meine Küche:
- Etwa 24 °C.
- Anstellgut: Roggenvollkorn-Sauerteig, 100 % Hydration, aus dem Kühlschrank. Im Sauerteig-Ansatz immer mein Anstellgut verwenden, Menge = 10 % des Mehls im Sauerteig. Steht im Rezept ein anderes Anstellgut (Weizen, Lievito Madre, andere Menge), so umrechnen und in "beschreibung" sagen.
- Das Auffrischen des Anstellguts NICHT als Schritt aufnehmen, das macht die App selbst.
- Kneter: Halo Core (Spiralkneter). Knetanweisung dafür schreiben (Minuten langsam/schnell). Roggenreiche Teige nur mischen, nicht kneten.
- Backen: Backofen Ober-/Unterhitze; vorhanden ist ein Gusseisentopf mit Deckel. NUR ein einzelner freigeschobener Laib (Brot vom Stein oder Blech, mit Dampf) wird auf den Topf übersetzt. Alles andere so backen, wie das Rezept es sagt: Brötchen, Buns, Baguettes und Kleingebäck auf Blech oder Rost, Kastenbrote in der Kastenform, Fladen auf dem Blech. Verlangt so ein Rezept Dampf (Schwaden), eine ofenfeste Schale auf den Ofenboden stellen und beim Einschieben heißes Wasser hineingiessen.

Regeln für die Schritte:
- Jeder Schritt ist ein Handgriff zu einem Zeitpunkt: Ansetzen, Kneten, Falten, Formen, Ofen vorheizen, Backen, Aus dem Ofen.
- "dauer" = [min, max] in Stunden bis zum NÄCHSTEN Schritt, so wie im Rezept (für die Temperatur des Rezepts). Nennt das Rezept nur einen Wert, eine ehrliche Spanne geben (Sauerteig mindestens ±1 h).
- "Ofen vorheizen" ist ein eigener Schritt, 0,75–1 h vor dem Backen; er liegt in der Stückgare.
- Mehrmaliges Dehnen und Falten: jedes Falten ein eigener Schritt.
- Alles, was gleichzeitig angesetzt wird (Sauerteig, Vorteig wie Poolish oder Biga, Brüh- oder Quellstück), kommt in EINEN Schritt: Zutaten aller Teile hinein, im Text jedes Teil einzeln beschreiben. Die App kennt nur eine Reihenfolge — getrennte Schritte würden hintereinander statt gleichzeitig geplant. "dauer" ist dann die Zeit, bis alle Teile fertig sind; "weiter_wenn" nennt die Reifezeichen jedes Teils. Jede Zutat in so einem Schritt bekommt "teil" (z. B. "Sauerteig", "Poolish", "Brühstück").
- Ein Vorteig, der NICHT gleichzeitig mit etwas anderem angesetzt wird, ist ein eigener Schritt ohne "sauerteig". Im Hauptteig hat der fertige Vorteig art "vorteig".
- Der letzte Schritt heißt "Aus dem Ofen" und hat "dauer": [0, 0].
- "sauerteig": true nur beim Sauerteig-Ansatz.
- Mengen in Gramm. "art" ist eins von: mehl, wasser, salz, hefe, anstellgut, sauerteig, vorteig, sonstiges. Der fertige Sauerteig im Hauptteig hat art "sauerteig". Milch, Saaten, Honig, Butter usw.: "sonstiges".
- "arbeit" = Minuten Handarbeit in diesem Schritt.
- "dabei": true, wenn man die ganze Dauer zu Hause sein muss, weil der Ofen an ist (Ofen vorheizen, Backen).
- "essen" = [frühestens, spätestens] Stunden nach dem Backen, wann man es anschneidet (Roggenbrote frühestens 24).
- "temperatur" = Raumtemperatur in °C, für die das Rezept seine Zeiten angibt, null wenn unbekannt.
- Texte auf Deutsch, Du-Form, Fachwörter kurz erklären. "was" höchstens 3 Sätze. "weiter_wenn" = woran man erkennt, dass es zum nächsten Schritt weitergeht.

Format:
{
  "name": "…",
  "quelle": "Buch und Seite, oder Link",
  "beschreibung": "1–3 Sätze: was für ein Brot, Besonderheiten, was umgerechnet wurde",
  "mehl": 500,
  "temperatur": 22,
  "essen": [2, 30],
  "schritte": [
    { "titel": "Sauerteig ansetzen", "sauerteig": true, "dauer": [12, 16], "arbeit": 5,
      "was": "…", "weiter_wenn": "…",
      "zutaten": [ {"name": "Roggenvollkornmehl", "g": 100, "art": "mehl"},
                   {"name": "Wasser, lauwarm", "g": 100, "art": "wasser"},
                   {"name": "Anstellgut", "g": 10, "art": "anstellgut"} ] },
    { "titel": "Hauptteig kneten", "dauer": [0.75, 0.75], "arbeit": 20, "was": "…",
      "zutaten": [ {"name": "Sauerteig (ganz)", "g": 210, "art": "sauerteig"} ] },
    { "titel": "Aus dem Ofen", "dauer": [0, 0], "arbeit": 2, "was": "…" }
  ]
}

Hier das Rezept:
`;

/* ===================== Zustand ===================== */
function defaults(){ return { tpl:"weizen", flour:500, start:"", eat:"", sel:null, calId:null, starter:{ fed:null }, run:null, showHidden:false,
  week:JSON.parse(JSON.stringify(WEEK)) }; }
let S = defaults();
let REZ = [];                     /* eigene Rezepte; die Vorlagen (TPL) stehen im Code */
let VIEW = "plan";
let RATE = {};                    /* Auswahl im Bewerten-Kasten, erst beim Speichern ins Protokoll */
let IMP = null, IMP_EDIT = null;  /* geprüftes Import-Rezept; ggf. die ID, die es ersetzt */

function validRecipe(r){
  return !!r && typeof r.id === "string" && typeof r.name === "string" && Array.isArray(r.steps) && r.steps.length > 0 &&
    r.steps.every(s => s && typeof s.title === "string" && Array.isArray(s.h) && s.h.length === 2 && s.h.every(Number.isFinite)) &&
    Number(r.base) > 0 && Array.isArray(r.eat) && r.eat.length === 2;
}
function allRecipes(){ return TPL.concat(REZ); }
function recipeById(id){ return allRecipes().find(r => r.id === id) || null; }

/* Alles, was aus localStorage oder einer Sicherung kommt, läuft hier durch. */
function sanitize(s){
  const d = defaults();
  if(!s || typeof s !== "object") return d;
  if(!recipeById(s.tpl)) s.tpl = d.tpl;
  s.flour = Math.min(3000, Math.max(200, Number(s.flour) || d.flour));
  if(typeof s.start !== "string" || (s.start && isNaN(new Date(s.start)))) s.start = "";
  if(!s.starter || typeof s.starter !== "object") s.starter = { fed:null };
  if(typeof s.starter.fed !== "number" || !isFinite(s.starter.fed)) s.starter.fed = null;
  s.showHidden = s.showHidden === true;
  if(typeof s.calId !== "string") s.calId = null;
  if(typeof s.eat !== "string" || (s.eat && isNaN(new Date(s.eat)))) s.eat = "";
  if(!(s.sel && typeof s.sel === "object" && typeof s.sel.tpl === "string" && Array.isArray(s.sel.ds) && s.sel.ds.every(Number.isFinite))) s.sel = null;
  else s.sel.refresh = s.sel.refresh === true;
  /* Woche: Stunden als Zahl, von < bis; alles andere fällt auf den eingebauten Wochenplan zurück */
  const hr = v => typeof v === "number" && v >= 0 && v <= 24;
  const w = s.week, ok = w && typeof w === "object" && w.work && typeof w.work === "object" &&
    Array.isArray(w.sleep) && w.sleep.length === 2 && w.sleep.every(hr) &&
    Object.keys(w.work).every(k => /^[0-6]$/.test(k) && Array.isArray(w.work[k]) && w.work[k].length === 2 && w.work[k].every(hr) && w.work[k][0] < w.work[k][1]);
  if(!ok) s.week = JSON.parse(JSON.stringify(WEEK));
  const r = s.run;
  const okRun = r && typeof r === "object" && Array.isArray(r.steps) && r.steps.length &&
    r.steps.every(st => st && typeof st.title === "string" && Array.isArray(st.h) && st.h.length === 2 && st.h.every(Number.isFinite)) &&
    Array.isArray(r.done) && r.done.length >= 1 && r.done.length <= r.steps.length &&
    r.done.every((t,i) => Number.isFinite(t) && (i === 0 || t >= r.done[i-1]));
  if(!okRun) s.run = null;
  else {
    if(!Array.isArray(r.eat) || r.eat.length !== 2) r.eat = [2, 30];
    if(r.target && !(Array.isArray(r.target) && r.target.length === r.steps.length && r.target.every(Number.isFinite))) delete r.target;
  }
  return s;
}
let GEMERKT = "";
function persist(){
  const t = JSON.stringify(S); if(t === GEMERKT) return; GEMERKT = t;
  try { localStorage.setItem(KEY, t); } catch(e){} HU.geaendert();
}
function getLog(){ try { const l = JSON.parse(localStorage.getItem(KEY+"_log")||"[]"); return Array.isArray(l) ? l.filter(e => e && Array.isArray(e.times) && e.times.length) : []; } catch(e){ return []; } }
function setLog(l){ try { localStorage.setItem(KEY+"_log", JSON.stringify(l.slice(-200))); } catch(e){} HU.geaendert(true); }
function loadRez(){ try { const r = JSON.parse(localStorage.getItem(KEY+"_rez")||"[]"); return Array.isArray(r) ? r.filter(validRecipe) : []; } catch(e){ return []; } }
function saveRez(r){ REZ = r; try { localStorage.setItem(KEY+"_rez", JSON.stringify(r)); } catch(e){} HU.geaendert(true); }

/* Bewertungen eines Rezepts aus dem Verlauf. Ausgeblendet ist, was zuletzt "nie wieder" bekam. */
function rezStats(id, log){
  const es = (log || getLog()).filter(e => (e.rid || e.tpl) === id);
  const rated = es.filter(e => e.again);
  return { n:es.length, last:es[es.length-1] || null, again: rated.length ? rated[rated.length-1].again : null };
}
function isHidden(id, log){ return rezStats(id, log).again === "nie"; }

function boot(){
  REZ = loadRez();
  try { S = sanitize(JSON.parse(localStorage.getItem(KEY)||"null")); } catch(e){ S = defaults(); }
  /* Eine Startzeit, die schon vorbei ist, hilft niemandem — dann gilt wieder "jetzt". */
  if(S.start && new Date(S.start).getTime() < Date.now() - 5*60e3) S.start = "";
  if(S.eat && new Date(S.eat).getTime() < Date.now()){ S.eat = ""; S.sel = null; }
}

/* ===================== Render ===================== */
let PLAN = null;
function startMs(){ return S.start ? new Date(S.start).getTime() : Date.now(); }
const AGAIN = { ja:"✓ nochmal", vielleicht:"? vielleicht", nie:"✕ nie wieder" };
const KIDS = { geliebt:"Kinder: geliebt", okay:"Kinder: okay", nein:"Kinder: nicht gemocht" };
const GARE = { jung:"Gare zu wenig", passt:"Gare passt", weit:"Gare zu viel" };

function render(){
  const tpl = recipeById(S.tpl) || TPL[0];
  PLAN = planFor(tpl, S.flour, startMs(), S.starter.fed, S.sel && S.sel.tpl === tpl.id ? S.sel : null);

  /* Eingaben: nie .value auf ein fokussiertes Feld (iPhone-Regel) */
  if(document.activeElement !== $("flour")) $("flour").value = S.flour;
  if(document.activeElement !== $("startAt")) $("startAt").value = S.start;
  if(document.activeElement !== $("eatAt")) $("eatAt").value = S.eat;
  renderWeekValues();

  const log = getLog();
  renderRecipes(tpl, log);
  renderIngredients(PLAN.steps, "ingTable");
  if(S.run) renderIngredients(S.run.steps, "runIng");
  renderStarter();
  renderGen(tpl);
  renderPlan(tpl);
  renderRun();
  renderRate();
  renderLog(log);
  HU.malen();
}

function renderRecipes(tpl, log){
  const vis = allRecipes().filter(r => S.showHidden || r.id === S.tpl || !isHidden(r.id, log));
  const nHidden = allRecipes().filter(r => isHidden(r.id, log)).length;
  $("tplChips").innerHTML = vis.map(r =>
    '<button class="chip'+(r.id === S.tpl ? " on" : "")+(isHidden(r.id, log) ? " dim" : "")+'" data-tpl="'+esc(r.id)+'">'+esc(r.name)+'</button>').join("") +
    (nHidden ? '<button class="chip dim" id="toggleHidden">'+(S.showHidden ? "ausgeblendete verstecken" : "ausgeblendet ("+nHidden+")")+'</button>' : "");
  const st = rezStats(tpl.id, log);
  let h = '<div class="note">'+esc(tpl.desc || "")+'</div>';
  if(tpl.src) h += '<div class="note">Quelle: '+esc(tpl.src)+'</div>';
  if(st.n){
    const e = st.last;
    h += '<div class="note"><b>'+st.n+'× gebacken</b>, zuletzt '+fmtDay(e.times[0])+
      (st.again ? ' · <span class="tag '+st.again+'">'+AGAIN[st.again]+'</span>' : "")+
      (e.kids ? ' <span class="tag">'+KIDS[e.kids]+'</span>' : "")+
      (e.note ? '<br>„'+esc(e.note)+'“' : "")+'</div>';
  } else h += '<div class="note">Noch nie gebacken.</div>';
  if(st.again === "nie") h += msg("warn","✕","Du hast dieses Rezept zuletzt mit <b>nie wieder</b> bewertet.");
  h += '<div class="btnrow"><button class="btn ghost sm" id="rezEdit">'+(REZ.includes(tpl) ? "Als Text bearbeiten" : "Als Text abwandeln")+'</button>'+
       (REZ.includes(tpl) ? '<button class="btn ghost sm" id="rezDel">Löschen</button>' : "")+'</div>';
  $("tplDesc").innerHTML = h;
}

function renderIngredients(steps, wohin){
  let h = "";
  steps.forEach(s => {
    if(!s.ing) return;
    h += '<tr class="sec"><td colspan="2">'+esc(s.title)+'</td></tr>';
    s.ing.forEach(i => { h += '<tr><td>'+esc(i.n)+'</td><td class="n">'+fmtG(i.g)+'</td></tr>'; });
  });
  const t = totals(steps);
  h += '<tr class="sum"><td>Mehl gesamt · Wasser gesamt</td><td class="n">'+fmtG(t.mehl)+" · "+fmtG(t.wasser)+'</td></tr>';
  $(wohin).innerHTML = h;
}

function renderStarter(){
  const fed = S.starter.fed, now = Date.now();
  const days = starterDays(fed, now);
  let h = "";
  if(fed === null){
    h += '<div class="txt">Noch nicht eingetragen, wann Du zuletzt gefüttert hast.</div>'+
         '<div class="note">Ohne das Datum weiß die App nicht, ob vor dem Sauerteig aufgefrischt werden muss.</div>';
  } else {
    const due = fed + REFRESH_DAYS*DAY;
    h += '<div class="lbl">Zuletzt gefüttert</div><div class="big">'+fmtDay(fed)+' · Tag '+days+'</div>';
    if(days > REFRESH_DAYS) h += msg("warn","▲","<b>Füttern überfällig</b> (seit "+fmtDay(due)+"). Vor dem nächsten Sauerteig wird aufgefrischt.");
    else if(days === REFRESH_DAYS) h += msg("warn","●","<b>Heute füttern.</b> Setzt Du heute einen Sauerteig an, nimm dafür den Rest, den Du beim Reduzieren auf 50 g wegnimmst — dann sparst Du das Auffrischen.");
    else h += '<div class="note">Nächste Fütterung: '+fmtDay(due)+' Liegt der Sauerteig-Ansatz mehr als '+REFRESH_DAYS+' Tage nach der Fütterung, plant die App vorher das Auffrischen ein.</div>';
  }
  h += '<div class="btnrow"><button class="btn sm" id="fedToday">Heute gefüttert</button>'+
       '<button class="btn ghost sm" id="fedOther">Anderes Datum</button></div>';
  $("starterBox").innerHTML = h;
}

/* Ein Schritt in der Liste. mode: "plan" | "run". */
function stepItem(s, r, i, mode, cls, now, lr, eat){
  let tm;
  if(r.done) tm = fmtWhen(r.t, now);
  else {
    tm = fmtWhen(round5(r.t), now);
    if(r.hi - r.lo >= 10*60e3) tm += "<small>"+fmtClock(round5(r.lo))+"–"+fmtClock(round5(r.hi))+"</small>";
  }
  let tx = mode === "run" && cls === "last" ? '<button class="btn ghost sm" data-edit="1">Uhrzeit ändern</button>' : "";
  {
    if(s.ing) tx += '<small class="ig">'+s.ing.map(x => esc(x.n)+" "+fmtG(x.g)).join(" · ")+"</small>";
    if(s.what) tx += "<small>"+esc(s.what)+"</small>";
    if(s.sign) tx += '<small class="sg">Weiter, wenn: '+esc(s.sign)+"</small>";
    const tg = stepTiming(s); if(tg) tx += "<small>"+tg+"</small>";
    /* Beim letzten Schritt die Abkühlzeit, mit der die App rechnet — aus "essen", nicht aus dem
       Rezepttext. Steht im Text etwas anderes, sieht man es hier. */
    if(eat) tx += '<small class="sg">Anschneiden frühestens nach '+fmtH(eat[0])+" — ab "+fmtWhen(round5(r.t + eat[0]*H), now)+
                  ", gut bis "+fmtWhen(round5(r.t + eat[1]*H), now)+"</small>";
    const l = lr && lr[s.title];
    if(l && s.h[1] > 0) tx += '<small class="ler">Bei Dir bisher: '+(l.n === 1 ? fmtH(l.avg) : "Ø "+fmtH(l.avg)+" ("+l.n+"×, "+fmtH(l.min)+"–"+fmtH(l.max)+")")+
      (offRange(l, s.h) > 0 ? " — länger als das Rezept" : offRange(l, s.h) < 0 ? " — kürzer als das Rezept" : "")+"</small>";
    const b = !r.done && blockAt(r.t, S.week);
    if(b){
      const free = firstFree(r.lo, r.hi, S.week);
      tx += '<small class="bk">Fällt in die '+b+(free ? " — im Rahmen des Rezepts ginge es ab "+fmtWhen(free, now) : " — der ganze Rahmen liegt darin")+"</small>";
    }
  }
  return { k:r.done ? "done" : cls === "now" ? "now" : "", zeit:tm, titel:esc(s.title), text:tx };
}

function renderPlan(tpl){
  const now = Date.now(), steps = PLAN.steps, tl = PLAN.tl;
  const lr = learned(getLog(), tpl.id);
  HU.liste($("planSteps"), steps.map((s,i) => stepItem(s, tl[i], i, "plan", "", now, lr, i === steps.length-1 ? tpl.eat : null)));
  const end = tl[tl.length-1];

  const m = [];
  const off = steps.filter(s => offRange(lr[s.title], s.h) !== 0);
  if(off.length) m.push(msg("info","·", "Nach Deinen letzten Broten weicht ab: "+off.map(s => "<b>"+esc(s.title)+"</b> Ø "+fmtH(lr[s.title].avg)+" (Rezept "+fmtR(s.h)+")").join(", ")+
    ". Wenn das so bleibt, passe das Rezept an („Als Text bearbeiten“) — dann rechnet auch der Planer damit."));
  if(PLAN.refresh) m.push(msg("info","↻","Die letzte Fütterung liegt beim Ansetzen mehr als "+REFRESH_DAYS+" Tage zurück — darum steht vorne <b>Anstellgut auffrischen</b>."));
  if(S.starter.fed === null && steps.some(s => s.sour)) m.push(msg("warn","?","Trag beim Anstellgut ein, wann Du zuletzt gefüttert hast — sonst weiß die App nicht, ob aufgefrischt werden muss."));
  if(typeof tpl.temp === "number" && Math.abs(tpl.temp - KITCHEN) >= 3)
    m.push(msg("warn","▲", "Das Rezept gibt seine Zeiten für <b>"+tpl.temp+" °C</b> an, Deine Küche hat etwa "+KITCHEN+" °C. "+
      (tpl.temp < KITCHEN ? "Bei Dir geht es schneller: eher das untere Ende der Spannen, und auf die Reifezeichen achten, nicht auf die Uhr."
                          : "Bei Dir dauert es länger: eher das obere Ende der Spannen, und auf die Reifezeichen achten, nicht auf die Uhr.")));
  const eat0 = end.t + tpl.eat[0]*H, eat1 = end.t + tpl.eat[1]*H;
  m.push(msg("good","✓","Aus dem Ofen ≈ <b>"+fmtWhen(round5(end.t), now)+"</b> (Rahmen "+fmtWhen(round5(end.lo), now)+"–"+fmtWhen(round5(end.hi), now)+"). "+
    "Anschneiden ab <b>"+fmtWhen(round5(eat0), now)+"</b>, gut bis etwa "+fmtWhen(round5(eat1), now)+"."));
  const clash = steps.filter((s,i) => blockAt(tl[i].t, S.week)).length;
  if(clash) m.push(msg("warn","▲", clash === 1 ? "Ein Handgriff fällt in Arbeits- oder Schlafenszeit (im Ablauf markiert)." :
    clash+" Handgriffe fallen in Arbeits- oder Schlafenszeit (im Ablauf markiert). Probier eine andere Startzeit."));
  $("planMsgs").innerHTML = m.join("");
}

let LR_RUN = null;
function renderRun(){
  const r = S.run;
  LR_RUN = r ? learned(getLog(), r.rid || r.tpl) : null;
  if(!r){ $("runBox").innerHTML = ""; HU.liste($("runSteps"), []); return; }
  const now = Date.now();
  const tl = timeline(r.steps, r.done, r.done[0], now);
  const a = r.done.length - 1, last = r.steps.length - 1;
  HU.liste($("runSteps"), r.steps.map((s,i) =>
    stepItem(s, tl[i], i, "run", i === a ? "last" : (i === a+1 ? "now" : ""), now, LR_RUN, i === r.steps.length-1 ? r.eat : null)));

  const end = tl[last];
  let h = '<div class="status">'+
    '<div class="st"><div class="l">Aus dem Ofen</div><div class="v">'+(end.done ? "✓ " : "≈ ")+fmtWhen(round5(end.t), now)+'</div>'+
      (end.done ? "" : '<div class="s">Rahmen '+fmtWhen(round5(end.lo), now)+"–"+fmtWhen(round5(end.hi), now)+"</div>")+'</div>'+
    '<div class="st"><div class="l">Anschneiden ab</div><div class="v">'+fmtWhen(round5(end.t + r.eat[0]*H), now)+'</div>'+
      '<div class="s">gut bis ≈ '+fmtWhen(round5(end.t + r.eat[1]*H), now)+"</div></div></div>";
  if(r.eatAt){
    const age = (r.eatAt - end.t) / H;
    h += age < r.eat[0] ? msg("warn","▲","Geplant zum Essen <b>"+fmtWhen(r.eatAt, now)+"</b> — so wie es läuft, ist das Brot dann erst "+fmtH(Math.max(0, age))+" aus dem Ofen. Zu früh zum Anschneiden.")
       : age > r.eat[1] ? msg("warn","▲","Geplant zum Essen <b>"+fmtWhen(r.eatAt, now)+"</b> — dann ist das Brot schon "+fmtH(age)+" alt.")
       : '<div class="note" style="margin:0 0 8px">Geplant zum Essen: <b>'+fmtWhen(r.eatAt, now)+'</b> — passt.</div>';
  }

  if(a >= last){
    h += msg("good","✓","<b>Fertig.</b> "+esc(r.steps[last].what || ""));
    h += '<div class="btnrow"><button class="btn ghost sm" id="undoBtn">Letzten Schritt zurücknehmen</button></div>';
  } else {
    const cur = r.steps[a], nx = r.steps[a+1], tn = tl[a+1];
    h += '<div class="lbl">Seit '+fmtWhen(r.done[a], now)+' ('+fmtH((now - r.done[a])/H)+')</div>'+
         '<div class="txt">'+esc(cur.title)+' erledigt.</div>';
    h += '<div class="lbl" style="margin-top:10px">Als Nächstes</div><div class="big">'+esc(nx.title)+'</div>';
    if(now < tn.lo) h += '<div class="txt">Frühestens <b>'+fmtWhen(round5(tn.lo), now)+'</b>, am ehesten '+fmtWhen(round5(tn.t), now)+
                         ', spätestens '+fmtWhen(round5(tn.hi), now)+' — noch mindestens '+fmtH((tn.lo - now)/H)+'.</div>';
    else if(tl[a].t + cur.h[1]*H >= now) h += msg("good","●","<b>Jetzt im Zeitfenster</b> (bis "+fmtWhen(round5(tl[a].t + cur.h[1]*H), now)+"). "+
                         (cur.sign ? "Prüf: "+esc(cur.sign)+"." : "Du kannst loslegen."));
    else h += msg("warn","▲","Laut Rezept wäre es spätestens um <b>"+fmtWhen(round5(tl[a].t + cur.h[1]*H), now)+"</b> gewesen. "+
                         (cur.sign ? "Entscheidend ist der Teig: "+esc(cur.sign)+"." : "Mach weiter, sobald Du kannst."));
    if(cur.sign && now < tn.lo) h += '<div class="txt gut">Weiter, wenn: '+esc(cur.sign)+'</div>';
    const tg = r.target && r.target[a+1];
    if(tg && Math.abs(tg - tn.t) >= 5*60e3 && now < tn.t)
      h += msg("info","·","Geplant war <b>"+fmtWhen(tg, now)+"</b>. Das liegt "+fmtH(Math.abs(tg - tn.t)/H)+" "+(tg > tn.t ? "nach dem Ende" : "vor dem Anfang")+
        " der Rezeptspanne. Ein paar Minuten machen nichts — richte Dich nach den Reifezeichen.");
    const b = blockAt(tn.t, S.week);
    if(b && now < tn.t && !(tg && !blockAt(tg, S.week))){
      const free = firstFree(tn.lo, tn.hi, S.week);
      h += msg("warn","▲","Das fällt in die "+b+(free ? ". Im Rahmen des Rezepts ginge es ab <b>"+fmtWhen(free, now)+"</b>." : ", und der ganze Rahmen auch. Plan einen Puffer ein, etwa die Kühlschrankgare verlängern."));
    }
    h += '<button class="btn wide" id="doneBtn" style="margin-top:12px">'+esc(nx.title)+' — erledigt</button>'+
         '<div class="btnrow"><button class="btn ghost sm" id="doneAtBtn">Erledigt, andere Uhrzeit</button>'+
         '<button class="btn ghost sm" id="undoBtn">Letzten Schritt zurücknehmen</button>'+
         '<button class="btn ghost sm" id="dropBtn">Brot verwerfen</button></div>';
  }
  $("runBox").innerHTML = h;
}

/* Nur Klassen umschalten, nichts neu bauen — die Notiz im selben Kasten behält den Fokus. */
function renderRate(){
  ROOT.querySelectorAll("[data-rate]").forEach(b => {
    const [k, v] = b.dataset.rate.split(":");
    b.classList.toggle("on", RATE[k] === v);
  });
}

function renderLog(log){
  if(!log.length){ $("logBox").innerHTML = '<div class="note" style="margin-top:0">Noch keine Brote. Jedes abgeschlossene Brot landet hier mit seinen echten Zeiten und Deiner Bewertung.</div>'; }
  else $("logBox").innerHTML = log.map((e,i) => ({e,i})).reverse().map(({e,i}) => {
    const dur = (e.times[e.times.length-1] - e.times[0]) / H;
    const tags = (e.again ? '<span class="tag '+e.again+'">'+AGAIN[e.again]+'</span>' : "")+
                 (e.kids ? '<span class="tag">'+KIDS[e.kids]+'</span>' : "")+
                 (e.gare ? '<span class="tag">'+GARE[e.gare]+'</span>' : "");
    const can = !!recipeById(e.rid || e.tpl);
    return '<div class="logrow"><span class="d">'+fmtDay(e.times[0])+'</span><span class="r">'+esc(e.name)+
      '<small>'+fmtG(e.flour)+' Mehl · '+fmtH(dur)+' bis aus dem Ofen</small>'+
      (tags ? '<small>'+tags+'</small>' : "")+(e.note ? '<small>„'+esc(e.note)+'“</small>' : "")+'</span>'+
      (can ? '<button class="erst" data-again="'+i+'" aria-label="Nochmal planen">↺</button>' : "")+
      '<button'+(can ? '' : ' class="erst"')+' data-note="'+i+'" aria-label="Notiz ändern">✎</button><button data-del="'+i+'" aria-label="Eintrag löschen">✕</button></div>';
  }).join("");
}

function renderImport(){
  const o = $("impOut");
  if(!IMP){ o.innerHTML = ""; return; }
  if(IMP.fail){ o.innerHTML = msg("bad","✕", IMP.fail); return; }
  const { recipe:r, err, warn } = IMP.res;
  let h = err.map(e => msg("bad","✕", esc(e))).join("") + warn.map(w => msg("warn","▲", esc(w))).join("");
  if(r){
    const t = totals(r.steps), dur = r.steps.reduce((a,s) => [a[0]+s.h[0], a[1]+s.h[1]], [0,0]);
    h += '<div class="big" style="margin-top:8px">'+esc(r.name)+'</div>'+
      '<div class="note" style="margin-top:0">'+fmtG(r.base)+' Mehl · Hydration '+Math.round(t.hyd*100)+' % · '+r.steps.length+' Schritte · '+
      fmtR(dur)+' bis aus dem Ofen'+(r.temp ? ' · Rezept für '+r.temp+' °C' : "")+'</div>'+
      (r.desc ? '<div class="note">'+esc(r.desc)+'</div>' : "")+
      '<div class="box">'+r.steps.map(s =>
        '<div class="logrow"><span class="r">'+esc(s.title)+
        (s.ing ? '<small class="ig">'+s.ing.map(x => esc(x.n)+" "+fmtG(x.g)).join(" · ")+'</small>' : "")+
        (stepTiming(s) ? '<small>'+stepTiming(s)+'</small>' : "")+'</span></div>').join("")+'</div>'+
      '<button class="btn wide" id="impSave" style="margin-top:10px">'+(IMP_EDIT ? "Änderung speichern" : "Rezept übernehmen")+'</button>';
  }
  o.innerHTML = h;
}

/* ===================== Planer ===================== */
let GEN = [];
function toLocalInput(ms){ const d = new Date(ms); return d.getFullYear()+"-"+p2(d.getMonth()+1)+"-"+p2(d.getDate())+"T"+fmtClock(ms); }
const GENKEY = { wenig:"Wenig unter der Woche", frisch:"Am frischesten", rezept:"Nah am Rezept" };
function renderGen(tpl){
  const o = $("genOut"), now = Date.now();
  GEN = [];
  if(!S.eat){ o.innerHTML = '<div class="note" style="margin-top:0">Gib ein, wann das Brot auf dem Tisch stehen soll. Die App sucht dann rückwärts Wege, '+
    'bei denen kein Handgriff in Arbeit oder Schlaf fällt und der Ofen nur läuft, wenn Du zu Hause bist.</div>'; return; }
  const eatT = new Date(S.eat).getTime();
  if(eatT <= now){ o.innerHTML = msg("bad","✕","Die Zeit liegt in der Vergangenheit."); return; }
  const nowQ = Math.ceil(now / (15*60e3)) * 15*60e3;
  GEN = suggest(tpl, S.flour, eatT, S.starter.fed, S.week, nowQ);
  let h = "";
  if(S.sel && S.sel.tpl === tpl.id) h += msg("good","✓","Plan übernommen — er steht im Ablauf. <button class=\"chip\" id=\"selDrop\">verwerfen</button>");
  if(!GEN.length){
    const nb = nearestEat(tpl, S.flour, eatT, S.starter.fed, S.week, nowQ);
    h += msg("warn","▲","Für <b>"+fmtWhen(eatT, now)+"</b> gibt es keinen Weg, bei dem alle Handgriffe ausserhalb von Arbeit und Schlaf liegen"+
      (tpl.eat[0] >= 12 ? " — denk dran: dieses Brot muss vor dem Anschneiden "+fmtH(tpl.eat[0])+" ruhen" : "")+".");
    if(nb.before || nb.after) h += '<div class="lbl" style="margin-top:8px">Das ginge:</div><div class="btnrow" style="margin-top:6px">'+
      (nb.before ? '<button class="chip" data-eat="'+nb.before+'">bis '+fmtWhen(nb.before, now)+' essen</button>' : "")+
      (nb.after ? '<button class="chip" data-eat="'+nb.after+'">ab '+fmtWhen(nb.after, now)+' essen</button>' : "")+'</div>';
    o.innerHTML = h; return;
  }
  if(GEN.length > 1) h += '<div class="note" style="margin:0 0 10px">'+GEN.length+' Wege. Jeder ist in einer Hinsicht der beste — welche Dir wichtiger ist, entscheidest Du.</div>';
  h += GEN.map((p, k) => {
    const last = p.steps.length - 1;
    const devs = p.steps.slice(0, last).map((s, i) => ({ s, x:p.d[i] })).filter(v => Math.abs(v.x - mid(v.s.h)) >= 0.5 && v.s.h[1] > v.s.h[0]);
    return '<div class="opt"><div class="k">'+p.keys.map(x => GENKEY[x]).join(" · ")+'</div>'+
      '<div class="ln">Los: <b>'+fmtWhen(p.t[0], now)+'</b> — '+esc(p.steps[0].title)+'</div>'+
      '<div class="ln">Aus dem Ofen: <b>'+fmtWhen(p.end, now)+'</b>, beim Essen '+fmtH(p.age)+' alt</div>'+
      '<div class="ln" style="color:var(--muted);font-size:13px">'+p.wk+' Handgriff'+(p.wk === 1 ? "" : "e")+' an Arbeitstagen'+
        (devs.length ? ' · '+devs.map(v => esc(v.s.title)+' '+fmtH(v.x)+' (Rezept '+fmtR(v.s.h)+')').join(", ") : ' · Zeiten wie im Rezept')+
        (p.refresh ? ' · mit Auffrischen' : '')+'</div>'+
      '<div class="hg">'+p.steps.map((s, i) => '<b>'+fmtWhen(p.t[i], now)+'</b> '+esc(s.title)).join("<br>")+'</div>'+
      '<button class="btn sm" data-pick="'+k+'" style="margin-top:8px">Diesen Plan nehmen</button></div>';
  }).join("");
  o.innerHTML = h;
}

/* Wochenplan-Felder: einmal gebaut, danach nur Werte gesetzt (iPhone-Regel: kein Neuaufbau unter dem Finger). */
const WROWS = [[1,"Mo"],[2,"Di"],[3,"Mi"],[4,"Do"],[5,"Fr"],[6,"Sa"],[0,"So"]];
const hToStr = h => h === undefined || h === null ? "" : p2(Math.floor(h))+":"+p2(Math.round((h % 1)*60));
const strToH = v => { const m = String(v||"").match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] + +m[2]/60 : null; };
function buildWeek(){
  $("weekBox").innerHTML = '<div class="wk"><span></span><span class="lbl">weg ab</span><span class="lbl">zurück um</span></div>'+
    WROWS.map(([d, n]) => '<div class="wk"><span>'+n+'</span><input type="time" data-wd="'+d+'" data-i="0"><input type="time" data-wd="'+d+'" data-i="1"></div>').join("")+
    '<div class="wk" style="margin-top:12px"><span>Schlaf</span><span class="lbl">ins Bett</span><span class="lbl">auf um</span></div>'+
    '<div class="wk"><span></span><input type="time" data-sl="0"><input type="time" data-sl="1"></div>';
}
function renderWeekValues(){
  ROOT.querySelectorAll("#weekBox input").forEach(el => {
    if(el === document.activeElement) return;
    if(el.dataset.sl !== undefined) el.value = hToStr(S.week.sleep[+el.dataset.sl]);
    else { const w = S.week.work[el.dataset.wd]; el.value = w ? hToStr(w[+el.dataset.i]) : ""; }
  });
}
function readWeek(){
  const work = {};
  WROWS.forEach(([d]) => {
    const a = strToH(ROOT.querySelector('#weekBox [data-wd="'+d+'"][data-i="0"]').value);
    const b = strToH(ROOT.querySelector('#weekBox [data-wd="'+d+'"][data-i="1"]').value);
    if(a !== null && b !== null && a < b) work[d] = [a, b];
  });
  const s0 = strToH(ROOT.querySelector('#weekBox [data-sl="0"]').value), s1 = strToH(ROOT.querySelector('#weekBox [data-sl="1"]').value);
  S.week = { work, sleep: (s0 !== null && s1 !== null) ? [s0, s1] : S.week.sleep };
  S.sel = null; persist(); render();
}

/* ===================== Kalender =====================
   Aus der Pizza-App übernommen, samt der Weiche zwischen Safari und Home-Bildschirm.
   Beides dort am Gerät geprüft (siehe CLAUDE.md, Pizza-Abschnitt):
   - In Safari öffnet ein Download die .ics direkt im Kalender, mit Vorschau.
   - Vom Home-Bildschirm liefert derselbe Download nur eine weisse Seite; dort bleibt
     navigator.share, der Kalender steht in der Teilen-Leiste unter "Mehr anzeigen".
   NICHT nochmal probieren: window.open auf blob: (weisse Seite), data:-URLs (blockiert). */
function icsDate(ms){
  const d = new Date(ms);
  return d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate())+"T"+p2(d.getHours())+p2(d.getMinutes())+"00";
}
function icsEvents(){
  const r = S.run;
  if(VIEW === "run" && r){
    const tl = timeline(r.steps, r.done, r.done[0], Date.now());
    return { id:r.id, ev: r.steps.map((s, i) => ({ s, i, t:tl[i].t, d:s.p !== undefined ? s.p : mid(s.h) })).filter(x => x.i >= r.done.length) };
  }
  if(!S.calId){ S.calId = String(Date.now()); persist(); }
  return { id:S.calId, ev: PLAN.steps.map((s, i) => ({ s, i, t:PLAN.tl[i].t, d:s.p !== undefined ? s.p : mid(s.h) })) };
}
async function downloadICS(){
  const { id, ev } = icsEvents();
  if(!ev.length) return;
  const q = v => String(v).replace(/[,;\\]/g, m => "\\"+m).replace(/\n/g, "\\n");
  let out = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Brotplaner//DE","CALSCALE:GREGORIAN"];
  ev.forEach(({ s, i, t, d }) => {
    const end = t + (s.stay ? d*H : Math.max(15, s.hand || 0)*60e3);
    const desc = [s.ing ? s.ing.map(x => x.n+" "+fmtG(x.g)).join(", ") : "", s.what || "", s.sign ? "Weiter, wenn: "+s.sign : ""].filter(Boolean).join("\n");
    out = out.concat(["BEGIN:VEVENT",
      "UID:brotplaner-"+id+"-"+i+"@local",          /* stabil je Brot und Schritt: Re-Import ersetzt statt verdoppelt */
      "DTSTAMP:"+icsDate(Date.now()), "DTSTART:"+icsDate(t), "DTEND:"+icsDate(Math.max(end, t + 15*60e3)),
      "SUMMARY:"+q("Brot: "+s.title), "DESCRIPTION:"+q(desc),
      "BEGIN:VALARM","TRIGGER:PT0M","ACTION:DISPLAY","DESCRIPTION:Brotplaner","END:VALARM",
      "END:VEVENT"]);
  });
  out.push("END:VCALENDAR");
  const text = out.join("\r\n");
  const blobDatei = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type:"text/calendar;charset=utf-8" }));
    a.download = "brotplan.ics";
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  };
  const teilen = async () => {
    const file = new File([text], "brotplan.ics", { type:"text/calendar" });
    if(!(navigator.canShare && navigator.canShare({ files:[file] }))) return false;
    await navigator.share({ files:[file], title:"Brotplan" });
    return true;
  };
  const homescreen = window.navigator.standalone === true ||
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  try {
    if(homescreen){
      if(await teilen()){ HU.melden("Geteilt"); return; }
      blobDatei();
    } else { blobDatei(); HU.melden("Kalenderdatei geöffnet"); }
  } catch(e){
    if(e && e.name === "AbortError") return;
    try { blobDatei(); } catch(e2){}
  }
}

/* ===================== Küchenmodus =====================
   Gross, ein Blick: was als Nächstes kommt, ab wann, mit welchen Zutaten, und ein Knopf. */
function countdown(ms){
  const h = Math.floor(ms/3600e3), m = Math.floor(ms/60e3) % 60;
  return h > 0 ? h+" h "+p2(m)+" min" : m+" min";
}
function renderKitchen(){
  const r = S.run;
  if(!r) return "";
  const now = Date.now(), tl = timeline(r.steps, r.done, r.done[0], now);
  const a = r.done.length - 1, cur = r.steps[a], nx = r.steps[a+1];
  if(!nx){
    return '<div class="klabel">Fertig</div><div class="kbig">'+esc(cur.title)+'</div><div class="ksub">'+esc(cur.what || "")+'</div>';
  }
  const tn = tl[a+1], late = tl[a].t + cur.h[1]*H;
  const when = now < tn.lo ? '<div class="kcount">in '+countdown(tn.lo - now)+'</div><div class="ksub">frühestens '+fmtWhen(round5(tn.lo), now)+', am ehesten '+fmtWhen(round5(tn.t), now)+'</div>'
             : now <= late ? '<div class="kcount">jetzt</div><div class="ksub">im Zeitfenster bis '+fmtWhen(round5(late), now)+'</div>'
             : '<div class="kcount">überfällig</div><div class="ksub">laut Rezept spätestens '+fmtWhen(round5(late), now)+' — entscheidend ist der Teig</div>';
  return '<div class="klabel">Als Nächstes</div><div class="kbig">'+esc(nx.title)+'</div>'+when+
    (cur.sign ? '<div class="ksub">Weiter, wenn: '+esc(cur.sign)+'</div>' : "")+
    '<div class="ksub">'+esc(nx.what || "")+'</div>'+
    '<button class="go" data-x="kfertig">Erledigt</button>'+
    (nx.ing ? '<div class="klabel">Zutaten</div><div class="king">'+nx.ing.map(x => '<b>'+fmtG(x.g)+'</b> '+esc(x.n)).join("<br>")+'</div>'
                               : '')+
    '<div class="klabel">Läuft seit '+fmtWhen(r.done[a], now)+' ('+fmtH((now - r.done[a])/H)+')</div><div class="ksub">'+esc(cur.title)+'</div>';
}
/* ===================== Aktionen ===================== */
function markStarterIfRefresh(step, t){ if(step.refresh) S.starter.fed = t; }

async function startRun(){
  if(S.run && !await HU.frage("Es läuft schon ein Brot („"+S.run.name+"“). Verwerfen und neu anfangen?", "Neu anfangen", true)) return;
  const tpl = recipeById(S.tpl) || TPL[0], now = Date.now();
  const sel = S.sel && S.sel.tpl === tpl.id ? S.sel : null;
  const p = planFor(tpl, S.flour, now, S.starter.fed, sel);
  /* Kalender: der Teig übernimmt die ID des exportierten Plans, damit der Export ersetzt statt verdoppelt wird.
     tid: zwei Brote von zwei Geräten werden in der Cloud nie Feld für Feld gemischt. */
  S.run = { id:S.calId || String(now), tid:Math.random().toString(36).slice(2,10), name:tpl.name, rid:tpl.id, flour:S.flour, eat:tpl.eat.slice(), steps:p.steps, done:[now],
            eatAt: sel && S.eat ? new Date(S.eat).getTime() : null };
  /* Mit übernommenem Plan: dessen Uhrzeiten merken und eine Abweichung beim Start auffangen */
  if(sel && S.start){
    S.run.target = timeline(planFor(tpl, S.flour, new Date(S.start).getTime(), S.starter.fed, sel).steps, [], new Date(S.start).getTime()).map(x => x.t);
    absorb(S.run.steps, S.run.done, S.run.target);
  }
  markStarterIfRefresh(p.steps[0], now);
  S.start = ""; S.sel = null; S.calId = null; RATE = {}; $("rateNote").value = "";
  persist(); HU.zeig("run");
}
function markDone(t){
  const r = S.run; if(!r || r.done.length >= r.steps.length) return;
  r.done.push(t);
  markStarterIfRefresh(r.steps[r.done.length-1], t);
  absorb(r.steps, r.done, r.target);
  persist(); render();
}
/* "Erledigt" jetzt — mit Rückfrage, wenn es deutlich vor dem frühesten Zeitpunkt liegt.
   Ein versehentlicher Tipp verfälscht sonst den Lauf und später das Gelernte. */
async function doneNow(){
  const r = S.run; if(!r || r.done.length >= r.steps.length) return;
  const now = Date.now(), n = r.done.length, tn = timeline(r.steps, r.done, r.done[0])[n];
  if(now < tn.lo - 30*60e3 && !await HU.frage("„"+r.steps[n].title+"“ ist laut Rezept frühestens um "+fmtWhen(round5(tn.lo), now)+
     " dran — noch "+fmtH((tn.lo - now)/H)+". Trotzdem jetzt eintragen?", "Trotzdem eintragen")) return;
  if(S.run === r && r.done.length === n) markDone(now);
}
async function askClock(text, notBefore, alt){
  const v = await HU.eingabe(text, fmtClock(alt || Date.now()), "time");
  if(v === null) return null;
  const t = parseClock(v, Date.now(), notBefore);
  if(t === null) await HU.hinweis("Das ging nicht: Uhrzeit nicht erkannt, oder sie liegt vor dem vorigen Schritt.");
  return t;
}
const schluessel = e => "t"+e.times[0];

ROOT.addEventListener("click", async ev => {
  const b = ev.target.closest("button"); if(!b) return;
  const r = S.run, d = b.dataset;
  if(d.tpl){ S.tpl = d.tpl; S.sel = null; persist(); render(); return; }
  if(d.pick){
    const p = GEN[+d.pick]; if(!p) return;
    S.sel = { tpl:S.tpl, refresh:p.refresh, ds:p.d.slice() };
    S.start = toLocalInput(p.t[0]);
    persist(); HU.zu(); HU.melden("Plan übernommen"); return;
  }
  if(d.eat){ S.eat = toLocalInput(+d.eat); S.sel = null; persist(); render(); return; }
  if(d.rate){
    const [k, v] = d.rate.split(":");
    RATE[k] = RATE[k] === v ? undefined : v;     /* nochmal tippen hebt die Wahl auf */
    renderRate(); return;
  }
  if(d.del){
    const e = getLog()[+d.del]; if(!e || !await HU.frage("Diesen Eintrag löschen?", "Löschen", true)) return;
    setLog(getLog().filter(x => schluessel(x) !== schluessel(e))); render(); return;
  }
  if(d.note){
    const e = getLog()[+d.note]; if(!e) return;
    const v = await HU.eingabe("Notiz zu „"+e.name+"“:", e.note || "", "text", 300);
    if(v === null) return;
    const l = getLog(), x = l.find(x => schluessel(x) === schluessel(e)); if(!x) return;
    x.note = v.trim().slice(0, 300); setLog(l); render(); return;
  }
  if(d.again){
    const e = getLog()[+d.again]; if(!e) return;
    S.tpl = e.rid || e.tpl; S.flour = e.flour || S.flour; S.sel = null; persist(); HU.zeig("plan"); HU.melden(e.name); return;
  }
  if("kal" in d){ downloadICS(); return; }
  switch(b.id){
    case "toggleHidden": S.showHidden = !S.showHidden; persist(); render(); return;
    case "startNow": S.start = ""; S.sel = null; $("startAt").blur(); persist(); render(); return;
    case "selDrop": S.sel = null; S.start = ""; persist(); render(); return;
    case "fedToday": S.starter.fed = Date.now(); persist(); render(); return;
    case "fedOther": {
      const v = await HU.eingabe("Wann hast Du zuletzt gefüttert?", toLocalInput(S.starter.fed || Date.now()).slice(0,10), "date");
      if(!v) return;
      const t = new Date(v+"T12:00").getTime();
      if(isNaN(t) || new Date(v+"T00:00") > Date.now()){ HU.hinweis("Das Datum liegt in der Zukunft oder ist unvollständig."); return; }
      S.starter.fed = Math.min(t, Date.now()); persist(); render(); return;
    }
    case "copyPrompt":
      try { await navigator.clipboard.writeText(ANLEITUNG); HU.melden("Anleitung kopiert"); }
      catch(e){
        /* Ohne Zwischenablage-Recht: Anleitung ins Feld, markiert, zum Kopieren von Hand */
        $("impText").value = ANLEITUNG; $("impText").focus(); $("impText").select();
        HU.melden("Markiert, bitte von Hand kopieren");
      }
      return;
    case "impClear": $("impText").value = ""; IMP = null; IMP_EDIT = null; renderImport(); return;
    case "impCheck": {
      const o = extractJSON($("impText").value);
      IMP = o ? { res: importRecipe(o) } : { fail:"Kein gültiger Rezept-Block gefunden. Kopier Claudes Antwort ganz, von der ersten { bis zur letzten }." };
      renderImport(); $("impOut").scrollIntoView({ behavior:"smooth", block:"nearest" }); return;
    }
    case "impSave": {
      if(!IMP || !IMP.res || !IMP.res.recipe) return;
      const rec = IMP.res.recipe, list = REZ.slice();
      const i = IMP_EDIT ? list.findIndex(x => x.id === IMP_EDIT) : -1;
      rec.id = i >= 0 ? IMP_EDIT : "r"+Date.now();
      if(i >= 0) list[i] = rec; else list.push(rec);
      saveRez(list);
      S.tpl = rec.id; S.sel = null; IMP = null; IMP_EDIT = null; $("impText").value = ""; renderImport();
      persist(); HU.zeig("plan"); HU.melden("Rezept gespeichert"); return;
    }
    case "rezEdit": {
      const tpl = recipeById(S.tpl); if(!tpl) return;
      IMP_EDIT = REZ.includes(tpl) ? tpl.id : null;     /* Vorlagen werden nicht überschrieben, sondern abgewandelt */
      $("impText").value = toImportText(tpl); IMP = null; renderImport(); HU.oeffnen("imp"); return;
    }
    case "rezDel": {
      const tpl = recipeById(S.tpl); if(!tpl || !REZ.includes(tpl)) return;
      if(!await HU.frage("„"+tpl.name+"“ löschen? Der Verlauf bleibt.", "Löschen", true)) return;
      saveRez(REZ.filter(x => x.id !== tpl.id)); S.tpl = TPL[0].id; persist(); render(); return;
    }
  }
  if(!r) return;
  if(b.id === "doneBtn") return void doneNow();
  if(b.id === "doneAtBtn"){
    const n = r.done.length, t = await askClock("Wann hast Du „"+r.steps[n].title+"“ gemacht?", r.done[n-1]);
    if(t !== null && S.run === r && r.done.length === n) markDone(t);
  } else if(b.id === "undoBtn"){
    if(r.done.length <= 1){ HU.hinweis("Das ist der erste Schritt. Zum Abbrechen „Brot verwerfen“ nehmen."); return; }
    r.done.pop(); absorb(r.steps, r.done, r.target); persist(); render();
  } else if(b.id === "dropBtn"){
    if(!await HU.frage("Dieses Brot verwerfen? Es landet nicht im Verlauf.", "Verwerfen", true)) return;
    S.run = null; persist(); HU.zeig("plan");
  } else if(b.id === "finishBtn"){
    if(r.done.length < r.steps.length) return;
    const l = getLog();
    l.push({ name:r.name, rid:r.rid || r.tpl, flour:r.flour, titles:r.steps.map(s => s.title), times:r.done.slice(),
             again:RATE.again, kids:RATE.kids, gare:RATE.gare, note:$("rateNote").value.trim().slice(0,300) || undefined });
    setLog(l);
    RATE = {}; $("rateNote").value = ""; S.run = null; persist(); HU.zeig("sam"); HU.melden("Im Verlauf eingetragen");
  } else if(d.edit){
    const i = r.done.length - 1;
    const t = await askClock("Uhrzeit für „"+r.steps[i].title+"“ ändern:", i ? r.done[i-1] : undefined, r.done[i]);
    if(t === null || S.run !== r || r.done.length !== i+1) return;
    r.done[i] = t; markStarterIfRefresh(r.steps[i], t); absorb(r.steps, r.done, r.target); persist(); render();
  }
});
$("flour").addEventListener("input", e => {
  const v = Number(String(e.target.value).replace(",", "."));
  if(v >= 200 && v <= 3000){ S.flour = v; persist(); render(); }
});
$("flour").addEventListener("blur", () => render());
$("startAt").addEventListener("input", e => { S.start = e.target.value || ""; S.sel = null; persist(); render(); });
$("eatAt").addEventListener("input", e => { S.eat = e.target.value || ""; S.sel = null; persist(); render(); });

/* ===================== Kacheln ===================== */
const tagZeit = ms => WD[new Date(ms).getDay()]+", "+fmtClock(ms);
const spanne = ms => fmtWhen(round5(ms));
function kurz(){
  const r = S.run;
  if(!r) return S.eat ? "Auf dem Tisch "+tagZeit(new Date(S.eat).getTime()) : "Rezept wählen, Essenszeit nennen";
  const n = r.done.length; if(n >= r.steps.length) return "Fertig. Wie war es?";
  const t = timeline(r.steps, r.done, r.done[0], Date.now())[n];
  return "Teig läuft. "+esc(r.steps[n].title)+", etwa "+spanne(t.t);
}
function seite(tab){
  const K = HU.kachel, kopf = HU.kopf, now = Date.now();
  if(tab === "sam"){
    const l = getLog().length;
    return kopf("Brot", HU.gross("Sammlung"))+'<div class="grid">'+K("verl","clock","Verlauf",l+(l === 1 ? " Brot" : " Brote"))+K("imp","plus","Aus Buch oder Netz","Rezept hinzufügen")+
      K("brez","book","Rezepte ansehen",allRecipes().length+" Rezepte",1)+HU.speicherKachel()+'</div>';
  }
  const fed = S.starter.fed, tage = fed === null ? null : starterDays(fed, now);
  const glas = K("anst","jar","Anstellgut", tage === null ? "Datum fehlt" : tage > REFRESH_DAYS ? "Füttern überfällig" : tage === REFRESH_DAYS ? "Heute füttern" : tage === 0 ? "Heute gefüttert" : "Tag "+tage);
  if(tab === "run"){
    const r = S.run;
    if(!r) return kopf("Gerade läuft", HU.gross("kein Brot"), '<p class="kl">Unter Planen startest Du mit dem ersten Schritt.</p>'+HU.knopf("planen","plan","Zum Planen","wh"));
    const tl = timeline(r.steps, r.done, r.done[0], now), n = r.done.length, fin = n >= r.steps.length, end = tl[tl.length-1];
    const bar = '<div class="ph" style="height:10px" role="img" aria-label="'+n+' von '+r.steps.length+' Schritten erledigt">'+r.steps.map((_,i) => '<i style="flex:1;background:'+(i < n ? "#fff" : "#ffffff45")+'"></i>').join("")+'</div>';
    let hero, warn = "";
    if(fin) hero = kopf("Aus dem Ofen "+fmtWhen(end.t), HU.gross("Wie war’s?"), '<p class="kl">Anschneiden ab '+spanne(end.t + r.eat[0]*H)+'</p>'+bar+'<button class="go wh" data-s="bbew">Bewerten</button>');
    else {
      const tn = tl[n], cur = r.steps[n-1], late = tl[n-1].t + cur.h[1]*H;
      hero = kopf("Als Nächstes", HU.gross(esc(r.steps[n].title)), '<div class="z">'+(now < tn.lo ? "Ab "+spanne(tn.lo)+", am besten "+spanne(tn.t) : now <= late ? "Jetzt, bis "+spanne(late) : "Jetzt. Laut Rezept bis "+spanne(late))+'</div>'+
        (cur.sign ? '<p class="kl">Weiter, wenn: '+esc(cur.sign)+'</p>' : "")+bar+HU.knopf("fertig","check","Erledigt","wh"));
      if(r.eatAt){ const age = (r.eatAt - end.t)/H; if(age < r.eat[0] || age > r.eat[1]) warn = HU.achtung("lauf", age < r.eat[0] ? "Zum Essen "+fmtWhen(r.eatAt)+" wird es so zu frisch." : "Zum Essen "+fmtWhen(r.eatAt)+" ist das Brot schon "+fmtH(age)+" alt."); }
    }
    return hero+warn+'<div class="grid">'+K("lauf","shift",fin ? "Stand und Korrektur" : "Aus dem Ofen etwa",fin ? "Etwas ändern" : spanne(end.t))+K("rabl","list","Ablauf",n+" von "+r.steps.length+" erledigt")+
      K("rzut","scale","Zutaten",fmtG(r.flour)+" Mehl")+glas+(fin ? K("bbew","star","Eintragen und abschließen","Wie war’s?",1) : "")+'</div>'+(fin ? "" : HU.knopf("kueche","big","Küchenmodus","l"));
  }
  const tpl = recipeById(S.tpl) || TPL[0], st = PLAN.steps, tl = PLAN.tl, end = tl[tl.length-1], sour = st.some(s => s.sour);
  const ds = st.map((s,i) => i < st.length-1 ? (tl[i+1].t - tl[i].t)/H : 0), tot = ds.reduce((a,x) => a+x, 0) || 1;
  const bar = '<div class="ph" aria-hidden="true">'+ds.filter(x => x > 0).map((x,i) => '<i style="flex:'+Math.max(x, tot*0.035)+' 1 0;background:'+(i % 2 ? "#ffe1b0" : "#f4b968")+'">'+(x > tot*0.17 ? fmtH(Math.round(x*2)/2).replace(" 30 min", " 30") : "")+'</i>').join("")+'</div>';
  const clash = st.filter((s,i) => blockAt(tl[i].t, S.week)).length, eatT = S.eat ? new Date(S.eat).getTime() : null;
  return kopf(eatT ? "Auf dem Tisch" : "Wann soll es", HU.gross(eatT ? tagZeit(eatT) : "auf den Tisch?", "ess"), bar+'<div class="tm"><span>Los '+spanne(tl[0].t)+'</span><span>aus dem Ofen '+spanne(end.t)+'</span></div>')+
    (eatT && !(S.sel && S.sel.tpl === tpl.id) ? HU.achtung("ess", GEN.length ? GEN.length+(GEN.length === 1 ? " Weg" : " Wege")+" zu dieser Essenszeit. Such Dir einen aus." : "Zu dieser Zeit geht es nicht auf. Ansehen, was ginge.") : "")+
    (clash ? HU.achtung("babl", clash === 1 ? "Ein Handgriff fällt in Arbeit oder Schlaf." : clash+" Handgriffe fallen in Arbeit oder Schlaf.") : "")+
    (fed === null && sour ? HU.achtung("anst","Wann hast Du das Anstellgut zuletzt gefüttert?") : "")+'<div class="grid">'+
    K("brez","book","Rezept",esc(tpl.name),1)+K("ess","clock","Wann essen?",eatT ? tagZeit(eatT) : "Zeit wählen")+K("bteig","scale","Teig",fmtG(S.flour)+" Mehl")+
    K("babl","list","Ablauf",st.length+" Schritte, "+fmtH(Math.round(tot)))+glas+K("woche","cal","Arbeit und Schlaf","Meine Woche",1)+'</div>'+
    HU.knopf("los","check","„"+esc(st[0].title)+"“ erledigt")+'<p class="nt">Tippen, wenn Du den ersten Schritt gemacht hast. Damit läuft das Brot.</p>';
}
function sub(k){
  const r = S.run, t = totals(k === "rzut" && r ? r.steps : PLAN.steps);
  return ({ brez:"Antippen wählt aus", bteig:"Wasser "+Math.round(t.hyd*100)+" % vom Mehl", rzut:"Wasser "+Math.round(t.hyd*100)+" % vom Mehl", babl:"Antippen zeigt, wie es geht", rabl:"Antippen zeigt, wie es geht",
    ess:"Die App rechnet von hier zurück", anst:"Roggen-Sauerteig im Kühlschrank", woche:"Wann kein Handgriff geht", lauf:r ? esc(r.name) : "", imp:"Mit Hilfe von Claude", bbew:r ? esc(r.name) : "" })[k];
}

/* ===================== Anschluss an die Hülle ===================== */
buildWeek(); $("weekBox").addEventListener("change", readWeek);
boot(); GEMERKT = JSON.stringify(S);
const LEER = kanon(sanitize(defaults()));
const okLog = l => Array.isArray(l) ? l.filter(e => e && Array.isArray(e.times) && e.times.length) : [];
/* Unbekanntes Rezept behalten: Plan und Rezepte kommen einzeln aus der Cloud, das Rezept folgt gleich */
function holen(d){ const t = d.tpl; S = sanitize(Object.assign(defaults(), d)); if(typeof t === "string") S.tpl = t; }
return {
  wurzel: ROOT, render, seite, sub, kurz, needBackup, kueche: renderKitchen, kfertig: doneNow, laeuft: () => !!S.run,
  tab(v){ VIEW = v; render(); },
  tut(x){ if(x === "los") startRun(); else if(x === "fertig") doneNow(); },
  doks: () => ({ "brot": S, "brot-rez": Object.fromEntries(REZ.map(r => [r.id, r])), "brot-log": Object.fromEntries(getLog().map(e => [schluessel(e), e])) }),
  leer: (id, d) => id === "brot" ? kanon(d) === LEER : !Object.keys(d).length,
  uebernehmen(id, d){
    if(id === "brot"){ holen(d); persist(); }
    else if(id === "brot-rez") saveRez(Object.values(d).filter(validRecipe).sort((a,b) => a.id < b.id ? -1 : 1));
    else setLog(okLog(Object.values(d)).sort((a,b) => a.times[0] - b.times[0]));
    render();
  },
  neu(){ boot(); GEMERKT = JSON.stringify(S); render(); },
  sicherung: () => ({ app:"brotplaner", v:1, exported:new Date().toISOString(), state:S, rez:REZ, log:getLog() }),
  zaehlen: d => "Brot: "+(Array.isArray(d.rez) ? d.rez.filter(validRecipe).length : 0)+" eigene Rezepte, "+okLog(d.log).length+" Brote im Verlauf"+(d.state && d.state.run ? ", ein laufendes Brot" : ""),
  laden(d){
    const rez = Array.isArray(d.rez) ? d.rez.filter(validRecipe) : [], neu = okLog(d.log);
    saveRez(REZ.filter(r => !rez.some(x => x.id === r.id)).concat(rez));
    setLog(getLog().filter(e => !neu.some(x => schluessel(x) === schluessel(e))).concat(neu).sort((a,b) => a.times[0] - b.times[0]));
    if(d.state && typeof d.state === "object"){ const run = S.run; holen(JSON.parse(JSON.stringify(d.state))); if(run) S.run = run; }
    persist(); render();
  }
};
})();
