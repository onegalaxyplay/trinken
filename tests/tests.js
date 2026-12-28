// Aufruf: siehe README. Läuft mit jsc (macOS) oder Node.
const R = Rechner, H = R.H, m75 = { kg: 75, sex: 'm' }, w60 = { kg: 60, sex: 'w' };
let gut = 0, schlecht = 0;
const aus = typeof print === 'function' ? print : console.log;
function pruefe(name, ok, info = '') { ok ? gut++ : schlecht++; aus(`${ok ? 'OK    ' : 'FEHLER'} ${name}${info ? '  →  ' + info : ''}`); }
const nah = (a, b, e = 0.005) => Math.abs(a - b) <= e;
const T0 = new Date(2027, 0, 15, 20, 0).getTime();
const viele = (n, ml, vol, t = T0) => Array.from({ length: n }, (_, i) => ({ id: i + 1, art: 'eigenes', ml, vol, t }));
const plan = (training, ziel = 'normal') => ({ schlaf: T0 + 3 * H, training, ziel });

aus('--- Vorgegebene Rechenfälle');
for (const [n, d, p, g, gkg, pm] of [
  ['Mann 75 kg, 2 × 500 ml 5 %', viele(2, 500, 5), m75, 40, 0.53, 0.78],
  ['Frau 60 kg, 1 × 200 ml 12 %', viele(1, 200, 12), w60, 19.2, 0.32, 0.58],
  ['Mann 75 kg, 6 × 500 ml 5 %', viele(6, 500, 5), m75, 120, 1.6, 2.35]]) {
  const l = R.lage(d, p, plan(T0 + 20 * H));
  pruefe(n, nah(l.g, g) && nah(l.gkg, gkg) && nah(l.vorAbbau, pm), `${l.g.toFixed(1)} g, ${l.gkg.toFixed(2)} g/kg, ${l.vorAbbau.toFixed(2)} ‰`);
}
pruefe('6 Bier lösen die 2-‰-Warnung aus, 2 Bier nicht', R.promille(120, m75) >= 2 && R.promille(40, m75) < 2);

aus('--- Abbau über die Zeit');
const zwei = viele(2, 500, 5);
pruefe('Nach 3 h: 0,18 bis 0,48 ‰', nah(R.wert(zwei, T0 + 3 * H, .2, m75), .184) && nah(R.wert(zwei, T0 + 3 * H, .1, m75), .484));
pruefe('Nie unter 0', R.wert(zwei, T0 + 99 * H, .1, m75) === 0);
const luecke = [{ ml: 40, vol: 40, t: T0 }, { ml: 500, vol: 5, t: T0 + 10 * H }];
pruefe('Pause mit 0 ‰ schafft kein Guthaben', nah(R.wert(luecke, T0 + 10 * H, .1, m75), 20 / 51, 1e-9));
pruefe('Reihenfolge der Einträge ist egal', R.wert([...luecke].reverse(), T0 + 11 * H, .1, m75) === R.wert(luecke, T0 + 11 * H, .1, m75));
pruefe('Kurve trifft Einzelwerte und endet am Training', (() => { const k = R.kurve(luecke, T0, T0 + 12 * H, .1, m75), e = k[k.length - 1]; return e[0] === T0 + 12 * H && nah(e[1], R.wert(luecke, T0 + 12 * H, .1, m75), 1e-9) && k.every(x => x[1] >= 0); })());

aus('--- Ampel');
for (const [g, r, z, soll] of [[0, 0, 'normal', 'gruen'], [.249, 0, 'best', 'gruen'], [.25, 0, 'best', 'gelb'], [.25, 0, 'normal', 'gruen'], [.499, 0, 'hin', 'gruen'], [.5, 0, 'normal', 'gelb'], [.849, 0, 'normal', 'gelb'], [.85, 0, 'normal', 'rot'], [.1, .001, 'normal', 'rot']])
  pruefe(`${g} g/kg, Rest ${r} ‰, Ziel ${z}`, R.ampel(g, r, z) === soll, R.ampel(g, r, z));

aus('--- Eingaben');
for (const [t, soll] of [['', NaN], ['  ', NaN], ['-5', NaN], ['abc', NaN], ['1e3', NaN], ['1.234,5', NaN], ['4,9', 4.9], ['4.9', 4.9], [' 75 ', 75], ['99999999', NaN], [null, NaN]])
  pruefe(`Zahl ${JSON.stringify(t)}`, Object.is(R.zahl(t), soll), String(R.zahl(t)));
const roh = { alter: '25', kg: '72,5', sex: 'm' };
const fp = x => R.pruefeProfil({ ...roh, ...x }).fehler;
pruefe('Drei Angaben reichen', R.pruefeProfil(roh).ok && R.pruefeProfil(roh).werte.kg === 72.5);
pruefe('Alles leer meldet genau die drei Pflichtfelder', Object.keys(R.pruefeProfil({}).fehler).sort().join() === 'alter,kg,sex');
for (const [n, x, k] of [['17 Jahre', { alter: '17' }, 'alter'], ['18,5 Jahre', { alter: '18,5' }, 'alter'], ['200 Jahre', { alter: '200' }, 'alter'], ['Gewicht -70', { kg: '-70' }, 'kg'], ['Gewicht 700', { kg: '700' }, 'kg']])
  pruefe(`Abgelehnt: ${n}`, !!fp(x)[k], fp(x)[k]);
const fz = (s, t, l = false) => Object.keys(R.pruefeZeiten({ schlaf: T0 + s * H, training: T0 + t * H }, T0, l)).join();
pruefe('Gültige Zeiten', fz(3, 21) === '');
for (const [n, s, t, k] of [['Training vor Schlafen', 3, 2, 'training'], ['Training in Vergangenheit', 3, -5, 'training'], ['Training in 5 Tagen', 3, 120, 'training'], ['Schlafen in 3 Tagen', 72, 80, 'schlaf'], ['Schlafen schon vorbei', -1, 21, 'schlaf']])
  pruefe(`Abgelehnt: ${n}`, fz(s, t) === k);
pruefe('Läuft der Abend, darf die Schlafenszeit vorbei sein', fz(-1, 21, true) === '');
pruefe('Limit: ungültige Werte abgelehnt', [NaN, -10, undefined, null, Infinity].every(g => !!R.pruefeLimit(g, m75)));
pruefe('Limit mit rechnerisch 2 ‰ abgelehnt', !!R.pruefeLimit(102, m75) && !R.pruefeLimit(101, m75));
pruefe('Limit später erhöhen geht nicht, senken geht', !!R.pruefeLimit(50, m75, 40) && !R.pruefeLimit(30, m75, 40) && !R.pruefeLimit(40, m75, 40));
for (const [ml, vol, ok] of [['330', '4,9', true], ['330', '4.9', true], ['', '5', false], ['-500', '5', false], ['0,5', '5', false], ['500', '0', false], ['500', '120', false], ['99999', '5', false], ['2000', '96', false]])
  pruefe(`Getränk ${ml || 'leer'} ml, ${vol} %`, R.pruefeGetraenk({ ml, vol }).ok === ok, ok ? 'angenommen' : 'abgelehnt');
pruefe('Limitstufen', ['ok', 'nah', 'erreicht', 'ueber'].every((s, i) => R.limitStatus([20, 30, 40, 41][i], 40) === s) && R.limitStatus(1, 0) === 'ueber' && R.limitStatus(0, 0) === 'ok');

aus('--- Mitternacht und Zeitumstellung (Europe/Berlin)');
pruefe('Zeitzone der Testumgebung', new Date(2027, 0, 1).getTimezoneOffset() === -60 && new Date(2027, 6, 1).getTimezoneOffset() === -120);
const mn = [{ ml: 500, vol: 5, t: new Date(2027, 0, 15, 23, 50).getTime() }];
pruefe('23:50 bis 00:50 ist 1 h Abbau', nah(R.wert(mn, new Date(2027, 0, 16, 0, 50).getTime(), .1, m75), 20 / 51 - .1, 1e-9));
const fr = [{ ml: 500, vol: 5, t: new Date(2027, 2, 28, 1, 30).getTime() }], he = [{ ml: 500, vol: 5, t: new Date(2027, 9, 31, 1, 30).getTime() }];
pruefe('Sommerzeit: 1:30 bis 3:30 ist nur 1 h', nah(R.wert(fr, new Date(2027, 2, 28, 3, 30).getTime(), .1, m75), 20 / 51 - .1, 1e-9));
pruefe('Winterzeit: 1:30 bis 3:30 sind 3 h', nah(R.wert(he, new Date(2027, 9, 31, 3, 30).getTime(), .1, m75), 20 / 51 - .3, 1e-9));
pruefe('2:30 am Umstellungstag gibt es nicht', !!R.vonLokal('2027-03-28T02:30').fehler, R.vonLokal('2027-03-28T02:30').fehler);
pruefe('Trinkzeit in der Zukunft abgelehnt', !!R.pruefeTrinkzeit('2027-01-15T21:00', T0, T0).fehler && !R.pruefeTrinkzeit('2027-01-15T19:00', T0, T0).fehler);

aus('--- Einträge und Speicher');
const stand = () => ({ v: 1, laeuft: true, profil: { alter: 25, kg: 75, sex: 'm' }, plan: plan(T0 + 21 * H), limit: 40, limitText: '2 × Bier', vorhaben: [{ art: 'bier', ml: 500, vol: 5 }, { art: 'bier', ml: 500, vol: 5 }], beginn: T0, drinks: [], verlauf: [], morgen: null });
let s = stand();
for (let i = 0; i < 50; i++) R.eintragen(s, { art: 'bier', ml: 500, vol: 5, t: T0 });
pruefe('50 Einträge zur selben Millisekunde', s.drinks.length === 50 && new Set(s.drinks.map(d => d.id)).size === 50 && nah(R.summe(s.drinks), 1000, 1e-6));
let neu = R.lesen(JSON.stringify(s));
pruefe('Abend ohne Profil wird verlustfrei übernommen', neu.alles.personen.length === 1 && JSON.stringify(neu.alles.personen[0].stand) === JSON.stringify(s) && !neu.meldung);
const { limitText: _l, vorhaben: _v, morgen: _m, ...frueher } = s, ausAlt = R.lesen(JSON.stringify(frueher)).alles.personen[0].stand;
pruefe('Format der veröffentlichten Fassung (ohne Vorhaben) bleibt lesbar', ausAlt.limit === 40 && ausAlt.drinks.length === 50 && ausAlt.vorhaben.length === 0 && ausAlt.limitText === '');
s = neu.alles.personen[0].stand;
R.entfernen(s, 7); R.zeitAendern(s, 8, T0 - H);
R.zurueck(s); pruefe('Rückgängig: Uhrzeit', s.drinks.find(d => d.id === 8).t === T0);
R.zurueck(s); pruefe('Rückgängig: Entfernen', s.drinks.length === 50);
for (let i = 0; i < 50; i++) R.zurueck(s);
pruefe('Rückgängig bis leer, danach folgenlos', s.drinks.length === 0 && R.zurueck(s) === false);
for (const t of ['{kaputt', 'null', '[]', '{"v":1}', JSON.stringify({ ...stand(), profil: { alter: 12, kg: 75, sex: 'm' } }), JSON.stringify({ ...stand(), limit: 'x' })])
  pruefe(`Kaputter Speicher: ${t.slice(0, 24)}`, R.lesen(t).alles.personen[0].stand === null && !!R.lesen(t).meldung);
const halb = R.lesen(JSON.stringify({ ...stand(), drinks: [{ id: 1, art: 'bier', ml: 500, vol: 5, t: T0 }, { id: 2, ml: 'x' }, null] }));
pruefe('Teilweise kaputt: gute Einträge bleiben, mit Hinweis', halb.alles.personen[0].stand.drinks.length === 1 && !!halb.meldung);
pruefe('Leerer Speicher ist kein Fehler', R.lesen(null).alles.personen[0].stand === null && !R.lesen(null).meldung);

aus('--- Größen und Liste');
const klein = R.sorte('bier', { bier: 330 }), gross = R.sorte('bier', {});
pruefe('Ohne Wahl gelten die alten Mengen', ['bier', 'wein', 'shot'].map(a => R.sorte(a).ml).join() === '500,200,40' && R.sorte('wein', undefined).ml === 200);
pruefe('Gewählte Größe zählt', nah(R.summe([klein]), 13.2, 1e-9) && nah(R.summe([gross]), 20, 1e-9));
pruefe('Umschalten geht im Kreis', R.naechsteGroesse('bier', 500) === 330 && R.naechsteGroesse('bier', 330) === 500 && R.naechsteGroesse('wein', 200) === 100 && R.naechsteGroesse('shot', 999) === 20);
pruefe('Größen in Worten', [500, 330, 1000, 250, 40, 20, 45, 355, 12.5].map(R.inGlas).join(' ') === '0,5 l 0,33 l 1 l 0,25 l 4 cl 2 cl 45 ml 355 ml 12,5 ml', [500, 330, 1000, 250, 40, 20, 45, 355, 12.5].map(R.inGlas).join(' '));
pruefe('Größe steht dabei, wenn sie abweicht oder zwei gemischt sind', R.beschreibe([gross, gross]) === '2 × Bier' && R.beschreibe([klein, klein]) === '2 × Bier 0,33 l' && R.beschreibe([gross, klein, klein]) === '1 × Bier 0,5 l, 2 × Bier 0,33 l', R.beschreibe([gross, klein, klein]));
pruefe('Andere Größe gilt als anderes Getränk', !R.gleich(klein, gross) && R.nochGeplant([gross, gross], [{ ...klein, t: T0 }]).length === 1);
const groe = g => R.lesen(JSON.stringify({ v: 2, aktiv: 1, personen: [{ id: 1, name: '', getraenke: [], groessen: g, stand: null, abende: [] }] }));
pruefe('Kaputte Größen werden verworfen', [null, 5, 'x', [], { bier: 1e9, wein: '100', shot: null, rum: 20 }].every(g => JSON.stringify(groe(g).alles.personen[0].groessen) === '{}' && !groe(g).meldung) && groe({ bier: 330, wein: 7 }).alles.personen[0].groessen.bier === 330);
pruefe('Alte Daten ohne Größen bleiben lesbar', groe(undefined).alles.personen.length === 1 && !groe(undefined).meldung);
const ausListe = R.LISTE.flatMap(x => x.getraenke);
pruefe('62 Getränke mit gültigen Werten', ausListe.length === 62 && R.ANZAHL === 62 && new Set(ausListe.map(d => d.name.toLowerCase())).size === 62 && ausListe.every(d => d.name.length <= 24 && R.pruefeGetraenk({ ml: String(d.ml), vol: String(d.vol).replace('.', ',') }).ok), ausListe.length);
pruefe('Hubertus Tropfen, Fanta Korn und Cola Korn sind dabei', ['Hubertus Tropfen 20 30', 'Fanta Korn 250 8', 'Cola Korn 250 8'].every(x => ausListe.some(d => `${d.name} ${d.ml} ${d.vol}` === x)) && R.LISTE.every(x => x.sprung && x.titel && x.getraenke.length));
pruefe('Feuerzangenbowle und Bowle sind dabei', ['Feuerzangenbowle 200 14', 'Bowle 200 9'].every(x => ausListe.some(d => `${d.name} ${d.ml} ${d.vol}` === x)));
pruefe('Alkoholmenge je Getränk ist plausibel', ausListe.every(d => { const g = R.summe([d]); return g >= 2 && g <= 48; }), ausListe.map(d => d.name + ' ' + R.summe([d]).toFixed(1)).join(', '));
pruefe('Aus der Liste gespeichert und wieder gelesen', (() => { const s = stand(); ausListe.forEach(d => R.eintragen(s, { ...d, t: T0 })); const g = R.lesen(JSON.stringify({ v: 2, aktiv: 1, personen: [{ ...R.neuePerson(1), stand: s }] })); return g.alles.personen[0].stand.drinks.every((d, i) => d.name === ausListe[i].name && d.ml === ausListe[i].ml) && !g.meldung; })());
pruefe('Szenario rechnet mit der gewählten Größe', nah(R.szenario([], m75, plan(T0 + 20 * H), { sorte: 'bier', ml: 330, mehr: 2 }, T0).g, 26.4, 1e-9) && nah(R.szenario([], m75, plan(T0 + 20 * H), { sorte: 'bier', mehr: 2 }, T0).g, 40, 1e-9));

aus('--- Größe und Stärke wählen');
const nimm = n => R.ausListe(n), glas = (n, ml, vol) => ({ art: 'eigenes', name: n, ml, vol });
pruefe('Jedes Getränk bietet ein bis vier Größen, die Vorgabe ist dabei', ausListe.every(d => d.groessen.length >= 1 && d.groessen.length <= 4 && d.groessen.includes(d.ml) && d.groessen.every((x, i, l) => !i || x > l[i - 1])));
pruefe('Überall gibt es etwas zu wählen', ausListe.every(d => d.groessen.length > 1 || R.staerken(d).length));
pruefe('Fanta Korn: 5, 8 oder 16 %, etwa 4, 6 oder 13 cl Korn', JSON.stringify(R.staerken(nimm('Fanta Korn'))) === '[["schwach",5],["normal",8],["stark",16]]' && [5, 8, 16].map(v => R.schnapsCl(nimm('Fanta Korn'), 250, v)).join() === '4,6,13', JSON.stringify(R.staerken(nimm('Fanta Korn'))));
pruefe('Fertige Getränke haben keine Stärke', ['Pils', 'Rotwein', 'Whisky Cola Dose', 'Hard Seltzer', 'Hubertus Tropfen', 'Aperol Spritz'].every(n => !R.staerken(nimm(n)).length) && !R.staerken(null).length && !R.staerken(undefined).length);
const misch = ausListe.filter(d => R.staerken(d).length);
pruefe('schwach < normal < stark, höchstens halb Schnaps', misch.length === 17 && misch.every(d => (([a, b, c]) => a[1] < b[1] && b[1] < c[1] && b[1] === d.vol && c[1] <= d.mix.prozent / 2)(R.staerken(d))), misch.map(d => d.name + ' ' + R.staerken(d).map(x => x[1]).join('/')).join(', '));
pruefe('Jede Auswahl ist ein gültiges Getränk', ausListe.every(d => d.groessen.every(ml => [d.vol, ...R.staerken(d).map(x => x[1])].every(v => R.pruefeGetraenk({ ml: String(ml), vol: String(v).replace('.', ',') }).ok))));
pruefe('Name nennt nur, was abweicht', [[250, 8], [400, 8], [250, 16], [400, 5], [250, 11]].map(([ml, v]) => R.nenne(glas('Fanta Korn', ml, v))).join('|') === 'Fanta Korn|Fanta Korn 0,4 l|Fanta Korn stark|Fanta Korn 0,4 l schwach|Fanta Korn 11 %', R.nenne(glas('Fanta Korn', 400, 5)));
pruefe('Eigene Getränke heißen wie bisher', R.nenne(glas('Omas Bowle', 300, 6)) === 'Omas Bowle' && R.nenne(glas('', 300, 6)) === '0,3 l mit 6 %');
pruefe('Selbst gemerktes mit einem Namen aus der Liste zeigt seine eigenen Werte', R.nenne(glas('Bowle', 300, 6)) === 'Bowle 0,3 l 6 %' && R.nenne(glas('Bowle', 200, 9)) === 'Bowle');
pruefe('Zwei Stärken bleiben unterscheidbar, andere Getränke stören nicht', R.beschreibe([glas('Fanta Korn', 250, 8), glas('Fanta Korn', 250, 16), glas('Pils', 300, 4.9)]) === '1 × Fanta Korn 0,25 l, 1 × Fanta Korn 0,25 l stark, 1 × Pils', R.beschreibe([glas('Fanta Korn', 250, 8), glas('Fanta Korn', 250, 16), glas('Pils', 300, 4.9)]));

aus('--- Zuletzt benutzt');
const zul = l => l.reduce((a, [n, ml, vol]) => R.merkeZuletzt(a, { name: n, ml, vol }), []), namen = l => l.map(x => `${x.name} ${x.ml}`).join(', ');
pruefe('Neuestes zuerst, Wiederholtes rückt nach vorn', namen(zul([['Pils', 300, 4.9], ['Fanta Korn', 250, 8], ['Pils', 300, 4.9]])) === 'Pils 300, Fanta Korn 250');
pruefe('Andere Größe oder Stärke ist ein eigener Eintrag', zul([['Fanta Korn', 250, 8], ['Fanta Korn', 400, 8], ['Fanta Korn', 250, 16]]).length === 3);
const acht = zul(Array.from({ length: 11 }, (_, i) => ['G' + i, 100 + i, 5]));
pruefe('Höchstens 8 gespeichert, 4 gezeigt', acht.length === 8 && namen(R.zeigeZuletzt(acht, [])) === 'G10 110, G9 109, G8 108, G7 107');
pruefe('Dauerhaft Gemerktes steht nicht doppelt da', namen(R.zeigeZuletzt(acht, [{ name: 'G10', ml: 110, vol: 5 }, { name: 'G9', ml: 200, vol: 5 }])) === 'G9 109, G8 108, G7 107, G6 106');
const leseZ = z => R.lesen(JSON.stringify({ v: 2, aktiv: 1, personen: [{ id: 1, name: 'A', getraenke: [], ...(z === undefined ? {} : { zuletzt: z }), stand: null }] }));
pruefe('Alte Daten ohne „Zuletzt benutzt“ bleiben lesbar', leseZ(undefined).alles.personen[0].zuletzt.length === 0 && !leseZ(undefined).meldung);
pruefe('Kaputtes wird verworfen, Reihenfolge bleibt', [null, 5, 'x', {}].every(z => leseZ(z).alles.personen[0].zuletzt.length === 0) &&
  namen(leseZ([{ name: 'A', ml: 300, vol: 5 }, null, { name: 'X', ml: -1, vol: 5 }, { name: 7, ml: 200, vol: 5 }, { name: 'A', ml: 300, vol: 5 }, { name: 'B', ml: 40, vol: 40 }]).alles.personen[0].zuletzt) === 'A 300,  200, B 40', namen(leseZ([{ name: 'A', ml: 300, vol: 5 }, { name: 7, ml: 200, vol: 5 }]).alles.personen[0].zuletzt));

aus('--- Profile');
const zweiP = { v: 2, aktiv: 2, personen: [{ id: 1, name: 'Sam', getraenke: [{ name: 'Radler', ml: 500, vol: 2.5 }], zuletzt: [{ name: 'Fanta Korn', ml: 400, vol: 16 }, { name: '', ml: 300, vol: 6 }], groessen: { bier: 330 }, stand: stand(), abende: [] }, { id: 2, name: 'Kim', getraenke: [], zuletzt: [], groessen: {}, stand: { ...stand(), limit: 20 }, abende: [] }] };
const gel = R.lesen(JSON.stringify(zweiP));
pruefe('Zwei Profile verlustfrei gespeichert', JSON.stringify(gel.alles) === JSON.stringify(zweiP) && !gel.meldung);
const einsKaputt = R.lesen(JSON.stringify({ ...zweiP, personen: [{ ...zweiP.personen[0], stand: { v: 1 } }, zweiP.personen[1]] }));
pruefe('Ein kaputtes Profil lässt das andere heil', einsKaputt.alles.personen[0].stand === null && einsKaputt.alles.personen[0].name === 'Sam' && einsKaputt.alles.personen[1].stand.limit === 20 && einsKaputt.meldung.includes('Sam'));
pruefe('Unbekanntes aktives Profil fällt auf das erste zurück', R.lesen(JSON.stringify({ ...zweiP, aktiv: 99 })).alles.aktiv === 1);
pruefe('Name: frei beim ersten, Pflicht und eindeutig ab dem zweiten', !R.pruefeName('', [zweiP.personen[0]], 1).fehler && !!R.pruefeName(' ', zweiP.personen, 2).fehler && !!R.pruefeName('SAM', zweiP.personen, 2).fehler && R.pruefeName('  Kim  B ', zweiP.personen, 2).name === 'Kim B');
pruefe('Gemerktes Getränk ersetzt gleichen Namen', (l => l.length === 1 && l[0].ml === 330)(R.merkeGetraenk([{ name: 'Radler', ml: 500, vol: 2.5 }], { name: 'radler', ml: 330, vol: 2.5 })));
const mitName = stand(); R.eintragen(mitName, { art: 'eigenes', name: 'Radler', ml: 500, vol: 2.5, t: T0 });
pruefe('Getränkename übersteht Speichern', R.lesen(JSON.stringify(mitName)).alles.personen[0].stand.drinks[0].name === 'Radler');
const lok = (...x) => new Date(...x).getTime(), alt = { schlaf: lok(2027, 0, 9, 0, 45), training: lok(2027, 0, 9, 10, 30) };
const vs = (j, l) => { const v = R.vorschlag(j, l); return R.alsLokal(v.schlaf) + ' ' + R.alsLokal(v.training); };
pruefe('Gewohnte Zeiten werden vorgeschlagen', vs(T0, alt) === '2027-01-16T00:45 2027-01-16T10:30', vs(T0, alt));
pruefe('Ohne Gewohnheit 23:30 und 17:00', vs(T0, null) === '2027-01-15T23:30 2027-01-16T17:00', vs(T0, null));
pruefe('Vorschlag nach Mitternacht liegt nie in der Vergangenheit', (v => v.schlaf > lok(2027, 0, 16, 3, 0) && v.training > v.schlaf)(R.vorschlag(lok(2027, 0, 16, 3, 0), { schlaf: alt.schlaf, training: lok(2027, 0, 9, 3, 30) })));

aus('--- Erster Besuch und Zeiten zum Antippen');
const lokal = o => o.map(x => R.alsLokal(x.ms).slice(8));
const na = R.neuerAbend({ alter: 25, ...m75 }, T0, null), zw = R.zeitwahl(T0, na.plan, false);
pruefe('Nach drei Angaben ist alles vorausgewählt', na.plan.ziel === 'normal' && !na.laeuft && na.limit === null && zw.schlaf.some(o => o.ms === na.plan.schlaf) && zw.training.some(o => o.ms === na.plan.training));
pruefe('Abend ohne Limit übersteht Speichern', (r => r.alles.personen[0].stand.limit === null && !r.meldung)(R.lesen(JSON.stringify({ v: 2, aktiv: 1, personen: [{ ...R.neuePerson(1), stand: na }] }))));
pruefe('Schlafen: 22:30 bis 01:30 über Mitternacht', lokal(zw.schlaf).join() === '15T22:30,15T23:30,16T00:30,16T01:30', lokal(zw.schlaf).join());
pruefe('Training: am Tag nach dem Abend', lokal(zw.training).join() === '16T08:00,16T12:00,16T17:00,16T19:00', lokal(zw.training).join());
pruefe('Auswahl verrutscht beim Antippen nicht', zw.schlaf.every(o => lokal(R.zeitwahl(T0, { ...na.plan, schlaf: o.ms }, false).schlaf).join() === lokal(zw.schlaf).join()));
pruefe('Vergangene Zeiten fehlen vor dem Start', lokal(R.zeitwahl(lok(2027, 0, 15, 23, 0), na.plan, false).schlaf)[0] === '15T23:30');
const spaetS = lok(2027, 0, 16, 9, 0), ms1 = R.mitSchlaf(T0, { ...na.plan, training: lok(2027, 0, 16, 8, 0) }, spaetS, false);
pruefe('Schläft man nach dem Training, rückt das Training nach', R.alsLokal(ms1.training) === '2027-01-16T12:00', R.alsLokal(ms1.training));
pruefe('Auch ohne passende Zeit bleibt das Training danach', (p => p.training > p.schlaf)(R.mitSchlaf(T0, na.plan, lok(2027, 0, 16, 20, 0), false)));
pruefe('Nie gestarteter Abend bekommt am nächsten Tag neue Zeiten', (n => n.plan.schlaf > T0 + 24 * H && n.profil.kg === 75)(R.aktuell(na, T0 + 24 * H)) && R.aktuell(na, T0) === na && R.aktuell(null, T0) === null);

aus('--- Planen in Getränken');
const B = { art: 'bier', ml: 500, vol: 5 }, W = { art: 'wein', ml: 200, vol: 12 }, ps = { schlaf: T0 + 3.5 * H, training: T0 + 21 * H, ziel: 'normal' };
const zeiten = (n, j = T0, b = null) => R.planGetraenke(Array(n).fill(B), ps, j, b).map(d => (d.t - T0) / H);
pruefe('3 Bier: gleichmäßig, letztes 30 min vor dem Schlafen', zeiten(3).join() === '0,1.5,3', zeiten(3).join(' h, ') + ' h');
pruefe('Früh am Tag geplant: höchstens 4 h vor dem Schlafen', zeiten(2, T0 - 9 * H).join() === '-0.5,3');
pruefe('Ein Getränk zählt vorsichtig am Ende', zeiten(1).join() === '3');
pruefe('Kurz vor oder nach der Schlafenszeit: nie in der Vergangenheit', zeiten(3, T0 + 3.2 * H).every(x => x >= 3.2) && zeiten(2, T0 + 5 * H).every(x => x === 5));
pruefe('Laufender Abend: Plan beginnt mit dem Abend', zeiten(2, T0 + 2 * H, T0 - H).join() === '-1,3');
pruefe('Leeres Vorhaben', zeiten(0).length === 0 && R.beschreibe([]) === '');
pruefe('Gramm bleiben genau gleich', nah(R.summe(R.planGetraenke([B, W, B], ps, T0)), 59.2, 1e-9));
pruefe('Beschreibung fasst zusammen', R.beschreibe([B, W, B, { art: 'eigenes', name: 'Radler', ml: 500, vol: 2.5 }, { art: 'eigenes', ml: 330, vol: 4.9 }]) === '2 × Bier, 1 × Wein, 1 × Radler, 1 × 0,33 l mit 4,9 %', R.beschreibe([B, W, B]));
pruefe('Kaputtes Vorhaben schadet nicht', (x => x.vorhaben.length === 1 && x.limit === 40)(R.lesen(JSON.stringify({ ...stand(), vorhaben: [B, null, { ml: 'x' }] })).alles.personen[0].stand));

aus('--- Vorher, Abend, Morgen danach');
const D = (tag, h, min = 0) => lok(2027, 0, tag, h, min);
const abend = (x = {}) => ({ ...na, plan: { schlaf: D(15, 23, 30), training: D(16, 17), ziel: 'normal' }, ...x });
const trinkt = (...t) => t.map((t, i) => ({ id: i + 1, ...B, t }));
for (const [n, s, t, soll] of [
  ['Ohne Profil', null, D(15, 20), 'vorher'], ['Ohne Plan am Nachmittag', abend(), D(15, 15), 'vorher'], ['Ohne Plan am Morgen: nachfragen', abend({ plan: { ...na.plan, schlaf: D(16, 23, 30) } }), D(16, 9), 'morgen'],
  ['Geplant, mittags', abend({ limit: 40 }), D(15, 13), 'vorher'], ['Geplant, abends', abend({ limit: 40 }), D(15, 19), 'abend'], ['Geplant, nie eingetragen, morgens', abend({ limit: 40 }), D(16, 8), 'morgen'],
  ['Läuft, 1 h nach Schlafenszeit', abend({ laeuft: true, drinks: trinkt(D(15, 21)) }), D(16, 0, 30), 'abend'], ['Läuft, 3:30 nach Getränk um 2:00', abend({ laeuft: true, drinks: trinkt(D(16, 2)) }), D(16, 3, 30), 'abend'],
  ['Morgens um 7', abend({ laeuft: true, drinks: trinkt(D(16, 2)) }), D(16, 7), 'morgen'], ['Training um 4:30', abend({ laeuft: true, drinks: trinkt(D(16, 1)), plan: { schlaf: D(15, 23), training: D(16, 4, 30), ziel: 'normal' } }), D(16, 3, 45), 'morgen']])
  pruefe(`Ansicht: ${n}`, R.phase(s, t) === soll, R.phase(s, t));
const lauf = abend({ laeuft: true, limit: 40, drinks: trinkt(D(15, 21)) });
pruefe('Abend bleibt bis 2 h nach dem Training, dann Platz für den nächsten', R.aktuell(lauf, D(16, 18)) === lauf && (n => !n.laeuft && !n.drinks.length && n.limit === null && n.plan.schlaf === D(16, 23, 30))(R.aktuell(lauf, D(16, 19, 30))));
const vielS = abend({ laeuft: true, drinks: trinkt(...Array(9).fill(D(16, 3))) });
pruefe('Mit Restalkohol wird ein Abend nie verworfen', R.wert(vielS.drinks, D(17, 12), .1, m75) > 0 && R.aktuell(vielS, D(17, 12)) === vielS);
const versch = abend({ laeuft: true, drinks: trinkt(D(15, 21)), plan: { schlaf: D(15, 23, 30), training: D(17, 10), ziel: 'normal' } });
pruefe('Verschobenes Training blockiert den nächsten Abend nicht und bleibt erhalten', R.aktuell(versch, D(16, 12)) === versch && R.aktuell(versch, D(16, 18)).plan.training === D(17, 10));
const nacht = R.alsNacht(abend({ limit: 40, plan: { schlaf: D(16, 23, 30), training: D(17, 17), ziel: 'best' } }), D(16, 9));
pruefe('Morgens zählt die letzte Nacht, nicht der Plan für heute Abend', nacht.plan.schlaf === D(15, 23, 30) && nacht.plan.training === D(16, 17) && nacht.limit === null && nacht.plan.ziel === 'best' && nacht.laeuft);
pruefe('Schlafen um 0:45 gehört auch zur letzten Nacht', R.alsNacht(abend({ plan: { schlaf: D(17, 0, 45), training: D(17, 17), ziel: 'normal' } }), D(16, 9)).plan.schlaf === D(16, 0, 45));

const nt = (anzahl, von, bis, j = D(16, 9)) => R.pruefeNachtrag({ anzahl, von, bis }, D(15, 23, 30), j);
pruefe('Nachtragen: 4 Getränke von 21:00 bis 00:00, gleichmäßig', nt('4', '21:00', '00:00').zeiten.map(z => R.alsLokal(z).slice(8)).join() === '15T21:00,15T22:00,15T23:00,16T00:00', nt('4', '21:00', '00:00').zeiten.map(z => R.alsLokal(z).slice(11)).join(', '));
pruefe('Nachtragen: ein Getränk zählt am Ende', nt('1', '20:00', '23:00').zeiten.join() === String(D(15, 23)));
for (const [n, a, v, b, k] of [['0 Stück', '0', '20:00', '23:00', 'anzahl'], ['1,5 Stück', '1,5', '20:00', '23:00', 'anzahl'], ['99 Stück', '99', '20:00', '23:00', 'anzahl'], ['Ende vor Anfang', '2', '23:00', '20:00', 'bis'], ['ohne Uhrzeit', '2', '', '23:00', 'von'], ['in der Zukunft', '2', '20:00', '10:00', 'bis']])
  pruefe(`Nachtragen abgelehnt: ${n}`, Object.keys(nt(a, v, b).fehler).join() === k, nt(a, v, b).fehler[k]);
const sl = (ein, auf, j = D(16, 12)) => R.pruefeSchlaf({ ein, auf }, D(15, 23, 30), j);
pruefe('Schlaf über Mitternacht: 7,5 h', (sl('23:45', '07:15').auf - sl('23:45', '07:15').schlaf) / H === 7.5 && (sl('02:00', '07:00').auf - sl('02:00', '07:00').schlaf) / H === 5);
pruefe('Schlaf in der Nacht der Zeitumstellung: 23:00 bis 7:00 sind 7 h', (r => (r.auf - r.schlaf) / H === 7)(R.pruefeSchlaf({ ein: '23:00', auf: '07:00' }, lok(2027, 2, 27, 23), lok(2027, 2, 28, 12))));
pruefe('Schlaf abgelehnt: aufgewacht in der Zukunft, leer', !!sl('23:00', '13:00').fehler.auf && !!sl('', '').fehler.ein && !!sl('', '').fehler.auf);

const mo = (befinden, drinks = [], x = {}, plan = {}) => { const s = abend({ laeuft: true, drinks }); return R.empfehlung({ ...s, plan: { ...s.plan, ...plan }, morgen: { nichts: !drinks.length, schlaf: D(15, 23, 30), auf: D(16, 7, 30), befinden, ...x } }, D(16, 9)); };
pruefe('Ohne Einträge nie automatisch Grün, sondern Nachfrage', mo('gut', [], { nichts: false }).offen === 'getraenke' && R.empfehlung(abend({ laeuft: true }), D(16, 9)).offen === 'getraenke');
pruefe('Fehlende Schlafzeit oder Befinden wird erfragt', mo('gut', [], { schlaf: null }).offen === 'schlaf' && mo(null).offen === 'befinden');
const zwei2 = trinkt(D(15, 21), D(15, 22)), fuenf = trinkt(...Array(5).fill(D(15, 22)));
for (const [n, e, soll] of [['nichts, gut', mo('gut'), 0], ['nichts, matt', mo('matt'), 1], ['nichts, übel', mo('uebel'), 2], ['nichts, gut, 5 h Schlaf', mo('gut', [], { auf: D(16, 4, 30) }), 1], ['2 Bier, gut', mo('gut', zwei2), 1], ['5 Bier, gut', mo('gut', fuenf), 2], ['1 Bier, Training 0:30 mit Restalkohol', mo('gut', trinkt(D(16, 8)), {}, { training: D(16, 10) }), 2]])
  pruefe(`Empfehlung: ${n}`, e.stufe === soll, ['wie geplant', 'leichter', 'verschieben'][e.stufe]);
pruefe('Befinden macht nur vorsichtiger, nie lockerer', [[], zwei2, fuenf].every(d => mo('gut', d).stufe <= mo('matt', d).stufe && mo('matt', d).stufe <= mo('uebel', d).stufe && mo('gut', d).stufe >= R.empfehlung({ ...abend({ laeuft: true, drinks: d }), morgen: { nichts: !d.length, schlaf: 1, auf: 1 + 9 * H, befinden: 'gut' } }, D(16, 9)).stufe));
pruefe('Training erst nach einer weiteren Nacht: keine Ampel für heute', mo('gut', fuenf, {}, { training: D(17, 10) }).stufe === null);
const ng = abend({ laeuft: true, morgen: { nichts: true, schlaf: null, auf: null, befinden: null } });
R.nachtragen(ng, B, nt('4', '21:00', '00:00').zeiten);
pruefe('Nachtrag hebt „nichts getrunken“ auf und übersteht Speichern', ng.drinks.length === 4 && ng.morgen.nichts === false && JSON.stringify(R.lesen(JSON.stringify(ng)).alles.personen[0].stand) === JSON.stringify(ng));
R.eintragen(ng, { ...B, t: D(16, 1) });
pruefe('IDs bleiben nach Nachtrag eindeutig', new Set(ng.drinks.map(d => d.id)).size === 5);
R.zurueck(ng); R.zurueck(ng);
pruefe('Rückgängig nimmt den ganzen Nachtrag zurück', ng.drinks.length === 0);
pruefe('Widerspruch im Speicher: Getränke schlagen „nichts“', R.lesen(JSON.stringify({ ...lauf, morgen: { nichts: true, befinden: 'super' } })).alles.personen[0].stand.morgen.nichts === false);

aus('--- Was wäre, wenn');
const pl = plan(T0 + 9 * H), sz = o => R.szenario(zwei, m75, pl, o, T0);
pruefe('Ausgangslage 2 Bier, Training nach 9 h: Gelb', sz({}).ampel === 'gelb');
pruefe('Training 2 h früher: Restalkohol, Rot', sz({ frueher: 2 }).oben > 0 && sz({ frueher: 2 }).ampel === 'rot');
pruefe('2 h später: Restalkohol, Rot', sz({ spaeter: 2 }).ampel === 'rot' && nah(sz({ spaeter: 2 }).oben, sz({ frueher: 2 }).oben, 1e-9));
pruefe('4 Bier mehr: 120 g', nah(sz({ mehr: 4 }).g, 120));
pruefe('Langsamer Abbau: Spanne fällt zusammen', sz({ langsam: true, frueher: 4 }).unten === sz({ langsam: true, frueher: 4 }).oben);
pruefe('Kombination ist nie besser als ihre Teile', sz({ mehr: 1, spaeter: 1, frueher: 2 }).oben > Math.max(sz({ mehr: 1 }).oben, sz({ spaeter: 1 }).oben, sz({ frueher: 2 }).oben));
pruefe('Training vor dem Trinkende zählt alles voll', nah(R.szenario(zwei, m75, pl, { spaeter: 3, frueher: 4 }, T0).oben, R.wert(zwei, T0 + 2 * H, .1, m75), 1e-9) && nah(R.szenario(zwei, m75, plan(T0 + 4 * H), { spaeter: 3, frueher: 4 }, T0).oben, 40 / 51, 1e-9));
const kp = R.kipppunkte(zwei, m75, pl, 'bier', T0);
pruefe('Kipppunkte: +1 Bier, 1,25 h', kp.mehr[0].ab === 1 && kp.spaeter[0].ab === 1.25 && kp.frueher[0].ab === 1.25, `später ab ${kp.spaeter[0].ab} h, früher ab ${kp.frueher[0].ab} h`);
const ei = R.einfluss(zwei, m75, pl, { sorte: 'bier', mehr: 1, spaeter: 3, frueher: 2 }, T0);
pruefe('Größter Einfluss: 1 Bier (3,9 h) vor 3 h später', ei.liste[0].faktor === 'mehr' && nah(ei.liste[0].h, 3.92) && nah(ei.liste[1].h, 3), ei.liste.map(x => `${x.faktor} ${x.h.toFixed(1)} h`).join(', '));
pruefe('Ohne Alkohol kein Einfluss durch Zeit', R.einfluss([], m75, pl, { spaeter: 2, frueher: 2 }, T0).liste.every(x => x.h === 0));

aus('--- Nachbesserungen');
const spaet = abend({ plan: { schlaf: D(15, 23, 30), training: D(16, 17), ziel: 'normal' }, vorhaben: [{ art: 'bier', ml: 500, vol: 5 }] });
pruefe('Wer länger aufbleibt, behält seine Planung, am nächsten Tag ist sie weg', R.aktuell(spaet, D(15, 23, 40)).vorhaben.length === 1 && R.aktuell(spaet, D(16, 14)).vorhaben.length === 0);
const fest = abend({ laeuft: true, plan: { schlaf: D(15, 23, 30), training: D(16, 17), ziel: 'best' }, drinks: viele(12, 500, 5, D(15, 22)), morgen: { nichts: false, schlaf: D(16, 0), auf: D(16, 8), befinden: 'gut' } });
const zweiter = R.weiter(fest, D(16, 18));
pruefe('Zweiter Abend mit Restalkohol: Zeiten rücken weiter, alte Getränke zählen mit', zweiter.plan.schlaf === D(16, 23, 30) && zweiter.plan.training === D(17, 17) && zweiter.plan.ziel === 'best' && zweiter.drinks.length === 12 && zweiter.morgen === null && R.phase(zweiter, D(16, 19)) === 'abend');
pruefe('Getränk vor dem Training oder nachgetragen von gestern ändert keine Zeiten', R.weiter(fest, D(16, 14)) === fest && R.weiter(fest, D(16, 1)) === fest);
const verl = { ...fest, plan: { ...fest.plan, training: D(17, 10) } };
pruefe('Schon verschobenes Training bleibt beim zweiten Abend stehen', (n => n.plan.training === D(17, 10) && n.plan.schlaf === D(16, 23, 30))(R.weiter(verl, D(16, 18))));
pruefe('Frühschoppen: 11 bis 18 Uhr zählt zum Vortag', (r => r.ok && r.zeiten[0] === D(15, 11) && r.zeiten[3] === D(15, 18))(nt('4', '11:00', '18:00')) && (r => r.ok && r.zeiten[0] === D(15, 11) && r.zeiten[1] === D(15, 18))(nt('2', '11:00', '18:00', D(16, 13))) && (r => r.ok && r.zeiten[1] === D(15, 11, 30))(nt('2', '10:00', '11:30')));
pruefe('Bis in den Morgen gefeiert bleibt derselbe Morgen', (r => r.ok && r.zeiten[0] === D(15, 23) && r.zeiten[1] === D(16, 6))(nt('2', '23:00', '06:00')));
const imS = [{ id: 1, art: 'bier', ml: 500, vol: 5, t: D(16, 1) }];
pruefe('Getränk mitten im Schlaf wird bemerkt', !!R.pruefeSchlaf({ ein: '23:30', auf: '08:00' }, D(15, 23, 30), D(16, 9), imS).fehler.ein && R.pruefeSchlaf({ ein: '01:00', auf: '08:00' }, D(15, 23, 30), D(16, 9), imS).ok);
pruefe('Widerspruch nach dem Übernehmen führt zur Nachfrage', mo('gut', imS, { schlaf: D(15, 23, 30), auf: D(16, 8) }).offen === 'schlaf');
pruefe('Vorbei ist vorbei: keine Fragen mehr nach der Trainingszeit', R.empfehlung(abend({ laeuft: true, plan: { schlaf: D(15, 23, 30), training: D(16, 8), ziel: 'normal' } }), D(16, 9)).offen === 'training');

aus('--- Wechsel zwischen den Ansichten');
const SH = { art: 'shot', ml: 40, vol: 40 }, um = (d, i) => ({ ...d, id: i + 1, t: D(15, 19 + i) }), kurz = l => l.map(d => d.art[0]).join('');
const getr = [B, B, B, B].map(um);
pruefe('Getrunkenes erledigt den gleichen Teil des Plans', kurz(R.nochGeplant([B, B, W], [um(B, 0)])) === 'bw' && R.nochGeplant([B, B], getr).length === 0);
pruefe('Ungeplantes tritt an die Stelle eines geplanten Getränks', kurz(R.nochGeplant([B, B, B, B], [W, W].map(um))) === 'bb' && R.nochGeplant([B], [SH, SH, SH].map(um)).length === 0);
pruefe('Der Plan ist nie kleiner als das Getrunkene', nah(R.summe(R.ganzerPlan([B], getr)), 80, 1e-9) && nah(R.summe(R.ganzerPlan([], getr)), 80, 1e-9));
pruefe('4 Bier getrunken, 1 weiteres geplant: Ampel bleibt Rot', R.lage([...getr, ...R.planGetraenke(R.nochGeplant([...R.ganzerPlan([], getr), B], getr), abend().plan, D(15, 22), D(15, 22))], na.profil, abend().plan).ampel === 'rot' && R.nochGeplant([...R.ganzerPlan([], getr), B], getr).length === 1);
pruefe('Vorher und Getrunkenes bleiben unverändert', (v => { R.ganzerPlan(v, getr); R.nochGeplant(v, getr); return v.length === 2; })([B, W]));
pruefe('Plan enthält keine Uhrzeiten, behält aber Namen', JSON.stringify(R.ganzerPlan([], [{ id: 1, art: 'eigenes', name: 'Radler', ml: 500, vol: 2.5, t: T0 }])) === '[{"art":"eigenes","ml":500,"vol":2.5,"name":"Radler"}]');
pruefe('Plan ohne Limit: Morgen danach fragt nicht nach gestern', R.zuFrueh(abend({ vorhaben: [B] }), D(15, 19)) && R.zuFrueh(abend({ limit: 40 }), D(15, 19)) && R.zuFrueh(abend({ laeuft: true }), D(15, 19)));
pruefe('Abends ohne Plan und Training erst morgen: auch noch zu früh', R.zuFrueh(abend(), D(15, 19)));
pruefe('Am Morgen und vor dem Training wird gefragt', !R.zuFrueh(abend(), D(15, 9)) && !R.zuFrueh(abend(), D(15, 15)));
pruefe('Nach der Schlafenszeit wird gefragt', !R.zuFrueh(abend({ laeuft: true, drinks: getr }), D(16, 8)));

aus('--- Beispiel beim ersten Besuch');
const bsp = t => { const b = R.beispiel(t); return { ...b, l: R.lage(b.drinks, b.p, b.plan) }; };
pruefe('3 Bier, 75 kg, Training 17 Uhr: Gelb, 0,80 g/kg', (b => b.l.ampel === 'gelb' && nah(b.l.gkg, 0.8) && b.l.oben === 0 && b.drinks.length === 3)(bsp(D(15, 19))));
pruefe('Zu jeder Stunde gleich, auch bei der Zeitumstellung', [[2027, 0, 15], [2027, 2, 27], [2027, 2, 28], [2027, 9, 30], [2027, 9, 31], [2027, 11, 31]].every(([j, m, d]) => Array.from({ length: 24 }, (_, h) => bsp(new Date(j, m, d, h, 20).getTime())).every(b =>
  b.l.ampel === 'gelb' && b.l.oben === 0 && new Date(b.plan.training).getHours() === 17 && new Date(b.plan.schlaf).getHours() === 23 && b.drinks[0].t < b.drinks[2].t && b.drinks[2].t < b.plan.schlaf)));

aus('--- Rückblick');
const bn = (n, tag, h = 20) => Array.from({ length: n }, (_, i) => ({ id: i + 1, art: 'bier', ml: 500, vol: 5, t: D(tag, h, i * 5) }));
const ab15 = (x = {}) => abend({ laeuft: true, drinks: bn(4, 15), ...x }), mg = (x = {}) => ({ nichts: false, schlaf: D(15, 23, 30), auf: D(16, 6), befinden: 'matt', ...x });
const e1 = R.merkeAbend([], ab15({ morgen: mg() }), D(16, 9))[0];
pruefe('Abend landet mit Menge, Schlaf und Befinden im Rückblick', e1.tag === '2027-01-15' && e1.g === 80 && nah(e1.gkg, 1.067) && e1.text === '4 × Bier' && e1.schlafH === 6.5 && e1.befinden === 'matt' && e1.training === null && e1.trainingAm === D(16, 17), JSON.stringify(e1));
pruefe('Schlafen nach Mitternacht zählt zum Abend davor', R.tagVon(abend({ plan: { schlaf: D(16, 2), training: D(16, 17), ziel: 'normal' } })) === '2027-01-15' && R.tagVon(ab15()) === '2027-01-15');
pruefe('Nur geplant oder ohne Antwort: kein Eintrag', R.merkeAbend([], abend({ limit: 60, vorhaben: [B] }), D(15, 20)).length === 0 && R.merkeAbend([], ab15({ drinks: [] }), D(16, 9)).length === 0 && R.merkeAbend([], ab15({ drinks: [], morgen: mg({ nichts: true, befinden: null }) }), D(16, 9)).length === 0);
pruefe('Abend ohne Alkohol zählt, sobald das Befinden da ist', (l => l.length === 1 && l[0].g === 0 && l[0].text === '')(R.merkeAbend([], ab15({ drinks: [], morgen: mg({ nichts: true, befinden: 'gut' }) }), D(16, 9))));
pruefe('Änderungen ersetzen den Eintrag, alles Entfernte verschwindet', (l => l.length === 1 && l[0].g === 40)(R.merkeAbend([e1], ab15({ drinks: bn(2, 15) }), D(15, 22))) && R.merkeAbend([e1], ab15({ drinks: [] }), D(15, 22)).length === 0);
pruefe('Ein neuer, leerer Abend löscht nichts', R.merkeAbend([e1], abend({ beginn: D(16, 19, 30) }), D(16, 20)).length === 1);
const so = { ...ab15(), seit: D(16, 20), plan: { schlaf: D(16, 23, 30), training: D(17, 17), ziel: 'normal' }, drinks: [...bn(4, 15), ...bn(2, 16).map(d => ({ ...d, id: d.id + 10 }))] };
pruefe('Zweiter Abend in Folge zählt nur seine eigenen Getränke', (l => l.length === 2 && l[0].g === 80 && l[1].g === 40 && l[1].tag === '2027-01-16')(R.merkeAbend([e1], so, D(16, 22))));
const beantw = [{ ...e1, training: 'leichter' }];
pruefe('Antwort zum Training bleibt, außer das Training wird verschoben', R.merkeAbend(beantw, ab15({ morgen: mg() }), D(16, 18))[0].training === 'leichter' && R.merkeAbend(beantw, ab15({ plan: { schlaf: D(15, 23, 30), training: D(18, 17), ziel: 'normal' } }), D(16, 18))[0].training === null);
pruefe('Rückblick übersteht Speichern, höchstens 200 Abende', JSON.stringify(R.lesen(JSON.stringify({ v: 2, aktiv: 1, personen: [{ ...R.neuePerson(1), abende: [e1] }] })).alles.personen[0].abende) === JSON.stringify([e1]) &&
  R.merkeAbend(Array.from({ length: 200 }, (_, i) => ({ ...e1, von: 1e12 + i, letzte: null, tag: `2026-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + i % 28).padStart(2, '0')}` })), ab15(), D(15, 22)).length === 200);
const kap = R.lesen(JSON.stringify({ v: 2, aktiv: 1, personen: [{ ...R.neuePerson(1), abende: [e1, e1, null, { tag: 'x' }, { ...e1, tag: '2027-01-14', befinden: 'super', training: 7, schlafH: -1, text: 5 }] }] })).alles.personen[0].abende;
pruefe('Kaputte Einträge fliegen raus oder werden bereinigt', kap.length === 2 && kap[0].befinden === null && kap[0].training === null && kap[0].schlafH === null && kap[0].text === '');
pruefe('Alte Daten ohne Rückblick bleiben lesbar', (r => Array.isArray(r.alles.personen[0].abende) && !r.meldung && r.alles.personen[0].stand)(R.lesen(JSON.stringify({ v: 2, aktiv: 1, personen: [{ id: 1, name: '', getraenke: [], stand: stand() }] }))));
let lfd = 0; const ea = (gkg, befinden, x = {}) => ({ ...e1, tag: `2026-10-${String(++lfd).padStart(2, '0')}`, g: gkg * 75, gkg, befinden, ...x });
const viel = [ea(1.07, 'matt'), ea(1.2, 'uebel'), ea(1.0, 'matt'), ea(0.9, 'gut')], wenig = [ea(0.27, 'gut'), ea(0.27, 'gut'), ea(0, 'matt'), ea(0, 'gut')];
pruefe('Vergleich: 3 von 4 nach viel, sonst 1 von 4', (v => v.ab === 3 && v.schlecht === 3 && v.n === 4 && v.rest.schlecht === 1 && v.rest.n === 4)(R.vergleich([...viel, ...wenig])));
pruefe('Kein Satz bei zu wenigen Abenden oder wenn es danach gut ging', R.vergleich(viel.slice(0, 2)) === null && R.vergleich([ea(1, 'gut'), ea(1, 'gut'), ea(1, 'gut'), ea(1, 'matt')]) === null && R.vergleich([...viel, ea(0, 'matt'), ea(0, 'matt'), ea(0, 'matt')]) === null);
pruefe('Beim Planen nur Warnung, nie Entwarnung', (x => x.schlecht === 3 && x.n === 4)(R.erfahrung(viel, 1.07)) && R.erfahrung(viel, 0.27) === null && R.erfahrung([ea(1, 'gut'), ea(1, 'gut'), ea(1, 'gut')], 1) === null && R.erfahrung(viel, 0) === null);
pruefe('Gruppen zählen nur Beantwortetes', (g => g.length === 2 && g[0].stufe === 0 && g[1].n === 2 && g[1].befragt === 1 && g[1].trainiert === 1 && g[1].geplant === 0)(R.gruppen([ea(0, 'gut'), ea(1, null, { training: 'aus' }), ea(1, 'matt', { training: 'egal' })])));
pruefe('Nach dem Training wird ab 1 h und höchstens 7 Tage gefragt', !R.offenesTraining([e1], D(16, 17, 30)) && R.offenesTraining([e1], D(16, 18)) === e1 && !R.offenesTraining([e1], D(23, 18)) && !R.offenesTraining([{ ...e1, training: 'egal' }], D(16, 19)) && !R.offenesTraining([], D(16, 19)));

aus('--- Abende sauber trennen');
const text = l => l.map(a => `${a.tag.slice(8)} ${a.text}`).join(', '), am = x => abend({ laeuft: true, beginn: D(15, 20), drinks: bn(3, 15), ...x });
const fertig = R.aktuell({ ...am({ morgen: mg() }), plan: { schlaf: D(15, 23, 30), training: D(16, 8), ziel: 'normal' } }, D(16, 10, 30)), da = R.merkeAbend([], am({ morgen: mg() }), D(16, 9));
pruefe('Nach dem Training am Morgen wird nicht noch einmal nach gestern gefragt', !fertig.laeuft && R.phase(fertig, D(16, 10, 30), da) === 'vorher' && R.zuFrueh(fertig, D(16, 10, 30), da) && R.phase(fertig, D(16, 10, 30), []) === 'morgen' && !R.zuFrueh(fertig, D(16, 10, 30), []));
pruefe('Am nächsten Morgen wird wieder gefragt', R.phase(fertig, D(17, 9), da) === 'morgen' && !R.zuFrueh(fertig, D(17, 9), da));
pruefe('Zwei Abende am selben Kalendertag bleiben beide stehen', text(R.merkeAbend(da, abend({ laeuft: true, beginn: D(15, 23, 50), drinks: bn(1, 15, 23) }), D(15, 23, 55))) === '15 3 × Bier, 15 1 × Bier');
pruefe('Andere Schlafenszeit über den Mittag hinweg: ein Abend bleibt ein Eintrag', (l => l.length === 1 && l[0].tag === '2027-01-16')(R.merkeAbend(da, am({ plan: { schlaf: D(16, 13), training: D(17, 8), ziel: 'normal' } }), D(16, 9))));
const alt15 = da.map(({ von, ...a }) => a);
pruefe('Einträge im alten Format werden erkannt und ersetzt', (l => l.length === 1 && l[0].von === D(15, 20) && l[0].g === 40)(R.merkeAbend(alt15, am({ drinks: bn(2, 15) }), D(16, 9))));
pruefe('Gelöschter erster Abend: seine Getränke wandern nicht in den zweiten', text(R.merkeAbend([], so, D(16, 22))) === '16 2 × Bier');
pruefe('g/kg im Rückblick wird nicht auf eine Schwelle hochgerundet', R.merkeAbend([], am({ profil: { alter: 25, kg: 70.625, sex: 'm' } }), D(16, 9))[0].gkg === 0.849);
const v1 = am({ morgen: mg(), plan: { schlaf: D(15, 23, 30), training: D(16, 13), ziel: 'normal' } }), v2 = R.weiter(v1, D(16, 13, 30));
R.eintragen(v2, { ...B, t: D(16, 13, 30) }, { plan: v1.plan, morgen: v1.morgen, seit: v1.seit ?? null });
const v3 = R.lesen(JSON.stringify({ v: 2, aktiv: 1, personen: [{ ...R.neuePerson(1), stand: v2 }] })).alles.personen[0].stand, ez = R.zurueck(v3);
pruefe('Rückgängig stellt auch Trainingszeit und Antworten wieder her', v2.plan.training > D(17, 0) && v2.morgen === null && v2.drinks.length === 4 && !!ez.davor && v3.plan.training === D(16, 13) && v3.morgen.befinden === 'matt' && v3.seit === undefined && v3.drinks.length === 3, JSON.stringify([v2.morgen, v3.plan, v3.morgen, v3.seit]));
const nn = am({ drinks: [], morgen: mg({ nichts: true }) }); R.nachtragen(nn, B, [D(15, 21), D(15, 22)]); const nn1 = nn.morgen.nichts; R.zurueck(nn); const nn2 = nn.morgen.nichts; R.eintragen(nn, { ...B, t: D(15, 21) });
pruefe('Rückgängig stellt „Nichts getrunken“ wieder her', !nn1 && nn2 && !nn.morgen.nichts && R.zurueck(nn) && nn.morgen.nichts === true);
pruefe('Kaputtes „davor“ wird verworfen, der Eintrag bleibt rücknehmbar', (s => s.verlauf.length === 1 && !('davor' in s.verlauf[0]) && R.zurueck(s) && s.drinks.length === 3)(R.lesen(JSON.stringify({ v: 2, aktiv: 1, personen: [{ ...R.neuePerson(1), stand: { ...v2, verlauf: [{ ...v2.verlauf.at(-1), davor: { plan: { schlaf: 5 }, morgen: 7, seit: 'x' } }] } }] })).alles.personen[0].stand));
const startet = (x, t = D(15, 9)) => { const s = am({ drinks: [], ...x }); R.pruefeLauf(s, t); return s.laeuft; };
pruefe('Versehentlicher Tipp am Vormittag sperrt den Tag nicht', !startet({}) && startet({ limit: 60 }) && startet({ drinks: bn(1, 15) }) && startet({ morgen: mg({ nichts: true }) }) && startet({}, D(16, 9)) && startet({ laeuft: false, drinks: bn(1, 15) }));
pruefe('Zurückgenommener Abend verschwindet aus dem Rückblick', R.merkeAbend(da, abend({ beginn: D(15, 20) }), D(15, 21)).length === 0 && R.merkeAbend(da, abend({ beginn: D(16, 9) }), D(16, 9)).length === 1);
pruefe('Angezeigte g/kg werden abgerundet', R.proKg(0.8496) === '0,84 g/kg' && R.proKg(0.85) === '0,85 g/kg' && R.proKg(0.5) === '0,50 g/kg' && R.proKg(0.29) === '0,29 g/kg' && R.proKg(1.15) === '1,15 g/kg');
pruefe('Einheiten hinter der Zahl stören nicht', R.zahl('75 kg') === 75 && R.zahl('75kg') === 75 && R.zahl('4,9 %') === 4.9 && R.zahl('330 ml') === 330 && R.zahl('5 Vol.-%') === 5 && R.zahl('25 Jahre') === 25 && [ 'kg', '%', '', '0,5 l', '7 5 kg', '75 kgg', '5 % 5' ].every(x => Number.isNaN(R.zahl(x))));

aus('--- Silvester und Jahreswechsel');
// Der ganze Abend läuft an Silvester genauso ab wie an einem normalen Abend: gleiche Ansichten, Zeiten und Ergebnisse, nur verschoben
const ganzeNacht = (j, m, t, mitVorschlag = true) => {
  const Z = (tag, h, min = 0) => lok(j, m, t + tag, h, min), null0 = Z(0, 0), weg = x => JSON.stringify(x, (k, v) => typeof v === 'number' && v > 1.5e12 ? (v - null0) / 60e3 : k === 'tag' ? Math.round((new Date(`${v}T00:00`).getTime() - null0) / 864e5) : v);
  const liste = [], p = m75, kopf = { ...na, profil: { alter: 25, ...p }, limit: null, limitText: '', vorhaben: [], verlauf: [], morgen: null, drinks: [], laeuft: false };
  for (const [sh, sm] of [[22, 30], [23, 30], [24, 0], [24, 30], [27, 0], [28, 30], [30, 0]]) for (const th of [32, 36, 41]) {
    if (th <= sh + 1) continue;
    const plan = { schlaf: Z(0, sh, sm), training: Z(0, th), ziel: 'normal' };
    const zeiten = [20, 22, 23.98, 24, 25.5, 27.9].filter(h => h < sh + 1).map(h => Z(0, Math.floor(h), Math.round(h % 1 * 60)));
    const voll = { ...kopf, plan, laeuft: true, beginn: Z(0, 20), limit: 80, drinks: zeiten.map((t, i) => ({ id: i + 1, ...B, t })) };
    for (let h = 12; h <= 60; h += 0.5) {
      const jetzt = Z(0, Math.floor(h), h % 1 * 60), l = { ...voll, drinks: voll.drinks.filter(d => d.t <= jetzt) }, fertig = { ...l, morgen: { nichts: false, schlaf: plan.schlaf, auf: plan.schlaf + 5 * H, befinden: 'matt' } };
      for (const s of [{ ...kopf, plan, beginn: jetzt }, { ...kopf, plan, beginn: jetzt, vorhaben: [B, W] }, ...(l.drinks.length ? [l, fertig] : [])]) {
        const abende = R.merkeAbend([], s, jetzt);
        liste.push(weg([sh, th, h, R.phase(s, jetzt, abende), R.zuFrueh(s, jetzt, abende), ...(mitVorschlag ? [R.aktuell(s, jetzt), R.weiter(s, jetzt), R.vorschlag(jetzt, plan)] : []), R.alsNacht(s, jetzt).plan, R.zeitwahl(jetzt, plan, s.laeuft).training, R.pruefeZeiten(plan, jetzt, s.laeuft),
          R.lage(s.drinks, p, plan), R.empfehlung(s, jetzt), abende, R.offenesTraining(abende, jetzt), R.planGetraenke([B, B, B], plan, jetzt),
          ['20:15', '23:59', '00:00', '01:30', '08:00', '11:30'].map(x => R.abendZeit(x, plan.schlaf)), R.pruefeNachtrag({ anzahl: '3', von: '21:00', bis: '01:00' }, plan.schlaf, jetzt), R.pruefeSchlaf({ ein: '00:15', auf: '08:30' }, plan.schlaf, jetzt, s.drinks)]));
      }
    }
  }
  return liste;
};
// Einziger Unterschied: An Silvester ist die vorgeschlagene Schlafenszeit später, das prüfen die Fälle weiter unten
const normal = ganzeNacht(2027, 0, 14, false), silvester = ganzeNacht(2026, 11, 31, false), anders = silvester.filter((x, i) => x !== normal[i]);
pruefe('31.12. auf 1.1. rechnet wie jede andere Nacht', normal.length === silvester.length && normal.length > 3000 && !anders.length, anders.length ? `${anders.length} anders: ${anders[0].slice(0, 300)}` : `${normal.length} Situationen`);
pruefe('Auch 30.12., 1.1. und das nächste Jahr', [[2026, 11, 30], [2027, 0, 1], [2027, 11, 31]].every(d => ganzeNacht(...d, false).every((x, i) => x === normal[i])));
pruefe('Die Vorschläge für den nächsten Abend stimmen auch an anderen Tagen und Monatsgrenzen', (voll => [[2026, 11, 28], [2027, 0, 2], [2027, 0, 31], [2028, 1, 28]].every(d => ganzeNacht(...d).every((x, i) => x === voll[i])))(ganzeNacht(2027, 0, 14)));
const sv = (tag, h, min = 0) => lok(2026, 11, tag, h, min);
const bett = (jetzt, schlaf, laeuft = false) => R.zeitwahl(jetzt, { schlaf, training: schlaf + 13 * H, ziel: 'normal' }, laeuft).schlaf.map(x => R.alsLokal(x.ms).slice(11)).join(' ');
pruefe('An Silvester beginnen die Schlafenszeiten nach Mitternacht', bett(sv(31, 18), sv(31, 23, 30)) === '00:30 01:30 02:30 03:30' && bett(sv(31, 18), sv(32, 3, 30)) === '00:30 01:30 02:30 03:30' && bett(sv(32, 10), sv(32, 3, 30), true) === '00:30 01:30 02:30 03:30', bett(sv(31, 18), sv(31, 23, 30)));
pruefe('An anderen Abenden bleiben sie wie bisher', [[30, 18], [32, 18], [29, 9]].every(([t, h]) => bett(sv(t, h), sv(t, 23, 30)) === '22:30 23:30 00:30 01:30') && bett(sv(30, 10), sv(29, 23, 30), true) === '22:30 23:30 00:30 01:30');
pruefe('Wird es später, rücken die Schlafenszeiten nach', bett(D(16, 0, 45), D(16, 1, 45)) === '01:30 02:30 03:30 04:30' && bett(D(15, 23, 45), D(15, 23, 30), true) === '23:30 00:30 01:30 02:30' && bett(D(16, 2, 45), D(15, 23, 30), true) === '01:30 02:30 03:30 04:30' && bett(D(16, 2), D(16, 3)) === '02:30 03:30 04:30', [bett(D(16, 0, 45), D(16, 1, 45)), bett(D(15, 23, 45), D(15, 23, 30), true), bett(D(16, 2, 45), D(15, 23, 30), true), bett(D(16, 2), D(16, 3))].join(' | '));
pruefe('Tippen auf eine Schlafenszeit verschiebt die Auswahl nicht', [sv(31, 18), sv(31, 23, 40), D(15, 18), D(15, 23, 40), D(16, 1)].every(j => [false, true].every(l => { const v = R.vorschlag(j, null), a = R.zeitwahl(j, v, l).schlaf; return a.length >= 3 && a.every(o => o.ms < j || JSON.stringify(R.zeitwahl(j, { ...v, schlaf: o.ms }, l).schlaf) === JSON.stringify(a)); })));
const wann = (jetzt, s, t) => (v => R.alsLokal(v.schlaf).slice(5) + ' ' + R.alsLokal(v.training).slice(5))(R.vorschlag(jetzt, s ? { schlaf: s, training: t } : null));
pruefe('An Silvester wird 01:30 vorgeschlagen, spätere Gewohnheiten bleiben', wann(sv(31, 18)) === '01-01T01:30 01-01T17:00' && wann(sv(31, 10), sv(30, 22, 30), sv(31, 8)) === '01-01T01:30 01-01T08:00' && wann(sv(31, 10), sv(31, 2, 15), sv(31, 17)) === '01-01T02:15 01-01T17:00' && wann(sv(32, 3)) === '01-01T04:00 01-01T17:00', [wann(sv(31, 18)), wann(sv(31, 10), sv(30, 22, 30), sv(31, 8)), wann(sv(31, 10), sv(31, 2, 15), sv(31, 17)), wann(sv(32, 3))].join(' | '));
pruefe('Die Silvesternacht wird nicht zur Gewohnheit', wann(sv(32, 12), sv(32, 3, 30), sv(32, 18)) === '01-01T23:30 01-02T18:00' && wann(sv(30, 12), sv(30, 0, 30), sv(30, 17)) === '12-31T00:30 12-31T17:00', wann(sv(32, 12), sv(32, 3, 30), sv(32, 18)));
const lang = (h, tag = 32) => R.phase({ ...na, limit: 80, laeuft: false, plan: { schlaf: sv(tag, 4), training: sv(tag, 17), ziel: 'normal' } }, sv(31, h));
pruefe('Lange Nacht geplant: ab 19 Uhr öffnet „Eintragen“', lang(18) === 'vorher' && lang(19) === 'abend' && lang(22) === 'abend' && lang(25) === 'abend');
const sekt = [21, 24.05, 25.5].map((h, i) => ({ id: i + 1, art: 'eigenes', name: 'Sekt', ml: 100, vol: 11.5, t: sv(31, Math.floor(h), Math.round(h % 1 * 60)) }));
const se = R.merkeAbend([{ tag: '2027-01-02', g: 20, gkg: 0.2, letzte: null }, { tag: '2026-12-26', g: 20, gkg: 0.2, letzte: null }], { ...na, laeuft: true, beginn: sv(31, 21), drinks: sekt, plan: { schlaf: sv(32, 3), training: sv(32, 17), ziel: 'normal' } }, sv(32, 11));
pruefe('Silvester steht im Rückblick am 31.12. und in der richtigen Reihenfolge', se.map(a => a.tag).join() === '2026-12-26,2026-12-31,2027-01-02' && se[1].text === '3 × Sekt' && nah(se[1].g, 27.6, 1e-9), JSON.stringify(se.map(a => [a.tag, a.text])));

aus(`\n${gut} bestanden, ${schlecht} fehlgeschlagen`);
if (schlecht) throw new Error('Tests fehlgeschlagen');
