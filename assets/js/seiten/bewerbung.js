/* =====================================================================
   seiten/bewerbung.js – NUR FÜR bewerbung.html

   Die Felder des Formulars stehen im HTML (bewerbung.html). Dieses
   Skript kümmert sich nur um das Verhalten:

   LEGENDE
     1. Elemente finden
     2. Stellen in die Auswahl eintragen
     3. Zwischen den Schritten wechseln
     4. Eingaben prüfen
     5. Datei-Felder (Lebenslauf, Zeugnisse …)
     6. Entwurf automatisch speichern
     7. Übersicht vor dem Absenden
     8. Absenden
   ===================================================================== */

document.addEventListener("DOMContentLoaded", async function () {

	/* -----------------------------------------------------------------
	   1. ELEMENTE FINDEN
	   ----------------------------------------------------------------- */
	const formular = document.querySelector("#bewerbungsformular");
	// Alle Schritte: <fieldset class="bewerbungs-schritt"> … </fieldset>
	const schritte = Array.from(formular.querySelectorAll(".bewerbungs-schritt"));
	// Die Kreise „1 2 3 4 5“ oben.
	const schrittAnzeige = Array.from(document.querySelectorAll(".schritte li"));
	const balken = document.querySelector(".fortschritt-balken");
	const zurueckKnopf = document.querySelector("#zurueck");
	const weiterKnopf = document.querySelector("#weiter");
	const absendenKnopf = document.querySelector("#absenden");
	let aktuellerSchritt = 0;   // Zählung beginnt bei 0 (= Schritt 1)


	/* -----------------------------------------------------------------
	   2. STELLEN IN DIE AUSWAHL EINTRAGEN
	   ----------------------------------------------------------------- */
	const stellenAuswahl = formular.querySelector('[name="stelle"]');
	const stellen = await ladeStellen();
	stellen.forEach(function (stelle) {
		// new Option(Text, Wert) erzeugt ein <option>-Element.
		stellenAuswahl.add(new Option(stelle.titel + " (" + stelle.art + ")", stelle.titel));
	});
	// Kommt man von einer Stelle (bewerbung.html?stelle=kurzname), diese vorauswählen.
	const gewaehlteStelle = stellen.find(function (stelle) { return stelle.kurzname === leseAusAdresse("stelle"); });
	if (gewaehlteStelle) {
		stellenAuswahl.value = gewaehlteStelle.titel;
		document.querySelector("#bewerbung-fuer").textContent = "Bewerbung als " + gewaehlteStelle.titel;
	}


	/* -----------------------------------------------------------------
	   3. ZWISCHEN DEN SCHRITTEN WECHSELN
	   ----------------------------------------------------------------- */
	function zeigeSchritt(nummer) {
		aktuellerSchritt = nummer;
		// Nur der aktuelle Schritt ist sichtbar.
		schritte.forEach(function (schritt, stelle) {
			schritt.hidden = stelle !== nummer;
		});
		// Kreise oben: erledigt (grün), aktiv (grüner Rahmen), offen (grau).
		schrittAnzeige.forEach(function (kreis, stelle) {
			kreis.classList.toggle("aktiv", stelle === nummer);
			kreis.classList.toggle("erledigt", stelle < nummer);
		});
		// Balken: Schritt 1 von 5 = 20 %, Schritt 5 von 5 = 100 %.
		balken.style.width = ((nummer + 1) / schritte.length * 100) + "%";
		// Knöpfe: „Zurück“ erst ab Schritt 2, „Absenden“ nur im letzten Schritt.
		zurueckKnopf.hidden = nummer === 0;
		weiterKnopf.hidden = nummer === schritte.length - 1;
		absendenKnopf.hidden = nummer !== schritte.length - 1;
		// Im letzten Schritt die Übersicht füllen.
		if (nummer === schritte.length - 1) {
			zeigeZusammenfassung();
		}
		// Nach oben zum Formular scrollen.
		formular.scrollIntoView({ block: "start" });
	}

	weiterKnopf.addEventListener("click", function () {
		// Nur weiter, wenn alles im aktuellen Schritt stimmt.
		if (pruefeSchritt(aktuellerSchritt)) {
			zeigeSchritt(aktuellerSchritt + 1);
		}
	});
	zurueckKnopf.addEventListener("click", function () {
		zeigeSchritt(aktuellerSchritt - 1);
	});
	// Auf einen erledigten Kreis oben klicken = zu diesem Schritt springen.
	schrittAnzeige.forEach(function (kreis, stelle) {
		kreis.addEventListener("click", function () {
			if (stelle < aktuellerSchritt) {
				zeigeSchritt(stelle);
			}
		});
	});


	/* -----------------------------------------------------------------
	   4. EINGABEN PRÜFEN
	   Der Browser kann vieles selbst prüfen: required (Pflichtfeld),
	   type="email", minlength … checkValidity() fragt das ab.
	   ----------------------------------------------------------------- */
	function pruefeSchritt(nummer) {
		const schritt = schritte[nummer];
		let allesRichtig = true;

		// Sonderregel Schritt „Motivation“: 200 Zeichen ODER ein Anschreiben hochgeladen.
		const motivation = formular.querySelector('[name="motivation"]');
		const anschreiben = formular.querySelector('[name="anschreiben"]');
		if (schritt.contains(motivation)) {
			const genug = motivation.value.trim().length >= 200 || anschreiben.files.length > 0;
			// setCustomValidity("Text") macht das Feld ungültig, "" macht es wieder gültig.
			motivation.setCustomValidity(genug ? "" : "Bitte mindestens 200 Zeichen schreiben oder ein Anschreiben hochladen.");
		}

		schritt.querySelectorAll("input, select, textarea").forEach(function (feld) {
			const rahmen = feld.closest(".feld, .datei-feld, .auswahl-gruppe");
			if (!rahmen) {
				return;
			}
			const richtig = feld.checkValidity();
			rahmen.classList.toggle("fehler", !richtig);
			// Fehlertext unter dem Feld anzeigen.
			const fehlertext = rahmen.querySelector(".feld-fehlertext");
			if (fehlertext) {
				fehlertext.textContent = richtig ? "" : feld.validationMessage;
			}
			if (!richtig) {
				allesRichtig = false;
			}
		});

		if (!allesRichtig) {
			zeigeKurzhinweis("Bitte die markierten Felder prüfen.");
			// Zum ersten Fehler scrollen.
			const ersterFehler = schritt.querySelector(".fehler");
			if (ersterFehler) {
				ersterFehler.scrollIntoView({ block: "center" });
			}
		}
		return allesRichtig;
	}

	// Sobald man etwas ändert, verschwindet die rote Markierung.
	formular.addEventListener("input", function (ereignis) {
		const rahmen = ereignis.target.closest(".fehler");
		if (rahmen) {
			rahmen.classList.remove("fehler");
			const fehlertext = rahmen.querySelector(".feld-fehlertext");
			if (fehlertext) {
				fehlertext.textContent = "";
			}
		}
	});

	// Zeichenzähler unter dem Motivationstext.
	const motivationsFeld = formular.querySelector('[name="motivation"]');
	const zaehler = document.querySelector("#zeichen-zaehler");
	function zaehle() {
		zaehler.textContent = motivationsFeld.value.trim().length + " / 200 Zeichen";
	}
	motivationsFeld.addEventListener("input", zaehle);


	/* -----------------------------------------------------------------
	   5. DATEI-FELDER
	   Jedes <label class="datei-feld"> enthält ein unsichtbares
	   <input type="file">. Nach der Auswahl zeigen wir den Dateinamen.
	   ----------------------------------------------------------------- */
	const HOECHSTE_DATEIGROESSE = 10 * 1024 * 1024;   // 10 MB in Byte

	formular.querySelectorAll(".datei-feld").forEach(function (kasten) {
		const eingabe = kasten.querySelector('input[type="file"]');
		const anzeige = kasten.querySelector(".datei-name");
		const leerText = anzeige.textContent;   // ursprünglichen Text merken („PDF oder Foto …“)

		function aktualisiere() {
			const datei = eingabe.files[0];
			// Zu groß? Dann wieder leeren.
			if (datei && datei.size > HOECHSTE_DATEIGROESSE) {
				zeigeKurzhinweis("Die Datei ist größer als 10 MB.");
				eingabe.value = "";
			}
			const vorhanden = eingabe.files.length > 0;
			kasten.classList.toggle("hat-datei", vorhanden);
			anzeige.innerHTML = vorhanden
				? sichererText(eingabe.files[0].name) + ' <button type="button" class="knopf knopf-klein knopf-umrandet">Entfernen</button>'
				: leerText;
		}

		eingabe.addEventListener("change", aktualisiere);

		// „Entfernen“-Knopf: Datei wieder herausnehmen.
		anzeige.addEventListener("click", function (ereignis) {
			if (ereignis.target.closest("button")) {
				ereignis.preventDefault();   // sonst würde der Klick das Datei-Fenster öffnen
				eingabe.value = "";
				aktualisiere();
			}
		});

		// Datei mit der Maus hineinziehen: Kasten grün färben.
		eingabe.addEventListener("dragenter", function () { kasten.classList.add("darueber"); });
		eingabe.addEventListener("dragleave", function () { kasten.classList.remove("darueber"); });
		eingabe.addEventListener("drop", function () { kasten.classList.remove("darueber"); });
	});


	/* -----------------------------------------------------------------
	   6. ENTWURF AUTOMATISCH SPEICHERN
	   Alle Texteingaben werden im Browser gemerkt. Dateien kann der
	   Browser nicht dauerhaft speichern – die muss man neu auswählen.
	   ----------------------------------------------------------------- */
	function speichereEntwurf() {
		const entwurf = {};
		// FormData liest alle Felder mit name="…" aus dem Formular.
		new FormData(formular).forEach(function (wert, name) {
			if (wert instanceof File) {
				return;   // Dateien überspringen
			}
			// Mehrere Werte mit gleichem Namen (z. B. Führerscheinklassen) als Liste.
			if (entwurf[name] !== undefined) {
				entwurf[name] = [].concat(entwurf[name], wert);
			} else {
				entwurf[name] = wert;
			}
		});
		speichere("bewerbung-entwurf", entwurf);
	}

	function ladeEntwurf() {
		const entwurf = lade("bewerbung-entwurf", null);
		if (!entwurf) {
			return;
		}
		Object.keys(entwurf).forEach(function (name) {
			const werte = [].concat(entwurf[name]);   // immer eine Liste
			formular.querySelectorAll('[name="' + name + '"]').forEach(function (feld) {
				if (feld.type === "file") {
					return;
				}
				if (feld.type === "checkbox" || feld.type === "radio") {
					feld.checked = werte.includes(feld.value);
				} else if (!(name === "stelle" && gewaehlteStelle)) {
					feld.value = werte[0];
				}
			});
		});
		zeigeKurzhinweis("Dein gespeicherter Entwurf wurde geladen.");
	}

	formular.addEventListener("input", verzoegert(speichereEntwurf, 500));
	formular.addEventListener("change", speichereEntwurf);


	/* -----------------------------------------------------------------
	   7. ÜBERSICHT VOR DEM ABSENDEN
	   Für jedes ausgefüllte Feld: Beschriftung und Wert.
	   ----------------------------------------------------------------- */
	function beschriftungVon(feld) {
		// Beschriftung steht im <span class="feld-beschriftung"> oder als data-beschriftung.
		const rahmen = feld.closest("[data-beschriftung]");
		if (rahmen) {
			return rahmen.dataset.beschriftung;
		}
		const beschriftung = feld.closest(".feld") && feld.closest(".feld").querySelector(".feld-beschriftung");
		return beschriftung ? beschriftung.textContent.replace("*", "").trim() : feld.name;
	}

	function zeigeZusammenfassung() {
		const zeilen = [];
		const schonGezeigt = {};
		formular.querySelectorAll("[name]").forEach(function (feld) {
			if (schonGezeigt[feld.name] || feld.name === "datenschutz") {
				return;
			}
			let wert = "";
			if (feld.type === "file") {
				wert = feld.files.length ? feld.files[0].name : "";
			} else if (feld.type === "checkbox" || feld.type === "radio") {
				// Alle angekreuzten Felder mit diesem Namen.
				wert = Array.from(formular.querySelectorAll('[name="' + feld.name + '"]:checked'))
					.map(function (angekreuzt) { return angekreuzt.value; }).join(", ");
				schonGezeigt[feld.name] = true;
			} else {
				wert = feld.name === "motivation" ? gekuerzt(feld.value, 160) : feld.value;
			}
			if (wert) {
				zeilen.push("<dt>" + sichererText(beschriftungVon(feld)) + "</dt><dd>" + sichererText(wert) + "</dd>");
			}
		});
		document.querySelector("#zusammenfassung").innerHTML = zeilen.join("");
	}


	/* -----------------------------------------------------------------
	   8. ABSENDEN
	   ----------------------------------------------------------------- */
	formular.addEventListener("submit", async function (ereignis) {
		ereignis.preventDefault();   // Seite nicht neu laden
		if (!pruefeSchritt(aktuellerSchritt)) {
			return;
		}
		absendenKnopf.disabled = true;
		absendenKnopf.textContent = "Wird gesendet …";
		let erfolgText = "";
		try {
			if (EINSTELLUNGEN.adresseBewerbungen) {
				// Echte Übertragung: alle Felder und Dateien auf einmal.
				const antwort = await fetch(EINSTELLUNGEN.adresseBewerbungen, { method: "POST", body: new FormData(formular) });
				if (!antwort.ok) {
					throw new Error("Server antwortet mit " + antwort.status);
				}
				erfolgText = "Vielen Dank! Deine Bewerbung ist bei uns angekommen. Du bekommst in Kürze eine Bestätigung per E-Mail.";
			} else {
				// Vorschau-Modus (adresseBewerbungen in grundlagen.js ist leer).
				erfolgText = "Vorschau-Modus: Das Formular funktioniert, es wurde aber nichts verschickt. Trage in grundlagen.js unter „adresseBewerbungen“ eine Adresse ein, um Bewerbungen wirklich zu empfangen.";
			}
		} catch (fehler) {
			absendenKnopf.disabled = false;
			absendenKnopf.textContent = "Bewerbung absenden";
			zeigeKurzhinweis("Senden hat nicht geklappt. Bitte später erneut versuchen.");
			return;
		}
		// Entwurf löschen und Dankeschön zeigen.
		// Gespeichert wurde unter „mvb-bewerbung-entwurf“ (speichere() setzt „mvb-“ davor).
		localStorage.removeItem("mvb-bewerbung-entwurf");
		formular.hidden = true;
		document.querySelector(".schritte").hidden = true;
		document.querySelector(".fortschritt").hidden = true;
		const fertig = document.querySelector("#fertig");
		fertig.querySelector("p").textContent = erfolgText;
		fertig.hidden = false;
		fertig.scrollIntoView({ block: "center" });
	});


	// Los geht's: Entwurf laden, Zähler setzen, Schritt 1 zeigen.
	ladeEntwurf();
	zaehle();
	zeigeSchritt(0);
	window.scrollTo(0, 0);
});
