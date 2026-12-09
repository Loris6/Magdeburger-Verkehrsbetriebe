/* =====================================================================
   seiten/verbindungen.js – NUR FÜR verbindungen.html

   LEGENDE
     1. Formular einrichten
     2. Verbindungen suchen
     3. Ergebnisse anzeigen
     4. Zeitstrahl einer Verbindung
     5. Anfrage von der Startseite übernehmen
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {

	/* -----------------------------------------------------------------
	   1. FORMULAR
	   ----------------------------------------------------------------- */
	const start = haltestellenEingabe(document.querySelector("#start"), { mitAdressen: true });
	const ziel = haltestellenEingabe(document.querySelector("#ziel"), { mitAdressen: true });
	const wann = document.querySelector("#wann");
	const zeitFeld = document.querySelector("#zeit-feld");
	const ergebnisse = document.querySelector("#ergebnisse");
	let letzteVerbindungen = [];                             // zuletzt gefundene Verbindungen (für „Fahrtverlauf“)

	document.querySelector("#tauschen").addEventListener("click", function () {
		const alterStart = start.wert();
		start.setze(ziel.wert());
		ziel.setze(alterStart);
	});

	wann.addEventListener("change", function () {
		zeitFeld.hidden = wann.value === "jetzt";
		if (!zeitFeld.querySelector("input").value) {
			zeitFeld.querySelector("input").value = datumFuerEingabefeld(new Date());
		}
	});

	// „Mein Standort“: Der Browser fragt um Erlaubnis und liefert die Position.
	document.querySelector("#mein-standort").addEventListener("click", function () {
		if (!navigator.geolocation) {
			zeigeKurzhinweis("Standort ist auf diesem Gerät nicht verfügbar.");
			return;
		}
		navigator.geolocation.getCurrentPosition(function (position) {
			start.setze({ name: "Mein Standort", breitengrad: position.coords.latitude, laengengrad: position.coords.longitude, art: "adresse" });
		}, function () {
			zeigeKurzhinweis("Standort wurde nicht freigegeben.");
		});
	});

	document.querySelector("#suchformular").addEventListener("submit", function (ereignis) {
		ereignis.preventDefault();
		suche();
	});


	/* -----------------------------------------------------------------
	   2. VERBINDUNGEN SUCHEN
	   ----------------------------------------------------------------- */
	async function suche() {
		const startOrt = await start.ermittle();
		const zielOrt = await ziel.ermittle();
		if (!startOrt || !zielOrt) {
			zeigeKurzhinweis("Bitte Start und Ziel eingeben.");
			return;
		}
		ergebnisse.innerHTML = '<div class="lade-kreisel"></div>';
		try {
			const zeitEingabe = zeitFeld.querySelector("input").value;
			const verbindungen = await sucheVerbindungen({
				start: startOrt,
				ziel: zielOrt,
				zeitpunkt: wann.value !== "jetzt" && zeitEingabe ? new Date(zeitEingabe) : null,
				ankunft: wann.value === "ankunft",
				verkehrsmittel: document.querySelector("#verkehrsmittel").value,
				barrierefrei: document.querySelector("#barrierefrei").checked
			});
			zeigeErgebnisse(verbindungen);
		} catch (fehler) {
			ergebnisse.innerHTML = '<p class="warn-streifen">Die Fahrplanauskunft ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.</p>';
		}
	}


	/* -----------------------------------------------------------------
	   3. ERGEBNISSE ANZEIGEN
	   ----------------------------------------------------------------- */
	// Farbe eines Abschnitts (Fußweg grau, Zug grau, sonst Linienfarbe).
	function abschnittsFarbe(abschnitt) {
		if (abschnitt.art === "fussweg") {
			return farbeAusVariablen("--farbe-fussweg");
		}
		if (abschnitt.art === "zug") {
			return "#878C96";
		}
		return linienfarbeAufKarte(abschnitt.linie);
	}

	// Zeichen eines Abschnitts: bei Straßenbahn/Bus im Muvit-Stil, bei Zügen einfach der Name.
	function abschnittsZeichen(abschnitt) {
		if (abschnitt.art === "zug") {
			return '<span class="linien-nummer" style="background:#878C96">' + sichererText(abschnitt.zugName) + "</span>";
		}
		return linienZeichen(abschnitt.linie);
	}

	function zeigeErgebnisse(verbindungen) {
		if (!verbindungen.length) {
			ergebnisse.innerHTML = '<p class="leer-hinweis">Keine Verbindung gefunden.</p>';
			return;
		}
		// Schnellste Verbindung herausfinden (für das Schild „Schnellste“).
		const kuerzesteDauer = Math.min(...verbindungen.map(function (verbindung) { return verbindung.minuten; }));

		letzteVerbindungen = verbindungen;
		ergebnisse.innerHTML = verbindungen.map(function (verbindung, nummer) {
			const fahrten = verbindung.abschnitte.filter(function (abschnitt) { return abschnitt.art !== "fussweg"; });
			const ersteFahrt = fahrten[0];
			const letzteFahrt = fahrten[fahrten.length - 1];
			// Gesamtdauer für die bunte Leiste (jeder Abschnitt mindestens 1).
			const gesamt = verbindung.abschnitte.reduce(function (summe, abschnitt) { return summe + Math.max(1, abschnitt.minuten); }, 0);
			const status = ersteFahrt ? statusEinerFahrt(ersteFahrt) : null;

			return '<article class="verbindung">' +
				// Kopf (anklickbar): Zeiten, Linien, Status, bunte Leiste
				'<button class="verbindung-kopf" data-nummer="' + nummer + '" aria-expanded="false"><div>' +
				'<div class="verbindung-zeiten">' +
				(ersteFahrt ? uhrzeitMitStatus(ersteFahrt.abfahrtGeplant, ersteFahrt.abfahrt, ersteFahrt) : uhrzeit(verbindung.abfahrt)) + " – " +
				(letzteFahrt ? uhrzeitMitStatus(letzteFahrt.ankunftGeplant, letzteFahrt.ankunft, letzteFahrt) : uhrzeit(verbindung.ankunft)) +
				' <span class="verbindung-dauer">' + dauerAlsText(verbindung.minuten) + " · " + (verbindung.umstiege ? verbindung.umstiege + " Umstieg" + (verbindung.umstiege > 1 ? "e" : "") : "direkt") + "</span></div>" +
				'<div class="verbindung-linien">' + fahrten.map(abschnittsZeichen).join(symbol("pfeil")) + "</div></div>" +
				"<div>" + (verbindung.minuten === kuerzesteDauer ? '<span class="schild schild-gruen">Schnellste</span><br>' : "") +
				(status ? '<span class="status-punkt ' + status.klasse + '">' + status.text + "</span>" : "") + "</div>" +
				'<div class="linien-leiste">' + verbindung.abschnitte.map(function (abschnitt) {
					// flex: Anteil an der Gesamtlänge der Leiste.
					return '<span style="flex:' + (Math.max(1, abschnitt.minuten) / gesamt) + ";background:" + abschnittsFarbe(abschnitt) + '"></span>';
				}).join("") + "</div></button>" +
				// Details (erst versteckt)
				'<div class="verbindung-details" hidden>' + zeitstrahl(verbindung, nummer) + "</div></article>";
		}).join("");
	}

	// Klick auf einen Verbindungs-Kopf → Details auf- oder zuklappen.
	// Klick auf „Fahrtverlauf“ in den Details → alle Halte dieser Fahrt zeigen.
	ergebnisse.addEventListener("click", function (ereignis) {
		const verlaufKnopf = ereignis.target.closest(".fahrtverlauf-knopf");
		if (verlaufKnopf) {
			const abschnitt = letzteVerbindungen[Number(verlaufKnopf.dataset.verbindung)].abschnitte[Number(verlaufKnopf.dataset.abschnitt)];
			zeigeFahrtverlauf({ linie: abschnitt.linie, richtung: abschnitt.richtung || abschnitt.nach, fahrtId: abschnitt.fahrtId, fahrtQuelle: abschnitt.fahrtQuelle, abHaltestelle: abschnitt.von });
			return;
		}
		const kopf = ereignis.target.closest(".verbindung-kopf");
		if (!kopf) {
			return;
		}
		const details = kopf.nextElementSibling;   // das Element direkt nach dem Kopf
		details.hidden = !details.hidden;
		kopf.setAttribute("aria-expanded", !details.hidden);
	});


	/* -----------------------------------------------------------------
	   4. ZEITSTRAHL: jeder Abschnitt mit Uhrzeit, farbiger Linie und Text
	   ----------------------------------------------------------------- */
	function zeitstrahl(verbindung, verbindungsNummer) {
		let html = "";
		verbindung.abschnitte.forEach(function (abschnitt, stelle) {
			const letzter = stelle === verbindung.abschnitte.length - 1;
			// --linienfarbe wird von style.css (Abschnitt 15) für Linie und Punkt benutzt.
			const farbe = "--linienfarbe:" + abschnittsFarbe(abschnitt);
			if (abschnitt.art === "fussweg") {
				html += '<div class="zeitstrahl-schritt fussweg"><div class="zeitstrahl-zeit">' + uhrzeit(abschnitt.abfahrt) + "</div>" +
					'<div class="zeitstrahl-linie"><span class="zeitstrahl-punkt"></span></div>' +
					'<div class="zeitstrahl-text"><strong>' + sichererText(abschnitt.von) + "</strong><br>" + symbol("fussgaenger") + " Fußweg " + Math.max(1, Math.round(abschnitt.minuten)) + " Min." + (abschnitt.meter ? " (" + Math.round(abschnitt.meter) + " m)" : "") + "</div></div>";
			} else {
				const status = statusEinerFahrt(abschnitt);
				html += '<div class="zeitstrahl-schritt" style="' + farbe + '"><div class="zeitstrahl-zeit">' + uhrzeitMitStatus(abschnitt.abfahrtGeplant, abschnitt.abfahrt, abschnitt) + "</div>" +
					'<div class="zeitstrahl-linie"><span class="zeitstrahl-punkt"></span></div>' +
					'<div class="zeitstrahl-text"><strong>' + sichererText(abschnitt.von) + "</strong>" + (abschnitt.gleis ? ' <span class="bahnsteig">Bstg. ' + sichererText(abschnitt.gleis) + "</span>" : "") +
					'<div class="zeitstrahl-fahrt">' + abschnittsZeichen(abschnitt) + "<span>Richtung " + sichererText(abschnitt.richtung || abschnitt.nach) + '</span><span class="status-punkt ' + status.klasse + '">' + status.text + "</span></div>" +
					'<span class="datum-zeile">' + abschnitt.zwischenhalte.length + " Zwischenhalte · " + Math.round(abschnitt.minuten) + " Min.</span>" +
					// Knopf „Fahrtverlauf“: zeigt alle Halte dieser Fahrt (nur wenn es eine Fahrt-Kennung gibt).
					(abschnitt.fahrtId && abschnitt.linie ? '<button class="fahrtverlauf-knopf" type="button" data-verbindung="' + verbindungsNummer + '" data-abschnitt="' + stelle + '">' + symbol("route") + "Fahrtverlauf</button>" : "") +
					"</div></div>";
			}
			// Nach dem letzten Abschnitt (oder vor einem Fußweg) die Ankunft zeigen.
			if (letzter) {
				html += '<div class="zeitstrahl-schritt letzter" style="' + farbe + '"><div class="zeitstrahl-zeit">' + uhrzeit(abschnitt.ankunft) + "</div>" +
					'<div class="zeitstrahl-linie"><span class="zeitstrahl-punkt"></span></div><div class="zeitstrahl-text"><strong>' + sichererText(abschnitt.nach) + "</strong></div></div>";
			}
		});
		return html;
	}


	/* -----------------------------------------------------------------
	   5. ANFRAGE VON DER STARTSEITE ÜBERNEHMEN
	   Kommt man von der Startseite (verbindungen.html?suchen=ja), sofort suchen.
	   ----------------------------------------------------------------- */
	const letzteAnfrage = lade("letzte-anfrage", null);
	if (leseAusAdresse("suchen") === "ja" && letzteAnfrage) {
		start.setze(letzteAnfrage.start);
		ziel.setze(letzteAnfrage.ziel);
		wann.value = letzteAnfrage.wann || "jetzt";
		if (wann.value !== "jetzt") {
			zeitFeld.hidden = false;
			zeitFeld.querySelector("input").value = letzteAnfrage.zeit;
		}
		suche();
	}
});
