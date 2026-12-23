'use strict';

/* =====================================================================
   1. Rechner: reine Funktionen ohne Oberfläche (siehe tests/tests.js)
   ===================================================================== */
const Rechner = (() => {
  const H = 3600e3;
  const EPS = 1e-9;
  const R = { m: 0.68, w: 0.55 };
  const LANGSAM = 0.1, SCHNELL = 0.2;           // Abbau in ‰ pro Stunde
  const ARTEN = {
    bier: { name: 'Bier', ml: 500, vol: 5 },
    wein: { name: 'Wein', ml: 200, vol: 12 },
    shot: { name: 'Shot', ml: 40, vol: 40 },
  };

  const gramm = (ml, vol) => ml * vol / 100 * 0.8;
  const summe = drinks => drinks.reduce((s, d) => s + gramm(d.ml, d.vol), 0);
  const promille = (g, p) => g / (p.kg * R[p.sex]);

  // Promille zum Zeitpunkt t. Vorsichtig: Getränke, die laut Uhrzeit erst nach t
  // liegen, zählen trotzdem voll mit (nurBisher = true lässt sie weg, fürs Diagramm).
  function wert(drinks, t, abbau, p, nurBisher = false) {
    const liste = drinks
      .filter(d => !nurBisher || d.t <= t)
      .map(d => ({ t: Math.min(d.t, t), g: gramm(d.ml, d.vol) }))
      .sort((a, b) => a.t - b.t);
    let c = 0, vorher = null;
    for (const d of liste) {
      if (vorher !== null) c = Math.max(0, c - abbau * (d.t - vorher) / H);
      c += promille(d.g, p);
      vorher = d.t;
    }
    if (vorher !== null) c = Math.max(0, c - abbau * (t - vorher) / H);
    return c < EPS ? 0 : c;
  }

  // Zeitpunkt, ab dem rechnerisch nichts mehr übrig ist (null ohne Getränke)
  function nullZeit(drinks, abbau, p) {
    if (!drinks.length) return null;
    const letzte = Math.max(...drinks.map(d => d.t));
    return letzte + wert(drinks, letzte, abbau, p) / abbau * H;
  }

  // Eckpunkte der Kurve von a bis b, Sprünge bei Getränken inklusive
  function kurve(drinks, a, b, abbau, p) {
    const pkt = [[a, wert(drinks, a, abbau, p, true)]];
    const zeiten = [...new Set(drinks.map(d => d.t))].filter(t => t > a && t < b).sort((x, y) => x - y);
    const abwaerts = ziel => {
      const [t0, c0] = pkt[pkt.length - 1];
      const t1 = t0 + c0 / abbau * H;
      if (c0 > 0 && t1 < ziel) pkt.push([t1, 0]);
      pkt.push([ziel, Math.max(0, c0 - abbau * (ziel - t0) / H)]);
    };
    for (const t of zeiten) {
      abwaerts(t);
      pkt.push([t, wert(drinks, t, abbau, p, true)]);
    }
    abwaerts(b);
    return pkt;
  }

  function ampel(gkg, restOben, ziel) {
    if (gkg >= 0.85 - EPS || restOben > 0) return 'rot';
    if (gkg >= 0.5 - EPS || (ziel === 'best' && gkg >= 0.25 - EPS)) return 'gelb';
    return 'gruen';
  }

  const schlafStufe = gkg => gkg >= 0.85 - EPS ? 2 : gkg >= 0.5 - EPS ? 1 : 0;

  // Gesamtbild für einen Abend
  function lage(drinks, p, plan, langsamNur = false) {
    const g = summe(drinks);
    const gkg = g / p.kg;
    const letzte = drinks.length ? Math.max(...drinks.map(d => d.t)) : -Infinity;
    const bett = Math.max(plan.schlaf, letzte);
    const oben = wert(drinks, plan.training, LANGSAM, p);
    return {
      g, gkg,
      vorAbbau: promille(g, p),
      unten: wert(drinks, plan.training, langsamNur ? LANGSAM : SCHNELL, p),
      oben,
      schlafH: Math.max(0, (plan.training - bett) / H),
      schlaf: schlafStufe(gkg),
      ampel: ampel(gkg, oben, plan.ziel),
    };
  }

  // Stresstest-Szenario. "Später" verschiebt alle Getränke und das Schlafen.
  function szenario(drinks, p, plan, o, jetzt) {
    const s = (o.spaeter || 0) * H;
    const extra = ARTEN[o.sorte || 'bier'];
    const ds = drinks.map(d => ({ ...d, t: d.t + s }));
    for (let i = 0; i < (o.mehr || 0); i++) ds.push({ art: o.sorte || 'bier', ml: extra.ml, vol: extra.vol, t: jetzt + s });
    const neu = { ...plan, schlaf: plan.schlaf + s, training: plan.training - (o.frueher || 0) * H };
    return { ...lage(ds, p, neu, !!o.langsam), kurz: !!o.kurz, drinks: ds, plan: neu };
  }

  const RANG = { gruen: 0, gelb: 1, rot: 2 };

  function kipppunkte(drinks, p, plan, sorte, jetzt) {
    const basis = szenario(drinks, p, plan, {}, jetzt);
    const erste = (feld, werte) => {
      let stand = basis.ampel;
      const treffer = [];
      for (const w of werte) {
        const a = szenario(drinks, p, plan, { sorte, [feld]: w }, jetzt).ampel;
        if (RANG[a] > RANG[stand]) { treffer.push({ ab: w, ampel: a }); stand = a; }
      }
      return treffer;
    };
    const viertel = bis => Array.from({ length: bis * 4 }, (_, i) => (i + 1) / 4);
    return {
      basis: basis.ampel,
      mehr: erste('mehr', [1, 2, 3, 4]),
      spaeter: erste('spaeter', viertel(3)),
      frueher: erste('frueher', viertel(4)),
      nullOben: nullZeit(drinks, LANGSAM, p),
    };
  }

  // Einfluss in Stunden: Um wie viel rückt das Training näher an den Restalkohol?
  // Beim Abbau: Abstand zwischen langsamer und schneller Schätzung.
  function einfluss(drinks, p, plan, o, jetzt) {
    const basis = drinks.length ? nullZeit(drinks, LANGSAM, p) : jetzt;
    const stunden = opt => {
      const s = szenario(drinks, p, plan, opt, jetzt);
      if (!s.drinks.length) return 0;
      return Math.max(0, (Math.max(jetzt, nullZeit(s.drinks, LANGSAM, p)) - Math.max(jetzt, basis)) / H + (plan.training - s.plan.training) / H);
    };
    const gewaehlt = o.mehr || o.spaeter || o.frueher || o.langsam;
    const w = gewaehlt ? o : { mehr: 1, spaeter: 1, frueher: 2, langsam: true };
    const liste = [];
    if (w.mehr) liste.push({ faktor: 'mehr', menge: w.mehr, h: stunden({ mehr: w.mehr, sorte: o.sorte }) });
    if (w.spaeter) liste.push({ faktor: 'spaeter', menge: w.spaeter, h: stunden({ spaeter: w.spaeter }) });
    if (w.frueher) liste.push({ faktor: 'frueher', menge: w.frueher, h: drinks.length ? w.frueher : 0 });
    if (w.langsam) liste.push({ faktor: 'langsam', h: drinks.length ? Math.max(0, (basis - Math.max(jetzt, nullZeit(drinks, SCHNELL, p))) / H) : 0 });
    return { gewaehlt: !!gewaehlt, liste: liste.sort((a, b) => b.h - a.h) };
  }

  function limitStatus(g, limit) {
    if (g > limit + EPS) return 'ueber';
    if (limit > 0 && g >= limit - EPS) return 'erreicht';
    if (limit > 0 && g >= limit * 0.75 - EPS) return 'nah';
    return 'ok';
  }

  /* ---------- Eingaben ---------- */

  // Komma oder Punkt als Dezimalzeichen; alles andere ist ungültig (NaN)
  function zahl(text) {
    const s = String(text ?? '').trim();
    return /^\d{1,6}([.,]\d{1,4})?$/.test(s) ? Number(s.replace(',', '.')) : NaN;
  }

  const zwei = n => String(n).padStart(2, '0');
  function alsLokal(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}T${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
  }
  // Liefert { ms } oder { fehler }. Erkennt Uhrzeiten, die es bei der Umstellung
  // auf Sommerzeit nicht gibt.
  function vonLokal(text) {
    const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(String(text ?? ''));
    if (!m) return { fehler: 'Bitte Datum und Uhrzeit angeben.' };
    const ms = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime();
    if (!Number.isFinite(ms)) return { fehler: 'Bitte Datum und Uhrzeit prüfen.' };
    if (alsLokal(ms) !== m[0]) return { fehler: 'Diese Uhrzeit gibt es wegen der Zeitumstellung nicht.' };
    return { ms };
  }

  const zf = (n, s) => n.toLocaleString('de-DE', { minimumFractionDigits: s, maximumFractionDigits: s });

  // Pflicht sind nur Alter, Gewicht und Geschlecht. roh: Textwerte aus dem Formular
  function pruefeProfil(roh) {
    const f = {}, w = { alter: zahl(roh.alter), kg: zahl(roh.kg), sex: roh.sex };
    if (!Number.isInteger(w.alter)) f.alter = 'Bitte dein Alter in ganzen Jahren angeben.';
    else if (w.alter < 18) f.alter = 'Diese Seite ist erst ab 18.';
    else if (w.alter > 110) f.alter = 'Bitte prüfe dein Alter.';
    if (Number.isNaN(w.kg)) f.kg = 'Bitte dein Gewicht angeben, zum Beispiel 72,5.';
    else if (w.kg < 35 || w.kg > 250) f.kg = 'Bitte ein Gewicht von 35 bis 250 kg angeben.';
    if (!R[w.sex]) f.sex = 'Bitte auswählen, die Formel braucht den Wert.';
    return { ok: Object.keys(f).length === 0, werte: w, fehler: f };
  }

  // Vor dem Start muss die Schlafenszeit in der Zukunft liegen, danach darf sie vorbei sein
  function pruefeZeiten(plan, jetzt, laeuft) {
    const f = {}, { schlaf: s, training: t } = plan;
    if (!laeuft && s <= jetzt) f.schlaf = 'Diese Zeit ist schon vorbei. Prüfe auch das Datum.';
    else if (s < jetzt - 24 * H || s > jetzt + 48 * H) f.schlaf = 'Bitte prüfe das Datum: Es geht um diesen Abend.';
    if (t <= jetzt) f.training = 'Das Training muss in der Zukunft liegen.';
    else if (t > jetzt + 96 * H) f.training = 'Bitte prüfe das Datum: höchstens 4 Tage im Voraus.';
    else if (t <= s) f.training = 'Das Training muss nach der Schlafenszeit liegen.';
    return f;
  }

  // Liefert einen Fehlertext oder ''. maxLimit: bisheriges Limit nach dem Start, sonst null
  function pruefeLimit(g, p, maxLimit = null) {
    if (typeof g !== 'number' || !Number.isFinite(g) || g < 0) return 'Bitte ein Limit in Gramm angeben. 0 heißt: heute kein Alkohol.';
    if (maxLimit !== null && g > maxLimit + EPS) return 'Der Abend läuft schon. Dein Limit kannst du jetzt nur noch senken.';
    if (promille(g, p) >= 2 - EPS) return 'Damit wären rechnerisch 2 ‰ möglich. Dort droht eine Alkoholvergiftung. Bitte plane weniger.';
    return '';
  }

  function pruefeGetraenk(roh) {
    const f = {}, ml = zahl(roh.ml), vol = zahl(roh.vol);
    if (Number.isNaN(ml)) f.ml = 'Bitte die Menge angeben, zum Beispiel 330.';
    else if (ml < 10) f.ml = 'Bitte in Milliliter angeben: 0,5 l sind 500 ml.';
    else if (ml > 2000) f.ml = 'Bitte höchstens 2000 ml pro Eintrag.';
    if (Number.isNaN(vol)) f.vol = 'Bitte den Alkoholgehalt angeben, zum Beispiel 4,9.';
    else if (vol <= 0 || vol > 96) f.vol = 'Bitte einen Wert über 0 bis 96 angeben.';
    if (!f.ml && !f.vol && gramm(ml, vol) > 250) f.vol = 'Das ist für ein Getränk unrealistisch viel. Bitte prüfen.';
    return { ok: Object.keys(f).length === 0, ml, vol, fehler: f };
  }

  function pruefeTrinkzeit(text, jetzt, beginn) {
    const z = vonLokal(text);
    if (z.fehler) return z;
    if (z.ms > jetzt + 60e3) return { fehler: 'Diese Uhrzeit liegt in der Zukunft. Prüfe auch das Datum.' };
    if (z.ms < Math.min(beginn, jetzt) - 24 * H) return { fehler: 'Das liegt zu weit zurück. Prüfe auch das Datum.' };
    return { ms: Math.min(z.ms, jetzt) };
  }

  /* ---------- Gespeicherte Daten prüfen ---------- */

  const istZahl = (x, a, b) => typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b;
  const istZeit = x => istZahl(x, 1.5e12, 1e13);
  const istGetraenk = d => !!d && typeof d === 'object' && istZahl(d.id, 1, 1e9) &&
    istZahl(d.ml, 1, 2000) && istZahl(d.vol, 0.0001, 96) && istZeit(d.t);

  const KAPUTT = 'Die gespeicherten Daten waren beschädigt. Bitte gib alles noch einmal ein, auch schon Getrunkenes.';
  const sauber = (x, max) => typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : '';

  // Ein Abend: liefert { stand, meldung }. Kaputtes wird verworfen, nie stillschweigend.
  function leseAbend(s) {
    const kaputt = { stand: null, meldung: KAPUTT };
    if (!s || typeof s !== 'object' || s.v !== 1) return kaputt;
    const p = s.profil, plan = s.plan;
    const gut = p && istZahl(p.alter, 18, 110) && istZahl(p.kg, 35, 250) && R[p.sex] &&
      plan && istZeit(plan.schlaf) && istZeit(plan.training) && plan.training > plan.schlaf &&
      ['hin', 'normal', 'best'].includes(plan.ziel) && (s.limit === null || istZahl(s.limit, 0, 1000)) &&
      istZeit(s.beginn) && typeof s.laeuft === 'boolean';
    if (!gut) return kaputt;
    const roh = Array.isArray(s.drinks) ? s.drinks : [];
    const drinks = [], ids = new Set();
    for (const d of roh) {
      if (!istGetraenk(d) || ids.has(d.id)) continue;
      ids.add(d.id);
      drinks.push({ id: d.id, art: ARTEN[d.art] ? d.art : 'eigenes', ml: d.ml, vol: d.vol, t: d.t, ...benannt(d) });
    }
    const verlauf = (Array.isArray(s.verlauf) ? s.verlauf : []).filter(e => e && (
      (e.typ === 'neu' && istZahl(e.id, 1, 1e9)) || (e.typ === 'weg' && istGetraenk(e.d)) ||
      (e.typ === 'zeit' && istZahl(e.id, 1, 1e9) && istZeit(e.t))));
    return {
      stand: { v: 1, laeuft: s.laeuft, profil: { alter: p.alter, kg: p.kg, sex: p.sex },
        plan: { schlaf: plan.schlaf, training: plan.training, ziel: plan.ziel },
        limit: s.limit, limitText: sauber(s.limitText, 200),
        vorhaben: (Array.isArray(s.vorhaben) ? s.vorhaben : []).filter(d => istGetraenk({ ...d, id: 1, t: 2e12 })).slice(0, 30)
          .map(d => ({ art: ARTEN[d.art] ? d.art : 'eigenes', ml: d.ml, vol: d.vol, ...benannt(d) })),
        beginn: s.beginn, drinks, verlauf },
      meldung: drinks.length < roh.length || !Array.isArray(s.drinks)
        ? 'Ein Teil der gespeicherten Getränke war beschädigt und fehlt. Bitte prüfe die Liste.' : '',
    };
  }

  const benannt = d => sauber(d.name, 24) && !ARTEN[d.art] ? { name: sauber(d.name, 24) } : {};
  const neuePerson = id => ({ id, name: '', getraenke: [], stand: null });

  // Alles, was gespeichert ist: { alles: { v, aktiv, personen }, meldung }.
  // Das alte Format (ein einzelner Abend ohne Person) wird übernommen.
  function lesen(text) {
    const leer = meldung => ({ alles: { v: 2, aktiv: 1, personen: [neuePerson(1)] }, meldung });
    if (text === null || text === undefined) return leer('');
    let a;
    try { a = JSON.parse(text); } catch { return leer(KAPUTT); }
    if (a?.v === 1) {
      const { stand, meldung } = leseAbend(a);
      return { alles: { v: 2, aktiv: 1, personen: [{ ...neuePerson(1), stand }] }, meldung };
    }
    if (a?.v !== 2 || !Array.isArray(a.personen)) return leer(KAPUTT);
    const personen = [], ids = new Set(), meldungen = [];
    for (const p of a.personen) {
      if (!p || !istZahl(p.id, 1, 1e9) || ids.has(p.id)) { meldungen.push(KAPUTT); continue; }
      ids.add(p.id);
      const pers = { ...neuePerson(p.id), name: sauber(p.name, 20) };
      for (const g of Array.isArray(p.getraenke) ? p.getraenke : []) {
        if (g && sauber(g.name, 24) && istZahl(g.ml, 1, 2000) && istZahl(g.vol, 0.0001, 96)) pers.getraenke.push({ name: sauber(g.name, 24), ml: g.ml, vol: g.vol });
      }
      if (p.stand !== null && p.stand !== undefined) {
        const r = leseAbend(p.stand);
        pers.stand = r.stand;
        if (r.meldung) meldungen.push(pers.name ? `Profil „${pers.name}“: ${r.meldung}` : r.meldung);
      }
      personen.push(pers);
    }
    if (!personen.length) return leer(KAPUTT);
    return { alles: { v: 2, aktiv: ids.has(a.aktiv) ? a.aktiv : personen[0].id, personen }, meldung: [...new Set(meldungen)].join(' ') };
  }

  function pruefeName(name, personen, id) {
    const n = sauber(name, 20), andere = personen.filter(p => p.id !== id);
    if (!n && andere.length) return { name: n, fehler: 'Bitte gib einen Namen an, damit ihr euch nicht verwechselt.' };
    if (n && andere.some(p => p.name.toLowerCase() === n.toLowerCase())) return { name: n, fehler: 'Diesen Namen gibt es schon auf diesem Gerät.' };
    return { name: n };
  }

  // Gemerkte Getränke: gleicher Name ersetzt den alten Eintrag, höchstens 12
  function merkeGetraenk(liste, d) {
    const n = sauber(d.name, 24);
    return n ? [...liste.filter(g => g.name.toLowerCase() !== n.toLowerCase()), { name: n, ml: d.ml, vol: d.vol }].slice(-12) : liste;
  }

  // Zeiten für einen neuen Abend, mit den Uhrzeiten vom letzten Mal als Gewohnheit
  function vorschlag(jetzt, letzter) {
    const abend = new Date(jetzt);
    if (abend.getHours() < 5) abend.setDate(abend.getDate() - 1);
    const um = (tage, h, min) => new Date(abend.getFullYear(), abend.getMonth(), abend.getDate() + tage, h, min).getTime();
    const viertel = 15 * 60e3, frueh = Math.ceil((jetzt + H) / viertel) * viertel;
    const s = letzter ? new Date(letzter.schlaf) : null, t = letzter ? new Date(letzter.training) : null;
    const schlaf = Math.max(frueh, s ? um(s.getHours() < 12 ? 1 : 0, s.getHours(), s.getMinutes()) : um(0, 23, 30));
    let training = t ? um(1, t.getHours(), t.getMinutes()) : um(1, 17, 0);
    if (training <= schlaf) training = um(1, 17, 0);
    if (training <= schlaf) training = um(2, 17, 0);
    return { schlaf, training };
  }

  // Zeiten zum Antippen. Feste Uhrzeiten, damit beim Tippen nichts verrutscht;
  // alles andere geht über „Andere“.
  function zeitwahl(jetzt, plan, laeuft) {
    const bezug = new Date(plan.training > jetzt ? plan.schlaf : vorschlag(jetzt, plan).schlaf);
    const tag = bezug.getDate() - (bezug.getHours() < 12 ? 1 : 0);
    const um = (plus, h, min) => new Date(bezug.getFullYear(), bezug.getMonth(), tag + plus, h, min).getTime();
    return {
      schlaf: [um(0, 22, 30), um(0, 23, 30), um(1, 0, 30), um(1, 1, 30)].filter(t => laeuft || t > jetzt).map(ms => ({ ms })),
      training: [['früh', 8], ['mittags', 12], ['nachmittags', 17], ['abends', 19]].map(([name, h]) => ({ name, ms: um(1, h, 0) }))
        .filter(o => o.ms > jetzt && o.ms > plan.schlaf),
    };
  }

  // Neue Schlafenszeit: Liegt das Training dann davor, rückt es auf die nächste passende Zeit
  function mitSchlaf(jetzt, plan, schlaf, laeuft) {
    const neu = { ...plan, schlaf };
    if (neu.training <= schlaf) neu.training = zeitwahl(jetzt, { ...neu, training: Infinity }, laeuft).training[0]?.ms ?? schlaf + 9 * H;
    return neu;
  }

  // n Zeitpunkte gleichmäßig von..bis. Ein einzelnes Getränk zählt vorsichtig am Ende.
  function verteile(n, von, bis) {
    return Array.from({ length: n }, (_, i) => n === 1 ? bis : Math.round(von + (bis - von) * i / (n - 1)));
  }

  // Aus dem Vorhaben werden Getränke mit angenommenen Zeiten: gleichmäßig über den
  // Abend (höchstens 4 h), das letzte 30 min vor dem Schlafen. beginn: wenn der Abend läuft.
  function planGetraenke(vorhaben, plan, jetzt, beginn = null) {
    const ab = beginn ?? jetzt, bis = Math.max(ab, plan.schlaf - H / 2);
    const von = beginn ?? Math.min(bis, Math.max(jetzt, plan.schlaf - 4 * H));
    return verteile(vorhaben.length, von, bis).map((t, i) => ({ ...vorhaben[i], id: i + 1, t }));
  }

  const nenne = d => ARTEN[d.art] ? ARTEN[d.art].name : d.name || `${zf(d.ml, 0)} ml mit ${d.vol.toLocaleString('de-DE')} %`;
  // Gleiche Getränke zusammenfassen: [{ d, n, name }]
  function gruppiere(liste) {
    const g = new Map();
    for (const d of liste) {
      const k = [d.art, d.name || '', d.ml, d.vol].join('|');
      if (g.has(k)) g.get(k).n++; else g.set(k, { d, n: 1, name: nenne(d) });
    }
    return [...g.values()];
  }
  const beschreibe = liste => gruppiere(liste).map(g => `${g.n} × ${g.name}`).join(', ');

  // Leerer Abend. Körperangaben, Ziel und gewohnte Uhrzeiten bleiben.
  function neuerAbend(profil, jetzt, letzter) {
    return { v: 1, laeuft: false, profil, plan: { ...vorschlag(jetzt, letzter), ziel: letzter?.ziel || 'normal' },
      limit: null, limitText: '', vorhaben: [], beginn: jetzt, drinks: [], verlauf: [] };
  }

  // Ein nie gestarteter Abend von früher soll nicht mit alten Zeiten weiterleben
  function aktuell(s, jetzt) {
    return s && !s.laeuft && s.plan.schlaf <= jetzt ? neuerAbend(s.profil, jetzt, s.plan) : s;
  }

  /* ---------- Einträge ändern ---------- */

  const merke = (s, e) => { s.verlauf.push(e); if (s.verlauf.length > 200) s.verlauf.shift(); };
  function eintragen(s, d) {
    const id = Math.max(0, ...s.drinks.map(x => x.id), ...s.verlauf.map(e => e.id || e.d.id)) + 1;
    s.drinks.push({ id, art: d.art, ml: d.ml, vol: d.vol, t: d.t, ...benannt(d) });
    merke(s, { typ: 'neu', id });
    return id;
  }
  function entfernen(s, id) {
    const d = s.drinks.find(x => x.id === id);
    if (!d) return;
    s.drinks = s.drinks.filter(x => x.id !== id);
    merke(s, { typ: 'weg', d });
  }
  function zeitAendern(s, id, t) {
    const d = s.drinks.find(x => x.id === id);
    if (!d || d.t === t) return;
    merke(s, { typ: 'zeit', id, t: d.t });
    d.t = t;
  }
  function zurueck(s) {
    const e = s.verlauf.pop();
    if (!e) return false;
    if (e.typ === 'neu') s.drinks = s.drinks.filter(x => x.id !== e.id);
    if (e.typ === 'weg') s.drinks.push(e.d);
    if (e.typ === 'zeit') { const d = s.drinks.find(x => x.id === e.id); if (d) d.t = e.t; }
    return true;
  }

  return { H, R, ARTEN, LANGSAM, SCHNELL, gramm, summe, promille, wert, nullZeit, kurve, ampel, schlafStufe,
    lage, szenario, kipppunkte, einfluss, limitStatus, zahl, alsLokal, vonLokal, pruefeProfil, pruefeZeiten, pruefeLimit, pruefeGetraenk,
    pruefeTrinkzeit, lesen, neuePerson, pruefeName, merkeGetraenk, vorschlag, zeitwahl, mitSchlaf, neuerAbend, aktuell, verteile, planGetraenke,
    gruppiere, beschreibe, eintragen, entfernen, zeitAendern, zurueck, zf };
})();

/* =====================================================================
   2. Oberfläche
   ===================================================================== */
if (typeof document !== 'undefined') (() => {
  const R = Rechner, { H, ARTEN, zf } = R;
  const SCHLUESSEL = 'trinken-training';
  const $ = id => document.getElementById(id);
  const AMPEL = { gruen: 'normal', gelb: 'Intensität reduzieren', rot: 'pausieren' };
  const FARBE = { gruen: 'Grün', gelb: 'Gelb', rot: 'Rot' };

  /* ---------- Speicher ---------- */
  // alles = alle Profile. "wer" gilt nur für diesen Tab, damit ein Wechsel in einem
  // zweiten Tab hier nicht unbemerkt bei der falschen Person einträgt.
  let speicherOk = true, ladeMeldung = '', alles, wer, stand;
  const person = () => alles.personen.find(p => p.id === wer);
  function laden() {
    let text = null;
    try { text = window.localStorage.getItem(SCHLUESSEL); } catch { speicherOk = false; }
    const r = R.lesen(text);
    ladeMeldung = r.meldung;
    return text === null ? null : r.alles;
  }
  function nimm(neu) {
    alles = neu;
    if (!person()) wer = alles.aktiv;
    stand = R.aktuell(person().stand, Date.now());
  }
  function sichern() {
    person().stand = stand;
    alles.aktiv = wer;
    try { window.localStorage.setItem(SCHLUESSEL, JSON.stringify(alles)); speicherOk = true; }
    catch { speicherOk = false; }
  }
  nimm(laden() || R.lesen(null).alles);
  if (speicherOk) {                              // Schreiben kann auch einzeln blockiert sein
    try { localStorage.setItem(SCHLUESSEL + '-test', '1'); localStorage.removeItem(SCHLUESSEL + '-test'); }
    catch { speicherOk = false; }
  }
  // Ein zweiter Tab kann inzwischen etwas eingetragen haben: vor Änderungen neu lesen.
  // Liefert false, wenn das Profil dort gelöscht wurde.
  function auffrischen() {
    if (!speicherOk) return true;
    const alt = ladeMeldung, vorher = wer, neu = laden();
    if (neu) nimm(neu); else ladeMeldung = alt;
    return wer === vorher;
  }

  /* ---------- Hilfen ---------- */
  function el(tag, attr = {}, ...kinder) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attr)) {
      if (k === 'text') e.textContent = v;
      else if (k === 'klick') e.addEventListener('click', v);
      else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...kinder.filter(Boolean));
    return e;
  }
  const g0 = g => `${zf(g, Math.abs(g - Math.round(g)) < 0.05 ? 0 : 1)} g`;
  const std = h => `${zf(h, Math.abs(h - Math.round(h)) < 0.05 ? 0 : 1)} h`;
  // Über 3 ‰ keine genauen Zahlen: Die Formel gibt das nicht her.
  const eine = c => c <= 0 ? '0' : c < 0.01 ? 'unter 0,01' : c > 3 ? 'über 3' : zf(c, 2);
  function spanne(a, b) {
    const x = eine(a), y = eine(b);
    if (x === y) return `${y} ‰`;
    return b < 0.01 ? '0 bis unter 0,01 ‰' : `${x} bis ${y} ‰`;
  }
  const uhr = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const tagUhr = t => `${new Date(t).toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')}, ${uhr(t)} Uhr`;
  const name = d => ARTEN[d.art] ? ARTEN[d.art].name : d.name || 'Eigenes';
  const menge = d => `${zf(d.ml, 0)} ml, ${d.vol.toLocaleString('de-DE')} %`;
  const marke = (a, kurz) => el('span', { class: 'marke', 'data-ampel': a, text: kurz ? FARBE[a] : `${FARBE[a]}: ${AMPEL[a]}` });
  const aktiv = () => !!(stand && stand.laeuft);

  /* ---------- Dialoge, Kurzinfo ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-notfall], [data-zu]');
    if (!b) return;
    if (b.hasAttribute('data-notfall')) { if (!$('d-notfall').open) $('d-notfall').showModal(); }
    else b.closest('dialog').close();
  });
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

  let infoUhr = 0;
  function kurzinfo(text, mitZurueck) {
    const k = $('kurzinfo');
    k.firstElementChild.textContent = text;
    k.lastElementChild.hidden = !mitZurueck;
    k.hidden = false;
    clearTimeout(infoUhr);
    infoUhr = setTimeout(() => { k.hidden = true; }, 7000);
  }

  /* ---------- Ansichten ---------- */
  let ansicht = 'plan';
  function zeige(neu, feld) {
    const vorher = ansicht;
    ansicht = stand ? neu : 'plan';
    $('kurzinfo').hidden = true;
    document.body.dataset.ansicht = ansicht;
    for (const a of ['heute', 'plan']) $('ansicht-' + a).hidden = a !== ansicht;
    // Vorher stehen die Getränke oben, damit beim Antippen nichts verrutscht. Am Abend unten, beim Daumen.
    if (ansicht === 'plan') $('buehne').insertBefore($('eintragen'), $('ampelkarte')); else $('buehne').append($('eintragen'));
    $('eintragen').hidden = !stand;
    $('t-eintragen').textContent = ansicht === 'plan' ? 'Was hast du vor?' : 'Getränk eintragen';
    $('eintragen-text').hidden = ansicht !== 'plan';
    $('rueckgaengig').hidden = ansicht === 'plan';
    document.querySelectorAll('[data-ansicht]').forEach(b => {
      if (b === document.body) return;
      b.disabled = !stand && b.dataset.ansicht !== 'plan';
      if (b.dataset.ansicht === ansicht) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    geist = null;
    if (ansicht === 'plan' && (vorher !== 'plan' || gefuelltFuer !== wer)) planFuellen();
    $('tafel').scrollTop = 0;
    window.scrollTo(0, 0);
    zeichnen();
    if (feld) { const f = $(feld); f.scrollIntoView({ block: 'center' }); (f.matches('input') ? f : f.querySelector('[aria-pressed=true]') || f.querySelector('button'))?.focus({ preventScroll: true }); }
  }
  document.querySelectorAll('nav [data-ansicht]').forEach(b => b.addEventListener('click', () => zeige(b.dataset.ansicht)));

  /* ---------- Heute ---------- */
  function warnung(text, schlimm, knopf) {
    return el('div', { class: 'hinweis' + (schlimm ? ' schlimm' : '') }, el('p', { text }),
      knopf && el('button', { type: 'button', class: 'knopf notfallklein', 'data-notfall': true, text: 'Was tun im Notfall?' }));
  }

  // Nur neu setzen, wenn sich etwas ändert: Sonst liest der Screenreader alles alle 15 s vor.
  function setzeMeldung(ziel, schluessel, bauen) {
    if (ziel.dataset.stand === schluessel) return;
    ziel.dataset.stand = schluessel;
    ziel.replaceChildren(...bauen());
  }

  function zeichneMeldungen() {
    const m = [];
    if (!speicherOk) m.push('Dein Browser blockiert das Speichern. Die Seite funktioniert, aber beim Neuladen ist alles weg.');
    if (ladeMeldung) m.push(ladeMeldung);
    setzeMeldung($('meldungen'), m.join('|'), () => m.map(t => warnung(t)));
  }

  // Begründung der Ampel, gleich für Plan, Szenario und Abend
  function grundText(l, ziel) {
    const teile = [];
    if (l.oben > 0) teile.push(`Beim Training kann noch Restalkohol da sein (${spanne(l.unten, l.oben)}).`);
    if (l.gkg >= 0.85 - 1e-9) teile.push(`${zf(l.gkg, 2)} g/kg: Schlaf und Erholung können deutlich leiden.`);
    else if (l.gkg >= 0.5 - 1e-9) teile.push(`${zf(l.gkg, 2)} g/kg: Der Schlaf kann gestört sein.`);
    else if (ziel === 'best' && l.gkg >= 0.25 - 1e-9) teile.push(`${zf(l.gkg, 2)} g/kg: Für dein Ziel rechnet die Faustregel strenger.`);
    if (!teile.length) teile.push('Unter den Schwellen der Faustregel und rechnerisch kein Restalkohol beim Training.');
    return teile.join(' ');
  }
  function urteil(a, rubrik, titel, text) {
    $('ampelkarte').hidden = false;
    if (a) $('ampelkarte').dataset.ampel = a; else delete $('ampelkarte').dataset.ampel;
    $('ampel-wann').textContent = rubrik;
    $('ampel-titel').textContent = titel || `${FARBE[a]}: ${AMPEL[a]}`;
    $('ampel-grund').textContent = text;
    $('ampel-hinweis').hidden = !a;
  }
  const limitName = () => stand.limitText || (stand.limit === 0 ? 'kein Alkohol' : g0(stand.limit));

  function zeichneHeute() {
    const jetzt = Date.now(), { drinks, profil: p, plan, limit } = stand;
    const l = R.lage(drinks, p, plan);
    const unten = R.wert(drinks, jetzt, R.SCHNELL, p), oben = R.wert(drinks, jetzt, R.LANGSAM, p);
    const vorbei = plan.training <= jetzt;
    const status = limit === null ? 'ohne' : R.limitStatus(l.g, limit);

    const w = [];
    if (l.vorAbbau >= 2 - 1e-9 && oben > 0) w.push(['Deine Menge entspricht rechnerisch 2 ‰ oder mehr (vor Abbau): Gefahr einer Alkoholvergiftung. Gefährlich kann es auch darunter werden. Trink keinen Alkohol mehr und bleib nicht allein. Sag jemandem Bescheid. Nicht weckbar, bewusstlos oder langsame, unregelmäßige Atmung: sofort 112.', true, true]);
    if (l.vorAbbau > 5) w.push(['So viele Einträge sind unrealistisch. Bitte prüfe die Liste auf versehentliche Tipps.']);
    if (vorbei) w.push([oben > 0
      ? 'Deine Trainingszeit ist vorbei. Unter „Plan“ kannst du eine neue Zeit eintragen.'
      : 'Deine Trainingszeit ist vorbei. Unter „Plan“ kannst du einen neuen Abend planen.']);
    setzeMeldung($('warnungen'), JSON.stringify(w), () => w.map(x => warnung(...x)));
    if (ansicht !== 'heute') return;

    // Ampel
    const wann = `Training ${tagUhr(plan.training)}`;
    if (vorbei) urteil(null, wann, 'Zeit vorbei', 'Für diese Trainingszeit gibt es keine Einschätzung mehr.');
    else if (!drinks.length) urteil(null, wann, 'Noch nichts eingetragen', 'Tippe ein Getränk an, sobald du es trinkst.');
    else urteil(l.ampel, wann, '', grundText(l, plan.ziel));
    for (const [art, a] of Object.entries(ARTEN)) {
      const em = document.querySelector(`[data-art=${art}] em`);
      const v = R.lage([...drinks, { ...a, t: jetzt }], p, plan);
      em.className = vorbei ? 'ohne' : 'marke';
      if (vorbei) delete em.dataset.ampel; else em.dataset.ampel = v.ampel;
      em.textContent = vorbei ? '' : limit !== null && v.g > limit + 1e-9 ? 'über Limit' : `danach ${FARBE[v.ampel]}`;
    }
    // Limit. Bewusst ohne „noch so viel“: Das soll nicht zum Auffüllen einladen.
    $('limit-text').textContent = limit === null ? '' : limitName();
    const balken = $('limit-balken');
    balken.parentElement.hidden = limit === null;
    balken.style.width = `${limit > 0 ? Math.min(100, l.g / limit * 100) : l.g > 0 ? 100 : 0}%`;
    balken.dataset.stufe = status;
    $('limit-hinweis').textContent = {
      ohne: 'Du hast kein Limit festgelegt.',
      ok: limit === 0 ? 'Dein Plan: kein Alkohol.' : 'Du bist unter deinem Limit.',
      nah: 'Du bist nah an deinem Limit. Guter Moment für ein Wasser.',
      erreicht: 'Dein Limit ist erreicht. Steig jetzt auf Wasser um.',
      ueber: 'Du bist über deinem Limit. Hör für heute auf und steig auf Wasser um.',
    }[status];
    $('limit-setzen').hidden = limit !== null;

    // Vorschau
    $('vorschaukarte').hidden = vorbei;
    if (!vorbei) {
      const kandidaten = Object.entries(ARTEN).map(([art, a]) => ({ art, ...a }));
      const eigenes = drinks.filter(d => d.art === 'eigenes').at(-1);
      if (eigenes) kandidaten.push(eigenes);
      $('vorschau').replaceChildren(...kandidaten.map(k => {
        const v = R.lage([...drinks, { ...k, t: jetzt }], p, plan);
        const zusatz = [];
        if (limit !== null && v.g > limit + 1e-9) zusatz.push('über deinem Limit');
        if (v.vorAbbau >= 2 - 1e-9) zusatz.push('Vergiftungsgefahr');
        return el('li', {},
          el('div', { class: 'kopfzeile' }, el('b', { text: k.art === 'eigenes' ? `+ 1 ${name(k)} (${menge(k)})` : `+ 1 ${k.name}` }), marke(v.ampel, true)),
          el('p', { class: 'klein', text: [`Restalkohol ${spanne(v.unten, v.oben)}`, `${zf(v.gkg, 2)} g/kg`, ...zusatz].join(' · ') }));
      }));
    }

    // Werte
    $('werte').replaceChildren(...[
      ['Alkohol gesamt', g0(l.g)],
      ['Pro kg Körpergewicht', `${zf(l.gkg, 2)} g/kg`],
      ['Promille jetzt', spanne(unten, oben)],
      ['Restalkohol beim Training', vorbei ? 'Zeit vorbei' : spanne(l.unten, l.oben)],
    ].map(([a, b]) => el('div', {}, el('dt', { text: a }), el('dd', { text: b }))));

    // Schlaf
    const s = [];
    if (!drinks.length) s.push('Ab etwa 0,5 g/kg kann der REM-Schlaf gestört sein, ab etwa 0,85 g/kg deutlich stärker.');
    else s.push([
      'Unter der Schwelle von etwa 0,5 g/kg. Auch kleinere Mengen können den Schlaf stören.',
      'Ab etwa 0,5 g/kg kann der REM-Schlaf gestört sein. Damit kannst du dich morgen weniger erholt fühlen.',
      'Ab etwa 0,85 g/kg kann der Schlaf deutlich stärker gestört sein, vor allem der REM-Schlaf. Schnelles Einschlafen heißt nicht guter Schlaf.',
    ][l.schlaf]);
    if (!vorbei && l.schlafH < 6) s.push(`Zwischen Schlafen und Training liegen höchstens ${std(l.schlafH)}. Unter 6 h Schlaf ist zusätzlich ein Grund, es ruhiger anzugehen.`);
    $('schlaf-text').textContent = s.join(' ');
    setzeMeldung($('muskel-text'), l.gkg >= 1.5 - 1e-9 ? 'ja' : 'nein', () => l.gkg >= 1.5 - 1e-9 ? [el('p', {},
      'Ab etwa 1,5 g/kg: In einer Studie (',
      el('a', { href: 'https://doi.org/10.1371/journal.pone.0088384', target: '_blank', rel: 'noopener noreferrer', text: 'Parr et al. 2014' }),
      ') war bei dieser Menge die Muskelproteinsynthese verringert. Getrunken wurde dort nach dem Training, und es waren nur 8 Männer. Auf deinen Abend vor dem Training lässt sich das nur begrenzt übertragen.')] : []);

    $('rueckgaengig').disabled = !stand.verlauf.length;
    zeichneTabelle(jetzt);
  }

  // Liste nur bei Änderungen neu bauen, damit nichts unter dem Finger verschwindet
  function zeichneListe() {
    const sortiert = [...stand.drinks].sort((a, b) => a.t - b.t || a.id - b.id);
    $('liste').replaceChildren(...sortiert.map(d => el('li', {},
      el('button', { type: 'button', class: 'pille', text: `${name(d)}${d.art === 'eigenes' ? ` ${menge(d)}` : ''}, ${uhr(d.t)}`, 'aria-label': `${name(d)}, ${menge(d)}, ${tagUhr(d.t)}. Ändern oder entfernen`, klick: () => zeitDialog(d.id) }))));
    $('liste-hilfe').textContent = sortiert.length
      ? 'Tippe ein Getränk an, um die Uhrzeit zu ändern oder es zu entfernen.'
      : 'Noch nichts. Schon vorher etwas getrunken? Trag es ein und ändere danach die Uhrzeit.';
  }

  function aendern(tun, text) {
    if (!auffrischen() || !stand) { zeige('heute'); return false; }
    tun();
    sichern();
    zeichneListe();
    zeichnen();
    if (text) kurzinfo(text, true);
    return true;
  }
  function trinken(d) {
    // Mit dem ersten Getränk beginnt der Abend. Ab dann lässt sich das Limit nur noch senken.
    const los = () => {
      if (!stand.laeuft) { stand.laeuft = true; stand.beginn = Math.min(Date.now(), d.t); }
      R.eintragen(stand, d);
    };
    if (!aendern(los)) return;
    const st = stand.limit === null ? 'ok' : R.limitStatus(R.summe(stand.drinks), stand.limit);
    const n = name(d) + (alles.personen.length > 1 && person().name ? ` für ${person().name}` : '');
    kurzinfo({
      ok: `${n} eingetragen. Trink ein Wasser dazu.`,
      nah: `${n} eingetragen. Du bist nah an deinem Limit.`,
      erreicht: `${n} eingetragen. Dein Limit ist erreicht.`,
      ueber: `${n} eingetragen. Du bist über deinem Limit.`,
    }[st], true);
  }
  document.querySelectorAll('[data-art]').forEach(b => b.addEventListener('click', () => {
    const a = ARTEN[b.dataset.art];
    if (ansicht === 'plan') planen({ art: b.dataset.art, ml: a.ml, vol: a.vol });
    else trinken({ art: b.dataset.art, ml: a.ml, vol: a.vol, t: Date.now() });
  }));
  // Mit der Maus über einem Getränk (oder per Tastatur darauf): mögliche Kurve zeigen
  document.querySelectorAll('[data-art]').forEach(b => {
    const an = () => { if (ansicht !== 'heute') return; geist = b.dataset.art; zeichneBuehne(Date.now()); };
    const aus = () => { if (geist) { geist = null; zeichneBuehne(Date.now()); } };
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') an(); });
    b.addEventListener('pointerleave', aus);
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) an(); });
    b.addEventListener('blur', aus);
  });
  const nimmZurueck = () => { if (aendern(() => R.zurueck(stand))) kurzinfo('Letzte Änderung rückgängig gemacht.', false); };
  $('rueckgaengig').addEventListener('click', nimmZurueck);
  $('kurzinfo').lastElementChild.addEventListener('click', nimmZurueck);

  /* ---------- Fehleranzeige in Formularen ---------- */
  function fehler(eingabe, ausgabe, text) {
    $(ausgabe).textContent = text || '';
    if (eingabe) { if (text) $(eingabe).setAttribute('aria-invalid', 'true'); else $(eingabe).removeAttribute('aria-invalid'); }
  }

  // Eigenes Getränk. Unveränderte Uhrzeit heißt "jetzt" beim Eintragen.
  let vorgabeZeit = '';
  $('eigenes').addEventListener('click', () => {
    $('eigenesform').reset();
    [['g-ml', 'e-ml'], ['g-vol', 'e-vol'], ['g-zeit', 'e-gzeit']].forEach(([a, b]) => fehler(a, b));
    $('g-zeit').value = vorgabeZeit = R.alsLokal(Date.now());
    const plant = ansicht === 'plan';
    $('g-zeit').closest('.feld').hidden = plant;
    $('eigenes-senden').textContent = plant ? 'Einplanen' : 'Eintragen';
    $('gemerkt-titel').textContent = plant ? 'Gemerkt, ein Tipp plant es ein' : 'Gemerkt, ein Tipp trägt es ein';
    zeichneGemerkte();
    $('d-eigenes').showModal();
  });
  const nimmEigenes = ({ t, ...d }) => ansicht === 'plan' ? planen(d) : trinken({ ...d, t });
  // Gemerkte Getränke dieser Person: ein Tipp trägt sie ein
  function zeichneGemerkte() {
    const l = person().getraenke;
    $('gemerkt').hidden = !l.length;
    $('gemerkt-liste').replaceChildren(...l.map(g => el('li', { class: 'doppelpille' },
      el('button', { type: 'button', text: `${g.name}, ${menge(g)}`, klick: () => { $('d-eigenes').close(); nimmEigenes({ art: 'eigenes', name: g.name, ml: g.ml, vol: g.vol, t: Date.now() }); } }),
      el('button', { type: 'button', class: 'weg', text: '×', 'aria-label': `${g.name} nicht mehr merken`, klick: () => {
        if (auffrischen()) { person().getraenke = person().getraenke.filter(x => x.name !== g.name); sichern(); }
        zeichneGemerkte();
        $('g-ml').focus();
      } }))));
  }
  $('eigenesform').addEventListener('submit', e => {
    e.preventDefault();
    const d = R.pruefeGetraenk({ ml: $('g-ml').value, vol: $('g-vol').value });
    const z = ansicht === 'plan' || $('g-zeit').value === vorgabeZeit ? { ms: Date.now() } : R.pruefeTrinkzeit($('g-zeit').value, Date.now(), stand.beginn);
    fehler('g-ml', 'e-ml', d.fehler.ml); fehler('g-vol', 'e-vol', d.fehler.vol); fehler('g-zeit', 'e-gzeit', z.fehler);
    if (!d.ok || z.fehler) { $('eigenesform').querySelector('[aria-invalid]').focus(); return; }
    $('d-eigenes').close();
    const g = { art: 'eigenes', name: $('g-name').value, ml: d.ml, vol: d.vol, t: z.ms };
    nimmEigenes({ ...g, name: g.name.trim() });
    if (g.name.trim() && stand) { person().getraenke = R.merkeGetraenk(person().getraenke, g); sichern(); }
  });

  // Uhrzeit ändern
  let zeitId = 0, zeitAlt = '';
  function zeitDialog(id) {
    const d = stand.drinks.find(x => x.id === id);
    if (!d) return;
    zeitId = id;
    $('t-zeit').textContent = name(d);
    $('zeit-menge').textContent = `${menge(d)}, ${g0(R.gramm(d.ml, d.vol))} Alkohol`;
    $('z-zeit').value = zeitAlt = R.alsLokal(d.t);
    fehler('z-zeit', 'e-zeit');
    $('d-zeit').showModal();
  }
  document.querySelectorAll('[data-minus]').forEach(b => b.addEventListener('click', () => {
    const z = R.vonLokal($('z-zeit').value);
    if (!z.fehler) $('z-zeit').value = R.alsLokal(z.ms - b.dataset.minus * 60e3);
  }));
  $('zeitform').addEventListener('submit', e => {
    e.preventDefault();
    if ($('z-zeit').value === zeitAlt) { $('d-zeit').close(); return; }
    const z = R.pruefeTrinkzeit($('z-zeit').value, Date.now(), stand.beginn);
    fehler('z-zeit', 'e-zeit', z.fehler);
    if (z.fehler) return;
    $('d-zeit').close();
    aendern(() => R.zeitAendern(stand, zeitId, z.ms), 'Uhrzeit geändert.');
  });

  $('zeit-entfernen').addEventListener('click', () => {
    const d = stand.drinks.find(x => x.id === zeitId);
    $('d-zeit').close();
    if (d) aendern(() => R.entfernen(stand, zeitId), `${name(d)} entfernt.`);
  });

  /* ---------- Bühne: der Abend als Linie ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attr, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attr) e.setAttribute(k, attr[k]);
    if (text) e.textContent = text;
    return e;
  }

  // Was die Bühne zeigt, hängt von der Ansicht ab
  let geist = null;                               // Getränk unter dem Mauszeiger
  function buehnenbild(jetzt) {
    if (!stand) return { drinks: [] };
    if (ansicht === 'plan') {
      const v = vorhaben(jetzt), k = v.k, bisher = aktiv() && !v.ist && stand.drinks.length;
      return { drinks: k.drinks, p: v.p, plan: k.plan, gedacht: !v.ist || v.gewaehlt, ampel: k.ampel, nurUnten: v.o.langsam, fest: v.gewaehlt,
        echt: v.gewaehlt ? { drinks: v.basis, plan: v.plan, text: 'ohne Änderung' } : bisher ? { drinks: stand.drinks, plan: v.plan, text: 'bisher eingetragen' } : null };
    }
    const g = geist && ARTEN[geist];
    return { drinks: stand.drinks, p: stand.profil, plan: stand.plan, geist: g && [...stand.drinks, { ...g, t: jetzt }] };
  }

  const knoten = new Map();                       // bleibt über Neuzeichnungen erhalten, damit Pillen gleiten
  function setzeKnoten(id, klasse, zeilen, label, klick) {
    const tag = klick ? 'BUTTON' : 'DIV';
    let k = knoten.get(id);
    if (!k || k.tagName !== tag) {
      k?.remove();
      k = el(tag.toLowerCase(), { type: klick ? 'button' : null }, el('b'), el('span'));
      k.classList.add('neu');
      requestAnimationFrame(() => requestAnimationFrame(() => k.classList.remove('neu')));
      setTimeout(() => k.classList.remove('neu'), 120);      // falls der Tab im Hintergrund liegt
      if (klick) k.addEventListener('click', () => k.tun());
      knoten.set(id, k);
      $('pillen').append(k);
    }
    k.className = `pille knoten ${klasse}${k.classList.contains('neu') ? ' neu' : ''}`;
    k.firstChild.textContent = zeilen[0];
    k.lastChild.textContent = zeilen[1];
    k.lastChild.hidden = !zeilen[1];
    if (klick) { k.setAttribute('aria-label', label); k.tun = klick; }
    k.gebraucht = true;
    return k;
  }

  let lesbar = null;                              // Daten für das Ablesen mit Maus oder Finger
  function zeichneBuehne(jetzt) {
    const bild = buehnenbild(jetzt), { drinks, p, plan } = bild;
    const alle = [...drinks, ...(bild.echt?.drinks || []), ...(bild.geist || [])];
    // Ein leeres Diagramm sagt nichts: erst zeigen, wenn es etwas zu sehen gibt
    document.body.dataset.kurve = alle.length ? 'an' : 'aus';
    $('verlauf').hidden = $('legende').hidden = !alle.length;
    const B = $('verlauf').clientWidth, HO = $('verlauf').clientHeight;
    if (!B || !HO) return;
    const anfang = Math.min(jetzt, ...alle.map(d => d.t));
    const b = Math.max(plan.training, bild.echt?.plan.training || 0, jetzt + H);
    const a = anfang - (b - anfang) * 0.09;       // etwas Luft links, damit die erste Pille Platz hat
    const oben = R.kurve(drinks, a, b, R.LANGSAM, p), unten = R.kurve(drinks, a, b, bild.nurUnten ? R.LANGSAM : R.SCHNELL, p);
    const echt = bild.echt && bild.echt.drinks.length ? R.kurve(bild.echt.drinks, a, b, R.LANGSAM, p) : null;
    const geistKurve = bild.geist ? R.kurve(bild.geist, a, b, R.LANGSAM, p) : null;
    const spitze = Math.max(...[oben, echt, geistKurve].filter(Boolean).flat().map(x => x[1]));
    const schritt = spitze > 1.6 ? 1 : spitze > 0.8 ? 0.5 : 0.25;
    const max = Math.min(3, Math.max(0.5, Math.ceil(spitze * 1.02 / schritt) * schritt));
    const breit = B > 600, li = breit ? 48 : 40, re = breit ? 70 : 52, ob = 62, un = 82, grund = HO - un;
    const x = t => li + (t - a) / (b - a) * (B - li - re);
    const y = c => grund - Math.min(c, max) / max * (grund - ob);
    const weg = pkt => pkt.map(([t, c], i) => `${i ? 'L' : 'M'}${x(t).toFixed(1)} ${y(c).toFixed(1)}`).join('');

    const s = svg('svg', { viewBox: `0 0 ${B} ${HO}`, role: 'img', 'aria-label': drinks.length
      ? `Geschätzter Promilleverlauf von ${tagUhr(a)} bis ${tagUhr(b)}, obere und untere Schätzung.`
      : `Zeitachse von ${tagUhr(a)} bis ${tagUhr(b)}, noch ohne Alkohol.` });
    if (drinks.length || echt) for (let c = schritt; c <= max + 1e-9; c += schritt) {
      s.append(svg('line', { class: 'gitter', x1: li, x2: B - re, y1: y(c), y2: y(c) }));
      s.append(svg('text', { x: li - 8, y: y(c) + 4, 'text-anchor': 'end' }, c.toLocaleString('de-DE')));
    }
    if (drinks.length || echt) s.append(svg('text', { x: li - 8, y: grund + 4, 'text-anchor': 'end' }, '0 ‰'));
    // Zeitachse: volle Stunden nach Ortszeit, auch über die Zeitumstellung hinweg
    const std = (b - a) / H, je = [1, 2, 3, 6, 12, 24].find(n => std / n <= (B - li - re) / 58) || 24;
    const d = new Date(a); d.setMinutes(0, 0, 0); d.setHours(Math.floor(d.getHours() / je) * je);
    for (let i = 0; i < 60 && d.getTime() <= b; i++) {
      const t = d.getTime();
      if (t >= a) s.append(svg('text', { x: x(t), y: grund + 18, 'text-anchor': 'middle' }, uhr(t)));
      d.setHours(d.getHours() + je);
    }
    s.append(svg('line', { class: 'grundlinie', x1: li, x2: B - re, y1: grund, y2: grund }));
    if (echt) s.append(svg('path', { class: 'linie echt', d: weg(echt) }));
    if (drinks.length) {
      s.append(svg('path', { class: 'band', d: weg(oben) + weg([...unten].reverse()).replace('M', 'L') + 'Z' }),
        svg('path', { class: 'linie unten', d: weg(unten) }), svg('path', { class: 'linie', d: weg(oben) }));
    }
    if (geistKurve) s.append(svg('path', { class: 'linie geist', d: weg(geistKurve) }));

    // Jetzt, Schlafen, Training
    s.append(svg('line', { class: 'faden', x1: x(jetzt), x2: x(jetzt), y1: 20, y2: grund }));
    const imBild = t => Math.min(b, Math.max(a, t));
    const cS = R.wert(drinks, plan.schlaf, R.LANGSAM, p, true), cT = R.wert(drinks, plan.training, R.LANGSAM, p);
    const ampel = plan.training <= jetzt ? null : bild.ampel || R.lage(drinks, p, plan).ampel;
    const xs = x(imBild(plan.schlaf)), xt = x(imBild(plan.training));
    s.append(svg('line', { class: 'faden schlaf', x1: xs, x2: xs, y1: Math.min(y(cS), grund), y2: grund + 28 }));
    s.append(svg('line', { class: 'faden', x1: xt, x2: xt, y1: y(cT), y2: grund + 28 }));
    const farbe = n => getComputedStyle(document.documentElement).getPropertyValue('--' + n);
    s.append(svg('circle', { class: 'punkt', cx: xs, cy: y(cS), r: 5, fill: farbe('schlaf') }),
      svg('circle', { class: 'punkt', cx: xt, cy: y(cT), r: 6, fill: farbe(ampel || 'rand-stark') }));
    $('kurve').replaceChildren(s);

    // Pillen setzen
    knoten.forEach(k => { k.gebraucht = false; });
    const lege = (k, mx, oben) => {
      const w = k.offsetWidth, links = Math.min(B - w - 4, Math.max(4, mx - w / 2));
      k.style.transform = `translate(${links.toFixed(1)}px, ${oben.toFixed(1)}px)`;
      return [links, links + w];
    };
    const gehe = feld => () => zeige('plan', feld);
    const kT = setzeKnoten('training', 'training', ['Training', ampel ? `${uhr(plan.training)}, ${FARBE[ampel]}` : uhr(plan.training)],
      `Training ${tagUhr(plan.training)}${ampel ? `, Ampel ${FARBE[ampel]}: ${AMPEL[ampel]}` : ''}. Zeit ändern`, bild.fest ? null : gehe('wann-training'));
    if (ampel) kT.dataset.ampel = ampel; else delete kT.dataset.ampel;
    const kS = setzeKnoten('schlaf', 'schlaf', ['Schlafen', uhr(plan.schlaf)], `Schlafen ${tagUhr(plan.schlaf)}. Zeit ändern`, bild.fest ? null : gehe('wann-schlaf'));
    const [tLinks] = lege(kT, xt, grund + 28);
    lege(kS, Math.min(xs, tLinks - 6 - kS.offsetWidth / 2), grund + 28);

    // Getränke: was sich überlappen würde, wird zusammengefasst
    const gruppen = [];
    for (const g of [...drinks].sort((q, r) => q.t - r.t)) {
      const letzte = gruppen.at(-1);
      if (letzte && x(g.t) - letzte.x < (breit ? 96 : 84)) letzte.ds.push(g); else gruppen.push({ x: x(g.t), ds: [g] });
    }
    let rechts = 0;
    gruppen.forEach((gr, i) => {
      gr.x = (x(gr.ds[0].t) + x(gr.ds.at(-1).t)) / 2;
      const { ds } = gr, eins = ds.length === 1, gleich = ds.every(q => q.art === ds[0].art);
      const titel = eins ? name(ds[0]) : gleich && ds[0].art !== 'eigenes' ? `${ds.length} × ${name(ds[0])}` : `${ds.length} Getränke`;
      const unterzeile = bild.gedacht ? '' : eins || uhr(ds[0].t) === uhr(ds.at(-1).t) ? uhr(ds[0].t) : `${uhr(ds[0].t)} bis ${uhr(ds.at(-1).t)}`;
      const klick = bild.gedacht ? null : eins ? () => zeitDialog(ds[0].id)
        : () => { if (ansicht !== 'heute') zeige('heute'); $('t-liste').scrollIntoView({ block: 'start', behavior: 'smooth' }); $('liste').querySelector('button')?.focus({ preventScroll: true }); };
      const k = setzeKnoten('g' + i, `getraenk${bild.gedacht ? ' gedacht' : ''}`, [titel, unterzeile], `${titel}, ${unterzeile}. Ändern oder entfernen`, klick);
      const hoch = Math.max(...ds.map(q => R.wert(drinks, q.t, R.LANGSAM, p, true)));
      const [, r] = lege(k, Math.max(gr.x, li + 4 + k.offsetWidth / 2, rechts + 6 + k.offsetWidth / 2), Math.max(0, y(hoch) - k.offsetHeight - 9));
      rechts = r;
    });
    knoten.forEach((k, id) => { if (!k.gebraucht) { k.remove(); knoten.delete(id); } });

    // "jetzt" nur, wenn dort keine Pille sitzt
    const jw = $('pillen').querySelector('.jetzt') || $('pillen').appendChild(el('span', { class: 'jetzt', text: 'jetzt' }));
    jw.hidden = gruppen.some(gr => Math.abs(gr.x - x(jetzt)) < 80) && spitze > max * 0.6;
    jw.style.transform = `translate(${Math.max(4, x(jetzt) - 14)}px, 0)`;

    $('legende-titel').textContent = ansicht === 'plan' && !bild.fest ? 'Promille, wenn es so läuft' : ansicht === 'plan' ? 'Was wäre, wenn' : 'Promille';
    $('legende-echt').hidden = !echt;
    if (echt) $('legende-echt').lastChild.textContent = bild.echt.text;
    lesbar = { a, b, li, breite: B - li - re, x, B, wert: t => spanne(R.wert(drinks, t, bild.nurUnten ? R.LANGSAM : R.SCHNELL, p, true), R.wert(drinks, t, R.LANGSAM, p, true)), an: drinks.length > 0 };
    if ($('ablesen').hidden === false && !lesbar.an) $('ablesen').hidden = true;
  }

  // Werte ablesen: mit der Maus darüberfahren oder mit dem Finger tippen und ziehen
  let ausUhr = 0;
  function lese(e) {
    if (!lesbar?.an || e.target.closest?.('.knoten')) { $('ablesen').hidden = true; return; }
    const r = $('verlauf').getBoundingClientRect();
    const t = Math.min(lesbar.b, Math.max(lesbar.a, lesbar.a + (e.clientX - r.left - lesbar.li) / lesbar.breite * (lesbar.b - lesbar.a)));
    const m = $('ablesen');
    m.hidden = false;
    m.textContent = `${uhr(t)}: ${lesbar.wert(t)}`;
    const w = m.offsetWidth;
    m.style.transform = `translate(${Math.min(lesbar.B - w - 4, Math.max(4, lesbar.x(t) - w / 2))}px, ${Math.max(0, e.clientY - r.top - 44)}px)`;
    clearTimeout(ausUhr);
    if (e.pointerType !== 'mouse') ausUhr = setTimeout(() => { m.hidden = true; }, 3000);
  }
  $('verlauf').addEventListener('pointerdown', lese);
  $('verlauf').addEventListener('pointermove', lese);
  $('verlauf').addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') $('ablesen').hidden = true; });

  function zeichneTabelle(jetzt) {
    const { drinks, profil: p, plan } = stand;
    const a = Math.min(jetzt, ...drinks.map(d => d.t)), b = Math.max(plan.training, jetzt);
    const zeilen = [], je = Math.max(1, Math.ceil((b - a) / H / 11));
    for (let t = a; t < b; t += je * H) zeilen.push(t);
    zeilen.push(b);
    $('diagramm-tabelle').replaceChildren(el('table', {},
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Zeit' }), el('th', { scope: 'col', text: 'Schätzung' }))),
      el('tbody', {}, ...zeilen.map(t => el('tr', {}, el('td', { text: tagUhr(t) }),
        el('td', { text: spanne(R.wert(drinks, t, R.SCHNELL, p, true), R.wert(drinks, t, R.LANGSAM, p, true)) }))))));
  }

  /* ---------- Vorher: Was hast du vor? Was wäre, wenn? ---------- */
  const feld = n => document.querySelector(`#wenn [name=${n}]:checked`)?.value;
  // Alles, was die Planung gerade zeigt: Vorhaben oder bisher Eingetragenes, dazu das Szenario
  function vorhaben(jetzt) {
    const { profil: p, plan } = stand;
    const beginn = aktiv() ? Math.min(stand.beginn, ...stand.drinks.map(d => d.t)) : null;
    const geplant = R.planGetraenke(stand.vorhaben, plan, jetzt, beginn);
    const ist = aktiv() && stand.drinks.length > 0 && feld('basis') === 'ist';
    const basis = ist ? stand.drinks : geplant;
    const ab = ist ? jetzt : geplant.at(-1)?.t ?? Math.max(jetzt, plan.schlaf - H / 2);   // dann kämen weitere Getränke dazu
    const o = { sorte: feld('sorte'), mehr: +feld('mehr'), spaeter: +feld('spaeter'), frueher: +feld('frueher'),
      langsam: document.querySelector('[name=langsam]').checked, kurz: document.querySelector('[name=kurz]').checked };
    return { p, plan, ist, basis, ab, o, gewaehlt: !!(o.mehr || o.spaeter || o.frueher || o.langsam || o.kurz), k: R.szenario(basis, p, plan, o, ab) };
  }
  const wennZurueck = () => { document.querySelectorAll('#wenn input').forEach(i => { i.checked = i.defaultChecked; }); };
  $('wenn').addEventListener('change', () => zeichnen());
  // Zugeklappt gilt wieder der Plan, damit kein verstecktes Szenario die Ampel färbt
  $('wenn').addEventListener('toggle', e => {
    if (e.target !== $('wenn')) return;
    document.body.toggleAttribute('data-wenn', $('wenn').open);
    if (!$('wenn').open) wennZurueck();
    zeichnen();
  });

  function planen(d) {
    if (!auffrischen() || !stand) { zeige('heute'); return; }
    if (stand.vorhaben.length >= 30) return;
    document.querySelector('[name=basis][value=plan]').checked = true;
    stand.vorhaben.push({ art: d.art, ml: d.ml, vol: d.vol, ...(d.name ? { name: d.name } : {}) });
    sichern();
    zeichnen();
  }
  function ausplanen(d) {
    if (!auffrischen() || !stand) { zeige('heute'); return; }
    const i = stand.vorhaben.findLastIndex(x => x.art === d.art && x.ml === d.ml && x.vol === d.vol && x.name === d.name);
    if (i >= 0) stand.vorhaben.splice(i, 1);
    sichern();
    zeichnen();
    ($('geplant').querySelector('button') || document.querySelector('[data-art=bier]')).focus({ preventScroll: true });
  }
  function setzeLimit(g, text) {
    if (!auffrischen() || !stand) { zeige('heute'); return; }
    const f = R.pruefeLimit(g, stand.profil, aktiv() ? stand.limit : null);
    if (f) { kurzinfo(f, false); return; }
    stand.limit = g;
    stand.limitText = text;
    sichern();
    zeichnen();
  }
  $('limit-senden').addEventListener('click', () => setzeLimit(R.summe(stand.vorhaben), R.beschreibe(stand.vorhaben)));
  $('limit-null').addEventListener('click', () => { stand.vorhaben = []; setzeLimit(0, ''); });
  $('zum-abend').addEventListener('click', () => zeige('heute'));
  $('limit-setzen').addEventListener('click', () => zeige('plan'));

  function zeichneVorhaben(jetzt) {
    const v = vorhaben(jetzt), { k, o } = v, liste = stand.vorhaben, g = R.summe(liste);
    const viel = R.promille(g, v.p) >= 2 - 1e-9;

    // Getränke-Knöpfe und Liste
    for (const [art] of Object.entries(ARTEN)) {
      const n = liste.filter(d => d.art === art).length, em = document.querySelector(`[data-art=${art}] em`);
      em.className = n ? 'zahl' : 'ohne';
      delete em.dataset.ampel;
      em.textContent = n ? `${n} geplant` : 'antippen';
    }
    document.querySelectorAll('.getraenke .pille').forEach(b => { b.disabled = viel || liste.length >= 30; });
    setzeMeldung($('geplant'), JSON.stringify(liste), () => R.gruppiere(liste).map(x => el('li', { class: 'doppelpille' },
      el('span', { text: `${x.n} × ${x.name}` }),
      el('button', { type: 'button', class: 'weg', text: '−', 'aria-label': `Ein ${x.name} weniger`, klick: () => ausplanen(x.d) }))));

    // Urteil
    const teile = [o.mehr && `${o.mehr} ${ARTEN[o.sorte].name} mehr`, o.spaeter && `${o.spaeter} h später`, o.frueher && `Training ${o.frueher} h früher`, o.langsam && 'langsamer Abbau', o.kurz && 'unter 6 h Schlaf'].filter(Boolean);
    if (v.plan.training <= jetzt) urteil(null, '', 'Zeit vorbei', 'Deine Trainingszeit ist vorbei. Wähle unten eine neue.');
    else if (!k.drinks.length) $('ampelkarte').hidden = true;
    else urteil(k.ampel, teile.length ? `Was wäre, wenn: ${teile.join(', ')}` : v.ist ? 'Bisher eingetragen' : 'Wenn es so läuft', '',
      grundText(k, v.plan.ziel) + (teile.length ? ` Schlaf: ${schlafText(k)}.` : ''));
    const gefahr = k.drinks.length && k.vorAbbau >= 2 - 1e-9;
    setzeMeldung($('plan-warnung'), gefahr ? 'ja' : '', () => gefahr ? [warnung('Damit wären rechnerisch 2 ‰ oder mehr möglich: Gefahr einer Alkoholvergiftung. Gefährlich kann es auch darunter werden. Plane weniger.', true, true)] : []);
    $('plan-annahme').hidden = v.ist || !liste.length;

    // Limit
    const steht = stand.limit !== null, gleich = steht && Math.abs(g - stand.limit) < 0.05 && liste.length > 0;
    const zuHoch = aktiv() && steht && g > stand.limit + 1e-9;
    $('limit-steht').hidden = !steht;
    $('limit-steht').textContent = steht ? (stand.limit === 0 ? 'Dein Plan steht: kein Alkohol.' : `Dein Limit steht: ${limitName()}.`) : '';
    $('limit-senden').hidden = !liste.length || gleich;
    $('limit-senden').disabled = viel || zuHoch;
    $('limit-senden').textContent = !steht ? 'Als Limit übernehmen' : aktiv() ? 'Limit darauf senken' : 'Als neues Limit übernehmen';
    $('limit-null').hidden = liste.length > 0 || stand.limit === 0 || aktiv();
    $('zum-abend').hidden = !steht;
    $('limit-info').textContent = zuHoch ? 'Der Abend läuft schon. Dein Limit kannst du nur noch senken.'
      : aktiv() ? 'Dein Limit ist deine Entscheidung, keine sichere Menge. Du kannst es jetzt nur noch senken.'
        : 'Dein Limit ist deine Entscheidung, keine sichere Menge. Ab dem ersten eingetragenen Getränk kannst du es nur noch senken.';
    if ($('wenn').open) zeichneWenn(v, teile);
  }

  const SCHLAFKURZ = ['unter der Schwelle', 'REM-Schlaf kann gestört sein', 'kann deutlich gestört sein'];
  function schlafText(s) {
    const t = [s.g > 0 ? SCHLAFKURZ[s.schlaf] : 'kein Alkohol'];
    if (s.schlafH <= 0) t.push('Achtung: Training vor dem Schlafen');
    else if (s.kurz || s.schlafH < 6) t.push(`Achtung: unter 6 h Schlaf`);
    return t.join('. ');
  }
  function zeichneWenn({ basis, p, plan, o, ab, k }, teile) {
    const jetzt = ab, drinks = basis, sorte = o.sorte, n = ARTEN[sorte].name;
    const rechne = x => R.szenario(drinks, p, plan, { sorte, ...x }, jetzt);
    $('basis').hidden = !(aktiv() && stand.drinks.length);
    $('wenn-inhalt').hidden = !k.drinks.length;

    // Kipppunkte
    const kp = R.kipppunkte(drinks, p, plan, sorte, jetzt), punkte = [];
    if (kp.basis === 'rot') punkte.push('Die Ampel steht schon in der Ausgangslage auf Rot.');
    else {
      const satz = (liste, sonst, bau) => punkte.push(liste.length ? liste.map(x => `${bau(x.ab)} kippt die Ampel auf ${FARBE[x.ampel]}.`).join(' ') : sonst);
      // Nur der nächste Schritt: „erst ab 3 mehr“ läse sich wie eine Restmenge
      if (kp.mehr[0]?.ab === 1) punkte.push(`Schon ein ${n} mehr kippt die Ampel auf ${FARBE[kp.mehr[0].ampel]}.`);
      satz(kp.spaeter, 'Bis zu 3 h später ändert die Ampelfarbe nicht.', x => `Ab etwa ${zf(x, x % 1 ? 2 : 0)} h später`);
      satz(kp.frueher, 'Ein bis zu 4 h früheres Training ändert die Ampelfarbe nicht.', x => `Ab etwa ${zf(x, x % 1 ? 2 : 0)} h früherem Training`);
    }
    if (kp.nullOben !== null && kp.nullOben > Date.now()) punkte.push(`Bei einem Training vor ${tagUhr(kp.nullOben)} kann in der oberen Schätzung noch Restalkohol da sein. Das gilt nur für die Trainingsplanung und sagt nichts übers Fahren.`);
    $('kipppunkte').replaceChildren(...punkte.map(t => el('li', { text: t })));

    // Einfluss
    const e = R.einfluss(drinks, p, plan, o, jetzt), top = e.liste[0];
    const TITEL = { mehr: x => `${x.menge} ${n} mehr`, spaeter: x => `${x.menge} h später aufhören und schlafen`, frueher: x => `Training ${x.menge} h früher`, langsam: () => 'Langsamer statt schneller Abbau' };
    const HILFE = {
      mehr: 'Was hilft: kein weiteres alkoholisches Getränk, ab jetzt Wasser.',
      spaeter: 'Was hilft: früher aufhören und zur geplanten Zeit schlafen gehen.',
      frueher: 'Was hilft: das Training später legen oder ausfallen lassen.',
      langsam: 'Was hilft: Den Abbau kannst du nicht beschleunigen. Weniger trinken oder das Training weiter nach hinten legen.',
    };
    $('einfluss').replaceChildren(...(!top || top.h <= 0
      ? [el('p', { text: o.kurz ? 'Kurzer Schlaf ändert den Restalkohol nicht, ist aber ein eigener Grund, es ruhiger anzugehen. Was hilft: früher schlafen gehen.' : 'Hier hat keiner der Faktoren einen rechnerischen Einfluss auf den Restalkohol beim Training.' })]
      : [el('p', {}, el('b', { text: TITEL[top.faktor](top) })),
        el('p', { text: HILFE[top.faktor] }),
        el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Faktor' }), el('th', { scope: 'col', text: 'Weniger Zeitpuffer' }))),
          el('tbody', {}, ...e.liste.map(x => el('tr', {}, el('td', { text: TITEL[x.faktor](x) }), el('td', { text: std(x.h) }))))),
        el('p', { class: 'klein', text: `${e.gewaehlt ? 'Verglichen werden deine gewählten Faktoren.' : 'Verglichen wird jeweils die kleinste Stufe.'} Zeitpuffer ist der Abstand zwischen rechnerisch 0 ‰ und dem Training. Beim Abbau: Abstand zwischen oberer und unterer Schätzung.` })]));

    // Tabelle
    const zeilen = [['Ausgangslage', {}],
      ...[1, 2, 4].map(x => [`${x} ${n} mehr`, { mehr: x }]),
      ...[1, 2, 3].map(x => [`${x} h später trinken und schlafen`, { spaeter: x }]),
      ...[2, 3, 4].map(x => [`Training ${x} h früher`, { frueher: x }]),
      ['Abbau nur 0,1 ‰ pro Stunde', { langsam: true }], ['Unter 6 h Schlaf', { kurz: true }]];
    if (teile.length > 1) zeilen.push([`Kombination: ${teile.join(', ')}`, o]);
    $('wenn-tabelle').replaceChildren(el('table', { class: 'szenarien', role: 'table' },
      el('thead', { role: 'rowgroup' }, el('tr', { role: 'row' }, ...['Szenario', 'Restalkohol beim Training', 'Schlaf', 'Ampel'].map(t => el('th', { role: 'columnheader', scope: 'col', text: t })))),
      el('tbody', { role: 'rowgroup' }, ...zeilen.map(([t, x]) => {
        const r = rechne(x);
        return el('tr', { role: 'row', class: x === o ? 'kombi' : null }, el('th', { role: 'rowheader', scope: 'row', text: t }),
          el('td', { role: 'cell', 'data-kopf': 'Restalkohol', text: spanne(r.unten, r.oben) + (r.vorAbbau >= 2 - 1e-9 ? '. Vergiftungsgefahr' : '') }),
          el('td', { role: 'cell', 'data-kopf': 'Schlaf', text: schlafText(r) }),
          el('td', { role: 'cell', class: 'zelle-ampel' }, marke(r.ampel, true)));
      }))), el('p', { class: 'klein', text: 'Die Ampel rechnet immer mit der oberen Schätzung, also schon mit langsamem Abbau. Darum ändert dieses Szenario nur die Spanne, nicht die Farbe.' }));
  }

  /* ---------- Plan ---------- */
  const radio = (n, v) => document.querySelectorAll(`#ansicht-plan [name=${n}]`).forEach(r => { r.checked = r.value === v; });
  let gefuelltFuer = 0;
  function planFuellen() {
    gefuelltFuer = wer;
    const p = stand?.profil;
    for (const f of ['name', 'alter', 'kg']) fehler('f-' + f, 'e-' + f);
    fehler(null, 'e-sex');
    $('f-name').value = person().name;
    $('f-alter').value = p ? p.alter : '';
    $('f-kg').value = p ? String(p.kg).replace('.', ',') : '';
    radio('sex', p ? p.sex : '');
    $('angaben').open = !stand;
    const ist = aktiv() && stand.drinks.length > 0 && !stand.vorhaben.length;
    document.querySelector(`[name=basis][value=${ist ? 'ist' : 'plan'}]`).checked = true;
  }

  // Schlafen und Training: antippen, „Andere“ öffnet die genaue Zeit
  const WANN = { schlaf: 'Schlafen', training: 'Training' };
  function zeichneZeiten() {
    const jetzt = Date.now(), plan = stand.plan, wahl = R.zeitwahl(jetzt, plan, aktiv());
    for (const art of ['schlaf', 'training']) {
      const ms = plan[art], fest = wahl[art].some(o => o.ms === ms);
      const pille = (text, unter, an, klick) => el('button', { type: 'button', class: 'zeitpille', 'aria-pressed': String(an), klick }, el('b', { text }), unter && el('span', { text: unter }));
      setzeMeldung($('wahl-' + art), JSON.stringify([ms, fest, wahl[art]]), () => [
        ...wahl[art].map(o => o.name ? pille(o.name, uhr(o.ms), o.ms === ms, () => setzeZeit(art, o.ms)) : pille(uhr(o.ms), '', o.ms === ms, () => setzeZeit(art, o.ms))),
        pille('Andere', fest ? '' : tagUhr(ms), !fest, () => wannDialog(art))]);
    }
    radio('ziel', plan.ziel);
    $('wann-tag').textContent = `${WANN.schlaf} ${tagUhr(plan.schlaf)}, ${WANN.training} ${tagUhr(plan.training)}.`;
  }
  // Liefert einen Fehlertext, wenn die Zeit nicht passt
  function setzeZeit(art, ms) {
    if (!auffrischen() || !stand) { zeige('heute'); return ''; }
    const jetzt = Date.now(), alt = stand.plan.training;
    const plan = art === 'schlaf' ? R.mitSchlaf(jetzt, stand.plan, ms, aktiv()) : { ...stand.plan, training: ms };
    const f = R.pruefeZeiten(plan, jetzt, aktiv());
    if (f[art]) return f[art];
    stand.plan = plan;
    sichern();
    zeichnen();
    $('wahl-' + art).querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
    if (art === 'schlaf' && plan.training !== alt) kurzinfo(`Dein Training liegt jetzt auf ${tagUhr(plan.training)}, damit es nach dem Schlafen kommt.`, false);
    return '';
  }
  let wannArt = 'schlaf';
  function wannDialog(art) {
    wannArt = art;
    $('t-wann').textContent = WANN[art];
    $('w-zeit').value = R.alsLokal(stand.plan[art]);
    fehler('w-zeit', 'e-wann');
    $('d-wann').showModal();
  }
  $('wannform').addEventListener('submit', e => {
    e.preventDefault();
    const z = R.vonLokal($('w-zeit').value), f = z.fehler || setzeZeit(wannArt, z.ms);
    fehler('w-zeit', 'e-wann', f);
    if (!f) $('d-wann').close();
  });
  $('wann').addEventListener('change', e => {
    if (e.target.name !== 'ziel') return;
    const ziel = e.target.value;
    if (!auffrischen() || !stand) { zeige('heute'); return; }
    stand.plan.ziel = ziel;
    sichern();
    zeichnen();
  });

  // Über dich
  $('profilform').addEventListener('submit', e => {
    e.preventDefault();
    const roh = Object.fromEntries(new FormData($('profilform')));
    if (!auffrischen()) { zeige('heute'); return; }
    const r = R.pruefeProfil(roh), n = R.pruefeName(roh.name, alles.personen, wer), neu = !stand;
    fehler('f-name', 'e-name', n.fehler);
    for (const f of ['alter', 'kg']) fehler('f-' + f, 'e-' + f, r.fehler[f]);
    fehler(null, 'e-sex', r.fehler.sex);
    if (!r.ok || n.fehler) {
      const ziel = [...document.querySelectorAll('#profilform .fehler')].find(x => x.textContent).closest('.feld, fieldset');
      ziel.scrollIntoView({ block: 'center' });
      ziel.querySelector('input').focus({ preventScroll: true });
      return;
    }
    person().name = n.name;
    if (neu) stand = R.neuerAbend(r.werte, Date.now(), null); else stand.profil = r.werte;
    ladeMeldung = '';
    sichern();
    planFuellen();
    zeige('plan');
    if (!neu) kurzinfo('Angaben gespeichert.', false);
  });

  function zeichnePlan() {
    const n = person().name;
    document.body.toggleAttribute('data-neu', !stand);
    $('plan-titel').textContent = !stand ? 'Alkohol heute, Training morgen?' : n ? `Hallo ${n}` : 'Dein Abend';
    $('plan-einleitung').hidden = !!stand;
    $('profil-senden').textContent = stand ? 'Angaben speichern' : 'Weiter';
    $('wann').hidden = $('wenn').hidden = !stand;
    if (!stand) $('ampelkarte').hidden = true;
    if (stand) { zeichneZeiten(); zeichneVorhaben(Date.now()); }
    const vorbei = aktiv() && stand.plan.training <= Date.now();
    const rest = aktiv() && R.wert(stand.drinks, Date.now(), R.LANGSAM, stand.profil) > 0;
    $('neuer-abend-karte').hidden = !vorbei;
    $('neuer-abend').hidden = rest;
    $('neuer-abend-text').textContent = rest
      ? 'Rechnerisch kann noch Alkohol vom letzten Mal übrig sein. Darum zählt der alte Abend weiter. Trag oben eine neue Trainingszeit ein.'
      : 'Die alten Getränke und das alte Limit werden entfernt. Dein Profil bleibt.';
  }
  $('neuer-abend').addEventListener('click', () => {
    if (!auffrischen() || !aktiv()) { zeige('heute'); return; }
    stand = R.neuerAbend(stand.profil, Date.now(), stand.plan);
    $('wenn').open = false;
    sichern();
    planFuellen();
    zeige('plan');
  });
  /* ---------- Profile ---------- */
  function wechsle(id, feld) {
    wer = id;
    stand = R.aktuell(person().stand, Date.now());
    ladeMeldung = ''; $('wenn').open = false; wennZurueck();
    $('kurzinfo').hidden = true;
    sichern();
    if (stand) zeichneListe();
    zeige('heute', feld);
  }
  const titel = p => p.name || 'Ohne Namen';
  $('profil-knopf').addEventListener('click', () => {
    if (!auffrischen()) zeige('heute');
    $('profil-liste').replaceChildren(...alles.personen.map(p => el('li', {},
      el('button', { type: 'button', class: 'profil', 'aria-current': p.id === wer ? 'true' : null, klick: () => { $('d-profile').close(); if (p.id !== wer) wechsle(p.id); } },
        el('b', { text: titel(p) }), el('span', { text: [p.id === wer && 'ausgewählt', p.stand?.laeuft && 'Abend läuft'].filter(Boolean).join(', ') })))));
    $('d-profile').showModal();
  });
  $('profil-neu').addEventListener('click', () => {
    $('d-profile').close();
    // Ein noch leeres Profil wiederverwenden, statt immer neue anzulegen
    let p = alles.personen.find(x => !x.name && !x.stand && !x.getraenke.length);
    if (!p) { p = R.neuePerson(Math.max(...alles.personen.map(x => x.id)) + 1); alles.personen.push(p); }
    wechsle(p.id, 'f-name');
  });
  function zeichneProfil() {
    $('profil-knopf').textContent = person().name || 'Profil';
    $('profil-knopf').setAttribute('aria-label', person().name ? `Profil: ${person().name}. Wechseln` : 'Profil wählen');
    $('profil-loeschen').hidden = alles.personen.length < 2;
    $('profil-loeschen').textContent = `Profil „${titel(person())}“ löschen`;
  }

  let loeschZiel = 'alles';
  function frageLoeschen(ziel) {
    loeschZiel = ziel;
    const eins = ziel === 'profil';
    $('t-loeschen').textContent = eins ? `Profil „${titel(person())}“ löschen?` : 'Alles löschen?';
    $('loeschen-text').textContent = `${eins ? 'Angaben, Limit und Getränke dieses Profils' : alles.personen.length > 1 ? 'Alle Profile mit ihren Angaben, Limits und Getränken' : 'Angaben, Limit und alle eingetragenen Getränke'} werden aus diesem Browser gelöscht. Das lässt sich nicht rückgängig machen. Getrunkener Alkohol zählt danach nicht mehr in der Schätzung mit.`;
    $('loeschen-ja').textContent = eins ? 'Profil löschen' : 'Alles löschen';
    $('d-loeschen').showModal();
  }
  $('alles-loeschen').addEventListener('click', () => frageLoeschen('alles'));
  $('profil-loeschen').addEventListener('click', () => frageLoeschen('profil'));
  $('loeschen-ja').addEventListener('click', () => {
    $('d-loeschen').close();
    if (loeschZiel === 'profil') {
      if (!auffrischen()) { zeige('heute'); return; }      // schon in einem anderen Tab gelöscht
      if (alles.personen.length > 1) {
        alles.personen = alles.personen.filter(p => p.id !== wer);
        wechsle(alles.personen[0].id);
        kurzinfo(`Profil gelöscht. Jetzt ausgewählt: ${titel(person())}.`, false);
        return;
      }
    }
    try { localStorage.removeItem(SCHLUESSEL); } catch { /* blockiert: dann liegt dort auch nichts */ }
    nimm(R.lesen(null).alles);
    wer = alles.aktiv; stand = person().stand;
    ladeMeldung = ''; $('wenn').open = false; wennZurueck();
    zeige('plan');
    planFuellen();
    zeichnen();
    kurzinfo('Alles gelöscht.', false);
  });

  /* ---------- Takt ---------- */
  function zeichnen() {
    const jetzt = Date.now();
    zeichneMeldungen();
    zeichneProfil();
    $('uebernehmen').hidden = ansicht !== 'plan' || !stand;
    if (ansicht === 'heute') { document.querySelectorAll('.getraenke .pille').forEach(b => { b.disabled = false; }); $('geplant').replaceChildren(); delete $('geplant').dataset.stand; $('plan-warnung').replaceChildren(); delete $('plan-warnung').dataset.stand; }
    if (stand) zeichneHeute();
    else setzeMeldung($('warnungen'), '', () => []);
    if (ansicht === 'plan') zeichnePlan();
    zeichneBuehne(jetzt);
  }
  // Alles hängt an gespeicherten Uhrzeiten, nicht an laufenden Zählern: Nach dem
  // Entsperren des Handys wird einfach neu gerechnet.
  const wach = () => { if (!document.hidden) zeichnen(); };
  setInterval(wach, 15e3);
  document.addEventListener('visibilitychange', wach);
  window.addEventListener('pageshow', wach);
  window.addEventListener('focus', wach);
  new ResizeObserver(() => zeichneBuehne(Date.now())).observe($('verlauf'));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => zeichneBuehne(Date.now()));
  window.addEventListener('storage', e => {
    if (e.key !== SCHLUESSEL && e.key !== null) return;
    nimm(laden() || R.lesen(null).alles);
    if (stand) zeichneListe();
    zeige(ansicht);
  });

  if (stand) zeichneListe();
  zeige('heute');
})();
