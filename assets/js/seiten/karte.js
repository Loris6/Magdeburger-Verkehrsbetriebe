/* =====================================================================
   seiten/karte.js – NUR FÜR karte.html (interaktive Karte)

   Ebene 1: das komplette Liniennetz. Straßenbahn, Bus und Nacht lassen
            sich ein- und ausschalten. Eine Linie anklicken zeigt ihren Verlauf.
   Ebene 2: Haltestellen (H-Schilder) auf der Karte antippen und als Start,
            Zwischenhalt oder Ziel wählen. Zwischenhalte bekommen eine
            Aufenthaltsdauer, dazu eine Abfahrtszeit. Berechnet wird der
            schnellste Weg mit allen Umstiegen; jede Fahrt mit echter Abfahrt.

   LEGENDE
     1. Zustand (was ist gerade eingestellt?)
     2. Karte starten
     3. Ebene wechseln
     4. Seitenleiste Ebene 1 (Linien)
     5. Seitenleiste Ebene 2 (Start, Zwischenhalte, Ziel, Abfahrtszeit)
     6. Route berechnen (Stück für Stück) und echte Abfahrten holen
     7. Klicks in der Seitenleiste
   ===================================================================== */

document.addEventListener("DOMContentLoaded", async function () {

	/* -----------------------------------------------------------------
	   1. ZUSTAND
	   ----------------------------------------------------------------- */
	const zustand = {
		ebene: 1,               // 1 = Liniennetz, 2 = Route
		strassenbahn: true,     // Straßenbahnen sichtbar?
		bus: false,             // Busse sichtbar?
		nacht: false,           // Nachtlinien sichtbar?
		ausgewaehlt: null,      // Kennung der angeklickten Linie, z. B. "strassenbahn-9"
		richtung: 0,            // welche Variante (Fahrtrichtung) der Linie gezeigt wird
		start: null,            // Start-Haltestelle (Kennung) für Ebene 2
		zwischenhalte: [],      // Zwischenhalte: [{ id: Kennung oder null, aufenthalt: Minuten }]
		ziel: null,             // Ziel-Haltestelle (Kennung) für Ebene 2
		abfahrtZeit: "",        // gewünschte Abfahrt „HH:MM“ – leer = jetzt
		route: null,            // berechnete Route
		abgedunkelt: false      // Netz blass, weil eine Route gezeigt wird
	};
	const kopf = document.querySelector("#seitenleiste-kopf");        // oberer Teil der Seitenleiste
	const inhalt = document.querySelector("#seitenleiste-inhalt");    // unterer, scrollbarer Teil
	let startFeld = null;                                             // Eingabefeld Start (Ebene 2)
	let zielFeld = null;                                              // Eingabefeld Ziel (Ebene 2)
	let zwischenFelder = [];                                          // Eingabefelder der Zwischenhalte
	let berechnungsNummer = 0;                                        // um veraltete Live-Abfragen zu verwerfen

	// Linie aus der Adresse übernehmen (karte.html?linie=strassenbahn-9).
	await ladeLiniennetz();
	const linieAusAdresse = leseAusAdresse("linie");
	if (linieAusAdresse && linieMitKennung(linieAusAdresse)) {
		const linie = linieMitKennung(linieAusAdresse);
		zustand.ausgewaehlt = linieAusAdresse;
		zustand.strassenbahn = linie.verkehrsmittel === "strassenbahn" && !istNachtlinie(linie.nummer);
		zustand.bus = linie.verkehrsmittel === "bus" && !istNachtlinie(linie.nummer);
		zustand.nacht = istNachtlinie(linie.nummer);
	}


	/* -----------------------------------------------------------------
	   2. KARTE STARTEN
	   Die Zeichen-Funktion läuft nach jedem Laden des Kartenstils.
	   ----------------------------------------------------------------- */
	const karte = erstelleKarte(document.querySelector("#karte"), function (karte) {
		zeichneLiniennetz(karte, zustand);
		if (zustand.ebene === 2 && zustand.route) {
			zeichneRoute(karte, zustand.route);
		}
		if (zustand.ausgewaehlt) {
			zeigeLinieAufKarte();
		}
	});

	// Klick auf eine Haltestelle: kleines Fenster mit Linien und Knöpfen.
	karte.on("click", "haltestellen-punkte", function (ereignis) {
		const id = ereignis.features[0].properties.id;
		const daten = haltestelle(id);
		const popup = new maplibregl.Popup({ maxWidth: "300px" })
			.setLngLat(ereignis.lngLat)
			.setHTML('<div class="haltestellen-popup"><strong>' + sichererText(daten.name) + barrierefreiheitsZeichen(daten.name) + "</strong>" +
				linienGruppen(linienAnHaltestelle(id).map(function (linie) { return { nummer: linie.nummer, verkehrsmittel: linie.verkehrsmittel }; })) +
				// Drei Rollen für diese Haltestelle in der Route – plus die Abfahrtstafel.
				'<div class="haltestellen-popup-knoepfe">' +
				'<button class="knopf knopf-gruen knopf-klein" data-aktion="start">Start</button>' +
				'<button class="knopf knopf-umrandet knopf-klein" data-aktion="zwischenhalt">Zwischenhalt</button>' +
				'<button class="knopf knopf-umrandet knopf-klein" data-aktion="ziel">Ziel</button>' +
				'<a class="knopf knopf-umrandet knopf-klein" href="abfahrten.html?haltestelle=' + encodeURIComponent(id) + '">' + symbol("uhr") + "Abfahrten</a></div></div>")
			.addTo(karte);
		// Knöpfe im Popup.
		popup.getElement().addEventListener("click", function (klick) {
			const knopf = klick.target.closest("[data-aktion]");
			if (!knopf) {
				return;
			}
			popup.remove();
			wechsleEbene(2);
			if (knopf.dataset.aktion === "zwischenhalt") {
				// Leeren Zwischenhalt füllen oder einen neuen anhängen (5 Minuten Aufenthalt).
				const leer = zustand.zwischenhalte.find(function (halt) { return !halt.id; });
				if (leer) {
					leer.id = id;
				} else {
					zustand.zwischenhalte.push({ id: id, aufenthalt: 5 });
				}
				seitenleisteEbeneZwei();
				berechne();
				return;
			}
			setzePunkt(knopf.dataset.aktion, id);
		});
	});

	// Klick auf eine Linie (in Ebene 1): Linie auswählen.
	karte.on("click", "liniennetz-linie", function (ereignis) {
		if (zustand.ebene !== 1) {
			return;
		}
		const kennung = ereignis.features[0].properties.kennung;
		waehleLinie(kennung === zustand.ausgewaehlt ? null : kennung);
	});

	// Mauszeiger als Hand über Linien und Haltestellen.
	["haltestellen-punkte", "liniennetz-linie"].forEach(function (ebene) {
		karte.on("mouseenter", ebene, function () { karte.getCanvas().style.cursor = "pointer"; });
		karte.on("mouseleave", ebene, function () { karte.getCanvas().style.cursor = ""; });
	});


	/* -----------------------------------------------------------------
	   3. EBENE WECHSELN
	   ----------------------------------------------------------------- */
	// Zusätzlich ein Ebenen-Schalter direkt auf der Karte (oben links) – so sieht man sofort,
	// dass es zwei Ebenen gibt. Er macht dasselbe wie die Knöpfe in der Seitenleiste.
	const kartenSchalter = document.createElement("div");
	kartenSchalter.className = "maplibregl-ctrl karte-ebenen-schalter";
	kartenSchalter.setAttribute("role", "group");
	kartenSchalter.setAttribute("aria-label", "Ebene wählen");
	kartenSchalter.innerHTML =
		'<button type="button" data-ebene="1" class="aktiv">' + symbol("ebenen") + "<span>Liniennetz</span></button>" +
		'<button type="button" data-ebene="2">' + symbol("route") + "<span>Route</span></button>";
	karte.addControl({ onAdd: function () { return kartenSchalter; }, onRemove: function () { kartenSchalter.remove(); } }, "top-left");
	kartenSchalter.addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest("button[data-ebene]");
		if (knopf) {
			wechsleEbene(Number(knopf.dataset.ebene));
		}
	});

	function wechsleEbene(ebene) {
		zustand.ebene = ebene;
		// Knöpfe „Ebene 1 / Ebene 2“ markieren (Seitenleiste und Karte).
		document.querySelectorAll("#ebenen button, .karte-ebenen-schalter button").forEach(function (knopf) {
			knopf.classList.toggle("aktiv", Number(knopf.dataset.ebene) === ebene);
			knopf.setAttribute("aria-pressed", Number(knopf.dataset.ebene) === ebene);
		});
		document.querySelector("#karte").dataset.ebene = ebene;
		if (ebene === 1) {
			zeichneRoute(karte, null);            // Route entfernen
			zustand.abgedunkelt = false;
		} else {
			zustand.ausgewaehlt = null;           // Linienauswahl aufheben
			zustand.abgedunkelt = !!zustand.route;
			if (zustand.route) {
				zeichneRoute(karte, zustand.route);
			}
		}
		filtereLiniennetz(karte, zustand);
		zeichneSeitenleiste();
	}

	document.querySelector("#ebenen").addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest("button");
		if (knopf) {
			wechsleEbene(Number(knopf.dataset.ebene));
		}
	});

	function zeichneSeitenleiste() {
		if (zustand.ebene === 1) {
			seitenleisteEbeneEins();
		} else {
			seitenleisteEbeneZwei();
		}
	}


	/* -----------------------------------------------------------------
	   4. SEITENLEISTE EBENE 1 – Linien
	   ----------------------------------------------------------------- */
	function seitenleisteEbeneEins() {
		// Oben: Verkehrsmittel ein-/ausschalten.
		kopf.innerHTML = '<div class="auswahl-knoepfe" style="margin:0">' +
			'<button class="auswahl-knopf' + (zustand.strassenbahn ? " aktiv" : "") + '" data-verkehrsmittel="strassenbahn">' + verkehrsmittelZeichen("strassenbahn") + "Straßenbahn</button>" +
			'<button class="auswahl-knopf' + (zustand.bus ? " aktiv" : "") + '" data-verkehrsmittel="bus">' + verkehrsmittelZeichen("bus") + "Bus</button>" +
			'<button class="auswahl-knopf' + (zustand.nacht ? " aktiv" : "") + '" data-verkehrsmittel="nacht">Nacht</button></div>';

		// Eine Linie ist ausgewählt → ihren Verlauf mit allen Haltestellen zeigen.
		if (zustand.ausgewaehlt) {
			const linie = linieMitKennung(zustand.ausgewaehlt);
			const variante = linie.varianten[Math.min(zustand.richtung, linie.varianten.length - 1)];
			const farbe = linienfarbeAufKarte(linie);
			inhalt.innerHTML =
				"<h3>" + linienZeichen(linie, "gross") + " Richtung " + sichererText(variante.ziel) + "</h3>" +
				// Knöpfe für jede Fahrtrichtung.
				'<div class="auswahl-knoepfe">' + linie.varianten.map(function (andere, nummer) {
					return '<button class="auswahl-knopf' + (nummer === zustand.richtung ? " aktiv" : "") + '" data-richtung="' + nummer + '">→ ' + sichererText(andere.ziel) + "</button>";
				}).join("") + "</div>" +
				'<p class="datum-zeile">' + variante.haltestellen.length + " Haltestellen · ca. " + variante.fahrzeiten[variante.fahrzeiten.length - 1] + " Minuten</p>" +
				// Haltestellen untereinander mit farbiger Linie (--linienfarbe, style.css 17).
				'<ul class="haltestellen-liste" style="--linienfarbe:' + farbe + '">' + variante.haltestellen.map(function (id, stelle) {
					return '<li data-haltestelle="' + id + '">' + sichererText(haltestelle(id).name) + barrierefreiheitsZeichen(haltestelle(id).name) + (stelle ? ' <small class="datum-zeile">+' + variante.fahrzeiten[stelle] + " Min.</small>" : "") + "</li>";
				}).join("") + "</ul>" +
				'<p style="margin-top:16px"><button class="knopf knopf-umrandet knopf-klein" data-aktion="alle-linien">' + symbol("pfeilLinks") + "Alle Linien</button></p>";
			return;
		}

		// Keine Linie ausgewählt → alle Linien als Zeichen zum Anklicken.
		let html = '<p class="datum-zeile">Komplettes Liniennetz der MVB. Linie antippen, um ihren Verlauf zu sehen – oder eine Haltestelle auf der Karte für „Von hier / Nach hier“.</p>';
		const gruppen = [
			["Straßenbahn", zustand.strassenbahn, function (linie) { return linie.verkehrsmittel === "strassenbahn" && !istNachtlinie(linie.nummer); }],
			["Bus", zustand.bus, function (linie) { return linie.verkehrsmittel === "bus" && !istNachtlinie(linie.nummer); }],
			["Nachtlinien", zustand.nacht, function (linie) { return istNachtlinie(linie.nummer); }]
		];
		gruppen.forEach(function ([titel, sichtbar, passt]) {
			if (!sichtbar) {
				return;
			}
			html += '<div class="zwischentitel">' + titel + '</div><div class="linien-auswahl">' +
				liniennetz.linien.filter(passt).map(function (linie) {
					return '<button data-linie="' + linie.kennung + '">' + linienZeichen(linie) + "</button>";
				}).join("") + "</div>";
		});
		inhalt.innerHTML = html;
	}

	function waehleLinie(kennung) {
		zustand.ausgewaehlt = kennung;
		zustand.richtung = 0;
		filtereLiniennetz(karte, zustand);
		seitenleisteEbeneEins();
		if (kennung) {
			zeigeLinieAufKarte();
		}
	}

	// Karte auf die ausgewählte Linie zoomen.
	function zeigeLinieAufKarte() {
		const linie = linieMitKennung(zustand.ausgewaehlt);
		zeigeAllePunkte(karte, linie.varianten[Math.min(zustand.richtung, linie.varianten.length - 1)].verlauf);
	}


	/* -----------------------------------------------------------------
	   5. SEITENLEISTE EBENE 2 – Start, Zwischenhalte, Ziel und Abfahrtszeit
	   ----------------------------------------------------------------- */
	// Ein Eingabefeld für eine Haltestelle (HTML). kennung = id des <label>.
	function haltestellenFeld(kennung, beschriftung) {
		return '<label class="feld" id="' + kennung + '"><span class="feld-beschriftung">' + beschriftung + "</span>" +
			'<input class="feld-eingabe" type="text" autocomplete="off" placeholder="Haltestelle oder auf der Karte antippen"><div class="vorschlaege" hidden></div></label>';
	}

	function seitenleisteEbeneZwei() {
		kopf.innerHTML =
			haltestellenFeld("karte-start", "Start") +
			// Jeder Zwischenhalt: Haltestelle, Aufenthalt in Minuten, Entfernen-Knopf.
			zustand.zwischenhalte.map(function (halt, nummer) {
				return '<div class="zwischenhalt-zeile">' + haltestellenFeld("karte-zwischen-" + nummer, "Zwischenhalt " + (nummer + 1)) +
					'<label class="feld aufenthalt-feld"><span class="feld-beschriftung">Aufenthalt</span>' +
					'<span class="aufenthalt-eingabe"><input class="feld-eingabe" type="number" min="0" max="600" step="1" value="' + halt.aufenthalt + '" data-aufenthalt="' + nummer + '"> Min.</span></label>' +
					'<button class="symbol-knopf" type="button" data-entfernen="' + nummer + '" aria-label="Zwischenhalt entfernen">' + symbol("schliessen") + "</button></div>";
			}).join("") +
			'<button class="text-knopf" type="button" id="zwischenhalt-dazu">+ Zwischenhalt hinzufügen</button>' +
			haltestellenFeld("karte-ziel", "Ziel") +
			// Abfahrtszeit: leer = jetzt.
			'<div class="karten-zeit-zeile">' +
			'<label class="feld"><span class="feld-beschriftung">Abfahrt</span><input class="feld-eingabe" type="time" id="karte-abfahrt" value="' + zustand.abfahrtZeit + '"></label>' +
			'<button class="text-knopf" type="button" id="karte-jetzt">Jetzt</button>' +
			'<button class="tausch-knopf" type="button" id="karte-tauschen" aria-label="Start und Ziel tauschen">' + symbol("tauschen") + "</button></div>" +
			'<label class="ankreuzfeld"><input type="checkbox" id="nachtlinien"' + (zustand.nachtlinienErlaubt ? " checked" : "") + "><span>Nachtlinien einbeziehen</span></label>";

		// Eingabefelder mit Vorschlägen (bausteine.js, Abschnitt 1).
		startFeld = haltestellenEingabe(kopf.querySelector("#karte-start"), { beiAuswahl: function (ort) { setzePunkt("start", ort.id); } });
		zielFeld = haltestellenEingabe(kopf.querySelector("#karte-ziel"), { beiAuswahl: function (ort) { setzePunkt("ziel", ort.id); } });
		zwischenFelder = zustand.zwischenhalte.map(function (halt, nummer) {
			const feld = haltestellenEingabe(kopf.querySelector("#karte-zwischen-" + nummer), {
				beiAuswahl: function (ort) {
					halt.id = ort.id;
					berechne();
				}
			});
			if (halt.id) {
				feld.setze({ id: halt.id, name: haltestelle(halt.id).name });
			}
			return feld;
		});
		if (zustand.start) {
			startFeld.setze({ id: zustand.start, name: haltestelle(zustand.start).name });
		}
		if (zustand.ziel) {
			zielFeld.setze({ id: zustand.ziel, name: haltestelle(zustand.ziel).name });
		}

		// Knöpfe und Felder im Kopf.
		kopf.querySelector("#zwischenhalt-dazu").addEventListener("click", function () {
			zustand.zwischenhalte.push({ id: null, aufenthalt: 5 });
			seitenleisteEbeneZwei();
			kopf.querySelector("#karte-zwischen-" + (zustand.zwischenhalte.length - 1) + " input").focus();
		});
		kopf.querySelectorAll("[data-entfernen]").forEach(function (knopf) {
			knopf.addEventListener("click", function () {
				// splice(stelle, 1) entfernt genau einen Eintrag aus der Liste.
				zustand.zwischenhalte.splice(Number(knopf.dataset.entfernen), 1);
				seitenleisteEbeneZwei();
				berechne();
			});
		});
		kopf.querySelectorAll("[data-aufenthalt]").forEach(function (feld) {
			feld.addEventListener("change", function () {
				zustand.zwischenhalte[Number(feld.dataset.aufenthalt)].aufenthalt = Math.max(0, Number(feld.value) || 0);
				berechne();
			});
		});
		kopf.querySelector("#karte-abfahrt").addEventListener("change", function (ereignis) {
			zustand.abfahrtZeit = ereignis.target.value;
			berechne();
		});
		kopf.querySelector("#karte-jetzt").addEventListener("click", function () {
			zustand.abfahrtZeit = "";
			kopf.querySelector("#karte-abfahrt").value = "";
			berechne();
		});
		kopf.querySelector("#karte-tauschen").addEventListener("click", function () {
			const alterStart = zustand.start;
			zustand.start = zustand.ziel;
			zustand.ziel = alterStart;
			zustand.zwischenhalte.reverse();   // Zwischenhalte in umgekehrter Reihenfolge
			seitenleisteEbeneZwei();
			berechne();
		});
		kopf.querySelector("#nachtlinien").addEventListener("change", function (ereignis) {
			zustand.nachtlinienErlaubt = ereignis.target.checked;
			berechne();
		});
		if (!zustand.route) {
			inhalt.innerHTML = '<p class="datum-zeile">Tippe auf der Karte ein H-Schild an und wähle „Start“, „Zwischenhalt“ oder „Ziel“ – oder tippe die Haltestelle oben ein. Berechnet wird der schnellste Weg mit allen Umstiegen und echten Abfahrtszeiten.</p>';
		}
	}

	// Start oder Ziel setzen und neu berechnen.
	function setzePunkt(welcher, haltestellenId) {
		zustand[welcher] = haltestellenId;   // zustand["start"] ist dasselbe wie zustand.start
		const feld = welcher === "start" ? startFeld : zielFeld;
		if (feld) {
			feld.setze({ id: haltestellenId, name: haltestelle(haltestellenId).name });
		}
		berechne();
	}

	// Gewünschte Abfahrt als Datum: heute um „HH:MM“ – oder jetzt.
	function gewuenschteAbfahrt() {
		if (!zustand.abfahrtZeit) {
			return new Date();
		}
		const [stunden, minuten] = zustand.abfahrtZeit.split(":").map(Number);
		const zeit = new Date();
		zeit.setHours(stunden, minuten, 0, 0);
		// Schon mehr als eine Stunde vorbei? Dann ist morgen gemeint.
		if (zeit.getTime() < Date.now() - 60 * 60000) {
			zeit.setDate(zeit.getDate() + 1);
		}
		return zeit;
	}


	/* -----------------------------------------------------------------
	   6. ROUTE BERECHNEN UND ECHTE ABFAHRTEN HOLEN
	   Mit Zwischenhalten wird Stück für Stück gerechnet:
	   Start → Zwischenhalt 1 → Zwischenhalt 2 → … → Ziel.
	   ----------------------------------------------------------------- */
	async function berechne() {
		// Nur Zwischenhalte mit gewählter Haltestelle zählen.
		const zwischenhalte = zustand.zwischenhalte.filter(function (halt) { return halt.id; });
		if (!zustand.start || !zustand.ziel) {
			return;
		}
		const punkte = [zustand.start].concat(zwischenhalte.map(function (halt) { return halt.id; }), [zustand.ziel]);
		// Zwischen 23 und 4 Uhr Nachtlinien automatisch einbeziehen.
		const stunde = gewuenschteAbfahrt().getHours();
		const nachtlinien = zustand.nachtlinienErlaubt || stunde >= 23 || stunde < 4;

		// Jedes Teilstück einzeln berechnen (schnellster Weg von Punkt zu Punkt).
		const teilstuecke = [];
		for (let nummer = 0; nummer < punkte.length - 1; nummer++) {
			if (punkte[nummer] === punkte[nummer + 1]) {
				continue;   // gleiche Haltestelle zweimal hintereinander → nichts zu fahren
			}
			const teil = berechneRoute(punkte[nummer], punkte[nummer + 1], { nachtlinien: nachtlinien });
			if (!teil) {
				teilstuecke.length = 0;
				break;
			}
			teil.zwischenhaltDanach = nummer < zwischenhalte.length ? zwischenhalte[nummer] : null;
			teilstuecke.push(teil);
		}
		const aufenthalte = zwischenhalte.reduce(function (summe, halt) { return summe + halt.aufenthalt; }, 0);
		// Alles zu EINER Route zusammensetzen (für die Karte).
		const route = teilstuecke.length ? {
			abschnitte: teilstuecke.flatMap(function (teil) { return teil.abschnitte; }),
			gesamtMinuten: teilstuecke.reduce(function (summe, teil) { return summe + teil.gesamtMinuten; }, 0) + aufenthalte,
			umstiege: teilstuecke.reduce(function (summe, teil) { return summe + teil.umstiege; }, 0),
			zwischenhalte: zwischenhalte.map(function (halt) { return halt.id; })
		} : null;

		zustand.route = route;
		zustand.abgedunkelt = !!route;
		filtereLiniennetz(karte, zustand);
		zeichneRoute(karte, route);
		if (!route) {
			inhalt.innerHTML = '<p class="leer-hinweis">Keine Verbindung im Netz gefunden.</p>';
			return;
		}
		const meineNummer = ++berechnungsNummer;
		const fahrten = route.abschnitte.filter(function (abschnitt) { return abschnitt.art === "fahrt"; });

		// Ein Abschnitt als HTML. nummer = laufende Nummer über alle Teilstücke (für die Live-Zeile).
		function abschnittHtml(abschnitt, nummer) {
			const von = sichererText(haltestelle(abschnitt.von).name);
			const nach = sichererText(haltestelle(abschnitt.nach).name);
			if (abschnitt.art === "fussweg") {
				return '<div class="routen-abschnitt"><span class="routen-abschnitt-farbe"></span><div>' +
					'<div class="routen-abschnitt-titel">' + symbol("fussgaenger") + " Fußweg · " + abschnitt.minuten + " Min. (" + abschnitt.meter + " m)</div>" +
					'<div class="routen-abschnitt-text">' + von + " → " + nach + "</div></div></div>";
			}
			return '<div class="routen-abschnitt" style="--linienfarbe:' + linienfarbeAufKarte(abschnitt.linie) + '"><span class="routen-abschnitt-farbe"></span><div>' +
				'<div class="routen-abschnitt-titel">' + linienZeichen(abschnitt.linie) + " " + von + " → " + nach + "</div>" +
				'<div class="routen-abschnitt-text">Richtung ' + sichererText(abschnitt.richtung) + " · " + (abschnitt.haltestellen.length - 1) + " Halte · ca. " + abschnitt.minuten + " Min.</div>" +
				'<div class="routen-abschnitt-text" id="live-' + nummer + '">Abfahrt wird gesucht …</div></div></div>';
		}

		let laufendeNummer = 0;
		inhalt.innerHTML = '<div class="routen-zusammenfassung"><span class="datum-zeile">Schnellster Weg</span><br>' +
			'<strong id="routen-zeiten">ca. ' + dauerAlsText(route.gesamtMinuten) + "</strong> · " + (route.umstiege ? route.umstiege + " Umstieg" + (route.umstiege > 1 ? "e" : "") : "ohne Umstieg") +
			(zwischenhalte.length ? " · " + zwischenhalte.length + " Zwischenhalt" + (zwischenhalte.length > 1 ? "e" : "") : "") +
			'<div class="verbindung-linien">' + fahrten.map(function (fahrt) { return linienZeichen(fahrt.linie); }).join(symbol("pfeil")) + "</div></div>" +
			teilstuecke.map(function (teil, teilNummer) {
				let html = teil.abschnitte.map(function (abschnitt) { return abschnittHtml(abschnitt, laufendeNummer++); }).join("");
				// Nach jedem Teilstück (außer dem letzten): der Zwischenhalt mit Aufenthalt.
				if (teil.zwischenhaltDanach) {
					html += '<div class="routen-zwischenhalt"><span class="karten-h">H</span><div><strong>' + sichererText(haltestelle(teil.zwischenhaltDanach.id).name) + "</strong>" +
						'<div class="routen-abschnitt-text" id="zwischenhalt-' + teilNummer + '">Aufenthalt ' + teil.zwischenhaltDanach.aufenthalt + " Min.</div></div></div>";
				}
				return html;
			}).join("") +
			'<p class="datum-zeile quellen-zeile">Weg aus dem Liniennetz; Abfahrten mit Echtzeit, sobald verfügbar.</p>';

		// Nacheinander: erste Abfahrt ab Wunschzeit, jede weitere erst nach Ankunft (bzw. nach dem Aufenthalt).
		const losZeit = gewuenschteAbfahrt();
		let fruehesteZeit = losZeit;
		let ersteAbfahrt = null;
		let nummer = 0;
		for (let teilNummer = 0; teilNummer < teilstuecke.length; teilNummer++) {
			const teil = teilstuecke[teilNummer];
			for (const abschnitt of teil.abschnitte) {
				const stelle = nummer++;
				if (abschnitt.art === "fussweg") {
					fruehesteZeit = new Date(fruehesteZeit.getTime() + abschnitt.minuten * 60000);   // Laufzeit dazu
					continue;
				}
				const abfahrt = await naechsteAbfahrt(abschnitt.von, abschnitt.linie, abschnitt.richtung, fruehesteZeit);
				// Hat inzwischen jemand etwas geändert? Dann aufhören.
				if (meineNummer !== berechnungsNummer) {
					return;
				}
				const zeile = document.querySelector("#live-" + stelle);
				// Abfahrt der ersten Fahrt = Beginn der Reise (ohne Live-Abfahrt: die Wunschzeit).
				if (ersteAbfahrt === null) {
					ersteAbfahrt = abfahrt ? abfahrt.zeit : losZeit;
				}
				if (abfahrt) {
					const status = statusEinerFahrt(abfahrt);
					// Ankunft am Ende = Abfahrt + Fahrzeit laut Netz.
					const ankunft = new Date(new Date(abfahrt.zeit).getTime() + abschnitt.minuten * 60000);
					zeile.innerHTML = "Ab <strong>" + uhrzeitMitStatus(abfahrt.geplant, abfahrt.zeit, abfahrt) + "</strong> · an ca. " + uhrzeit(ankunft) +
						' · <span class="' + status.klasse + '">' + status.text + "</span>" +
						(abfahrt.bahnsteig ? ' · <span class="bahnsteig">Bstg. ' + sichererText(abfahrt.bahnsteig) + "</span>" : "") +
						// Fahrtverlauf dieser Fahrt (bausteine.js, Abschnitt 4).
						(abfahrt.fahrtId ? ' <button class="fahrtverlauf-knopf" type="button" data-fahrt="' + stelle + '">' + symbol("route") + "Fahrtverlauf</button>" : "");
					zeile.fahrt = { linie: abschnitt.linie, richtung: abfahrt.richtung, fahrtId: abfahrt.fahrtId, fahrtQuelle: abfahrt.fahrtQuelle, abHaltestelle: haltestelle(abschnitt.von).name };
					fruehesteZeit = new Date(ankunft.getTime() + 60000);   // 1 Minute zum Umsteigen
				} else {
					zeile.textContent = "Keine Abfahrt gefunden – Fahrzeit laut Plan ca. " + abschnitt.minuten + " Min.";
					fruehesteZeit = new Date(fruehesteZeit.getTime() + (abschnitt.minuten + 5) * 60000);
				}
			}
			// Am Zwischenhalt: Ankunft zeigen und den Aufenthalt dazurechnen.
			if (teil.zwischenhaltDanach) {
				const ankunftZwischenhalt = new Date(fruehesteZeit.getTime() - 60000);
				const weiter = new Date(ankunftZwischenhalt.getTime() + teil.zwischenhaltDanach.aufenthalt * 60000);
				document.querySelector("#zwischenhalt-" + teilNummer).textContent =
					"An ca. " + uhrzeit(ankunftZwischenhalt) + " · Aufenthalt " + teil.zwischenhaltDanach.aufenthalt + " Min. · weiter ab " + uhrzeit(weiter);
				fruehesteZeit = weiter;
			}
		}
		// Oben: Abfahrt und Ankunft der ganzen Reise.
		const ankunftZiel = new Date(fruehesteZeit.getTime() - 60000);
		const start = ersteAbfahrt ? new Date(ersteAbfahrt) : losZeit;
		document.querySelector("#routen-zeiten").textContent = uhrzeit(start) + " – " + uhrzeit(ankunftZiel) + " Uhr · " + dauerAlsText(Math.max(1, Math.round((ankunftZiel - start) / 60000)));
	}


	/* -----------------------------------------------------------------
	   7. KLICKS IN DER SEITENLEISTE
	   Ein einziger „Zuhörer“ für den ganzen Bereich – er schaut, was
	   genau angeklickt wurde (das nennt man „Event Delegation“).
	   ----------------------------------------------------------------- */
	kopf.addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest("[data-verkehrsmittel]");
		if (!knopf) {
			return;
		}
		const art = knopf.dataset.verkehrsmittel;
		zustand[art] = !zustand[art];   // ein → aus, aus → ein
		filtereLiniennetz(karte, zustand);
		seitenleisteEbeneEins();
	});

	inhalt.addEventListener("click", function (ereignis) {
		// „Fahrtverlauf“ in Ebene 2.
		const verlaufKnopf = ereignis.target.closest("[data-fahrt]");
		if (verlaufKnopf) {
			zeigeFahrtverlauf(verlaufKnopf.parentElement.fahrt);
			return;
		}
		const linienKnopf = ereignis.target.closest("[data-linie]");
		if (linienKnopf) {
			waehleLinie(linienKnopf.dataset.linie);
			return;
		}
		const richtungsKnopf = ereignis.target.closest("[data-richtung]");
		if (richtungsKnopf) {
			zustand.richtung = Number(richtungsKnopf.dataset.richtung);
			seitenleisteEbeneEins();
			zeigeLinieAufKarte();
			return;
		}
		if (ereignis.target.closest('[data-aktion="alle-linien"]')) {
			waehleLinie(null);
			return;
		}
		// Haltestelle in der Liste angeklickt → dorthin fliegen.
		const halt = ereignis.target.closest("[data-haltestelle]");
		if (halt) {
			const daten = haltestelle(halt.dataset.haltestelle);
			karte.flyTo({ center: [daten.laengengrad, daten.breitengrad], zoom: 15.5 });
		}
	});

	// Los geht's.
	zeichneSeitenleiste();
	// Pünktlichkeit im ganzen Netz unter der Karte (bausteine.js, Abschnitt 5).
	zeigePuenktlichkeit(document.querySelector("#puenktlichkeit"));
	// Barrierefreiheit kam später (direkt von OpenStreetMap)? Dann Seitenleiste neu zeichnen.
	document.addEventListener("barrierefreiheit-geladen", function () {
		if (zustand.ebene === 1) {
			seitenleisteEbeneEins();
		}
	});
});
