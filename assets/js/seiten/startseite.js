/* =====================================================================
   seiten/startseite.js – NUR FÜR index.html

   LEGENDE
     1. Suchkasten (Start / Ziel) einrichten
     2. Bühne und Hinweise mit echten MVB-Meldungen füllen
     3. Baustellen und Störungen anzeigen
     4. Alle 5 Minuten aktualisieren
   ===================================================================== */

// Erst loslegen, wenn das HTML fertig eingelesen ist.
document.addEventListener("DOMContentLoaded", function () {

	/* -----------------------------------------------------------------
	   1. SUCHKASTEN
	   ----------------------------------------------------------------- */
	// Die beiden Eingabefelder mit Vorschlägen ausstatten (bausteine.js).
	const start = haltestellenEingabe(document.querySelector("#start"), { mitAdressen: true });
	const ziel = haltestellenEingabe(document.querySelector("#ziel"), { mitAdressen: true });

	// Tausch-Knopf: Start und Ziel vertauschen.
	document.querySelector("#tauschen").addEventListener("click", function () {
		const alterStart = start.wert();
		start.setze(ziel.wert());
		ziel.setze(alterStart);
	});

	// „Wann“ geändert: Bei „Abfahrt um“ / „Ankunft um“ das Zeitfeld zeigen.
	const wann = document.querySelector("#wann");
	const zeitFeld = document.querySelector("#zeit-feld");
	wann.addEventListener("change", function () {
		zeitFeld.hidden = wann.value === "jetzt";
		// Zeit vorausfüllen mit „jetzt“.
		if (!zeitFeld.querySelector("input").value) {
			zeitFeld.querySelector("input").value = datumFuerEingabefeld(new Date());
		}
	});

	// Formular abgeschickt („Verbindung finden“).
	document.querySelector("#suchformular").addEventListener("submit", async function (ereignis) {
		// Normalerweise lädt ein Formular die Seite neu – das verhindern wir.
		ereignis.preventDefault();
		// Beide Orte ermitteln (wartet, falls noch gesucht werden muss).
		const startOrt = await start.ermittle();
		const zielOrt = await ziel.ermittle();
		if (!startOrt || !zielOrt) {
			zeigeKurzhinweis("Bitte Start und Ziel eingeben.");
			return;
		}
		// Anfrage merken und zur Verbindungsseite wechseln, die sie dann ausführt.
		speichere("letzte-anfrage", {
			start: startOrt,
			ziel: zielOrt,
			wann: wann.value,
			zeit: zeitFeld.querySelector("input").value
		});
		window.location.href = "verbindungen.html?suchen=ja";
	});


	/* -----------------------------------------------------------------
	   2. BÜHNE UND WICHTIGE HINWEISE
	   ----------------------------------------------------------------- */
	async function zeigeNeuigkeiten() {
		const alle = await ladeNeuigkeiten();
		// Neuigkeiten = alles, was keine Baustelle ist.
		const neuigkeiten = alle.filter(function (meldung) { return !istBaustelle(meldung); });

		// Bühne: neueste Meldung mit Bild.
		const buehnenMeldung = neuigkeiten.find(function (meldung) { return meldung.bild; }) || neuigkeiten[0];
		if (buehnenMeldung) {
			document.querySelector("#buehne-schlagzeile").textContent = buehnenMeldung.titel;
			document.querySelector("#buehne-link").href = "meldung.html?id=" + encodeURIComponent(buehnenMeldung.kurzname);
			if (buehnenMeldung.bild) {
				// Große Bildfassung: WordPress hängt „-1024x683“ o. Ä. an – das entfernen wir.
				document.querySelector("#buehne-bild").src = buehnenMeldung.bild.replace(/-\d+x\d+(\.\w+)$/, "$1");
				document.querySelector("#buehne-bild").hidden = false;
				document.querySelector("#buehne-bild").alt = buehnenMeldung.titel;
				// ©-Kasten unten rechts an der Bühne (bausteine.js Abschnitt 6).
				setzeBildquelle(document.querySelector(".buehne"), document.querySelector("#buehne-bild"));
			}
		}

		// Wichtige Hinweise: die drei neuesten Meldungen der Startseiten-Kategorie.
		const hinweise = alle.filter(function (meldung) { return meldung.kategorien.includes(EINSTELLUNGEN.kategorieStartseite); }).slice(0, 3);
		document.querySelector("#hinweise").innerHTML = hinweise.map(function (meldung) {
			// Jede Meldung ist eine ganze Zeile mit Pfeil (style.css Abschnitt 11, Pfeil-Liste) – kein Text-Link.
			return '<li><a href="meldung.html?id=' + encodeURIComponent(meldung.kurzname) + '"><span>' + sichererText(meldung.titel) +
				"<small>" + datumKurz(meldung.datum) + "</small></span>" + symbol("pfeil") + "</a></li>";
		}).join("");

		// MVB-News: die drei neuesten Neuigkeiten als Karten.
		document.querySelector("#neuigkeiten").innerHTML = neuigkeiten.slice(0, 3).map(neuigkeitKarte).join("");
	}


	/* -----------------------------------------------------------------
	   3. BAUSTELLEN UND STÖRUNGEN
	   ----------------------------------------------------------------- */
	async function zeigeStoerungen() {
		const stoerungen = await ladeAlleStoerungen();
		const liste = document.querySelector("#stoerungen");
		// Die vier neuesten anzeigen.
		liste.innerHTML = stoerungen.slice(0, 4).map(stoerungsEintrag).join("") || '<li class="leer-hinweis">Zurzeit keine Meldungen.</li>';
		// Klick auf eine Störung → Fenster mit Details und Karte.
		liste.onclick = function (ereignis) {
			const knopf = ereignis.target.closest(".stoerung");
			if (!knopf) {
				return;
			}
			const stoerung = stoerungen.find(function (eintrag) { return eintrag.kennung === knopf.dataset.kennung; });
			oeffneStoerung(stoerung);
		};
	}

	// Alles starten (läuft gleichzeitig im Hintergrund).
	zeigeNeuigkeiten();
	zeigeStoerungen();
	zeigePuenktlichkeit(document.querySelector("#puenktlichkeit"));


	/* -----------------------------------------------------------------
	   4. ALLE 5 MINUTEN AKTUALISIEREN
	   ----------------------------------------------------------------- */
	setInterval(function () {
		neuigkeitenSpeicher = null;   // Speicher leeren, damit neu geladen wird
		zeigeNeuigkeiten();
		zeigeStoerungen();
		zeigePuenktlichkeit(document.querySelector("#puenktlichkeit"));
	}, EINSTELLUNGEN.aktualisierungAlleMillisekunden);
});
