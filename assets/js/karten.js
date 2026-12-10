/* =====================================================================
   karten.js – ALLES RUND UM KARTEN

   Wir benutzen die Bibliothek „MapLibre GL“ (wird in den HTML-Seiten
   geladen, die eine Karte haben). Sie zeichnet die Karte, wir legen
   unsere Linien als „Ebenen“ (layers) darüber.
   Wichtige Begriffe:
     - Quelle (source): die Daten, z. B. alle Linienverläufe
     - Ebene (layer): wie die Daten gezeichnet werden (Farbe, Dicke …)
     - GeoJSON: Standard-Format für Linien und Punkte auf Karten

   LEGENDE
     1. Karte erstellen
     2. Kleine Helfer für GeoJSON und Beschriftungen
     3. Liniennetz zeichnen (Ebene 1 der interaktiven Karte)
     4. Route zeichnen (Ebene 2 der interaktiven Karte)
     5. Störungskarte: Sperrung und Umleitung aus dem Meldungstext ermitteln
     6. Störungskarte zeichnen
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. KARTE ERSTELLEN
   element: das HTML-Element, in das die Karte soll
   beimZeichnen: Funktion, die unsere Linien zeichnet. Sie wird nach jedem
   Laden des Kartenstils aufgerufen (auch nach Hell/Dunkel-Wechsel).
   --------------------------------------------------------------------- */
function erstelleKarte(element, beimZeichnen, mitte, zoom) {
	// Ist die Kartenbibliothek nicht geladen (z. B. kein Internet)? Dann Hinweis anzeigen.
	if (typeof maplibregl === "undefined") {
		element.innerHTML = '<p class="leer-hinweis">Die Karte konnte nicht geladen werden.</p>';
		return null;
	}
	// Hell oder dunkel – je nach aktuellem Farbschema.
	const stil = document.documentElement.dataset.farbschema === "dunkel" ? EINSTELLUNGEN.kartenstilDunkel : EINSTELLUNGEN.kartenstilHell;
	const karte = new maplibregl.Map({
		container: element,                        // wohin
		style: stil,                               // Aussehen der Grundkarte
		center: mitte || EINSTELLUNGEN.kartenMitte, // Mittelpunkt
		zoom: zoom || EINSTELLUNGEN.kartenZoom,    // Zoomstufe
		minZoom: 9.5,                              // nicht weiter heraus als Region Magdeburg
		maxZoom: 18,                               // nicht weiter hinein als Straßenebene
		dragRotate: false                          // Karte nicht drehbar (verwirrt sonst)
	});
	// Plus/Minus-Knöpfe oben rechts.
	karte.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
	// Liste für eigene Beschriftungen (Start, Ziel, Kreuz …), damit wir sie später entfernen können.
	karte.beschriftungen = [];
	// „style.load“: Grundkarte ist fertig → unsere Linien zeichnen.
	karte.on("style.load", function () {
		beimZeichnen(karte);
	});
	// Wechselt jemand Hell/Dunkel, bekommt die Karte das passende Aussehen.
	document.addEventListener("farbschema-geaendert", function () {
		const neuerStil = document.documentElement.dataset.farbschema === "dunkel" ? EINSTELLUNGEN.kartenstilDunkel : EINSTELLUNGEN.kartenstilHell;
		karte.setStyle(neuerStil);   // löst danach wieder „style.load“ aus
	});
	return karte;
}


/* ---------------------------------------------------------------------
   2. KLEINE HELFER
   --------------------------------------------------------------------- */
// Eine Linie im GeoJSON-Format.
function geoLinie(punkte, eigenschaften) {
	return { type: "Feature", geometry: { type: "LineString", coordinates: punkte }, properties: eigenschaften || {} };
}

// Ein Punkt im GeoJSON-Format.
function geoPunkt(punkt, eigenschaften) {
	return { type: "Feature", geometry: { type: "Point", coordinates: punkt }, properties: eigenschaften || {} };
}

// Viele Linien oder Punkte zu einer „Sammlung“ zusammenfassen.
function geoSammlung(elemente) {
	return { type: "FeatureCollection", features: elemente };
}

// Daten einer Quelle setzen: gibt es die Quelle schon, nur Daten tauschen; sonst neu anlegen.
function setzeQuelle(karte, name, daten) {
	const quelle = karte.getSource(name);
	if (quelle) {
		quelle.setData(daten);
	} else {
		karte.addSource(name, { type: "geojson", data: daten });
	}
}

// Eine Ebene nur hinzufügen, wenn es sie noch nicht gibt.
function fuegeEbeneHinzu(karte, ebene) {
	if (!karte.getLayer(ebene.id)) {
		karte.addLayer(ebene);
	}
}

// Ein HTML-Schild an einen Ort auf der Karte setzen (z. B. „Start“).
// mittig = true setzt das Schild genau AUF den Punkt (für Haltestellen-Zeichen),
// sonst steht es wie ein Fähnchen darüber.
function setzeBeschriftung(karte, punkt, html, mittig) {
	const element = document.createElement("div");
	element.innerHTML = html;
	const beschriftung = new maplibregl.Marker({ element: element.firstElementChild, anchor: mittig ? "center" : "bottom", offset: mittig ? [0, 0] : [0, -8] })
		.setLngLat(punkt)
		.addTo(karte);
	karte.beschriftungen.push(beschriftung);
}

// Alle eigenen Schilder wieder entfernen.
function entferneBeschriftungen(karte) {
	karte.beschriftungen.forEach(function (beschriftung) { beschriftung.remove(); });
	karte.beschriftungen = [];
}

// Karte so zoomen, dass alle Punkte zu sehen sind.
function zeigeAllePunkte(karte, punkte) {
	if (!punkte.length) {
		return;
	}
	// LngLatBounds = Rechteck um Punkte; extend vergrößert es um jeden Punkt.
	const rechteck = punkte.reduce(function (bisher, punkt) {
		return bisher.extend(punkt);
	}, new maplibregl.LngLatBounds(punkte[0], punkte[0]));
	karte.fitBounds(rechteck, { padding: 50, maxZoom: 16, duration: 600 });
}

// Randfarbe der Linien: im Hellen weiß, im Dunklen fast schwarz (wie der Kartenhintergrund).
function randfarbe() {
	return document.documentElement.dataset.farbschema === "dunkel" ? "#121614" : "#FFFFFF";
}


/* ---------------------------------------------------------------------
   3. LINIENNETZ ZEICHNEN
   zustand = { strassenbahn: true/false, bus: true/false, nacht: true/false,
               ausgewaehlt: "strassenbahn-9" oder null, abgedunkelt: true/false }
   --------------------------------------------------------------------- */
function zeichneLiniennetz(karte, zustand) {
	// a) Alle Linienverläufe als GeoJSON sammeln.
	const linien = [];
	liniennetz.linien.forEach(function (linie) {
		const art = istNachtlinie(linie.nummer) ? "nacht" : linie.verkehrsmittel;
		const farbe = linienfarbeAufKarte(linie);
		linie.varianten.forEach(function (variante) {
			linien.push(geoLinie(variante.verlauf, { kennung: linie.kennung, art: art, farbe: farbe }));
		});
	});
	setzeQuelle(karte, "liniennetz", geoSammlung(linien));

	// b) Alle Haltestellen als Punkte (mit Info, welche Verkehrsmittel dort halten).
	const punkte = Object.entries(liniennetz.haltestellen).map(function ([id, daten]) {
		const linienHier = linienAnHaltestelle(id);
		return geoPunkt([daten.laengengrad, daten.breitengrad], {
			id: id,
			name: daten.name,
			strassenbahn: linienHier.some(function (linie) { return linie.verkehrsmittel === "strassenbahn" && !istNachtlinie(linie.nummer); }),
			bus: linienHier.some(function (linie) { return linie.verkehrsmittel === "bus" && !istNachtlinie(linie.nummer); }),
			nacht: linienHier.some(function (linie) { return istNachtlinie(linie.nummer); })
		});
	});
	setzeQuelle(karte, "haltestellen", geoSammlung(punkte));
	// Das Haltestellen-Schild (gelber Kreis, grünes H) als Bild bei der Karte anmelden.
	if (!karte.hasImage("haltestellen-schild")) {
		karte.addImage("haltestellen-schild", haltestellenSchildBild(), { pixelRatio: 2 });
	}

	// c) Ebenen: erst ein breiter Rand (weiß), darüber die farbige Linie – so sieht man sie überall.
	fuegeEbeneHinzu(karte, {
		id: "liniennetz-rand", type: "line", source: "liniennetz",
		layout: { "line-join": "round", "line-cap": "round" },
		// interpolate: Linienbreite wächst mit dem Zoom (bei Zoom 10 → 3.5, bei 15 → 9).
		paint: { "line-color": randfarbe(), "line-width": ["interpolate", ["linear"], ["zoom"], 10, 3.5, 15, 9] }
	});
	fuegeEbeneHinzu(karte, {
		id: "liniennetz-linie", type: "line", source: "liniennetz",
		layout: { "line-join": "round", "line-cap": "round" },
		// ["get", "farbe"] nimmt die Farbe aus den Eigenschaften jeder Linie.
		paint: { "line-color": ["get", "farbe"], "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2, 15, 5] }
	});
	// Jede Haltestelle als H-Schild. Es wächst mit dem Zoom (bei Zoom 10 winzig, ab 15 gut zu treffen).
	fuegeEbeneHinzu(karte, {
		id: "haltestellen-punkte", type: "symbol", source: "haltestellen",
		layout: {
			"icon-image": "haltestellen-schild",
			"icon-size": ["interpolate", ["linear"], ["zoom"], 10, 0.3, 13, 0.6, 16, 1],
			"icon-allow-overlap": true,      // Schilder dürfen sich überlappen (sonst verschwinden welche)
			"icon-ignore-placement": true    // und verdrängen keine Straßennamen
		}
	});
	fuegeEbeneHinzu(karte, {
		id: "haltestellen-namen", type: "symbol", source: "haltestellen", minzoom: 13.5,   // Namen erst ab Zoom 13.5
		layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-offset": [0, 1.3], "text-anchor": "top", "text-optional": true },
		paint: { "text-color": document.documentElement.dataset.farbschema === "dunkel" ? "#EEF1EF" : "#1F2421", "text-halo-color": randfarbe(), "text-halo-width": 1.5 }
	});
	filtereLiniennetz(karte, zustand);
}

// Zeichnet das Haltestellen-Schild auf eine unsichtbare Leinwand (canvas) und gibt die Bildpunkte zurück.
// 48 × 48 Bildpunkte mit pixelRatio 2 = auf dem Bildschirm 24 × 24.
function haltestellenSchildBild() {
	const groesse = 48;
	const leinwand = document.createElement("canvas");
	leinwand.width = groesse;
	leinwand.height = groesse;
	const stift = leinwand.getContext("2d");
	// Kreis: gelb gefüllt mit grünem Rand.
	stift.beginPath();
	stift.arc(groesse / 2, groesse / 2, groesse / 2 - 3, 0, Math.PI * 2);
	stift.fillStyle = farbeAusVariablen("--farbe-haltestellen-schild") || "#FFD500";
	stift.fill();
	stift.lineWidth = 4;
	stift.strokeStyle = farbeAusVariablen("--farbe-haltestellen-schild-rand") || "#00703A";
	stift.stroke();
	// Grünes „H“ in die Mitte.
	stift.fillStyle = stift.strokeStyle;
	stift.font = "bold 26px Rubik, Arial, sans-serif";
	stift.textAlign = "center";
	stift.textBaseline = "middle";
	stift.fillText("H", groesse / 2, groesse / 2 + 1);
	return stift.getImageData(0, 0, groesse, groesse);
}

// Nur die gewählten Verkehrsmittel zeigen und eine ausgewählte Linie hervorheben.
function filtereLiniennetz(karte, zustand) {
	if (!karte.getLayer("liniennetz-linie")) {
		return;   // Ebenen noch nicht da
	}
	// Liste der sichtbaren Arten, z. B. ["strassenbahn", "bus"].
	const sichtbar = [];
	if (zustand.strassenbahn) { sichtbar.push("strassenbahn"); }
	if (zustand.bus) { sichtbar.push("bus"); }
	if (zustand.nacht) { sichtbar.push("nacht"); }
	// Filter: nur Linien, deren „art“ in der Liste steht.
	const linienFilter = ["in", ["get", "art"], ["literal", sichtbar]];
	karte.setFilter("liniennetz-linie", linienFilter);
	karte.setFilter("liniennetz-rand", linienFilter);
	// Haltestellen nur zeigen, wenn dort ein sichtbares Verkehrsmittel hält.
	const punktFilter = ["any",
		zustand.strassenbahn ? ["==", ["get", "strassenbahn"], true] : false,
		zustand.bus ? ["==", ["get", "bus"], true] : false,
		zustand.nacht ? ["==", ["get", "nacht"], true] : false];
	karte.setFilter("haltestellen-punkte", punktFilter);
	karte.setFilter("haltestellen-namen", punktFilter);
	// Ebene 2 (Route) sieht anders aus als Ebene 1 (Liniennetz):
	//   Ebene 1: farbige Linien kräftig, H-Schilder klein, Namen ab Zoom 13.5.
	//   Ebene 2: Netz nur noch dünn und grau im Hintergrund, H-Schilder groß zum Antippen,
	//            Namen schon ab Zoom 12.5 – hier wählt man Start, Zwischenhalt und Ziel.
	if (zustand.ebene === 2) {
		karte.setPaintProperty("liniennetz-linie", "line-color", document.documentElement.dataset.farbschema === "dunkel" ? "#59615C" : "#A9B1AC");
		karte.setPaintProperty("liniennetz-linie", "line-width", ["interpolate", ["linear"], ["zoom"], 10, 1, 15, 2.5]);
		karte.setPaintProperty("liniennetz-linie", "line-opacity", zustand.abgedunkelt ? 0.35 : 0.7);
		karte.setPaintProperty("liniennetz-rand", "line-opacity", 0);
		karte.setLayoutProperty("haltestellen-punkte", "icon-size", ["interpolate", ["linear"], ["zoom"], 10, 0.45, 13, 0.85, 16, 1.25]);
		karte.setLayerZoomRange("haltestellen-namen", 12.5, 24);
		return;
	}
	karte.setPaintProperty("liniennetz-linie", "line-color", ["get", "farbe"]);
	karte.setPaintProperty("liniennetz-linie", "line-width", ["interpolate", ["linear"], ["zoom"], 10, 2, 15, 5]);
	karte.setLayoutProperty("haltestellen-punkte", "icon-size", ["interpolate", ["linear"], ["zoom"], 10, 0.3, 13, 0.6, 16, 1]);
	karte.setLayerZoomRange("haltestellen-namen", 13.5, 24);
	// Ausgewählte Linie voll, alle anderen blass (13 % Deckkraft).
	const deckkraft = zustand.ausgewaehlt || zustand.abgedunkelt
		? ["case", ["==", ["get", "kennung"], zustand.ausgewaehlt || ""], 1, 0.13]
		: 1;
	karte.setPaintProperty("liniennetz-linie", "line-opacity", deckkraft);
	karte.setPaintProperty("liniennetz-rand", "line-opacity", deckkraft);
}


/* ---------------------------------------------------------------------
   4. ROUTE ZEICHNEN (Ergebnis von berechneRoute)
   --------------------------------------------------------------------- */
function zeichneRoute(karte, route) {
	// Alte Route und Schilder entfernen.
	["route-rand", "route-linie", "route-fussweg", "route-halte"].forEach(function (ebene) {
		if (karte.getLayer(ebene)) {
			karte.removeLayer(ebene);
		}
	});
	["route", "route-halte"].forEach(function (quelle) {
		if (karte.getSource(quelle)) {
			karte.removeSource(quelle);
		}
	});
	entferneBeschriftungen(karte);
	if (!route) {
		return;
	}
	const linien = [];
	const halte = [];
	route.abschnitte.forEach(function (abschnitt) {
		const verlauf = verlaufEinesAbschnitts(abschnitt);
		if (abschnitt.art === "fahrt") {
			const farbe = linienfarbeAufKarte(abschnitt.linie);
			linien.push(geoLinie(verlauf, { art: "fahrt", farbe: farbe }));
			// Jeder Halt als kleiner Punkt in der Linienfarbe.
			abschnitt.haltestellen.forEach(function (id, stelle) {
				const daten = haltestelle(id);
				const istEnde = stelle === 0 || stelle === abschnitt.haltestellen.length - 1;
				halte.push(geoPunkt([daten.laengengrad, daten.breitengrad], { farbe: farbe, punktfarbe: punktfarbeAufLinie(farbe), ende: istEnde }));
			});
		} else {
			linien.push(geoLinie(verlauf, { art: "fussweg" }));
		}
	});
	karte.addSource("route", { type: "geojson", data: geoSammlung(linien) });
	karte.addSource("route-halte", { type: "geojson", data: geoSammlung(halte) });
	karte.addLayer({ id: "route-rand", type: "line", source: "route", filter: ["==", ["get", "art"], "fahrt"], layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#FFFFFF", "line-width": 12 } });
	karte.addLayer({ id: "route-linie", type: "line", source: "route", filter: ["==", ["get", "art"], "fahrt"], layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": ["get", "farbe"], "line-width": 7 } });
	// Fußweg gepunktet: line-dasharray = [Strichlänge, Lückenlänge].
	karte.addLayer({ id: "route-fussweg", type: "line", source: "route", filter: ["==", ["get", "art"], "fussweg"], layout: { "line-cap": "round" }, paint: { "line-color": farbeAusVariablen("--farbe-fussweg"), "line-width": 4, "line-dasharray": [0.1, 1.8] } });
	karte.addLayer({ id: "route-halte", type: "circle", source: "route-halte", paint: { "circle-radius": ["case", ["get", "ende"], 6.5, 3.5], "circle-color": ["get", "punktfarbe"], "circle-stroke-color": ["get", "farbe"], "circle-stroke-width": ["case", ["get", "ende"], 3, 0] } });
	// Schilder: Start, Ziel und jeder Umstieg.
	const start = haltestelle(route.abschnitte[0].von);
	const ziel = haltestelle(route.abschnitte[route.abschnitte.length - 1].nach);
	setzeBeschriftung(karte, [start.laengengrad, start.breitengrad], '<div class="karten-beschriftung">' + sichererText(start.name) + "</div>");
	setzeBeschriftung(karte, [ziel.laengengrad, ziel.breitengrad], '<div class="karten-beschriftung ziel">' + sichererText(ziel.name) + "</div>");
	// Zwischenhalte (falls die Route welche hat): eigenes Schild.
	(route.zwischenhalte || []).forEach(function (id) {
		const halt = haltestelle(id);
		setzeBeschriftung(karte, [halt.laengengrad, halt.breitengrad], '<div class="karten-beschriftung zwischenhalt">' + sichererText(halt.name) + "</div>");
	});
	route.abschnitte.forEach(function (abschnitt, stelle) {
		// Umstieg = neue Fahrt mitten in der Route (aber nicht am Zwischenhalt, der hat schon ein Schild).
		if (stelle > 0 && abschnitt.art === "fahrt" && !(route.zwischenhalte || []).includes(abschnitt.von)) {
			const umstieg = haltestelle(abschnitt.von);
			setzeBeschriftung(karte, [umstieg.laengengrad, umstieg.breitengrad], '<div class="karten-beschriftung umstieg">Umstieg ' + linienZeichen(abschnitt.linie) + "</div>");
		}
	});
	// Karte auf die Route zoomen.
	zeigeAllePunkte(karte, linien.flatMap(function (linie) { return linie.geometry.coordinates; }));
}


/* ---------------------------------------------------------------------
   5. STÖRUNGSKARTE: SPERRUNG UND UMLEITUNG AUS DEM TEXT ERMITTELN
   Vorgehen:
   a) Steht in data/umleitungen.json ein genauer Eintrag? Dann den nehmen.
   b) „zwischen X und Y“ in einem Satz über eine Sperrung → Abschnitt X–Y.
   c) Sonst: Straßennamen im Text orten und den nächsten Linienabschnitt sperren.
   d) Neuer Fahrweg: schnellster Weg um die gesperrten Abschnitte herum.
   e) Haltestellen: Welche fallen aus (rotes X)? Welche fährt die Umleitung an (H-Schild)?
   Ergebnis „plan“: { linien, gesperrt: [Verläufe], kreuze: [Punkte], umleitungen: [{verlauf, farbe, versetzt}],
                      ausfallend: [{punkt, name}], bedient: [{punkt, name}], bereich: [Punkte] }
   --------------------------------------------------------------------- */
async function stoerungsPlan(meldung) {
	await ladeLiniennetz();
	const text = meldung.titel + ". " + meldung.text;
	const ersatzverkehr = /Ersatzverkehr|Busse statt Bahnen|\bSEV\b/i.test(text);
	// Betroffene Linien aus dem Netz heraussuchen.
	const linien = (meldung.linien || []).map(function (linie) {
		return liniennetz.linien.find(function (netzlinie) { return netzlinie.nummer === linie.nummer; });
	}).filter(Boolean);   // filter(Boolean) wirft leere Einträge raus
	const plan = { linien: linien, gesperrt: [], kreuze: [], umleitungen: [], ausfallend: [], bedient: [], bereich: [], ersatzverkehr: ersatzverkehr };

	// a) Genauer Eintrag in data/umleitungen.json?
	const genau = await ladeJson("data/umleitungen.json", 8000).catch(function () { return {}; });
	if (meldung.kurzname && genau[meldung.kurzname]) {
		const eintrag = genau[meldung.kurzname];
		plan.gesperrt = eintrag.gesperrt || [];
		plan.kreuze = eintrag.kreuze || [];
		plan.umleitungen = (eintrag.umleitungen || []).map(function (verlauf) { return { verlauf: verlauf, farbe: farbeAusVariablen("--farbe-mvb-gruen") }; });
		plan.bereich = plan.gesperrt.flat().concat(plan.umleitungen.flatMap(function (umleitung) { return umleitung.verlauf; }));
		// Ohne Haltestellen-Angaben: ein X an jede Stelle, an der die Bahn nicht mehr fährt.
		plan.ausfallend = plan.kreuze.map(function (punkt) { return { punkt: punkt, name: "Hier fährt die Linie nicht" }; });
		return plan;
	}

	const gesperrteWege = new Set();          // gesperrte Kanten „Haltestelle>Haltestelle“ für die Umleitungsberechnung
	const gesperrteAbschnitte = [];           // für das Zeichnen und die Umleitung
	const zuDurchsuchen = linien.length ? linien : liniennetz.linien;

	// Abschnitt einer Variante sperren (von Stelle „anfang“ bis „ende“).
	function sperre(linie, variantenNummer, anfang, ende) {
		const variante = linie.varianten[variantenNummer];
		if (ende <= anfang || ende - anfang > 15) {
			return;   // unsinnig oder viel zu lang
		}
		for (let stelle = anfang; stelle < ende; stelle++) {
			gesperrteWege.add(variante.haltestellen[stelle] + ">" + variante.haltestellen[stelle + 1]);
		}
		// Gleiche Strecke in Gegenrichtung nicht doppelt zeichnen.
		const von = variante.haltestellen[anfang];
		const nach = variante.haltestellen[ende];
		const schonDa = gesperrteAbschnitte.some(function (abschnitt) {
			return (abschnitt.von === nach && abschnitt.nach === von) || (abschnitt.von === von && abschnitt.nach === nach);
		});
		if (!schonDa) {
			gesperrteAbschnitte.push({
				linie: linie,
				von: von,
				nach: nach,
				verlauf: verlaufZwischen(linie.kennung, variantenNummer, von, nach),
				// Haltestellen ZWISCHEN Anfang und Ende: Hier hält die Linie nicht mehr.
				zwischenhalte: variante.haltestellen.slice(anfang + 1, ende)
			});
		}
	}

	// b) „zwischen X und Y“ suchen.
	const paare = findeZwischenPaare(text);
	paare.forEach(function (paar) {
		let gefunden = false;
		zuDurchsuchen.forEach(function (linie) {
			linie.varianten.forEach(function (variante, variantenNummer) {
				// Stelle der beiden Haltestellen in dieser Variante (gleicher Grundname zählt).
				const stelleA = variante.haltestellen.findIndex(function (id) { return grundname(haltestelle(id).name) === paar.a; });
				const stelleB = variante.haltestellen.findIndex(function (id) { return grundname(haltestelle(id).name) === paar.b; });
				if (stelleA >= 0 && stelleB >= 0) {
					sperre(linie, variantenNummer, Math.min(stelleA, stelleB), Math.max(stelleA, stelleB));
					gefunden = true;
				}
			});
		});
		// Keine Linie fährt mehr zwischen beiden (Fahrplan zeigt schon die Umleitung):
		// dann den gesperrten Abschnitt direkt zwischen den Haltestellen zeichnen.
		if (!gefunden) {
			const idA = Object.keys(liniennetz.haltestellen).find(function (id) { return grundname(haltestelle(id).name) === paar.a; });
			const idB = Object.keys(liniennetz.haltestellen).find(function (id) { return grundname(haltestelle(id).name) === paar.b; });
			const a = haltestelle(idA);
			const b = haltestelle(idB);
			if (entfernungInMetern(a.breitengrad, a.laengengrad, b.breitengrad, b.laengengrad) < 3000) {
				gesperrteAbschnitte.push({ linie: linien[0] || null, von: idA, nach: idB, verlauf: [[a.laengengrad, a.breitengrad], [b.laengengrad, b.breitengrad]], zwischenhalte: [] });
			}
		}
	});

	// c) Keine Paare gefunden? Straßennamen orten.
	if (!gesperrteAbschnitte.length) {
		const strassen = findeStrassennamen(meldung.titel + ". " + String(meldung.text).slice(0, 420));
		for (const strasse of strassen.slice(0, 2)) {
			const orte = (await sucheOrte(strasse)).filter(function (ort) { return ort.art === "adresse"; }).slice(0, 4);
			for (const ort of orte) {
				const vorher = gesperrteAbschnitte.length;
				zuDurchsuchen.forEach(function (linie) {
					linie.varianten.forEach(function (variante, variantenNummer) {
						// Den Abschnitt (Halt zu Halt) finden, der der Straße am nächsten liegt.
						let besteStelle = -1;
						let kleinsterAbstand = Infinity;
						for (let stelle = 0; stelle < variante.haltestellen.length - 1; stelle++) {
							const abstand = abstandZuAbschnitt(ort, haltestelle(variante.haltestellen[stelle]), haltestelle(variante.haltestellen[stelle + 1]));
							if (abstand < kleinsterAbstand) {
								kleinsterAbstand = abstand;
								besteStelle = stelle;
							}
						}
						const erlaubterAbstand = linien.length ? 700 : 350;
						if (besteStelle >= 0 && kleinsterAbstand < erlaubterAbstand) {
							sperre(linie, variantenNummer, besteStelle, besteStelle + 1);
						}
					});
				});
				// Treffer? Dann Kreuz genau an die Straße und aufhören.
				if (gesperrteAbschnitte.length > vorher) {
					plan.kreuze.push([ort.laengengrad, ort.breitengrad]);
					break;
				}
			}
			if (plan.kreuze.length) {
				break;
			}
		}
	}

	// Gesperrte Verläufe übernehmen. Steht schon ein Kreuz an der georteten Straße, reicht das.
	const kreuzAnStrasse = plan.kreuze.length > 0;
	gesperrteAbschnitte.forEach(function (abschnitt) {
		plan.gesperrt.push(abschnitt.verlauf);
		if (kreuzAnStrasse) {
			return;
		}
		// Sonst ein Kreuz in die Mitte des Abschnitts – aber nur, wenn in der Nähe noch keins steht.
		const mitte = mittelpunkt(abschnitt.verlauf);
		const nahesKreuz = plan.kreuze.some(function (kreuz) { return Math.abs(kreuz[0] - mitte[0]) < 0.006 && Math.abs(kreuz[1] - mitte[1]) < 0.004; });
		if (!nahesKreuz) {
			plan.kreuze.push(mitte);
		}
	});

	// d) Neuer Fahrweg für jeden gesperrten Abschnitt.
	const ausfallendeIds = new Set();   // Haltestellen, an denen die Linie nicht mehr hält
	const bedienteIds = new Set();      // Haltestellen, die die Umleitung anfährt
	gesperrteAbschnitte.forEach(function (abschnitt) {
		abschnitt.zwischenhalte.forEach(function (id) { ausfallendeIds.add(id); });
		if (!abschnitt.linie) {
			return;
		}
		// Anfang und Ende des gesperrten Abschnitts werden weiter angefahren.
		bedienteIds.add(abschnitt.von);
		bedienteIds.add(abschnitt.nach);
		// Ersatzverkehr für Straßenbahnen: Busse fahren ungefähr dieselbe Strecke – daneben zeichnen.
		if (ersatzverkehr && abschnitt.linie.verkehrsmittel === "strassenbahn") {
			plan.umleitungen.push({ verlauf: abschnitt.verlauf, farbe: farbeAusVariablen("--farbe-linie-ersatzverkehr"), versetzt: true, name: "Ersatzverkehr" });
			return;
		}
		const route = berechneRoute(abschnitt.von, abschnitt.nach, { nachtlinien: true, gesperrt: gesperrteWege });
		if (route) {
			plan.umleitungen.push({
				verlauf: route.abschnitte.flatMap(verlaufEinesAbschnitts),
				farbe: linienfarbeAufKarte({ nummer: abschnitt.linie.nummer, verkehrsmittel: abschnitt.linie.verkehrsmittel }),
				name: "Umleitung " + abschnitt.linie.nummer
			});
			// Jede Haltestelle auf dem neuen Fahrweg wird bedient.
			route.abschnitte.forEach(function (teil) {
				(teil.haltestellen || [teil.von, teil.nach]).forEach(function (id) { bedienteIds.add(id); });
			});
		}
	});

	// e) Haltestellen-Zeichen. Bahnsteige derselben Haltestelle (gleicher Name) nur einmal zeigen.
	function zeichenListe(ids, ohneNamen) {
		const schonGezeigt = new Set();
		const liste = [];
		ids.forEach(function (id) {
			const daten = haltestelle(id);
			const name = daten ? grundname(daten.name) : "";
			if (!daten || schonGezeigt.has(name) || ohneNamen.has(name)) {
				return;
			}
			schonGezeigt.add(name);
			liste.push({ punkt: [daten.laengengrad, daten.breitengrad], name: name });
		});
		return liste;
	}
	plan.bedient = zeichenListe(bedienteIds, new Set());
	// Was die Umleitung anfährt, fällt nicht aus – also kein X.
	plan.ausfallend = zeichenListe(ausfallendeIds, new Set(plan.bedient.map(function (eintrag) { return eintrag.name; })));
	// Kein Zwischenhalt fällt aus (z. B. nur ein Stück Straße gesperrt)? Dann ein X an die Sperrstelle.
	if (!plan.ausfallend.length) {
		plan.ausfallend = plan.kreuze.map(function (punkt) { return { punkt: punkt, name: "Hier fährt die Linie nicht" }; });
	}

	// Bereich, den die Karte zeigen soll.
	plan.bereich = plan.gesperrt.flat().concat(plan.umleitungen.flatMap(function (umleitung) { return umleitung.verlauf; }));
	if (!plan.bereich.length) {
		linien.forEach(function (linie) { plan.bereich.push(...linie.varianten[0].verlauf); });
	}
	return plan;
}

// Findet „zwischen X und Y“ in Sätzen, die eine Sperrung beschreiben. Gibt Grundnamen zurück.
function findeZwischenPaare(text) {
	const paare = [];
	const muster = /zwischen\s+(?:den\s+Haltestellen\s+|der\s+Haltestelle\s+)?([^.;:!?]{3,90})/gi;
	let treffer;
	while ((treffer = muster.exec(text)) !== null && paare.length < 2) {
		// Den ganzen Satz um den Treffer herum ansehen.
		const satzAnfang = text.lastIndexOf(".", treffer.index) + 1;
		const satzEnde = text.indexOf(".", treffer.index + treffer[0].length);
		const satz = text.slice(satzAnfang, satzEnde < 0 ? undefined : satzEnde);
		// Nur Sätze über Sperrungen (nicht „Linie 1 fährt zwischen … und …“).
		if (!/keine|nicht|gesperrt|Sperrung|unterbrochen|Ersatzverkehr|Busse statt|umgeleitet|Umleitung/i.test(satz)) {
			continue;
		}
		// Bei „und“ oder „bis“ trennen.
		const teile = treffer[1].split(/\s+(?:und|bis)\s+/);
		if (teile.length < 2) {
			continue;
		}
		const a = haltestelleAmTextanfang(teile[0]);
		const b = haltestelleAmTextanfang(teile[1]);
		if (a && b && a !== b) {
			paare.push({ a: a, b: b });
		}
	}
	return paare;
}

// Welche Haltestelle steht am Anfang dieses Textstücks? (längster passender Name gewinnt)
function haltestelleAmTextanfang(textstueck) {
	const gesucht = suchform(textstueck);
	let bester = null;
	Object.values(liniennetz.haltestellen).forEach(function (daten) {
		const name = grundname(daten.name);
		const form = suchform(name);
		if (form.length >= 4 && (gesucht === form || gesucht.startsWith(form + " ")) && (!bester || form.length > suchform(bester).length)) {
			bester = name;
		}
	});
	return bester;
}

// Findet Straßennamen wie „Lübecker Straße“ oder „Breiter Weg“.
function findeStrassennamen(text) {
	const muster = /([A-ZÄÖÜ][a-zäöüß\-]+(?:straße|weg|allee|platz|ring|chaussee|brücke|graseweg)|(?:[A-ZÄÖÜ][a-zäöüß]+er|Breiter|Alter)\s(?:Straße|Weg|Platz|Ring|Markt|Graseweg|Chaussee|Brücke))/g;
	const gefunden = new Set();   // Set = jede Straße nur einmal
	let treffer;
	while ((treffer = muster.exec(text)) !== null) {
		gefunden.add(treffer[1]);
	}
	return Array.from(gefunden);
}

// Abstand (Meter, ungefähr) eines Ortes zu einer geraden Strecke zwischen zwei Haltestellen.
function abstandZuAbschnitt(ort, haltA, haltB) {
	// Grad in Meter umrechnen (in Magdeburg: 1° Länge ≈ 68 km, 1° Breite ≈ 111 km).
	const ax = (haltA.laengengrad - ort.laengengrad) * 68000;
	const ay = (haltA.breitengrad - ort.breitengrad) * 111000;
	const bx = (haltB.laengengrad - ort.laengengrad) * 68000;
	const by = (haltB.breitengrad - ort.breitengrad) * 111000;
	const dx = bx - ax;
	const dy = by - ay;
	const laengeQuadrat = dx * dx + dy * dy || 1;
	// Anteil t (0 bis 1): wo auf der Strecke liegt der nächste Punkt zum Ort?
	const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / laengeQuadrat));
	return Math.hypot(ax + t * dx, ay + t * dy);
}

// Mittelpunkt eines Verlaufs (bei zwei Punkten genau die Mitte).
function mittelpunkt(verlauf) {
	if (verlauf.length === 2) {
		return [(verlauf[0][0] + verlauf[1][0]) / 2, (verlauf[0][1] + verlauf[1][1]) / 2];
	}
	return verlauf[Math.floor(verlauf.length / 2)];
}


/* ---------------------------------------------------------------------
   6. STÖRUNGSKARTE ZEICHNEN
   --------------------------------------------------------------------- */
function zeichneStoerung(karte, plan) {
	const dunkel = document.documentElement.dataset.farbschema === "dunkel";
	// Betroffene Linien blass im Hintergrund – zur Orientierung.
	const hintergrund = [];
	plan.linien.forEach(function (linie) {
		linie.varianten.forEach(function (variante) {
			hintergrund.push(geoLinie(variante.verlauf, { farbe: linienfarbeAufKarte(linie) }));
		});
	});
	setzeQuelle(karte, "stoerung-linien", geoSammlung(hintergrund));
	setzeQuelle(karte, "stoerung-umleitung", geoSammlung(plan.umleitungen.map(function (umleitung) {
		return geoLinie(umleitung.verlauf, { farbe: umleitung.farbe, versetzt: umleitung.versetzt ? 1 : 0, name: umleitung.name || "Umleitung" });
	})));
	fuegeEbeneHinzu(karte, { id: "stoerung-linien", type: "line", source: "stoerung-linien", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": ["get", "farbe"], "line-width": 4, "line-opacity": 0.35 } });
	// Neuer Fahrweg: farbig gestrichelt, bei Ersatzverkehr um 11 Pixel versetzt neben der Strecke.
	fuegeEbeneHinzu(karte, { id: "stoerung-umleitung-rand", type: "line", source: "stoerung-umleitung", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": randfarbe(), "line-width": 11, "line-offset": ["*", ["get", "versetzt"], 11] } });
	fuegeEbeneHinzu(karte, { id: "stoerung-umleitung", type: "line", source: "stoerung-umleitung", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": ["get", "farbe"], "line-width": 6, "line-dasharray": [2.2, 1.1], "line-offset": ["*", ["get", "versetzt"], 11] } });
	// Beschriftung entlang des neuen Fahrwegs.
	fuegeEbeneHinzu(karte, { id: "stoerung-umleitung-name", type: "symbol", source: "stoerung-umleitung", layout: { "symbol-placement": "line", "text-field": ["get", "name"], "text-font": ["Noto Sans Bold"], "text-size": 12 }, paint: { "text-color": dunkel ? "#EEF1EF" : "#1F2421", "text-halo-color": randfarbe(), "text-halo-width": 2 } });
	// Nur zwei Zeichen: rotes X = Linie hält hier nicht mehr, H-Schild = Haltestelle wird angefahren.
	entferneBeschriftungen(karte);
	plan.ausfallend.forEach(function (eintrag) {
		setzeBeschriftung(karte, eintrag.punkt, '<div class="karten-x" title="' + sichererText(eintrag.name) + ' – entfällt">✕</div>', true);
	});
	plan.bedient.forEach(function (eintrag) {
		setzeBeschriftung(karte, eintrag.punkt, '<div class="karten-h" title="' + sichererText(eintrag.name) + ' – wird angefahren">H</div>', true);
	});
	// Nur beim ersten Mal auf den Bereich zoomen (nicht nach Hell/Dunkel-Wechsel).
	if (!karte.schonGezoomt) {
		zeigeAllePunkte(karte, plan.bereich.concat(plan.ausfallend.map(function (eintrag) { return eintrag.punkt; })));
		karte.schonGezoomt = true;
	}
}
