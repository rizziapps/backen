/* Hülle: Kacheln, Karten von unten, Abfragen, Küchenmodus, Cloud, Sicherung. Weiß nichts über Teig.
   Pizza und Brot (pizza.js, brot.js) sind zwei getrennte Teile mit derselben Schnittstelle:
   { wurzel, seite(tab), sub(karte), kurz(), render(), tab(v), kueche(), kfertig(), tut(id, knopf), doks(), uebernehmen(d), leer(id, dok), sicherung(), laden(d) }
   Nur der Teil, der gerade offen ist, hängt mit seinen Karten im Dokument (sonst gäbe es doppelte ids). */
"use strict";
const FASSUNG = '27.12.2026 j';
/* Gemeinsamer Speicher aller rizziapps-Apps (Repo turnier, cloud/ANLEITUNG.md). Leer = nur auf diesem Gerät. */
const WORKER_URL = window.TEST_URL ?? 'https://speicher.rjtp6r9s9h.workers.dev/';
const P={home:'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',plan:'M5 4h14v17H5zM9 2v4M15 2v4M9 11h6M9 15h4',fire:'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-4 1-8z',book:'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M9 8h6',list:'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',ball:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3.5 9c5 3 12 3 17 0M3.5 15c5-3 12-3 17 0',jar:'M7 3h10v4H7zM6 7h12l1 3v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-9zM5 13h14',knead:'M4 12h16a8 8 0 0 1-16 0zM12 12V8a2 2 0 1 1 2-2M8 21h8',temp:'M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0zM12 10v7',scale:'M4 21h16l-2-11H6zM7 10a5 5 0 0 1 10 0M12 17l2-3',check:'M4 12l5 5L20 6',star:'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z',cart:'M3 4h2l2.500 11h10L20 7H6M9 20h.01M17 20h.01',clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',cal:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',share:'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',big:'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',shift:'M4 8h13l-3-3M20 16H7l3 3',eye:'M2 12c4-7 16-7 20 0-4 7-16 7-20 0zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',plus:'M12 5v14M5 12h14',save:'M12 3v12M8 11l4 4 4-4M4 17v4h16v-4',r:'M9 5l7 7-7 7',x:'M6 6l12 12M18 6L6 18',swap:'M7 4L3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7',ppl:'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2 20c0-8 14-8 14 0M17 11a3 3 0 0 0 0-6M19 20c0-3-1-5-3-6',cup:'M7 3h10v6a5 5 0 0 1-10 0zM7 5H3c0 4 2 5 4 5M17 5h4c0 4-2 5-4 5M12 14v4M8 21h8',tab:'M3 5h18v14H3zM3 10h18M9 5v14',tree:'M4 5h5v5h6M4 19h5v-5h6v-4M15 12h5',rule:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',dice:'M4 4h16v16H4zM8 8h.01M16 16h.01M12 12h.01'};
Object.assign(P, { cloud:'M7 19a5 5 0 0 1-.5-9.950A6 6 0 0 1 18 10a4.500 4.500 0 0 1-.5 9z', trash:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14', phone:'M7 2h10v20H7zM11 18h2', key:'M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM11 12l9-9M16 7l3 3', warn:'M12 4l9 16H3zM12 10v4M12 17h.01', edit:'M4 20h4L19 9l-4-4L4 16zM13 7l4 4' });
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const pizza=`<svg class="art" viewBox="0 0 200 200" aria-hidden="true"><circle cx="104" cy="108" r="92" fill="#8f1f10"/><circle cx="100" cy="100" r="92" fill="#d98b3f"/><path d="M100 8a92 92 0 0 0-92 92c0 12 2 24 7 35C8 70 60 22 130 13a92 92 0 0 0-30-5z" fill="#f0b266"/><circle cx="100" cy="100" r="74" fill="#d9402a"/><circle cx="100" cy="100" r="74" fill="none" stroke="#b52a17" stroke-width="4"/>${[[70,64,17],[122,58,14],[138,104,18],[92,108,20],[60,122,13],[112,150,15]].map(([x,y,r])=>`<ellipse cx="${x+2}" cy="${y+3}" rx="${r}" ry="${r*.85}" fill="#a52514"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*.85}" fill="#fff3dc"/><ellipse cx="${x-r*.25}" cy="${y-r*.25}" rx="${r*.45}" ry="${r*.3}" fill="#fff"/>`).join('')}${[[98,78,20],[122,128,-50],[66,94,80],[86,144,10]].map(([x,y,a])=>`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-14 0Q0-13 15 0 0 12-14 0z" fill="#3c7a34"/><path d="M-12 0H12" stroke="#8cc26c" stroke-width="1.600"/></g>`).join('')}${[[24,72],[52,24],[168,60],[178,122],[40,166],[128,182]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="7" ry="4.500" fill="#6e3212" opacity=".75"/>`).join('')}</svg>`;
const brot=`<svg class="art" viewBox="0 0 200 200" aria-hidden="true"><ellipse cx="103" cy="112" rx="94" ry="84" fill="#4a240a"/><ellipse cx="100" cy="102" rx="94" ry="84" fill="#b9682a"/><path d="M100 18C48 18 6 56 6 102c0 10 2 20 6 29C14 74 66 34 140 26a104 104 0 0 0-40-8z" fill="#dc9550"/>${[-46,0,46].map(d=>`<g transform="translate(${100+d} ${100+d*.12}) rotate(18)"><path d="M0-56Q22 0 0 56-22 0 0-56z" fill="#f6dcae"/><path d="M0-56Q22 0 0 56 8 0 0-56z" fill="#e3b878"/><path d="M0-56Q-22 0 0 56" fill="none" stroke="#7a3d12" stroke-width="4"/></g>`).join('')}<g fill="#fff" opacity=".55"><circle cx="40" cy="78" r="3"/><circle cx="70" cy="44" r="2.500"/><circle cx="122" cy="48" r="3"/><circle cx="160" cy="84" r="2.500"/><circle cx="34" cy="120" r="2.500"/><circle cx="150" cy="140" r="3"/><circle cx="80" cy="160" r="2.500"/></g></svg>`;
const BILD = { pizza, brot };
const el = i => document.getElementById(i);

const HU = (() => {
  let ART = 'pizza', TAB = 'start', KARTE = null, zuletzt = null, CODE = '', FEHLER = '';
  const app = () => ART === 'brot' ? BROT : PIZZA;
  const tippt = () => { const a = document.activeElement; return !!a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName); };

  /* ---------- Bausteine ---------- */
  const kachel = (k, i, l, b, w) => `<button class="tile${w?' w':''}" data-s="${k}"><span class="ic">${ic(i)}</span>${w?`<span><small>${l}</small><b>${b}</b></span><span class="r">${ic('r')}</span>`:`<small>${l}</small><b>${b}</b>`}</button>`;
  const knopf = (x, i, t, l) => `<button class="go${l?' '+l:''}" data-x="${x}">${ic(i)}${t}</button>`;
  const achtung = (k, t) => `<button class="achtung" data-s="${k}">${ic('warn')}<span>${t}</span>${ic('r')}</button>`;
  const gross = (t, k) => { const c = 'big' + (t.length > 34 ? ' xs' : t.length > 18 ? ' s' : ''); return k ? `<button class="${c}" data-s="${k}">${t} ${ic('edit')}</button>` : `<div class="${c}">${t}</div>`; };
  const kopf = (p, g, rest) => `<div class="hero">${BILD[ART]}<div class="top"><button class="pill" data-tab="start" aria-label="Zur Auswahl Pizza oder Brot">${ic('swap')}${ART === 'brot' ? 'Brot' : 'Pizza'}</button><span></span><button class="pill" data-s="cloud" aria-label="Speicherung">${ic('cloud')}<span class="dot ${cloud.zustand()}"></span></button></div><p>${p}</p>${g}${rest||''}</div>`;
  const speicherKachel = () => kachel('cloud', 'cloud', 'Pizza und Brot zusammen', '<span class="ck">' + cloudKurz() + '</span>', 1);
  const fuss = () => `<p class="fuss">Fassung ${FASSUNG}</p>`;
  /* Aufklappbare Schritte. Bleibt gleich, was schon dasteht, wird nichts neu gebaut; Offenes bleibt offen. */
  function liste(e, a){
    const auf = [...e.querySelectorAll('details')].map(d => d.open);
    bauen(e, a.map(s => `<details class="${s.k||''}"><summary><time>${s.zeit}</time><b>${s.titel}</b>${ic(/\bdone\b/.test(s.k||'') ? 'check' : 'r')}</summary><div class="wie">${s.text||''}</div></details>`).join(''),
      () => [...e.querySelectorAll('details')].forEach((d, i) => { if (auf[i]) d.open = true; }));
  }
  function bauen(e, html, danach){ if (e._h === html) return; e._h = html; e.innerHTML = html; if (danach) danach(); }

  /* ---------- Karten ---------- */
  function wurzel(id){
    const w = document.createElement('div'); w.append(el(id).content.cloneNode(true));
    w.querySelectorAll('[data-ic]').forEach(b => b.insertAdjacentHTML('afterbegin', ic(b.dataset.ic)));
    w.querySelectorAll('label.z').forEach(l => { const i = l.querySelector('input'), s = document.createElement('span'), n = l.querySelector('.lab').firstChild.textContent.trim(); s.className = 'st'; i.replaceWith(s);
      s.innerHTML = `<button type="button" data-schritt="-1" aria-label="${n} weniger">−</button><button type="button" data-schritt="1" aria-label="${n} mehr">+</button>`; s.children[0].after(i); });
    return w;
  }
  const offen = () => document.body.classList.contains('open');
  const pane = () => el('sb').querySelector(`[data-pane="${KARTE}"]`);
  function kopfzeile(){
    if (!KARTE) return; const p = pane(); if (!p) return;
    if (KARTE === 'cloud') cloudKarte();
    bauen(el('sh'), `<div><span class="ic">${ic(p.dataset.i)}</span><span><b id="stt">${p.dataset.t}</b><small>${KARTE === 'cloud' ? cloudKurz() : app().sub(KARTE) || ''}</small></span><button class="x" data-zu aria-label="Schließen">${ic('x')}</button></div>`);
  }
  function oeffnen(k){
    if (!offen()) zuletzt = k; KARTE = k; FEHLER = CODE = '';
    app().render();
    el('sb').querySelectorAll('.pane').forEach(p => { const mit = (p.dataset.mit || '').split(' ').includes(TAB + '-' + k); p.classList.toggle('mit', mit); p.classList.toggle('an', mit || p.dataset.pane === k); });
    el('sh')._h = ''; kopfzeile(); el('sb').scrollTop = 0;
    document.body.classList.add('open'); document.body.style.overflow = 'hidden'; el('sh').querySelector('.x').focus({ preventScroll:true });
  }
  function zu(){
    if (!offen()) return; if (tippt()) document.activeElement.blur();
    KARTE = null; CODE = ''; document.body.classList.remove('open'); document.body.style.overflow = ''; el('sheet').style.transform = '';
    app().render(); const b = document.querySelector(`#m [data-s="${zuletzt}"]`); if (b) b.focus({ preventScroll:true });
  }
  let uhr; const melden = t => { el('toast').textContent = t; el('toast').classList.add('s'); clearTimeout(uhr); uhr = setTimeout(() => el('toast').classList.remove('s'), 2200); };

  /* ---------- Abfragen (statt confirm/prompt/alert) ---------- */
  function dialog(text, o){
    return new Promise(fertig => {
      const d = el('dlg'), vorher = document.activeElement;
      d.innerHTML = `<form><p>${esc(text)}</p>${o.typ === 'lang' ? '<textarea rows="4" id="dfeld"></textarea>' : o.typ ? `<input type="${o.typ}" id="dfeld">` : ''}<button class="go${o.rot?' rot':''}" value="1">${o.ja}</button>${o.nein ? `<button type="button" class="go l">${o.nein}</button>` : ''}</form>`;
      const f = d.querySelector('#dfeld'), ende = v => { d.className = ''; d.innerHTML = ''; if (vorher && vorher.isConnected) vorher.focus({ preventScroll:true }); fertig(v); };
      if (f) { f.value = o.wert || ''; if (o.max) f.maxLength = o.max; }
      d.querySelector('form').onsubmit = e => { e.preventDefault(); ende(f ? f.value : true); };
      if (o.nein) d.querySelector('.l').onclick = () => ende(f ? null : false);
      d.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); ende(o.typ ? null : false); } if (e.key === 'Tab') { const q = [...d.querySelectorAll('button,input,textarea')], i = q.indexOf(document.activeElement); e.preventDefault(); q[(i + (e.shiftKey ? -1 : 1) + q.length) % q.length].focus(); } };
      d.className = 's'; (f || d.querySelector('button')).focus({ preventScroll:true });
    });
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const frage = (t, ja = 'Ja', rot) => dialog(t, { ja, nein:'Abbrechen', rot });
  const eingabe = (t, wert, typ = 'text', max) => dialog(t, { ja:'Übernehmen', nein:'Abbrechen', typ, wert, max });
  const hinweis = t => dialog(t, { ja:'Verstanden' });

  /* ---------- Küchenmodus: groß, ein Blick. Hält den Bildschirm an (Safari ab iOS 16.4). ---------- */
  let WACH = null;
  async function wach(an){ try { if (an && navigator.wakeLock && !WACH) { WACH = await navigator.wakeLock.request('screen'); WACH.addEventListener('release', () => { WACH = null; }); } else if (!an && WACH) { await WACH.release(); WACH = null; } } catch (e) { WACH = null; } }
  const kan = () => el('kit').classList.contains('s');
  function kueche(){
    const h = app().kueche(); if (!h) return kzu();
    el('kit').classList.add('s'); document.body.style.overflow = 'hidden';
    bauen(el('kin'), h); wach(true);
  }
  function kzu(){ el('kit').classList.remove('s'); document.body.style.overflow = ''; wach(false); }

  /* ---------- Cloud ---------- */
  const ZUST = { gut:['Alles gespeichert','Liegt bei Cloudflare.'], wartet:['Wird gespeichert','Auf diesem Gerät ist es schon sicher.'], fehler:['Keine Verbindung','Auf diesem Gerät ist alles gespeichert. Es geht zu Cloudflare, sobald wieder Verbindung da ist.'], abgemeldet:['Nicht verbunden','Dieses Gerät muss neu verbunden werden.'], aus:['Nur auf diesem Gerät','Der Cloud-Speicher ist noch nicht eingerichtet.'] };
  const cloudKurz = () => ZUST[cloud.zustand()][0], vierer = c => c.replace(/(.{4})(?=.)/g, '$1 ');
  const teil = id => id[0] === 'b' ? BROT : PIZZA;
  const cloud = Cloud({ url: WORKER_URL, app: 'backen',
    lesen: () => ({ ...PIZZA.doks(), ...BROT.doks() }),
    schreiben: d => { for (const id in d) teil(id).uebernehmen(id, d[id]); malen(); },
    leer: (id, dok) => teil(id).leer(id, dok),
    zeigen: () => { document.querySelectorAll('.dot').forEach(e => { e.className = 'dot ' + cloud.zustand(); }); document.querySelectorAll('.ck').forEach(e => { e.textContent = cloudKurz(); });
      if (cloud.zustand() === 'gut') merk('gut', Date.now()); if (KARTE === 'cloud' && !tippt()) kopfzeile(); } });
  const merk = (k, v) => { try { localStorage.setItem('backen_' + k, String(v)); } catch (e) {} }, hol = k => +localStorage.getItem('backen_' + k) || 0;
  function cloudKarte(){
    const z = cloud.zustand(), k = cloud.konto(), exp = hol('exp');
    bauen(el('ctext'), `<div class="box"><div class="row"><span><b>${ZUST[z][0]}</b><small>${ZUST[z][1]}</small></span><span class="dot ${z}"></span></div></div>`
      + (z === 'fehler' ? knopf('sync','cloud','Nochmal versuchen','l') : '')
      + (k.rettung ? `<p class="lb">Dein Rettungscode</p><div class="box"><div class="code k">${vierer(k.rettung)}</div></div><p class="nt">Damit bekommst Du alles zurück, auch wenn das iPhone weg ist. Bewahre ihn außerhalb des Handys auf. Er gilt nur für diese App, jede App hat ihren eigenen.</p>${knopf('kopieren','share','Code kopieren','l')}`
        : k.token ? '<p class="lb">Rettungscode</p><p class="nt">Den Code zeigt nur das Gerät, das ihn angelegt hat. Du kannst einen neuen machen, der alte gilt dann nicht mehr.</p>' + knopf('rettung','key','Neuen Rettungscode machen','l') : '')
      + `<p class="lb">Anderes Gerät verbinden</p>${CODE ? `<div class="box"><div class="code">${vierer(CODE)}</div></div><p class="nt">Auf dem anderen Gerät hier unten eingeben. Gilt 10 Minuten.</p>` : knopf('code','phone','Code anzeigen','l')}`);
    bauen(el('cfehler'), FEHLER ? `<span class="warnt">${FEHLER}</span>` : 'Liegen unter dem Code schon Rezepte und Verlauf, ersetzen sie die auf diesem Gerät.');
    bauen(el('sinfo'), (exp ? 'Letzte Datei: ' + new Date(exp).toLocaleDateString('de-DE') + '. ' : '') + 'Eine Datei für Pizza und Brot zusammen. Hier liest Du auch die Sicherungen aus dem alten Teigplaner und dem alten Brotplaner ein.');
  }
  const CFEHL = { code_unbekannt:'Diesen Code gibt es nicht.', code_abgelaufen:'Der Code ist abgelaufen, bitte einen neuen anzeigen.' };
  const versuch = async f => { FEHLER = ''; try { await f(); } catch (e) { FEHLER = CFEHL[e.code] || 'Keine Verbindung, bitte später nochmal.'; } kopfzeile(); };
  /* Änderungen an Rezepten, Verlauf oder laufendem Teig */
  function geaendert(wichtig){ if (wichtig) merk('chg', Date.now()); cloud.geaendert(); }
  /* Erinnerung an die Sicherungsdatei nur, solange nichts in der Cloud liegt */
  const mahnen = () => BROT.needBackup(hol('chg') || null, Math.max(hol('exp'), hol('gut')) || null, hol('snooze') || null, Date.now());

  /* ---------- Sicherungsdatei ---------- */
  const alles = () => ({ app:'backen', v:1, exported:new Date().toISOString(), pizza:PIZZA.sicherung(), brot:BROT.sicherung() });
  function gesichert(t){ merk('exp', Date.now()); melden(t); app().render(); }
  async function sichern(){
    const text = JSON.stringify(alles(), null, 1), name = 'backen-' + new Date().toISOString().slice(0, 10) + '.json';
    try { const f = new File([text], name, { type:'application/json' });
      if (navigator.canShare && navigator.canShare({ files:[f] })) { await navigator.share({ files:[f], title:'Backen-Sicherung' }); return gesichert('Gesichert'); }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type:'application/json' })); a.download = name;
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); gesichert('Gesichert');
  }
  async function einlesen(raw){
    let d = null; try { d = JSON.parse(raw); } catch (e) {}
    const o = d && ({ backen:{ pizza:d.pizza, brot:d.brot }, teigplaner:{ pizza:d }, brotplaner:{ brot:d } })[d.app];
    if (!o) return void hinweis('Das ist keine Sicherung vom Teigplaner, vom Brotplaner oder von dieser App.');
    const was = [o.pizza && PIZZA.zaehlen(o.pizza), o.brot && BROT.zaehlen(o.brot)].filter(Boolean).join('\n');
    if (!await frage('Sicherung vom ' + (d.exported ? new Date(d.exported).toLocaleDateString('de-DE') : '?') + ' einlesen?\n\n' + was + '\n\nWas schon hier ist, bleibt. Nur der gerade eingestellte Plan wird ersetzt.', 'Einlesen')) return;
    if (o.pizza) PIZZA.laden(o.pizza); if (o.brot) BROT.laden(o.brot);
    if (!o.pizza) ART = 'brot'; else if (!o.brot) ART = 'pizza';
    geaendert(true); hinein(); zu(); zeig('sam'); melden('Eingelesen');
  }

  /* Beim Runterziehen zeigt iOS die Farbe von <body> (deckt es, zählt <html> nicht; darum malt #app den Seitengrund; breiter als #app nie färben): oben die des Farbstreifens (wie Listen und Recipes), weiter unten die der Seite */
  function zugFarbe(){
    const h = document.documentElement, f = innerWidth <= 480 && scrollY <= Math.max(0, (h.scrollHeight - innerHeight) / 2) ? getComputedStyle(document.getElementById('oben')).backgroundColor : '';
    if (h.dataset.zug !== f) { h.dataset.zug = f; h.style.backgroundColor = document.body.style.backgroundColor = f; }
  }
  addEventListener('scroll', zugFarbe, { passive: true }); addEventListener('resize', zugFarbe); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', zugFarbe);
  /* ---------- Seiten ---------- */
  const START = [['start','home','Start'],['plan','plan','Planen'],['run','fire','Backen'],['sam','book','Sammlung']];
  function malen(){
    const b = document.body, start = TAB === 'start';
    if (b.dataset.k !== ART || b.hasAttribute('data-start') !== start) { b.dataset.k = ART; b.toggleAttribute('data-start', start); const o = el('oben'); o.replaceWith(o.cloneNode()); }   // neu einsetzen: iOS liest die Farbe nur dann neu
    const wahl = (k, n, a) => `<button class="pick ${k}" data-art="${k}">${BILD[k]}<b>${n}</b><em>${a.kurz()}</em></button>`;
    bauen(el('m'), (TAB === 'start'
      ? `<div class="stop"><h1>Was backst Du?</h1><button class="pill hell" data-s="cloud" aria-label="Speicherung">${ic('cloud')}<span class="dot ${cloud.zustand()}"></span></button></div>${mahnen() ? `<div class="box mahn"><p><b>Noch nicht gesichert.</b> Deine Rezepte liegen nur auf diesem Gerät, solange die Cloud nicht verbunden ist.</p>${knopf('sichern','save','In Datei sichern','l')}${knopf('spaeter','clock','Später','l')}</div>` : ''}${wahl('pizza','Pizza',PIZZA)}${wahl('brot','Brot',BROT)}`
      : app().seite(TAB)) + (TAB === 'start' || TAB === 'sam' ? fuss() : ''));
    bauen(el('nav'), START.map(([v,i,l]) => `<button data-tab="${v}" class="${TAB === v ? 'on' : ''}"${TAB === v ? ' aria-current="page"' : ''}>${ic(i)}${l}</button>`).join(''));
    kopfzeile(); if (kan()) kueche(); zugFarbe();
  }
  /* Karten des offenen Teils einhängen, die des anderen aushängen */
  function hinein(){ const w = app().wurzel; if (w.parentNode !== el('sb')) { (ART === 'brot' ? PIZZA : BROT).wurzel.remove(); el('sb').append(w); } }
  function zeig(t, art){ if (art) ART = art; hinein(); if (offen()) zu(); TAB = t; app().tab(t === 'run' ? 'run' : 'plan'); (ART === 'brot' ? PIZZA : BROT).render(); malen(); scrollTo(0, 0); }

  const TUT = {
    sync: () => versuch(() => cloud.abgleich()), code: () => versuch(async () => { CODE = await cloud.code(); }), rettung: () => versuch(() => cloud.neueRettung()),
    async kopieren(){ try { await navigator.clipboard.writeText(vierer(cloud.konto().rettung)); melden('Code kopiert'); } catch (e) { melden('Kopieren ging nicht, bitte abschreiben'); } },
    verbinden(){ const c = el('ccode').value; if (c.trim()) return versuch(async () => { await cloud.anmelden(c); el('ccode').value = ''; el('ccode').blur(); melden('Verbunden'); }); },
    sichern, spaeter(){ merk('snooze', Date.now() + 3*864e5); malen(); },
    datei: () => el('sdatei').click(),
    async textkopie(){ const t = JSON.stringify(alles()); try { await navigator.clipboard.writeText(t); gesichert('Kopiert'); } catch (e) { eingabe('Text kopieren:', t, 'lang'); } },
    async textrein(){ const t = await eingabe('Gesicherten Text hier einfügen:', '', 'lang'); if (t && t.trim()) einlesen(t); },
    kueche, planen: () => zeig('plan'), backen: () => zeig('run')
  };
  function start(){
    el('sb').append(wurzel('t-cloud'));
    el('sdatei').addEventListener('change', e => { const f = e.target.files[0]; if (f) f.text().then(einlesen); e.target.value = ''; });
    document.addEventListener('click', e => {
      if (e.target.id === 'dim') return zu();
      const b = e.target.closest('button'); if (!b || b.closest('#dlg')) return; const d = b.dataset;
      if ('zu' in d) zu(); else if ('kzu' in d) kzu();
      else if (d.art) { ART = d.art; zeig(app().laeuft() ? 'run' : 'plan'); }
      else if (d.tab) zeig(d.tab);
      else if (d.s) oeffnen(d.s);
      else if (d.schritt) { const i = b.parentNode.querySelector('input'), s = +(i.dataset.um || i.step || 1), n = i.value === '' ? +(i.dataset.von || i.min) : Math.round((+i.value + s*d.schritt)*100)/100; i.value = Math.min(+i.max, Math.max(+i.min, n)); i.dispatchEvent(new Event('input', { bubbles:true })); }
      else if (d.x) { if (TUT[d.x]) TUT[d.x](b); else if (d.x === 'kfertig') app().kfertig(); else app().tut(d.x, b); }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.id === 'ccode') { e.preventDefault(); TUT.verbinden(); }
      if (e.key === 'Escape') { if (kan()) kzu(); else zu(); }
      if (e.key === 'Tab' && offen()) { const q = [...el('sheet').querySelectorAll('button:not(:disabled),input,select,textarea,summary')].filter(x => x.offsetParent), a = q[0], z = q.at(-1);
        if (e.shiftKey && document.activeElement === a) { z.focus(); e.preventDefault(); } else if (!e.shiftKey && document.activeElement === z) { a.focus(); e.preventDefault(); } }
    });
    /* ± lässt die Tastatur in Ruhe; nach unten wischen schließt */
    const sheet = el('sheet'); let y0 = null, dy = 0;
    sheet.addEventListener('touchstart', e => { y0 = e.target.closest('#sh') || (el('sb').scrollTop <= 0 && !e.target.closest('input,select,textarea')) ? e.touches[0].clientY : null; dy = 0; }, { passive:true });
    sheet.addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy < 0) { y0 = null; dy = 0; sheet.style.transition = sheet.style.transform = ''; return; } sheet.style.transition = 'none'; sheet.style.transform = `translateY(${dy}px)`; }, { passive:true });
    const los = () => { sheet.style.transition = sheet.style.transform = ''; if (dy > 100) zu(); y0 = null; dy = 0; };
    sheet.addEventListener('touchend', los); sheet.addEventListener('touchcancel', los);
    /* „jetzt“ und Countdown nachziehen, aber nie mitten ins Tippen hinein */
    const takt = () => { if (!document.hidden && !tippt()) { PIZZA.render(); BROT.render(); malen(); } else if (!document.hidden && kan()) kueche(); };
    setInterval(takt, 30000);
    document.addEventListener('visibilitychange', () => { takt(); if (!document.hidden && kan()) wach(true); });
    /* Zweites Fenster im selben Browser */
    addEventListener('storage', e => { if (!e.key || tippt()) return; if (e.key.startsWith('backen_pizza')) PIZZA.neu(); else if (e.key.startsWith('backen_brot')) BROT.neu(); });
    if (PIZZA.ausLink) zeig('plan', 'pizza'); else zeig('start');
    cloud.start();
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
  }
  return { start, oeffnen, malen, zeig, zu, melden, frage, eingabe, hinweis, liste, bauen, wurzel, kachel, knopf, achtung, gross, kopf, speicherKachel, geaendert, tab: () => TAB, art: () => ART, karte: () => KARTE, cloud: () => cloud };
})();
