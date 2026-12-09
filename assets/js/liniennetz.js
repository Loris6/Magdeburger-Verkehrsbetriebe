/* =====================================================================
   liniennetz.js – ALLE LINIEN, HALTESTELLEN UND DIE ROUTENBERECHNUNG

   Die Daten stehen in data/liniennetz.json (gebaut aus echten
   Fahrplandaten mit tools/build-network.mjs). Aufbau der Datei:
     haltestellen: { "de:15003:7333": { name, breitengrad, laengengrad, haltepunkt } }
     linien: [ { kennung, nummer, verkehrsmittel,
                 varianten: [ { ziel, haltestellen: [...], fahrzeiten: [...], verlauf: [[laenge, breite], ...] } ] } ]
   Eine „Variante“ ist eine Fahrtrichtung bzw. ein Linienweg.

   LEGENDE
     1. Liniennetz laden
     2. Haltestellen suchen
     3. Schnellsten Weg berechnen (Routenberechnung)
     4. Kartenverlauf eines Fahrtabschnitts
     5. Barrierefreiheit der Haltestellen (Rollstuhl-Zeichen)
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. LINIENNETZ LADEN
   „let“, weil die Variable erst nach dem Laden einen Wert bekommt.
   --------------------------------------------------------------------- */
let liniennetz = null;            // hier liegt das Netz, sobald es geladen ist
let liniennetzWirdGeladen = null; // das laufende Laden (damit nicht doppelt geladen wird)

async function ladeLiniennetz() {
	// Schon geladen? Dann sofort zurückgeben.
	if (liniennetz) {
		return liniennetz;
	}
	// Wird gerade geladen? Dann auf dasselbe Laden warten.
	if (!liniennetzWirdGeladen) {
		liniennetzWirdGeladen = ladeJson("data/liniennetz.json", 20000).then(function (daten) {
			// Für jede Haltestelle merken, welche Linien dort halten (für schnelle Anzeige).
			daten.linienAnHaltestelle = {};
			daten.linien.forEach(function (linie) {
				linie.varianten.forEach(function (variante) {
					variante.haltestellen.forEach(function (haltestellenId) {
						// Liste anlegen, falls es sie noch nicht gibt.
						if (!daten.linienAnHaltestelle[haltestellenId]) {
							daten.linienAnHaltestelle[haltestellenId] = [];
						}
						// Linie nur einmal eintragen.
						if (!daten.linienAnHaltestelle[haltestellenId].includes(linie)) {
							daten.linienAnHaltestelle[haltestellenId].push(linie);
						}
					});
				});
			});
			liniennetz = daten;
			// Barrierefreiheit gleich mitladen (Abschnitt 5) – kleine Datei, geht schnell.
			return ladeBarrierefreiheit().then(function () { return daten; });
		});
	}
	return liniennetzWirdGeladen;
}

// Kleine Abkürzungs-Funktionen für häufige Fragen ans Netz:
function haltestelle(haltestellenId) {
	return liniennetz.haltestellen[haltestellenId];
}

function linienAnHaltestelle(haltestellenId) {
	return liniennetz.linienAnHaltestelle[haltestellenId] || [];
}

function linieMitKennung(kennung) {
	return liniennetz.linien.find(function (linie) { return linie.kennung === kennung; });
}

// Name ohne Zusatz in Klammern: „S-Bahnhof Neustadt (Tram)“ → „S-Bahnhof Neustadt“.
function grundname(name) {
	return String(name).replace(/\s*\((Tram|Bus|Tram\/Bus|Ersatzhalt|Straßenbahn)\)\s*$/i, "").trim();
}


/* ---------------------------------------------------------------------
   2. HALTESTELLEN SUCHEN (sofort, ohne Internet)
   Gibt die besten Treffer zurück: [{ id, name, breitengrad, laengengrad }]
   --------------------------------------------------------------------- */
function sucheHaltestellen(suchtext, hoechstzahl) {
	if (!liniennetz) {
		return [];
	}
	const gesucht = suchform(suchtext);
	if (!gesucht) {
		return [];
	}
	// Jedes Wort muss im Namen vorkommen („alt mark“ findet „Alter Markt“).
	const woerter = gesucht.split(" ");
	const treffer = [];
	Object.entries(liniennetz.haltestellen).forEach(function ([id, daten]) {
		const name = suchform(daten.name);
		const passt = woerter.every(function (wort) { return name.includes(wort); });
		if (!passt) {
			return;
		}
		// Bewertung: Name beginnt mit dem Suchtext = beste Treffer (kleinste Zahl).
		let bewertung = name.startsWith(gesucht) ? 0 : 1;
		bewertung += name.length / 100;   // kürzere Namen leicht bevorzugen
		treffer.push({ id: id, name: daten.name, breitengrad: daten.breitengrad, laengengrad: daten.laengengrad, bewertung: bewertung });
	});
	// Nach Bewertung sortieren und auf die Höchstzahl kürzen.
	treffer.sort(function (erster, zweiter) { return erster.bewertung - zweiter.bewertung; });
	return treffer.slice(0, hoechstzahl || 10);
}


/* ---------------------------------------------------------------------
   3. SCHNELLSTEN WEG BERECHNEN
   Idee (der „Dijkstra-Algorithmus“):
   - Wir starten an der Start-Haltestelle mit 0 Minuten.
   - Immer die bisher schnellste noch nicht fertige Haltestelle nehmen
     und von dort alle Nachbarn ansehen (nächster Halt einer Linie oder
     ein kurzer Fußweg zu einer nahen Haltestelle).
   - Ist ein Nachbar so schneller erreichbar als bisher bekannt, merken.
   - Sobald das Ziel drankommt, ist der schnellste Weg gefunden.
   Ein Umstieg kostet 4 Minuten extra (Warten auf die nächste Bahn).
   --------------------------------------------------------------------- */
const UMSTIEGSZEIT_IN_MINUTEN = 4;      // Zuschlag pro Umstieg
const HOECHSTE_FUSSWEG_LAENGE = 420;    // Meter: so weit darf man zwischen zwei Haltestellen laufen
const GEHGESCHWINDIGKEIT = 75;          // Meter pro Minute (ca. 4,5 km/h)

let verbindungen = null;                // alle Wege von Haltestelle zu Haltestelle (wird einmal gebaut)

// Baut die Liste: Von welcher Haltestelle kommt man wohin, mit welcher Linie, wie schnell?
function baueVerbindungen() {
	verbindungen = {};
	// Hilfsfunktion: einen Weg eintragen.
	function trageEin(von, weg) {
		if (!verbindungen[von]) {
			verbindungen[von] = [];
		}
		verbindungen[von].push(weg);
	}
	// a) Fahrten: jeder Halt einer Variante → nächster Halt.
	liniennetz.linien.forEach(function (linie) {
		linie.varianten.forEach(function (variante, variantenNummer) {
			for (let stelle = 0; stelle < variante.haltestellen.length - 1; stelle++) {
				// Fahrzeit = Unterschied der Minuten, mindestens 1.
				const minuten = Math.max(1, variante.fahrzeiten[stelle + 1] - variante.fahrzeiten[stelle]);
				trageEin(variante.haltestellen[stelle], {
					nach: variante.haltestellen[stelle + 1],
					linienKennung: linie.kennung,
					variantenNummer: variantenNummer,
					stelle: stelle,
					minuten: minuten
				});
			}
		});
	});
	// b) Fußwege: zwischen allen Haltestellen, die nah beieinander liegen.
	const alleIds = Object.keys(liniennetz.haltestellen);
	for (let erste = 0; erste < alleIds.length; erste++) {
		for (let zweite = erste + 1; zweite < alleIds.length; zweite++) {
			const a = haltestelle(alleIds[erste]);
			const b = haltestelle(alleIds[zweite]);
			const meter = entfernungInMetern(a.breitengrad, a.laengengrad, b.breitengrad, b.laengengrad);
			if (meter > HOECHSTE_FUSSWEG_LAENGE) {
				continue;   // zu weit – nächstes Paar
			}
			// Echte Wege sind länger als die Luftlinie: deshalb × 1,25.
			const minuten = Math.max(1, Math.round(meter * 1.25 / GEHGESCHWINDIGKEIT));
			trageEin(alleIds[erste], { nach: alleIds[zweite], fussweg: true, minuten: minuten, meter: Math.round(meter * 1.25) });
			trageEin(alleIds[zweite], { nach: alleIds[erste], fussweg: true, minuten: minuten, meter: Math.round(meter * 1.25) });
		}
	}
}

/*
   berechneRoute("de:15003:7011", "de:15003:7344", { nachtlinien: false, gesperrt: Set })
   Ergebnis: { gesamtMinuten, umstiege, abschnitte: [ … ] }
   Ein Abschnitt ist entweder eine Fahrt { art: "fahrt", linie, von, nach, haltestellen, minuten, teilstuecke }
   oder ein Fußweg { art: "fussweg", von, nach, minuten, meter }.
*/
function berechneRoute(startId, zielId, optionen) {
	optionen = optionen || {};
	if (!liniennetz || !startId || !zielId || startId === zielId) {
		return null;
	}
	if (!verbindungen) {
		baueVerbindungen();
	}
	// Ein „Zustand“ ist: an welcher Haltestelle, in welcher Linie sitzend (oder zu Fuß, oder noch gar nicht).
	// Name eines Zustands als Text, z. B. "de:15003:7333|strassenbahn-9".
	function zustandsName(haltestellenId, unterwegsMit) {
		return haltestellenId + "|" + (unterwegsMit || "");
	}
	const besteZeit = {};        // Zustand → bisher kürzeste Minuten
	const vorgaenger = {};       // Zustand → von wo kamen wir (für den Rückweg)
	const offen = [];            // Zustände, die noch angesehen werden müssen
	const fertig = new Set();    // Zustände, die schon fertig sind

	// Start: 0 Minuten, noch in keiner Linie.
	const startZustand = zustandsName(startId, "");
	besteZeit[startZustand] = 0;
	offen.push({ name: startZustand, haltestellenId: startId, unterwegsMit: "", minuten: 0 });

	let zielZustand = null;
	while (offen.length > 0) {
		// Den offenen Zustand mit den wenigsten Minuten heraussuchen.
		offen.sort(function (erster, zweiter) { return erster.minuten - zweiter.minuten; });
		const aktuell = offen.shift();   // shift nimmt das erste Element aus der Liste
		if (fertig.has(aktuell.name)) {
			continue;                    // schon erledigt (kann doppelt in der Liste stehen)
		}
		fertig.add(aktuell.name);
		// Ziel erreicht? Dann sind wir fertig.
		if (aktuell.haltestellenId === zielId) {
			zielZustand = aktuell.name;
			break;
		}
		// Alle Wege von hier ansehen.
		(verbindungen[aktuell.haltestellenId] || []).forEach(function (weg) {
			// Gesperrte Strecke (für Störungskarten)? Überspringen.
			if (optionen.gesperrt && optionen.gesperrt.has(aktuell.haltestellenId + ">" + weg.nach)) {
				return;
			}
			let neueMinuten = aktuell.minuten + weg.minuten;
			let unterwegsMit;
			if (weg.fussweg) {
				// Zweimal hintereinander laufen ist sinnlos.
				if (aktuell.unterwegsMit === "fussweg") {
					return;
				}
				unterwegsMit = "fussweg";
			} else {
				const linie = linieMitKennung(weg.linienKennung);
				// Nachtlinien nur, wenn erlaubt.
				if (istNachtlinie(linie.nummer) && !optionen.nachtlinien) {
					return;
				}
				// Nur bestimmte Verkehrsmittel? (z. B. bei Ersatzverkehr nur Busse)
				if (optionen.nurVerkehrsmittel && !optionen.nurVerkehrsmittel.includes(linie.verkehrsmittel)) {
					return;
				}
				// Umsteigen (vorher andere Linie oder zu Fuß) kostet Zeit.
				if (aktuell.unterwegsMit && aktuell.unterwegsMit !== weg.linienKennung) {
					neueMinuten += UMSTIEGSZEIT_IN_MINUTEN;
				}
				unterwegsMit = weg.linienKennung;
			}
			const neuerName = zustandsName(weg.nach, unterwegsMit);
			// Schneller als bisher bekannt? Dann merken.
			if (besteZeit[neuerName] === undefined || neueMinuten < besteZeit[neuerName]) {
				besteZeit[neuerName] = neueMinuten;
				vorgaenger[neuerName] = { von: aktuell.name, vonHaltestelle: aktuell.haltestellenId, weg: weg };
				offen.push({ name: neuerName, haltestellenId: weg.nach, unterwegsMit: unterwegsMit, minuten: neueMinuten });
			}
		});
	}
	// Ziel nie erreicht → keine Verbindung.
	if (!zielZustand) {
		return null;
	}

	// Rückweg: vom Ziel über die Vorgänger zurück zum Start.
	const schritte = [];
	let schritt = zielZustand;
	while (vorgaenger[schritt]) {
		schritte.unshift(vorgaenger[schritt]);   // unshift = vorne einfügen
		schritt = vorgaenger[schritt].von;
	}

	// Aufeinanderfolgende Schritte in derselben Linie zu einem Abschnitt zusammenfassen.
	const abschnitte = [];
	schritte.forEach(function (eintrag) {
		const letzter = abschnitte[abschnitte.length - 1];
		if (eintrag.weg.fussweg) {
			abschnitte.push({ art: "fussweg", von: eintrag.vonHaltestelle, nach: eintrag.weg.nach, minuten: eintrag.weg.minuten, meter: eintrag.weg.meter });
		} else if (letzter && letzter.art === "fahrt" && letzter.linienKennung === eintrag.weg.linienKennung) {
			// Gleiche Linie wie vorher: Abschnitt verlängern.
			letzter.nach = eintrag.weg.nach;
			letzter.haltestellen.push(eintrag.weg.nach);
			letzter.minuten += eintrag.weg.minuten;
			letzter.teilstuecke.push({ variantenNummer: eintrag.weg.variantenNummer, stelle: eintrag.weg.stelle });
		} else {
			// Neue Linie: neuer Abschnitt.
			const linie = linieMitKennung(eintrag.weg.linienKennung);
			abschnitte.push({
				art: "fahrt",
				linienKennung: linie.kennung,
				linie: { nummer: linie.nummer, verkehrsmittel: linie.verkehrsmittel },
				von: eintrag.vonHaltestelle,
				nach: eintrag.weg.nach,
				haltestellen: [eintrag.vonHaltestelle, eintrag.weg.nach],
				minuten: eintrag.weg.minuten,
				richtung: linie.varianten[eintrag.weg.variantenNummer].ziel,
				teilstuecke: [{ variantenNummer: eintrag.weg.variantenNummer, stelle: eintrag.weg.stelle }]
			});
		}
	});
	const fahrten = abschnitte.filter(function (abschnitt) { return abschnitt.art === "fahrt"; });
	return {
		gesamtMinuten: Math.round(besteZeit[zielZustand]),
		umstiege: Math.max(0, fahrten.length - 1),
		abschnitte: abschnitte
	};
}


/* ---------------------------------------------------------------------
   4. KARTENVERLAUF EINES FAHRTABSCHNITTS
   Schneidet aus dem Linienverlauf genau das Stück zwischen zwei Haltestellen
   heraus. Ergebnis: Liste von Punkten [[laengengrad, breitengrad], …]
   --------------------------------------------------------------------- */
function verlaufZwischen(linienKennung, variantenNummer, vonId, nachId) {
	const variante = linieMitKennung(linienKennung).varianten[variantenNummer];
	const von = haltestelle(vonId);
	const nach = haltestelle(nachId);
	// Den Punkt im Verlauf finden, der einer Haltestelle am nächsten liegt (ab einer Startstelle).
	function naechsterPunkt(ort, abStelle) {
		let besteStelle = abStelle;
		let kleinsterAbstand = Infinity;   // Infinity = unendlich groß
		for (let stelle = abStelle; stelle < variante.verlauf.length; stelle++) {
			const punkt = variante.verlauf[stelle];
			// Einfacher Abstand reicht hier (wir vergleichen nur, was näher ist).
			const abstand = (punkt[0] - ort.laengengrad) ** 2 + (punkt[1] - ort.breitengrad) ** 2;
			if (abstand < kleinsterAbstand) {
				kleinsterAbstand = abstand;
				besteStelle = stelle;
			}
		}
		return besteStelle;
	}
	const anfang = naechsterPunkt(von, 0);
	const ende = naechsterPunkt(nach, anfang);
	// Stück herausschneiden und die Haltestellen selbst als Anfang und Ende ergänzen.
	return [[von.laengengrad, von.breitengrad]]
		.concat(variante.verlauf.slice(anfang, ende + 1))
		.concat([[nach.laengengrad, nach.breitengrad]]);
}

// Verlauf eines ganzen Abschnitts aus der Routenberechnung (kann über mehrere Varianten gehen).
function verlaufEinesAbschnitts(abschnitt) {
	if (abschnitt.art === "fussweg") {
		const von = haltestelle(abschnitt.von);
		const nach = haltestelle(abschnitt.nach);
		return [[von.laengengrad, von.breitengrad], [nach.laengengrad, nach.breitengrad]];
	}
	const linie = linieMitKennung(abschnitt.linienKennung);
	const punkte = [];
	// Jedes Teilstück (von einem Halt zum nächsten) einzeln ausschneiden und aneinanderhängen.
	abschnitt.teilstuecke.forEach(function (teilstueck) {
		const variante = linie.varianten[teilstueck.variantenNummer];
		const vonId = variante.haltestellen[teilstueck.stelle];
		const nachId = variante.haltestellen[teilstueck.stelle + 1];
		punkte.push(...verlaufZwischen(linie.kennung, teilstueck.variantenNummer, vonId, nachId));
	});
	return punkte;
}


/* ---------------------------------------------------------------------
   5. BARRIEREFREIHEIT DER HALTESTELLEN
   Quelle: OpenStreetMap. Dort ist an vielen Bahnsteigen eingetragen,
   ob man mit dem Rollstuhl einsteigen kann (wheelchair=yes/no).
   tools/build-barrierefreiheit.mjs berechnet daraus jede Woche
   data/barrierefreiheit.json. Fehlt die Datei, fragt die Webseite
   OpenStreetMap selbst (Overpass) und merkt sich das Ergebnis 7 Tage.

   Ergebnis je Haltestellen-Name:
     "beide" → Bahn UND Bus barrierefrei  → schwarzes Zeichen
     "bahn"  → nur die Straßenbahn         → rotes Zeichen
     "bus"   → nur der Bus                 → lila Zeichen
     "keine" → nicht barrierefrei          → kein Zeichen
   --------------------------------------------------------------------- */
let barrierefreiheit = {};   // Suchform des Namens → "beide" | "bahn" | "bus" | "keine"

// Abfrage an OpenStreetMap: alle Bahnsteige und Bushaltestellen in Magdeburg.
const OVERPASS_ABFRAGE = '[out:json][timeout:60];(node["public_transport"="platform"](52.03,11.48,52.23,11.79);node["highway"="bus_stop"](52.03,11.48,52.23,11.79);node["railway"="tram_stop"](52.03,11.48,52.23,11.79);way["public_transport"="platform"](52.03,11.48,52.23,11.79););out center tags;';

async function ladeBarrierefreiheit() {
	// 1) Die vorbereitete Datei.
	const datei = await ladeJson("data/barrierefreiheit.json", 8000).catch(function () { return null; });
	if (datei && datei.haltestellen && Object.keys(datei.haltestellen).length) {
		barrierefreiheit = datei.haltestellen;
		return;
	}
	// 2) Im Browser gemerkt (höchstens 7 Tage alt)?
	const gemerkt = lade("barrierefreiheit", null);
	if (gemerkt && Date.now() - gemerkt.zeitpunkt < 7 * 24 * 60 * 60 * 1000) {
		barrierefreiheit = gemerkt.haltestellen;
		return;
	}
	// 3) Selbst bei OpenStreetMap nachfragen – im Hintergrund, die Seite wartet nicht darauf.
	ladeJson("https://overpass-api.de/api/interpreter?data=" + encodeURIComponent(OVERPASS_ABFRAGE), 60000)
		.then(function (antwort) {
			barrierefreiheit = berechneBarrierefreiheit(liniennetz, antwort.elements || []);
			speichere("barrierefreiheit", { zeitpunkt: Date.now(), haltestellen: barrierefreiheit });
			// Seiten, die schon gezeichnet haben, können jetzt neu zeichnen.
			document.dispatchEvent(new CustomEvent("barrierefreiheit-geladen"));
		})
		.catch(function () {
			// OpenStreetMap nicht erreichbar → eben keine Zeichen.
		});
}

// Aus den Bahnsteigen von OpenStreetMap die Stufe je Haltestelle berechnen.
// (Dieselbe Rechnung steht in tools/build-barrierefreiheit.mjs.)
function berechneBarrierefreiheit(netz, bahnsteige) {
	// Jeden Bahnsteig vereinfachen: Ort, Verkehrsmittel, Rollstuhl ja/nein.
	const punkte = bahnsteige.map(function (element) {
		const merkmale = element.tags || {};
		const breite = element.lat || (element.center && element.center.lat);
		const laenge = element.lon || (element.center && element.center.lon);
		const bahn = merkmale.tram === "yes" || merkmale.railway === "tram_stop" || merkmale.railway === "platform";
		const bus = merkmale.bus === "yes" || merkmale.highway === "bus_stop";
		return { breite: breite, laenge: laenge, bahn: bahn || !bus, bus: bus || !bahn, rollstuhl: merkmale.wheelchair || "" };
	}).filter(function (punkt) { return punkt.breite && punkt.rollstuhl; });

	// Alle Haltestellen mit gleichem Namen zusammenfassen (mehrere Bahnsteige).
	const gruppen = {};
	Object.entries(netz.haltestellen).forEach(function ([id, daten]) {
		const schluessel = suchform(grundname(daten.name));
		gruppen[schluessel] = gruppen[schluessel] || { orte: [], bahn: false, bus: false };
		gruppen[schluessel].orte.push(daten);
		(netz.linienAnHaltestelle[id] || []).forEach(function (linie) {
			gruppen[schluessel][linie.verkehrsmittel === "strassenbahn" ? "bahn" : "bus"] = true;
		});
	});

	const ergebnis = {};
	Object.entries(gruppen).forEach(function ([schluessel, gruppe]) {
		// Bahnsteige im Umkreis von 80 m um einen der Orte.
		const nah = punkte.filter(function (punkt) {
			return gruppe.orte.some(function (ort) { return entfernungInMetern(ort.breitengrad, ort.laengengrad, punkt.breite, punkt.laenge) < 80; });
		});
		// Ein Verkehrsmittel ist barrierefrei, wenn mehr Bahnsteige „yes“ als „no“/„limited“ haben.
		function barrierefreiFuer(art) {
			const passende = nah.filter(function (punkt) { return punkt[art]; });
			const ja = passende.filter(function (punkt) { return punkt.rollstuhl === "yes"; }).length;
			return ja > 0 && ja >= passende.length - ja;
		}
		const bahn = gruppe.bahn && barrierefreiFuer("bahn");
		const bus = gruppe.bus && barrierefreiFuer("bus");
		ergebnis[schluessel] = bahn && bus ? "beide" : bahn ? "bahn" : bus ? "bus" : "keine";
	});
	return ergebnis;
}

// Das Rollstuhl-Zeichen für eine Haltestelle als HTML (oder "" bei „keine“ oder unbekannt).
function barrierefreiheitsZeichen(name) {
	const stufe = barrierefreiheit[suchform(grundname(name))];
	const texte = {
		beide: "Barrierefrei für Straßenbahn und Bus",
		bahn: "Barrierefrei nur für die Straßenbahn",
		bus: "Barrierefrei nur für den Bus"
	};
	if (!texte[stufe]) {
		return "";
	}
	return '<span class="barrierefrei-zeichen barrierefrei-' + stufe + '" title="' + texte[stufe] + '" aria-label="' + texte[stufe] + '">' + symbol("rollstuhl") + "</span>";
}
