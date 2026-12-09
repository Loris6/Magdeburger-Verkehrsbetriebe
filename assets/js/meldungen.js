/* =====================================================================
   meldungen.js – NEUIGKEITEN, BAUSTELLEN UND STELLEN VON MVBNET.DE

   Die echte MVB-Webseite (mvbnet.de) ist mit WordPress gebaut. WordPress
   hat eine offene Schnittstelle, über die wir die Beiträge direkt lesen.
   So sind die Inhalte immer aktuell. Klappt das nicht, nehmen wir den
   gespeicherten Stand aus data/neuigkeiten.json (wird alle 30 Minuten
   per GitHub Action aktualisiert).

   LEGENDE
     1. Neuigkeiten laden
     2. Eine einzelne Meldung laden
     2b. Seiten der MVB (Zukunftsprojekte, Service …)
     3. Ist es eine Baustelle? Welche Schilder (Umleitung, Sperrung …)?
     4. Verkehrsmeldungen (Muvit-Dienst) und alle Störungen zusammen
     5. Stellenangebote laden
   ===================================================================== */


/* ---------------------------------------------------------------------
   Einen WordPress-Beitrag in unsere einfache Form bringen.
   --------------------------------------------------------------------- */
function meldungAusWordpress(beitrag) {
	// Das Beitragsbild steckt bei WordPress in „_embedded“ (falls vorhanden).
	const medien = beitrag._embedded && beitrag._embedded["wp:featuredmedia"] && beitrag._embedded["wp:featuredmedia"][0];
	return {
		nummer: beitrag.id,                                   // eindeutige Nummer des Beitrags
		kurzname: beitrag.slug,                               // Name in der Adresse, z. B. „weihnachtsticket“
		datum: beitrag.date,                                  // Veröffentlichungsdatum
		link: beitrag.link,                                   // Adresse auf mvbnet.de
		titel: textAusHtml(beitrag.title.rendered),           // Überschrift (ohne HTML)
		auszug: textAusHtml(beitrag.excerpt.rendered).replace(/\s*\[…\]$/, " …"), // Kurzfassung
		html: beitrag.content.rendered,                       // ganzer Text als HTML
		text: textAusHtml(beitrag.content.rendered),          // ganzer Text ohne HTML (zum Durchsuchen)
		bild: medien ? medien.source_url : "",                // Bildadresse
		kategorien: beitrag.categories || []                  // Kategorien als Nummern
	};
}


/* ---------------------------------------------------------------------
   1. NEUIGKEITEN LADEN
   --------------------------------------------------------------------- */
let neuigkeitenSpeicher = null;     // geladene Meldungen (damit nicht jede Funktion neu lädt)
let neuigkeitenQuelle = "";         // „live“ oder „gespeichert“

async function ladeNeuigkeiten() {
	// Schon geladen? Dann zurückgeben.
	if (neuigkeitenSpeicher) {
		return neuigkeitenSpeicher;
	}
	try {
		// Die 40 neuesten Beiträge mit Bild holen.
		const adresse = EINSTELLUNGEN.adresseMvbWebseite + "/posts?" + adressParameter({ per_page: 40, _embed: "wp:featuredmedia" });
		const beitraege = await ladeJson(adresse, 12000);
		neuigkeitenSpeicher = beitraege.map(meldungAusWordpress);
		neuigkeitenQuelle = "live";
	} catch (fehler) {
		// mvbnet.de nicht erreichbar → gespeicherten Stand nehmen.
		const gespeichert = await ladeJson("data/neuigkeiten.json", 10000).catch(function () { return null; });
		neuigkeitenSpeicher = gespeichert ? gespeichert.meldungen : [];
		neuigkeitenQuelle = gespeichert ? "gespeichert am " + datumKurz(gespeichert.erstellt) : "nicht verfügbar";
	}
	// Jeder Meldung gleich die erkannten Linien und Schilder mitgeben.
	neuigkeitenSpeicher.forEach(function (meldung) {
		meldung.linien = linienImText(meldung.titel + " " + meldung.text);
		meldung.schilder = schilderFuer(meldung.titel + " " + meldung.text);
	});
	return neuigkeitenSpeicher;
}


/* ---------------------------------------------------------------------
   2. EINE EINZELNE MELDUNG LADEN (über ihren Kurznamen)
   --------------------------------------------------------------------- */
async function ladeMeldung(kurzname) {
	const alle = await ladeNeuigkeiten();
	// Zuerst in den schon geladenen suchen.
	const gefunden = alle.find(function (meldung) { return meldung.kurzname === kurzname; });
	if (gefunden) {
		return gefunden;
	}
	// Ältere Meldung: direkt bei mvbnet.de nachfragen.
	try {
		const beitraege = await ladeJson(EINSTELLUNGEN.adresseMvbWebseite + "/posts?" + adressParameter({ slug: kurzname, _embed: "wp:featuredmedia" }), 12000);
		if (beitraege[0]) {
			const meldung = meldungAusWordpress(beitraege[0]);
			meldung.linien = linienImText(meldung.titel + " " + meldung.text);
			meldung.schilder = schilderFuer(meldung.titel + " " + meldung.text);
			return meldung;
		}
	} catch (fehler) {
		// nicht gefunden
	}
	return null;
}


/* ---------------------------------------------------------------------
   2b. SEITEN DER MVB (Zukunftsprojekte, Service, Fahrkarten, Rechtliches …)
   tools/fetch-content.mjs speichert alle Seiten alle 30 Minuten in
   data/seiten.json. Fehlt eine Seite dort, fragen wir mvbnet.de direkt.
   --------------------------------------------------------------------- */
let seitenSpeicher = null;   // alle gespeicherten Seiten (einmal geladen)

// Liefert alle gespeicherten Seiten als Feld.
async function ladeAlleSeiten() {
	if (!seitenSpeicher) {
		const gespeichert = await ladeJson("data/seiten.json", 15000).catch(function () { return null; });
		seitenSpeicher = gespeichert ? gespeichert.seiten : [];
	}
	return seitenSpeicher;
}

// Liefert EINE Seite über ihren Kurznamen, z. B. „flexity“ – oder null.
async function ladeSeite(kurzname) {
	const alle = await ladeAlleSeiten();
	const gefunden = alle.find(function (seite) { return seite.kurzname === kurzname; });
	if (gefunden) {
		return gefunden;
	}
	try {
		const seiten = await ladeJson(EINSTELLUNGEN.adresseMvbWebseite + "/pages?" + adressParameter({ slug: kurzname, _fields: "id,slug,title,parent,content,modified" }), 12000);
		if (seiten[0]) {
			return { kurzname: seiten[0].slug, titel: textAusHtml(seiten[0].title.rendered), eltern: "", geaendert: seiten[0].modified, html: seiten[0].content.rendered };
		}
	} catch (fehler) {
		// nicht gefunden
	}
	return null;
}

// Kurznamen der Zukunftsprojekte (für zukunft.html und die Brotkrumen).
const ZUKUNFTSPROJEKTE = ["zukunftsgleise", "zukunftsbahn", "flexity", "rothensee", "betriebshof-nord", "hasselbachplatz", "linie15", "netzausbau", "busstudie"];

// Das erste Bild einer Seite (für Vorschau-Kacheln) – oder "".
function erstesBild(html) {
	const treffer = String(html || "").match(/<img[^>]+src="([^"]+)"/);
	return treffer ? treffer[1] : "";
}


/* ---------------------------------------------------------------------
   3. BAUSTELLE? UND WELCHE SCHILDER?
   --------------------------------------------------------------------- */
function istBaustelle(meldung) {
	// In der Kategorie Baustellen oder Verkehrsmeldungen …
	if (meldung.kategorien.includes(EINSTELLUNGEN.kategorieBaustellen) || meldung.kategorien.includes(EINSTELLUNGEN.kategorieVerkehrsmeldungen)) {
		return true;
	}
	// … oder typische Wörter im Titel.
	return /Umleitung|umgeleitet|Sperrung|gesperrt|Ersatzverkehr|Busse statt Bahnen|Baustelle|Bauarbeiten|Havarie/i.test(meldung.titel);
}

// Erkennt aus dem Text, welche Schilder passen.
function schilderFuer(text) {
	const schilder = [];
	if (/Ersatzverkehr|Busse statt Bahnen|\bSEV\b/i.test(text)) {
		schilder.push({ text: "Ersatzverkehr", farbe: "" });
	}
	if (/Umleitung|umgeleitet|Linienänderung/i.test(text)) {
		schilder.push({ text: "Umleitung", farbe: "" });
	}
	if (/gesperrt|Sperrung|Havarie/i.test(text)) {
		schilder.push({ text: "Sperrung", farbe: "rot" });
	}
	if (/Haltestelle verlegt|Ersatzhalt/i.test(text)) {
		schilder.push({ text: "Haltestelle verlegt", farbe: "" });
	}
	if (/wieder freigegeben|fahren wieder|regulär/i.test(text)) {
		schilder.push({ text: "Wieder regulär", farbe: "gruen" });
	}
	return schilder;
}

// Schilder als HTML.
function schilderHtml(schilder) {
	return (schilder || []).map(function (schild) {
		const farbklasse = schild.farbe ? " schild-" + schild.farbe : "";
		return '<span class="schild' + farbklasse + '">' + sichererText(schild.text) + "</span>";
	}).join("");
}


/* ---------------------------------------------------------------------
   4. VERKEHRSMELDUNGEN (Muvit-Dienst) UND ALLE STÖRUNGEN ZUSAMMEN
   --------------------------------------------------------------------- */
async function ladeVerkehrsmeldungen() {
	try {
		const antwort = await ladeJson(EINSTELLUNGEN.adresseMuvitDienst + "/nv/remarks", 12000);
		return antwort.remarks.map(function (hinweis) {
			return {
				kennung: "verkehrsmeldung-" + hinweis.id,
				titel: hinweis.summary || "Hinweis",
				text: hinweis.text || "",
				html: "",
				datum: hinweis.modified || hinweis.validFrom,
				gueltigAb: hinweis.validFrom,
				gueltigBis: hinweis.validUntil,
				linien: sortiereLinien((hinweis.lines || []).map(function (linie) {
					return erstelleLinie(linie.name, linie.product === "tram" ? "strassenbahn" : "bus");
				})),
				haltestellen: (hinweis.stops || []).map(ohneStadtname),
				schilder: schilderFuer((hinweis.summary || "") + " " + (hinweis.text || "")),
				link: ""
			};
		});
	} catch (fehler) {
		return [];   // Dienst nicht erreichbar → einfach keine zusätzlichen Meldungen
	}
}

// Baustellen von mvbnet.de + Verkehrsmeldungen, neueste zuerst.
async function ladeAlleStoerungen() {
	// Promise.all lädt beides gleichzeitig und wartet auf beide.
	const [neuigkeiten, verkehrsmeldungen] = await Promise.all([ladeNeuigkeiten(), ladeVerkehrsmeldungen()]);
	const baustellen = neuigkeiten.filter(istBaustelle).map(function (meldung) {
		return {
			kennung: "baustelle-" + meldung.nummer,
			kurzname: meldung.kurzname,
			titel: meldung.titel,
			text: meldung.text,
			html: meldung.html,
			datum: meldung.datum,
			gueltigAb: meldung.datum,
			gueltigBis: null,
			linien: meldung.linien,
			haltestellen: [],
			schilder: meldung.schilder,
			link: meldung.link
		};
	});
	return baustellen.concat(verkehrsmeldungen).sort(function (erste, zweite) {
		return new Date(zweite.datum) - new Date(erste.datum);   // neueste zuerst
	});
}


/* ---------------------------------------------------------------------
   5. STELLENANGEBOTE LADEN
   Auf mvbnet.de stehen die Stellen auf den Seiten „stellenangebote“
   und „ausbildung“, jede Stelle in einem aufklappbaren Kasten („panel“).
   --------------------------------------------------------------------- */
let stellenSpeicher = null;

// Liest aus dem HTML einer Seite alle Stellen heraus.
function stellenAusHtml(html, art) {
	const dokument = new DOMParser().parseFromString(html, "text/html");
	const stellen = [];
	dokument.querySelectorAll(".panel").forEach(function (kasten) {
		const kopf = kasten.querySelector(".panel-heading");
		const inhalt = kasten.querySelector(".panel-body");
		if (!kopf || !inhalt) {
			return;
		}
		const titel = kopf.textContent.replace(/\s+/g, " ").trim();
		// Links zur Online-Bewerbung entfernen – man bewirbt sich bei uns direkt auf der Seite.
		inhalt.querySelectorAll("a").forEach(function (link) {
			if (/bewerb/i.test(link.textContent)) {
				link.remove();
			}
		});
		const text = inhalt.textContent.replace(/\s+/g, " ").trim();
		stellen.push({
			kurzname: kurznameAus(titel),
			titel: titel,
			art: art,
			html: inhalt.innerHTML,
			text: text,
			ansprechperson: (text.match(/(Melanie Schlüter|Joann Apolinarski|Jessica Lücke|Elisa Kämpfe)/) || [""])[0],
			telefon: (text.match(/0391[\s\/\-]*[\d\s\-]{4,14}\d/) || [""])[0],
			email: (inhalt.innerHTML.match(/[\w.\-]+@mvbnet\.de/) || [""])[0]
		});
	});
	return stellen;
}

async function ladeStellen() {
	if (stellenSpeicher) {
		return stellenSpeicher;
	}
	try {
		// Beide Seiten gleichzeitig laden.
		const [stellenSeite, ausbildungsSeite] = await Promise.all([
			ladeJson(EINSTELLUNGEN.adresseMvbWebseite + "/pages?slug=stellenangebote", 12000),
			ladeJson(EINSTELLUNGEN.adresseMvbWebseite + "/pages?slug=ausbildung", 12000)
		]);
		stellenSpeicher = stellenAusHtml(stellenSeite[0].content.rendered, "Stellenangebot")
			.concat(stellenAusHtml(ausbildungsSeite[0].content.rendered, "Ausbildung"));
	} catch (fehler) {
		// Gespeicherten Stand nehmen.
		const gespeichert = await ladeJson("data/neuigkeiten.json", 10000).catch(function () { return null; });
		stellenSpeicher = gespeichert ? gespeichert.stellen : [];
	}
	return stellenSpeicher;
}

// Welcher Bereich passt zu einer Stelle? (für Überschrift und Symbol)
function bereichEinerStelle(stelle) {
	if (stelle.art === "Ausbildung") {
		return { name: "Ausbildung", symbol: "rakete" };
	}
	if (/fahr|bus|straßenbahn/i.test(stelle.titel)) {
		return { name: "Fahrdienst", symbol: "bus" };
	}
	if (/gleis|elektron|mechatron|schweiß|techn/i.test(stelle.titel)) {
		return { name: "Technik und Handwerk", symbol: "gebaeude" };
	}
	return { name: "Verwaltung und Planung", symbol: "koffer" };
}
