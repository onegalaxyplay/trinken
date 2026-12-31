'use strict';

/* =====================================================================
   1. Rechner: reine Funktionen ohne Oberfläche (siehe tests/tests.js)
   ===================================================================== */
const Rechner = (() => {
  const H = 3600e3;
  const EPS = 1e-9;
  const R = { m: 0.68, w: 0.55 };
  const LANGSAM = 0.1, SCHNELL = 0.2;           // Abbau in ‰ pro Stunde
  // groessen: zum Umschalten neben jedem Knopf. ml ist die Vorgabe, im Zweifel die größere Menge.
  const ARTEN = {
    bier: { name: 'Bier', ml: 500, vol: 5, groessen: [330, 500] },
    wein: { name: 'Wein', ml: 200, vol: 12, groessen: [100, 200] },
    shot: { name: 'Shot', ml: 40, vol: 40, groessen: [20, 40] },
  };
  // Gängige Getränke unter „Andere“, je Gruppe [Name, ml, Vol.-%, Größen, Schnaps, dessen Vol.-%]. ml und Vol.-% sind
  // die Vorgabe. Mixgetränke nach üblichen Rezepten, als fertiges Glas gerechnet (Gin Tonic: 5 cl mit 40 % auf 250 ml
  // sind 8 %, Fanta Korn: 6 cl mit 32 % ebenso) und eher zu stark als zu schwach. Nur wo ein Schnaps steht, gibt es
  // „schwach“ und „stark“. stark: das Wievielfache der Vorgabe, höchstens aber halb Schnaps.
  // sprung: kurzer Name für die Sprungknöpfe über der Liste.
  const LISTE = [
    ['Bier', 'Bier und Cider', [330, 500], 0, [['Pils', 300, 4.9, [300, 330, 500]], ['Helles', 500, 5], ['Weizen', 500, 5.4, [300, 500]], ['Radler', 500, 2.5], ['Kölsch', 200, 4.8, [200, 330, 500]], ['Altbier', 200, 4.8, [200, 330, 500]],
      ['Bockbier', 500, 7], ['Maß Bier', 1000, 6, [500, 1000]], ['Desperados', 330, 5.9], ['Cider', 330, 4.5], ['Apfelwein', 300, 6, [250, 300, 500]]]],
    ['Wein', 'Wein und Sekt', [100, 200, 250], 0, [['Weißwein', 200, 12], ['Rotwein', 200, 13], ['Rosé', 200, 12], ['Weinschorle', 250, 6, [250, 500]], ['Sekt', 100, 11.5, [100, 200]], ['Prosecco', 100, 11, [100, 200]],
      ['Glühwein', 200, 11, [200, 300]], ['Feuerzangenbowle', 200, 14, [200, 300]], ['Bowle', 200, 9, [200, 300]], ['Sangria', 200, 9, [200, 300]], ['Federweißer', 200, 9, [200, 300]]]],
    ['Longdrinks', 'Longdrinks und Mischen', [250, 300, 400, 500], 2, [['Gin Tonic', 250, 8, , 'Gin', 40], ['Wodka Energy', 250, 7, , 'Wodka', 40], ['Cola Korn', 250, 8, , 'Korn', 32], ['Fanta Korn', 250, 8, , 'Korn', 32],
      ['Whisky Cola', 250, 7, , 'Whisky', 40], ['Cuba Libre', 250, 8, , 'Rum', 40], ['Wodka O', 250, 8, , 'Wodka', 40], ['Wodka Lemon', 250, 8, , 'Wodka', 40], ['Moscow Mule', 250, 8, , 'Wodka', 40],
      ['Malibu Maracuja', 250, 5, , 'Malibu', 21], ['Jägerbomb', 150, 9, [150], 'Jägermeister', 35], ['Whisky Cola Dose', 330, 10, [250, 330]], ['Hard Seltzer', 330, 5, [250, 330]]]],
    ['Cocktails', 'Cocktails und Spritz', [250, 300, 400], 1.5, [['Aperol Spritz', 200, 9, [200, 300, 400]], ['Hugo', 200, 8, [200, 300, 400]], ['Lillet Wild Berry', 200, 5, [200, 300, 400]], ['Mojito', 250, 8, , 'Rum', 40],
      ['Caipirinha', 200, 12, [200, 300, 400], 'Cachaça', 40], ['Piña Colada', 300, 8, , 'Rum', 40], ['Sex on the Beach', 250, 8, , 'Schnaps', 40], ['Tequila Sunrise', 250, 8, , 'Tequila', 38],
      ['Espresso Martini', 150, 17, [100, 150]], ['Whiskey Sour', 120, 17, [120, 200]], ['Margarita', 120, 23, [120, 200]], ['Long Island Iced Tea', 300, 12, , 'Schnaps', 40]]],
    ['Shots', 'Shots und Likör', [20, 40], 0, [['Jägermeister', 20, 35], ['Hubertus Tropfen', 20, 30], ['Korn', 20, 32], ['Wodka', 20, 40], ['Tequila', 20, 38], ['Berliner Luft', 20, 18], ['Pfeffi', 20, 18], ['Ficken', 20, 15],
      ['Kleiner Feigling', 20, 20], ['Berentzen Apfel', 20, 18], ['Kümmerling', 20, 35], ['Sambuca', 20, 40], ['Ouzo', 20, 38], ['Baileys', 40, 17], ['Eierlikör', 40, 20]]],
  ].map(([sprung, titel, ueblich, stark, l]) => ({ sprung, titel, getraenke: l.map(([name, ml, vol, groessen = ueblich, schnaps, prozent]) =>
    ({ art: 'eigenes', name, ml, vol, groessen, mix: schnaps ? { schnaps, prozent, stark } : null })) }));
  const ANZAHL = LISTE.reduce((n, x) => n + x.getraenke.length, 0);
  const NACH_NAME = new Map(LISTE.flatMap(x => x.getraenke).map(g => [g.name, g]));
  const ausListe = name => NACH_NAME.get(name) || null;
  // Wie stark gemischt? [[Wort, Vol.-%]], leer bei Getränken, die fertig aus der Flasche kommen
  const staerken = g => g?.mix ? [['schwach', Math.round(g.vol * 0.6)], ['normal', g.vol], ['stark', Math.min(Math.round(g.vol * g.mix.stark), Math.floor(g.mix.prozent / 2))]] : [];
  // So viel Schnaps steckt dafür im Glas, in cl
  const schnapsCl = (g, ml, vol) => Math.round(ml * vol / g.mix.prozent / 10);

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
    const extra = { ...ARTEN[o.sorte || 'bier'], ...(o.ml ? { ml: o.ml } : {}) };      // ml: gewählte Größe
    const ds = drinks.map(d => ({ ...d, t: d.t + s }));
    for (let i = 0; i < (o.mehr || 0); i++) ds.push({ art: o.sorte || 'bier', ml: extra.ml, vol: extra.vol, t: jetzt + s });
    const neu = { ...plan, schlaf: plan.schlaf + s, training: plan.training - (o.frueher || 0) * H };
    return { ...lage(ds, p, neu, !!o.langsam), kurz: !!o.kurz, drinks: ds, plan: neu };
  }

  const RANG = { gruen: 0, gelb: 1, rot: 2 };

  function kipppunkte(drinks, p, plan, sorte, jetzt, ml) {
    const basis = szenario(drinks, p, plan, {}, jetzt);
    const erste = (feld, werte) => {
      let stand = basis.ampel;
      const treffer = [];
      for (const w of werte) {
        const a = szenario(drinks, p, plan, { sorte, ml, [feld]: w }, jetzt).ampel;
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
    if (w.mehr) liste.push({ faktor: 'mehr', menge: w.mehr, h: stunden({ mehr: w.mehr, sorte: o.sorte, ml: o.ml }) });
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

  // Komma oder Punkt als Dezimalzeichen, eine passende Einheit dahinter stört nicht („75 kg“).
  // Alles andere ist ungültig (NaN).
  function zahl(text) {
    const s = String(text ?? '').trim().replace(/(\s*(kg|ml|jahre|vol\.?|-?\s*%))+$/i, '');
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
  // g/kg wird abgerundet: 0,849 darf nicht als „0,85“ neben einer Ampel stehen, die ab 0,85 auf Rot springt
  const proKg = gkg => `${zf(Math.floor(gkg * 100 + 1e-6) / 100, 2)} g/kg`;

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
  const istArt = x => typeof x === 'string' && Object.hasOwn(ARTEN, x);
  const istGetraenk = d => !!d && typeof d === 'object' && istZahl(d.id, 1, 1e9) &&
    istZahl(d.ml, 1, 2000) && istZahl(d.vol, 0.0001, 96) && istZeit(d.t);

  const KAPUTT = 'Die gespeicherten Daten waren beschädigt. Bitte gib alles noch einmal ein, auch schon Getrunkenes.';
  const sauber = (x, max) => typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, max) : '';

  // Ein Abend: liefert { stand, meldung }. Kaputtes wird verworfen, nie stillschweigend.
  function leseAbend(s) {
    const kaputt = { stand: null, meldung: KAPUTT };
    if (!s || typeof s !== 'object' || s.v !== 1) return kaputt;
    const p = s.profil, plan = s.plan;
    const gut = p && istZahl(p.alter, 18, 110) && istZahl(p.kg, 35, 250) && ['w', 'm'].includes(p.sex) &&
      plan && istZeit(plan.schlaf) && istZeit(plan.training) && plan.training > plan.schlaf &&
      ['hin', 'normal', 'best'].includes(plan.ziel) && (s.limit === null || istZahl(s.limit, 0, 1000)) &&
      istZeit(s.beginn) && typeof s.laeuft === 'boolean';
    if (!gut) return kaputt;
    const roh = Array.isArray(s.drinks) ? s.drinks : [];
    const drinks = [], ids = new Set();
    for (const d of roh) {
      if (!istGetraenk(d) || ids.has(d.id)) continue;
      ids.add(d.id);
      drinks.push({ id: d.id, art: istArt(d.art) ? d.art : 'eigenes', ml: d.ml, vol: d.vol, t: d.t, ...benannt(d) });
    }
    const planGut = x => !!x && istZeit(x.schlaf) && istZeit(x.training) && x.training > x.schlaf && ['hin', 'normal', 'best'].includes(x.ziel);
    const davorGut = v => !!v && planGut(v.plan) && (v.seit === null || istZeit(v.seit));
    const verlauf = (Array.isArray(s.verlauf) ? s.verlauf : []).map(e => {
      if (!e || e.typ !== 'neu' || !('davor' in e)) return e;
      const { davor, ...rest } = e;
      return davorGut(davor) ? { ...rest, davor: { plan: davor.plan, morgen: leseMorgen(davor.morgen, drinks), seit: davor.seit } } : rest;
    }).filter(e => e && (
      (e.typ === 'neu' && istZahl(e.id, 1, 1e9)) || (e.typ === 'weg' && istGetraenk(e.d)) ||
      (e.typ === 'gruppe' && Array.isArray(e.ids) && e.ids.every(i => istZahl(i, 1, 1e9))) ||
      (e.typ === 'zeit' && istZahl(e.id, 1, 1e9) && istZeit(e.t)) || (e.typ === 'wasser' && istZeit(e.t))));
    return {
      stand: { v: 1, laeuft: s.laeuft, profil: { alter: p.alter, kg: p.kg, sex: p.sex },
        plan: { schlaf: plan.schlaf, training: plan.training, ziel: plan.ziel },
        limit: s.limit, limitText: sauber(s.limitText, 200),
        vorhaben: (Array.isArray(s.vorhaben) ? s.vorhaben : []).filter(d => istGetraenk({ ...d, id: 1, t: 2e12 })).slice(0, 30)
          .map(d => ({ art: istArt(d.art) ? d.art : 'eigenes', ml: d.ml, vol: d.vol, ...benannt(d) })),
        beginn: s.beginn, ...(istZeit(s.seit) ? { seit: s.seit } : {}), drinks, ...mitListe(leseWasser(s.wasser)), verlauf, morgen: leseMorgen(s.morgen, drinks) },
      meldung: drinks.length < roh.length || !Array.isArray(s.drinks)
        ? 'Ein Teil der gespeicherten Getränke war beschädigt und fehlt. Bitte prüfe die Liste.' : '',
    };
  }

  const mitListe = l => l?.length ? { wasser: l } : {};      // ohne Wasser fehlt das Feld
  const leseWasser = l => (Array.isArray(l) ? l : []).filter(x => x && istZahl(x.ml, 1, 2000) && istZeit(x.t)).map(({ ml, t }) => ({ ml, t })).slice(-100);
  const leseMorgen = (m, drinks) => !m || typeof m !== 'object' ? null : {
    nichts: m.nichts === true && !drinks.length,
    schlaf: istZeit(m.schlaf) && istZeit(m.auf) && m.auf > m.schlaf ? m.schlaf : null,
    auf: istZeit(m.schlaf) && istZeit(m.auf) && m.auf > m.schlaf ? m.auf : null,
    befinden: ['gut', 'matt', 'uebel'].includes(m.befinden) ? m.befinden : null,
  };
  const benannt = d => sauber(d.name, 24) && !istArt(d.art) ? { name: sauber(d.name, 24) } : {};
  const neuePerson = id => ({ id, name: '', getraenke: [], zuletzt: [], groessen: {}, stand: null, abende: [] });
  // Zuletzt gewählte Größe je Sorte, { bier: 330 }. Fehlt eine, gilt die Vorgabe.
  const leseGroessen = g => Object.fromEntries(Object.entries(ARTEN).filter(([art, a]) => a.groessen.includes(g?.[art])).map(([art]) => [art, g[art]]));
  const sorte = (art, groessen) => ({ art, ml: groessen?.[art] || ARTEN[art].ml, vol: ARTEN[art].vol });
  const naechsteGroesse = (art, ml) => { const l = ARTEN[art].groessen; return l[(l.indexOf(ml) + 1) % l.length]; };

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
      const pers = { ...neuePerson(p.id), name: sauber(p.name, 20), groessen: leseGroessen(p.groessen), abende: leseAbende(p.abende) };
      for (const g of Array.isArray(p.getraenke) ? p.getraenke : []) {
        if (g && sauber(g.name, 24) && istZahl(g.ml, 1, 2000) && istZahl(g.vol, 0.0001, 96)) pers.getraenke.push({ name: sauber(g.name, 24), ml: g.ml, vol: g.vol });
      }
      pers.zuletzt = (Array.isArray(p.zuletzt) ? p.zuletzt : []).filter(g => g && istZahl(g.ml, 1, 2000) && istZahl(g.vol, 0.0001, 96))
        .reduceRight((l, g) => merkeZuletzt(l, g), []);
      if (p.stand !== null && p.stand !== undefined) {
        const r = leseAbend(p.stand);
        pers.stand = r.stand;
        if (r.meldung) meldungen.push(pers.name ? `Profil „${pers.name}“: ${r.meldung}` : r.meldung);
      }
      personen.push(pers);
    }
    if (!personen.length) return leer(KAPUTT);
    return { alles: { v: 2, aktiv: ids.has(a.aktiv) ? a.aktiv : personen[0].id, personen, ...(istZeit(a.gesichert) ? { gesichert: a.gesichert } : {}) }, meldung: [...new Set(meldungen)].join(' ') };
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
  // Zuletzt benutzt: neuestes zuerst. Andere Größe oder Stärke ist ein eigener Eintrag.
  const gleicheSorte = (a, b) => a.ml === b.ml && a.vol === b.vol && (a.name || '') === (b.name || '');
  function merkeZuletzt(liste, d) {
    const g = { name: sauber(d.name, 24), ml: d.ml, vol: d.vol };
    return [g, ...liste.filter(x => !gleicheSorte(x, g))].slice(0, 8);
  }
  // Was dauerhaft gemerkt ist, steht dort schon
  const zeigeZuletzt = (liste, gemerkt) => liste.filter(x => !gemerkt.some(g => gleicheSorte(x, g))).slice(0, 4);

  // Zeiten für einen neuen Abend, mit den Uhrzeiten vom letzten Mal als Gewohnheit. An Silvester wird es
  // später: 23:30 wäre dort zu optimistisch gerechnet. Zur Gewohnheit wird diese eine Nacht nicht.
  const istSilvester = d => d.getMonth() === 11 && d.getDate() === 31;
  function vorschlag(jetzt, letzter) {
    const abend = new Date(jetzt);
    if (abend.getHours() < 5) abend.setDate(abend.getDate() - 1);
    const um = (tage, h, min) => new Date(abend.getFullYear(), abend.getMonth(), abend.getDate() + tage, h, min).getTime();
    const viertel = 15 * 60e3, frueh = Math.ceil((jetzt + H) / viertel) * viertel;
    const s = letzter && !istSilvester(new Date(letzter.schlaf - 12 * H)) ? new Date(letzter.schlaf) : null, t = letzter ? new Date(letzter.training) : null;
    const schlaf = Math.max(frueh, s ? um(s.getHours() < 12 ? 1 : 0, s.getHours(), s.getMinutes()) : um(0, 23, 30), istSilvester(abend) ? um(1, 1, 30) : 0);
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
    // Vier Schlafenszeiten. Wird es später, rücken sie nach. An Silvester beginnen sie erst nach Mitternacht.
    const alle = [[0, 22], [0, 23], [1, 0], [1, 1], [1, 2], [1, 3], [1, 4]].map(([plus, h]) => um(plus, h, 30));
    let ab = istSilvester(new Date(um(0, 12, 0))) ? 2 : 0;
    if (jetzt < um(1, 5, 0)) while (ab < 3 && alle[laeuft ? ab + 1 : ab] <= jetzt) ab++;
    return {
      schlaf: alle.slice(ab, ab + 4).filter(t => laeuft || t > jetzt).map(ms => ({ ms })),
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

  // Beispiel für den ersten Besuch: 3 Bier am Abend, Training am nächsten Tag um 17 Uhr.
  // Feste Uhrzeiten, damit es zu jeder Tageszeit gleich aussieht.
  function beispiel(jetzt) {
    const d = new Date(jetzt), um = (tage, h, min) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + tage, h, min).getTime();
    const plan = { schlaf: um(0, 23, 30), training: um(1, 17, 0), ziel: 'normal' };
    const bier = { art: 'bier', ml: ARTEN.bier.ml, vol: ARTEN.bier.vol };
    return { p: { alter: 30, kg: 75, sex: 'm' }, plan, drinks: planGetraenke([bier, bier, bier], plan, um(0, 12, 0)) };
  }

  // Läuft der Abend, gehört schon Getrunkenes zum Plan: Übrig bleibt, was darüber hinaus geplant ist.
  // Ein Getränk, das so nicht geplant war, tritt an die Stelle eines geplanten.
  const gleich = (a, b) => a.art === b.art && a.ml === b.ml && a.vol === b.vol && (a.name || '') === (b.name || '');
  function nochGeplant(vorhaben, drinks) {
    const rest = [...vorhaben];
    let andere = 0;
    for (const d of drinks) {
      const i = rest.findIndex(x => gleich(x, d));
      if (i >= 0) rest.splice(i, 1); else andere++;
    }
    return rest.slice(0, Math.max(0, rest.length - andere));
  }
  // Der ganze Abend als Plan: nie weniger, als schon getrunken ist
  const ganzerPlan = (vorhaben, drinks) => [...drinks.map(({ art, ml, vol, name }) => ({ art, ml, vol, ...(name ? { name } : {}) })), ...nochGeplant(vorhaben, drinks)];

  // „0,33 l“, „4 cl“, nur krumme Mengen in ml
  const inGlas = ml => ml % 10 ? `${zf(ml, ml % 1 ? 1 : 0)} ml` : ml < 100 ? `${ml / 10} cl` : `${(ml / 1000).toLocaleString('de-DE')} l`;
  // Größe und Stärke stehen nur dabei, wenn sie von der Vorgabe abweichen (Größe auch, wenn genau: true)
  function nenne(d, genau) {
    if (ARTEN[d.art]) return ARTEN[d.art].name + (genau || d.ml !== ARTEN[d.art].ml ? ` ${inGlas(d.ml)}` : '');
    const prozent = `${d.vol.toLocaleString('de-DE')} %`;
    if (!d.name) return `${inGlas(d.ml)} mit ${prozent}`;
    const g = ausListe(d.name), wort = staerken(g).find(x => x[1] === d.vol)?.[0];
    return [d.name, (genau || (g && d.ml !== g.ml)) && inGlas(d.ml), (g ? d.vol !== g.vol : genau) && (wort || prozent)].filter(Boolean).join(' ');
  }
  // Gleiche Getränke zusammenfassen: [{ d, n, name }]
  function gruppiere(liste) {
    const g = new Map();
    for (const d of liste) {
      const k = [d.art, d.name || '', d.ml, d.vol].join('|');
      if (g.has(k)) g.get(k).n++; else g.set(k, { d, n: 1 });
    }
    // Zwei Größen derselben Sorte: dann steht sie bei beiden
    const l = [...g.values()];
    return l.map(x => ({ ...x, name: nenne(x.d, l.some(y => y !== x && y.d.art === x.d.art && (y.d.name || '') === (x.d.name || ''))) }));
  }
  const beschreibe = liste => gruppiere(liste).map(g => `${g.n} × ${g.name}`).join(', ');

  // Leerer Abend. Körperangaben, Ziel und gewohnte Uhrzeiten bleiben.
  function neuerAbend(profil, jetzt, letzter) {
    const v = vorschlag(jetzt, letzter);
    if (letzter?.training > v.schlaf) v.training = letzter.training;      // schon verschobenes Training behalten
    return { v: 1, laeuft: false, profil, plan: { ...v, ziel: letzter?.ziel || 'normal' },
      limit: null, limitText: '', vorhaben: [], beginn: jetzt, drinks: [], verlauf: [], morgen: null };
  }

  // Ein beendeter oder nie gestarteter Abend macht Platz für den nächsten. Solange
  // rechnerisch Restalkohol da ist, bleibt er immer. karenz: Nachlauf nach dem Training.
  function aktuell(s, jetzt, karenz = 2 * H) {
    if (!s) return s;
    const { plan, drinks } = s;
    if (!s.laeuft && s.limit === null) {
      if (plan.schlaf > jetzt) return s;
      // Wer nur länger aufbleibt, behält seine angetippten Getränke und sein Wasser. Am nächsten Tag sind sie weg.
      const wach = jetzt < plan.schlaf + 4 * H;
      return { ...neuerAbend(s.profil, jetzt, plan), vorhaben: wach ? s.vorhaben : [], ...mitListe(wach && s.wasser) };
    }
    if (wert(drinks, jetzt, LANGSAM, s.profil) > 0) return s;
    const bett = Math.max(plan.schlaf, ...drinks.map(d => d.t));
    const ende = plan.training - bett <= 24 * H ? plan.training + karenz : bett + 18 * H;
    return jetzt >= ende ? neuerAbend(s.profil, jetzt, plan) : s;
  }

  // Wieder ein Getränk, obwohl vom letzten Abend noch Restalkohol da ist: Die alten Getränke
  // zählen weiter mit, Schlafen und Training rücken auf den neuen Abend.
  function weiter(s, t) {
    const v = vorschlag(t, s.plan), vorbei = s.plan.training <= t;
    const nochEineNacht = t >= s.plan.schlaf + 12 * H && s.plan.training > v.schlaf;
    if (!s.laeuft || !(vorbei || nochEineNacht)) return s;
    return { ...s, seit: t, plan: { ...s.plan, schlaf: v.schlaf, training: vorbei ? v.training : s.plan.training }, morgen: null };
  }

  /* ---------- Vorher, Abend, Morgen danach ---------- */

  // Morgen ist es 4 h nach dem Schlafengehen oder dem letzten Getränk, spätestens 1 h vor dem Training
  function morgenAb(s) {
    const letzte = Math.max(s.plan.schlaf, ...s.drinks.map(d => d.t));
    return Math.min(letzte + 4 * H, Math.max(s.plan.schlaf, s.plan.training - H));
  }
  // Die letzte Nacht ist schon beantwortet und abgeschlossen, zum Beispiel nach dem Training am Morgen
  const schonDa = (s, jetzt, abende) => !s.laeuft && s.limit === null && abende.some(a => a.tag === tagVon(alsNacht(s, jetzt)));
  // Welche Ansicht gerade passt
  function phase(s, jetzt, abende = []) {
    if (!s) return 'vorher';
    if (!s.laeuft && s.limit === null) {
      const h = new Date(jetzt).getHours();
      return h >= 4 && h < 12 && !schonDa(s, jetzt, abende) ? 'morgen' : 'vorher';
    }
    if (jetzt >= morgenAb(s)) return 'morgen';
    // Mit Plan geht es 5 h vor dem Schlafen ans Eintragen, spätestens aber um 19 Uhr, auch wenn die Nacht lang wird
    const d = new Date(s.plan.schlaf - 12 * H), um19 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 19).getTime();
    return s.laeuft || jetzt >= Math.min(s.plan.schlaf - 5 * H, um19) ? 'abend' : 'vorher';
  }

  // Für den Morgen: der letzte Abend, auch wenn er nie gestartet oder geplant wurde
  function alsNacht(s, jetzt) {
    if (s.laeuft) return s;
    if (s.plan.schlaf <= jetzt) return { ...s, laeuft: true, beginn: s.plan.schlaf - 4 * H };
    const am = (ms, tage) => { const q = new Date(ms), d = new Date(jetzt); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + tage, q.getHours(), q.getMinutes()).getTime(); };
    const schlaf = am(s.plan.schlaf, 0) <= jetzt ? am(s.plan.schlaf, 0) : am(s.plan.schlaf, -1);
    const training = am(s.plan.training, 0) > jetzt ? am(s.plan.training, 0) : am(s.plan.training, 1);
    return { ...s, laeuft: true, beginn: schlaf - 4 * H, plan: { ...s.plan, schlaf, training }, limit: null, limitText: '', vorhaben: [] };
  }

  // Unter „Morgen danach“ geht es erst morgen weiter, wenn für heute schon etwas geplant ist. Eine Antwort
  // würde den Plan sonst überschreiben. Ebenso abends, wenn bis zum Training noch eine Nacht liegt.
  function zuFrueh(s, jetzt, abende = []) {
    if (schonDa(s, jetzt, abende)) return true;
    if (s.plan.schlaf <= jetzt) return false;
    if (s.laeuft || s.limit !== null || s.vorhaben.length) return true;
    return phase(s, jetzt) !== 'morgen' && alsNacht(s, jetzt).plan.training > s.plan.schlaf;
  }

  // „22:15“ am Abend, „01:30“ in der Nacht danach. bezug: Schlafenszeit dieses Abends
  function abendZeit(text, bezug) {
    const m = /^(\d\d):(\d\d)/.exec(String(text ?? ''));
    if (!m) return { fehler: 'Bitte eine Uhrzeit angeben.' };
    const b = new Date(bezug);
    const d = new Date(b.getFullYear(), b.getMonth(), b.getDate() - (b.getHours() < 12 ? 1 : 0) + (+m[1] < 12 ? 1 : 0));
    return vonLokal(`${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}T${m[0]}`);
  }

  function pruefeNachtrag(roh, bezug, jetzt) {
    const f = {}, anzahl = zahl(roh.anzahl), bis = abendZeit(roh.bis, bezug), von = abendZeit(roh.von, bezug);
    // 5 bis 12 Uhr kann auch der Vormittag davor sein, zum Beispiel „von 11:00 bis 18:00“
    const vortag = (z, grenze) => {
      if (z.fehler || z.ms <= grenze || new Date(z.ms).getHours() < 5 || new Date(z.ms).getHours() > 11) return;
      const d = new Date(z.ms);
      z.ms = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, d.getHours(), d.getMinutes()).getTime();
    };
    vortag(bis, jetzt);
    vortag(von, bis.fehler ? jetzt : Math.min(jetzt, bis.ms));
    if (!Number.isInteger(anzahl) || anzahl < 1 || anzahl > 20) f.anzahl = 'Bitte eine Anzahl von 1 bis 20 angeben.';
    if (von.fehler) f.von = von.fehler;
    else if (von.ms > jetzt) f.von = 'Diese Uhrzeit liegt noch in der Zukunft.';
    if (bis.fehler) f.bis = bis.fehler;
    else if (bis.ms > jetzt) f.bis = 'Diese Uhrzeit liegt noch in der Zukunft.';
    else if (!f.von && bis.ms < von.ms) f.bis = 'Das Ende liegt vor dem Anfang.';
    const ok = !Object.keys(f).length;
    return { ok, fehler: f, zeiten: ok ? verteile(anzahl, von.ms, bis.ms) : [] };
  }

  // Ein Getränk mitten im Schlaf heißt: Eine der beiden Zeiten stimmt nicht
  const imSchlaf = (drinks, schlaf, auf) => drinks.find(d => d.t > schlaf && d.t < auf);

  function pruefeSchlaf(roh, bezug, jetzt, drinks = []) {
    const f = {}, ein = abendZeit(roh.ein, bezug), m = /^(\d\d):(\d\d)/.exec(String(roh.auf ?? ''));
    if (ein.fehler) f.ein = ein.fehler;
    else if (ein.ms > jetzt) f.ein = 'Diese Uhrzeit liegt noch in der Zukunft.';
    if (!m) f.auf = 'Bitte eine Uhrzeit angeben.';
    if (f.ein || f.auf) return { ok: false, fehler: f };
    const d = new Date(ein.ms);
    let auf = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +m[1], +m[2]).getTime();
    if (auf <= ein.ms) auf = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, +m[1], +m[2]).getTime();
    if (auf > jetzt) f.auf = 'Diese Uhrzeit liegt noch in der Zukunft.';
    const wach = imSchlaf(drinks, ein.ms, auf);
    if (!f.auf && wach) f.ein = `Um ${alsLokal(wach.t).slice(11)} ist noch ein Getränk eingetragen. Bitte prüfe beide Zeiten.`;
    return { ok: !f.auf && !f.ein, fehler: f, schlaf: ein.ms, auf };
  }

  // Einschätzung am Morgen: 0 wie geplant, 1 leichter, 2 verschieben. Es zählt immer die
  // vorsichtigste Antwort. Wer sich gut fühlt, senkt sie nicht. Fehlt etwas, wird nachgefragt.
  function empfehlung(s, jetzt) {
    const m = s.morgen || {}, { drinks, profil: p, plan } = s;
    if (plan.training <= jetzt) return { offen: 'training' };
    if (!drinks.length && !m.nichts) return { offen: 'getraenke' };
    if (!m.schlaf || !m.auf) return { offen: 'schlaf' };
    if (imSchlaf(drinks, m.schlaf, m.auf)) return { offen: 'schlaf', widerspruch: true };
    if (!m.befinden) return { offen: 'befinden' };
    const l = lage(drinks, p, plan), stunden = (m.auf - m.schlaf) / H;
    // Liegt noch eine Nacht dazwischen, sagt die Faustregel für „den Tag danach“ nichts mehr
    if (plan.training >= m.auf + 18 * H && l.oben === 0) return { offen: null, stufe: null, l, stunden };
    const stufe = Math.max(RANG[l.ampel], stunden < 6 ? 1 : 0, { gut: 0, matt: 1, uebel: 2 }[m.befinden]);
    return { offen: null, stufe, l, stunden, frei: nullZeit(drinks, LANGSAM, p) };
  }

  /* ---------- Rückblick: die letzten Abende ---------- */

  // Der Kalendertag, zu dem ein Abend gehört, auch wenn man erst nach Mitternacht schläft
  function tagVon(s) {
    const d = new Date(s.plan.schlaf - 12 * H);
    return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
  }
  const jeKg = (g, p) => Math.floor(g / p.kg * 1000 + 1e-6) / 1000;      // abgerundet, siehe proKg
  const rund = (x, stellen) => Math.round(x * 10 ** stellen) / 10 ** stellen;
  const TRAINING = ['geplant', 'leichter', 'aus', 'egal'];      // egal: Frage übersprungen

  // Woran man den Eintrag eines Abends erkennt: am Beginn, nicht am Kalendertag. So überschreibt nie ein
  // Abend den anderen. Einträge ohne Beginn (älteres Format) erkennt man am Tag.
  const beginnVon = s => s.seit || s.beginn;
  const istVon = (a, s) => a.von ? a.von === beginnVon(s) : a.tag === tagVon(s);

  const VOLL = 200;                               // so viele Abende hebt der Rückblick auf
  // Wasser zählt nur mit, es ändert nie die Einschätzung. Beim zweiten Abend in Folge beginnt es neu.
  const wasserMl = s => (s.wasser || []).filter(x => !s.seit || x.t > s.seit - 2 * H).reduce((n, x) => n + x.ml, 0);
  const mitWasser = ml => ml > 0 ? { wasser: ml } : {};

  // Hält den laufenden Abend im Rückblick auf dem neuesten Stand, ein Eintrag pro Abend.
  // So geht nichts verloren, wenn der Abend später von selbst Platz für den nächsten macht.
  function merkeAbend(abende, s, jetzt) {
    if (!s) return abende;
    // Versehentlich gestartet und wieder zurückgenommen
    if (!s.laeuft) return abende.some(a => a.von === s.beginn) ? abende.filter(a => a.von !== s.beginn) : abende;
    const tag = tagVon(s), alt = abende.find(a => istVon(a, s)), andere = abende.filter(a => !istVon(a, s));
    // Beim zweiten Abend in Folge zählen die Getränke vom ersten nicht noch einmal,
    // auch wenn dessen Eintrag inzwischen gelöscht ist
    const schon = Math.max(0, ...andere.filter(a => a.tag < tag && (!s.seit || a.letzte > s.seit - 48 * H)).map(a => a.letzte || 0)) || (s.seit ? s.seit - 2 * H : 0);      // 2 h Luft, falls das erste Getränk noch vordatiert wird
    const drinks = s.drinks.filter(d => d.t > schon), m = s.morgen || {};
    if (!drinks.length && !(m.nichts && m.befinden)) return andere;
    const g = summe(drinks);
    return [...andere, {
      tag, von: beginnVon(s), g: rund(g, 1), gkg: jeKg(g, s.profil), text: beschreibe(drinks).slice(0, 200),
      letzte: drinks.length ? Math.max(...drinks.map(d => d.t)) : null,
      schlafH: m.schlaf && m.auf ? rund((m.auf - m.schlaf) / H, 1) : null, befinden: m.befinden || null,
      // Wird das Training noch verschoben, gilt die alte Antwort nicht mehr
      training: alt && (alt.trainingAm === s.plan.training || s.plan.training <= jetzt) ? alt.training : null, trainingAm: s.plan.training,
      ...mitWasser(wasserMl(s)),
    }].sort(nachTag).slice(-VOLL);
  }
  const nachTag = (a, b) => a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : (a.von || 0) - (b.von || 0);
  const abendId = a => `${a.tag}|${a.von || 0}`;

  function leseAbende(liste) {
    const da = new Set();
    return (Array.isArray(liste) ? liste : []).filter(a => a && typeof a === 'object' && /^\d{4}-\d\d-\d\d$/.test(a.tag) && !Number.isNaN(Date.parse(a.tag)) &&
      istZahl(a.g, 0, 10000) && istZahl(a.gkg, 0, 300) && !da.has(abendId(a)) && da.add(abendId(a))).map(a => ({
      tag: a.tag, ...(istZeit(a.von) ? { von: a.von } : {}), g: a.g, gkg: a.gkg, text: sauber(a.text, 200), letzte: istZeit(a.letzte) ? a.letzte : null,
      schlafH: istZahl(a.schlafH, 0, 48) ? a.schlafH : null, befinden: ['gut', 'matt', 'uebel'].includes(a.befinden) ? a.befinden : null,
      training: TRAINING.includes(a.training) ? a.training : null, trainingAm: istZeit(a.trainingAm) ? a.trainingAm : null,
      ...mitWasser(istZahl(a.wasser, 1, 2e5) ? a.wasser : 0),
    })).sort(nachTag).slice(-VOLL);
  }

  /* Einen früheren Abend von Hand in den Rückblick eintragen */
  const heuteTag = jetzt => alsLokal(jetzt - 5 * H).slice(0, 10);      // bis 5 Uhr läuft noch der Abend davor
  // Der letzte Abend, solange „Morgen“ danach fragt. Dort zählt auch der Restalkohol mit.
  const gefragterTag = (s, jetzt, abende) => s && !zuFrueh(s, jetzt, abende) ? tagVon(alsNacht(s, jetzt)) : null;
  // roh: { tag, drinks, nichts, schlaf, befinden, training }. Liefert { fehler } oder { ok, abend }
  function pruefeFrueher(roh, s, jetzt, abende) {
    const f = {}, tag = String(roh.tag ?? ''), heute = heuteTag(jetzt), jahr = +heute.slice(0, 4);
    const echt = /^\d{4}-\d\d-\d\d$/.test(tag) && alsLokal(new Date(`${tag}T12:00`).getTime()).slice(0, 10) === tag;
    if (!echt) f.tag = tag ? 'Dieses Datum stimmt nicht. Bitte prüfe es.' : 'Bitte ein Datum angeben.';
    else if (tag > heute) f.tag = 'Dieser Tag liegt noch in der Zukunft.';
    else if (tag === heute) f.tag = 'Das ist der heutige Abend. Trag ihn unter „Eintragen“ ein.';
    else if (tag < `${jahr - 5}${heute.slice(4)}`) f.tag = 'Das ist über 5 Jahre her. Bitte prüfe das Jahr.';
    else if (abende.some(a => a.tag === tag)) f.tag = 'Dieser Abend steht schon im Rückblick. Tippe ihn dort an, um ihn zu ändern.';
    else if (tag === gefragterTag(s, jetzt, abende) || (s.laeuft && tag === tagVon(s))) f.tag = 'Das ist dein letzter Abend. Beantworte dafür die Fragen unter „Morgen“, dann zählt auch der Restalkohol mit.';
    else if (abende.length >= VOLL && tag < abende[0].tag) f.tag = `Dein Rückblick ist voll. Er hebt die letzten ${VOLL} Abende auf.`;
    if (!roh.drinks.length && !roh.nichts) f.drinks = 'Tippe an, was du getrunken hast, oder „Kein Alkohol“.';
    const leer = !String(roh.schlaf ?? '').trim(), schlaf = leer ? null : zahl(String(roh.schlaf).replace(/\s*(h|std\.?|stunden?)\s*$/i, ''));
    if (!leer && !(schlaf > 0 && schlaf <= 24)) f.schlaf = 'Bitte Stunden angeben, zum Beispiel 7,5.';
    if (Object.keys(f).length) return { ok: false, fehler: f };
    const g = summe(roh.drinks);
    // von ist hier der Zeitpunkt des Eintragens: Daran erkennt man den Eintrag, und er gilt als noch nicht gesichert
    let von = jetzt;
    while (von === s.beginn || von === s.seit || abende.some(a => a.von === von)) von++;
    return { ok: true, fehler: f, abend: { tag, von, g: rund(g, 1), gkg: jeKg(g, s.profil), text: beschreibe(roh.drinks).slice(0, 200), letzte: null,
      schlafH: leer ? null : rund(schlaf, 1), befinden: roh.befinden || null, training: roh.training || null, trainingAm: null } };
  }
  const mitFrueher = (abende, abend) => [...abende, abend].sort(nachTag).slice(-VOLL);
  // Kann von diesem Abend noch etwas im Körper sein? Vorsichtig: alles erst um 3 Uhr nachts getrunken
  function nochRest(tag, drinks, p, jetzt) {
    const d = new Date(`${tag}T12:00`), t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 3).getTime();
    return drinks.length > 0 && t <= jetzt && wert(drinks.map(x => ({ ...x, t })), jetzt, LANGSAM, p) > 0;
  }

  const stufeVon = a => a.g > 0 ? 1 + schlafStufe(a.gkg) : 0;    // 0 ohne Alkohol, 1 bis 3 wie die Ampel nach g/kg
  const schlecht = l => l.filter(a => a.befinden !== 'gut').length;
  // Je Stufe: nur zählen, was wirklich beantwortet wurde
  const gruppen = abende => [0, 1, 2, 3].map(stufe => {
    const l = abende.filter(a => stufeVon(a) === stufe), b = l.filter(a => a.befinden), s = l.filter(a => a.schlafH !== null), t = l.filter(a => ['geplant', 'leichter', 'aus'].includes(a.training));
    return { stufe, n: l.length, befragt: b.length, schlecht: schlecht(b), schlaf: s.length ? s.reduce((x, a) => x + a.schlafH, 0) / s.length : null,
      trainiert: t.length, geplant: t.filter(a => a.training === 'geplant').length };
  }).filter(x => x.n);

  // Ein Satz zum Vergleich, erst ab 3 beantworteten Abenden und nur, wenn mehr Alkohol schlechter war.
  // „Dir ging es trotzdem gut“ wird bewusst nie hervorgehoben: Das wäre eine Einladung.
  function vergleich(abende) {
    const b = abende.filter(a => a.befinden);
    for (const ab of [3, 2]) {
      const hoch = b.filter(a => stufeVon(a) >= ab), rest = b.filter(a => stufeVon(a) < ab), s = schlecht(hoch), r = schlecht(rest);
      if (hoch.length < 3 || s * 2 < hoch.length) continue;
      if (rest.length < 3) return { ab, schlecht: s, n: hoch.length, rest: null };
      if (s / hoch.length > r / rest.length) return { ab, schlecht: s, n: hoch.length, rest: { schlecht: r, n: rest.length } };
    }
    return null;
  }
  // Beim Planen: Wie ging es nach ähnlich viel? Nur als Warnung, nie als Entwarnung
  function erfahrung(abende, gkg) {
    const l = abende.filter(a => a.befinden && a.g > 0 && Math.abs(a.gkg - gkg) <= Math.max(0.15, 0.2 * gkg) + 1e-9), s = schlecht(l);
    return gkg > 0 && l.length >= 3 && s * 2 >= l.length ? { schlecht: s, n: l.length } : null;
  }
  // Nach dem letzten Training fragen, ab 1 h nach dem Beginn und höchstens 7 Tage lang
  function offenesTraining(abende, jetzt) {
    const a = abende.at(-1);
    return a && !a.training && a.trainingAm && jetzt >= a.trainingAm + H && jetzt < a.trainingAm + 7 * 24 * H ? a : null;
  }

  /* ---------- Einträge ändern ---------- */

  const merke = (s, e) => { s.verlauf.push(e); if (s.verlauf.length > 200) s.verlauf.shift(); };
  function dazu(s, d) {
    const id = Math.max(0, ...s.drinks.map(x => x.id), ...s.verlauf.flatMap(e => e.ids || e.id || e.d?.id || 0)) + 1;      // Wasser hat keine Nummer
    s.drinks.push({ id, art: d.art, ml: d.ml, vol: d.vol, t: d.t, ...benannt(d) });
    if (s.morgen) s.morgen.nichts = false;
    return id;
  }
  // „Nichts getrunken“ gilt nach einem Getränk nicht mehr, nach „Rückgängig“ aber schon
  const nichtsGesagt = s => s.morgen?.nichts ? { nichts: true } : {};
  // davor: was dieses Getränk nebenbei verändert hat, damit „Rückgängig“ auch das zurücknimmt
  function eintragen(s, d, davor = null) {
    const nichts = nichtsGesagt(s), id = dazu(s, d);
    merke(s, { typ: 'neu', id, ...nichts, ...(davor ? { davor } : {}) });
    return id;
  }
  // Ohne Getränk und ohne Limit hat der Abend noch gar nicht begonnen. Sonst sperrt ein versehentlicher
  // Tipp am Vormittag den ganzen Tag. Mit Limit bleibt es dabei: Nach dem Start nur noch senken.
  function pruefeLauf(s, jetzt) {
    if (s.drinks.length) s.laeuft = true;
    else if (s.limit === null && !s.morgen && s.plan.schlaf > jetzt) s.laeuft = false;
  }
  // Wasser beginnt keinen Abend und zählt nirgends in die Rechnung
  function trinkeWasser(s, ml, t) {
    s.wasser = [...(s.wasser || []), { ml, t }].slice(-100);
    merke(s, { typ: 'wasser', t });
  }
  // Mehrere auf einmal nachtragen, „Rückgängig“ nimmt sie zusammen zurück
  function nachtragen(s, d, zeiten) {
    const nichts = nichtsGesagt(s);
    merke(s, { typ: 'gruppe', ids: zeiten.map(t => dazu(s, { ...d, t })), ...nichts });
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
    if (e.davor) { s.plan = e.davor.plan; s.morgen = e.davor.morgen; if (e.davor.seit) s.seit = e.davor.seit; else delete s.seit; }
    if (e.typ === 'gruppe') s.drinks = s.drinks.filter(x => !e.ids.includes(x.id));
    if (e.typ === 'weg') s.drinks.push(e.d);
    if (e.typ === 'zeit') { const d = s.drinks.find(x => x.id === e.id); if (d) d.t = e.t; }
    if (e.typ === 'wasser') { const i = (s.wasser || []).map(x => x.t).lastIndexOf(e.t); if (i >= 0) s.wasser = s.wasser.filter((_, j) => j !== i); }
    if (e.nichts && s.morgen && !s.drinks.length) s.morgen.nichts = true;
    return e;
  }

  /* ---------- Datensicherung ---------- */

  const SICHERUNG = 'trinken-training-sicherung';
  const leerePerson = p => !p.name && !p.stand && !p.getraenke.length && !p.zuletzt.length && !p.abende.length;
  const sicherung = (alles, jetzt) => JSON.stringify({ art: SICHERUNG, v: 1, erstellt: jetzt, daten: { v: 2, aktiv: alles.aktiv, personen: alles.personen.filter(p => !leerePerson(p)) } });

  // Prüft den Inhalt einer Datei: { fehler } oder { alles, erstellt, teils }. teils: etwas darin war unbrauchbar
  function leseSicherung(text, jetzt) {
    let a = null;
    try { a = JSON.parse(String(text).replace(/^\ufeff/, '')); } catch { /* gemeldet wird unten */ }
    if (a?.art !== SICHERUNG) return { fehler: 'Das ist keine Sicherung dieser Seite, oder die Datei ist beschädigt. Der Name der richtigen Datei beginnt mit „trinken-sicherung“.' };
    if (a.v !== 1) return { fehler: 'Diese Sicherung stammt aus einer neueren Fassung der Seite. Lade die Seite neu und versuche es noch einmal.' };
    const { alles, meldung } = lesen(JSON.stringify(a.daten ?? null));
    const roh = (Array.isArray(a.daten?.personen) ? a.daten.personen : []).reduce((n, p) => n + (Array.isArray(p?.abende) ? p.abende.length : 0), 0);
    // Zeiten weit in der Zukunft würden den Abend nie enden lassen
    let teils = !!meldung;
    const morgen = alsLokal(jetzt + 24 * H).slice(0, 10);
    for (const p of alles.personen) {
      const s = p.stand;
      if (s && (s.beginn > jetzt + H || s.seit > jetzt + H || s.plan.schlaf > jetzt + 49 * H || s.plan.training > jetzt + 97 * H || s.drinks.some(d => d.t > jetzt + H))) {
        p.stand = neuerAbend(s.profil, jetzt, null);
        teils = true;
      }
      if (p.stand?.wasser) p.stand.wasser = p.stand.wasser.filter(x => x.t <= jetzt + H);
      p.abende = p.abende.filter(x => x.tag <= morgen);
    }
    if (alles.personen.reduce((n, p) => n + p.abende.length, 0) < roh) teils = true;
    if (alles.personen.every(leerePerson)) return { fehler: teils ? 'Die Datei ist beschädigt und lässt sich nicht lesen.' : 'In dieser Sicherung steht nichts.' };
    return { alles, erstellt: istZeit(a.erstellt) && a.erstellt <= jetzt + H ? a.erstellt : null, teils };
  }

  // Ein Abend von hier und einer aus der Sicherung. Läuft nur einer noch, gilt der. Laufen beide, zählen
  // alle Getränke zusammen, denn im Zweifel ist mehr getrunken worden. Die Körperangaben bleiben die von hier.
  function vereineAbend(hier, dort, abende, jetzt) {
    const a = aktuell(hier, jetzt), b = aktuell(dort, jetzt), begonnen = s => s.laeuft || s.limit !== null;
    if (!a || !b || !begonnen(b)) return { stand: a || b, mehr: 0 };
    const rest = x => wert(x.drinks, jetzt, LANGSAM, a.profil) > 0;
    const selber = beginnVon(a) === beginnVon(b), selberTag = tagVon(a) === tagVon(b), bekannt = !selber && abende.some(x => istVon(x, b));
    // Hier schon abgeschlossen: Der alte Abend steht im Rückblick und soll nicht wieder anfangen
    if (bekannt && !rest(b)) return { stand: a, mehr: 0 };
    // Beide Male derselbe Tag: Wasser von hier und aus der Datei zusammen, jeder Tipp einmal
    const hierW = a.wasser || [], alleW = [...hierW, ...(b.wasser || []).filter(x => !hierW.some(y => y.t === x.t))].sort((x, y) => x.t - y.t).slice(-100);
    const wasser = selberTag ? mitListe(alleW) : {};
    if (!begonnen(a)) return { stand: { ...b, profil: a.profil, ...wasser }, mehr: b.drinks.length };
    const [basis, andere] = selberTag || beginnVon(a) >= beginnVon(b) ? [a, b] : [b, a];
    const s = { ...basis, profil: a.profil, drinks: [...basis.drinks], ...wasser, morgen: basis.morgen && { ...basis.morgen } };
    const dasselbe = (x, d) => gleich(x, d) && (Math.abs(x.t - d.t) < 60e3 || (selber && x.id === d.id));
    // Vom Abend davor zählt nur mit, was noch nicht abgebaut ist
    const fehlt = (selberTag || rest(andere) ? andere.drinks : []).filter(d => !s.drinks.some(x => dasselbe(x, d)) && !s.verlauf.some(e => e.typ === 'weg' && dasselbe(e.d, d)));
    for (const d of fehlt) dazu(s, d);
    if (selber && b.limit !== null && (a.limit === null || b.limit < a.limit)) { s.limit = b.limit; s.limitText = b.limitText; }
    // Sonst stünde derselbe Abend zweimal im Rückblick
    return { stand: s, mehr: basis === a ? fehlt.length : b.drinks.length, doppelt: !selber && selberTag && !bekannt ? b : null };
  }

  // Führt eine Sicherung mit dem zusammen, was schon hier ist: Nichts wird überschrieben oder gelöscht, nur
  // Fehlendes ergänzt. liste: was mit jedem Profil aus der Datei passiert
  function einlesen(hier, dort, jetzt, erstellt = null) {
    const da = hier.personen.filter(p => !leerePerson(p)), neu = dort.personen.filter(p => !leerePerson(p));
    const klein = p => p.name.toLowerCase(), paar = new Map(), vergeben = new Set();
    // Dieselbe Person: gemeinsamer Abend, gleicher Name, oder beide Male das einzige Profil und eines ohne Namen
    for (const passt of [(p, q) => p.abende.some(x => x.von && q.abende.some(y => y.von === x.von)), (p, q) => klein(p) === klein(q),
      (p, q) => da.length === 1 && neu.length === 1 && (!p.name || !q.name)]) {
      for (const q of neu) {
        const p = !paar.has(q) && da.find(x => !vergeben.has(x) && passt(x, q));
        if (p) { paar.set(q, p); vergeben.add(p); }
      }
    }
    const personen = da.map(p => ({ ...p, stand: aktuell(p.stand, jetzt) })), liste = [];
    const frei = (name, ohne) => !personen.some(p => p !== ohne && klein(p) === name.toLowerCase());
    let naechste = Math.max(0, ...hier.personen.map(p => p.id)), aktiv = da.some(p => p.id === hier.aktiv) ? hier.aktiv : null;
    for (const q of neu) {
      const alt = paar.get(q), ziel = alt ? personen.find(p => p.id === alt.id) : neuePerson(++naechste), vorher = JSON.stringify(ziel);
      const { stand, mehr, doppelt } = vereineAbend(ziel.stand, q.stand, ziel.abende, jetzt);
      const weg = x => doppelt && istVon(x, doppelt), kennt = new Set(ziel.abende.map(abendId));
      const abende = new Map(q.abende.filter(x => !weg(x)).map(x => [abendId(x), x]));
      for (const x of ziel.abende.filter(x => !weg(x))) {
        const y = abende.get(abendId(x));
        abende.set(abendId(x), y ? { ...x, schlafH: x.schlafH ?? y.schlafH, befinden: x.befinden ?? y.befinden, training: x.training ?? (x.trainingAm === y.trainingAm ? y.training : null), ...mitWasser(x.wasser || y.wasser) } : x);
      }
      const name = ziel.name;
      if (!ziel.name && q.name) {
        let n = q.name;
        for (let i = 2; !frei(n, ziel); i++) n = `${q.name.slice(0, 16)} ${i}`;
        ziel.name = n;
      }
      ziel.getraenke = ziel.getraenke.reduce((l, g) => merkeGetraenk(l, g), q.getraenke);
      ziel.zuletzt = [...ziel.zuletzt, ...q.zuletzt.filter(g => !ziel.zuletzt.some(x => gleicheSorte(x, g)))].slice(0, 8);
      ziel.groessen = { ...ziel.groessen, ...q.groessen, ...ziel.groessen };
      ziel.stand = stand;
      ziel.abende = [...abende.values()].sort(nachTag).slice(-VOLL);
      if (!alt) personen.push(ziel);
      if (q.id === dort.aktiv && aktiv === null) aktiv = ziel.id;
      liste.push({ name: q.name, zu: alt ? name : null, neu: !alt, geaendert: JSON.stringify(ziel) !== vorher, mehr,
        laeuft: stand?.laeuft ? tagVon(stand) : null, abende: ziel.abende.filter(x => !kennt.has(abendId(x)) && !(stand?.laeuft && istVon(x, stand))).length });
    }
    const gesichert = Math.max(hier.gesichert || 0, erstellt || 0);
    return { alles: { v: 2, aktiv: aktiv ?? personen[0].id, personen, ...(gesichert ? { gesichert } : {}) }, liste, vorher: da.length };
  }
  // Abende, die in der letzten Sicherung noch fehlen
  const ungesichert = (abende, gesichert) => abende.filter(a => (a.von || Date.parse(a.tag)) > (gesichert || 0)).length;

  return { H, R, ARTEN, LISTE, ANZAHL, ausListe, staerken, schnapsCl, sorte, naechsteGroesse, inGlas, nenne, LANGSAM, SCHNELL, gramm, summe, promille, wert, nullZeit, kurve, ampel, schlafStufe,
    lage, szenario, kipppunkte, einfluss, limitStatus, zahl, alsLokal, vonLokal, pruefeProfil, pruefeZeiten, pruefeLimit, pruefeGetraenk,
    pruefeTrinkzeit, lesen, neuePerson, pruefeName, merkeGetraenk, merkeZuletzt, zeigeZuletzt, vorschlag, zeitwahl, mitSchlaf, neuerAbend, aktuell, weiter, verteile, planGetraenke, beispiel,
    gruppiere, beschreibe, gleich, nochGeplant, ganzerPlan, phase, zuFrueh, alsNacht, abendZeit, pruefeNachtrag, pruefeSchlaf, empfehlung,
    tagVon, merkeAbend, beginnVon, istVon, abendId, schonDa, pruefeLauf, proKg, gruppen, vergleich, erfahrung, offenesTraining,
    wasserMl, trinkeWasser, heuteTag, gefragterTag, pruefeFrueher, mitFrueher, nochRest, nachtragen, eintragen, entfernen, zeitAendern, zurueck, zf, leerePerson, sicherung, leseSicherung, einlesen, ungesichert };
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
    for (const p of alles.personen) p.abende = R.merkeAbend(p.abende, p.stand, Date.now());
    stand = R.aktuell(person().stand, Date.now());
  }
  function sichern() {
    person().stand = stand;
    person().abende = R.merkeAbend(person().abende, stand, Date.now());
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

  // Wie auffrischen, aber für alles, was sich auf den gezeigten Abend bezieht. Der kann inzwischen
  // abgeschlossen sein, zum Beispiel wenn die Seite über das Training hinaus offen war.
  function nochDerselbe() {
    const alt = aktiv() ? R.beginnVon(stand) : 0;
    if (!auffrischen() || !stand) { zeigePassend(); return false; }
    if (!alt || (stand.laeuft && R.beginnVon(stand) === alt)) return true;
    sichern();
    if (ansicht === 'morgen') zeige('morgen'); else zeigePassend();
    kurzinfo(person().abende.some(a => a.von === alt) ? 'Dieser Abend ist inzwischen abgeschlossen. Unter „Morgen“ im Rückblick kannst du ihn noch ändern.' : 'Die Seite war nicht mehr aktuell. Bitte schau noch einmal.', false);
    return false;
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
  const name = d => ARTEN[d.art] || d.name ? R.nenne(d) : 'Eigenes';
  const menge = d => `${R.inGlas(d.ml)}, ${d.vol.toLocaleString('de-DE')} %`;
  const kurzname = d => ARTEN[d.art]?.name || d.name || 'Eigenes';      // ohne Größe und Stärke
  const voll = d => `${kurzname(d)}, ${menge(d)}`;
  // Bier, Wein oder Shot in der zuletzt gewählten Größe
  const sorte = art => R.sorte(art, person().groessen);
  const marke = (a, kurz) => el('span', { class: 'marke', 'data-ampel': a, text: kurz ? FARBE[a] : `${FARBE[a]}: ${AMPEL[a]}` });
  const aktiv = () => !!(stand && stand.laeuft);

  /* ---------- Dialoge, Kurzinfo ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-notfall], [data-zu]');
    if (!b) return;
    if (b.hasAttribute('data-notfall')) { if (!$('d-notfall').open) $('d-notfall').showModal(); }
    else b.closest('dialog').close();
  });
  // Nur ein Tipp neben den Dialog schließt ihn, nicht einer in die Lücke zwischen zwei Zeilen
  document.querySelectorAll('dialog').forEach(d => {
    const daneben = e => { const r = d.getBoundingClientRect(); return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
    let begann = false;
    d.addEventListener('pointerdown', e => { begann = daneben(e); });
    d.addEventListener('click', e => { if (begann && daneben(e)) d.close(); });
  });

  // frueher: Nummer des gerade eingetragenen Getränks, dann lässt es sich gleich vordatieren
  let infoUhr = 0, infoId = 0;
  function kurzinfo(text, mitZurueck, frueher = 0) {
    const k = $('kurzinfo');
    infoId = frueher;
    $('info-text').textContent = text;
    $('info-zurueck').hidden = !mitZurueck;
    $('info-frueher').hidden = !frueher;
    k.classList.toggle('tief', mitZurueck);
    k.hidden = false;
    clearTimeout(infoUhr);
    infoUhr = setTimeout(() => { k.hidden = true; }, frueher ? 12000 : 7000);
  }

  /* ---------- Ansichten ---------- */
  let ansicht = 'vorher';
  function zeige(neu, feld) {
    const vorher = ansicht;
    ansicht = stand ? neu : 'vorher';
    $('kurzinfo').hidden = true;
    document.body.dataset.ansicht = ansicht;
    for (const a of ['vorher', 'abend', 'morgen']) $('ansicht-' + a).hidden = a !== ansicht;
    // Vorher stehen die Getränke oben, damit beim Antippen nichts verrutscht. Am Abend unten, beim Daumen.
    if (ansicht === 'vorher') $('buehne').insertBefore($('eintragen'), $('ampelkarte')); else $('buehne').append($('eintragen'));
    $('eintragen-text').hidden = ansicht !== 'vorher';
    $('rueckgaengig').hidden = ansicht === 'vorher';
    document.querySelectorAll('[data-ansicht]').forEach(b => {
      if (b === document.body) return;
      b.disabled = !stand && b.dataset.ansicht !== 'vorher';
      if (b.dataset.ansicht === ansicht) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    geist = null;
    if (ansicht === 'vorher' && (vorher !== 'vorher' || gefuelltFuer !== wer)) planFuellen();
    zeichnen();
    for (const z of ['buehne', 'tafel']) $(z).scrollTop = 0;       // jede Ansicht beginnt oben
    window.scrollTo(0, 0);
    if (feld) { const f = $(feld); f.scrollIntoView({ block: 'center' }); (f.matches('input') ? f : f.querySelector('[aria-pressed=true]') || f.querySelector('button'))?.focus({ preventScroll: true }); }
  }
  const phase = (jetzt = Date.now()) => R.phase(stand, jetzt, person().abende);
  const zeigePassend = feld => zeige(phase(), feld);
  // Wechsel über einen Knopf auf der Seite. Dort, wo er stand, liegen danach die Getränke:
  // Ein versehentlicher Doppeltipp soll kein Getränk eintragen.
  let gesperrtBis = 0;
  function zumEintragen() {
    zeige('abend');
    gesperrtBis = performance.now() + 500;
    document.querySelector('nav [aria-current]')?.focus({ preventScroll: true });
  }
  // Der Abend läuft und es ist schon etwas eingetragen
  const imGang = () => aktiv() && stand.drinks.length > 0;
  const planListe = () => imGang() ? R.ganzerPlan(stand.vorhaben, stand.drinks) : stand.vorhaben;
  // Der letzte Abend ist gelaufen, der nächste noch nicht begonnen
  const abendVorbei = () => !!stand && (stand.laeuft || stand.limit !== null) && phase() === 'morgen';
  document.querySelectorAll('nav [data-ansicht]').forEach(b => b.addEventListener('click', () => zeige(b.dataset.ansicht)));

  /* ---------- Abend ---------- */
  function warnung(text, schlimm, knopf) {
    return el('div', { class: 'hinweis' + (schlimm ? ' schlimm' : '') }, el('p', { text }),
      knopf && el('button', { type: 'button', class: 'knopf notfallklein', 'data-notfall': true, text: 'Was tun im Notfall?' }));
  }

  // Nur neu setzen, wenn sich etwas ändert: Sonst liest der Screenreader alles alle 15 s vor.
  const setzeText = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
  // Ebenso für Listen und Tabellen ohne Knöpfe: Markierter Text bleibt markiert
  function setzeKinder(id, ...kinder) {
    const neu = el('div', {}, ...kinder);
    if ($(id).innerHTML !== neu.innerHTML) $(id).replaceChildren(...neu.childNodes);
  }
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

  let urteilTun = null;
  $('urteil-knopf').addEventListener('click', () => urteilTun?.());
  // Begründung der Ampel, gleich für Plan, Szenario und Abend. vorab: die Nacht liegt noch vor einem
  function grundText(l, ziel, vorab) {
    const teile = [];
    if (l.oben > 0) teile.push(`Beim Training kann noch Restalkohol da sein (${spanne(l.unten, l.oben)}).`);
    if (l.gkg >= 0.85 - 1e-9) teile.push(`${R.proKg(l.gkg)}: Schlaf und Erholung können deutlich leiden.`);
    else if (l.gkg >= 0.5 - 1e-9) teile.push(`${R.proKg(l.gkg)}: Der Schlaf kann gestört sein.`);
    else if (ziel === 'best' && l.gkg >= 0.25 - 1e-9) teile.push(`${R.proKg(l.gkg)}: Für dein Ziel rechnet die Faustregel strenger.`);
    if (!teile.length) teile.push('Unter den Schwellen der Faustregel und rechnerisch kein Restalkohol beim Training.');
    if (vorab && l.schlafH < 6) teile.push(`Zwischen Schlafen und Training liegen nur ${std(l.schlafH)}. Unter 6 h Schlaf heißt es am Morgen danach mindestens „Leichter trainieren“.`);
    if (vorab && l.schlafH >= 24 && l.gkg >= 0.5 - 1e-9 && l.oben === 0) teile.push('Die Faustregel gilt für den Tag danach. Bis zu deinem Training liegt noch eine weitere Nacht.');
    return teile.join(' ');
  }
  function urteil(a, rubrik, titel, text, knopf, tun) {
    $('urteil-knopf').hidden = !knopf;
    $('urteil-knopf').textContent = knopf || '';
    urteilTun = tun;
    $('ampelkarte').hidden = false;
    if (a) $('ampelkarte').dataset.ampel = a; else delete $('ampelkarte').dataset.ampel;
    setzeText('ampel-wann', rubrik);
    $('ampel-wann').hidden = !rubrik;
    setzeText('ampel-titel', titel || `${FARBE[a]}: ${AMPEL[a]}`);
    setzeText('ampel-grund', text);
    $('ampel-erfahrung').hidden = true;
    $('ampel-hinweis').hidden = !a;
  }
  // „3 × Bier“ bleibt in einer Zeile zusammen
  const limitName = () => (stand.limitText || (stand.limit === 0 ? 'kein Alkohol' : g0(stand.limit))).replace(/ × /g, '\u00a0×\u00a0');

  // Gleiche Karte am Abend und am Morgen, wenn die Trainingszeit verstrichen ist
  function zeitVorbei(rest) {
    if (rest > 0) urteil(null, '', 'Deine Trainingszeit ist vorbei', 'Rechnerisch kann noch Restalkohol da sein. Trag eine neue Zeit ein, dann bekommst du eine Einschätzung.', 'Neue Trainingszeit', () => wannDialog('training'));
    else urteil(null, '', 'Deine Trainingszeit ist vorbei', `Dieser Abend ist abgeschlossen${imRueckblick() ? ' und steht in deinem Rückblick' : ''}. Beim Neuplanen fängst du mit leerer Liste und ohne Limit an.`, 'Neuen Abend planen', neuerAbend);
  }

  // Unterste Zeile eines Getränke-Knopfs, solange dort keine Ampel steht
  function knopfText(art, klasse, text) {
    const em = document.querySelector(art === 'eigenes' ? '#eigenes em' : `[data-art=${art}] em`);
    em.className = klasse;
    delete em.dataset.ampel;
    em.textContent = text;
  }

  let planAlsLimit = false;                       // „Limit festlegen“ kann den Plan direkt übernehmen
  function zeichneAbend() {
    const jetzt = Date.now(), { drinks, profil: p, plan, limit } = stand;
    const l = R.lage(drinks, p, plan);
    const unten = R.wert(drinks, jetzt, R.SCHNELL, p), oben = R.wert(drinks, jetzt, R.LANGSAM, p);
    const vorbei = plan.training <= jetzt;
    const status = limit === null ? 'ohne' : R.limitStatus(l.g, limit);

    const w = [];
    if (l.vorAbbau >= 2 - 1e-9 && oben > 0) w.push(['Deine Menge entspricht rechnerisch 2 ‰ oder mehr (vor Abbau): Gefahr einer Alkoholvergiftung. Gefährlich kann es auch darunter werden. Trink keinen Alkohol mehr und bleib nicht allein. Sag jemandem Bescheid. Nicht weckbar, bewusstlos oder langsame, unregelmäßige Atmung: sofort 112.', true, true]);
    if (l.vorAbbau > 5) w.push(['So viele Einträge sind unrealistisch. Bitte prüfe die Liste auf versehentliche Tipps.']);
    setzeMeldung($('warnungen'), JSON.stringify(w), () => w.map(x => warnung(...x)));
    if (ansicht !== 'abend') return;

    // Ohne Limit den Plan zeigen, sonst sieht es aus, als wäre er weg
    const geplant = limit === null && !abendVorbei() && stand.vorhaben.length && (!imGang() || R.nochGeplant(stand.vorhaben, drinks).length) ? R.beschreibe(stand.vorhaben).replace(/ × /g, '\u00a0×\u00a0') : '';
    planAlsLimit = !!geplant && !R.pruefeLimit(R.summe(stand.vorhaben), p);

    // Ampel
    const wann = `Training ${tagUhr(plan.training)}, Faustregel`;
    if (vorbei) zeitVorbei(oben);
    else if (!drinks.length) urteil(null, wann, 'Noch nichts eingetragen', geplant ? 'Dein Plan ist gespeichert. Tippe ein Getränk erst an, wenn du es trinkst.' : 'Tippe ein Getränk an, sobald du es trinkst.');
    else urteil(l.ampel, wann, '', grundText(l, plan.ziel, true));
    for (const art in ARTEN) {
      const em = document.querySelector(`[data-art=${art}] em`);
      const v = R.lage([...drinks, { ...sorte(art), t: jetzt }], p, plan);
      // „über Limit“ steht ohne Ampelpunkt: Ein grüner daneben sähe wie eine Erlaubnis aus
      const drueber = !vorbei && limit !== null && v.g > limit + 1e-9, punkt = !vorbei && !drueber;
      em.className = vorbei ? 'ohne' : drueber ? 'drueber' : 'marke';
      if (punkt) em.dataset.ampel = v.ampel; else delete em.dataset.ampel;
      em.textContent = vorbei ? '' : drueber ? 'über Limit' : `danach ${FARBE[v.ampel]}`;
    }
    knopfText('eigenes', 'ohne', `${R.ANZAHL} zur Auswahl`);
    // Limit. Bewusst ohne „noch so viel“: Das soll nicht zum Auffüllen einladen.
    $('limit-text').textContent = limit === null ? '' : limitName();
    const balken = $('limit-balken');
    balken.parentElement.hidden = limit === null;
    balken.style.width = `${limit > 0 ? Math.min(100, l.g / limit * 100) : l.g > 0 ? 100 : 0}%`;
    balken.dataset.stufe = status;
    $('limit-hinweis').textContent = {
      ohne: geplant ? `Geplant: ${geplant}. Noch kein Limit.` : 'Du hast kein Limit festgelegt.',
      ok: limit === 0 ? 'Dein Plan: kein Alkohol.' : drinks.length ? 'Du bist unter deinem Limit.' : 'Dein Limit für heute steht.',
      nah: 'Du bist nah an deinem Limit. Guter Moment für ein Wasser.',
      erreicht: 'Dein Limit ist erreicht. Steig jetzt auf Wasser um.',
      ueber: 'Du bist über deinem Limit. Hör für heute auf und steig auf Wasser um.',
    }[status];
    $('standzeile').hidden = !drinks.length;
    setzeText('stand-text', `Eingetragen: ${R.beschreibe(drinks).replace(/ × /g, '\u00a0×\u00a0')}`);
    setzeText('kurve-knopf', kurveAuf ? 'Kurve ausblenden' : 'Kurve zeigen');
    $('kurve-knopf').setAttribute('aria-expanded', kurveAuf);
    $('limit-setzen').hidden = limit !== null || abendVorbei();
    $('limit-setzen').textContent = planAlsLimit ? 'Als Limit übernehmen' : 'Limit festlegen';

    // Vorschau
    $('vorschaukarte').hidden = vorbei;
    if (!vorbei) {
      const kandidaten = Object.keys(ARTEN).map(sorte);
      const eigenes = drinks.filter(d => d.art === 'eigenes').at(-1);
      if (eigenes) kandidaten.push(eigenes);
      setzeKinder('vorschau', ...kandidaten.map(k => {
        const v = R.lage([...drinks, { ...k, t: jetzt }], p, plan);
        const zusatz = [];
        if (limit !== null && v.g > limit + 1e-9) zusatz.push('über deinem Limit');
        if (v.vorAbbau >= 2 - 1e-9) zusatz.push('Vergiftungsgefahr');
        return el('li', {},
          el('div', { class: 'kopfzeile' }, el('b', { text: k.art === 'eigenes' ? `+ 1 ${kurzname(k)} (${menge(k)})` : `+ 1 ${R.nenne(k, true)}` }), marke(v.ampel, true)),
          el('p', { class: 'klein', text: [`Restalkohol ${spanne(v.unten, v.oben)}`, R.proKg(v.gkg), ...zusatz].join(' · ') }));
      }));
    }

    // Werte
    setzeKinder('werte', ...[
      ['Alkohol gesamt', g0(l.g)],
      ['Pro kg Körpergewicht', R.proKg(l.gkg)],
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

    const wasser = R.wasserMl(stand);
    setzeText('wasser-stand', wasser ? `bisher ${R.inGlas(wasser)}` : 'noch keins');
    $('rueckgaengig').disabled = !stand.verlauf.length;
    zeichneTabelle(jetzt);
  }

  // Liste nur bei Änderungen neu bauen, damit nichts unter dem Finger verschwindet
  function zeichneListe() {
    const sortiert = [...stand.drinks].sort((a, b) => a.t - b.t || a.id - b.id);
    for (const ziel of ['liste', 'm-liste']) setzeMeldung($(ziel), JSON.stringify(sortiert), () => sortiert.map(d => el('li', {},
      el('button', { type: 'button', class: 'pille', text: `${d.art === 'eigenes' ? `${kurzname(d)} ${menge(d)}` : name(d)}, ${uhr(d.t)}`, 'aria-label': `${voll(d)}, ${tagUhr(d.t)}. Ändern oder entfernen`, klick: () => zeitDialog(d.id) }))));
    $('liste-titel').textContent = `Eingetragen (${sortiert.length})`;
    $('liste-hilfe').textContent = sortiert.length
      ? 'Tippe ein Getränk an, um die Uhrzeit zu ändern oder es zu entfernen.'
      : 'Noch nichts. Schon vorher etwas getrunken? Trag es ein und ändere danach die Uhrzeit.';
  }

  function aendern(tun, text, pruefe = nochDerselbe) {
    if (!pruefe()) return false;
    tun();
    sichern();
    zeichnen();
    if (text) kurzinfo(text, true);
    return true;
  }
  // Für „Zuletzt benutzt“. Bier, Wein und Shot haben ihren eigenen Knopf.
  const benutzt = d => { if (!ARTEN[d.art]) person().zuletzt = R.merkeZuletzt(person().zuletzt, d); };
  // Ein Eintrag zählt auch, wenn der alte Abend inzwischen vorbei ist
  const nochDa = () => { if (auffrischen() && stand) return true; zeigePassend(); return false; };
  const WASSER = { 100: 'Ein paar Schlucke', 200: 'Ein Glas', 500: 'Eine Flasche' };
  document.querySelectorAll('[data-wasser]').forEach(b => {
    const ml = +b.dataset.wasser;
    b.setAttribute('aria-label', `${WASSER[ml]} Wasser eintragen, ${R.inGlas(ml)}`);
    b.addEventListener('click', () => {
      if (performance.now() < gesperrtBis) return;
      if (aendern(() => R.trinkeWasser(stand, ml, Date.now()), '', nochDa)) kurzinfo(`${WASSER[ml]} Wasser eingetragen.`, true);
    });
  });
  // jetzt: gerade angetippt, ohne eigene Uhrzeit
  function trinken(d, jetzt = true) {
    // Mit dem ersten Getränk beginnt der Abend. Ab dann lässt sich das Limit nur noch senken.
    let neueZeit = '', id = 0;
    const los = () => {
      stand = R.aktuell(stand, Date.now(), 0);             // gehört nicht mehr zum letzten Abend
      const alt = stand;
      stand = R.weiter(stand, d.t);
      if (stand !== alt) neueZeit = ` Dein Training liegt jetzt auf ${tagUhr(stand.plan.training)}.`;
      if (!stand.laeuft) { stand.laeuft = true; stand.beginn = Math.min(Date.now(), d.t); }
      id = R.eintragen(stand, d, stand.seit !== alt.seit ? { plan: alt.plan, morgen: alt.morgen, seit: alt.seit ?? null } : null);
      benutzt(d);
    };
    if (!aendern(los, '', nochDa)) return;
    const st = stand.limit === null ? 'ok' : R.limitStatus(R.summe(stand.drinks), stand.limit);
    const n = name(d) + (alles.personen.length > 1 && person().name ? ` für ${person().name}` : '');
    kurzinfo((R.promille(R.summe(stand.drinks), stand.profil) >= 2 - 1e-9 ? `${n} eingetragen. Trink jetzt keinen Alkohol mehr.` : {
      ok: `${n} eingetragen. Trink ein Wasser dazu.`,
      nah: `${n} eingetragen. Du bist nah an deinem Limit.`,
      erreicht: `${n} eingetragen. Dein Limit ist erreicht.`,
      ueber: `${n} eingetragen. Du bist über deinem Limit.`,
    }[st]) + neueZeit, true, jetzt ? id : 0);
  }
  document.querySelectorAll('[data-art]').forEach(b => b.addEventListener('click', () => {
    if (performance.now() < gesperrtBis) return;
    if (ansicht === 'vorher') planen(sorte(b.dataset.art));
    else trinken({ ...sorte(b.dataset.art), t: Date.now() });
  }));
  // Größe umschalten. Die Wahl gilt beim nächsten Mal weiter, für dieses Profil.
  function zeichneGroessen() {
    document.querySelectorAll('[data-groesse]').forEach(b => {
      const art = b.dataset.groesse, { ml } = sorte(art);
      setzeText(b.id, R.inGlas(ml));
      for (const v of ['gv-', 'vv-']) setzeText(v + art, ` ${R.inGlas(ml)} `);
      b.setAttribute('aria-label', `${ARTEN[art].name}: ${R.inGlas(ml)}. Auf ${R.inGlas(R.naechsteGroesse(art, ml))} umstellen`);
    });
  }
  document.querySelectorAll('[data-groesse]').forEach(b => b.addEventListener('click', () => {
    if (!auffrischen() || !stand) { zeigePassend(); return; }
    const art = b.dataset.groesse;
    person().groessen = { ...person().groessen, [art]: R.naechsteGroesse(art, sorte(art).ml) };
    sichern();
    zeichnen();
  }));
  // Mit der Maus über einem Getränk (oder per Tastatur darauf): mögliche Kurve zeigen
  document.querySelectorAll('[data-art]').forEach(b => {
    const an = () => { if (ansicht !== 'abend') return; geist = b.dataset.art; zeichneBuehne(Date.now()); };
    const aus = () => { if (geist) { geist = null; zeichneBuehne(Date.now()); } };
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') an(); });
    b.addEventListener('pointerleave', aus);
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) an(); });
    b.addEventListener('blur', aus);
  });
  // Sagen, was sich geändert hat: Am Handy ist die Liste meist eingeklappt
  const nimmZurueck = () => {
    let e = null, was = '';
    const los = () => {
      const vorher = stand.drinks, von = R.beginnVon(stand);
      e = R.zurueck(stand);
      if (e?.davor) person().abende = person().abende.filter(a => a.von !== von);      // der neue Abend hat nie begonnen
      R.pruefeLauf(stand, Date.now());
      const d = e && (e.typ === 'neu' ? vorher : stand.drinks).find(x => x.id === (e.id || e.d?.id));
      if (d) was = { neu: `${name(d)} zurückgenommen.`, weg: `${name(d)} ist wieder eingetragen.`, zeit: `${name(d)} steht wieder auf ${uhr(d.t)}.` }[e.typ];
      else if (e?.typ === 'wasser') was = 'Wasser zurückgenommen.';
      else if (e?.typ === 'gruppe') was = `${e.ids.length === 1 ? 'Ein nachgetragenes Getränk' : `${e.ids.length} nachgetragene Getränke`} zurückgenommen.`;
      if (e?.davor) was += ` Dein Training liegt wieder auf ${tagUhr(stand.plan.training)}.`;
    };
    if (aendern(los) && e) kurzinfo(was || 'Letzte Änderung rückgängig gemacht.', false);
  };
  $('rueckgaengig').addEventListener('click', nimmZurueck);
  $('info-zurueck').addEventListener('click', nimmZurueck);
  document.querySelectorAll('[data-vor]').forEach(b => b.addEventListener('click', () => {
    const id = infoId;
    let d;
    const los = () => { d = stand.drinks.find(x => x.id === id); if (d) R.zeitAendern(stand, id, d.t - b.dataset.vor * 60e3); };
    if (aendern(los) && d) kurzinfo(`${name(d)} steht jetzt auf ${uhr(d.t)}.`, true);
  }));

  /* ---------- Fehleranzeige in Formularen ---------- */
  function fehler(eingabe, ausgabe, text) {
    $(ausgabe).textContent = text || '';
    if (eingabe) { if (text) $(eingabe).setAttribute('aria-invalid', 'true'); else $(eingabe).removeAttribute('aria-invalid'); }
  }
  // Zum ersten falschen Feld. Am Handy ginge bei Datum und Uhrzeit sofort die Auswahl auf und läge über der Meldung.
  // Dort geht es deshalb zur Meldung selbst.
  function zumFehler(feld) {
    const waehler = ['date', 'time', 'datetime-local'].includes(feld.type) && matchMedia('(pointer: coarse)').matches;
    const ziel = waehler ? feld.closest('.feld').querySelector('.fehler') : feld;
    if (waehler) ziel.tabIndex = -1;
    (feld.closest('.feld, fieldset') || feld).scrollIntoView({ block: 'center' });
    ziel.focus({ preventScroll: true });
  }
  // Der Rahmen um das Bedienelement ist für die Tastatur da, nicht für Finger und Maus
  document.addEventListener('pointerdown', () => document.documentElement.classList.add('getippt'), true);
  document.addEventListener('keydown', () => document.documentElement.classList.remove('getippt'), true);
  // Wer korrigiert, soll die alte Meldung nicht mehr sehen. Geprüft wird wieder beim Absenden.
  document.addEventListener('input', ({ target: i }) => {
    if (i.name === 'sex') fehler(null, 'e-sex');
    if (i.id && i.hasAttribute('aria-invalid')) for (const id of (i.getAttribute('aria-describedby') || '').split(' ')) if (document.getElementById(id)?.classList.contains('fehler')) fehler(i.id, id);
  });

  // Eigenes Getränk. Unveränderte Uhrzeit heißt "jetzt" beim Eintragen.
  let vorgabeZeit = '';
  const istFrueher = () => $('d-frueher').open, ohneUhr = () => istFrueher() || ansicht === 'vorher';
  const tunWort = () => istFrueher() ? 'Hinzufügen' : ansicht === 'vorher' ? 'Einplanen' : 'Eintragen';
  $('eigenes').addEventListener('click', andereDialog);
  function andereDialog() {
    if (performance.now() < gesperrtBis) return;
    gesperrtBis = performance.now() + 400;
    $('eigenesform').reset();
    [['g-ml', 'e-ml'], ['g-vol', 'e-vol'], ['g-zeit', 'e-gzeit']].forEach(([a, b]) => fehler(a, b));
    $('g-zeit').value = vorgabeZeit = R.alsLokal(Date.now());
    $('g-zeit').closest('.feld').hidden = ohneUhr();
    $('eigenes-senden').textContent = tunWort();
    $('zuletzt-text').textContent = `Zuletzt benutzt: ein Tipp ${istFrueher() ? 'fügt es hinzu' : ansicht === 'vorher' ? 'plant sofort ein' : 'trägt sofort ein'}`;
    $('selbst').open = false;
    zeichneZuletzt();
    zeichneGemerkte();
    $('d-eigenes').showModal();
    $('d-eigenes').scrollTop = 0;
  }
  const nimmEigenes = ({ t, ...d }, jetzt = true) => istFrueher() ? damalsDazu(d) : ansicht === 'vorher' ? planen(d) : trinken({ ...d, t }, jetzt);
  // Ein versehentlicher Doppeltipp soll weder hier noch danach auf der Seite etwas eintragen
  function tippeAndere(g) {
    if (performance.now() < gesperrtBis) return;
    $('d-eigenes').close();
    nimmEigenes({ art: 'eigenes', name: g.name, ml: g.ml, vol: g.vol, t: Date.now() });
    gesperrtBis = performance.now() + 500;
  }
  /* Größe und Stärke wählen, für den Dialog und fürs Nachtragen. box braucht eine id. */
  function zeichneMass(box, g) {
    const reihe = (titel, feld, l, wahl) => l.length > 1 && el('fieldset', {}, el('legend', { text: titel }), el('div', { class: 'wahl eng' }, ...l.map(([wert, ...text]) => el('label', {},
      el('input', { type: 'radio', name: `${box.id}-${feld}`, value: wert, checked: wert === wahl }), el('span', {}, ...text.map((t, i) => el(i ? 'small' : 'b', { text: t })))))));
    box.replaceChildren(...[reihe('Größe', 'ml', g.groessen.map(ml => [ml, R.inGlas(ml)]), g.ml),
      reihe('Wie stark gemischt?', 'vol', R.staerken(g).map(([wort, vol]) => [vol, wort, `${vol} %`]), g.vol),
      g.mix && el('p', { class: 'klein', role: 'status' })].filter(Boolean));
    schreibeMass(box, g);
  }
  const mass = (box, g) => { const w = feld => +(box.querySelector(`[name=${box.id}-${feld}]:checked`)?.value ?? g[feld]); return { ml: w('ml'), vol: w('vol') }; };
  function schreibeMass(box, g) {
    const { ml, vol } = mass(box, g), p = box.querySelector('[role=status]');
    if (p) p.textContent = `Das sind etwa ${R.schnapsCl(g, ml, vol)} cl ${g.mix.schnaps} im Glas. Im Zweifel „stark“ wählen, das rechnet vorsichtiger.`;
  }

  // Ein Getränk aus der Liste: erst Größe und Stärke, dann eintragen
  let gewaehlt = null;
  function schreibeMenge() {
    const m = mass($('mass'), gewaehlt);
    schreibeMass($('mass'), gewaehlt);
    $('menge-wert').textContent = `${menge(m)}, ${g0(R.gramm(m.ml, m.vol))} Alkohol`;
  }
  function waehle(g) {
    if (performance.now() < gesperrtBis) return;
    gesperrtBis = performance.now() + 500;
    gewaehlt = g;
    $('t-menge').textContent = g.name;
    zeichneMass($('mass'), g);
    schreibeMenge();
    $('menge-senden').textContent = tunWort();
    $('d-menge').showModal();
    $('d-menge').scrollTop = 0;
    $('mass').querySelector(':checked')?.focus({ preventScroll: true });
  }
  $('mass').addEventListener('change', schreibeMenge);
  // Der zweite Tipp eines Doppeltipps soll hier nichts verstellen. Die Hilfe im Notfall geht immer.
  $('d-menge').addEventListener('click', e => {
    if (performance.now() < gesperrtBis && !e.target.closest('[data-notfall]')) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  $('mengeform').addEventListener('submit', e => {
    e.preventDefault();
    if (performance.now() < gesperrtBis) return;
    $('d-menge').close();
    tippeAndere({ name: gewaehlt.name, ...mass($('mass'), gewaehlt) });
  });

  const sortenKnopf = (g, klick) => el('li', {}, el('button', { type: 'button', klick }, el('b', { text: kurzname(g) }), el('span', { text: menge(g) })));
  function zeichneZuletzt() {
    const l = R.zeigeZuletzt(person().zuletzt, person().getraenke);
    $('zuletzt').hidden = !l.length;
    $('zuletzt-liste').replaceChildren(...l.map(g => sortenKnopf(g, () => tippeAndere(g))));
  }
  // Zur Gruppe springen. Danach kurz gesperrt, sonst träfe ein Doppeltipp das Getränk, das nun unter dem Finger liegt.
  function springe(i) {
    gesperrtBis = performance.now() + 500;
    const h = $(`gruppe-${i}`);
    h.scrollIntoView({ block: 'start' });
    h.focus({ preventScroll: true });
  }
  $('andere-liste').append(el('div', { class: 'spruenge', role: 'group', 'aria-label': 'Zur Gruppe springen' }, ...R.LISTE.map((x, i) => el('button', { type: 'button', text: x.sprung, klick: () => springe(i) }))),
    ...R.LISTE.flatMap((x, i) => [el('h3', { class: 'abschnitt', id: `gruppe-${i}`, tabindex: '-1', text: x.titel }),
    el('ul', { class: 'sorten' }, ...x.getraenke.map(g => sortenKnopf(g, () => waehle(g))))]));
  // Gemerkte Getränke dieser Person: ein Tipp trägt sie ein
  function zeichneGemerkte() {
    const l = person().getraenke;
    $('gemerkt').hidden = !l.length;
    $('gemerkt-liste').replaceChildren(...l.map(g => el('li', { class: 'doppelpille' },
      el('button', { type: 'button', text: `${g.name}, ${menge(g)}`, klick: () => tippeAndere(g) }),
      el('button', { type: 'button', class: 'weg', text: '×', 'aria-label': `${g.name} nicht mehr merken`, klick: () => {
        if (auffrischen()) { person().getraenke = person().getraenke.filter(x => x.name !== g.name); sichern(); }
        zeichneGemerkte();
        $('d-eigenes').querySelector('button, summary').focus();
      } }))));
  }
  $('eigenesform').addEventListener('submit', e => {
    e.preventDefault();
    const d = R.pruefeGetraenk({ ml: $('g-ml').value, vol: $('g-vol').value });
    const z = ohneUhr() || $('g-zeit').value === vorgabeZeit ? { ms: Date.now() } : R.pruefeTrinkzeit($('g-zeit').value, Date.now(), stand.beginn);
    fehler('g-ml', 'e-ml', d.fehler.ml); fehler('g-vol', 'e-vol', d.fehler.vol); fehler('g-zeit', 'e-gzeit', z.fehler);
    if (!d.ok || z.fehler) { $('eigenesform').querySelector('[aria-invalid]').focus(); return; }
    $('d-eigenes').close();
    const g = { art: 'eigenes', name: $('g-name').value, ml: d.ml, vol: d.vol, t: z.ms }, fuer = wer;
    nimmEigenes({ ...g, name: g.name.trim() }, $('g-zeit').value === vorgabeZeit);
    if (g.name.trim() && stand && wer === fuer) { person().getraenke = R.merkeGetraenk(person().getraenke, g); sichern(); }
  });

  // Uhrzeit ändern
  let zeitId = 0, zeitAlt = '';
  function zeitDialog(id) {
    const d = stand.drinks.find(x => x.id === id);
    if (!d) return;
    zeitId = id;
    $('t-zeit').textContent = kurzname(d);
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
    if (d) aendern(() => { R.entfernen(stand, zeitId); R.pruefeLauf(stand, Date.now()); }, `${name(d)} entfernt.`);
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
    if (!stand) return { ...R.beispiel(jetzt), gedacht: true, fest: true, beispiel: true };
    if (ansicht === 'vorher') {
      const v = vorhaben(jetzt), k = v.k, bisher = imGang() && !v.ist;
      return { drinks: k.drinks, p: v.p, plan: k.plan, gedacht: !imGang() || v.gewaehlt, ampel: k.ampel, nurUnten: v.o.langsam, fest: v.gewaehlt,
        echt: v.gewaehlt ? { drinks: v.basis, plan: v.plan, text: 'ohne Änderung' } : bisher ? { drinks: stand.drinks, plan: v.plan, text: 'bisher eingetragen' } : null };
    }
    if (ansicht === 'morgen') {
      const s = R.alsNacht(stand, jetzt);
      if (R.empfehlung(s, jetzt).offen) return { drinks: [] };
      return { drinks: s.drinks, p: s.profil, plan: { ...s.plan, schlaf: s.morgen.schlaf }, ohneAmpel: true };
    }
    // Ohne Eingetragenes keine Vorschau: Sie würde das Diagramm öffnen und den Knopf unter der Maus wegschieben
    const g = geist && stand.drinks.length && sorte(geist);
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
  const schmal = matchMedia('(max-width: 819px)');
  let kurveAuf = matchMedia('(min-height: 900px)').matches;      // auf großen Tablets ist Platz genug
  $('kurve-knopf').addEventListener('click', () => {
    kurveAuf = !kurveAuf;
    zeichnen();
    if (kurveAuf) $('standzeile').scrollIntoView({ block: 'start', behavior: 'smooth' }); else window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  schmal.addEventListener('change', () => zeichnen());
  function zeichneBuehne(jetzt) {
    const bild = buehnenbild(jetzt), { drinks, p, plan } = bild;
    const alle = [...drinks, ...(bild.echt?.drinks || []), ...(bild.geist || [])];
    // Ein leeres Diagramm sagt nichts: erst zeigen, wenn es etwas zu sehen gibt
    // Am Handy verdecken die Getränke-Knöpfe die Kurve: dort klappt man sie auf. Im Beispiel reicht die Ampel.
    const zu = schmal.matches && (bild.beispiel || (ansicht === 'abend' && !kurveAuf));
    document.body.dataset.kurve = alle.length && !zu ? 'an' : 'aus';
    $('verlauf').hidden = $('legende').hidden = !alle.length || zu;
    if (bild.beispiel) jetzt = drinks[0].t;
    const B = $('verlauf').clientWidth, HO = $('verlauf').clientHeight;
    if (!B || !HO) return;
    const anfang = Math.min(jetzt, plan.schlaf, ...alle.map(d => d.t));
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
      ? `${bild.beispiel ? 'Beispiel: ' : ''}Geschätzter Promilleverlauf von ${tagUhr(a)} bis ${tagUhr(b)}, obere und untere Schätzung.`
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
    if (!bild.beispiel) s.append(svg('line', { class: 'faden', x1: x(jetzt), x2: x(jetzt), y1: 20, y2: grund }));
    const imBild = t => Math.min(b, Math.max(a, t));
    const cS = R.wert(drinks, plan.schlaf, R.LANGSAM, p, true), cT = R.wert(drinks, plan.training, R.LANGSAM, p);
    const ampel = plan.training <= jetzt || bild.ohneAmpel ? null : bild.ampel || R.lage(drinks, p, plan).ampel;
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
    const gehe = feld => () => {
      const danach = ansicht === 'morgen' || abendVorbei();
      if (!danach) zeige('vorher', feld);
      else if (feld === 'wann-training') wannDialog('training');
      else zeige('morgen', 's-ein');
    };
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
      if (letzte && !letzte.ds[0].gedacht === !g.gedacht && x(g.t) - letzte.x < (breit ? 96 : 84)) letzte.ds.push(g); else gruppen.push({ x: x(g.t), ds: [g] });
    }
    let rechts = 0;
    gruppen.forEach((gr, i) => {
      gr.x = (x(gr.ds[0].t) + x(gr.ds.at(-1).t)) / 2;
      const { ds } = gr, gedacht = bild.gedacht || !!ds[0].gedacht, eins = ds.length === 1, gleich = ds.every(q => q.art === ds[0].art);
      // Neben schon Getrunkenem steht nur „geplant“, keine Zahl: Das soll keine Restmenge sein
      const titel = gedacht && !bild.gedacht ? 'geplant' : eins ? (ds[0].art === 'eigenes' ? kurzname(ds[0]) : name(ds[0])) : gleich && ds[0].art !== 'eigenes' ? `${ds.length} × ${ds.every(q => q.ml === ds[0].ml) ? name(ds[0]) : ARTEN[ds[0].art].name}` : `${ds.length} Getränke`;
      const unterzeile = gedacht ? '' : eins || uhr(ds[0].t) === uhr(ds.at(-1).t) ? uhr(ds[0].t) : `${uhr(ds[0].t)} bis ${uhr(ds.at(-1).t)}`;
      const klick = gedacht ? null : eins ? () => zeitDialog(ds[0].id)
        : () => { const l = ansicht === 'morgen' ? 'm-liste' : 'liste'; $('d-liste').open = true; $(l).scrollIntoView({ block: 'center', behavior: 'smooth' }); $(l).querySelector('button')?.focus({ preventScroll: true }); };
      const k = setzeKnoten('g' + i, `getraenk${gedacht ? ' gedacht' : ''}`, [titel, unterzeile], `${titel}, ${unterzeile}. Ändern oder entfernen`, klick);
      const hoch = Math.max(...ds.map(q => R.wert(drinks, q.t, R.LANGSAM, p, true)));
      const [, r] = lege(k, Math.max(gr.x, li + 4 + k.offsetWidth / 2, rechts + 6 + k.offsetWidth / 2), Math.max(0, y(hoch) - k.offsetHeight - 9));
      rechts = r;
    });
    knoten.forEach((k, id) => { if (!k.gebraucht) { k.remove(); knoten.delete(id); } });

    // "jetzt" nur, wenn dort keine Pille sitzt
    const jw = $('pillen').querySelector('.jetzt') || $('pillen').appendChild(el('span', { class: 'jetzt', text: 'jetzt' }));
    jw.hidden = bild.beispiel || gruppen.some(gr => Math.abs(gr.x - x(jetzt)) < 80) && spitze > max * 0.6;
    jw.style.transform = `translate(${Math.max(4, x(jetzt) - 14)}px, 0)`;

    $('legende-titel').textContent = bild.beispiel ? 'Promille im Beispiel' : ansicht === 'vorher' && !bild.fest ? 'Promille, wenn es so läuft' : ansicht === 'vorher' ? 'Was wäre, wenn' : 'Promille';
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
    setzeKinder('diagramm-tabelle', el('table', {},
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Zeit' }), el('th', { scope: 'col', text: 'Schätzung' }))),
      el('tbody', {}, ...zeilen.map(t => el('tr', {}, el('td', { text: tagUhr(t) }),
        el('td', { text: spanne(R.wert(drinks, t, R.SCHNELL, p, true), R.wert(drinks, t, R.LANGSAM, p, true)) }))))));
  }

  /* ---------- Vorher: Was hast du vor? Was wäre, wenn? ---------- */
  const feld = n => document.querySelector(`#wenn [name=${n}]:checked`)?.value;
  // Alles, was die Planung gerade zeigt: das Vorhaben samt schon Eingetragenem, dazu das Szenario.
  // Schon Getrunkenes zählt immer mit, sonst könnte ein kleiner Plan am laufenden Abend Grün zeigen.
  function vorhaben(jetzt) {
    const { profil: p, plan } = stand;
    const rest = imGang() ? R.nochGeplant(stand.vorhaben, stand.drinks) : stand.vorhaben;
    const geplant = imGang() ? [...stand.drinks, ...R.planGetraenke(rest, plan, jetzt, jetzt).map(d => ({ ...d, gedacht: true }))] : R.planGetraenke(rest, plan, jetzt);
    const ist = imGang() && (!rest.length || feld('basis') === 'ist');
    const basis = ist ? stand.drinks : geplant;
    const ab = ist ? jetzt : geplant.at(-1)?.t ?? Math.max(jetzt, plan.schlaf - H / 2);   // dann kämen weitere Getränke dazu
    const o = { sorte: feld('sorte'), ml: sorte(feld('sorte')).ml, mehr: +feld('mehr'), spaeter: +feld('spaeter'), frueher: +feld('frueher'),
      langsam: document.querySelector('[name=langsam]').checked, kurz: document.querySelector('[name=kurz]').checked };
    return { p, plan, ist, rest, basis, ab, o, gewaehlt: !!(o.mehr || o.spaeter || o.frueher || o.langsam || o.kurz), k: R.szenario(basis, p, plan, o, ab) };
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
    if (!auffrischen() || !stand) { zeigePassend(); return; }
    const l = planListe();
    if (l.length >= 30) return;
    document.querySelector('[name=basis][value=plan]').checked = true;
    stand.vorhaben = [...l, { art: d.art, ml: d.ml, vol: d.vol, ...(d.name ? { name: d.name } : {}) }];
    benutzt(d);
    sichern();
    zeichnen();
    if (document.activeElement?.disabled) $('geplant').querySelector('button')?.focus({ preventScroll: true });
  }
  function ausplanen(d) {
    if (!auffrischen() || !stand) { zeigePassend(); return; }
    const l = [...planListe()], i = l.findLastIndex(x => R.gleich(x, d));
    if (i >= 0) l.splice(i, 1);
    stand.vorhaben = l;
    sichern();
    zeichnen();
    ($('geplant').querySelector('button') || document.querySelector('[data-art=bier]')).focus({ preventScroll: true });
  }
  function setzeLimit(g, text) {
    if (!nochDerselbe()) return false;
    const f = R.pruefeLimit(g, stand.profil, aktiv() ? stand.limit : null);
    if (f) { kurzinfo(f, false); return false; }
    stand.limit = g;
    stand.limitText = text;
    sichern();
    zeichnen();
    return true;
  }
  // Ein Knopf für beides: Der Plan wird zum Limit, danach geht es beim Eintragen weiter
  $('limit-senden').addEventListener('click', () => { if (setzeLimit(R.summe(planListe()), R.beschreibe(planListe()))) zumEintragen(); });
  $('limit-null').addEventListener('click', () => { stand.vorhaben = []; setzeLimit(0, ''); });
  $('zum-abend').addEventListener('click', zumEintragen);
  $('limit-setzen').addEventListener('click', () => {
    if (planAlsLimit) { setzeLimit(R.summe(stand.vorhaben), R.beschreibe(stand.vorhaben)); return; }
    zeige('vorher');
    if (!stand.vorhaben.length && !imGang()) kurzinfo('Tippe an, was du heute trinken möchtest, dann auf „Plan übernehmen“.', false);
  });

  function zeichneVorhaben(jetzt) {
    const v = vorhaben(jetzt), { k, o } = v, liste = planListe(), g = R.summe(liste);
    const viel = R.promille(g, v.p) >= 2 - 1e-9;

    // Getränke-Knöpfe und Liste
    for (const art of [...Object.keys(ARTEN), 'eigenes']) {
      const n = liste.filter(d => d.art === art).length;
      knopfText(art, n ? 'zahl' : 'tun', !n ? '+ planen' : imGang() && !v.rest.some(d => d.art === art) ? `schon ${n}` : `${n} geplant`);
    }
    document.querySelectorAll('.getraenke .pille').forEach(b => { b.disabled = viel || liste.length >= 30; });
    setzeMeldung($('geplant'), JSON.stringify([liste, v.rest.length]), () => R.gruppiere(liste).map(x => el('li', { class: 'doppelpille' },
      el('span', { text: `${x.n} × ${x.name}` }),
      v.rest.some(d => R.gleich(d, x.d)) && el('button', { type: 'button', class: 'weg', text: '−', 'aria-label': `Ein ${x.name} weniger`, klick: () => ausplanen(x.d) }))));

    // Urteil
    const teile = [o.mehr && `${o.mehr} ${R.nenne(sorte(o.sorte))} mehr`, o.spaeter && `${o.spaeter} h später`, o.frueher && `Training ${o.frueher} h früher`, o.langsam && 'langsamer Abbau', o.kurz && 'unter 6 h Schlaf'].filter(Boolean);
    if (v.plan.training <= jetzt) urteil(null, '', 'Zeit vorbei', 'Deine Trainingszeit ist vorbei. Wähle eine neue.', 'Neue Trainingszeit', () => wannDialog('training', true));
    else if (!k.drinks.length) $('ampelkarte').hidden = true;
    else urteil(k.ampel, teile.length ? `Was wäre, wenn: ${teile.join(', ')}` : `${v.ist ? 'Bisher eingetragen' : 'Wenn es so läuft'}, Training ${tagUhr(v.plan.training)}`, '',
      grundText(k, v.plan.ziel, !teile.length) + (teile.length ? ` Schlaf: ${schlafText(k)}.` : ''));
    // Was du selbst erlebt hast, steht nur als Warnung dabei. Die Ampel wird davon nie lockerer.
    const erf = v.plan.training > jetzt && k.drinks.length ? R.erfahrung(person().abende.filter(a => !eigen(a)), k.gkg) : null;
    $('ampel-erfahrung').hidden = !erf;
    if (erf) setzeText('ampel-erfahrung', `Dein Rückblick: Nach ähnlich viel hast du dich in ${erf.schlecht} von ${erf.n} Fällen matt oder übel gefühlt.`);
    // Ist es schon so weit, steht die dringendere Warnung bereits oben
    const schonJetzt = R.promille(R.summe(stand.drinks), v.p) >= 2 - 1e-9 && R.wert(stand.drinks, jetzt, R.LANGSAM, v.p) > 0;
    const gefahr = k.drinks.length && k.vorAbbau >= 2 - 1e-9 && !schonJetzt;
    setzeMeldung($('plan-warnung'), gefahr ? 'ja' : '', () => gefahr ? [warnung('Damit wären rechnerisch 2 ‰ oder mehr möglich: Gefahr einer Alkoholvergiftung. Gefährlich kann es auch darunter werden. Plane weniger.', true, true)] : []);
    $('plan-annahme').hidden = v.ist || !liste.length;

    // Limit
    const steht = stand.limit !== null, gleich = steht && Math.abs(g - stand.limit) < 0.05 && liste.length > 0;
    const zuHoch = aktiv() && steht && g > stand.limit + 1e-9;
    $('limit-steht').hidden = !steht;
    setzeText('limit-steht', steht ? (stand.limit === 0 ? 'Dein Plan steht: kein Alkohol.' : `Dein Limit steht: ${limitName()}.`) : '');
    // Immer nur ein Hauptknopf: übernehmen, solange es etwas zu übernehmen gibt, sonst weiter zum Eintragen
    const offen = liste.length > 0 && !gleich && !zuHoch;
    $('limit-senden').hidden = !offen;
    $('limit-senden').disabled = viel;
    $('limit-senden').textContent = steht && aktiv() ? 'Limit darauf senken' : imGang() && !v.rest.length ? `Als Limit übernehmen: ${R.beschreibe(liste).replace(/ × /g, '\u00a0×\u00a0')}` : 'Plan übernehmen';
    $('limit-null').hidden = liste.length > 0 || stand.limit === 0 || aktiv();
    $('zum-abend').hidden = !steht || offen || (stand.limit === 0 && !aktiv());
    $('limit-info').hidden = offen ? viel : !steht || stand.limit === 0;
    $('limit-info').textContent = zuHoch && v.rest.length ? 'Der Abend läuft schon. Dein Limit kannst du nur noch senken.'
      : steht && aktiv() ? 'Dein Limit ist deine Entscheidung, keine sichere Menge. Du kannst es jetzt nur noch senken.'
        : offen ? `Das wird dein Limit, keine sichere Menge. ${imGang() ? 'Danach' : 'Nach dem ersten Getränk'} kannst du es nur noch senken.`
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
  function zeichneWenn({ basis, rest, p, plan, o, ab, k }, teile) {
    const jetzt = ab, drinks = basis, n = R.nenne(sorte(o.sorte));
    const rechne = x => R.szenario(drinks, p, plan, { sorte: o.sorte, ml: o.ml, ...x }, jetzt);
    $('basis').hidden = !(imGang() && rest.length);
    $('wenn-inhalt').hidden = !k.drinks.length;

    // Kipppunkte
    const kp = R.kipppunkte(drinks, p, plan, o.sorte, jetzt, o.ml), punkte = [];
    if (kp.basis === 'rot') punkte.push('Die Ampel steht schon in der Ausgangslage auf Rot.');
    else {
      const satz = (liste, sonst, bau) => punkte.push(liste.length ? liste.map(x => `${bau(x.ab)} kippt die Ampel auf ${FARBE[x.ampel]}.`).join(' ') : sonst);
      // Nur der nächste Schritt: „erst ab 3 mehr“ läse sich wie eine Restmenge
      if (kp.mehr[0]?.ab === 1) punkte.push(`Schon ein ${n} mehr kippt die Ampel auf ${FARBE[kp.mehr[0].ampel]}.`);
      satz(kp.spaeter, 'Bis zu 3 h später ändert die Ampelfarbe nicht.', x => `Ab etwa ${zf(x, x % 1 ? 2 : 0)} h später`);
      satz(kp.frueher, 'Ein bis zu 4 h früheres Training ändert die Ampelfarbe nicht.', x => `Ab etwa ${zf(x, x % 1 ? 2 : 0)} h früherem Training`);
    }
    if (kp.nullOben !== null && kp.nullOben > Date.now()) punkte.push(`Bei einem Training vor ${tagUhr(kp.nullOben)} kann in der oberen Schätzung noch Restalkohol da sein. Das gilt nur für die Trainingsplanung und sagt nichts übers Fahren.`);
    setzeKinder('kipppunkte', ...punkte.map(t => el('li', { text: t })));

    // Einfluss
    const e = R.einfluss(drinks, p, plan, o, jetzt), top = e.liste[0];
    const TITEL = { mehr: x => `${x.menge} ${n} mehr`, spaeter: x => `${x.menge} h später aufhören und schlafen`, frueher: x => `Training ${x.menge} h früher`, langsam: () => 'Langsamer statt schneller Abbau' };
    const HILFE = {
      mehr: 'Was hilft: kein weiteres alkoholisches Getränk, ab jetzt Wasser.',
      spaeter: 'Was hilft: früher aufhören und zur geplanten Zeit schlafen gehen.',
      frueher: 'Was hilft: das Training später legen oder ausfallen lassen.',
      langsam: 'Was hilft: Den Abbau kannst du nicht beschleunigen. Weniger trinken oder das Training weiter nach hinten legen.',
    };
    setzeKinder('einfluss', ...(!top || top.h <= 0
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
    setzeKinder('wenn-tabelle', el('table', { class: 'szenarien', role: 'table' },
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
  const radio = (n, v) => document.querySelectorAll(`#ansicht-vorher [name=${n}]`).forEach(r => { r.checked = r.value === v; });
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
    document.querySelector('[name=basis][value=plan]').checked = true;
  }

  // Schlafen und Training: antippen, „Andere“ öffnet die genaue Zeit
  const WANN = { schlaf: 'Schlafen', training: 'Training' };
  const zeitpille = (text, unter, an, klick) => el('button', { type: 'button', class: 'zeitpille', 'aria-pressed': String(an), klick }, el('b', { text }), unter && el('span', { text: unter }));
  const zeitpillen = (wahl, ms, klick) => wahl.map(o => zeitpille(o.name || uhr(o.ms), o.name && uhr(o.ms), o.ms === ms, () => klick(o.ms)));
  function zeichneZeiten() {
    const jetzt = Date.now(), plan = stand.plan, wahl = R.zeitwahl(jetzt, plan, aktiv());
    for (const art of ['schlaf', 'training']) {
      const ms = plan[art], fest = wahl[art].some(o => o.ms === ms);
      setzeMeldung($('wahl-' + art), JSON.stringify([ms, fest, wahl[art]]), () => [
        ...zeitpillen(wahl[art], ms, t => tippeZeit(art, t)), zeitpille('Andere', fest ? '' : tagUhr(ms), !fest, () => wannDialog(art))]);
      // „Schlafen Sa 23:30“: dieselbe Zeit noch einmal oben, fürs Handy
      const vorbei = art === 'training' && ms <= jetzt;
      setzeMeldung($('zz-' + art), JSON.stringify([ms, vorbei]), () => [`${WANN[art]} `, el('b', { text: vorbei ? 'neu wählen' : tagUhr(ms).replace(',', '').replace(' Uhr', '') })]);
    }
    radio('ziel', plan.ziel);
    $('wann-tag').textContent = `${WANN.schlaf} ${tagUhr(plan.schlaf)}, ${WANN.training} ${tagUhr(plan.training)}.`;
  }
  // Eine Uhrzeit zum Antippen kann gerade eben verstrichen sein
  function tippeZeit(art, ms) {
    const f = setzeZeit(art, ms);
    if (f) { zeichnen(); kurzinfo(f, false); }
  }
  // Liefert einen Fehlertext, wenn die Zeit nicht passt
  function setzeZeit(art, ms) {
    if (!nochDerselbe()) return '';
    const jetzt = Date.now(), s = planVon(jetzt), alt = s.plan.training;
    const plan = art === 'schlaf' ? R.mitSchlaf(jetzt, s.plan, ms, s.laeuft) : { ...s.plan, training: ms };
    const f = R.pruefeZeiten(plan, jetzt, s.laeuft);
    if (f[art]) return f[art];
    s.plan = plan;
    stand = s;
    sichern();
    zeichnen();
    $('wahl-' + art).querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
    if (art === 'schlaf' && plan.training !== alt) kurzinfo(`Dein Training liegt jetzt auf ${tagUhr(plan.training)}, damit es nach dem Schlafen kommt.`, false);
    return '';
  }
  // Am Morgen geht es um die letzte Nacht, auch wenn der Abend nie gestartet wurde
  const planVon = jetzt => ansicht === 'morgen' ? R.alsNacht(stand, jetzt) : stand;
  let wannArt = 'schlaf';
  ['schlaf', 'training'].forEach(art => $('zz-' + art).addEventListener('click', () => wannDialog(art, true)));
  // mitWahl: die festen Uhrzeiten zum Antippen stehen im Dialog dabei
  function wannDialog(art, mitWahl) {
    wannArt = art;
    const jetzt = Date.now();
    $('w-wahl').hidden = !mitWahl;
    $('w-wahl').replaceChildren(...!mitWahl ? [] : zeitpillen(R.zeitwahl(jetzt, stand.plan, aktiv())[art], stand.plan[art], ms => nimmZeit({ ms })));
    $('t-wann').textContent = WANN[art];
    $('w-zeit').value = R.alsLokal(planVon(Date.now()).plan[art]);
    fehler('w-zeit', 'e-wann');
    $('d-wann').showModal();
  }
  function nimmZeit(z) {
    const f = z.fehler || setzeZeit(wannArt, z.ms);
    fehler('w-zeit', 'e-wann', f);
    if (!f) $('d-wann').close();
  }
  $('wannform').addEventListener('submit', e => { e.preventDefault(); nimmZeit(R.vonLokal($('w-zeit').value)); });
  $('wann').addEventListener('change', e => {
    if (e.target.name !== 'ziel') return;
    const ziel = e.target.value;
    if (!auffrischen() || !stand) { zeigePassend(); return; }
    stand.plan.ziel = ziel;
    sichern();
    zeichnen();
  });

  // Über dich
  $('profilform').addEventListener('submit', e => {
    e.preventDefault();
    const roh = Object.fromEntries(new FormData($('profilform')));
    if (!auffrischen()) { zeigePassend(); return; }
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
    // Mit weniger Gewicht kann das alte Limit rechnerisch 2 ‰ erreichen: Dann gilt es nicht mehr
    const limitWeg = !!stand.limit && !!R.pruefeLimit(stand.limit, stand.profil);
    if (limitWeg) { stand.limit = null; stand.limitText = ''; }
    ladeMeldung = '';
    sichern();
    planFuellen();
    zeige('vorher');
    if (!neu) kurzinfo(limitWeg ? 'Angaben gespeichert. Dein altes Limit könnte damit 2 ‰ erreichen und wurde entfernt. Bitte leg ein neues fest.' : 'Angaben gespeichert.', false);
  });

  function zeichnePlan() {
    document.body.toggleAttribute('data-neu', !stand);
    $('plan-titel').textContent = stand ? 'Schlaf und Training' : 'Alkohol heute, Training morgen?';
    $('plan-einleitung').hidden = !!stand;
    $('profil-senden').textContent = stand ? 'Angaben speichern' : 'Weiter';
    $('f-name-text').textContent = alles.personen.length > 1 ? 'Name oder Spitzname' : 'Name oder Spitzname (freiwillig)';
    const fertig = abendVorbei(), planbar = !!stand && !fertig;
    $('plan-kopf').hidden = fertig;
    $('zeitzeile').hidden = $('wann').hidden = $('wenn').hidden = $('eintragen').hidden = $('uebernehmen').hidden = !planbar;
    if (!stand) {
      const b = R.beispiel(Date.now()), l = R.lage(b.drinks, b.p, b.plan);
      urteil(l.ampel, `Beispiel: ${R.beschreibe(b.drinks).replace(/ × /g, '\u00a0×\u00a0')}, Training morgen ${uhr(b.plan.training)} Uhr`, '', `${grundText(l, b.plan.ziel, true)} Gerechnet für einen Mann mit ${b.p.kg} kg.`);
    }
    setzeText('t-eintragen', imGang() ? 'Dein Plan für heute' : `Was hast du vor${person().name ? `, ${person().name}` : ''}?`);
    setzeText('eintragen-text', imGang() ? 'Hier änderst du nur den Plan. Getrunkenes gehört unter „Eintragen“ und zählt hier mit.' : 'Zum Planen antippen. Eingetragen wird noch nichts.');
    if (planbar) { zeichneZeiten(); zeichneVorhaben(Date.now()); }
    if (!planbar) $('plan-annahme').hidden = true;
    if (!fertig) return;
    $('plan-warnung').replaceChildren(); delete $('plan-warnung').dataset.stand;
    if (R.wert(stand.drinks, Date.now(), R.LANGSAM, stand.profil) > 0) urteil(null, '', 'Der letzte Abend zählt noch', 'Rechnerisch kann noch Restalkohol da sein. Danach kannst du hier den nächsten Abend planen.', 'Zu „Morgen“', () => zeige('morgen'));
    else urteil(null, '', 'Der letzte Abend ist vorbei', `${imRueckblick() ? 'Er steht in deinem Rückblick. ' : ''}Beim Neuplanen fängst du mit leerer Liste und ohne Limit an. Dein Profil bleibt.`, 'Neuen Abend planen', neuerAbend);
  }
  function neuerAbend() {
    if (!auffrischen() || !stand) { zeigePassend(); return; }
    stand = R.neuerAbend(stand.profil, Date.now(), stand.plan);
    $('wenn').open = false;
    sichern();
    planFuellen();
    zeige('vorher');
  }

  /* ---------- Morgen danach ---------- */
  // Jede Antwort gilt dem letzten Abend, auch wenn er nie gestartet wurde
  function morgenAendern(tun) {
    if (!nochDerselbe()) return;
    const jetzt = Date.now();
    const offen = R.empfehlung(R.alsNacht(stand, jetzt), jetzt).offen;
    stand = R.alsNacht(stand, jetzt);
    stand.morgen = { nichts: false, schlaf: null, auf: null, befinden: null, ...stand.morgen };
    tun(stand.morgen, stand);
    sichern();
    zeichnen();
    if (offen && !R.empfehlung(stand, jetzt).offen) { $('tafel').scrollTop = 0; window.scrollTo({ top: 0, behavior: 'smooth' }); }
  }
  const uhrzeit = ms => R.alsLokal(ms).slice(11);
  let morgenFuer = '';
  function zeichneMorgen(jetzt) {
    const s = R.alsNacht(stand, jetzt), m = s.morgen || {}, e = R.empfehlung(s, jetzt);
    const zuFrueh = R.zuFrueh(stand, jetzt, person().abende);
    $('morgen-fragen').hidden = zuFrueh;
    // Morgens nach dem Training: Die letzte Nacht ist beantwortet, nicht noch einmal danach fragen
    if (zuFrueh && !stand.laeuft && stand.limit === null && !stand.vorhaben.length && R.phase(stand, jetzt) === 'morgen') {
      urteil(null, '', 'Dein letzter Abend ist abgeschlossen', 'Er steht im Rückblick, dort kannst du ihn noch ändern. Hier geht es nach deinem nächsten Abend weiter.', 'Zum Plan', () => zeige('vorher'));
      return;
    }
    if (zuFrueh && !stand.laeuft && stand.limit === null && !stand.vorhaben.length) {
      urteil(null, '', 'Hier geht es morgen weiter', 'Wenn du heute etwas trinkst, trag es unter „Eintragen“ ein. Morgen siehst du hier, wie es mit dem Training aussieht.', 'Zum Eintragen', zumEintragen);
      return;
    }
    if (zuFrueh) {
      urteil(null, '', stand.laeuft ? 'Der Abend läuft noch' : 'Dein Plan für heute steht', 'Hier trägst du morgen nach, was gefehlt hat, und siehst dann, wie es mit dem Training aussieht.', stand.laeuft ? 'Zum Eintragen' : 'Zum Plan', stand.laeuft ? zumEintragen : () => zeige('vorher'));
      return;
    }

    // Felder nur einmal pro Abend vorbelegen, damit beim Tippen nichts überschrieben wird
    const schluessel = `${wer}|${s.plan.schlaf}|${m.schlaf}|${m.auf}`;
    if (morgenFuer !== schluessel) {
      if (!morgenFuer.startsWith(`${wer}|${s.plan.schlaf}|`)) {
        $('n-von').value = uhrzeit(s.plan.schlaf - 4 * H);
        $('n-bis').value = uhrzeit(s.plan.schlaf - H);
        $('n-anzahl').value = '1';
        $('nachtrag').open = !s.drinks.length && !m.nichts;
      }
      morgenFuer = schluessel;
      const bett = Math.max(s.plan.schlaf, ...s.drinks.map(d => d.t));      // wer länger getrunken hat, schlief später
      $('s-ein').value = uhrzeit(m.schlaf || bett);
      $('s-auf').value = uhrzeit(m.auf || Math.min(jetzt, bett + 8 * H));
      for (const [a, b] of [['n-von', 'e-von'], ['n-bis', 'e-bis'], ['n-anzahl', 'e-anzahl'], ['s-ein', 'e-ein'], ['s-auf', 'e-auf']]) fehler(a, b);
    }
    const nacht = new Date(s.plan.schlaf - 12 * H), wtag = d => d.toLocaleDateString('de-DE', { weekday: 'long' });
    $('m-abend').textContent = `Es geht um die Nacht von ${wtag(nacht)} auf ${wtag(new Date(nacht.getFullYear(), nacht.getMonth(), nacht.getDate() + 1))}.`;
    zeichneNachtrag();
    $('m-nichts').hidden = s.drinks.length > 0;
    $('m-nichts').setAttribute('aria-pressed', String(!!m.nichts));
    $('nachtrag-titel').textContent = s.drinks.length ? 'Fehlt etwas? Getränke nachtragen' : 'Getränke nachtragen';
    const getippt = m.schlaf && ($('s-ein').value !== uhrzeit(m.schlaf) || $('s-auf').value !== uhrzeit(m.auf));
    setzeText('m-schlafdauer', getippt ? 'Geändert, aber noch nicht übernommen.' : e.widerspruch ? 'Ein Getränk liegt mitten in deiner Schlafzeit. Bitte prüfe beide Zeiten.' : m.schlaf ? `Übernommen: ${std((m.auf - m.schlaf) / H)} Schlaf.` : 'Nur vorbelegt. Bitte prüfen und übernehmen.');
    $('m-training').textContent = tagUhr(s.plan.training);
    document.querySelectorAll('[name=befinden]').forEach(r => { r.checked = r.value === m.befinden; });

    const wann = `Training ${tagUhr(s.plan.training)}`;
    if (e.offen === 'training') { zeitVorbei(R.wert(s.drinks, jetzt, R.LANGSAM, s.profil)); return; }
    if (e.offen) {
      urteil(null, wann, { getraenke: 'Hast du gestern Alkohol getrunken?', schlaf: 'Wie lange hast du geschlafen?', befinden: 'Wie fühlst du dich?' }[e.offen],
        e.widerspruch ? 'Ein Getränk liegt mitten in deiner Schlafzeit. Bitte prüfe beide Zeiten.' : e.offen === 'getraenke' ? 'Es ist nichts eingetragen. Ohne deine Antwort gibt es keine Einschätzung.' : 'Beantworte die offene Frage, dann kommt die Einschätzung.');
      return;
    }
    if (e.stufe === null) {
      urteil(null, wann, 'Heute ausruhen', 'Bis zu deinem Training liegt noch eine Nacht. Trink Wasser, iss etwas und schau morgen, wie du dich fühlst.');
      return;
    }
    const t = [s.drinks.length ? grundText(e.l, s.plan.ziel) : 'Du hast keinen Alkohol getrunken.'];
    t.push(e.stunden < 6 ? `Nur ${std(e.stunden)} Schlaf${e.stufe === 1 ? ': Geh es ruhiger an' : ''}.` : `${std(e.stunden)} Schlaf.`);
    t.push({
      gut: e.stufe ? 'Dass du dich gut fühlst, macht die Einschätzung nicht lockerer.' : 'Du fühlst dich gut.',
      matt: e.stufe === 1 ? 'Du fühlst dich matt: lieber kürzer oder mit weniger Gewicht.' : 'Du fühlst dich matt.',
      uebel: 'Dir ist übel: heute kein Training. Trink Wasser und ruh dich aus. Wird es schlimmer, hol dir Hilfe.',
    }[m.befinden]);
    if (e.stufe === 2 && e.l.oben > 0) t.push(`Rechnerisch kann ${e.frei > jetzt + 48 * H ? 'noch mehr als zwei Tage' : `bis ${tagUhr(e.frei)}`} Restalkohol da sein. Das sagt nichts übers Fahren.`);
    if (e.stufe === 2 && e.l.gkg >= 0.85 - 1e-9) t.push('Leg das Training am besten auf einen anderen Tag.');
    if (e.stufe === 0) t.push('Hör beim Training trotzdem auf deinen Körper.');
    urteil(['gruen', 'gelb', 'rot'][e.stufe], wann, ['Wie geplant', 'Leichter trainieren', 'Training verschieben'][e.stufe], t.join(' '),
      e.stufe === 2 ? 'Neue Trainingszeit' : '', () => wannDialog('training'));
  }

  $('m-nichts').addEventListener('click', () => morgenAendern(m => { m.nichts = !m.nichts; $('nachtrag').open = !m.nichts; }));
  const zaehle = um => { const n = R.zahl($('n-anzahl').value); $('n-anzahl').value = String(Math.min(20, Math.max(1, (Number.isInteger(n) ? n : 1) + um))); };
  $('n-minus').addEventListener('click', () => zaehle(-1));
  $('n-plus').addEventListener('click', () => zaehle(1));
  const nachSorte = () => document.querySelector('[name=nsorte]:checked').value;
  // Größe oder Liste passend zur Sorte. Vorgewählt ist die Größe vom letzten Mal.
  let nachFuer = '';
  function zeichneNachtrag() {
    const art = nachSorte(), eigenes = art === 'eigenes', key = `${wer} ${art} ${eigenes ? JSON.stringify([person().zuletzt, person().getraenke]) : sorte(art).ml}`;
    $('n-eigenes').hidden = !eigenes;
    $('n-groesse').hidden = eigenes;
    if (nachFuer === key) return;
    const schon = nachFuer.startsWith(`${wer} eigenes `), alt = schon ? $('n-liste').value : '';
    nachFuer = key;
    if (!eigenes) $('n-groessen').replaceChildren(...ARTEN[art].groessen.map(ml => el('label', {},
      el('input', { type: 'radio', name: 'ngroesse', value: ml, checked: ml === sorte(art).ml }), el('span', { text: R.inGlas(ml) }))));
    else {
      // Aus der Liste steht nur da, was fest ist: Größe und Stärke werden darunter gewählt
      const gruppe = (label, l, wert) => l.length > 0 && el('optgroup', { label }, ...l.map(g => el('option', { value: wert(g), text: !g.groessen ? `${kurzname(g)}, ${menge(g)}` : g.mix ? g.name : `${g.name}, ${g.vol.toLocaleString('de-DE')} %` })));
      const fest = g => JSON.stringify([g.name, g.ml, g.vol]);
      $('n-liste').replaceChildren(...[el('option', { value: '', text: 'Selbst angeben' }), gruppe('Zuletzt benutzt', R.zeigeZuletzt(person().zuletzt, person().getraenke), fest),
        gruppe('Von dir gemerkt', person().getraenke, fest), ...R.LISTE.map(x => gruppe(x.titel, x.getraenke, g => g.name))].filter(Boolean));
      $('n-liste').value = alt;
      if ($('n-liste').selectedIndex < 0) $('n-liste').value = '';
      if (!schon || $('n-liste').value !== alt) waehleNachtrag();
    }
  }
  // { name, ml, vol }, bei Listengetränken mit groessen; null heißt „Selbst angeben“
  const nachWahl = () => {
    const v = $('n-liste').value;
    if (!v || v[0] !== '[') return R.ausListe(v);
    const [name, ml, vol] = JSON.parse(v);
    return { name, ml, vol };
  };
  function waehleNachtrag() {
    const g = nachWahl(), liste = !!g?.groessen;
    $('n-werte').hidden = liste;
    $('n-mass').hidden = !liste;
    if (liste) zeichneMass($('n-mass'), g);
    $('n-ml').value = g ? String(g.ml).replace('.', ',') : '';
    $('n-vol').value = g ? String(g.vol).replace('.', ',') : '';
    fehler('n-ml', 'e-nml'); fehler('n-vol', 'e-nvol');
  }
  $('n-liste').addEventListener('change', waehleNachtrag);
  $('n-mass').addEventListener('change', () => schreibeMass($('n-mass'), nachWahl()));
  $('nachform').addEventListener('change', zeichneNachtrag);
  $('nachform').addEventListener('submit', e => {
    e.preventDefault();
    const art = nachSorte(), jetzt = Date.now();
    const g = art === 'eigenes' && nachWahl();
    const d = art !== 'eigenes' ? { ok: true, ml: +document.querySelector('[name=ngroesse]:checked').value, vol: ARTEN[art].vol, fehler: {} }
      : g?.groessen ? { ok: true, ...mass($('n-mass'), g), fehler: {} } : R.pruefeGetraenk({ ml: $('n-ml').value, vol: $('n-vol').value });
    // Zahlen geändert: dann passt der Name nicht mehr
    const neu = { art, ml: d.ml, vol: d.vol, ...(g && g.name && (g.groessen || (g.ml === d.ml && g.vol === d.vol)) ? { name: g.name } : {}) };
    const z = R.pruefeNachtrag({ anzahl: $('n-anzahl').value, von: $('n-von').value, bis: $('n-bis').value }, R.alsNacht(stand, jetzt).plan.schlaf, jetzt);
    fehler('n-ml', 'e-nml', d.fehler.ml); fehler('n-vol', 'e-nvol', d.fehler.vol);
    fehler('n-anzahl', 'e-anzahl', z.fehler.anzahl); fehler('n-von', 'e-von', z.fehler.von); fehler('n-bis', 'e-bis', z.fehler.bis);
    if (!d.ok || !z.ok) { zumFehler($('nachform').querySelector('[aria-invalid]')); return; }
    morgenAendern((m, s) => { R.nachtragen(s, neu, z.zeiten); benutzt(neu); });
    $('n-anzahl').value = '1';
    $('nachtrag').open = false;                   // zeigt die Liste und die nächste Frage
    $('nachtrag-titel').focus({ preventScroll: true });
    kurzinfo(`${z.zeiten.length} × ${name(neu)} nachgetragen.`, true);
  });
  $('schlafform').addEventListener('submit', e => {
    e.preventDefault();
    const jetzt = Date.now(), r = R.pruefeSchlaf({ ein: $('s-ein').value, auf: $('s-auf').value }, R.alsNacht(stand, jetzt).plan.schlaf, jetzt, stand.drinks);
    fehler('s-ein', 'e-ein', r.fehler.ein); fehler('s-auf', 'e-auf', r.fehler.auf);
    if (r.ok) morgenAendern(m => { m.schlaf = r.schlaf; m.auf = r.auf; });
    else zumFehler($('schlafform').querySelector('[aria-invalid]'));
  });
  $('schlafform').addEventListener('input', () => zeichnen());
  $('m-zeit').addEventListener('click', () => wannDialog('training'));
  document.querySelectorAll('[name=befinden]').forEach(b => b.addEventListener('change', () => morgenAendern(m => { m.befinden = b.value; })));

  /* ---------- Rückblick ---------- */
  const TRAINING = { geplant: 'Training wie geplant', leichter: 'Training leichter', aus: 'Training ausgefallen' };
  const BEFINDEN = { gut: 'gut', matt: 'matt', uebel: 'übel' };
  const STUFE = [['Ohne Alkohol'], ['Weniger Alkohol', 'unter 0,5 g/kg'], ['Mehr Alkohol', '0,5 bis 0,85 g/kg'], ['Viel Alkohol', 'ab 0,85 g/kg']];
  const teileZeile = teile => el('span', { class: 'klein teile' }, ...(teile.length ? teile : ['Noch nichts beantwortet']).map(t => el('span', { text: t })));
  const NACH = { 2: 'mehr Alkohol (ab 0,5 g/kg)', 3: 'viel Alkohol (ab 0,85 g/kg)' };
  const fest = text => text.replace(/ × /g, '\u00a0×\u00a0');
  const mitJahr = tag => Date.now() - Date.parse(tag) > 300 * 24 * H ? { year: 'numeric' } : {};      // sonst wäre bei alten Abenden unklar, welches Jahr gemeint ist
  const tagText = (tag, lang) => new Date(`${tag}T12:00`).toLocaleDateString('de-DE', { weekday: lang ? 'long' : 'short', day: 'numeric', month: lang ? 'long' : 'short', ...mitJahr(tag) });
  const tagDatum = tag => new Date(`${tag}T12:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', ...mitJahr(tag) });
  // Der laufende Abend gehört erst am Morgen danach in den Rückblick
  const eigen = a => aktiv() && R.istVon(a, stand);
  const laeuftNoch = jetzt => aktiv() && phase(jetzt) !== 'morgen';
  const fertigeAbende = jetzt => laeuftNoch(jetzt) ? person().abende.filter(a => !eigen(a)) : person().abende;
  const imRueckblick = () => person().abende.some(eigen);
  let alleZeigen = false, abendWahl = '';         // abendWahl: R.abendId des angetippten Abends

  function zeichneTrainingsfrage(jetzt) {
    // Nicht mitten im nächsten Abend unter „Planen“ dazwischenfragen
    const stoert = ansicht === 'abend' || (ansicht === 'vorher' && laeuftNoch(jetzt));
    const a = stand && !stoert ? R.offenesTraining(fertigeAbende(jetzt), jetzt) : null;
    $('training-frage').hidden = !a;
    if (!a) return;
    const am = new Date(a.trainingAm), tag = n => { const d = new Date(jetzt); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - n).toDateString(); };
    setzeText('tf-titel', `Wie lief dein Training ${am.toDateString() === tag(0) ? 'heute' : am.toDateString() === tag(1) ? 'gestern' : `am ${am.toLocaleDateString('de-DE', { weekday: 'long' })}`}?`);
  }
  function abendAendern(tun) {
    if (!auffrischen()) { zeigePassend(); return; }
    person().abende = tun(person().abende);
    sichern();
    zeichnen();
  }
  const setzeAbend = (id, feld, wert) => abendAendern(l => l.map(a => R.abendId(a) === id ? { ...a, [feld]: wert } : a));
  document.querySelectorAll('[data-training]').forEach(b => b.addEventListener('click', () => {
    const a = R.offenesTraining(fertigeAbende(Date.now()), Date.now());
    if (!a) { zeichnen(); return; }
    setzeAbend(R.abendId(a), 'training', b.dataset.training);
    if (b.dataset.training !== 'egal') kurzinfo('Notiert. Das steht jetzt in deinem Rückblick.', false);
  }));

  function zeichneRueckblick(jetzt) {
    const l = stand ? fertigeAbende(jetzt) : [];
    $('zum-rueckblick').hidden = !l.length;
    setzeText('zum-rueckblick', `Rückblick: ${l.length === 1 ? 'dein letzter Abend' : `deine letzten ${l.length} Abende`}`);
    $('rueckblick').hidden = ansicht !== 'morgen';
    if (ansicht !== 'morgen') return;
    $('r-leer').hidden = l.length > 0;
    for (const id of ['r-kopf', 'r-hinweis', 'r-sichern']) $(id).hidden = !l.length;
    $('r-tippen').hidden = $('rueckblick-loeschen').hidden = l.every(eigen);      // der letzte Abend käme sofort wieder

    const v = R.vergleich(l);
    $('r-satz').hidden = !v;
    if (v) setzeText('r-satz', `Nach ${NACH[v.ab]} hast du dich in ${v.schlecht} von ${v.n} Fällen matt oder übel gefühlt${v.rest ? `, nach den anderen Abenden in ${v.rest.schlecht} von ${v.rest.n}` : ''}.`);

    const g = R.gruppen(l), genug = l.filter(a => a.befinden).length >= 3;
    $('r-gruppen').hidden = !genug;
    if (genug) setzeMeldung($('r-gruppen'), JSON.stringify(g), () => g.map(x => el('li', {},
      el('div', { class: 'kopfzeile' }, el('b', { text: STUFE[x.stufe][0] }), el('span', { class: 'klein', text: [STUFE[x.stufe][1], x.n === 1 ? '1 Abend' : `${x.n} Abende`].filter(Boolean).join(' · ') })),
      teileZeile([x.befragt && `Matt oder übel: ${x.schlecht} von ${x.befragt}`, x.schlaf !== null && `Schlaf im Schnitt ${std(x.schlaf)}`, x.trainiert && `Training wie geplant: ${x.geplant} von ${x.trainiert}`].filter(Boolean)))));

    const neu = [...l].reverse(), sicht = alleZeigen ? neu : neu.slice(0, 5);
    setzeMeldung($('r-liste'), JSON.stringify(sicht.map(a => [a, eigen(a)])), () => sicht.map(a => {
      const teile = [a.schlafH !== null && `${std(a.schlafH)} Schlaf`, a.befinden && `Befinden ${BEFINDEN[a.befinden]}`, TRAINING[a.training], a.wasser && `${R.inGlas(a.wasser)} Wasser`].filter(Boolean);
      const inhalt = [el('span', { class: 'kopfzeile' }, el('b', { text: tagText(a.tag) }), el('span', { text: a.g ? fest(a.text) : 'kein Alkohol' })),
        teileZeile(teile)];
      // Der letzte Abend wird oben über die Fragen geändert, ältere hier
      return el('li', {}, eigen(a) ? el('div', { class: 'abendzeile' }, ...inhalt) : el('button', { type: 'button', class: 'abendzeile', klick: () => abendDialog(R.abendId(a)) }, ...inhalt));
    }));
    $('r-mehr').hidden = l.length <= 5;
    setzeText('r-mehr', alleZeigen ? 'Weniger zeigen' : `Alle ${l.length} Abende zeigen`);
  }
  $('r-mehr').addEventListener('click', () => { alleZeigen = !alleZeigen; zeichnen(); });
  $('zum-rueckblick').addEventListener('click', () => {
    zeige('morgen');
    $('rueckblick').scrollIntoView({ block: 'start' });
    $('t-rueckblick').focus({ preventScroll: true });
  });

  function abendDialog(id) {
    const a = person().abende.find(x => R.abendId(x) === id);
    if (!a) return;
    abendWahl = id;
    $('t-abend').textContent = tagText(a.tag, true);
    $('a-text').textContent = a.g ? fest(a.text) : 'kein Alkohol';
    for (const f of ['befinden', 'training']) document.querySelectorAll(`[name=a-${f}]`).forEach(r => { r.checked = r.value === a[f]; });
    $('d-abend').showModal();
  }
  for (const f of ['befinden', 'training']) document.querySelectorAll(`[name=a-${f}]`).forEach(r => r.addEventListener('change', () => setzeAbend(abendWahl, f, r.value)));
  $('a-loeschen').addEventListener('click', () => { $('d-abend').close(); frageLoeschen('abend'); });
  $('rueckblick-loeschen').addEventListener('click', () => frageLoeschen('rueckblick'));

  /* ---------- Früheren Abend nachtragen ---------- */
  // Angefangenes bleibt stehen, wenn das Fenster aus Versehen zugeht. „Abbrechen“ und Speichern leeren es.
  let damals = null;
  $('frueher-knopf').addEventListener('click', () => {
    if (!auffrischen() || !stand) { zeigePassend(); return; }
    if (damals?.fuer !== wer) {
      damals = { fuer: wer, drinks: [], nichts: false };
      $('frueherform').reset();
      $('v-mehr').open = false;
      frueherFehler({});
    }
    const heute = new Date(`${R.heuteTag(Date.now())}T12:00`), tag = (jahre, tage) => R.alsLokal(new Date(heute.getFullYear() - jahre, heute.getMonth(), heute.getDate() - tage, 12).getTime()).slice(0, 10);
    $('v-tag').min = tag(5, 0);
    $('v-tag').max = tag(0, 1);
    zeichneFrueher();
    $('d-frueher').showModal();
    $('d-frueher').scrollTop = 0;
  });
  $('v-ab').addEventListener('click', () => { damals = null; });
  function frueherFehler(f) {
    fehler('v-tag', 'e-vtag', f.tag);
    fehler(null, 'e-vdrinks', f.drinks);
    fehler('v-schlaf', 'e-vschlaf', f.schlaf);
  }
  function zeichneFrueher() {
    const { drinks, nichts } = damals, tag = $('v-tag').value, am = tag ? new Date(`${tag}T12:00`) : null;
    $('v-tag').classList.toggle('leer', !tag);
    document.querySelectorAll('[data-dazu]').forEach(b => {
      const n = drinks.filter(d => d.art === b.dataset.dazu).length, em = b.querySelector('em');
      em.className = n ? 'zahl' : 'tun';
      em.textContent = n ? `${n} dabei` : '+ dazu';
    });
    $('v-liste').replaceChildren(...R.gruppiere(drinks).map(x => el('li', { class: 'doppelpille' }, el('span', { text: `${x.n} × ${x.name}` }),
      el('button', { type: 'button', class: 'weg', text: '−', 'aria-label': `Ein ${x.name} weniger`, klick: () => {
        damals.drinks.splice(damals.drinks.findLastIndex(d => R.gleich(d, x.d)), 1);
        zeichneFrueher();
        ($('v-liste').querySelector('button') || document.querySelector('[data-dazu]')).focus({ preventScroll: true });
      } }))));
    $('v-nichts').hidden = drinks.length > 0;
    $('v-nichts').setAttribute('aria-pressed', String(nichts));
    const wtag = plus => new Date(am.getFullYear(), am.getMonth(), am.getDate() + plus).toLocaleDateString('de-DE', { weekday: 'long' });
    setzeText('v-nacht', am && !Number.isNaN(am.getTime()) ? `Es geht um die Nacht von ${wtag(0)} auf ${wtag(1)}.` : 'Es zählt der Tag, an dem der Abend begonnen hat.');
    setzeText('v-rest', am && R.nochRest(tag, drinks, stand.profil, Date.now()) ? 'Davon kann rechnerisch noch Restalkohol da sein. In der Einschätzung für heute zählt dieser Abend nicht mit.' : '');
  }
  function damalsDazu(d) {
    if (damals.drinks.length >= 30) { fehler(null, 'e-vdrinks', 'Mehr als 30 Getränke gehen hier nicht.'); return; }
    damals.drinks.push({ art: d.art, ml: d.ml, vol: d.vol, ...(d.name ? { name: d.name } : {}) });
    damals.nichts = false;
    fehler(null, 'e-vdrinks');
    zeichneFrueher();
  }
  document.querySelectorAll('[data-dazu]').forEach(b => b.addEventListener('click', () => {
    if (performance.now() < gesperrtBis) return;
    if (b.dataset.dazu === 'eigenes') andereDialog(); else damalsDazu(sorte(b.dataset.dazu));
  }));
  $('v-nichts').addEventListener('click', () => { damals.nichts = !damals.nichts; fehler(null, 'e-vdrinks'); zeichneFrueher(); });
  $('v-tag').addEventListener('input', zeichneFrueher);
  $('frueherform').addEventListener('submit', e => {
    e.preventDefault();
    if (performance.now() < gesperrtBis) return;
    if (!auffrischen() || !stand) { $('d-frueher').close(); zeigePassend(); return; }
    const wahl = n => document.querySelector(`[name=v-${n}]:checked`)?.value;
    const r = R.pruefeFrueher({ tag: $('v-tag').value, drinks: damals.drinks, nichts: damals.nichts, schlaf: $('v-schlaf').value, befinden: wahl('befinden'), training: wahl('training') }, stand, Date.now(), person().abende);
    frueherFehler(r.fehler);
    if (!r.ok) {
      if (r.fehler.schlaf) $('v-mehr').open = true;
      zumFehler(r.fehler.tag ? $('v-tag') : r.fehler.drinks ? document.querySelector('[data-dazu]') : $('v-schlaf'));
      return;
    }
    person().abende = R.mitFrueher(person().abende, r.abend);
    for (const x of R.gruppiere(damals.drinks)) benutzt(x.d);
    damals = null;
    sichern();
    // Der neue Eintrag soll zu sehen sein, auch wenn er weiter unten steht
    const platz = [...fertigeAbende(Date.now())].reverse().findIndex(a => a.von === r.abend.von);
    if (platz >= 5) alleZeigen = true;
    zeichnen();
    $('d-frueher').close();
    const zeile = $('r-liste').children[platz];
    zeile?.scrollIntoView({ block: 'center' });
    zeile?.querySelector('button')?.focus({ preventScroll: true });
    kurzinfo(`Abend vom ${tagDatum(r.abend.tag)} nachgetragen.`, false);
  });

  /* ---------- Profile ---------- */
  function wechsle(id, feld) {
    wer = id;
    // Angefangene, leer gebliebene Profile nicht aufheben
    alles.personen = alles.personen.filter(p => p.id === id || p.name || p.stand || p.getraenke.length);
    stand = R.aktuell(person().stand, Date.now());
    ladeMeldung = ''; $('wenn').open = false; wennZurueck();
    $('kurzinfo').hidden = true;
    sichern();
    zeigePassend(feld);
  }
  const titel = p => p.name || 'Ohne Namen';
  $('profil-knopf').addEventListener('click', () => {
    if (!auffrischen()) zeigePassend();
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

  /* ---------- Datensicherung ---------- */
  const mehrzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;
  const datum = ms => new Date(ms).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', ...(new Date(ms).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
  // Vom iPhone-Home-Bildschirm geöffnet, zeigt ein Download nur eine Vorschau und speichert nichts.
  // Dort übernimmt das Teilen-Menü. Es meldet auch, wenn jemand abbricht.
  const vomHomeBildschirm = navigator.standalone === true;
  const dateiname = ms => `trinken-sicherung-${R.alsLokal(ms).slice(0, 10)}.json`;
  function zeichneSicherung(jetzt) {
    const leer = alles.personen.every(R.leerePerson), g = alles.gesichert;
    $('schon-hier').hidden = !leer;
    $('datensicherung').hidden = leer;            // beim ersten Besuch steht „Einlesen“ schon beim Formular
    // Der laufende Abend zählt noch nicht als neuer Abend
    const neu = alles.personen.reduce((n, p) => n + R.ungesichert(p.id === wer ? fertigeAbende(jetzt) : p.abende, g), 0);
    // Ob die Datei wirklich geladen wurde, erfährt die Seite nicht: Deshalb steht hier, wie sie heißt
    const text = g ? `Zuletzt erstellt: ${datum(g)}, Datei „${dateiname(g).replace(/-/g, '\u2011')}“.${neu ? ` Seitdem ${neu === 1 ? 'ist 1 Abend' : `sind ${neu} Abende`} dazugekommen.` : ''}` : 'Noch keine Sicherung gespeichert.', tipp = vomHomeBildschirm ? ' Zum Speichern „In Dateien sichern“ wählen.' : '';
    setzeText('gesichert', text + tipp);
    setzeText('r-gesichert', (g ? text : 'Deine Abende liegen nur in diesem Browser. Manche Browser räumen auf, wenn du länger nicht hier warst. Eine Sicherung schützt davor.') + tipp);
  }
  document.querySelectorAll('[data-sichern]').forEach(b => b.addEventListener('click', async () => {
    if (!auffrischen()) zeigePassend();
    if (alles.personen.every(R.leerePerson)) { zeigePassend(); return; }      // inzwischen in einem anderen Tab gelöscht
    sichern();
    const jetzt = Date.now(), datei = new File([R.sicherung(alles, jetzt)], dateiname(jetzt), { type: 'application/json' });
    let info = 'Falls dein Browser fragt, bestätige das Laden. Danach liegt die Datei bei deinen Downloads.';
    if (vomHomeBildschirm && navigator.canShare?.({ files: [datei] })) {
      try { await navigator.share({ files: [datei] }); }
      catch { kurzinfo('Es wurde keine Sicherung gespeichert.', false); return; }
      info = 'Fertig. Merk dir, wo du die Datei abgelegt hast.';
      auffrischen();                              // das Menü kann lange offen gewesen sein
    } else {
      const url = URL.createObjectURL(datei), a = el('a', { href: url, download: datei.name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60e3);
    }
    alles.gesichert = jetzt;
    sichern();
    zeichnen();
    kurzinfo(info, false);
  }));

  let gelesen = null;                             // geprüfter Inhalt der gewählten Datei
  const einlesen = () => R.einlesen({ ...alles, aktiv: wer }, gelesen.alles, Date.now(), gelesen.erstellt);
  document.querySelectorAll('[data-einlesen]').forEach(b => b.addEventListener('click', () => $('s-datei').click()));
  $('s-datei').addEventListener('change', async () => {
    const f = $('s-datei').files[0];
    if (!f) return;
    let text = '';
    if (f.size <= 2e6) try { text = await f.text(); } catch { /* nicht lesbar: wird unten gemeldet */ }
    $('s-datei').value = '';                      // dieselbe Datei lässt sich noch einmal wählen
    const r = R.leseSicherung(text, Date.now());
    gelesen = r.fehler ? null : r;
    if (!auffrischen()) zeigePassend();
    frageEinlesen(r.fehler);
  });
  function frageEinlesen(fehlertext) {
    const r = gelesen && einlesen(), neu = r && r.liste.some(x => x.neu || x.geaendert);
    $('s-vom').hidden = !gelesen?.erstellt;
    $('s-vom').textContent = gelesen?.erstellt ? `Sicherung vom ${datum(gelesen.erstellt)}, ${uhr(gelesen.erstellt)} Uhr` : '';
    $('t-sicherung').textContent = !r ? 'Diese Datei passt nicht' : neu ? 'Sicherung einlesen?' : 'Alles schon da';
    $('s-liste').hidden = !neu;
    $('s-liste').replaceChildren(...(neu ? r.liste : []).map(x => {
      const teile = [x.neu && r.vorher > 0 && 'neues Profil', x.zu !== null && x.zu !== x.name && `kommt zu „${x.zu || 'Ohne Namen'}“ dazu`,
        x.abende && `${mehrzahl(x.abende, x.neu ? 'Abend' : 'neuer Abend', x.neu ? 'Abende' : 'neue Abende')}`, x.neu && x.laeuft && `${x.abende ? 'dazu ' : ''}der Abend vom ${datum(Date.parse(`${x.laeuft}T12:00`))}`, !x.neu && x.mehr && `${mehrzahl(x.mehr, 'Getränk', 'Getränke')} am ${datum(Date.parse(`${x.laeuft}T12:00`))}`].filter(Boolean);
      return el('li', {}, el('b', { text: titel(x) }), teileZeile(teile.length ? teile : [x.neu || x.geaendert ? 'Angaben und gemerkte Getränke' : 'schon vorhanden']));
    }));
    $('s-text').textContent = [!r ? fehlertext : !neu ? 'Aus dieser Sicherung fehlt hier nichts.' : r.vorher ? 'Es kommt nur dazu, was hier noch fehlt. Was hier schon steht, bleibt.' : 'Angaben, Abende und gemerkte Getränke kommen in diesen Browser zurück.',
      gelesen?.teils && 'Ein Teil der Datei war unbrauchbar und fehlt.'].filter(Boolean).join(' ');
    $('s-ja').hidden = !!r && !neu;
    $('s-ja').textContent = r ? 'Einlesen' : 'Andere Datei wählen';
    $('s-nein').textContent = r && !neu ? 'Schließen' : 'Abbrechen';
    if (!$('d-sicherung').open) $('d-sicherung').showModal();
  }
  $('s-ja').addEventListener('click', () => {
    $('d-sicherung').close();
    if (!gelesen) { $('s-datei').click(); return; }
    auffrischen();
    nimm(einlesen().alles);
    gelesen = null;
    ladeMeldung = ''; $('wenn').open = false; wennZurueck();
    sichern();
    planFuellen();
    zeigePassend();
    kurzinfo('Sicherung eingelesen.', false);
  });

  let loeschZiel = 'alles';
  function frageLoeschen(ziel) {
    loeschZiel = ziel;
    const T = {
      profil: [`Profil „${titel(person())}“ löschen?`, 'Angaben, Limit, Getränke und Rückblick dieses Profils werden', 'Profil löschen'],
      rueckblick: ['Rückblick löschen?', `Alle gespeicherten Abende dieses Profils${imRueckblick() ? ' außer dem letzten, noch nicht abgeschlossenen,' : ''} werden`, 'Rückblick löschen'],
      abend: [`Abend vom ${abendWahl && tagDatum(abendWahl.split('|')[0])} löschen?`, 'Dieser Abend wird', 'Abend löschen'],
      alles: ['Alles löschen?', `${alles.personen.length > 1 ? 'Alle Profile mit ihren Angaben, Limits, Getränken und Rückblicken' : 'Angaben, Limit, Rückblick und alle eingetragenen Getränke'} werden`, 'Alles löschen'],
    }[ziel];
    $('t-loeschen').textContent = T[0];
    $('loeschen-text').textContent = `${T[1]} aus diesem Browser gelöscht. Das lässt sich nicht rückgängig machen.${ziel === 'profil' || ziel === 'alles' ? ' Getrunkener Alkohol zählt danach nicht mehr in der Schätzung mit.' : ''}${ziel === 'alles' && alles.gesichert ? ' Gespeicherte Sicherungsdateien bleiben auf deinem Gerät.' : ''}`;
    $('loeschen-ja').textContent = T[2];
    $('d-loeschen').showModal();
  }
  $('alles-loeschen').addEventListener('click', () => frageLoeschen('alles'));
  $('profil-loeschen').addEventListener('click', () => frageLoeschen('profil'));
  $('loeschen-ja').addEventListener('click', () => {
    $('d-loeschen').close();
    if (loeschZiel === 'rueckblick' || loeschZiel === 'abend') {
      const nur = loeschZiel === 'abend';
      abendAendern(l => nur ? l.filter(a => R.abendId(a) !== abendWahl) : []);
      kurzinfo(nur ? 'Abend gelöscht.' : 'Rückblick gelöscht.', false);
      return;
    }
    if (loeschZiel === 'profil') {
      if (!auffrischen()) { zeigePassend(); return; }      // schon in einem anderen Tab gelöscht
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
    zeige('vorher');
    planFuellen();
    zeichnen();
    kurzinfo('Alles gelöscht.', false);
  });

  /* ---------- Takt ---------- */
  function zeichnen() {
    const jetzt = Date.now();
    zeichneMeldungen();
    zeichneProfil();
    if (ansicht === 'abend') setzeText('t-eintragen', 'Getränk eintragen');
    if (ansicht !== 'vorher') { $('uebernehmen').hidden = $('plan-annahme').hidden = true; $('eintragen').hidden = ansicht !== 'abend'; }
    $('limitzeile').hidden = ansicht !== 'abend';
    if (ansicht !== 'abend') $('standzeile').hidden = true;
    // „Morgen“ bleibt antippbar, ist aber leiser, solange es dort noch nichts zu tun gibt
    const spaeter = !!stand && R.zuFrueh(stand, jetzt, person().abende);
    $('morgen-wann').hidden = !spaeter;
    $('morgen-wann').parentElement.classList.toggle('spaeter', spaeter);
    if (ansicht !== 'vorher') { document.querySelectorAll('.getraenke .pille').forEach(b => { b.disabled = false; }); $('geplant').replaceChildren(); delete $('geplant').dataset.stand; $('plan-warnung').replaceChildren(); delete $('plan-warnung').dataset.stand; }
    if (ansicht !== 'vorher') $('zeitzeile').hidden = true;
    zeichneGroessen();
    if (stand) { zeichneListe(); zeichneAbend(); }
    else setzeMeldung($('warnungen'), '', () => []);
    if (ansicht === 'vorher') zeichnePlan();
    if (ansicht === 'morgen') zeichneMorgen(jetzt);
    zeichneTrainingsfrage(jetzt);
    zeichneRueckblick(jetzt);
    zeichneSicherung(jetzt);
    zeichneBuehne(jetzt);
  }
  // Alles hängt an gespeicherten Uhrzeiten, nicht an laufenden Zählern: Nach dem
  // Entsperren des Handys wird einfach neu gerechnet.
  const wach = () => { if (!document.hidden) zeichnen(); };
  setInterval(wach, 15e3);
  // Beim Zurückkommen die passende Ansicht öffnen, aber nur, wenn sich die Tagesphase oder der
  // Abend geändert hat. Während man die Seite benutzt, springt nichts.
  let phaseVorher = null;
  const phaseJetzt = () => `${phase()}|${stand && new Date(stand.plan.schlaf - 12 * H).getDate()}`;
  const zurueckgekommen = () => {
    if (document.hidden) { phaseVorher = phaseJetzt(); return; }
    if (phaseVorher !== null && !document.querySelector('dialog[open]')) {
      auffrischen();
      if (!speicherOk) stand = R.aktuell(stand, Date.now());
      if (phaseJetzt() !== phaseVorher) { phaseVorher = null; zeigePassend(); return; }
    }
    phaseVorher = null;
    zeichnen();
  };
  document.addEventListener('visibilitychange', zurueckgekommen);
  window.addEventListener('pageshow', wach);
  window.addEventListener('focus', wach);
  new ResizeObserver(() => requestAnimationFrame(() => zeichneBuehne(Date.now()))).observe($('verlauf'));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => zeichneBuehne(Date.now()));
  window.addEventListener('storage', e => {
    if (e.key !== SCHLUESSEL && e.key !== null) return;
    const vorher = wer, hatte = !!stand;
    nimm(laden() || R.lesen(null).alles);
    if ($('d-profile').open) $('d-profile').close();                 // die Liste kann veraltet sein
    if (wer === vorher && hatte === !!stand) { zeichnen(); return; }  // mitten im Lesen springt nichts nach oben
    document.querySelectorAll('dialog[open]').forEach(d => { if (d.id !== 'd-notfall') d.close(); });
    planFuellen();
    zeigePassend();
  });
  // Verschwindet der angetippte Knopf, spränge der Tastaturfokus sonst an den Seitenanfang
  document.addEventListener('click', e => {
    const b = e.target.closest?.('button');
    if (b) setTimeout(() => {
      const f = document.activeElement;
      if ((b.offsetParent && !b.disabled) || document.querySelector('dialog[open]') || (f && f !== document.body && f !== b && f.offsetParent)) return;
      ($('ampelkarte').hidden ? document.querySelector('nav [aria-current]') : $('ampel-titel')).focus({ preventScroll: true });
    });
  });

  if (matchMedia('(min-width: 820px)').matches) for (const d of ['d-liste', 'd-werte', 'd-vorschau']) $(d).open = true;
  zeigePassend();
})();
