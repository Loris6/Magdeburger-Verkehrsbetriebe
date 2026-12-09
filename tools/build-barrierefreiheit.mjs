#!/usr/bin/env node
/* MVB – Barrierefreiheit der Haltestellen aus OpenStreetMap berechnen
 *
 * Liest data/liniennetz.json, fragt bei OpenStreetMap (Overpass) alle Bahnsteige
 * und Bushaltestellen in Magdeburg ab und schreibt data/barrierefreiheit.json:
 *   { erstellt, quelle, haltestellen: { "<suchform des namens>": "beide" | "bahn" | "bus" | "keine" } }
 *
 * Dieselbe Rechnung steht im Browser in assets/js/liniennetz.js (Abschnitt 5),
 * falls diese Datei einmal fehlt.
 * Aufruf: node tools/build-barrierefreiheit.mjs   (läuft per GitHub Action jeden Montag)
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ABFRAGE = '[out:json][timeout:90];(node["public_transport"="platform"](52.03,11.48,52.23,11.79);node["highway"="bus_stop"](52.03,11.48,52.23,11.79);node["railway"="tram_stop"](52.03,11.48,52.23,11.79);way["public_transport"="platform"](52.03,11.48,52.23,11.79););out center tags;';

// Gleiche Hilfsfunktionen wie in grundlagen.js / liniennetz.js.
const suchform = (text) => String(text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss')
  .replace(/str\.(?=\s|$)/g, 'strasse').replace(/[^a-z0-9]+/g, ' ').trim();
const grundname = (name) => String(name).replace(/\s*\((Tram|Bus|Tram\/Bus|Ersatzhalt|Straßenbahn)\)\s*$/i, '').trim();
function meter(b1, l1, b2, l2) {
  const r = 6371000, rad = Math.PI / 180;
  const a = Math.sin((b2 - b1) * rad / 2) ** 2 + Math.cos(b1 * rad) * Math.cos(b2 * rad) * Math.sin((l2 - l1) * rad / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

const netz = JSON.parse(await readFile(join(ROOT, 'data', 'liniennetz.json'), 'utf8'));
let antwort = null;
for (const server of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
  try {
    const r = await fetch(server, { method: 'POST', body: 'data=' + encodeURIComponent(ABFRAGE), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'mvb-website-barrierefreiheit' } });
    if (r.ok) { antwort = await r.json(); break; }
  } catch (e) { /* nächster Server */ }
}
if (!antwort) { console.error('OpenStreetMap nicht erreichbar – Datei bleibt unverändert.'); process.exit(0); }

const punkte = antwort.elements.map((e) => {
  const t = e.tags || {};
  const bahn = t.tram === 'yes' || t.railway === 'tram_stop' || t.railway === 'platform';
  const bus = t.bus === 'yes' || t.highway === 'bus_stop';
  return { breite: e.lat ?? e.center?.lat, laenge: e.lon ?? e.center?.lon, bahn: bahn || !bus, bus: bus || !bahn, rollstuhl: t.wheelchair || '' };
}).filter((p) => p.breite && p.rollstuhl);

// Welche Linien halten wo? Haltestellen gleichen Namens zusammenfassen.
const gruppen = {};
const art = {};
for (const linie of netz.linien) for (const v of linie.varianten) for (const id of v.haltestellen) {
  (art[id] ||= new Set()).add(linie.verkehrsmittel === 'strassenbahn' ? 'bahn' : 'bus');
}
for (const [id, h] of Object.entries(netz.haltestellen)) {
  const g = (gruppen[suchform(grundname(h.name))] ||= { orte: [], bahn: false, bus: false });
  g.orte.push(h);
  for (const a of art[id] || []) g[a] = true;
}
const haltestellen = {};
for (const [schluessel, g] of Object.entries(gruppen)) {
  const nah = punkte.filter((p) => g.orte.some((o) => meter(o.breitengrad, o.laengengrad, p.breite, p.laenge) < 80));
  const frei = (a) => { const ps = nah.filter((p) => p[a]); const ja = ps.filter((p) => p.rollstuhl === 'yes').length; return ja > 0 && ja >= ps.length - ja; };
  const bahn = g.bahn && frei('bahn'); const bus = g.bus && frei('bus');
  haltestellen[schluessel] = bahn && bus ? 'beide' : bahn ? 'bahn' : bus ? 'bus' : 'keine';
}
await writeFile(join(ROOT, 'data', 'barrierefreiheit.json'), JSON.stringify({ erstellt: new Date().toISOString(), quelle: 'OpenStreetMap (wheelchair)', haltestellen }));
const zaehlen = (w) => Object.values(haltestellen).filter((x) => x === w).length;
console.log('Gesichert:', Object.keys(haltestellen).length, 'Haltestellen – beide', zaehlen('beide'), '· bahn', zaehlen('bahn'), '· bus', zaehlen('bus'), '· keine', zaehlen('keine'));
