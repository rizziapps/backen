/* Pizza: Rechnen und Anzeigen, übernommen aus dem Teigplaner (strakekine/panini-wm-2026, pizza.html).
   Gärmodell, Hinweise, Ablauf, Umplanen und Kalibrierung sind unverändert; neu ist nur, wohin sie zeichnen:
   in die Karten der Hülle (huelle.js). Entscheidungen dahinter: CLAUDE.md. */
const PIZZA = (function(){
"use strict";
const ROOT = HU.wurzel("t-pizza");

/* ===================== Gärmodell =====================
   Gärgeschwindigkeit relativ zu 21 °C.
   Über 15 °C: Q10 = 2,3.
   Unter 15 °C: nicht weiter exponentiell extrapolieren, sondern
   Ratkowsky-artig gegen eine Minimaltemperatur laufen lassen.
   Zweite Spur "Reifung" (Enzyme, Proteolyse, Aroma) reagiert flacher
   auf Temperatur und läuft in der Kälte relativ gesehen weiter.
====================================================== */
/* Tmin = −6 ist ein notionaler Ratkowsky-Parameter, kein Gefrierpunkt der
   Hefe. Er ist so gewählt, dass rGas(4)/rGas(20) ≈ 0,15 herauskommt — das
   ist die Bäckerregel "24 h Kühlschrank ≈ 3–4 h Raumtemperatur". Reines
   Q10 gäbe 0,26 (zu schnell), Tmin = −1 gäbe 0,06 (zu langsam). Zwischen
   4 und 14 °C ergibt sich ein effektiver Q10 von 4. */
const TREF = 21, Q10_GAS = 2.3, Q10_MAT = 1.7;
const TMIN_GAS = -6, TMIN_MAT = -12, TCOLD = 15;
const R15_GAS = Math.pow(Q10_GAS, (TCOLD-TREF)/10);
const R15_MAT = Math.pow(Q10_MAT, (TCOLD-TREF)/10);

function rGas(T){
  if(T >= TCOLD) return Math.pow(Q10_GAS,(Math.min(T,32)-TREF)/10);
  const f = Math.max(0,(T-TMIN_GAS))/(TCOLD-TMIN_GAS);
  return R15_GAS * f * f;
}
function rMat(T){
  if(T >= TCOLD) return Math.pow(Q10_MAT,(Math.min(T,32)-TREF)/10);
  const f = Math.max(0,(T-TMIN_MAT))/(TCOLD-TMIN_MAT);
  return R15_MAT * f * f;
}
/* Hefemenge. Ankerpunkt war 0,6 % Frischhefe bei 8 h / 20 °C, eine
   angelsächsische Hobby-Linie. Der Abgleich mit Quellen hat sie nicht
   bestätigt: AVPN-Disciplinare 0,17 %, Rafcalc 0,20 %, pizza.it 0,20 %,
   Ooni-Faustregel 0,10 % für 24 h/18 °C — nur die Ooni-Rezeptseiten liegen
   mit 1,7–3,3 % weit darüber, nehmen aber für 24 h und 72 h dieselbe Menge
   und backen nach Augenmaß statt auf eine Uhrzeit. Deshalb der Anker
   geteilt durch 1,45.
   Der Grund ist die Asymmetrie der Fehler: zu wenig Hefe heißt später
   backen, zu viel heißt überreifer Teig. Ein Rechner, der auf eine feste
   Backzeit plant, muss nach unten danebenliegen. Auch nach der Teilung
   liegt er noch über dem Disciplinare — der Hobbybäcker hat keinen
   25-°C-Raum und keine sechsstündige Ballenreserve.
   Exponent > 1: eine doppelt so lange Gare braucht weniger als die halbe
   Hefemenge — teils weil Hefe sich vermehrt, teils weil ein reifer Teig
   mit weniger Gas backfertig ist. Die Potenzfunktion ist ein Fit an
   Rezepte, kein Wachstumsmodell; sie gilt für E zwischen etwa 2 und 30
   Referenzstunden. Rafcalc nutzt 1,2, ist aber für einphasige
   Raumtemperaturgare gebaut; 1,55 trägt die Kaltstaffel 24/48/72 h.
   Ergibt (über calc, mit Abkühlung ab 23 °C): 8 h/20 °C 0,39 %,
   24 h kalt 0,25 %, 48 h 0,19 %, 72 h 0,12 %. */
const YK = (0.6/1.45) * Math.pow(8*rGas(20), 1.55);
function freshPct(E){ return YK / Math.pow(Math.max(E,2), 1.55); }   /* unter E = 2 (≈ 3,1 %) ist die Formel nicht mehr gemeint */
/* Sauerteig: Anstellgut in % des Mehls, kalibriert auf 20 % bei 8 h / 24 °C. */
const SK = 20 * Math.pow(8*rGas(24), 1.2);
function starterPct(E){ return clamp(SK / Math.pow(Math.max(E,2), 1.2), 3, 40); }

/* Newtonsche Abkühlung. tau skaliert mit m^(2/3): ein 250-g-Ballen
   ist in gut einer Stunde durch, 1,5 kg brauchen 3–5 h. */
function tauH(massG, containerF){
  return 1.1 * Math.pow(Math.max(massG,50)/260, 2/3) * containerF;
}

/* Biga: die Gasformel unterschätzt den Hefebedarf eines festen, kühlen Vorteigs.
   Praxisstandard (Giorilli) ist 1 % Frischhefe bei 44 % Hydration, 16–18 h bei
   18 °C — daran ist der Faktor geeicht (18 h / 17 °C ≈ 0,88 %). Eigener Anker,
   unabhängig vom Hefe-Anker: als der durch 1,45 geteilt wurde, musste dieser
   Faktor mit 1,45 multipliziert werden (3,5 → 5,075), damit die Biga bleibt. */
const BIGA_F = 5.075;
const YCONV = { fresh:1, instant:1/2.8, adry:1/2.0 };
const YNAME = { fresh:"Frischhefe", instant:"Trockenhefe instant", adry:"Trockenhefe aktiv" };
function saltF(s){ return clamp(1 - 0.035*(s-2), 0.80, 1.07); }   /* 0 % Salz gärt ~7 % schneller, Kalibrierpunkt bei 2 % */
function sugarF(z){ return z<=0 ? 1 : (z<=5 ? 1 + 0.03*z : 1.15 - 0.02*(z-5)); }
function hydF(h){ return h<60 ? 0.93 + 0.012*(h-55) : (h<=70 ? 1 : Math.min(1.08, 1+0.006*(h-70))); }
function clamp(v,a,b){ return Math.max(a,Math.min(b,v)); }
/* Zahl oder Ersatzwert — 0 ist eine gültige Zahl (0 °C!), "" und NaN nicht. */
function numOr(v,d){ return (v === "" || v === null || v === undefined || !isFinite(+v)) ? d : +v; }

const PF = {
  none:   { name:"Direktteig", hyd:0 },
  poolish:{ name:"Poolish",    hyd:100, share:30, h:16, t:19, phases:[{h:16,t:19}],
            tip:"Flüssig, mild, macht den Teig dehnbar. Reif ist er, wenn die Oberfläche blubbert und sich wölbt — kurz bevor sie in der Mitte einfällt." },
  biga:   { name:"Biga",       hyd:48,  share:50, h:18, t:17, phases:[{h:18,t:17}],
            tip:"Fest und krümelig, kräftiger im Aroma, gibt luftig-knusprigen Rand. Mag ein starkes Mehl und will kühl stehen, nicht warm." },
  sour:   { name:"Sauerteig",  hyd:100, share:0,  h:0,  t:0,
            tip:"Anstellgut 8–12 h vor dem Ansetzen füttern, damit es auf dem Höhepunkt ist. Die Menge rechnet der Planer aus dem Gärplan." }
};

/* Der Vorteig hat eigene Phasen wie der Hauptteig. Ohne das lässt sich der
   verbreitete Ablauf "erst Raumtemperatur, dann Kühlschrank" nicht eintragen —
   man müsste eine Mischtemperatur schätzen, und die wäre geraten.
   Gerechnet wird der Vorteig weiterhin ANALYTISCH, ohne Abkühlkurve: Poolish ist
   flüssig und wälzt um, Biga steht flach und dünn. Das hält alle Sollwerte exakt.
   Am ungenauesten ist es dort, wo eine große, feste Biga kalt gestellt wird.
   Alte Pläne und Teilen-Links mit h/t laufen hier durch und werden eine Phase. */
function pfPhases(o, d){
  const src = (o && Array.isArray(o.phases) && o.phases.length) ? o.phases
            : [{ h:(o && +o.h) || d.h, t:(o && o.t !== undefined) ? +o.t : d.t }];
  return src.slice(0,4).map(p => ({ h: clamp(numOr(p && p.h, d.h), 0, 48),
                                    t: clamp(numOr(p && p.t, d.t), -5, 32) }));
}

/* ===================== Vorlagen =====================
   ddt = Zielteigtemperatur nach dem Kneten. Same-Day wärmer, damit die kurze
   Gare zügig anläuft; lange Kaltführung kühler, damit der Teig im Kühlschrank
   schneller herunterkommt; Biga/Sauerteig etwas wärmer für den Vorteig-Anschluss. */
const PRESETS = [
  { key:"nap24a", name:"Napoletana 24 h · kalte Stockgare",
    s:{ ddt:23,n:6,bw:250,h:62,salt:3,oil:0,sugar:0,flourW:"325",
        phases:[{h:2,t:21},{h:19,t:6},{h:3,t:21}], ballAfter:2, pf:{type:"none"} } },
  { key:"nap24b", name:"Napoletana 24 h · Ballen im Kühlschrank",
    s:{ ddt:23,n:6,bw:250,h:62,salt:3,oil:0,sugar:0,flourW:"325",
        phases:[{h:2,t:21},{h:19,t:6},{h:3,t:21}], ballAfter:1, pf:{type:"none"} } },
  { key:"nap48", name:"Napoletana 48 h kalt",
    s:{ ddt:22,n:6,bw:260,h:63,salt:3,oil:0,sugar:0,flourW:"325",
        phases:[{h:2,t:21},{h:42,t:5},{h:4,t:21}], ballAfter:1, pf:{type:"none"} } },
  { key:"nap8", name:"Napoletana 8 h · same day",
    s:{ ddt:25,n:6,bw:250,h:60,salt:3,oil:0,sugar:0,flourW:"275",
        phases:[{h:2,t:22},{h:6,t:22}], ballAfter:1, pf:{type:"none"} } },
  { key:"poolish", name:"Poolish 16 h + 8 h",
    s:{ ddt:23,n:6,bw:250,h:65,salt:2.8,oil:0,sugar:0,flourW:"325",
        phases:[{h:2,t:21},{h:4,t:21},{h:2,t:21}], ballAfter:1,
        pf:{type:"poolish",share:30,hyd:100,h:16,t:19} } },
  { key:"biga", name:"Biga 18 h + 6 h",
    s:{ ddt:24,n:6,bw:260,h:65,salt:2.8,oil:0,sugar:0,flourW:"380",
        phases:[{h:2,t:21},{h:3,t:21},{h:1.5,t:21}], ballAfter:1,
        pf:{type:"biga",share:60,hyd:48,h:18,t:17} } },
  { key:"sour", name:"Sauerteig 24 h",
    s:{ ddt:24,n:6,bw:260,h:65,salt:2.8,oil:0,sugar:0,flourW:"325",
        phases:[{h:4,t:22},{h:16,t:6},{h:4,t:21}], ballAfter:1,
        pf:{type:"sour",hyd:100} } },
  { key:"ny", name:"New York 48 h",
    s:{ ddt:22,n:5,bw:290,h:63,salt:2.5,oil:2,sugar:1.5,flourW:"325",
        phases:[{h:1,t:21},{h:44,t:5},{h:3,t:21}], ballAfter:1, pf:{type:"none"} } },
  { key:"teglia", name:"Teglia / Blech 24 h",
    s:{ ddt:24,n:2,bw:800,h:75,salt:2.5,oil:2,sugar:0,flourW:"325",
        phases:[{h:3,t:21},{h:18,t:6},{h:4,t:22}], ballAfter:1, pf:{type:"none"} } }
];

/* ===================== Zustand ===================== */
const KEY = "backen_pizza";   /* _last = Plan und laufender Teig, _log = Protokoll, KEY = Rezepte */
function defaults(){
  const d = new Date(Date.now() + 26*3600e3);
  d.setMinutes(0,0,0); d.setHours(18);
  return Object.assign({
    bake: toLocal(d), ddt:23, container:"1", tflour:21, tkitchen:21,
    yeast:"fresh", scale:"0.1", tTom:85, tMoz:90,
    /* Ooni-Vorgabe aus dem Classic-Teig für den Halo Pro: 10 min bei 120 U/min,
       10 min Rast, 30 s bei 90 U/min. Am Core auf die nächstliegenden Rastungen
       gelegt: 3 Striche = 123 U/min, 1,5 Striche = 85 U/min. */
    mix:{ steps:[ {k:"mix",min:10,st:3}, {k:"rest",min:10}, {k:"mix",min:0.5,st:1.5} ] }
  }, JSON.parse(JSON.stringify(PRESETS[0].s)));
}
let S = defaults();
let STEPS = [], CALC = null, ausLink = false;
/* VIEW = welcher Tab offen ist (nicht gespeichert: beim Start Backen, falls ein Teig läuft).
   RUN = die Sicht auf den laufenden Teig, immer gerechnet, weil Küchenmodus und Timer sie brauchen.
   REPLAN = der aktuelle Umplanen-Vorschlag als Gärplan, den "Übernehmen" in S.run.plan schreibt. */
let VIEW = "plan", RUN = null, REPLAN = null;

function toLocal(d){
  const p = n => String(n).padStart(2,"0");
  return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes());
}
function encodeState(){
  /* Der Link teilt einen Plan. Ein laufender Teig mit fremder Startzeit hat darin nichts verloren. */
  const plan = Object.assign({}, S); delete plan.run;
  try { return btoa(unescape(encodeURIComponent(JSON.stringify(plan)))).replace(/=+$/,""); }
  catch(e){ return ""; }
}
function decodeState(str){
  try { return JSON.parse(decodeURIComponent(escape(atob(str)))); } catch(e){ return null; }
}
/* Kalibrierung wird NICHT angehäuft, sondern aus den letzten Bewertungen abgeleitet.
   Angehäuft war sie zu nervös: fünfmal "genau richtig" zählten nicht gegen einen
   einzelnen "zu jung", der die Hefe sofort um 15 % hob — etwa eine Backfensterbreite.
   Und ein gelöschter Fehlklick liess seine Korrektur trotzdem stehen.
   Abgeleitet zieht "genau richtig" den Wert aktiv Richtung 1,0, ein Ausreisser unter
   fünf wiegt ein Fünftel, und Löschen korrigiert automatisch mit. */
const CALSTEP = 1.15, CALN = 5, CALSCORE = { young:1, good:0, over:-1 };
let CAL = 1;
function calFromLog(log){
  const s = (log||[]).filter(e => e && CALSCORE[e.r] !== undefined).slice(-CALN);
  if(!s.length) return 1;
  const m = s.reduce((a,e) => a + CALSCORE[e.r], 0) / s.length;
  return clamp(Math.pow(CALSTEP, m), 0.5, 2);
}
function refreshCal(){ CAL = calFromLog(getLog()); }
function getCal(){ return CAL; }   /* gecacht: calc() ruft das oft */
function getLog(){ try{ return JSON.parse(localStorage.getItem(KEY+"_log")||"[]"); }catch(e){ return []; } }
/* Jeder Eintrag hat ein eigenes `ts`: daran führt die Cloud die Protokolle zweier Geräte zusammen. */
function setLog(l){
  l.forEach((e,i) => { if(e && !e.ts) e.ts = "0-"+String(i).padStart(3,"0")+"-"+Math.random().toString(36).slice(2,8); });
  try{ localStorage.setItem(KEY+"_log", JSON.stringify(l.slice(-20))); }catch(e){} refreshCal(); HU.geaendert(true);
}

/* Alles, was von außen kommt (Link, localStorage, Sicherung, Rezept), läuft hier durch. */
function sanitize(s){
  if(!Array.isArray(s.phases) || !s.phases.length) s.phases = [{h:2,t:21},{h:6,t:21}];
  s.phases = s.phases.map(p => ({ h: clamp(numOr(p && p.h, 2), 0, 120), t: clamp(numOr(p && p.t, 21), -5, 45) }));
  if(!s.pf || typeof s.pf !== "object" || !PF[s.pf.type]) s.pf = { type:"none" };
  if(s.pf.type === "poolish" || s.pf.type === "biga"){
    s.pf.phases = pfPhases(s.pf, PF[s.pf.type]);   /* macht aus altem h/t eine Phase */
    delete s.pf.h; delete s.pf.t;
  } else delete s.pf.phases;
  if(!s.mix || !Array.isArray(s.mix.steps) || !s.mix.steps.length) s.mix = defaults().mix;
  s.mix.steps = s.mix.steps.filter(st => st && typeof st === "object");
  if(!s.mix.steps.length) s.mix = defaults().mix;
  s.ballAfter = clamp(s.ballAfter|0, 0, s.phases.length-1);
  if(!YCONV[s.yeast]) s.yeast = "fresh";
  if(typeof s.yOv !== "number" || !isFinite(s.yOv) || s.yOv <= 0) delete s.yOv;
  delete s.mode;   /* alter Einfach/Experte-Schalter, gibt es nicht mehr */
  if(s.run && (!s.run.start || !s.run.plan || !Array.isArray(s.run.plan.phases))) delete s.run;
  if(s.run){
    /* Der eingefrorene Plan ist selbst ein Zustand und läuft durch dieselbe Prüfung. */
    const p = s.run.plan; delete p.run;
    s.run.plan = sanitize(Object.assign(defaults(), p));
    if(!s.run.id) s.run.id = String(s.run.plan.bake||"").replace(/\D/g,"");   /* Kalender-UIDs bleiben über Umplanen stabil */
    if(!s.run.bake0) s.run.bake0 = s.run.plan.bake;                              /* Backzeit beim Start, für die Planen-Warnung */
  }
  return s;
}
function boot(){
  refreshCal();   /* Kalibrierung steckt im Protokoll, nicht in einem eigenen Wert */
  const m = location.hash.match(/p=([A-Za-z0-9+/=_-]+)/);
  if(m){
    const s = decodeState(m[1]); if(s && s.phases){
      ausLink = true;                       /* laufender Teig bleibt, der Link bringt nur einen Plan */
      let alt = null; try { alt = JSON.parse(localStorage.getItem(KEY+"_last")||"null"); } catch(e){}
      delete s.run; S = Object.assign(defaults(), s); if(alt && alt.run) S.run = alt.run;
    }
    /* Hash sofort entfernen: ein Home-Bildschirm-Lesezeichen speichert die volle URL
       und würde sonst bei jedem Start diesen Plan statt des letzten Stands laden. */
    try { history.replaceState(null,"",location.pathname+location.search); } catch(e){}
  }
  else { try{ const s = JSON.parse(localStorage.getItem(KEY+"_last")||"null"); if(s && s.phases) S = Object.assign(defaults(), s); }catch(e){} }
  sanitize(S);
  /* Eine Backzeit, die für den gespeicherten Plan nicht mehr reicht, macht den
     Planen-Tab unbrauchbar: rote Warnung, Ablauf in der Vergangenheit. Beim Start
     nachziehen — ausser es ist noch die Zeit des laufenden Teigs, die dort absichtlich
     stehen bleibt (siehe run.bake0). Geprüft wird nicht "Backzeit vorbei", sondern
     "Plan müsste vor jetzt beginnen": Eine Backzeit heute Abend liegt zwar in der
     Zukunft, reicht für einen 27-h-Plan aber trotzdem nicht. */
  try {
    if(!(S.run && S.bake === S.run.bake0)) S.bake = backzeitNachziehen(S);
  } catch(e){}
}
let GEMERKT = "";
function persist(){
  const t = JSON.stringify(S); if(t === GEMERKT) return;
  const erst = !GEMERKT; GEMERKT = t;
  try { localStorage.setItem(KEY+"_last", t); } catch(e){}
  if(!erst) HU.geaendert();
}
function shareURL(){
  return location.origin + location.pathname + location.search + "#p=" + encodeState();
}

/* Frühestmögliche Backzeit für einen Plan: jetzt + Plandauer (Vorteig zählt mit),
   aufgerundet auf die nächste halbe Stunde. Beantwortet die Frage "wenn ich jetzt
   anfange, wann ist er fertig" — und genau die stellt sich beim Planen. */
function frueheste(st){
  const c = calc(st);
  const d = new Date(Date.now() + (c.totalH + (c.prefH||0))*3600e3);
  d.setSeconds(0,0);
  d.setMinutes(d.getMinutes() % 30 ? (d.getMinutes() < 30 ? 30 : 60) : d.getMinutes());
  return toLocal(d);
}
/* Backzeit nur nachziehen, wenn sie unbrauchbar geworden ist: in der Vergangenheit,
   oder der neue Plan müsste vor jetzt beginnen. Eine selbst gesetzte Zeit, die noch
   passt, bleibt stehen — sonst überschreibt jeder Vorlagenklick den Termin, auf den
   man plant. */
function backzeitNachziehen(st){
  const b = new Date(st.bake);
  if(isNaN(b)) return frueheste(st);
  const c = calc(st);
  const start = b.getTime() - (c.totalH + (c.prefH||0))*3600e3;
  return start < Date.now() ? frueheste(st) : st.bake;
}

/* ===================== Planvorschlag =====================
   Warum kein "Optimum": Der Reifegrad wächst monoton mit dem Kaltanteil, eine Suche
   nach dem Maximum liefert darum immer "so kalt wie möglich, so kurz warm wie
   erlaubt" — also nur die untere Schranke, die wir selbst gesetzt haben. Ehrlicher
   ist: Die Warmphase aus der Physik ableiten (der Teig muss aus der Kälte erst auf
   Temperatur kommen), den Rest kalt geben und die Alternativen mit ihren Kennzahlen
   danebenstellen, statt eine Zahl als "ideal" zu verkaufen.
=========================================================== */
/* Zeit, bis die Masse von der Kälte auf 2 K unter Küchentemperatur ist, plus eine
   Stunde, damit sie dort auch noch gärt und nicht nur ankommt. */
function warmBrauchtH(massG, containerF, tKalt, tWarm){
  const d0 = Math.max(tWarm - tKalt, 1);
  const t = tauH(massG, containerF) * Math.log(d0/2);
  return Math.max(2, Math.round((t + 1)*2)/2);
}
function planVorschlaege(H, tKalt){
  const tWarm = clamp(numOr(S.tkitchen, 21), 5, 40);
  const cf = +S.container || 1;
  const gesamt = (+S.n||1) * (+S.bw||250);
  const warmBall = warmBrauchtH(+S.bw||250, cf, tKalt, tWarm);
  const roh = [];
  const dazu = (name, phases, ballAfter, hinweis) => {
    if(phases.some(p => p.h < 0.5)) return;
    roh.push({ name, phases, ballAfter, hinweis });
  };
  /* 1) Standard: alles kalt, am Ende geballt und aufgewärmt. */
  dazu("Klumpen kalt, danach ballen", [{h:H-warmBall, t:tKalt},{h:warmBall, t:tWarm}], 1,
       "Der Standard. Der Klumpen kühlt langsam aus und gärt dabei nach, das spart Hefe. Am Backtag musst Du ballen.");
  /* 2) Kurze Stockgare warm vorweg — mehr Struktur, etwas weniger Reifegrad. */
  dazu("2 h Stockgare, dann kalt", [{h:2, t:tWarm},{h:H-2-warmBall, t:tKalt},{h:warmBall, t:tWarm}], 2,
       "Die warme Stockgare gibt dem Gluten mehr Struktur, kostet dafür Kaltzeit.");
  /* 3) Ballen schon vor der Kälte: kleine Ballen kühlen schnell aus und brauchen
        deutlich mehr Hefe — dafür sind sie am Backtag schneller auf Temperatur. */
  dazu("Ballen schon im Kühlschrank", [{h:H-warmBall, t:tKalt},{h:warmBall, t:tWarm}], 0,
       "Am Backtag nichts mehr zu tun. Kleine Ballen kühlen schnell aus — das hebt den Reifegrad, kostet aber deutlich mehr Hefe.");
  /* 4) Nur warm, wenn die Zeit kurz ist. */
  if(H <= 10) dazu("Durchgehend bei "+num(tWarm,0)+" °C", [{h:2, t:tWarm},{h:H-2, t:tWarm}], 1,
       "Ohne Kühlschrank. Schnell, aber am wenigsten Aroma.");
  return roh.map(v => {
    const st = Object.assign({}, S, { phases:v.phases, ballAfter:v.ballAfter });
    delete st.run; delete st.yOv;
    const c = calc(st);
    return Object.assign({}, v, { Rip:c.Rip, yG:c.yG, warm:v.phases[v.phases.length-1].h });
  });   /* KEIN Sortieren nach Reifegrad: der steigt fast zwangsläufig mit der Kälte
             und würde die hefehungrigste Variante nach oben schieben. Die Reihenfolge
             ist eine Empfehlung, die Zahlen daneben sind die Begründung. */
}

/* ===================== Rechnen ===================== */
function simulate(phases, ballAfter, total, bw, ddt, contF){
  const dt = 5/60;
  let T = clamp(ddt,-5,40), Eg = 0, Em = 0, EgBall = 0, EgBallWarm = 0;
  const track = [];
  let elapsed = 0;
  phases.forEach((p,i)=>{
    const isBall = i >= ballAfter;
    const tau = tauH(isBall ? bw : total, p.t < 15 ? contF : 1);
    const k = 1 - Math.exp(-dt/tau);
    const steps = Math.round(p.h/dt);
    for(let s=0;s<steps;s++){
      T += (p.t - T)*k;
      const g = rGas(T)*dt;
      Eg += g; Em += rMat(T)*dt;
      if(isBall){ EgBall += g; if(T > 16) EgBallWarm += g; }
      elapsed += dt;
      track.push({ x:elapsed, T:T, Eg:Eg, phase:i, ball:isBall });
    }
  });
  return { Eg, Em, EgBall, EgBallWarm, track, endT:T };
}

function calc(st){
  st = st || S;
  const n = clamp(+st.n||1,1,40), bw = clamp(+st.bw||250,80,1500);
  const total = n*bw;
  const h = +st.h||62, salt = +st.salt||0, oil = +st.oil||0, sugar = +st.sugar||0;
  const flour = total/(1 + (h+salt+oil+sugar)/100);
  const water = flour*h/100;

  const contF = +st.container||1;
  const phases = st.phases.map(p=>({ h: clamp(numOr(p.h,0),0,120), t: clamp(numOr(p.t,20),-5,45) }));
  const ballAfter = clamp(st.ballAfter|0, 0, phases.length-1);
  const sim = simulate(phases, ballAfter, total, bw, +st.ddt||23, contF);
  const totalH = phases.reduce((a,p)=>a+p.h,0);

  const corr = saltF(salt)*sugarF(sugar)*hydF(h);
  const Eeff = sim.Eg * corr;
  const cal = getCal();

  /* --- Vorteig --- */
  const pfType = (st.pf && st.pf.type) || "none";
  const pfDef = PF[pfType] || PF.none;
  const pf = { type:pfDef === PF.none ? "none" : pfType, name:pfDef.name };
  let mainFlour = flour, mainWater = water, EmatTotal = sim.Em, EgAll = sim.Eg;
  let yPctTotal = freshPct(Eeff) * cal;   /* Frischhefe in % des Gesamtmehls */
  let yPctMain = yPctTotal, pfYeastG = 0, pfCovered = 0;

  if(pf.type === "poolish" || pf.type === "biga"){
    pf.share = clamp(+st.pf.share || pfDef.share, 5, 100);
    pf.hyd = clamp(+st.pf.hyd || pfDef.hyd, 40, 120);
    pf.phases = pfPhases(st.pf, pfDef);
    pf.h = pf.phases.reduce((a,p) => a + p.h, 0);
    pf.t = pf.phases.reduce((m,p) => Math.max(m, p.t), -99);   /* wärmste Phase, für die Warnung */
    pf.flour = flour * pf.share/100;
    pf.water = pf.flour * pf.hyd/100;
    pf.Eg = pf.phases.reduce((a,p) => a + p.h*rGas(p.t), 0);
    pf.Em = pf.phases.reduce((a,p) => a + p.h*rMat(p.t), 0);
    pf.yPct = freshPct(pf.Eg) * cal * (pf.type === "biga" ? BIGA_F : 1);   /* % des Vorteigmehls */
    pf.yeastG = pf.flour * pf.yPct/100;
    pf.weight = pf.flour + pf.water + pf.yeastG;
    /* Der reife Vorteig bringt eine vermehrte Hefepopulation mit. */
    const growth = clamp(1 + pf.Eg/6, 1, 4);
    pfCovered = pf.yPct * (pf.share/100) * growth;   /* wirksam, in % des Gesamtmehls */
    yPctMain = Math.max(0, yPctTotal - pfCovered);
    mainFlour = flour - pf.flour;
    mainWater = water - pf.water;
    EmatTotal = sim.Em + pf.Em * (pf.share/100);
    EgAll = sim.Eg + pf.Eg * (pf.share/100);        /* Reifegrad: Vorteig in Zähler UND Nenner */
    pfYeastG = pf.yeastG;
  } else if(pf.type === "sour"){
    pf.hyd = clamp(+st.pf.hyd || 100, 50, 150);
    pf.pct = starterPct(Eeff) * cal;                 /* mehr Anstellgut = schneller */
    pf.weight = flour * pf.pct/100;
    pf.flour = pf.weight/(1 + pf.hyd/100);
    pf.water = pf.weight - pf.flour;
    mainFlour = flour - pf.flour;
    mainWater = water - pf.water;
    yPctMain = 0; yPctTotal = 0;
    EmatTotal = sim.Em * 1.15;                       /* Säuerung reift zusätzlich */
  }

  const yconv = YCONV[st.yeast] || 1;
  const yG = flour * (yPctMain * yconv)/100;
  const yPctShown = yPctMain * yconv;
  const pfYeastShown = pfYeastG * yconv;

  /* Eigene Hefemenge: weniger Hefe heißt, dasselbe Ziel erst bei mehr Gärleistung
     zu erreichen. yPct ~ E^-EXP, also E ~ yPct^(-1/EXP). Damit verschiebt sich das
     Backfenster mit — sonst wäre die eingetippte Zahl bloß Kosmetik. */
  const EXP = pf.type === "sour" ? 1.2 : 1.55;
  const yRec = pf.type === "sour" ? pf.weight : yG;          /* was das Modell vorschlägt */
  const yOv  = (typeof st.yOv === "number" && st.yOv > 0 && yRec > 0.0001) ? st.yOv : null;
  const yFac = yOv ? clamp(yOv/yRec, 0.1, 10) : 1;
  const Eziel = sim.Eg / Math.pow(yFac, 1/EXP);

  /* Backfenster, gemessen an Eziel statt am Planende */
  const rEnd = rGas(sim.endT);
  const zeitFuer = (E) => {
    for(const pt of sim.track){ if(pt.Eg >= E) return pt.x; }
    return Math.min(totalH + (E - sim.Eg)/Math.max(rEnd,0.02), totalH + 48);
  };
  const fertig = zeitFuer(Eziel);
  const early = zeitFuer(0.90*Eziel);
  /* Fenster schließt 13 % Gärleistung nach "fertig", aber höchstens 14 h danach:
     bei kalt endenden Plänen wäre es sonst absurd weit offen. */
  const late  = Math.min(zeitFuer(1.13*Eziel), fertig + 14);

  /* Reicht der Plan wegen einer eigenen Hefemenge nicht bis zur Backreife, wird
     er für die Einschätzung bis dahin verlängert — die letzte Phase läuft weiter.
     Sonst würden Stückgare und Warnungen einen Plan beschreiben, den niemand so
     backen wird. Die letzte Phase ist immer eine Ballenphase (ballAfter ≤ n-1). */
  let EgBallEff = sim.EgBall, EgBallWarmEff = sim.EgBallWarm, EgEff = sim.Eg;
  let EmEff = EmatTotal, EgAllEff = EgAll;
  let ballHeff = phases.slice(ballAfter).reduce((a,p)=>a+p.h,0);
  if(fertig > totalH + 0.05 && phases.length){
    const extraH = fertig - totalH;
    const ex = simulate([{ h:extraH, t:phases[phases.length-1].t }], 0, total, bw, sim.endT, contF);
    EgBallEff += ex.EgBall; EgBallWarmEff += ex.EgBallWarm; EgEff += ex.Eg;
    /* Auch der Reifegrad gehört mitgezogen: zusätzliche Warmzeit bringt Gas und
       Reifung etwa im Verhältnis 1, zieht die Kennzahl also Richtung 1,0. */
    EmEff += ex.Em; EgAllEff += ex.Eg;
    ballHeff += extraH;
  }

  return { n,bw,total,flour,water,h,salt,oil,sugar,
    saltG: flour*salt/100, oilG: flour*oil/100, sugarG: flour*sugar/100,
    mainFlour, mainWater, pf, pfCovered, yPctTotal, yPctMain, yPctShown, yG, pfYeastShown,
    Eg: sim.Eg, Em: EmEff, Eeff: EgEff*corr, EgBall: EgBallEff, EgBallWarm: EgBallWarmEff, endT: sim.endT,
    corr, cal, phases, ballAfter, totalH, track: sim.track,
    ballH: ballHeff,
    early, late, fertig, yRec, yOv, yFac, Eziel, Rip: EmEff/Math.max(EgAllEff,0.01),
    prefH: (pf.type==="poolish"||pf.type==="biga") ? pf.h : 0 };
}

/* ===================== Hinweise ===================== */
function messages(c, st, isRun){
  st = st || S;
  const out = [];
  const W = +st.flourW;
  const maxH = W>=380 ? 96 : W>=325 ? 72 : W>=275 ? 48 : 24;
  const realH = c.totalH + c.prefH;

  /* Rückwärtsplanung kann in der Vergangenheit landen: ein 48-h-Plan für morgen
     Abend müsste gestern begonnen haben. Im Backen-Tab ist ein Start in der
     Vergangenheit dagegen der Normalfall — und im Planen-Tab schweigt die Warnung,
     solange dort noch der Plan steht, der gerade läuft. */
  if(!isRun && st.bake && !(S.run && S.run.bake0 === st.bake)){
    const jetzt = Date.now();
    const startT = new Date(st.bake).getTime() - realH*3600e3;
    if(isFinite(startT) && startT < jetzt - 5*60e3){
      const nowD = new Date(jetzt);
      out.push(["bad","Dieser Plan hätte um "+fmtWhen(new Date(startT), nowD)+" beginnen müssen, das ist "+
        fmtH((jetzt-startT)/3600e3)+" her. Für diese Backzeit brauchst Du einen kürzeren Plan — "+
        "mit diesem hier wäre "+fmtWhen(new Date(jetzt + realH*3600e3), nowD)+" der früheste Backzeitpunkt."]);
    }
  }
  if(realH > maxH) out.push(["warn","Gesamtgare "+fmtH(realH)+" ist viel für dieses Mehl. Ab etwa "+maxH+" h wird der Teig schlapp und reißt beim Öffnen. Stärkeres Mehl oder kürzer planen."]);
  if(c.EgBallWarm < 0.8) out.push(["bad","Warme Stückgare sehr kurz. Die Ballen sind noch straff und ziehen sich beim Öffnen zurück — nach dem Kühlschrank brauchen sie 2–3 h bei Raumtemperatur."]);
  else if(c.EgBallWarm > 9) out.push(["bad","Warme Stückgare sehr lang. Die Ballen laufen wahrscheinlich breit und reißen beim Öffnen. Später ballen oder die letzte Warmphase kürzen."]);
  else if(c.EgBallWarm > 7.5) out.push(["warn","Warme Stückgare am oberen Rand. Ab etwa zwei Stunden vor dem Backen regelmäßig anschauen."]);
  if(c.EgBall > 16) out.push(["warn","Sehr lange Stückgare insgesamt. Ballen in der Box im Auge behalten, sie können zusammenwachsen und breitlaufen."]);

  c.phases.forEach((p,i)=>{
    if(p.t > 30) out.push(["bad","Phase "+(i+1)+" bei "+p.t+" °C: sehr kurzes Zeitfenster, das Modell wird hier unzuverlässig."]);
    else if(p.t > 27) out.push(["warn","Phase "+(i+1)+" bei "+p.t+" °C ist warm — der Teig verzeiht wenig, häufiger prüfen."]);
    if(p.t < 2) out.push(["warn","Phase "+(i+1)+" bei "+p.t+" °C: nahezu keine Gärung mehr, die Schätzung ist dort sehr unsicher."]);
    if(p.t < 12){
      const tau = tauH(i >= c.ballAfter ? c.bw : c.total, +st.container||1);
      if(p.h < tau*1.2) out.push(["warn","Phase "+(i+1)+": "+fmtH(p.h)+" reichen nicht, damit "+(i>=c.ballAfter?"die Ballen":"der Teig")+" wirklich auf "+p.t+" °C herunterkommen (Zeitkonstante etwa "+fmtH(tau)+"). Es gärt weiter, als die Temperaturangabe vermuten lässt — genau das steckt in der Hefemenge drin."]);
    }
  });
  if(c.h > 75) out.push(["warn","Hydration "+c.h+" % ist hoch. Braucht starkes Mehl und geübte Hände beim Öffnen."]);
  if(c.salt > 3.2) out.push(["warn","Salz "+c.salt+" % liegt über dem üblichen Bereich von 2–3 %."]);
  if(c.salt < 1.5) out.push(["warn","Salz "+c.salt+" % ist wenig — der Teig gärt schneller als geplant und schmeckt flach."]);
  if(c.Rip > 1.55) out.push(["info","Sehr weit gereift im Verhältnis zur Gasbildung. Aromatisch, aber der Kleber baut ab: der Teig wird weich und schwer zu handhaben."]);
  if(c.ballAfter === 0) out.push(["info","Sofort nach dem Kneten ballen — ohne Stockgare fehlt dem Teig Struktur. Üblich sind mindestens 1–2 h im Stück."]);

  if(c.mainWater < 0) out.push(["bad","Der Vorteig enthält mehr Wasser, als das Rezept insgesamt hat. Vorteig-Anteil senken oder Hydration erhöhen."]);
  else if(c.mainWater < c.mainFlour*0.35) out.push(["warn","Für den Hauptteig bleibt sehr wenig Wasser übrig. Das lässt sich kaum noch vermischen — Vorteig-Anteil senken."]);
  if(c.pf.type === "biga" && W < 325) out.push(["warn","Biga verlangt ein starkes Mehl. Mit diesem Mehl wird der Teig nach 18 h Vorteig plus Hauptgare wahrscheinlich zu weich."]);
  if(c.pf.type === "biga" && c.pf.t > 20) out.push(["warn","Biga bei "+c.pf.t+" °C ist warm. Klassisch sind 16–18 °C; wärmer wird sie schnell sauer statt aromatisch."]);
  if((c.pf.type==="poolish"||c.pf.type==="biga") && c.yPctMain <= 0.0005)
    out.push(["good","Der Vorteig trägt den ganzen Teig — im Hauptteig ist keine zusätzliche Hefe nötig."]);
  if(c.yOv && c.fertig > c.totalH + 0.75)
    out.push(["info","Mit Deiner Menge ("+num(c.yFac,2)+"×) reicht der Gärplan nicht bis zur Backreife. "+
      "Die Einschätzung rechnet deshalb mit "+fmtH(c.fertig-c.totalH)+" mehr in der letzten Phase — "+
      "entweder später backen oder die Phase im Gärplan verlängern."]);
  if(c.yOv && c.fertig < c.totalH - 0.75){
    const ueber = c.Eg/Math.max(c.Eziel,0.01);
    out.push([ueber > 1.6 ? "bad" : "warn",
      "Du nimmst mehr "+(c.pf.type==="sour"?"Anstellgut":"Hefe")+" als vorgeschlagen ("+num(c.yFac,2)+"×). "+
      "Der Teig ist dadurch rund "+fmtH(c.totalH-c.fertig)+" vor der geplanten Backzeit fertig und gärt bis dahin weiter — "+
      "er bekommt am Ende das "+num(ueber,1)+"-fache der nötigen Gärleistung."+
      (ueber > 1.6 ? " In der Größenordnung ist der Teig zur Backzeit hinüber, nicht nur etwas weit." : "")]);
  }
  if(c.cal !== 1) out.push(["info","Deine Kalibrierung aus dem Backprotokoll ist aktiv: Hefemenge × "+c.cal.toFixed(2).replace(".",",")+"."]);
  return out;
}

/* ===================== Formate ===================== */
const $ = id => ROOT.querySelector("#"+id);
const WD = ["So","Mo","Di","Mi","Do","Fr","Sa"];
function fmtG(v){
  if(v >= 100) return Math.round(v)+" g";
  if(v >= 10) return (Math.round(v*10)/10).toFixed(1).replace(".",",")+" g";
  return (Math.round(v*100)/100).toFixed(2).replace(".",",")+" g";
}
function fmtH(v){
  const tm = Math.round(v*60), h = Math.floor(tm/60), m = tm - 60*h;
  if(m === 0) return h+" h";
  if(h === 0) return m+" min";
  return h+" h "+m+" min";
}
function fmtClock(d){ const p = n => String(n).padStart(2,"0"); return p(d.getHours())+":"+p(d.getMinutes()); }
function fmtWhen(d, ref){
  return (d.toDateString() === ref.toDateString() ? "" : WD[d.getDay()]+" ")+fmtClock(d);
}
function num(v,dec){ return v.toFixed(dec===undefined?1:dec).replace(".",","); }
function pct(v){ return (v < 0.1 ? v.toFixed(3) : v.toFixed(2)).replace(".",",")+" %"; }
function tempColor(t){
  if(t <= 8) return "#2f6ea8";
  if(t <= 14) return "#3f7fa8";
  if(t <= 18) return "#6b7a5e";
  if(t <= 23) return "#8a7a3a";
  if(t <= 27) return "#a8712f";
  return "#a8462f";
}
function esc(s){ return String(s).replace(/[&<>"']/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m])); }
function kv(a,b){ return '<div class="kv"><span>'+a+'</span><span>'+b+'</span></div>'; }
function focusIn(el){ return !!el && el.contains(document.activeElement) && document.activeElement !== el; }
function typing(){ const a = document.activeElement; return !!a && (a.tagName === "INPUT" || a.tagName === "SELECT" || a.tagName === "TEXTAREA"); }

/* ===================== Ablauf bauen =====================
   st = der Zustand, aus dem gerechnet wird (S oder S.run.plan); run = der
   laufende Teig, falls der Ablauf ihn beschreibt. */
function buildSteps(c, bake, st, run){
  st = st || S;
  const start = new Date(bake.getTime() - c.totalH*3600e3);
  const steps = [];
  const tw = waterTemp(st);

  if(c.pf.type === "poolish" || c.pf.type === "biga"){
    const pfStart = new Date(start.getTime() - c.pf.h*3600e3);
    const p0 = c.pf.phases[0];
    steps.push({ t:pfStart, pf:true,
      title:c.pf.name+" ansetzen — "+fmtG(c.pf.flour)+" Mehl, "+fmtG(c.pf.water)+" Wasser, "+fmtG(c.pf.yeastG)+" Hefe",
      sub:num(p0.h,1)+" h bei "+num(p0.t,0)+" °C · "+(c.pf.type==="biga"
        ? "nur grob vermengen, es bleibt krümelig"
        : "glatt verrühren, Konsistenz wie Pfannkuchenteig") });
    /* Jede weitere Vorteigphase wird ein eigener Schritt — sonst steht der Wechsel
       in den Kühlschrank nirgends, und genau dafür gibt es die Phasen. */
    let tPf = pfStart.getTime() + p0.h*3600e3;
    for(let i = 1; i < c.pf.phases.length; i++){
      const ph = c.pf.phases[i], vor = c.pf.phases[i-1];
      steps.push({ t:new Date(tPf), pf:true,
        title:c.pf.name+(ph.t < vor.t - 0.5 ? " in den Kühlschrank"
                       : ph.t > vor.t + 0.5 ? " herausnehmen" : " steht weiter"),
        sub:num(ph.h,1)+" h bei "+num(ph.t,0)+" °C" });
      tPf += ph.h*3600e3;
    }
    steps.push({ t:start, pf:true, title:c.pf.name+" ist reif",
      sub:c.pf.type==="biga"
        ? "riecht süßlich-hefig, hat sichtbar Volumen, zieht Fäden beim Auseinanderbrechen"
        : "Oberfläche blubbert und wölbt sich — jetzt verwenden, bevor sie in der Mitte einfällt" });
  }
  if(c.pf.type === "sour"){
    steps.push({ t:new Date(start.getTime() - 10*3600e3), pf:true,
      title:"Anstellgut füttern — "+fmtG(c.pf.weight)+" werden gebraucht",
      sub:"8–12 h vorher, damit es beim Ansetzen auf dem Höhepunkt ist" });
  }

  steps.push({ t:start, knead:true,
    title: c.pf.type==="none" ? "Wasser, Salz und Hefe verrühren, Mehl zugeben, kneten"
                              : "Hauptteig kneten: "+c.pf.name+", Wasser, Salz und Mehl",
    sub:MIXNAME+": "+mixSummary(st)+" · "+
        "Zielteigtemperatur "+num(+st.ddt,1)+" °C · Schüttwasser ≈ "+Math.round(tw)+" °C"+
        "<br>Reißt der Teig im Fenstertest, erst 15 min ruhen lassen statt weiterzukneten — der Kleber entspannt sich von allein." });

  let t = new Date(start.getTime());
  c.phases.forEach((p,i)=>{
    if(i === c.ballAfter){
      steps.push({ t:new Date(t), title:"In "+c.n+" Ballen à "+Math.round(c.bw)+" g teilen und rundschleifen",
        sub:"Ab hier Stückgare — ein Ballen kühlt und erwärmt sich rund dreimal schneller als der ganze Teig." });
    }
    const kind = i >= c.ballAfter ? "Stückgare" : "Stockgare";
    const place = p.t <= 10 ? "in den Kühlschrank ("+num(p.t,0)+" °C)"
                : p.t <= 16 ? "kühl stellen ("+num(p.t,0)+" °C)"
                : "bei "+num(p.t,0)+" °C stehen lassen";
    const from = new Date(t);
    t = new Date(t.getTime() + p.h*3600e3);
    /* Nur bei langer WARMER Stockgare: die erste Phase muss warm sein und über 2 h laufen.
       Früher zählte die ganze Stockgare bis zum Ballen, also bei kalter Stockgare auch den
       Kühlschrank, und der Hinweis kam schon bei 2 h warm. Er ist optional: ein Spiralkneter
       ersetzt das Falten meistens, und die Kälte entspannt den Kleber ohnehin. */
    const falten = (i === 0 && c.ballAfter > 0 && p.h > 2 && p.t > 16)
      ? " · optional: in der ersten Stunde zweimal dehnen und falten, das gibt dem Teig Struktur. Mit Spiralkneter oft verzichtbar" : "";
    steps.push({ t:from, title:kind+" "+fmtH(p.h)+" — "+place, sub:"bis "+fmtWhen(t, start)+falten });
  });

  const earlyD = new Date(start.getTime() + c.early*3600e3);
  const lateD  = new Date(start.getTime() + c.late*3600e3);
  steps.push({ t:bake, title:"Backen",
    sub:"Fenster "+fmtWhen(earlyD,start)+" – "+fmtWhen(lateD,start)+" · davor Ofen und Stein auf Temperatur bringen" });
  return steps;
}
/* Knetwärme aus dem Programm: Ein Spiralkneter trägt Wärme proportional zu
   Dauer und Drehzahl ein. Kalibriert auf Oonis Standardprogramm (10 min bei
   123 U/min) = rund 6 °C, was dem üblichen Wert für einen Spiralkneter
   entspricht. Rastphasen zählen nicht mit. Eine Faustformel, keine Messung —
   wer die Teigtemperatur nach dem Kneten misst und daneben liegt, korrigiert
   die Zielteigtemperatur oder das Schüttwasser entsprechend. */
function knetWaerme(st){
  st = st || S;
  const work = (st.mix ? st.mix.steps : []).reduce((a,x)=>
    a + (x.k === "rest" ? 0 : (+x.min||0)*(+x.rpm||0)), 0);
  return clamp(1 + work/250, 1, 12);
}
function waterTemp(st){
  st = st || S;
  return clamp(3*(+st.ddt) - (+st.tflour) - (+st.tkitchen) - knetWaerme(st), -5, 60);
}

/* ===================== Render =====================
   Zwei Sichten, eine DOM. Die Planen-Karten hängen immer an S; die geteilten
   Karten (Verlauf, Zutaten, Ablauf, Einschätzung) rechnen je nach Sicht aus S
   oder aus dem eingefrorenen Plan des laufenden Teigs (S.run.plan) und hängen
   die Zeiten an die Backzeit bzw. an die echte Knetzeit.
====================================================== */
function planView(c){
  const bake = new Date(S.bake || Date.now());
  const start = new Date(bake.getTime() - c.totalH*3600e3);
  return { c, st:S, run:null, bake, start, bakeShown:bake, versatz:0, steps: buildSteps(c, bake, S, null) };
}
/* Läuft der Teig, hängt die ANZEIGE am echten Knetzeitpunkt: Das Rezept bleibt das
   Rezept (24 h geplant sind 24 h im Ablauf), es verschiebt sich nur als Ganzes.
   Die Alternative — pünktlich backen und die Differenz in der Kühlphase auffangen —
   steht in der Umplanen-Karte. Die Entscheidung gehört dem Nutzer: sie hängt daran,
   ob um 19:00 Gäste am Tisch sitzen. */
function runView(run){
  const st = run.plan, c = calc(st);
  const bake = new Date(st.bake || Date.now());
  const planStart = new Date(bake.getTime() - c.totalH*3600e3);
  const rs = new Date(run.start);
  const start = isNaN(rs) ? planStart : rs;
  const versatz = (start - planStart)/3600e3;
  const bakeShown = new Date(bake.getTime() + versatz*3600e3);
  return { c, st, run, bake, start, bakeShown, versatz, steps: buildSteps(c, bakeShown, st, run) };
}

function render(){
  mixNormalize();
  const run = S.run || null;
  if(VIEW !== "run") VIEW = "plan";
  ROOT.dataset.run = run ? "1" : "0";
  const now = new Date();

  const cP = calc(S);
  renderPlanCards(cP);

  /* Der laufende Teig wird immer gerechnet, egal welcher Tab offen ist:
     Küchenmodus und 30-s-Timer brauchen ihn. */
  RUN = run ? runView(run) : null;

  const isRun = VIEW === "run";
  if(isRun && !run){
    STEPS = []; CALC = null;
    renderLog(); persist(); HU.malen(); return;
  }
  const v = isRun ? RUN : planView(cP);
  const c = v.c, st = v.st, bake = v.bake, start = v.start, bakeShown = v.bakeShown, versatz = v.versatz;
  STEPS = v.steps; CALC = c;

  drawTimeline(c, start, now);
  renderIngredients(c, st, isRun);
  if(isRun) renderYOvUsed(c); else renderYOv(cP, bakeShown);

  /* --- Ablauf --- */
  const ref = STEPS[0].t;
  const nowMs = now.getTime();
  HU.liste($("steps"), STEPS.map((s,i)=>{
    const next = STEPS[i+1];
    const isNow = isRun && nowMs >= s.t.getTime() && (!next || nowMs < next.t.getTime()) &&
                  nowMs >= ref.getTime() && nowMs <= bakeShown.getTime()+3600e3;
    const knead = !s.knead || !isRun ? "" : '<small class="sg">Geknetet '+fmtWhen(start, ref)+' — ab hier rechnet die App mit der echten Uhrzeit. '+
        'Stimmt sie nicht, unter „Backzeit ändern“ korrigieren.</small>';
    return { k: isNow ? "now" : isRun && next && nowMs >= next.t.getTime() ? "done" : "",
             zeit: WD[s.t.getDay()]+" "+fmtClock(s.t), titel: s.title, text: (s.sub||"")+knead };
  }));
  $("shiftNote").innerHTML = (!isRun || Math.abs(versatz) < 0.25) ? "" :
    '<div class="msg warn"><span class="ic">▲</span><span>'+
    'Du hast <b>'+fmtH(Math.abs(versatz))+(versatz > 0 ? " später" : " früher")+'</b> geknetet als geplant. '+
    'Der Ablauf zeigt das Rezept unverändert, nur um '+fmtH(Math.abs(versatz))+' verschoben — fertig wärst Du damit '+
    'um <b>'+fmtWhen(bakeShown, ref)+'</b> statt um '+fmtWhen(bake, ref)+'.<br>'+
    'Willst Du bei <b>'+fmtWhen(bake, ref)+'</b> bleiben, steht in <b>Backzeit ändern</b>, wie Du die '+
    fmtH(Math.abs(versatz))+' in der Kühlphase auffängst.</span></div>';


  /* --- Einschätzung --- */
  const msgs = messages(c, st, isRun);
  $("msgs").innerHTML = msgs.length
    ? msgs.map(m => '<div class="msg '+m[0]+'"><span class="ic">'+
        (m[0]==="bad"?"●":m[0]==="warn"?"▲":m[0]==="good"?"✓":"·")+'</span><span>'+m[1]+'</span></div>').join("")
    : '<div class="msg info"><span class="ic">✓</span><span>Plan sieht stimmig aus. Trotzdem gilt: am Teig entscheiden, nicht an der Uhr.</span></div>';

  const ripLabel = c.Rip < 0.95 ? "jung · wenig Aroma, straff"
    : c.Rip < 1.15 ? "ausgewogen"
    : c.Rip < 1.35 ? "aromatisch · typisch kalte Führung"
    : c.Rip < 1.55 ? "weit gereift · weich, sehr aromatisch"
    : "sehr weit · Kleberabbau wahrscheinlich";
  const verl = c.fertig > c.totalH + 0.05 ? c.fertig - c.totalH : 0;
  const fertigD = new Date(start.getTime() + c.fertig*3600e3);
  $("indices").innerHTML =
    kv("Gesamtgare", fmtH(c.totalH + verl) + (verl ? " (Plan "+fmtH(c.totalH)+" + "+fmtH(verl)+")" : "") +
       (c.prefH ? " + "+fmtH(c.prefH)+" Vorteig" : "")) +
    (c.yOv ? kv("Backbereit", fmtWhen(fertigD, start) + (verl ? " · "+fmtH(verl)+" nach Plan" :
       (c.fertig < c.totalH - 0.05 ? " · "+fmtH(c.totalH-c.fertig)+" vor Plan" : " · wie geplant"))) : "") +
    kv("davon Stückgare", fmtH(c.ballH)) +
    kv("Gärleistung gesamt", num(c.Eeff)+" Std. bei 21 °C" +
       (c.fertig < c.totalH - 0.05 ? " · nötig wären "+num(c.Eziel*c.corr) : "")) +
    kv("davon in den Ballen", num(c.EgBall)+" Std. · warm "+num(c.EgBallWarm)) +
    ((c.pf.type==="poolish"||c.pf.type==="biga")
      ? kv("Vorteig deckt", pct(c.pfCovered)+" von "+pct(c.yPctTotal)) : "") +
    kv("Reifegrad", num(c.Rip,2)+" × — "+ripLabel) +
    '<div class="meter"><div style="width:'+clamp((c.Rip-0.8)/0.8*100,3,100)+'%"></div></div>';
  $("ripeNote").innerHTML = "„Gärleistung“ rechnet jede Phase auf Stunden bei 21 °C um — damit sind unterschiedliche Pläne vergleichbar. "+
    "Der <b>Reifegrad</b> ist eine Kennzahl ohne Einheit: das Verhältnis von Teigreifung zu Gasbildung. Werte über 1,3 bekommt man nur über längere kalte Phasen, "+
    "dort arbeiten die Enzyme relativ zur Hefe weiter. Eine reine Raumtemperaturgare bleibt auch nach 24 h bei etwa 1,0, ein Vorteig verschiebt sie kaum. "+
    "Die Skala ist eine Tendenzanzeige, keine Messgröße. Von der <b>Hefemenge</b> hängt sie nicht ab: mehr Hefe "+
    "beschleunigt Gasbildung und Reifung im selben Maß, das Verhältnis bleibt. Was sie verschiebt, sind Temperatur "+
    "und Dauer der Phasen.";

  if(isRun){ renderStatus(v, now); renderReplan(v); }
  renderLog();
  persist();
  HU.malen();
}

/* Alles, was nur im Planen-Tab steht und an S hängt. */
function renderPlanCards(c){
  /* Ein fokussiertes Feld bekommt keinen Wert zugewiesen — sonst wird "6" beim Tippen
     von "62" überschrieben und ein geleertes Feld springt auf 0. */
  ["n","bw","h","salt","oil","sugar","yeast","flourW","scale","bake","ddt","container","tflour","tkitchen","tTom","tMoz"]
    .forEach(id => { const el = $(id); if(el !== document.activeElement) el.value = S[id]; });
  $("bwHint").textContent = c.bw <= 500 ? "≈ " + Math.round(2*Math.sqrt(c.bw/0.42/Math.PI)) + " cm" : "";

  $("presets").innerHTML = PRESETS.map(p =>
    '<button class="chip'+(p.key===vorlageKey()?" on":"")+'" data-preset="'+p.key+'">'+p.name+'</button>').join("");

  /* --- Vorteig --- */
  $("pfChips").innerHTML = Object.keys(PF).map(k =>
    '<button class="chip'+(c.pf.type===k?" on":"")+'" data-pf="'+k+'">'+PF[k].name+'</button>').join("");
  if(focusIn($("pfFields")) && typing()){
    /* Es wird getippt: nicht neu bauen, sonst verliert das Feld den Fokus.
       Der Zusatz typing() ist nötig, seit Knöpfe im Kasten sitzen — sonst gilt der
       geklickte "+ Phase"-Knopf als Bearbeitung und die neue Zeile erscheint nicht. */
  } else if(c.pf.type === "poolish" || c.pf.type === "biga"){
    $("pfFields").innerHTML = '<div class="fields">'+
      '<label class="f"><span class="lab">Anteil am Mehl %</span><input type="number" inputmode="decimal" id="pfShare" min="5" max="100" step="5" value="'+c.pf.share+'"></label>'+
      '<label class="f"><span class="lab">Hydration %</span><input type="number" inputmode="decimal" id="pfHyd" min="40" max="120" step="1" value="'+c.pf.hyd+'"'+(c.pf.type==="poolish"?" disabled":"")+'></label>'+
      '</div>'+
      '<div class="note" style="margin:12px 0 6px">Reifung: eine Phase oder mehrere — etwa erst Raumtemperatur, dann Kühlschrank.</div>'+
      c.pf.phases.map((ph,i) =>
        '<div class="phase" data-pfi="'+i+'">'+
          '<div class="pname"><span class="dot" style="background:'+tempColor(ph.t)+'"></span>'+
            '<span>'+(ph.t<=10?"Kühlschrank":ph.t<=16?"Kühl":"Raum")+'</span></div>'+
          '<label class="f"><span class="lab">Stunden</span><input type="number" inputmode="decimal" class="pfph" data-k="h" min="0" max="48" step="0.5" value="'+ph.h+'"></label>'+
          '<label class="f"><span class="lab">°C</span><input type="number" inputmode="decimal" class="pfph" data-k="t" min="-5" max="32" step="0.5" value="'+ph.t+'"></label>'+
          '<button class="xbtn" data-pfdel="'+i+'"'+(c.pf.phases.length<2?" disabled":"")+'>✕</button>'+
        '</div>').join("")+
      (c.pf.phases.length < 4 ? '<button class="addbtn" id="addPfPhase">Phase hinzufügen</button>' : '')+
      '<div class="note" style="margin-top:6px">Gesamt '+fmtH(c.pf.h)+'.</div>';
  } else if(c.pf.type === "sour"){
    $("pfFields").innerHTML = '<div class="fields">'+
      '<label class="f"><span class="lab">Hydration Anstellgut %</span><input type="number" inputmode="decimal" id="pfHyd" min="50" max="150" step="5" value="'+c.pf.hyd+'"></label>'+
      '<label class="f v"><span class="lab">Berechnete Menge</span><input type="text" value="'+fmtG(c.pf.weight)+" · "+num(c.pf.pct,0)+' % vom Mehl" disabled></label>'+
      '</div>';
  } else $("pfFields").innerHTML = "";
  $("pfInfo").innerHTML = PF[c.pf.type].tip
    ? '<div class="msg info" style="margin-top:12px"><span class="ic">·</span><span>'+PF[c.pf.type].tip+'</span></div>'
    : '<div class="note" style="margin-top:12px">Ohne Vorteig. Poolish ist der einfachere Einstieg, Biga gibt mehr Aroma und Struktur, will aber starkes Mehl und kühle Reifung.</div>';

  /* --- Phasen --- */
  const phaseLabel = p => p.t <= 10 ? "Kühlschrank" : p.t <= 16 ? "Kühl" : "Raum";
  if(focusIn($("phases")) && $("phases").children.length === c.phases.length){
    /* Tippen läuft: nur Beschriftung und Farbpunkt nachziehen, Inputs stehen lassen. */
    c.phases.forEach((p,i)=>{
      const row = $("phases").children[i];
      row.querySelector(".dot").style.background = tempColor(p.t);
      row.querySelector(".pname > span:nth-child(2)").textContent = phaseLabel(p);
      row.querySelector(".ptag").textContent = i>=c.ballAfter ? "Stückgare" : "Stockgare";
    });
  } else
  $("phases").innerHTML = c.phases.map((p,i)=>{
    const label = phaseLabel(p);
    return '<div class="phase" data-i="'+i+'">'+
      '<div class="pname"><span class="dot" style="background:'+tempColor(p.t)+'"></span>'+
        '<span>'+label+'</span><span class="ptag">'+(i>=c.ballAfter?"Stückgare":"Stockgare")+'</span></div>'+
      '<label class="f"><span class="lab">Stunden</span><input type="number" inputmode="decimal" class="ph" data-k="h" min="0" max="120" step="0.25" value="'+p.h+'"></label>'+
      '<label class="f"><span class="lab">°C</span><input type="number" inputmode="decimal" class="ph" data-k="t" min="-5" max="45" step="0.5" value="'+p.t+'"></label>'+
      '<button class="xbtn" data-del="'+i+'"'+(c.phases.length<2?" disabled":"")+'>✕</button>'+
    '</div>';
  }).join("");
  $("ballChips").innerHTML = c.phases.map((p,i)=>
    '<button class="chip'+(c.ballAfter===i?" on":"")+'" data-ball="'+i+'">'+
      (i===0 ? "sofort nach dem Kneten" : "nach Phase "+i)+'</button>').join("");

  /* --- Belag / Einkauf --- */
  const row = (a,b,p) => '<tr><td>'+a+'</td><td class="n">'+b+'</td><td class="p">'+(p||"")+'</td></tr>';
  const tom = (+S.tTom||0)*c.n, moz = (+S.tMoz||0)*c.n;
  $("shop").innerHTML =
    '<tr class="sec"><td colspan="3">Teig</td></tr>'+
    row("Mehl gesamt", fmtG(c.flour), "")+
    row("Wasser gesamt", fmtG(c.water), "")+
    row("Salz", fmtG(c.saltG), "")+
    (c.pf.type==="sour" ? row("Anstellgut", fmtG(c.pf.weight), "")
      : row(YNAME[S.yeast], fmtG(c.yG + c.pfYeastShown), ""))+
    (c.oil>0?row("Öl", fmtG(c.oilG), ""):"")+
    (c.sugar>0?row("Zucker", fmtG(c.sugarG), ""):"")+
    '<tr class="sec"><td colspan="3">Belag für '+c.n+'</td></tr>'+
    row("Passierte Tomaten", fmtG(tom), num(+S.tTom||0,0)+" g")+
    row("Mozzarella", fmtG(moz), num(+S.tMoz||0,0)+" g")+
    row("Olivenöl", fmtG(5*c.n), "5 g")+
    row("Parmesan", fmtG(5*c.n), "5 g")+
    row("Basilikum", c.n*2+" Blätter", "");

  renderGen();
  renderMix();
  renderSaved();
}

/* Zutatentabelle und Hinweise darunter — in beiden Sichten, aus dem jeweiligen Zustand. */
function renderIngredients(c, st, isRun){
  const hasPf = c.pf.type !== "none";
  const yn = YNAME[st.yeast] || YNAME.fresh, yconv = YCONV[st.yeast] || 1;
  let rows = "";
  const row = (a,b,p,cls) => '<tr'+(cls?' class="'+cls+'"':'')+'><td>'+a+'</td><td class="n">'+b+'</td><td class="p">'+(p||"")+'</td></tr>';
  if(c.pf.type === "poolish" || c.pf.type === "biga"){
    rows += '<tr class="sec"><td colspan="3">'+c.pf.name+" · "+num(c.pf.share,0)+' % des Mehls</td></tr>';
    rows += row("Mehl", fmtG(c.pf.flour), "");
    rows += row("Wasser", fmtG(c.pf.water), num(c.pf.hyd,0)+" %");
    rows += row(yn, fmtG(c.pfYeastShown), pct(c.pf.yPct*yconv));
    rows += '<tr class="sec"><td colspan="3">Hauptteig</td></tr>';
    rows += row("Mehl", fmtG(c.mainFlour), "");
    rows += row("Wasser", fmtG(c.mainWater), "");
    rows += row(c.pf.name, fmtG(c.pf.weight), "");
  } else if(c.pf.type === "sour"){
    rows += row("Mehl", fmtG(c.mainFlour), "");
    rows += row("Wasser", fmtG(c.mainWater), "");
    rows += row("Anstellgut", fmtG(c.pf.weight), num(c.pf.pct,0)+" %");
  } else {
    rows += row("Mehl", fmtG(c.flour), "100 %");
    rows += row("Wasser", fmtG(c.water), num(c.h,1)+" %");
  }
  rows += row("Salz", fmtG(c.saltG), num(c.salt,1)+" %");
  if(c.sugar > 0) rows += row("Zucker", fmtG(c.sugarG), num(c.sugar,1)+" %");
  if(c.oil > 0) rows += row("Öl", fmtG(c.oilG), num(c.oil,1)+" %");
  if(c.pf.type !== "sour"){
    rows += row(yn+(hasPf?" (Hauptteig)":""), c.yG < 0.005 ? "—" : fmtG(c.yG), c.yG < 0.005 ? "" : pct(c.yPctShown));
  }
  const lo = c.yG*0.5, hi = c.yG*1.5;
  if(c.pf.type === "sour"){
    rows += '<tr><td class="sub" colspan="3">Anstellgut-Erwartungsbereich '+fmtG(c.pf.weight*0.5)+' – '+fmtG(c.pf.weight*1.5)+
      '. Sauerteig ist deutlich schwerer vorherzusagen als Hefe — plane Puffer ein.</td></tr>';
  } else if(c.yG >= 0.005){
    rows += '<tr><td class="sub" colspan="3">Hefe-Erwartungsbereich '+fmtG(lo)+' – '+fmtG(hi)+
      '. Der Wert oben ist der Startpunkt, nicht die Wahrheit.</td></tr>';
  }
  $("ing").innerHTML = rows;

  const tw = waterTemp(st);
  const sc = +st.scale || 0.1;
  let note = isRun ? "" : '<div class="msg info" style="margin-top:10px"><span class="ic">·</span><span>'+
    'Schüttwasser mit etwa <b>'+Math.round(tw)+' °C</b> ansetzen, damit der Teig bei '+num(+st.ddt,1)+' °C aus der Maschine kommt.'+
    (tw < 6 ? ' Das heißt in der Praxis: kaltes Wasser mit ein paar Eiswürfeln.' : '')+
    (tw > 38 ? ' So warm ist ungewöhnlich — prüf mal Mehl- und Küchentemperatur.' : '')+'</span></div>';
  const smallest = Math.min.apply(null, [c.yG, c.pfYeastShown].filter(v => v > 0.0001).concat([99]));
  if(!isRun && smallest < sc*3 && smallest < 99){
    note += '<div class="msg warn"><span class="ic">▲</span><span>'+fmtG(smallest)+
      ' ist für eine '+String(sc).replace(".",",")+'-g-Waage zu wenig. Löse <b>1 g Hefe in 20 ml Wasser</b> und nimm davon <b>'+
      Math.round(smallest*20)+' ml</b>. Diese Menge vom Schüttwasser abziehen.</span></div>';
  }
  if(!isRun) note += '<div class="msg info"><span class="ic">·</span><span>Salz und Hefe dürfen zusammen im Schüttwasser gelöst werden — '+
    'problematisch ist nur direkter Kontakt von unverdünntem Salz mit Frischhefe.</span></div>';
  $("yeastNote").innerHTML = note;
}

/* ===================== Laufender Teig: Statuskarte ===================== */
/* Was ist bis jetzt gelaufen? Den eingefrorenen Plan bis doneH simulieren.
   Wird von Statuskarte und Umplanen gemeinsam genutzt. */
function runStatus(cp, run){
  const rs = new Date(run.start), now = new Date();
  const doneH = Math.max(0, (now - rs)/3600e3);
  const cut = [];
  let left = doneH;
  for(const p of cp.phases){
    if(left <= 0) break;
    cut.push({ h: Math.min(p.h, left), t: p.t });
    left -= p.h;
  }
  if(left > 0 && cut.length) cut[cut.length-1].h += left;   /* hängt über: letzte Bedingung hält an */
  const contF = +cp.container || +run.plan.container || 1;
  const ddt = +run.plan.ddt || 23;
  /* Ballen-Index NICHT auf die gelaufenen Phasen klemmen — sonst würde der ungeballte
     Teig mit der Zeitkonstante eines Ballens gerechnet. */
  const done = simulate(cut, cp.ballAfter, cp.total, cp.bw, ddt, contF);
  const balled = cut.length - 1 >= cp.ballAfter;
  const Edone = done.Eg * cp.corr;
  const Erem = cp.Eeff - Edone;
  const share = clamp(Edone/Math.max(cp.Eeff,0.01)*100, 0, 999);
  const phaseIdx = Math.max(0, Math.min(cut.length-1, cp.phases.length-1));
  return { rs, now, doneH, cut, done, balled, Edone, Erem, share, contF, ddt, phaseIdx, overrun: left > 0 ? left : 0 };
}
function renderStatus(v, now){
  const c = v.c, q = runStatus(c, v.run);
  const p = c.phases[q.phaseIdx];
  const kind = q.phaseIdx >= c.ballAfter ? "Stückgare" : "Stockgare";
  const where = p.t <= 10 ? "im Kühlschrank" : p.t <= 16 ? "kühl" : "bei Raumtemperatur";
  const earlyD = new Date(v.start.getTime() + c.early*3600e3);
  const lateD  = new Date(v.start.getTime() + c.late*3600e3);
  const remH = (v.bakeShown - now)/3600e3;
  $("runStatus").innerHTML =
    '<div class="st"><div class="l">Läuft seit</div><div class="v">'+fmtH(q.doneH)+'</div><div class="s">geknetet '+fmtWhen(q.rs, now)+'</div></div>'+
    '<div class="st"><div class="l">Gärleistung</div><div class="v">'+num(q.share,0)+' %</div><div class="s">'+num(q.Edone)+' von '+num(c.Eeff)+' Std. bei 21 °C</div></div>'+
    '<div class="st"><div class="l">Kerntemperatur</div><div class="v">≈ '+num(q.done.endT,1)+' °C</div><div class="s">'+
      (q.overrun > 0 ? "Plan ist abgelaufen" : kind+" "+where+", Phase "+(q.phaseIdx+1)+" von "+c.phases.length)+'</div></div>'+
    '<div class="st"><div class="l">Backen</div><div class="v">'+fmtWhen(v.bakeShown, now)+'</div><div class="s">'+
      (remH > 0 ? "in "+fmtH(remH)+" · " : "")+'Fenster '+fmtWhen(earlyD, v.bakeShown)+' – '+fmtWhen(lateD, v.bakeShown)+'</div></div>';
  /* Nach dem Backfenster zählt die App sonst stumm weiter — 28 h, 50 h, 200 h — und
     der Protokolleintrag bleibt aus. Ohne Einträge kalibriert sich nichts, also wird
     hier deutlich gefragt, mit den Knöpfen gleich dabei. */
  const vorbeiH = (now - lateD)/3600e3;
  $("runDone").innerHTML = vorbeiH <= 0 ? "" :
    '<div class="msg warn" style="margin:0 0 12px"><span class="ic">▲</span><span>'+
      '<b>Dieser Teig ist durch.</b> Das Backfenster ist seit '+fmtH(vorbeiH)+' vorbei. '+
      'Trag ein, wie er war — dann ist der Backen-Tab wieder frei und die Hefemenge zieht nach. '+
      'Die Notiz kannst Du später mit ✎ am Eintrag ergänzen.'+
      '<div class="btnrow" style="margin-top:10px">'+
        '<button class="btn ghost sm" data-baked="young">zu jung</button>'+
        '<button class="btn sm" data-baked="good">genau richtig</button>'+
        '<button class="btn ghost sm" data-baked="over">überreif</button>'+
      '</div></span></div>';
  let cur = -1;
  for(let i=0;i<v.steps.length;i++){ if(now.getTime() >= v.steps[i].t.getTime()) cur = i; }
  const nx = v.steps[cur+1];
  $("runNow").innerHTML = (cur >= 0 ? '<div class="note" style="margin-top:10px"><b style="color:var(--text)">Jetzt:</b> '+v.steps[cur].title+'</div>' : "")+
    (nx ? '<div class="note" style="margin-top:4px"><b style="color:var(--text)">Als Nächstes '+fmtWhen(nx.t, now)+':</b> '+nx.title+'</div>' : "");
}
function renderYOvUsed(c){
  const box = $("yOvBox");
  box.innerHTML = c.yOv
    ? '<div class="note" style="margin-top:8px">Verwendet wurden <b>'+fmtG(c.yOv)+'</b> statt der vorgeschlagenen '+fmtG(c.yRec)+
      ' ('+num(c.yFac,2)+'×). Backfenster und Einschätzung rechnen damit.</div>'
    : "";
}
/* ===================== Eigene Hefemenge =====================
   Das Feld liegt bewusst außerhalb der Zutatentabelle: die wird bei jedem
   Render neu gebaut, ein Eingabefeld darin würde auf dem iPhone bei jedem
   Zeichen die Tastatur einklappen. Ist das Feld fokussiert, wird nur der
   Hinweistext aktualisiert, nicht der Kasten.
============================================================== */
function yOvInfo(c, bake){
  const einheit = c.pf.type === "sour" ? "Anstellgut" : "Hefe";
  if(!c.yOv){
    return '<div class="note" style="margin-top:6px">Leer lassen heißt: Vorschlag oben nehmen. '+
      'Trägst Du eine andere Menge ein, verschiebt sich das Backfenster entsprechend mit.</div>';
  }
  const diff = c.fertig - c.totalH;
  const start = new Date(bake.getTime() - c.totalH*3600e3);
  const fertigD = new Date(start.getTime() + c.fertig*3600e3);
  const kopf = fmtG(c.yOv)+" statt "+fmtG(c.yRec)+" ("+num(c.yFac,2)+"×)";
  if(Math.abs(diff) < 0.25){
    return '<div class="msg info" style="margin-top:8px"><span class="ic">·</span><span>'+kopf+
      ' — am Zeitplan ändert das praktisch nichts.</span></div>';
  }
  if(diff > 0){
    return '<div class="msg info" style="margin-top:8px"><span class="ic">·</span><span>'+kopf+
      '. Weniger '+einheit+' heißt mehr Zeit: backbereit erst gegen <b>'+fmtWhen(fertigD,start)+
      '</b>, also rund '+fmtH(diff)+' nach Deiner geplanten Backzeit. Der harmlose Fall — '+
      'Du backst einfach später.</span></div>';
  }
  return '<div class="msg warn" style="margin-top:8px"><span class="ic">▲</span><span>'+kopf+
    '. Mehr '+einheit+' heißt weniger Zeit: backbereit schon gegen <b>'+fmtWhen(fertigD,start)+
    '</b>, also rund '+fmtH(-diff)+' vor Deiner Backzeit. Bis dahin gärt er weiter und wird '+
    'überreif — entweder früher backen oder die letzte Warmphase kürzen.</span></div>';
}
function renderYOv(c, bake){
  const box = $("yOvBox");
  if(!c || c.yRec < 0.005){ box.innerHTML = ""; return; }
  /* Nur sperren, wenn wirklich im Feld getippt wird — ein Klick auf den
     Zurück-Knopf im selben Kasten darf den Kasten neu bauen, sonst bliebe
     die alte Zahl stehen. */
  if(focusIn(box) && typing()){
    const info = box.querySelector(".yovinfo");
    if(info) info.innerHTML = yOvInfo(c, bake);
    $("yOvReset").hidden = !c.yOv;
    return;
  }
  box.innerHTML =
    '<div class="btnrow" style="margin-top:10px">'+
      '<span class="lbl">Eigene Menge</span>'+
      '<input type="number" id="yOv" inputmode="decimal" min="0" step="0.05" '+
        'style="width:96px;flex:none" value="'+(c.yOv ? String(Math.round(c.yOv*100)/100) : "")+
        '" placeholder="'+String(Math.round(c.yRec*100)/100)+'">'+
      '<span class="lbl">g</span>'+
      '<button class="btn ghost sm" id="yOvReset"'+(c.yOv ? '' : ' hidden')+'>Vorschlag nehmen</button>'+
    '</div>'+
    '<div class="yovinfo">'+yOvInfo(c, bake)+'</div>';
}

/* ===================== Zeitstrahl ===================== */
function drawTimeline(c, start, now){
  const W = 340, H = 150, padL = 4, padR = 4, top = 18, botH = 26;
  const plotW = W - padL - padR, plotTop = top, plotH = H - top - botH;
  const pre = c.prefH, T = (c.totalH + pre) || 1;
  const xs = h => padL + ((h+pre)/T)*plotW;
  let tMin = Infinity, tMax = -Infinity;
  c.track.forEach(p=>{ if(p.T < tMin) tMin = p.T; if(p.T > tMax) tMax = p.T; });
  c.phases.forEach(p=>{ if(p.t < tMin) tMin = p.t; if(p.t > tMax) tMax = p.t; });
  if(!isFinite(tMin)){ tMin = 0; tMax = 30; }
  tMin -= 2; tMax += 2;
  const ys = t => plotTop + plotH - ((t - tMin)/Math.max(tMax-tMin,1))*plotH;

  /* Stückgare wird schraffiert — nur ein Deckkraft-Unterschied war auf dem Handy nicht zu erkennen. */
  let g = '<defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'+
          '<line x1="0" y1="0" x2="0" y2="8" stroke="currentColor" stroke-width="1.4" opacity="0.4"/></pattern></defs>';
  if(pre > 0){
    const x1 = xs(0);
    g += '<rect x="'+padL+'" y="'+plotTop+'" width="'+Math.max(x1-padL,1).toFixed(1)+'" height="'+plotH+'" fill="#4a5a7a" opacity="0.30"/>';
    if(x1-padL > 40) g += '<text x="'+((padL+x1)/2).toFixed(1)+'" y="'+(plotTop+plotH/2)+'" fill="currentColor" font-size="12"  font-weight="700" text-anchor="middle">'+c.pf.name+'</text>';
    $("legPf").innerHTML = '<svg viewBox="0 0 26 12"><rect width="26" height="12" fill="#4a5a7a" opacity="0.6"/></svg> Vorteig';
  } else $("legPf").textContent = "";

  let acc = 0;
  c.phases.forEach((p,i)=>{
    const x0 = xs(acc), x1 = xs(acc+p.h);
    const isBall = i >= c.ballAfter;
    g += '<rect x="'+x0.toFixed(1)+'" y="'+plotTop+'" width="'+Math.max(x1-x0,1).toFixed(1)+'" height="'+plotH+'" '+
         'fill="'+tempColor(p.t)+'" opacity="'+(isBall?0.40:0.28)+'"/>';
    if(isBall) g += '<rect x="'+x0.toFixed(1)+'" y="'+plotTop+'" width="'+Math.max(x1-x0,1).toFixed(1)+'" height="'+plotH+'" fill="url(#hatch)"/>';
    g += '<line x1="'+x0.toFixed(1)+'" y1="'+plotTop+'" x2="'+x0.toFixed(1)+'" y2="'+(plotTop+plotH)+'" stroke="var(--card)" stroke-width="1"/>';
    if(x1-x0 > 34) g += '<text x="'+((x0+x1)/2).toFixed(1)+'" y="'+(p.t < 12 ? plotTop+16 : plotTop+plotH-6)+'" fill="currentColor" font-size="12"  text-anchor="middle">'+num(p.t,0)+'°</text>';
    acc += p.h;
  });

  const ballX = xs(c.phases.slice(0,c.ballAfter).reduce((a,p)=>a+p.h,0));
  g += '<line x1="'+ballX.toFixed(1)+'" y1="'+(plotTop-6)+'" x2="'+ballX.toFixed(1)+'" y2="'+(plotTop+plotH)+'" stroke="var(--at)" stroke-width="2" stroke-dasharray="4 3"/>';
  g += '<text x="'+clamp(ballX,20,W-20).toFixed(1)+'" y="'+(plotTop-8)+'" fill="var(--at)" font-size="12"  font-weight="700" text-anchor="middle">Ballen</text>';

  let d = "";
  const every = Math.max(1, Math.round(c.track.length/240));
  c.track.forEach((p,i)=>{ if(i%every===0 || i===c.track.length-1){ d += (d?"L":"M")+xs(p.x).toFixed(1)+" "+ys(p.T).toFixed(1)+" "; } });
  g += '<path d="'+d+'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>';

  const nowH = (now - start)/3600e3;
  if(nowH > -pre && nowH < c.totalH){
    g += '<line x1="'+xs(nowH).toFixed(1)+'" y1="'+plotTop+'" x2="'+xs(nowH).toFixed(1)+'" y2="'+(plotTop+plotH)+'" stroke="var(--good)" stroke-width="1.5"/>';
    $("legNow").innerHTML = '<svg viewBox="0 0 26 12"><line x1="13" y1="0" x2="13" y2="12" stroke="var(--good)" stroke-width="2"/></svg> jetzt';
  } else $("legNow").textContent = "";

  const first = new Date(start.getTime() - pre*3600e3);
  const bake = new Date(start.getTime() + c.totalH*3600e3);
  g += '<text x="'+padL+'" y="'+(H-8)+'" fill="var(--mut)" font-size="12" >'+WD[first.getDay()]+" "+fmtClock(first)+'</text>';
  g += '<text x="'+(W-padR)+'" y="'+(H-8)+'" fill="var(--at)" font-size="12"  text-anchor="end">'+WD[bake.getDay()]+" "+fmtClock(bake)+'</text>';
  g += '<text x="'+(W/2)+'" y="'+(H-8)+'" fill="var(--mut)" font-size="12"  text-anchor="middle">'+fmtH(T)+'</text>';
  $("tl").innerHTML = g;
}

/* ===================== Umplanen =====================
   Kleine Abweichungen fängt man nicht durch Umrechnen des ganzen Rests auf,
   sondern in der Kühlphase: eine Stunde Kühlschrank kostet rund ein Achtel
   einer Stunde bei Raumtemperatur. Deshalb bleiben alle Phasendauern wie
   geplant, nur die Kühlzeit wird kürzer oder länger. Praktisch heißt das:
   in den Kühlschrank verschiebt sich mit dem echten Kneten, herausnehmen
   bleibt bei der ursprünglich geplanten Uhrzeit (Backzeit minus Warmphase).
   Liefert neben dem Text auch den geänderten Gärplan für "Übernehmen".
====================================================== */
function kuehlAusgleich(cp, rs, nb, doneH, abw){
  if(Math.abs(abw) > 4) return null;
  let ci = -1, laengste = 0;
  cp.phases.forEach((p,i)=>{ if(p.t < 15 && p.h > laengste){ laengste = p.h; ci = i; } });
  if(ci < 0) return null;                                   /* kein Kühlschritt im Plan */
  const vor  = cp.phases.slice(0,ci).reduce((a,p)=>a+p.h,0);
  const nach = cp.phases.slice(ci+1).reduce((a,p)=>a+p.h,0);
  if(doneH > vor + laengste - Math.abs(abw) - 0.25) return null;   /* Kühlphase praktisch vorbei */
  const rein = new Date(rs.getTime() + vor*3600e3);
  const raus = new Date(nb.getTime() - nach*3600e3);
  const neu = (raus - rein)/3600e3;
  if(neu < 0.5) return null;
  const kosten = Math.abs(abw) * rGas(cp.phases[ci].t) * cp.corr / Math.max(cp.Eeff,0.01) * 100;
  const weniger = abw < 0;
  const jetzt = Date.now();
  const phases = cp.phases.map((p,i)=>({ h: i === ci ? neu : p.h, t: p.t }));
  return { msg:["good",
    "Du hast <b>"+fmtH(Math.abs(abw))+(weniger ? " weniger" : " mehr")+"</b> Zeit als der Plan vorsah. "+
    "Das fängst Du am einfachsten im Kühlschrank auf — dort kostet eine Stunde am wenigsten.<br>"+
    (rein.getTime() > jetzt + 5*60e3
      ? "Alles wie geplant weiterlaufen lassen, <b>"+fmtWhen(rein,new Date(jetzt))+"</b> in den Kühlschrank. "
      : "")+
    "<b>"+fmtWhen(raus,new Date(jetzt))+"</b> wieder herausnehmen — das ist die ursprünglich geplante Uhrzeit, "+
    "danach läuft alles unverändert. Die Kühlzeit wird dadurch "+fmtH(Math.abs(abw))+
    (weniger ? " kürzer" : " länger")+", unterm Strich rund "+num(kosten,1)+" % "+
    (weniger ? "weniger" : "mehr")+" Gärleistung. "+
    (kosten < 4 ? "Das merkst Du nicht."
      : "Verkraftbar, aber schau Dir die Ballen vor dem Backen genauer an.")],
    phases, ballAfter: cp.ballAfter };
}

/* Phase, in die der Zeitpunkt x (Stunden ab Start) fällt, dort teilen; liefert den
   Index der Phase, die bei x beginnt. Liegt x auf einer Grenze, wird nichts geteilt. */
function splitAt(phases, x){
  let acc = 0;
  for(let i=0;i<phases.length;i++){
    if(Math.abs(x - acc) < 1/60) return i;
    if(x < acc + phases[i].h - 1/60){
      const p = phases[i];
      phases.splice(i, 1, { h: x - acc, t: p.t }, { h: acc + p.h - x, t: p.t });
      return i+1;
    }
    acc += phases[i].h;
  }
  return phases.length - 1;
}
/* Benachbarte Phasen mit gleicher Temperatur zusammenlegen, außer an der Ballengrenze.
   Sonst stünde im Ablauf "5 h Kühlschrank" direkt neben "13 h Kühlschrank". */
function mergePhases(phases, ba){
  const out = []; let nb = ba;
  phases.forEach((p,i)=>{
    const last = out[out.length-1];
    if(last && Math.abs(last.t - p.t) < 0.01 && i !== ba){ last.h += p.h; if(i < ba) nb--; }
    else out.push({ h:p.h, t:p.t });
  });
  out.forEach(p => { p.h = Math.round(p.h*60)/60; });
  return { phases: out, ballAfter: clamp(nb, 0, out.length-1) };
}

function renderReplan(v){
  const cp = v.c, run = v.run, st = v.st;
  REPLAN = null;
  if($("realStart") !== document.activeElement) $("realStart").value = run.start;
  if($("newBake") !== document.activeElement) $("newBake").value = run.newBake || st.bake;
  const out = $("replanOut");
  const q = runStatus(cp, run);
  const nb = new Date(run.newBake || st.bake);
  const nbStr = run.newBake || st.bake;
  if(isNaN(q.rs) || isNaN(nb)){ out.innerHTML = ""; return; }
  const now = q.now;
  if((now - q.rs) <= 0){
    out.innerHTML = '<div class="msg warn"><span class="ic">▲</span><span>Die Knetzeit liegt in der Zukunft — stimmt die Uhrzeit oben?</span></div>';
    return;
  }
  const remH = (nb - now)/3600e3;
  if(remH <= 0){
    out.innerHTML = '<div class="msg bad"><span class="ic">●</span><span>Die neue Backzeit liegt in der Vergangenheit.</span></div>';
    return;
  }
  const doneH = q.doneH, Erem = q.Erem;

  /* Nicht die Backzeit vergleichen, sondern die verbleibende Zeit gegen das, was der
     Plan ab jetzt noch vorsah — sonst fällt ein verspäteter Knetstart durchs Raster. */
  const restPlan = cp.totalH - doneH;
  const abw = remH - restPlan;
  let body = kv("Bisher gelaufen", fmtH(doneH)+" · "+num(q.share,0)+" % der Gärleistung") +
             kv("Kerntemperatur jetzt", num(q.done.endT,1)+" °C") +
             kv("Bis zur neuen Backzeit", fmtH(remH)) +
             kv("Gegenüber Plan", Math.abs(abw) < 0.08 ? "passt"
               : (abw > 0 ? "+" : "−")+fmtH(Math.abs(abw))+(abw > 0 ? " mehr Zeit" : " weniger Zeit"));

  /* Restgärung wird ab der jetzigen Kerntemperatur simuliert, nicht ab Zieltemperatur:
     ein Ballen aus dem Kühlschrank braucht eine gute Stunde, bis er überhaupt gärt.
     Der Rest wird als Phasen ab jetzt gebaut — dieselben Phasen, die "Übernehmen"
     in den Plan schreibt, damit Rechnung und Plan nicht auseinanderlaufen. */
  const ballAt = cp.phases.slice(0, cp.ballAfter).reduce((a,p)=>a+p.h,0);
  const restOf = (segs, ballH) => {
    const rest = segs.map(s => ({ h:s.h, t:s.t }));
    let ballIdx = 0;
    if(!q.balled){
      const x = clamp(ballH, 0, remH);
      ballIdx = splitAt(rest, x);
      if(x >= remH - 1/60) ballIdx = rest.length;          /* nie geballt im Rest */
    }
    return { rest, ballIdx };
  };
  const Erest = (segs, ballH) => { const r = restOf(segs, ballH); return simulate(r.rest, r.ballIdx, cp.total, cp.bw, q.done.endT, q.contF).Eg * cp.corr; };
  const solve = (fn, lo, hi) => { for(let i=0;i<40;i++){ const m=(lo+hi)/2; if(fn(m) < Erem) lo = m; else hi = m; } return (lo+hi)/2; };
  const proposal = (segs, ballH, label) => {
    const r = restOf(segs, ballH);
    const all = q.cut.map(p=>({h:p.h,t:p.t})).concat(r.rest);
    const ba = q.balled ? cp.ballAfter : q.cut.length + r.ballIdx;
    const m = mergePhases(all, Math.min(ba, all.length-1));
    return { phases: m.phases, ballAfter: m.ballAfter, bake: nbStr, label: label || "Übernehmen" };
  };
  /* Noch nicht geballt: geplanter Ballen-Zeitpunkt bleibt, wenn er in den Rest fällt —
     sonst so spät, dass noch eine Warmphase als Ballen bleibt. */
  const warmH = Math.min(cp.bw > 400 ? 3 : 2, remH*0.4);
  const ballDefault = clamp(ballAt - doneH, 0, Math.max(remH - warmH, 0));

  const einfach = kuehlAusgleich(cp, q.rs, nb, doneH, abw);

  let msg;
  if(Math.abs(abw) < 0.5 && Erem > 0.2){
    msg = ["good","Nichts zu tun — Du liegst im Plan. Weiter nach dem Ablauf."];
    /* Trotzdem übernehmbar: die paar Minuten landen in der letzten Phase, damit der
       Ablauf die echte Backzeit zeigt und die gelbe Warnung verschwindet. */
    const last = cp.phases[cp.phases.length-1];
    if(Math.abs(abw) >= 1/60 && last.h + abw >= 0.25){
      const phases = cp.phases.map((p,i)=>({ h: i === cp.phases.length-1 ? p.h + abw : p.h, t: p.t }));
      REPLAN = { phases, ballAfter: cp.ballAfter, bake: nbStr, label:"Backzeit übernehmen" };
    }
  } else if(Erem <= 0.2){
    msg = ["bad","Der Teig hat sein Gärziel schon erreicht. Sofort so kalt wie möglich stellen, das bremst am stärksten — "+
      "und früher backen, wenn es irgendwie geht. Je länger es jetzt dauert, desto weicher wird er."];
  } else if(einfach){
    msg = einfach.msg;
    REPLAN = { phases: einfach.phases, ballAfter: einfach.ballAfter, bake: nbStr, label:"Übernehmen" };
  } else {
    const oneT = T => Erest([{h:remH, t:T}], ballDefault);
    const tAll = oneT(32) < Erem ? 99 : solve(oneT, -5, 32);
    const ballHint = q.balled ? "" : " Ballen "+fmtWhen(new Date(q.rs.getTime() + (doneH+ballDefault)*3600e3), now)+".";
    if(tAll >= 16){
      /* Eine Temperatur reicht, kein Kühlschrank nötig. */
      if(tAll <= 26) msg = ["good","Rest einfach bei etwa <b>"+num(tAll,0)+" °C</b> stehen lassen."+ballHint];
      else if(tAll <= 31) msg = ["warn","Es wird knapp — der Teig müsste bei etwa <b>"+num(tAll,0)+" °C</b> stehen, "+
        "um rechtzeitig fertig zu werden. Warmer Ort, aber gut beobachten."+ballHint];
      else msg = ["bad","Nicht mehr aufholbar: für "+fmtWhen(nb,q.rs)+" wäre der Teig noch zu jung. Später backen, "+
        "oder mit einem straffen, weniger dehnbaren Teig rechnen."];
      if(tAll <= 31) REPLAN = proposal([{h:remH, t:Math.round(tAll)}], ballDefault);
    } else {
      /* Kalt parken und rechtzeitig aufwärmen. Die Warmphase (als Ballen bei 21 °C) wird reserviert,
         die Kaltphase so temperiert, dass die Summe stimmt. */
      const coldH = remH - warmH;
      const twoT = T => Erest([{h:coldH, t:T},{h:warmH, t:21}], coldH);
      const outAt = new Date(nb.getTime() - warmH*3600e3);
      if(twoT(-5) >= Erem){
        msg = ["warn","Der Teig braucht kaum noch Gärung. Bis kurz vor dem Backen so kalt wie möglich lagern und "+
          "die Ballen nur noch <b>"+fmtH(Math.max(remH*0.3,0.5))+"</b> akklimatisieren lassen — sonst wird er zu weich."];
      } else {
        const tCold = twoT(16) < Erem ? tAll : solve(twoT, -5, 16);
        if(tCold < 1){
          msg = ["bad","Selbst im Kühlschrank ist das zu lang: bis "+fmtWhen(nb,q.rs)+" wäre der Teig überreif. "+
            "Entweder früher backen, oder die Ballen jetzt einfrieren — das ist der einzige echte Notaus."];
        } else if(tCold < 9){
          msg = [tCold < 3 ? "warn" : "good","Ab jetzt in den Kühlschrank bei etwa <b>"+num(tCold,0)+" °C</b>, "+
            "dann um <b>"+fmtWhen(outAt,q.rs)+"</b> herausnehmen"+(q.balled ? "" : ", ballen")+" und "+fmtH(warmH)+" bei Raumtemperatur akklimatisieren lassen."+
            (tCold < 3 ? " Kälter als 3 °C schafft kaum ein Haushaltskühlschrank — falls Deiner das nicht kann, plane lieber früher zu backen." : "")];
          REPLAN = proposal([{h:coldH, t:Math.round(tCold)},{h:warmH, t:21}], coldH);
        } else {
          msg = ["good","Rest kühl parken bei etwa <b>"+num(tCold,0)+" °C</b> — Keller oder kühlster Raum, notfalls Kühlschrank "+
            "mit früherem Herausnehmen. Um <b>"+fmtWhen(outAt,q.rs)+"</b> auf Raumtemperatur stellen"+(q.balled ? "" : " und ballen")+"."];
          REPLAN = proposal([{h:coldH, t:Math.round(tCold)},{h:warmH, t:21}], coldH);
        }
      }
    }
  }
  out.innerHTML = body + '<div class="msg '+msg[0]+'" style="margin-top:12px"><span class="ic">'+
    (msg[0]==="bad"?"●":msg[0]==="warn"?"▲":"✓")+'</span><span>'+msg[1]+'</span></div>'+
    (REPLAN ? '<button class="btn wide" id="replanApply">'+REPLAN.label+'</button>'+
      '<div class="note">Schreibt den Vorschlag in den laufenden Plan. Ablauf, Küche und Kalender folgen; '+
      'der ursprüngliche Plan bleibt fürs Backprotokoll erhalten.</div>' : "")+
    '<div class="note">Gerechnet wird gegen die Gärleistung, die Dein eingefrorener Plan insgesamt vorsah: '+
    'was bis jetzt gelaufen ist, wird abgezogen, der Rest ab der jetzigen Kerntemperatur auf die verbleibende Zeit simuliert. '+
    'Der Vorschlag hält die Summe konstant — er ersetzt nicht den Blick auf den Teig.</div>';
}
function applyReplan(){
  const run = S.run;
  if(!run || !REPLAN) return;
  if(!run.orig) run.orig = { phases: JSON.parse(JSON.stringify(run.plan.phases)), ballAfter: run.plan.ballAfter, bake: run.plan.bake };
  run.plan.phases = REPLAN.phases;
  run.plan.ballAfter = REPLAN.ballAfter;
  run.plan.bake = REPLAN.bake;
  run.newBake = REPLAN.bake;
  run.changed = (run.changed || 0) + 1;
  sanitize(S);
  REPLAN = null;
  render(); HU.zu(); HU.melden("Plan angepasst");
}

/* ===================== Kalender ===================== */
function icsDate(d){
  const p = n => String(n).padStart(2,"0");
  return d.getFullYear()+p(d.getMonth()+1)+p(d.getDate())+"T"+p(d.getHours())+p(d.getMinutes())+"00";
}
async function downloadICS(){
  if(!STEPS.length) return;
  const now = new Date();
  /* Im Backen-Tab die ID des Teigs (bleibt über Umplanen gleich), sonst die Backzeit des Plans.
     Beim Start übernimmt der Teig die ID des Plans — der Export vor dem Kneten wird so ersetzt, nicht verdoppelt. */
  const planId = (VIEW === "run" && S.run) ? S.run.id : String(S.bake||"").replace(/\D/g,"");
  let out = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Backen//DE","CALSCALE:GREGORIAN"];
  STEPS.forEach((s,i)=>{
    const end = new Date(s.t.getTime() + 15*60e3);
    out = out.concat([
      "BEGIN:VEVENT",
      "UID:teigplaner-"+planId+"-"+i+"@local",   /* stabil je Plan und Schritt: Re-Import ersetzt statt verdoppelt */
      "DTSTAMP:"+icsDate(now),
      "DTSTART:"+icsDate(s.t),
      "DTEND:"+icsDate(end),
      "SUMMARY:"+("Teig: "+s.title).replace(/[,;\\]/g, m => "\\"+m),
      "DESCRIPTION:"+String(s.sub||"").replace(/<br>/g, " ").replace(/<[^>]+>/g, "").replace(/[,;\\]/g, m => "\\"+m),
      "BEGIN:VALARM","TRIGGER:PT0M","ACTION:DISPLAY","DESCRIPTION:Teigplaner","END:VALARM",
      "END:VEVENT"]);
  });
  out.push("END:VCALENDAR");
  const text = out.join("\r\n");
  const blobDatei = () => {
    const blob = new Blob([text], {type:"text/calendar;charset=utf-8"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "teigplan.ics";
    document.body.appendChild(a); a.click();
    setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  };
  const teilen = async () => {
    const file = new File([text], "teigplan.ics", { type:"text/calendar" });
    if(!(navigator.canShare && navigator.canShare({ files:[file] }))) return false;
    await navigator.share({ files:[file], title:"Teigplan" });
    return true;
  };
  /* Die beiden Umgebungen verhalten sich verschieden, darum wird unterschieden statt
     eins von beidem gewählt — beides am Geraet geprüft:
     - In Safari öffnet ein Download die .ics direkt im Kalender, mit Vorschau und
       "Alle hinzufügen". Das ist der bequeme Weg.
     - Vom Home-Bildschirm liefert derselbe Download nur eine weisse Seite. Dort bleibt
       nur navigator.share, also die Teilen-Leiste; der Kalender steht darin unter
       "Mehr anzeigen". Unschön, aber das Einzige, was dort funktioniert.
     AUSPROBIERT UND VERWORFEN: window.open auf die blob:-URL ohne download-Attribut
     (weisse Seite) und data:-URLs (Top-Level-Navigation dorthin blockieren Safari und
     Chrome). Wer hier etwas ändert, testet BEIDE Umgebungen auf dem iPhone — im
     Browser sieht jede Variante aus, als klappte sie. */
  const homescreen = window.navigator.standalone === true ||
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  try {
    if(homescreen){
      if(await teilen()){ HU.melden("Geteilt"); return; }
      blobDatei();                       /* Notnagel, falls Teilen fehlt */
    } else {
      blobDatei(); HU.melden("Kalenderdatei geöffnet"); return;
    }
  } catch(e){
    if(e && e.name === "AbortError") return;
    try { blobDatei(); } catch(e2){}
  }
}

/* ===================== Küchenmodus ===================== */
function renderKitchen(){
  if(!RUN || !RUN.steps.length) return "";
  let h = "";
  const KS = RUN.steps, st = RUN.st;
  const now = Date.now();
  let cur = 0;
  for(let i=0;i<KS.length;i++){ if(now >= KS[i].t.getTime()) cur = i; }
  const s = KS[cur], nx = KS[cur+1];
  const started = now >= KS[0].t.getTime();
  h += '<div class="klabel">'+(started?"Jetzt":"Geplanter Start")+'</div>'+
    '<div class="kbig'+(s.title.length>30?' s':'')+'">'+s.title+'</div>'+
    (s.sub?'<div class="ksub">'+s.sub+'</div>':'')+
    (nx ? '<div class="kcount">'+countdown(nx.t.getTime()-now)+'</div>' : '');
  h += nx
    ? '<div class="klabel">Als Nächstes · '+fmtWhen(nx.t, KS[0].t)+'</div><div class="ksub">'+nx.title+'</div>'
    : '<div class="klabel">Fertig</div>';
  const c = RUN.c;
  let ing = "";
  if(c.pf.type === "poolish" || c.pf.type === "biga"){
    ing += c.pf.name+": <b>"+fmtG(c.pf.flour)+"</b> Mehl · <b>"+fmtG(c.pf.water)+"</b> Wasser · <b>"+fmtG(c.pf.yeastG)+"</b> Hefe<br>";
    ing += "Hauptteig: <b>"+fmtG(c.mainFlour)+"</b> Mehl · <b>"+fmtG(c.mainWater)+"</b> Wasser<br>";
  } else if(c.pf.type === "sour"){
    ing += "<b>"+fmtG(c.mainFlour)+"</b> Mehl · <b>"+fmtG(c.mainWater)+"</b> Wasser · <b>"+fmtG(c.pf.weight)+"</b> Anstellgut<br>";
  } else {
    ing += "<b>"+fmtG(c.flour)+"</b> Mehl · <b>"+fmtG(c.water)+"</b> Wasser<br>";
  }
  ing += "<b>"+fmtG(c.saltG)+"</b> Salz";
  if(c.pf.type !== "sour" && (c.yOv || c.yG >= 0.005)) ing += " · <b>"+fmtG(c.yOv || c.yG)+"</b> "+YNAME[st.yeast];
  if(c.oil > 0) ing += " · <b>"+fmtG(c.oilG)+"</b> Öl";
  if(c.sugar > 0) ing += " · <b>"+fmtG(c.sugarG)+"</b> Zucker";
  ing += "<br>Wasser ≈ <b>"+Math.round(waterTemp(st))+" °C</b> · "+c.n+" × "+Math.round(c.bw)+" g";
  return h + '<div class="klabel">Zutaten</div><div class="king">'+ing+'</div>';
}
function countdown(ms){
  if(ms <= 0) return "jetzt";
  const h = Math.floor(ms/3600e3), m = Math.floor(ms/60e3)%60;
  return h > 0 ? "noch "+h+" h "+String(m).padStart(2,"0")+" min" : "noch "+m+" min";
}

/* ===================== Backprotokoll ===================== */
const LOGNAME = { young:"zu jung", good:"genau richtig", over:"überreif" };
function renderLog(){
  const cal = getCal(), log = getLog();
  const bew = log.filter(e => e && CALSCORE[e.r] !== undefined).length;
  /* "noch nicht kalibriert" war falsch, sobald eine Bewertung vorlag: "genau richtig"
     IST eine Kalibrierung, sie bestätigt nur den Wert. */
  $("calHint").textContent = !bew ? "noch keine Bewertung"
    : cal === 1 ? "bestätigt · keine Korrektur"
    : "Hefe × "+num(cal,2)+" · aus "+Math.min(bew,CALN)+" Bewertung"+(Math.min(bew,CALN)>1?"en":"");
  $("logList").innerHTML = (log.length
    ? log.slice().reverse().map((e,i)=>{
        const idx = log.length-1-i;
        const hasPlan = e.plan && Array.isArray(e.plan.phases);
        const sub = hasPlan ? planSummary(e.plan, e.yG) + (e.orig ? " · umgeplant" : "") + (e.noStart ? " · ohne Startzeit" : "") : (e.m||"");
        const notiz = e.note ? '<span>Notiz: '+esc(e.note)+'</span>' : '';
        return '<div class="logrow"><span class="d">'+esc(e.d||"")+'</span>'+
        '<span class="r">'+(LOGNAME[e.r]||esc(e.r||"?"))+(sub?'<span>'+esc(sub)+'</span>':'')+notiz+
        '</span><button class="erst" data-notelog="'+idx+'" aria-label="Notiz ändern">✎</button>'+
        (hasPlan ? '<button data-relog="'+idx+'" aria-label="Nochmal so planen">↺</button>' : '')+
        '<button data-dellog="'+idx+'" aria-label="Eintrag löschen">✕</button></div>'; }).join("")
    : '<div class="note" style="margin:0">Noch keine Einträge.</div>')+
    (cal !== 1 ? '<div class="note" style="margin-top:10px">Zurücksetzen geht über die Einträge: Die Kalibrierung ist der Durchschnitt der letzten '+CALN+' Bewertungen, löschst Du eine, rechnet sie sich neu.</div>' : "")+
    /* Am Anschlag ist nicht die Küche schuld, sondern das Modell — das gehört gesagt,
       nicht stillschweigend weggerechnet. */
    (Math.abs(Math.log(cal)/Math.log(CALSTEP)) > 0.999
      ? '<div class="msg warn" style="margin-top:10px"><span class="ic">▲</span><span>Die Kalibrierung steht am Anschlag: '+
        (cal > 1 ? "alle" : "alle")+' letzten Bewertungen zeigen in dieselbe Richtung, mehr als ×'+num(CALSTEP,2)+
        ' korrigiert sie nicht. Dann liegt es nicht an Deiner Küche, sondern am Modell — das gehört nachgerechnet, nicht weiter verschoben.</span></div>'
      : "");
}

let GEN = [];
function renderGen(){
  const box = $("genOut"); if(!box) return;
  if(!$("genT").value){                       /* Kühlschrank aus dem bestehenden Plan übernehmen */
    const kalt = S.phases.filter(p => p.t < 12).map(p => p.t);
    if($("genT") !== document.activeElement) $("genT").value = kalt.length ? Math.min.apply(null, kalt) : 6;
  }
  const H = numOr($("genH").value, 0);
  if(H < 4){ box.innerHTML = ""; GEN = []; return; }
  const tK = clamp(numOr($("genT").value, 6), 0, 12);
  GEN = planVorschlaege(H, tK);
  if(!GEN.length){
    box.innerHTML = '<div class="msg bad" style="margin-top:10px"><span class="ic">●</span><span>'+
      fmtH(H)+' reichen nicht: Allein das Aufwärmen aus dem Kühlschrank dauert länger. '+
      'Nimm mehr Zeit oder plan ohne Kühlschrank.</span></div>';
    return;
  }
  const warn =
    H < 8  ? '<div class="msg warn" style="margin-top:10px"><span class="ic">▲</span><span>Unter 8 Stunden braucht der Teig viel Hefe ('+
             fmtG(GEN[0].yG)+' im Standardplan) und das Backfenster wird eng. Machbar, aber kein Plan, der verzeiht.</span></div>'
    : H > 72 ? '<div class="msg warn" style="margin-top:10px"><span class="ic">▲</span><span>Über 72 Stunden gewinnst Du kaum noch Aroma, '+
             'der Teig wird aber im Gluten schwächer und reißt beim Aufziehen leichter.</span></div>'
    : "";
  box.innerHTML = warn + GEN.map((v,i) =>
    '<div class="gen"><b>'+esc(v.name)+'</b><small>'+v.phases.map(p => num(p.h,1)+" h bei "+num(p.t,0)+" °C").join(", dann ")+'</small>'+
      '<small>Reifegrad '+num(v.Rip,2)+' · '+fmtG(v.yG)+' Hefe</small><small>'+esc(v.hinweis)+'</small>'+
      '<button class="btn ghost" data-gen="'+i+'">Übernehmen</button></div>').join("")+
    '<div class="note">Reihenfolge ist eine Empfehlung, keine Rangliste. Der Reifegrad steigt fast zwangsläufig mit der Kälte — '+
    'blind auf ihn zu optimieren führt zu der Variante mit der meisten Hefe, nicht zur besten Pizza. '+
    'Die Warmphase am Ende ist ohnehin keine Geschmacksfrage, sondern die Zeit, die der Teig braucht, um aus der Kälte auf '+
    'Temperatur zu kommen: '+fmtH(GEN[0].warm)+' bei '+fmtG(+S.bw||250)+' Ballen.</div>';
}

/* ===================== Rezepte ===================== */
function loadRecipes(){ try{ return JSON.parse(localStorage.getItem(KEY)||"{}"); }catch(e){ return {}; } }
function saveRecipes(r){ try{ localStorage.setItem(KEY, JSON.stringify(r)); }catch(e){} HU.geaendert(true); }
/* ===================== Knetprogramm =====================
   Standard ist Oonis eigene Vorgabe aus dem Classic-Teig für den Halo Pro:
   10 min bei 25 % / 120 U/min, 10 min Rast, dann 30 s bei 15 % / 90 U/min.
   Die Prozentangaben aus Ooni-Rezepten lassen sich nicht übertragen — der
   Halo Core dreht bis 300 U/min, der Pro bis 345. Deshalb ist die Drehzahl
   die führende Größe.
========================================================= */
const MIXNAME = "Ooni Halo Core";
/* Halo Core: 20 Rastungen in 5-%-Schritten, 60–300 U/min. Zehn Striche, die
   halb und ganz leuchten — ein halber Strich ist eine Rastung.
   Zwischen den dokumentierten Eckwerten linear interpoliert; beim Halo Pro
   trifft dieselbe Rechnung alle in Ooni-Rezepten genannten Paare exakt. */
const CORE_MIN = 60, CORE_MAX = 300, CORE_STEPS = 20;
const CORE_INC = (CORE_MAX - CORE_MIN)/(CORE_STEPS - 1);
function rpmForStripes(st){
  const n = clamp(Math.round(st*2), 1, CORE_STEPS);        /* Rastung 1..20 */
  return Math.round(CORE_MIN + (n-1)*CORE_INC);
}
function stripesForRpm(rpm){
  const n = clamp(Math.round((rpm - CORE_MIN)/CORE_INC) + 1, 1, CORE_STEPS);
  return n/2;
}
function fmtSt(st){
  return (st % 1 === 0 ? String(st) : String(st).replace(".",",")) + " Strich" + (st === 1 ? "" : "e");
}
/* Ältere Programme hielten reine Drehzahlen — auf die nächste Rastung legen. */
function mixNormalize(){
  if(S.mix.dev !== undefined) delete S.mix.dev;   /* Altlast aus der Geräteauswahl */
  S.mix.steps.forEach(st => {
    if(st.k === "rest") return;
    if(typeof st.st !== "number") st.st = stripesForRpm(+st.rpm || 120);
    st.st = clamp(Math.round(st.st*2)/2, 0.5, 10);
    st.rpm = rpmForStripes(st.st);
  });
}
function fmtMin(v){
  if(v < 1) return Math.round(v*60)+" s";
  const m = Math.floor(v), sec = Math.round((v-m)*60);
  return sec ? m+":"+String(sec).padStart(2,"0")+" min" : m+" min";
}
function mixSummary(st){
  const m = (st || S).mix || defaults().mix;
  return m.steps.map(st => st.k === "rest"
    ? fmtMin(+st.min||0)+" Rast"
    : fmtMin(+st.min||0)+" @ "+fmtSt(+st.st||0)+" ("+(+st.rpm || rpmForStripes(+st.st||3))+" U/min)").join(" · ");
}
function mixTotal(){
  const m = S.mix || defaults().mix;
  return m.steps.reduce((a,st)=>a+(+st.min||0),0);
}
function mixActive(){
  const m = S.mix || defaults().mix;
  return m.steps.reduce((a,st)=>a+(st.k==="rest"?0:(+st.min||0)),0);
}
function renderMix(){
  const m = S.mix;
  if(focusIn($("mixSteps")) && $("mixSteps").children.length === m.steps.length){
    m.steps.forEach((st,i)=>{ const b = $("mixSteps").children[i].querySelector(".lab b"); if(b) b.textContent = st.rpm+" U/min"; });
  } else
  $("mixSteps").innerHTML = m.steps.map((st,i)=>{
    const rest = st.k === "rest";
    return '<div class="phase mix" data-i="'+i+'">'+
      '<label class="f"><span class="lab">Schritt '+(i+1)+
        (rest ? "" : ' <b class="u">'+st.rpm+' U/min</b>')+'</span>'+
        '<select class="mx" data-k="k">'+
          '<option value="mix"'+(rest?"":" selected")+'>Mischen</option>'+
          '<option value="rest"'+(rest?" selected":"")+'>Rast</option></select></label>'+
      '<label class="f"><span class="lab">Minuten</span><input type="number" inputmode="decimal" class="mx" data-k="min" min="0" max="60" step="0.5" value="'+st.min+'"></label>'+
      '<label class="f"><span class="lab">Striche</span><input type="number" inputmode="decimal" class="mx" data-k="st" min="0.5" max="10" step="0.5" value="'+
        (rest ? "" : st.st)+'"'+(rest?" disabled":"")+'></label>'+
      '<button class="xbtn" data-delmix="'+i+'"'+(m.steps.length<2?" disabled":"")+'>✕</button>'+
    '</div>';
  }).join("");
  const rest = mixTotal() - mixActive();
  let info = '<div class="note">'+fmtMin(mixTotal())+' insgesamt'+
    (rest > 0 ? ', davon '+fmtMin(mixActive())+' kneten' : '')+' · '+mixSummary()+'</div>';
  {
    info += '<div class="msg info"><span class="ic">·</span><span>Am Core ist ein <b>halber Strich eine Rastung</b> '+
      '(20 Stufen, 60–300 U/min), ein ganzer Strich also rund 25 U/min. Standard ist Oonis Vorgabe aus dem '+
      'Classic-Teig — dort für den Halo Pro mit 120 und 90 U/min angegeben, hier auf die nächstliegenden '+
      'Rastungen Deines Rads gelegt: <b>3 Striche</b> und <b>1,5 Striche</b>. '+
      'Die <b>Prozentangaben</b> aus Ooni-Rezepten stimmen an Deinem Rad nicht, weil der Pro bis 345 U/min dreht. '+
      'Die Werte zwischen 60 und 300 sind linear interpoliert, nicht nachgemessen.</span></div>'+
      '<div class="note">Striche → U/min: '+
      [0.5,1,2,3,4,5,6,7,8,9,10].map(v => (v===0.5?"½":v)+" = "+rpmForStripes(v)).join(" · ")+'</div>';
  }
  info += '<div class="msg info"><span class="ic">·</span><span>Dieses Programm trägt rechnerisch etwa '+
    '<b>+'+num(knetWaerme(),1)+' °C</b> Knetwärme ein. Damit der Teig bei '+num(+S.ddt,1)+' °C fertig wird, '+
    'braucht es Schüttwasser mit etwa <b>'+Math.round(waterTemp())+' °C</b>.'+
    (waterTemp() < 6 ? ' Also kaltes Wasser mit ein paar Eiswürfeln.' : '')+'</span></div>';
  if(knetWaerme() >= 9){
    info += '<div class="msg warn"><span class="ic">▲</span><span>Das ist viel Knetwärme. Prüf die Teigtemperatur '+
      'nach dem Kneten mit dem Thermometer — wenn sie deutlich über '+num(+S.ddt,1)+' °C liegt, kürzer oder '+
      'langsamer kneten statt das Wasser noch kälter zu machen.</span></div>';
  }
  $("mixInfo").innerHTML = info;
}

function planSummary(p, yG){
  const ph = (p.phases||[]).map(x => fmtH(+x.h||0)+"/"+num(+x.t||0,0)+"°").join(" + ");
  const pf = p.pf && p.pf.type && p.pf.type !== "none" ? " · "+(PF[p.pf.type]||{}).name : "";
  return (p.n||"?")+"×"+Math.round(+p.bw||0)+" g · "+num(+p.h||0,0)+" % · "+ph+
    " · Ballen "+((p.ballAfter|0) === 0 ? "sofort" : "nach Phase "+(p.ballAfter|0))+pf+
    (yG ? " · "+fmtG(yG)+" "+(p.pf && p.pf.type === "sour" ? "Anstellgut" : (YNAME[p.yeast]||"Hefe")) : "");
}
/* ===================== Rezeptliste ===================== */
function renderSaved(){
  const names = Object.keys(loadRecipes()).sort();
  $("saved").innerHTML = names.length
    ? '<div class="box">'+names.map(n => '<div class="logrow"><button class="r lade" data-load="'+esc(n)+'">'+esc(n)+'</button><button data-drop="'+esc(n)+'" aria-label="'+esc(n)+' löschen">✕</button></div>').join("")+'</div>'
    : '<p class="nt">Noch nichts gesichert.</p>';
}
/* Welche Vorlage steht gerade da? Backzeit und Küche zählen nicht mit. */
function vorlageKey(){
  const f = s => { const pf = s.pf.type === "poolish" || s.pf.type === "biga" ? { t:s.pf.type, s:s.pf.share, h:s.pf.hyd, p:pfPhases(s.pf, PF[s.pf.type]) } : s.pf.type;
    return JSON.stringify([+s.bw,+s.h,+s.salt,+s.oil,+s.sugar,s.phases.map(p=>[+p.h,+p.t]),s.ballAfter,pf]); };
  const p = PRESETS.find(p => f(p.s) === f(S)); return p ? p.key : "";
}

/* ===================== Teig starten / beenden ===================== */
const frei = s => JSON.parse(JSON.stringify(s));
const tagKurz = d => d.toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit"});
async function startRun(){
  if(S.run && !await HU.frage("Es läuft schon ein Teig, geknetet "+fmtWhen(new Date(S.run.start), new Date())+".\n\n"+
     "Ersetzen? Der alte wird ohne Protokolleintrag verworfen. Willst Du ihn eintragen, tipp erst unter Backen auf „Gebacken?“.", "Ersetzen", true)) return;
  /* Plan einfrieren: der Backen-Tab rechnet ab jetzt gegen diese Kopie, egal was in Planen geändert wird.
     tid: zwei Teige von zwei Geräten werden in der Cloud nie Feld für Feld gemischt. */
  const plan = frei(S); delete plan.run;
  S.run = { start: toLocal(new Date()), newBake: S.bake, plan, tid: Math.random().toString(36).slice(2,10),
            id: String(S.bake||"").replace(/\D/g,""), bake0: S.bake };
  HU.zeig("run");
}
function notiz(){ const v = ($("bakedNote").value||"").trim().slice(0,300); $("bakedNote").value = ""; return v || undefined; }
function bakedLog(r){
  const run = S.run; if(!run) return;
  const c = calc(run.plan), log = getLog();
  /* Datum aus dem echten Knetstart: Daran hängt die ganze App, und dort hat die Arbeit begonnen.
     Der Klickzeitpunkt kann Tage später liegen, wenn das Bewerten liegen bleibt. */
  const dTag = new Date(run.start);
  log.push({ d: tagKurz(isNaN(dTag) ? new Date() : dTag), r, m: mixSummary(run.plan), plan: frei(run.plan),
             start: run.start, bake: run.plan.bake, yG: c.pf.type === "sour" ? c.pf.weight : (c.yOv || c.yG),
             orig: run.orig || null, ts: new Date().toISOString(), note: notiz() });
  setLog(log);   /* zieht die Kalibrierung nach */
  delete S.run;
  HU.zeig("plan"); HU.melden("Im Backprotokoll eingetragen");
}
/* Plan aus Rezept oder Protokoll holen. Backzeit und laufender Teig gehören zur Küche, nicht zum Rezept;
   ältere Rezepte können noch ein run enthalten, das wird verworfen, nie übernommen. */
function planHolen(s){
  const keep = S.bake, run = S.run;
  S = sanitize(Object.assign(defaults(), frei(s))); S.bake = keep;
  delete S.run; if(run) S.run = run;
  HU.zeig("plan"); HU.melden("Als Plan geladen");
}

/* ===================== Eingaben ===================== */
const FELDER = ["n","bw","h","salt","oil","sugar","yeast","flourW","scale","bake","ddt","container","tflour","tkitchen","tTom","tMoz"];
ROOT.addEventListener("input", e => {
  const t = e.target;
  if(t.classList.contains("ph")) S.phases[+t.closest(".phase").dataset.i][t.dataset.k] = +t.value;
  else if(t.classList.contains("mx")){
    const st = S.mix.steps[+t.closest(".phase").dataset.i], k = t.dataset.k;
    st[k] = (k === "k") ? t.value : +t.value;
    if(k === "st") st.rpm = rpmForStripes(+t.value);
    if(k === "k" && t.value === "mix"){ if(typeof st.st !== "number") st.st = 3; if(!st.rpm) st.rpm = rpmForStripes(st.st); }
    if(k === "k") t.blur();          /* Auswahl fertig: Zeile neu bauen, Striche-Feld an oder aus */
  }
  else if(t.id === "yOv"){ const v = parseFloat(String(t.value).replace(",",".")); if(isFinite(v) && v > 0) S.yOv = v; else delete S.yOv; }
  else if(t.id === "pfShare") S.pf.share = +t.value;
  else if(t.id === "pfHyd") S.pf.hyd = +t.value;
  else if(t.id === "genH" || t.id === "genT"){ renderGen(); return; }
  else if(t.classList.contains("pfph")) S.pf.phases[+t.closest(".phase").dataset.pfi][t.dataset.k] = +t.value;
  else if(t.id === "newBake" || t.id === "realStart"){ if(!S.run || !t.value) return; S.run[t.id === "newBake" ? "newBake" : "start"] = t.value; }
  else if(FELDER.indexOf(t.id) >= 0) S[t.id] = (t.type === "number") ? +t.value : t.value;
  else return;
  render();
});
ROOT.addEventListener("keydown", e => { if(e.key === "Enter" && e.target.id === "recName"){ e.preventDefault(); $("saveBtn").click(); } });
ROOT.addEventListener("click", async e => {
  const t = e.target.closest("button"); if(!t) return;
  const d = t.dataset;
  if(d.preset){
    const p = PRESETS.find(x => x.key === d.preset); if(!p) return;
    /* Eine Vorlage ist ein Rezept: Teig, Vorteig, Gärplan und Knetprogramm werden gesetzt.
       Küchentemperatur, Waage, Hefesorte und Behälter gehören zur Küche und bleiben. */
    delete S.yOv;   /* eigene Hefemenge gilt nur für den Plan, den sie gemeint hat */
    S = sanitize(Object.assign(S, frei(p.s), { mix: defaults().mix }));
    S.bake = backzeitNachziehen(S);   /* 48-h-Vorlage auf eine Backzeit von morgen ergibt sonst nur eine rote Warnung */
    HU.zu(); HU.melden(p.name); return;
  }
  if(d.genh){ $("genH").value = d.genh; renderGen(); return; }
  if(d.gen !== undefined){
    const v = GEN[+d.gen]; if(!v) return;
    S.phases = frei(v.phases); S.ballAfter = v.ballAfter;
    delete S.yOv;                 /* eigene Hefemenge galt für den alten Plan */
    S.bake = backzeitNachziehen(S);
    HU.zu(); HU.melden("Plan übernommen"); return;
  }
  if(d.load){ const s = loadRecipes()[d.load]; if(s) planHolen(s); return; }
  if(d.relog !== undefined){ const e2 = getLog()[+d.relog]; if(e2 && e2.plan && e2.plan.phases) planHolen(e2.plan); return; }
  if(d.baked){ bakedLog(d.baked); return; }
  if(d.log){
    /* Nachtrag ohne Startzeit: nimmt den Plan aus Planen. */
    const log = getLog(), c = calc(S), plan = frei(S); delete plan.run;
    log.push({ d: tagKurz(new Date()), r: d.log, m: mixSummary(S), plan, bake: S.bake, yG: c.pf.type === "sour" ? c.pf.weight : (c.yOv || c.yG),
               ts: new Date().toISOString(), noStart: true, note: notiz() });
    setLog(log); HU.melden("Eingetragen"); render(); return;
  }
  if(d.notelog !== undefined){
    const ts = (getLog()[+d.notelog]||{}).ts, alt = (getLog()[+d.notelog]||{}).note;
    const v = await HU.eingabe("Notiz zum Teig — Rand, Boden, Aufziehen:", alt || "", "text", 300);
    if(v === null) return;                       /* Abbrechen lässt die alte Notiz stehen */
    const log = getLog(), x = log.find(q => q.ts === ts); if(!x) return;
    if(v.trim()) x.note = v.trim().slice(0,300); else delete x.note;
    setLog(log); render(); return;
  }
  if(d.dellog !== undefined){
    const ts = (getLog()[+d.dellog]||{}).ts;
    if(!await HU.frage("Eintrag löschen? Die Kalibrierung rechnet sich danach neu.", "Löschen", true)) return;
    setLog(getLog().filter(q => q.ts !== ts)); render(); return;
  }
  if(d.drop){
    if(!await HU.frage("Rezept „"+d.drop+"“ löschen?", "Löschen", true)) return;
    const r = loadRecipes(); delete r[d.drop]; saveRecipes(r); render(); return;
  }
  if(d.pf){
    const k = d.pf, f = PF[k];
    S.pf = k === "none" ? { type:"none" } : k === "sour" ? { type:"sour", hyd:100 } : { type:k, share:f.share, hyd:f.hyd, phases:frei(f.phases) };
  }
  else if(d.pfdel !== undefined){ if(S.pf.phases && S.pf.phases.length > 1) S.pf.phases.splice(+d.pfdel, 1); }
  else if(d.ball !== undefined) S.ballAfter = +d.ball;
  else if(d.del !== undefined){ if(S.phases.length > 1){ S.phases.splice(+d.del, 1); S.ballAfter = Math.min(S.ballAfter, S.phases.length-1); } }
  else if(d.delmix !== undefined){ if(S.mix.steps.length > 1) S.mix.steps.splice(+d.delmix,1); }
  else switch(t.id){
    case "addPfPhase": { const l = S.pf.phases[S.pf.phases.length-1]; S.pf.phases.push({ h:8, t: l.t > 12 ? 6 : 19 }); break; }   /* warm -> kalt, kalt -> warm */
    case "addMix": S.mix.steps.push({ k:"mix", min:1, st:3, rpm:rpmForStripes(3) }); break;
    case "addPhase": { const l = S.phases[S.phases.length-1]; S.phases.push({ h:2, t: l && l.t <= 10 ? 21 : 6 }); break; }
    case "yOvReset": delete S.yOv; break;
    case "runDrop":
      if(!await HU.frage("Teig verwerfen? Backen wird frei, ins Backprotokoll kommt nichts.", "Verwerfen", true)) return;
      delete S.run; HU.zeig("plan"); return;
    case "replanApply": applyReplan(); return;
    case "saveBtn": {
      const name = ($("recName").value||"").trim(); if(!name){ $("recName").focus(); return; }
      if(loadRecipes()[name] && !await HU.frage("„"+name+"“ gibt es schon. Überschreiben?", "Überschreiben")) return;
      /* Ein Rezept ist ein Plan, kein laufender Teig: S.run bleibt draußen. */
      const rec = frei(S); delete rec.run;
      const r = loadRecipes(); r[name] = rec; saveRecipes(r); $("recName").value = ""; HU.melden("Gesichert"); break;
    }
    case "icsBtn": downloadICS(); return;
    case "linkBtn": {
      persist(); const url = shareURL();
      try { if(navigator.share){ await navigator.share({ url }); return; } } catch(x){ if(x && x.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(url); HU.melden("Link kopiert"); } catch(x){ HU.eingabe("Link kopieren:", url); }
      return;
    }
    default: return;
  }
  render();
});

/* ===================== Kacheln ===================== */
const tagZeit = d => WD[d.getDay()]+", "+fmtClock(d);
const balken = c => '<div class="ph" role="img" aria-label="'+c.phases.map(p => fmtH(p.h)+" bei "+num(p.t,0)+" Grad").join(", dann ")+'">'+c.phases.map(p =>
  '<i style="flex:'+Math.max(p.h, c.totalH*0.13)+' 1 0;background:'+(p.t <= 12 ? "#a9d8f5" : p.t <= 18 ? "#d6e3b5" : "#ffc27a")+'">'+(p.h > c.totalH*0.45 ? fmtH(p.h)+" bei "+num(p.t,0)+" °C" : num(p.h, p.h%1 ? 1 : 0)+" h")+'</i>').join("")+'</div>';
function hinweise(c, st, isRun){ const m = messages(c, st, isRun); return { bad:m.filter(x=>x[0]==="bad").length, alle:m.filter(x=>x[0]==="bad"||x[0]==="warn").length }; }
/* Nur eine Kachel, wenn es etwas zu sagen gibt; sonst steht „Passt der Plan?“ unten in Ablauf bzw. Teig jetzt (data-mit) */
const planKachel = (n, breit) => n > 0 ? HU.kachel("ein","eye","Passt der Plan?",n+(n === 1 ? " Hinweis" : " Hinweise"),breit) : "";
function kurz(){
  if(!S.run) return "Nächster Plan: "+tagZeit(new Date(S.bake));
  const v = RUN || runView(S.run), late = v.start.getTime() + v.c.late*3600e3;
  return Date.now() > late ? "Dieser Teig ist durch. Wie war er?" : "Teig läuft, Backen "+tagZeit(v.bakeShown);
}
function seite(tab){
  const K = HU.kachel, kopf = HU.kopf;
  if(tab === "sam"){
    const r = Object.keys(loadRecipes()).length, l = getLog().length;
    return kopf("Pizza", HU.gross("Sammlung"))+'<div class="grid">'+K("rez","book","Pläne zum Laden",r+(r === 1 ? " Rezept" : " Rezepte"))+K("prot","clock","Backprotokoll",l+(l === 1 ? " Teig" : " Teige"))+HU.speicherKachel()+'</div>';
  }
  if(tab === "run"){
    if(!S.run) return kopf("Gerade läuft", HU.gross("kein Teig"), '<p class="kl">Unter Planen auf „Jetzt geknetet“ tippen, sobald der Teig aus der Maschine kommt.</p>'+HU.knopf("planen","plan","Zum Planen","wh"));
    const v = RUN || runView(S.run), c = v.c, now = new Date(), q = runStatus(c, v.run), late = v.start.getTime() + c.late*3600e3;
    let cur = -1; v.steps.forEach((s,i) => { if(now >= s.t) cur = i; });
    const nx = v.steps[cur+1], h = hinweise(c, v.st, true), durch = now > late;
    const hero = durch ? kopf("Backfenster ist vorbei", HU.gross("Wie war er?"), '<button class="go wh" data-s="bew">Teig bewerten</button>')
      : kopf(nx ? "Als Nächstes" : "Jetzt", HU.gross(nx ? nx.title : "Backen"), (nx ? '<div class="z">'+tagZeit(nx.t)+' · '+countdown(nx.t-now)+'</div>' : '<div class="z">Fenster bis '+tagZeit(new Date(late))+'</div>')+HU.knopf("kueche","big","Küchenmodus","wh"));
    return hero+(Math.abs(v.versatz) >= 0.25 ? HU.achtung("um", fmtH(Math.abs(v.versatz))+(v.versatz > 0 ? " später" : " früher")+" geknetet als geplant. Fertig "+tagZeit(v.bakeShown)+" statt "+tagZeit(v.bake)+".") : "")+'<div class="grid">'+
      K("lauf","temp","Teig jetzt",num(q.share,0)+" % gegangen")+K("abl","list","Ablauf",nx ? "Weiter "+tagZeit(nx.t) : "Backen")+
      K("um","shift","Backzeit ändern",tagZeit(v.bakeShown))+K("fert","eye","Ist er fertig?","So erkennst Du es")+
      K("zut","scale","Zutaten",Math.round(c.total)+" g Teig",!h.alle)+planKachel(h.alle)+
      K("bew","star","Gebacken?","Bewerten und abschließen",1)+'</div>';
  }
  const c = calc(S), bake = new Date(S.bake), start = new Date(bake - c.totalH*3600e3), erst = new Date(start - c.prefH*3600e3);
  const h = hinweise(c, S, false), vor = PRESETS.find(p => p.key === vorlageKey());
  const spaet = erst < Date.now() - 5*60e3 && !(S.run && S.run.bake0 === S.bake), andere = h.bad - (spaet ? 1 : 0), kalt = c.phases.reduce((a,p) => a + (p.t <= 12 ? p.h : 0), 0);
  return kopf("Backen am", HU.gross(isNaN(bake) ? "Zeit wählen" : tagZeit(bake), "zeit"), balken(c)+'<div class="tm"><span>'+(c.prefH ? "Vorteig " : "Kneten ")+tagZeit(erst)+'</span><span>Backen</span></div>')+
    (spaet ? HU.achtung("zeit","Für diese Uhrzeit hättest Du schon anfangen müssen. Tippe hier für eine spätere Zeit oder einen kürzeren Plan.") : "")+
    (andere > 0 ? HU.achtung("ein", andere === 1 ? "Mit dem Plan stimmt etwas nicht. Ansehen" : andere+" Dinge am Plan stimmen nicht. Ansehen") : "")+
    '<h2 class="gl">Dein Plan</h2><div class="grid">'+K("vor","book","Vorlage",vor ? vor.name.replace(/ · .*/,"") : "Eigener Plan",1)+
    K("teig","ball","Pizzen",c.n+" × "+Math.round(c.bw)+" g")+K("gaer","temp","Gärplan",fmtH(c.totalH)+(kalt ? kalt < c.totalH ? ", "+num(kalt, kalt%1 ? 1 : 0)+" h kalt" : ", alles kalt" : ""))+
    K("vort","jar","Vorteig",c.pf.type === "none" ? "Ohne" : c.pf.name)+K("knet","knead","Kneten",fmtMin(mixTotal()))+'</div>'+
    '<h2 class="gl">Das kommt heraus</h2><div class="grid">'+K("zut","scale","Zutaten",c.pf.type === "sour" ? fmtG(c.pf.weight)+" Anstellgut" : fmtG(c.yOv || c.yG)+" Hefe")+
    K("abl","list","Ablauf",(c.prefH ? "Start " : "Kneten ")+tagZeit(erst))+(andere > 0 ? "" : planKachel(h.alle - (spaet ? 1 : 0), 1))+'</div>'+
    '<h2 class="gl">Dazu</h2><div class="grid">'+K("bel","cart","Belag und Einkauf","für "+c.n)+K("link","share","Als Link","Plan teilen")+'</div>'+
    HU.knopf("geknetet","check","Jetzt geknetet")+'<p class="nt">Tippen, sobald der Teig aus der Maschine kommt. Schon länger her? Trotzdem tippen und unter „Backzeit ändern“ die Uhrzeit eintragen.</p>';
}
function sub(k){
  const v = VIEW === "run" && RUN ? RUN : null, c = v ? v.c : calc(S);
  return ({ teig:Math.round(c.total)+" g Teig, "+num(c.h, c.h%1 ? 1 : 0)+" % Wasser", zut:c.n+" × "+Math.round(c.bw)+" g", gaer:fmtH(c.totalH)+(c.prefH ? " + "+fmtH(c.prefH)+" Vorteig" : ""), abl:"Antippen zeigt, wie es geht",
    zeit:"Der Plan rechnet von hier zurück", knet:MIXNAME, vort:c.pf.name, bel:"für "+c.n+" Pizzen", lauf:"geknetet "+(v ? tagZeit(v.start) : ""), vor:"Ein Tipp stellt alles ein", rez:"Antippen lädt den Plan" })[k];
}

/* ===================== Anschluss an die Hülle ===================== */
function normal(){ S = sanitize(S); mixNormalize(); }
/* Gleich wie frisch installiert? Backzeit zählt nicht, die zieht von selbst nach. */
const ohneZeit = s => { const o = Object.assign({}, s); delete o.bake; return kanon(o); };
let LEER = ""; { const alt = S; S = defaults(); normal(); LEER = ohneZeit(S); S = alt; }
boot(); mixNormalize();
const paket = l => Object.fromEntries(l.map(e => [e.ts, e])), liste = o => Object.values(o).sort((a,b) => a.ts < b.ts ? -1 : 1);
if(getLog().some(e => !e.ts)) setLog(getLog());
return {
  wurzel: ROOT, ausLink, render, seite, sub, kurz, kueche: renderKitchen, kfertig(){}, laeuft: () => !!S.run,
  tab(v){ VIEW = v; render(); },
  tut(x){ if(x === "geknetet") startRun(); },
  doks: () => ({ "pizza": S, "pizza-rezepte": loadRecipes(), "pizza-log": paket(getLog()) }),
  leer: (id, d) => id === "pizza" ? ohneZeit(d) === LEER : !Object.keys(d).length,
  uebernehmen(id, d){
    if(id === "pizza"){ S = Object.assign(defaults(), d); normal(); }
    else if(id === "pizza-rezepte") saveRecipes(d); else setLog(liste(d));
    render();
  },
  neu(){ boot(); mixNormalize(); GEMERKT = JSON.stringify(S); render(); },
  sicherung: () => ({ app:"teigplaner", v:1, exported:new Date().toISOString(), cal:getCal(), log:getLog(), recipes:loadRecipes(), last:S }),
  zaehlen(d){ return "Pizza: "+Object.keys(d.recipes||{}).length+" Rezepte, "+(d.log||[]).length+" Protokolleinträge"+(d.last && d.last.run ? ", ein laufender Teig" : ""); },
  /* d.cal wird ignoriert: der Wert ergibt sich aus dem mitgelesenen Protokoll und wäre sonst doppelt gezählt. */
  laden(d){
    if(d.recipes && typeof d.recipes === "object") saveRecipes(Object.assign(loadRecipes(), d.recipes));
    if(Array.isArray(d.log)){
      const da = getLog(), kern = e => kanon([e.d, e.r, e.start, e.m]), neu = d.log.filter(e => e && !da.some(x => e.ts ? x.ts === e.ts : kern(x) === kern(e)));
      const alle = neu.concat(da); setLog(alle.some(e => !e.ts) ? alle : alle.sort((a,b) => a.ts < b.ts ? -1 : 1));
    }
    if(d.last && d.last.phases){ const run = S.run; S = Object.assign(defaults(), frei(d.last)); if(run) S.run = run; normal(); if(!(S.run && S.bake === S.run.bake0)) S.bake = backzeitNachziehen(S); }
    render();
  }
};
})();
