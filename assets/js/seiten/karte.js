/* =====================================================================
   seiten/karte.js – NUR FÜR karte.html (interaktive Karte)

   Ebene 1: das komplette Liniennetz. Straßenbahn, Bus und Nacht lassen
            sich ein- und ausschalten. Eine Linie anklicken zeigt ihren Verlauf.
   Ebene 2: Start und Ziel wählen → schnellster Weg mit allen Umstiegen,
            jeder Abschnitt in seiner Linienfarbe, dazu die nächste
            erreichbare Abfahrt live.

   LEGENDE
     1. Zustand (was ist gerade eingestellt?)
     2. Karte starten
     3. Ebene wechseln
     4. Seitenleiste Ebene 1 (Linien)
     5. Seitenleiste Ebene 2 (Route)
     6. Route berechnen und live Abfahrten holen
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
		ziel: null,             // Ziel-Haltestelle (Kennung) für Ebene 2
		route: null,            // berechnete Route
		abgedunkelt: false      // Netz blass, weil eine Route gezeigt wird
	};
	const kopf = document.querySelector("#seitenleiste-kopf");        // oberer Teil der Seitenleiste
	const inhalt = document.querySelector("#seitenleiste-inhalt");    // unterer, scrollbarer Teil
	let startFeld = null;                                             // Eingabefeld Start (Ebene 2)
	let zielFeld = null;                                              // Eingabefeld Ziel (Ebene 2)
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
			.setHTML('<div class="haltestellen-popup"><strong>' + sichererText(daten.name) + "</strong>" +
				linienGruppen(linienAnHaltestelle(id).map(function (linie) { return { nummer: linie.nummer, verkehrsmittel: linie.verkehrsmittel }; })) +
				'<div class="haltestellen-popup-knoepfe">' +
				'<button class="knopf knopf-gruen knopf-klein" data-aktion="start">Von hier</button>' +
				'<button class="knopf knopf-umrandet knopf-klein" data-aktion="ziel">Nach hier</button>' +
				'<a class="knopf knopf-umrandet knopf-klein" href="abfahrten.html?haltestelle=' + encodeURIComponent(id) + '">Abfahrten</a></div></div>')
			.addTo(karte);
		// Knöpfe im Popup.
		popup.getElement().addEventListener("click", function (klick) {
			const knopf = klick.target.closest("[data-aktion]");
			if (!knopf) {
				return;
			}
			popup.remove();
			wechsleEbene(2);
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
	function wechsleEbene(ebene) {
		zustand.ebene = ebene;
		// Knöpfe „Ebene 1 / Ebene 2“ markieren.
		document.querySelectorAll("#ebenen button").forEach(function (knopf) {
			knopf.classList.toggle("aktiv", Number(knopf.dataset.ebene) === ebene);
		});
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
					return '<li data-haltestelle="' + id + '">' + sichererText(haltestelle(id).name) + (stelle ? ' <small class="datum-zeile">+' + variante.fahrzeiten[stelle] + " Min.</small>" : "") + "</li>";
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
	   5. SEITENLEISTE EBENE 2 – Route
	   ----------------------------------------------------------------- */
	function seitenleisteEbeneZwei() {
		// Zwei Eingabefelder (wie im Suchkasten) und ein Tausch-Knopf.
		kopf.innerHTML =
			'<label class="feld" id="karte-start"><span class="feld-beschriftung">Start</span><input class="feld-eingabe" type="text" autocomplete="off" placeholder="Haltestelle"><div class="vorschlaege" hidden></div></label>' +
			'<label class="feld" id="karte-ziel"><span class="feld-beschriftung">Ziel</span><input class="feld-eingabe" type="text" autocomplete="off" placeholder="Haltestelle"><div class="vorschlaege" hidden></div></label>' +
			'<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
			'<label class="ankreuzfeld"><input type="checkbox" id="nachtlinien"' + (zustand.nachtlinienErlaubt ? " checked" : "") + '><span>Nachtlinien einbeziehen</span></label>' +
			'<button class="tausch-knopf" id="karte-tauschen" aria-label="Start und Ziel tauschen">' + symbol("tauschen") + "</button></div>";
		startFeld = haltestellenEingabe(kopf.querySelector("#karte-start"), { beiAuswahl: function (ort) { setzePunkt("start", ort.id); } });
		zielFeld = haltestellenEingabe(kopf.querySelector("#karte-ziel"), { beiAuswahl: function (ort) { setzePunkt("ziel", ort.id); } });
		if (zustand.start) {
			startFeld.setze({ id: zustand.start, name: haltestelle(zustand.start).name });
		}
		if (zustand.ziel) {
			zielFeld.setze({ id: zustand.ziel, name: haltestelle(zustand.ziel).name });
		}
		kopf.querySelector("#karte-tauschen").addEventListener("click", function () {
			const alterStart = zustand.start;
			zustand.start = zustand.ziel;
			zustand.ziel = alterStart;
			seitenleisteEbeneZwei();
			berechne();
		});
		kopf.querySelector("#nachtlinien").addEventListener("change", function (ereignis) {
			zustand.nachtlinienErlaubt = ereignis.target.checked;
			berechne();
		});
		if (!zustand.route) {
			inhalt.innerHTML = '<p class="datum-zeile">Wähle Start und Ziel – oben eintippen oder auf der Karte eine Haltestelle antippen. Berechnet wird der schnellste Weg mit allen Umstiegen; jeder Abschnitt erscheint in seiner Linienfarbe.</p>';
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


	/* -----------------------------------------------------------------
	   6. ROUTE BERECHNEN UND LIVE-ABFAHRTEN HOLEN
	   ----------------------------------------------------------------- */
	async function berechne() {
		if (!zustand.start || !zustand.ziel) {
			return;
		}
		// Zwischen 23 und 4 Uhr Nachtlinien automatisch einbeziehen.
		const stunde = new Date().getHours();
		const route = berechneRoute(zustand.start, zustand.ziel, { nachtlinien: zustand.nachtlinienErlaubt || stunde >= 23 || stunde < 4 });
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

		// Zusammenfassung und alle Abschnitte.
		inhalt.innerHTML = '<div class="routen-zusammenfassung"><span class="datum-zeile">Schnellster Weg</span><br>' +
			"<strong>ca. " + dauerAlsText(route.gesamtMinuten) + "</strong> · " + (route.umstiege ? route.umstiege + " Umstieg" + (route.umstiege > 1 ? "e" : "") : "ohne Umstieg") +
			'<div class="verbindung-linien">' + fahrten.map(function (fahrt) { return linienZeichen(fahrt.linie); }).join(symbol("pfeil")) + "</div></div>" +
			route.abschnitte.map(function (abschnitt, stelle) {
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
					'<div class="routen-abschnitt-text" id="live-' + stelle + '">Nächste Abfahrt wird gesucht …</div></div></div>';
			}).join("") +
			'<p class="datum-zeile" style="margin-top:12px">Fahrzeiten laut Fahrplan; nächste erreichbare Abfahrt live.</p>';

		// Nacheinander: erste Abfahrt ab jetzt, jede weitere erst nach Ankunft am Umstieg.
		let fruehesteZeit = new Date();
		for (let stelle = 0; stelle < route.abschnitte.length; stelle++) {
			const abschnitt = route.abschnitte[stelle];
			if (abschnitt.art === "fussweg") {
				fruehesteZeit = new Date(fruehesteZeit.getTime() + abschnitt.minuten * 60000);   // Laufzeit dazu
				continue;
			}
			const abfahrt = await naechsteAbfahrt(abschnitt.von, abschnitt.linie, abschnitt.richtung, fruehesteZeit);
			// Hat inzwischen jemand eine neue Route gewählt? Dann aufhören.
			if (meineNummer !== berechnungsNummer) {
				return;
			}
			const zeile = document.querySelector("#live-" + stelle);
			if (!zeile) {
				return;
			}
			if (abfahrt) {
				const status = statusEinerFahrt(abfahrt);
				zeile.innerHTML = (stelle ? "Nächste erreichbare Fahrt: " : "Nächste Abfahrt: ") +
					"<strong>" + uhrzeitMitStatus(abfahrt.geplant, abfahrt.zeit, abfahrt) + '</strong> · <span class="' + status.klasse + '">' + status.text + "</span>" +
					(abfahrt.bahnsteig ? ' · <span class="bahnsteig">Bstg. ' + sichererText(abfahrt.bahnsteig) + "</span>" : "");
				// Ankunft am Ende dieses Abschnitts = Abfahrt + Fahrzeit + 1 Minute zum Umsteigen.
				fruehesteZeit = new Date(new Date(abfahrt.zeit).getTime() + (abschnitt.minuten + 1) * 60000);
			} else {
				zeile.textContent = "Keine Live-Abfahrt gefunden.";
				fruehesteZeit = new Date(fruehesteZeit.getTime() + (abschnitt.minuten + 5) * 60000);
			}
		}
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
});
