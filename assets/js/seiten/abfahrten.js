/* =====================================================================
   seiten/abfahrten.js – NUR FÜR abfahrten.html
   Zeigt die nächsten Abfahrten an einer Haltestelle mit Echtzeit.
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {

	const tafel = document.querySelector("#abfahrtstafel");   // hier erscheinen die Abfahrten
	let gewaehlteHaltestelle = null;                          // welche Haltestelle gewählt ist
	let abfahrten = null;                                     // zuletzt geladene Abfahrten
	let filter = "";                                          // "", "strassenbahn" oder "bus"
	let zeitgeber = null;                                     // für die Aktualisierung alle 30 Sekunden
	let angezeigt = [];                                       // die gerade sichtbaren Abfahrten (für den Klick)

	// Eingabefeld: nur Haltestellen (keine Adressen). Beim Auswählen sofort laden.
	const eingabe = haltestellenEingabe(document.querySelector("#haltestelle"), {
		beiAuswahl: function (ort) {
			zeigeHaltestelle(ort);
		}
	});

	// Abfahrten laden und alle 30 Sekunden erneuern.
	async function zeigeHaltestelle(ort) {
		gewaehlteHaltestelle = ort;
		tafel.innerHTML = '<div class="lade-kreisel"></div>';
		await lade();
		clearInterval(zeitgeber);                // alten Zeitgeber stoppen
		zeitgeber = setInterval(lade, 30000);    // 30000 ms = 30 Sekunden
	}

	async function lade() {
		try {
			abfahrten = await ladeAbfahrten(gewaehlteHaltestelle);
			zeichne();
		} catch (fehler) {
			tafel.innerHTML = '<p class="warn-streifen">Abfahrten sind gerade nicht verfügbar.</p>';
		}
	}

	// Die Tafel zeichnen.
	function zeichne() {
		// Nach Filter auswählen und auf 30 Einträge begrenzen.
		const liste = abfahrten.liste.filter(function (abfahrt) {
			return !filter || abfahrt.linie.verkehrsmittel === filter;
		}).slice(0, 30);
		angezeigt = liste;

		let html = '<div class="abfahrtstafel-kopf"><strong>' + sichererText(gewaehlteHaltestelle.name) + barrierefreiheitsZeichen(gewaehlteHaltestelle.name) + "</strong>" +
			"<span>" + symbol("echtzeit") + " " + sichererText(abfahrten.quelle) + " · " + uhrzeit(new Date()) + " Uhr</span></div>";

		if (!liste.length) {
			html += '<p class="leer-hinweis">In den nächsten 90 Minuten keine Abfahrten.</p>';
		}
		liste.forEach(function (abfahrt, nummer) {
			const status = statusEinerFahrt(abfahrt);
			const minuten = minutenBis(abfahrt.zeit);
			// „in 4 Min.“, „Jetzt“ oder bei mehr als einer Stunde die Uhrzeit.
			const wannText = abfahrt.faelltAus ? "Fällt aus" : minuten <= 0 ? "Jetzt" : minuten < 60 ? "in " + minuten + " Min." : uhrzeit(abfahrt.zeit);
			// <button>: Ein Klick öffnet den Fahrtverlauf (Abschnitt 4 in bausteine.js).
			html += '<button class="abfahrt" type="button" data-nummer="' + nummer + '" aria-label="Fahrtverlauf anzeigen">' + linienZeichen(abfahrt.linie) +
				'<span class="abfahrt-richtung">' + sichererText(abfahrt.richtung) + "</span>" +
				'<span class="abfahrt-zeit ' + status.klasse + '">' + wannText + "<small>" + uhrzeitMitStatus(abfahrt.geplant, abfahrt.zeit, abfahrt) + "</small></span>" +
				'<span class="abfahrt-zusatz">' + (abfahrt.bahnsteig ? '<span class="bahnsteig">Bstg. ' + sichererText(abfahrt.bahnsteig) + "</span>" : "") +
				'<span class="' + status.klasse + '">' + status.text + "</span></span></button>";
		});
		tafel.innerHTML = '<div class="abfahrtstafel">' + html + "</div>";
	}

	// Klick auf eine Abfahrt → Fahrtverlauf dieser Fahrt.
	tafel.addEventListener("click", function (ereignis) {
		const zeile = ereignis.target.closest(".abfahrt");
		if (!zeile) {
			return;
		}
		const abfahrt = angezeigt[Number(zeile.dataset.nummer)];
		zeigeFahrtverlauf({ linie: abfahrt.linie, richtung: abfahrt.richtung, fahrtId: abfahrt.fahrtId, fahrtQuelle: abfahrt.fahrtQuelle, abHaltestelle: gewaehlteHaltestelle.name });
	});

	// Filter-Knöpfe „Alle / Straßenbahn / Bus“.
	document.querySelector("#filter").addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest(".auswahl-knopf");
		if (!knopf) {
			return;
		}
		filter = knopf.dataset.verkehrsmittel;
		// Nur der geklickte Knopf ist aktiv.
		document.querySelectorAll("#filter .auswahl-knopf").forEach(function (andererKnopf) {
			andererKnopf.classList.toggle("aktiv", andererKnopf === knopf);
		});
		if (abfahrten) {
			zeichne();
		}
	});

	// „In der Nähe“: nächste Haltestelle zur eigenen Position finden.
	document.querySelector("#in-der-naehe").addEventListener("click", function () {
		navigator.geolocation.getCurrentPosition(async function (position) {
			await ladeLiniennetz();
			let naechste = null;
			let kleinsteEntfernung = Infinity;
			Object.entries(liniennetz.haltestellen).forEach(function ([id, daten]) {
				const meter = entfernungInMetern(position.coords.latitude, position.coords.longitude, daten.breitengrad, daten.laengengrad);
				if (meter < kleinsteEntfernung) {
					kleinsteEntfernung = meter;
					naechste = { id: id, name: daten.name, breitengrad: daten.breitengrad, laengengrad: daten.laengengrad, haltepunkt: daten.haltepunkt, art: "haltestelle" };
				}
			});
			eingabe.setze(naechste);
			zeigeHaltestelle(naechste);
			zeigeKurzhinweis("Nächste Haltestelle: " + naechste.name + " (" + Math.round(kleinsteEntfernung) + " m)");
		}, function () {
			zeigeKurzhinweis("Standort wurde nicht freigegeben.");
		});
	});

	// Aufruf mit Haltestelle in der Adresse (abfahrten.html?haltestelle=de:15003:7333).
	const ausAdresse = leseAusAdresse("haltestelle");
	if (ausAdresse) {
		ladeLiniennetz().then(function () {
			const daten = haltestelle(ausAdresse);
			if (daten) {
				const ort = { id: ausAdresse, name: daten.name, breitengrad: daten.breitengrad, laengengrad: daten.laengengrad, haltepunkt: daten.haltepunkt, art: "haltestelle" };
				eingabe.setze(ort);
				zeigeHaltestelle(ort);
			}
		});
	}
});
