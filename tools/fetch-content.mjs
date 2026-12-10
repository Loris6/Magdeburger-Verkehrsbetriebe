#!/usr/bin/env node
/* MVB – Stand der echten MVB-Seite sichern (Neuigkeiten, Baustellen, Stellen)
 * Die Webseite lädt alles live von mvbnet.de. Diese Datei ist der Ersatz, falls die Schnittstelle
 * einmal nicht erreichbar ist. Läuft automatisch per GitHub Action (.github/workflows/daten.yml).
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WP = 'https://www.mvbnet.de/wp-json/wp/v2';
const strip = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#8211;/g, '–').replace(/&#8220;|&#8222;|&#8221;/g, '"').replace(/&amp;/g, '&').replace(/&#\d+;/g, '').replace(/\s+/g, ' ').trim();
const get = async (url) => { const r = await fetch(url, { headers: { 'User-Agent': 'mvb-website-content-snapshot' } }); if (!r.ok) throw new Error(url + ' → ' + r.status); return r.json(); };

const posts = await get(`${WP}/posts?per_page=40&_embed=wp:featuredmedia`);
const out = posts.map((p) => {
  const m = p._embedded && p._embedded['wp:featuredmedia'] && p._embedded['wp:featuredmedia'][0];
  return {
    nummer: p.id, kurzname: p.slug, datum: p.date, link: p.link, titel: strip(p.title.rendered),
    auszug: strip(p.excerpt.rendered).replace(/\s*\[…\]/, ' …'), html: p.content.rendered, text: strip(p.content.rendered),
    bild: (m && m.source_url) || '', kategorien: p.categories || []
  };
});
// Stellenangebote (einfach aufbereitet, die Seite liest sonst die Originalseite)
const jobs = [];
for (const [slug, kind] of [['stellenangebote', 'Stellenangebot'], ['ausbildung', 'Ausbildung']]) {
  try {
    const page = (await get(`${WP}/pages?slug=${slug}&_fields=content`))[0];
    const html = page ? page.content.rendered : '';
    // jedes Panel: Überschrift (h5) + Inhalt (panel-body)
    for (const chunk of html.split(/<div class="panel panel-default[^"]*">/).slice(1)) {
      const title = strip((chunk.match(/<h5[^>]*>([\s\S]*?)<\/h5>/) || [])[1] || '');
      const bi = chunk.indexOf('panel-body');
      if (!title || bi < 0) continue;
      let body = chunk.slice(chunk.indexOf('>', bi) + 1).replace(/(<\/div>\s*){2,}\s*$/, '');
      body = body.replace(/<a[^>]*>[\s\S]*?(?:Onlinebewerbung|bewerben)[\s\S]*?<\/a>/gi, '');
      const text = strip(body);
      jobs.push({ kurzname: title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80), titel: title, art: kind, html: body, text, ansprechperson: '', telefon: (text.match(/(0391[\s/\-]*[\d\s\-]{4,14}\d)/) || [''])[0], email: (body.match(/[\w.\-]+@mvbnet\.de/) || [''])[0] });
    }
  } catch (e) { console.warn(e.message); }
}
// Alle Seiten von mvbnet.de (Zukunftsprojekte, Service, Fahrkarten, Rechtliches …).
// Sie werden auf seite.html?id=<kurzname> angezeigt – ohne Verweis auf die offizielle Seite.
const AUSLASSEN = new Set(['start', 'test', 'fahrplanauskunft-test', 'fahrplanauskunft-testbereich', 'fahrplanauskunft-insa', 'fahrplanauskunft',
  'netz-fahrplaene-test', 'buslinie-45-2', 'ubahn_hassel', 'neue-seite-unternehmen', 'instagram', 'umfrage-flexity', 'onlinebewerbung',
  'bewerbung', 'anfrage-formular', 'stellenangebote', 'ausbildung', 'karriere', 'verkehrsmeldungen', 'baustellen', 'aktuelles']);
const seiten = {};
for (const nummer of [1, 2, 3]) {
  let liste = [];
  try { liste = await get(`${WP}/pages?per_page=100&page=${nummer}&_fields=id,slug,title,parent,link,content,modified`); } catch (e) { break; }
  for (const seite of liste) {
    if (AUSLASSEN.has(seite.slug)) continue;
    const html = seite.content.rendered || '';
    // Gibt es denselben Kurznamen doppelt, die längere (vollständigere) Seite behalten.
    if (seiten[seite.slug] && seiten[seite.slug].html.length >= html.length) continue;
    seiten[seite.slug] = { nummer: seite.id, kurzname: seite.slug, titel: strip(seite.title.rendered), elternNummer: seite.parent,
      pfad: seite.link.replace('https://www.mvbnet.de', ''), geaendert: seite.modified, html };
  }
  if (liste.length < 100) break;
}
// Eltern-Kurznamen eintragen (für die Brotkrumen).
const nachNummer = {};
Object.values(seiten).forEach((seite) => { nachNummer[seite.nummer] = seite.kurzname; });
Object.values(seiten).forEach((seite) => { seite.eltern = nachNummer[seite.elternNummer] || ''; delete seite.elternNummer; });

// Bildquellen: Wer hat die Bilder gemacht? Steht bei mvbnet.de in der Bildunterschrift der Mediathek
// („Copyright Peter Gercke“, „Foto: Andreas Lander“). Die Webseite zeigt das im ©-Kasten unten rechts am Bild.
// Schlüssel = Pfad unter /files/ ohne Größenangabe („-1200x400“, „-scaled“) und ohne Endung – genauso rechnet grundlagen.js.
const bildSchluessel = (adresse) => { const m = String(adresse || '').match(/\/files\/(.+?)(?:-\d+x\d+)?(?:-scaled)?(?:-\d+x\d+)?\.(?:jpe?g|png|gif|webp)/i); return m ? m[1].toLowerCase() : ''; };
const urheberAusText = (text) => {
  const t = strip(text);
  const copyright = t.match(/(?:©|\(c\)|Copyrig\w*)\s*:?\s*(?:by\s+)?([A-ZÄÖÜ][\wÄÖÜäöüß.\-]+(?:\s+[A-ZÄÖÜ][\wÄÖÜäöüß.\-]+){0,3})/);
  if (copyright) return copyright[1].replace(/[.\-]+$/, '');
  const foto = t.match(/(?:Fotos?|Bild)\s*:\s*([A-ZÄÖÜ][a-zäöüß.\-]+(?:\s+[A-ZÄÖÜ][a-zäöüß.\-]+){1,2}(?:\s*\/\s*[A-ZÄÖÜ][\wäöüß.\-]+(?:\s+[A-ZÄÖÜ][\wäöüß.\-]+){0,2})?)/);
  return foto ? foto[1].replace(/[.\-]+$/, '') : '';
};
const benutzteBilder = new Set();
for (const text of [...out.map((m) => m.html + ' ' + m.bild), ...Object.values(seiten).map((s) => s.html), ...jobs.map((j) => j.html)]) {
  for (const treffer of text.matchAll(/\/files\/[^"' )\s]+?\.(?:jpe?g|png|gif|webp)/gi)) benutzteBilder.add(bildSchluessel(treffer[0]));
}
const bildquellen = {};
for (let nummer = 1; nummer <= 60; nummer++) {
  let liste = [];
  try { liste = await get(`${WP}/media?per_page=100&page=${nummer}&media_type=image&_fields=source_url,caption,description,alt_text,title`); } catch (e) { break; }
  for (const bild of liste) {
    const schluessel = bildSchluessel(bild.source_url);
    if (!benutzteBilder.has(schluessel)) continue;
    // Die Beschreibung enthält die ganze Bildunterschrift (caption ist nur ein gekürzter Auszug).
    const urheber = urheberAusText(bild.description && bild.description.rendered) || urheberAusText(bild.alt_text) ||
      urheberAusText(bild.caption && bild.caption.rendered) || urheberAusText(bild.title && bild.title.rendered);
    if (urheber) bildquellen[schluessel] = urheber;
  }
  if (liste.length < 100) break;
}

await mkdir(join(ROOT, 'data'), { recursive: true });
await writeFile(join(ROOT, 'data', 'bildquellen.json'), JSON.stringify({ erstellt: new Date().toISOString(), quelle: 'mvbnet.de', bilder: bildquellen }));
console.log('Gesichert:', Object.keys(bildquellen).length, 'Bildquellen von', benutzteBilder.size, 'Bildern');
await writeFile(join(ROOT, 'data', 'seiten.json'), JSON.stringify({ erstellt: new Date().toISOString(), quelle: 'mvbnet.de', seiten: Object.values(seiten) }));
console.log('Gesichert:', Object.keys(seiten).length, 'Seiten');
await writeFile(join(ROOT, 'data', 'neuigkeiten.json'), JSON.stringify({ erstellt: new Date().toISOString(), quelle: 'mvbnet.de', meldungen: out, stellen: jobs }));
console.log('Gesichert:', out.length, 'Meldungen,', jobs.length, 'Stellen');
