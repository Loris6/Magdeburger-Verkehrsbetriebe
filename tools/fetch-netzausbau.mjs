#!/usr/bin/env node
/* MVB-Netzausbau – alle Inhalte von mvbnetzausbau.de sichern
 * Die Seite „Netzausbau“ (netzausbau.html) zeigt ALLES von mvbnetzausbau.de auf unserer eigenen Webseite:
 * Startseite, Projekt, Bauabschnitte, Häufige Fragen, Bilder, Liniennetz 2020+ und jedes Bautagebuch.
 * mvbnetzausbau.de hat keine offene Schnittstelle (wp-json ist gesperrt) → wir lesen die HTML-Seiten,
 * die in der Sitemap stehen, und schneiden jeweils den Inhaltsbereich („entry-content“) heraus.
 * Ergebnis: data/netzausbau.json
 *
 * Aufruf: node tools/fetch-netzausbau.mjs
 */
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEITE = 'https://www.mvbnetzausbau.de';

// Text ohne HTML-Zeichen (für Titel und Auszüge).
const nurText = (html) => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#8211;/g, '–').replace(/&#8217;/g, '’')
  .replace(/&#8220;|&#8222;|&#8221;/g, '"').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#\d+;/g, '').replace(/\s+/g, ' ').trim();

// Kurzname aus einer Adresse: letztes Stück des Pfads, nur a–z, 0–9 und Bindestrich (Emojis fallen weg).
// Genau so rechnet auch assets/js/grundlagen.js (netzausbauKurzname).
const kurznameAus = (adresse) => {
  const teile = new URL(adresse, SEITE).pathname.split('/').filter(Boolean);
  let letztes = teile.length ? teile[teile.length - 1] : 'start';
  try { letztes = decodeURIComponent(letztes); } catch (fehler) { /* bleibt, wie es ist */ }
  return letztes.toLowerCase().replace(/[^a-z0-9-]+/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'start';
};

// Eine Adresse laden (mit einem zweiten Versuch, falls es einmal hakt).
async function hole(adresse) {
  for (let versuch = 1; versuch <= 2; versuch++) {
    try {
      const antwort = await fetch(adresse, { headers: { 'User-Agent': 'mvb-website-content-snapshot' } });
      if (antwort.ok) return await antwort.text();
      throw new Error(adresse + ' → ' + antwort.status);
    } catch (fehler) {
      if (versuch === 2) throw fehler;
    }
  }
}

// Ein <div> samt Inhalt herausschneiden, das an der Stelle „start“ beginnt (Verschachtelung mitzählen).
function ganzesDiv(html, start) {
  const muster = /<\/?div\b[^>]*>/g;
  muster.lastIndex = start;
  let tiefe = 0;
  let treffer;
  while ((treffer = muster.exec(html))) {
    tiefe += treffer[0][1] === '/' ? -1 : 1;
    if (tiefe === 0) {
      const auf = html.indexOf('>', start) + 1;
      return html.slice(auf, treffer.index);
    }
  }
  return '';
}

// Inhaltsbereich einer Seite: das erste „entry-content“-Div.
function inhaltVon(html) {
  const stelle = html.search(/<div class="entry-content[^"]*"/);
  return stelle < 0 ? '' : ganzesDiv(html, stelle)
    // Lesezeit-Hinweis und WordPress-Weiterleitungen braucht hier niemand.
    .replace(/<div class="wptk-reading-time[\s\S]*?<\/div>/g, '')
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<style[\s\S]*?<\/style>/g, '');
}

// Sitemap lesen → Liste von Adressen.
async function sitemap(name) {
  const xml = await hole(`${SEITE}/wp-sitemap-${name}.xml`);
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((treffer) => treffer[1]);
}

// Höchstens 4 Abrufe gleichzeitig, damit wir mvbnetzausbau.de nicht überlasten.
async function nacheinander(liste, arbeit) {
  const ergebnisse = [];
  let naechster = 0;
  async function helfer() {
    while (naechster < liste.length) {
      const nummer = naechster++;
      try { ergebnisse[nummer] = await arbeit(liste[nummer]); } catch (fehler) { console.warn(fehler.message); }
    }
  }
  await Promise.all([helfer(), helfer(), helfer(), helfer()]);
  return ergebnisse.filter(Boolean);
}

// ---- Seiten ----
const AUSLASSEN = new Set(['datenschutzerklaerung', 'impressum', 'newsletter']);   // gibt es bei uns schon (bzw. Anmeldung nur dort)
const seitenAdressen = await sitemap('posts-page-1');
const seiten = {};
for (const seite of await nacheinander(seitenAdressen, async (adresse) => {
  const kurzname = kurznameAus(adresse);
  if (AUSLASSEN.has(kurzname)) return null;
  const html = await hole(adresse);
  const titel = nurText((html.match(/<h1[^>]*class="[^"]*page_head_title[^"]*"[^>]*>([\s\S]*?)<\/h1>/) || html.match(/<title>([\s\S]*?)<\/title>/) || [])[1])
    .replace(/^MVB-Netzausbau ›\s*/, '');
  const teile = new URL(adresse).pathname.split('/').filter(Boolean);
  return { kurzname, titel, eltern: teile.length > 1 ? kurznameAus('/' + teile.slice(0, -1).join('/') + '/') : '', html: inhaltVon(html) };
})) {
  seiten[seite.kurzname] = seite;
}
// Bauabschnitte: Auf der Übersichtsseite steht zu jedem Abschnitt der Stand („Im Bau“, „Fertiggestellt“)
// und ein kurzer Text. Beides kommt an die Seite des Abschnitts (für die Kacheln auf netzausbau.html).
if (seiten.bauabschnitte) {
  for (const stueck of seiten.bauabschnitte.html.split(/<h3[^>]*>/).slice(1)) {
    const ziel = (stueck.match(/href="([^"]*\/bauabschnitte\/[^"]+)"/) || [])[1];
    if (!ziel || !seiten[kurznameAus(ziel)]) continue;
    const abschnitt = seiten[kurznameAus(ziel)];
    abschnitt.stand = nurText((stueck.match(/<li[^>]*>([\s\S]*?)<\/li>/) || [])[1]);
    abschnitt.kurztext = nurText((stueck.match(/<p[^>]*>([\s\S]*?)<\/p>/) || [])[1]);
    abschnitt.ueberschrift = nurText(stueck.slice(0, stueck.indexOf('</h3>')));
  }
}
// Die Startseite heißt bei uns „start“ und bekommt einen schöneren Titel.
if (seiten.start) seiten.start.titel = '2. Nord-Süd-Verbindung der Straßenbahn';

// ---- Bautagebuch (Beiträge) ----
const beitragsAdressen = await sitemap('posts-post-1');
const beitraege = await nacheinander(beitragsAdressen, async (adresse) => {
  const html = await hole(adresse);
  const artikel = html.slice(Math.max(0, html.indexOf('<article')));
  const titel = nurText((artikel.match(/<h1 class="entry-title"[^>]*>([\s\S]*?)<\/h1>/) || [])[1]);
  const inhalt = inhaltVon(artikel);
  // Datum steckt in der Adresse: /2026/12/04/…
  const datum = (adresse.match(/\/(\d{4})\/(\d{2})\/(\d{2})\//) || []).slice(1, 4).join('-');
  const bild = (inhalt.match(/<img[^>]+src="([^"]+)"/) || [])[1] || '';
  return { kurzname: kurznameAus(adresse), titel, datum, bild: bild.replace(/([^:])\/\//g, '$1/'), auszug: nurText(inhalt).slice(0, 220), html: inhalt };
});
beitraege.sort((a, b) => b.datum.localeCompare(a.datum));

// Doppelte Schrägstriche in Bildadressen („…de//files/…“) glätten.
const glatt = (html) => html.replace(/mvbnetzausbau\.de\/\/+/g, 'mvbnetzausbau.de/');
Object.values(seiten).forEach((seite) => { seite.html = glatt(seite.html); });
beitraege.forEach((beitrag) => { beitrag.html = glatt(beitrag.html); });

await writeFile(join(WURZEL, 'data/netzausbau.json'), JSON.stringify({ erstellt: new Date().toISOString(), quelle: SEITE, seiten, beitraege }));
console.log('Netzausbau:', Object.keys(seiten).length, 'Seiten,', beitraege.length, 'Bautagebuch-Beiträge');
