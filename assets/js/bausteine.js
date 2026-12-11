/* =====================================================================
   bausteine.js – TEILE, DIE AUF MEHREREN SEITEN VORKOMMEN

   LEGENDE
     1. Eingabefeld für Haltestellen/Orte mit Vorschlägen
     2. Neuigkeiten-Karte (HTML)
     3. Störungen: Eintrag, Details und Karte
     4. Fahrtverlauf (Fenster mit allen Halten einer Fahrt)
     5. Pünktlichkeit des Netzes in Prozent
     6. Bilder: ©-Kasten, große Ansicht, kein Speichern
     7. Eigener Videoplayer im MVB-Design
     8. Übernommenen Text fertig machen (Bilder + Videos)
     9. Unsere Fahrzeuge (Fahrzeug-Symbole, Karten, Symbole im Text)
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. EINGABEFELD MIT VORSCHLÄGEN
   Benutzung:  const start = haltestellenEingabe(document.querySelector("#start"), { mitAdressen: true });
   Das HTML dazu (siehe verbindungen.html):
     <label class="feld" id="start">
       <span class="feld-beschriftung">Start</span>
       <input class="feld-eingabe" type="text" autocomplete="off">
       <div class="vorschlaege" hidden></div>
     </label>
   Gibt ein Objekt zurück mit:
     .wert()          → gewählter Ort (oder null)
     .setze(ort)      → Ort eintragen
     .ermittle()      → wartet und findet notfalls selbst den besten Treffer
   optionen.beiAuswahl(ort) wird aufgerufen, sobald jemand einen Vorschlag wählt.
   --------------------------------------------------------------------- */
function haltestellenEingabe(feld, optionen) {
	optionen = optionen || {};
	const eingabe = feld.querySelector("input");          // das Textfeld
	const liste = feld.querySelector(".vorschlaege");     // die Vorschlagsliste
	let gewaehlterOrt = null;                             // was ausgewählt wurde
	let vorschlaege = [];                                 // aktuell angezeigte Vorschläge
	let markiert = -1;                                    // per Pfeiltaste markierter Vorschlag
	let suchNummer = 0;                                   // zählt Suchen, damit alte Antworten ignoriert werden

	// Vorschläge anzeigen.
	function zeige(orte, titel) {
		vorschlaege = orte;
		markiert = -1;
		if (!orte.length) {
			liste.hidden = true;   // nichts gefunden → Liste verstecken
			return;
		}
		liste.innerHTML = '<div class="vorschlaege-titel">' + sichererText(titel) + "</div>" +
			orte.map(function (ort, stelle) {
				// Bei Haltestellen aus unserem Netz die Linien rechts anzeigen.
				const linienHier = ort.id && liniennetz ? linienAnHaltestelle(ort.id) : [];
				return '<button type="button" class="vorschlag" data-stelle="' + stelle + '">' +
					symbol(ort.art === "adresse" ? "ort" : "strassenbahn") +
					// Name und – bei Haltestellen – das Rollstuhl-Zeichen (schwarz/rot/lila, siehe liniennetz.js Abschnitt 5).
					"<span>" + sichererText(ort.name) + (ort.art === "adresse" ? "" : barrierefreiheitsZeichen(ort.name)) + "</span>" +
					'<span class="vorschlag-linien">' + linienGruppen(linienHier) + "</span></button>";
			}).join("");
		liste.hidden = false;
	}

	// Zuletzt gewählte Haltestellen (gespeichert im Browser).
	function zuletztGewaehlt() {
		return lade("zuletzt-gesucht", []);
	}

	// Suchen, während getippt wird – verzögert um 150 ms.
	const suche = verzoegert(async function () {
		const text = eingabe.value.trim();
		const meineNummer = ++suchNummer;   // ++ erhöht um 1
		if (text.length < 2) {
			zeige(zuletztGewaehlt(), "Zuletzt gesucht");
			return;
		}
		await ladeLiniennetz();
		// Zuerst unsere Haltestellen (sofort, ohne Internet).
		const haltestellen = sucheHaltestellen(text, 8).map(function (treffer) {
			return { id: treffer.id, name: treffer.name, breitengrad: treffer.breitengrad, laengengrad: treffer.laengengrad, haltepunkt: haltestelle(treffer.id).haltepunkt, art: "haltestelle" };
		});
		zeige(haltestellen, "Haltestellen");
		// Dann (falls gewünscht) Adressen aus dem Internet ergänzen.
		if (optionen.mitAdressen && text.length >= 3) {
			const orte = await sucheOrte(text);
			// Inzwischen weitergetippt oder schon gewählt? Dann diese Antwort ignorieren.
			if (meineNummer !== suchNummer || gewaehlterOrt) {
				return;
			}
			const adressen = orte.filter(function (ort) { return ort.art === "adresse"; }).slice(0, 5);
			zeige(haltestellen.concat(adressen), "Vorschläge");
		}
	}, 150);

	// Einen Vorschlag übernehmen.
	function waehle(ort) {
		suchNummer++;                      // laufende Suche ungültig machen
		gewaehlterOrt = ort;
		eingabe.value = ort.name;
		liste.hidden = true;
		// Haltestellen in „Zuletzt gesucht“ merken (die neueste vorne, höchstens 6).
		if (ort.art === "haltestelle") {
			const bisher = zuletztGewaehlt().filter(function (alt) { return alt.name !== ort.name; });
			speichere("zuletzt-gesucht", [ort].concat(bisher).slice(0, 6));
		}
		if (optionen.beiAuswahl) {
			optionen.beiAuswahl(ort);
		}
	}

	// Tippen: Auswahl zurücksetzen und suchen.
	eingabe.addEventListener("input", function () {
		gewaehlterOrt = null;
		suche();
	});
	// Feld angeklickt: bei leerem Feld „Zuletzt gesucht“ zeigen.
	eingabe.addEventListener("focus", function () {
		if (!eingabe.value.trim()) {
			zeige(zuletztGewaehlt(), "Zuletzt gesucht");
		}
	});
	// Tastatur: Pfeile hoch/runter markieren, Enter wählt, Escape schließt.
	eingabe.addEventListener("keydown", function (ereignis) {
		const knoepfe = liste.querySelectorAll(".vorschlag");
		if (ereignis.key === "ArrowDown" || ereignis.key === "ArrowUp") {
			ereignis.preventDefault();
			if (!knoepfe.length) {
				return;
			}
			// Weiter oder zurück, am Ende wieder von vorne (% = Rest).
			markiert = (markiert + (ereignis.key === "ArrowDown" ? 1 : -1) + knoepfe.length) % knoepfe.length;
			knoepfe.forEach(function (knopf, stelle) { knopf.classList.toggle("ausgewaehlt", stelle === markiert); });
		} else if (ereignis.key === "Enter" && !liste.hidden && vorschlaege.length) {
			ereignis.preventDefault();
			waehle(vorschlaege[Math.max(0, markiert)]);
		} else if (ereignis.key === "Escape") {
			liste.hidden = true;
		}
	});
	// mousedown verhindern, damit das Feld beim Klick auf einen Vorschlag nicht den Fokus verliert.
	liste.addEventListener("mousedown", function (ereignis) {
		ereignis.preventDefault();
	});
	// Klick auf einen Vorschlag.
	liste.addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest(".vorschlag");   // closest sucht das nächste passende Eltern-Element
		if (knopf) {
			waehle(vorschlaege[Number(knopf.dataset.stelle)]);
		}
	});
	// Feld verlassen: Liste kurz danach schließen (Zeit für einen Klick lassen).
	eingabe.addEventListener("blur", function () {
		setTimeout(function () { liste.hidden = true; }, 150);
	});

	return {
		wert: function () {
			return gewaehlterOrt;
		},
		setze: function (ort) {
			gewaehlterOrt = ort;
			eingabe.value = ort ? ort.name : "";
		},
		textfeld: eingabe,
		// Wenn nichts gewählt, aber etwas getippt wurde: besten Treffer selbst suchen.
		ermittle: async function () {
			if (gewaehlterOrt) {
				return gewaehlterOrt;
			}
			const text = eingabe.value.trim();
			if (!text) {
				return null;
			}
			await ladeLiniennetz();
			const treffer = sucheHaltestellen(text, 1)[0];
			if (treffer) {
				this.setze({ id: treffer.id, name: treffer.name, breitengrad: treffer.breitengrad, laengengrad: treffer.laengengrad, haltepunkt: haltestelle(treffer.id).haltepunkt, art: "haltestelle" });
				return gewaehlterOrt;
			}
			const orte = await sucheOrte(text);
			if (orte[0]) {
				this.setze(orte[0]);
			}
			return gewaehlterOrt;
		}
	};
}


/* ---------------------------------------------------------------------
   2. NEUIGKEITEN-KARTE
   --------------------------------------------------------------------- */
function neuigkeitKarte(meldung) {
	// Link zur Detailseite: meldung.html?id=kurzname
	return '<a class="neuigkeit" href="meldung.html?id=' + encodeURIComponent(meldung.kurzname) + '">' +
		'<span class="neuigkeit-datum">' + datumKurz(meldung.datum) + "</span>" +
		'<span class="neuigkeit-titel">' + sichererText(meldung.titel) + "</span>" +
		symbol("pfeil", "kachel-pfeil") + "</a>";
}


/* ---------------------------------------------------------------------
   3. STÖRUNGEN
   --------------------------------------------------------------------- */
// Eine Zeile in der Störungsliste (Startseite).
function stoerungsEintrag(stoerung) {
	return '<li><button class="stoerung" data-kennung="' + sichererText(stoerung.kennung) + '"><span>' +
		'<span class="stoerung-titel">' + linienGruppen(stoerung.linien) + " " + sichererText(stoerung.titel) + "</span>" +
		'<span class="stoerung-schilder">' + schilderHtml(stoerung.schilder) + "</span></span>" +
		symbol("info") + "</button></li>";
}

// Der ausführliche Inhalt einer Störung (Datum, Karte, Text).
// ohneDatum = true lässt die Datumszeile weg (wenn sie schon darüber steht).
function stoerungsDetails(stoerung, ohneDatum) {
	const datumZeile = '<p class="datum-zeile">Von ' + datumKurz(stoerung.gueltigAb || stoerung.datum) +
		(stoerung.gueltigBis ? " bis " + datumKurz(stoerung.gueltigBis) : " bis auf Weiteres") + "</p>";
	return (ohneDatum ? "" : datumZeile) +
		'<div class="stoerungskarte-bereich"></div>' +
		'<div class="uebernommener-text">' +
		(stoerung.html ? bereinigtesHtml(stoerung.html) : "<p>" + sichererText(stoerung.text) + "</p>") +
		(stoerung.haltestellen && stoerung.haltestellen.length ? "<p><strong>Betroffene Haltestellen:</strong> " + sichererText(stoerung.haltestellen.join(", ")) + "</p>" : "") +
		"</div>" +
		// Baustellen-Meldungen haben eine eigene Seite auf dieser Webseite.
		(stoerung.kurzname ? '<p><a class="knopf knopf-umrandet knopf-klein" href="meldung.html?id=' + encodeURIComponent(stoerung.kurzname) + '">Ganze Meldung lesen' + symbol("pfeil") + "</a></p>" : "");
}

// Störungskarte in einen Bereich zeichnen.
async function zeigeStoerungskarte(bereich, stoerung) {
	if (!bereich) {
		return;
	}
	bereich.innerHTML = '<div class="lade-kreisel"></div>';
	let plan;
	try {
		plan = await stoerungsPlan(stoerung);
	} catch (fehler) {
		plan = null;
	}
	// Nichts Brauchbares gefunden → keine Karte.
	if (!plan || (!plan.gesperrt.length && !plan.linien.length)) {
		bereich.innerHTML = "";
		return;
	}
	// Nur die Karte – ohne Legende. Rotes X und H-Schild erklären sich beim Überfahren selbst (title).
	bereich.innerHTML = '<div class="stoerungskarte"></div>';
	erstelleKarte(bereich.querySelector(".stoerungskarte"), function (karte) {
		zeichneStoerung(karte, plan);
	}, plan.bereich[0], 14);
}

// Störung in einem Fenster öffnen.
function oeffneStoerung(stoerung) {
	const inhalt = oeffneFenster("Baumaßnahme oder Störung",
		'<h3 style="margin-bottom:8px">' + linienGruppen(stoerung.linien) + " " + sichererText(stoerung.titel) + "</h3>" +
		'<div class="stoerung-schilder">' + schilderHtml(stoerung.schilder) + "</div>" +
		stoerungsDetails(stoerung));
	zeigeStoerungskarte(inhalt.querySelector(".stoerungskarte-bereich"), stoerung);
}


/* ---------------------------------------------------------------------
   4. FAHRTVERLAUF – wie in der Muvit-App
   fahrt = { linie, richtung, fahrtId, fahrtQuelle, abHaltestelle (Name, optional) }
   Öffnet ein Fenster: senkrechte Linie in Linienfarbe, jeder Halt mit Zeit.
   Schon passierte Halte sind blass, der Halt, an dem man einsteigt, ist fett.
   --------------------------------------------------------------------- */
async function zeigeFahrtverlauf(fahrt) {
	const inhalt = oeffneFenster(
		"Fahrtverlauf",
		'<div class="fahrtverlauf-kopf">' + linienZeichen(fahrt.linie, "gross") + "<strong>" + sichererText(fahrt.richtung) + "</strong></div>" +
		'<div class="fahrtverlauf-bereich"><div class="lade-kreisel"></div></div>'
	);
	const bereich = inhalt.querySelector(".fahrtverlauf-bereich");
	let verlauf = null;
	try {
		verlauf = await ladeFahrtverlauf(fahrt.fahrtId, fahrt.fahrtQuelle);
	} catch (fehler) {
		verlauf = null;
	}
	if (!verlauf || !verlauf.halte.length) {
		bereich.innerHTML = '<p class="leer-hinweis">Der Fahrtverlauf ist gerade nicht verfügbar.</p>';
		return;
	}
	const jetzt = Date.now();
	// Halt, an dem man einsteigt (gleicher Name) – für die Hervorhebung.
	const einstieg = fahrt.abHaltestelle ? suchform(ohneStadtname(fahrt.abHaltestelle)) : "";
	// --linienfarbe benutzt style.css (Abschnitt 16) für die senkrechte Linie.
	bereich.innerHTML = '<ol class="fahrtverlauf" style="--linienfarbe:' + linienfarbe(fahrt.linie) + '">' +
		verlauf.halte.map(function (halt) {
			const zeit = halt.abfahrt || halt.ankunft;
			const geplant = halt.abfahrtGeplant || halt.ankunftGeplant;
			const status = statusEinerFahrt({ faelltAus: halt.faelltAus || verlauf.faelltAus, hatEchtzeit: halt.verspaetungInMinuten !== null, verspaetungInMinuten: halt.verspaetungInMinuten });
			// Klassen: vorbei = Zeit liegt in der Vergangenheit; einstieg = hier steigt man ein.
			const klassen = [
				zeit && new Date(zeit).getTime() < jetzt - 30000 ? "vorbei" : "",
				einstieg && suchform(halt.name) === einstieg ? "einstieg" : "",
				halt.faelltAus ? "faellt-aus" : ""
			].join(" ");
			return '<li class="' + klassen + '">' +
				'<span class="fahrtverlauf-zeit">' + uhrzeitMitStatus(geplant, zeit, { faelltAus: halt.faelltAus, hatEchtzeit: halt.verspaetungInMinuten !== null, verspaetungInMinuten: halt.verspaetungInMinuten }) + "</span>" +
				'<span class="fahrtverlauf-punkt"></span>' +
				'<span class="fahrtverlauf-name">' + sichererText(halt.name) +
				(halt.bahnsteig ? ' <span class="bahnsteig">Bstg. ' + sichererText(halt.bahnsteig) + "</span>" : "") +
				(halt.verspaetungInMinuten ? ' <small class="' + status.klasse + '">' + (halt.verspaetungInMinuten > 0 ? "+" : "") + halt.verspaetungInMinuten + " Min.</small>" : "") +
				"</span></li>";
		}).join("") + "</ol>";
	// Zum Einstiegs-Halt (oder zum nächsten kommenden Halt) scrollen.
	const ziel = bereich.querySelector(".einstieg") || bereich.querySelector("li:not(.vorbei)");
	if (ziel) {
		ziel.scrollIntoView({ block: "center" });
	}
}


/* ---------------------------------------------------------------------
   5. PÜNKTLICHKEIT DES NETZES – Zahlen in Prozent (ohne Farb-Legende)
   element = leerer Behälter; zeigePuenktlichkeit füllt ihn.
   --------------------------------------------------------------------- */
async function zeigePuenktlichkeit(element) {
	if (!element) {
		return;
	}
	element.innerHTML = '<div class="lade-kreisel"></div>';
	const ergebnis = await messePuenktlichkeit().catch(function () { return null; });
	if (!ergebnis) {
		element.innerHTML = '<p class="leer-hinweis">Die Pünktlichkeit kann gerade nicht ermittelt werden.</p>';
		return;
	}
	// Eine Zeile mit Zahl und Balken. --anteil steuert die Breite des Balkens (style.css).
	function zeile(name, wert) {
		if (wert === null) {
			return "";
		}
		return '<div class="puenktlichkeit-zeile"><span>' + name + "</span><strong>" + wert + ' %</strong><span class="puenktlichkeit-balken" style="--anteil:' + wert + '%"></span></div>';
	}
	element.innerHTML =
		'<div class="puenktlichkeit-gesamt"><strong>' + ergebnis.gesamt + ' %</strong><span>der Fahrten im ganzen Netz sind gerade pünktlich</span></div>' +
		zeile("Straßenbahn", ergebnis.strassenbahn) +
		zeile("Bus", ergebnis.bus) +
		'<p class="datum-zeile">' + ergebnis.anzahlFahrten + " Fahrten an den 10 größten Haltestellen · Stand " + uhrzeit(new Date(ergebnis.zeitpunkt)) + " Uhr</p>";
}


/* ---------------------------------------------------------------------
   6. BILDER: ©-KASTEN, GROSSE ANSICHT, KEIN SPEICHERN
   bereiteBilderVor(behaelter, { vergroessern: true })
     – setzt unten rechts an jedes Bild einen kleinen runden Kasten mit ©.
       Ein Klick darauf zeigt, von wem das Bild ist.
     – vergroessern: true → Klick aufs Bild öffnet die große Ansicht (Zoomen und Verschieben).
   setzeBildquelle(rahmen, bild) setzt den ©-Kasten an ein einzelnes Bild (z. B. auf der Startseite).
   --------------------------------------------------------------------- */
let bildquellen = null;   // { "2026/12/foto": "Peter Gercke" } aus data/bildquellen.json

async function ladeBildquellen() {
	if (!bildquellen) {
		bildquellen = ladeJson("data/bildquellen.json", 8000)
			.then(function (daten) { return daten.bilder || {}; })
			.catch(function () { return {}; });
	}
	return bildquellen;
}

// Wer hat das Bild gemacht? Unbekannt → die MVB selbst.
async function urheberEinesBildes(adresse) {
	const quellen = await ladeBildquellen();
	return quellen[bildSchluessel(adresse)] || "Magdeburger Verkehrsbetriebe GmbH & Co. KG";
}

// Lange drücken (Handy) oder Rechtsklick auf ein Bild: kein Menü zum Speichern oder Kopieren.
// Ziehen eines Bildes (z. B. auf den Schreibtisch) ist ebenfalls aus.
document.addEventListener("contextmenu", function (ereignis) {
	if (ereignis.target.closest("img, .bild-rahmen, .video-spieler")) {
		ereignis.preventDefault();
	}
});
document.addEventListener("dragstart", function (ereignis) {
	if (ereignis.target.tagName === "IMG") {
		ereignis.preventDefault();
	}
});

// Den ©-Kasten an einen Rahmen hängen. rahmen = Element mit position: relative, bild = das <img>.
function setzeBildquelle(rahmen, bild) {
	const knopf = document.createElement("button");
	knopf.type = "button";
	knopf.className = "bild-copyright";
	knopf.setAttribute("aria-label", "Bildquelle anzeigen");
	knopf.innerHTML = symbol("copyright");
	rahmen.appendChild(knopf);
	knopf.addEventListener("click", async function (ereignis) {
		// Klick soll nicht zusätzlich das Bild vergrößern.
		ereignis.stopPropagation();
		// Schon offen? Dann schließen.
		const offen = rahmen.querySelector(".bild-quelle");
		if (offen) {
			offen.remove();
			return;
		}
		document.querySelectorAll(".bild-quelle").forEach(function (andere) { andere.remove(); });
		const urheber = await urheberEinesBildes(bild.getAttribute("src"));
		const karte = document.createElement("div");
		karte.className = "bild-quelle";
		karte.innerHTML = "<strong>" + symbol("copyright") + sichererText(urheber) + "</strong>" +
			(bild.alt ? "<span>" + sichererText(gekuerzt(bild.alt, 160)) + "</span>" : "");
		rahmen.appendChild(karte);
	});
}

// Klick irgendwo anders schließt die Bildquelle wieder.
document.addEventListener("click", function (ereignis) {
	if (!ereignis.target.closest(".bild-quelle, .bild-copyright")) {
		document.querySelectorAll(".bild-quelle").forEach(function (karte) { karte.remove(); });
	}
});

function bereiteBilderVor(behaelter, optionen) {
	optionen = optionen || {};
	behaelter.querySelectorAll("img").forEach(function (bild) {
		// Schon vorbereitet, im Videoplayer oder im Logo? Dann nichts tun.
		if (bild.closest(".bild-rahmen, .video-spieler, .logo")) {
			return;
		}
		bild.draggable = false;
		// Rahmen um das Bild legen: <span class="bild-rahmen"><img>…©…</span>
		const rahmen = document.createElement("span");
		rahmen.className = "bild-rahmen";
		bild.replaceWith(rahmen);
		rahmen.appendChild(bild);
		setzeBildquelle(rahmen, bild);
		if (optionen.vergroessern) {
			rahmen.classList.add("vergroesserbar");
			bild.addEventListener("click", function () {
				oeffneBildansicht(bild);
			});
		}
		// Kleine Bilder (Symbole, Logos im Text) bekommen weder © noch Vergrößern.
		function pruefeGroesse() {
			if (bild.naturalWidth && bild.naturalWidth < 200) {
				rahmen.classList.add("bild-klein");
			}
		}
		if (bild.complete) {
			pruefeGroesse();
		} else {
			bild.addEventListener("load", pruefeGroesse);
		}
	});
}

// Große Ansicht eines Bildes: dunkler Hintergrund, Bild in voller Größe.
// Klick aufs Bild oder „+“ zoomt hinein, mit der Maus oder dem Finger verschieben, Esc schließt.
async function oeffneBildansicht(bild) {
	const urheber = await urheberEinesBildes(bild.getAttribute("src"));
	const ansicht = document.createElement("div");
	ansicht.className = "bildansicht";
	ansicht.setAttribute("role", "dialog");
	ansicht.setAttribute("aria-modal", "true");
	ansicht.setAttribute("aria-label", "Bild vergrößert");
	ansicht.innerHTML =
		'<div class="bildansicht-leiste">' +
			'<button class="symbol-knopf" type="button" data-aktion="kleiner" aria-label="Verkleinern">' + symbol("minus") + "</button>" +
			'<span class="bildansicht-stufe">100 %</span>' +
			'<button class="symbol-knopf" type="button" data-aktion="groesser" aria-label="Vergrößern">' + symbol("plus") + "</button>" +
			'<button class="symbol-knopf" type="button" data-aktion="schliessen" aria-label="Schließen">' + symbol("schliessen") + "</button>" +
		"</div>" +
		'<div class="bildansicht-flaeche"><img alt="' + sichererText(bild.alt) + '" draggable="false" src="' + sichererText(groessteBildfassung(bild.getAttribute("src"))) + '"></div>' +
		'<div class="bildansicht-unten"><strong>' + symbol("copyright") + sichererText(urheber) + "</strong>" +
		(bild.alt ? "<span>" + sichererText(bild.alt) + "</span>" : "") + "</div>";
	document.body.appendChild(ansicht);
	document.documentElement.style.overflow = "hidden";
	const flaeche = ansicht.querySelector(".bildansicht-flaeche");
	const grossesBild = flaeche.querySelector("img");
	// Kleineres Bild anzeigen, falls es die große Fassung nicht gibt.
	grossesBild.addEventListener("error", function () {
		if (grossesBild.src !== bild.src) {
			grossesBild.src = bild.src;
		}
	}, { once: true });

	// Zoom-Stufe und Verschiebung (in Bildschirmpunkten).
	let stufe = 1;
	let verschiebungX = 0;
	let verschiebungY = 0;
	function anwenden() {
		// Nicht weiter schieben, als das Bild groß ist.
		const grenzeX = (grossesBild.clientWidth * stufe - grossesBild.clientWidth) / 2;
		const grenzeY = (grossesBild.clientHeight * stufe - grossesBild.clientHeight) / 2;
		verschiebungX = Math.max(-grenzeX, Math.min(grenzeX, verschiebungX));
		verschiebungY = Math.max(-grenzeY, Math.min(grenzeY, verschiebungY));
		grossesBild.style.transform = "translate(" + verschiebungX + "px, " + verschiebungY + "px) scale(" + stufe + ")";
		ansicht.querySelector(".bildansicht-stufe").textContent = Math.round(stufe * 100) + " %";
		ansicht.classList.toggle("gezoomt", stufe > 1);
	}
	function zoome(neueStufe, punktX, punktY) {
		neueStufe = Math.max(1, Math.min(5, neueStufe));
		// Um den angeklickten Punkt herum zoomen (sonst springt das Bild weg).
		if (punktX !== undefined) {
			const rechteck = flaeche.getBoundingClientRect();
			const abstandX = punktX - (rechteck.left + rechteck.width / 2) - verschiebungX;
			const abstandY = punktY - (rechteck.top + rechteck.height / 2) - verschiebungY;
			verschiebungX -= abstandX * (neueStufe / stufe - 1);
			verschiebungY -= abstandY * (neueStufe / stufe - 1);
		}
		if (neueStufe === 1) {
			verschiebungX = 0;
			verschiebungY = 0;
		}
		stufe = neueStufe;
		anwenden();
	}

	// Ziehen mit Maus oder Finger (Pointer-Ereignisse decken beides ab).
	let ziehen = null;
	let gezogen = false;
	flaeche.addEventListener("pointerdown", function (ereignis) {
		ziehen = { x: ereignis.clientX, y: ereignis.clientY, startX: verschiebungX, startY: verschiebungY };
		gezogen = false;
	});
	flaeche.addEventListener("pointermove", function (ereignis) {
		if (!ziehen || stufe === 1) {
			return;
		}
		const dx = ereignis.clientX - ziehen.x;
		const dy = ereignis.clientY - ziehen.y;
		if (Math.abs(dx) + Math.abs(dy) > 4) {
			gezogen = true;
			flaeche.setPointerCapture(ereignis.pointerId);
		}
		verschiebungX = ziehen.startX + dx;
		verschiebungY = ziehen.startY + dy;
		anwenden();
	});
	flaeche.addEventListener("pointerup", function (ereignis) {
		const warZiehen = gezogen;
		ziehen = null;
		if (warZiehen) {
			return;
		}
		// Einfacher Klick: aufs Bild → zoomen / zurück; daneben → schließen.
		if (ereignis.target === grossesBild) {
			zoome(stufe > 1 ? 1 : 2.5, ereignis.clientX, ereignis.clientY);
		} else if (stufe === 1) {
			schliessen();
		}
	});
	// Mausrad zoomt.
	flaeche.addEventListener("wheel", function (ereignis) {
		ereignis.preventDefault();
		zoome(stufe * (ereignis.deltaY < 0 ? 1.2 : 1 / 1.2), ereignis.clientX, ereignis.clientY);
	}, { passive: false });

	function schliessen() {
		ansicht.remove();
		document.documentElement.style.overflow = "";
		document.removeEventListener("keydown", tasten);
	}
	function tasten(ereignis) {
		if (ereignis.key === "Escape") {
			schliessen();
		}
	}
	document.addEventListener("keydown", tasten);
	ansicht.querySelector(".bildansicht-leiste").addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest("[data-aktion]");
		if (!knopf) {
			return;
		}
		if (knopf.dataset.aktion === "schliessen") {
			schliessen();
		} else {
			zoome(stufe * (knopf.dataset.aktion === "groesser" ? 1.5 : 1 / 1.5));
		}
	});
	ansicht.querySelector("[data-aktion='schliessen']").focus();
}


/* ---------------------------------------------------------------------
   7. EIGENER VIDEOPLAYER IM MVB-DESIGN
   bereiteVideosVor(behaelter) macht aus jedem Platzhalter
     <div class="video-spieler" data-art="youtube|datei" data-quelle="…">
   (den setzt bereinigtesHtml, grundlagen.js) einen Player mit eigener Steuerung:
   kleiner grüner Start-Knopf in der Mitte, Leiste mit Abspielen/Pause, Zeit,
   Fortschritt, Ton und Vollbild. Das Video läuft HIER auf der Seite.
   – „datei“: MP4-Datei mit dem <video>-Element des Browsers.
   – „youtube“: YouTube spielt nur das Bild ab (ohne eigene Bedienelemente),
     gesteuert wird alles über unsere Leiste (YouTube-IFrame-Schnittstelle).
   --------------------------------------------------------------------- */
let youtubeSchnittstelle = null;   // wird beim ersten YouTube-Video geladen

function ladeYoutubeSchnittstelle() {
	if (!youtubeSchnittstelle) {
		youtubeSchnittstelle = new Promise(function (fertig, fehler) {
			if (window.YT && window.YT.Player) {
				fertig(window.YT);
				return;
			}
			// YouTube ruft diese Funktion auf, sobald die Schnittstelle bereit ist.
			window.onYouTubeIframeAPIReady = function () { fertig(window.YT); };
			const skript = document.createElement("script");
			skript.src = "https://www.youtube.com/iframe_api";
			skript.onerror = fehler;
			document.head.appendChild(skript);
		});
	}
	return youtubeSchnittstelle;
}

// Sekunden → „1:05“
function videoZeit(sekunden) {
	sekunden = Math.max(0, Math.floor(sekunden || 0));
	return Math.floor(sekunden / 60) + ":" + String(sekunden % 60).padStart(2, "0");
}

function bereiteVideosVor(behaelter) {
	behaelter.querySelectorAll(".video-spieler[data-quelle]:not(.bereit)").forEach(baueVideoplayer);
}

function baueVideoplayer(spieler) {
	const art = spieler.dataset.art;
	const quelle = spieler.dataset.quelle;
	spieler.classList.add("bereit");
	spieler.tabIndex = 0;   // mit der Tastatur erreichbar (Leertaste = Abspielen/Pause)
	spieler.setAttribute("aria-label", "Video");
	// Vorschaubild: bei YouTube das Standbild von YouTube, bei Dateien das erste Bild des Videos.
	const vorschau = art === "youtube"
		? '<img class="video-vorschau" alt="" draggable="false" src="https://i.ytimg.com/vi/' + encodeURIComponent(quelle) + '/hqdefault.jpg">'
		: "";
	spieler.innerHTML =
		'<div class="video-buehne">' +
			(art === "datei" ? '<video class="video-bild" preload="metadata" playsinline src="' + sichererText(quelle) + '#t=0.1"></video>' : '<div class="video-bild"></div>') +
			vorschau +
			'<button class="video-start" type="button" aria-label="Video abspielen">' + symbol("abspielen") + "</button>" +
			'<div class="video-laden lade-kreisel" hidden></div>' +
			'<div class="video-leiste">' +
				'<button class="video-knopf" type="button" data-aktion="abspielen" aria-label="Abspielen">' + symbol("abspielen") + "</button>" +
				'<span class="video-zeit" data-zeit="jetzt">0:00</span>' +
				'<input class="video-fortschritt" type="range" min="0" max="1000" value="0" step="1" aria-label="Stelle im Video">' +
				'<span class="video-zeit" data-zeit="gesamt">0:00</span>' +
				'<button class="video-knopf" type="button" data-aktion="ton" aria-label="Ton aus">' + symbol("lautsprecher") + "</button>" +
				'<button class="video-knopf" type="button" data-aktion="vollbild" aria-label="Vollbild">' + symbol("vollbild") + "</button>" +
			"</div>" +
		"</div>";
	const buehne = spieler.querySelector(".video-buehne");
	const fortschritt = spieler.querySelector(".video-fortschritt");
	const zeitJetzt = spieler.querySelector("[data-zeit='jetzt']");
	const zeitGesamt = spieler.querySelector("[data-zeit='gesamt']");
	const knopfAbspielen = spieler.querySelector("[data-aktion='abspielen']");
	const knopfTon = spieler.querySelector("[data-aktion='ton']");
	let wirdGezogen = false;   // Fortschrittsbalken wird gerade bewegt

	// Einheitliche Steuerung – egal ob <video> oder YouTube. Die Funktionen setzt unten der passende Teil.
	const steuerung = { abspielen: null, pause: null, laeuft: null, zeit: null, dauer: null, springe: null, stumm: null, istStumm: null };

	// Anzeige an den Zustand anpassen.
	function zeigeZustand() {
		const laeuft = steuerung.laeuft && steuerung.laeuft();
		spieler.classList.toggle("laeuft", !!laeuft);
		knopfAbspielen.innerHTML = symbol(laeuft ? "pause" : "abspielen");
		knopfAbspielen.setAttribute("aria-label", laeuft ? "Pause" : "Abspielen");
		const stumm = steuerung.istStumm && steuerung.istStumm();
		knopfTon.innerHTML = symbol(stumm ? "stumm" : "lautsprecher");
		knopfTon.setAttribute("aria-label", stumm ? "Ton an" : "Ton aus");
	}
	function zeigeZeit() {
		if (!steuerung.zeit) {
			return;
		}
		const dauer = steuerung.dauer() || 0;
		const zeit = steuerung.zeit() || 0;
		zeitJetzt.textContent = videoZeit(zeit);
		zeitGesamt.textContent = videoZeit(dauer);
		if (!wirdGezogen && dauer) {
			fortschritt.value = Math.round(zeit / dauer * 1000);
		}
		// --fortschritt färbt den Balken bis zur aktuellen Stelle grün (style.css).
		fortschritt.style.setProperty("--fortschritt", (fortschritt.value / 10) + "%");
	}

	// Erstes Abspielen: Player vorbereiten (bei YouTube erst jetzt laden).
	let gestartet = false;
	async function starte() {
		if (gestartet) {
			umschalten();
			return;
		}
		gestartet = true;
		spieler.classList.add("gestartet");
		spieler.classList.remove("fehler");
		const alteMeldung = buehne.querySelector(".video-fehler");
		if (alteMeldung) {
			alteMeldung.remove();
		}
		if (art === "datei") {
			const video = spieler.querySelector("video");
			steuerung.abspielen = function () { video.play(); };
			steuerung.pause = function () { video.pause(); };
			steuerung.laeuft = function () { return !video.paused && !video.ended; };
			steuerung.zeit = function () { return video.currentTime; };
			steuerung.dauer = function () { return video.duration; };
			steuerung.springe = function (sekunden) { video.currentTime = sekunden; };
			steuerung.stumm = function (an) { video.muted = an; };
			steuerung.istStumm = function () { return video.muted; };
			["play", "pause", "ended", "volumechange"].forEach(function (name) { video.addEventListener(name, zeigeZustand); });
			video.addEventListener("timeupdate", zeigeZeit);
			video.addEventListener("loadedmetadata", zeigeZeit);
			video.addEventListener("ended", function () { spieler.classList.add("zu-ende"); });
			video.play();
			return;
		}
		// YouTube
		const laden = spieler.querySelector(".video-laden");
		laden.hidden = false;
		try {
			const YT = await ladeYoutubeSchnittstelle();
			await new Promise(function (fertig) {
				const player = new YT.Player(spieler.querySelector(".video-bild"), {
					host: "https://www.youtube-nocookie.com",   // ohne Cookies
					videoId: quelle,
					playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, modestbranding: 1, playsinline: 1, rel: 0 },
					events: {
						onReady: function () {
							steuerung.abspielen = function () { player.playVideo(); };
							steuerung.pause = function () { player.pauseVideo(); };
							steuerung.laeuft = function () { return player.getPlayerState() === YT.PlayerState.PLAYING; };
							steuerung.zeit = function () { return player.getCurrentTime(); };
							steuerung.dauer = function () { return player.getDuration(); };
							steuerung.springe = function (sekunden) { player.seekTo(sekunden, true); };
							steuerung.stumm = function (an) { if (an) { player.mute(); } else { player.unMute(); } setTimeout(zeigeZustand, 50); };
							steuerung.istStumm = function () { return player.isMuted(); };
							player.playVideo();
							fertig();
						},
						onStateChange: function (ereignis) {
							laden.hidden = ereignis.data !== YT.PlayerState.BUFFERING;
							spieler.classList.toggle("zu-ende", ereignis.data === YT.PlayerState.ENDED);
							zeigeZustand();
						}
					}
				});
			});
			// YouTube meldet die Zeit nicht von selbst → viermal pro Sekunde nachfragen.
			setInterval(zeigeZeit, 250);
		} catch (fehler) {
			laden.hidden = true;
			spieler.classList.add("fehler");
			spieler.classList.remove("gestartet");
			if (!buehne.querySelector(".video-fehler")) {
				buehne.insertAdjacentHTML("beforeend", '<p class="video-fehler">Das Video kann gerade nicht geladen werden. Zum erneuten Versuchen tippen.</p>');
			}
			// Beim nächsten Klick noch einmal versuchen.
			gestartet = false;
			youtubeSchnittstelle = null;
		}
	}
	function umschalten() {
		if (!steuerung.laeuft) {
			return;
		}
		spieler.classList.remove("zu-ende");
		if (steuerung.laeuft()) {
			steuerung.pause();
		} else {
			steuerung.abspielen();
		}
	}

	// Klicks: Start-Knopf, Fläche des Videos, Knöpfe in der Leiste.
	buehne.addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest("[data-aktion]");
		if (ereignis.target.closest(".video-fortschritt")) {
			return;
		}
		if (!knopf) {
			starte();
			return;
		}
		if (knopf.dataset.aktion === "abspielen") {
			starte();
		} else if (knopf.dataset.aktion === "ton" && steuerung.stumm) {
			steuerung.stumm(!steuerung.istStumm());
			zeigeZustand();
		} else if (knopf.dataset.aktion === "vollbild") {
			schalteVollbild();
		}
	});
	// Fortschrittsbalken: ziehen = Stelle wählen.
	fortschritt.addEventListener("input", function () {
		wirdGezogen = true;
		fortschritt.style.setProperty("--fortschritt", (fortschritt.value / 10) + "%");
		if (steuerung.dauer) {
			zeitJetzt.textContent = videoZeit(fortschritt.value / 1000 * steuerung.dauer());
		}
	});
	fortschritt.addEventListener("change", function () {
		wirdGezogen = false;
		if (steuerung.springe) {
			steuerung.springe(fortschritt.value / 1000 * steuerung.dauer());
		}
	});
	// Tastatur: Leertaste oder k = Abspielen/Pause, f = Vollbild, m = Ton.
	spieler.addEventListener("keydown", function (ereignis) {
		if (ereignis.target.closest(".video-fortschritt")) {
			return;
		}
		if (ereignis.key === " " || ereignis.key === "k") {
			ereignis.preventDefault();
			starte();
		} else if (ereignis.key === "f") {
			schalteVollbild();
		} else if (ereignis.key === "m" && steuerung.stumm) {
			steuerung.stumm(!steuerung.istStumm());
			zeigeZustand();
		}
	});
	// Vollbild für den ganzen Player (damit unsere Leiste sichtbar bleibt).
	function schalteVollbild() {
		if (document.fullscreenElement) {
			document.exitFullscreen();
		} else if (spieler.requestFullscreen) {
			spieler.requestFullscreen();
		} else if (spieler.querySelector("video") && spieler.querySelector("video").webkitEnterFullscreen) {
			spieler.querySelector("video").webkitEnterFullscreen();   // iPhone: nur das Video selbst
		}
	}
	document.addEventListener("fullscreenchange", function () {
		const aktiv = document.fullscreenElement === spieler;
		spieler.querySelector("[data-aktion='vollbild']").innerHTML = symbol(aktiv ? "vollbildEnde" : "vollbild");
	});
	// Steuerleiste nach 2,5 Sekunden ohne Mausbewegung ausblenden (nur während das Video läuft).
	let ruheZeit = null;
	spieler.addEventListener("pointermove", function () {
		spieler.classList.add("aktiv");
		clearTimeout(ruheZeit);
		ruheZeit = setTimeout(function () { spieler.classList.remove("aktiv"); }, 2500);
	});
}


/* ---------------------------------------------------------------------
   8. ÜBERNOMMENEN TEXT FERTIG MACHEN
   Nach dem Einsetzen von bereinigtesHtml(…) aufrufen: Bilder (© und Vergrößern)
   und Videos (eigener Player) vorbereiten.
   --------------------------------------------------------------------- */
function bereiteMedienVor(behaelter, optionen) {
	if (!behaelter) {
		return;
	}
	bereiteVideosVor(behaelter);
	bereiteBilderVor(behaelter, optionen);
	fahrzeugSymboleImText(behaelter);   // Abschnitt 9: Symbol vor „NGT 8D“, „Flexity“, „Gelenkbus“ …
}


/* ---------------------------------------------------------------------
   9. UNSERE FAHRZEUGE (mit eigenen Fahrzeug-Symbolen)
   FAHRZEUGE: die modernen Fahrzeuge der MVB mit Symbol und Daten.
   fahrzeugKarten(["ngt10d", "man18"])   → HTML mit Karten
   fahrzeugChips(["ngt10d", "ngt8d"])    → kleine Zeile „Symbol + Name“
   <div data-fahrzeuge="ngt10d,ngt8d"></div> im HTML wird beim Laden gefüllt.
   fahrzeugSymboleImText(behaelter): setzt vor „NGT 8D“, „Flexity“, „Gelenkbus“ …
   in übernommenen Texten das passende Fahrzeug-Symbol.
   --------------------------------------------------------------------- */
const FAHRZEUGE = {
	ngt10d: {
		foto: "https://www.mvbnet.de//files/2025/09/110925_MVB_Flexity20-768x512.jpg",
		fotoText: "Straßenbahn NGT10 D Flexity in Magdeburg",
		fotograf: "MVB",
		name: "NGT10 D",
		beiname: ["Flexity Magdeburg", "Flexity Magdeburg", "Flexity – die neue Bahn"],
		art: ["Straßenbahn · Alstom", "Tram · Alstom", "Straßenbahn"],
		modern: true,
		fakten: [
			["38,2 m lang, 4 Wagenteile", "38.2 m long, 4 sections", "38 Meter lang"],
			["241 Plätze, davon 92 Sitzplätze", "241 places, 92 of them seats", "Platz für 241 Menschen"],
			["2 Rollstuhlplätze und Klapprampen", "2 wheelchair spaces and folding ramps", "Platz für 2 Rollstühle"],
			["15 im Einsatz – 35 sind bestellt", "15 in service – 35 ordered", "15 fahren schon. 35 sollen es werden."]
		],
		seite: "flexity"
	},
	ngt8d: {
		foto: "https://www.mvbnet.de//files/2019/12/1219_Foto_Stefan_Deutsch_bearb_300x200.jpg",
		fotoText: "Niederflurwagen NGT8 D",
		fotograf: "Stefan Deutsch",
		name: "NGT8 D",
		beiname: ["Niederflur-Gelenktriebwagen", "Low-floor articulated tram", "Straßenbahn mit niedrigem Boden"],
		art: ["Straßenbahn", "Tram", "Straßenbahn"],
		modern: false,
		fakten: [
			["rund 30 m lang, 3 Wagenteile", "about 30 m long, 3 sections", "30 Meter lang"],
			["70 Sitzplätze", "70 seats", "70 Sitz-Plätze"],
			["81 Triebwagen im Bestand", "81 trams in the fleet", "Die MVB hat 81 davon."]
		],
		seite: "zahlen-fakten"
	},
	man12: {
		foto: "https://www.mvbnet.de//files/2025/01/041124_MVB_Schilfbreite4-560x373.jpg",
		fotoText: "MAN Lion's City 12 der MVB auf der Linie 57",
		fotograf: "MVB",
		name: "MAN Lion's City 12",
		beiname: ["EfficientHybrid · 12 m", "EfficientHybrid · 12 m", "Hybrid-Bus, 12 Meter"],
		art: ["Stadtbus (Solobus)", "City bus (rigid)", "Bus"],
		modern: true,
		fakten: [
			["12 m lang", "12 m long", "12 Meter lang"],
			["Hybrid: nutzt die Bremsenergie und spart Kraftstoff", "Hybrid: reuses braking energy and saves fuel", "Spart Sprit beim Bremsen."],
			["Niederflur – stufenlos einsteigen", "Low floor – step-free boarding", "Ohne Stufe einsteigen."]
		],
		seite: "zahlen-fakten"
	},
	man18: {
		foto: "https://www.mvbnet.de//files/2025/01/060624PG_MVB_Bus6-560x373.jpg",
		fotoText: "MAN Lion's City 18 Gelenkbus der MVB",
		fotograf: "Peter Gercke",
		name: "MAN Lion's City 18",
		beiname: ["EfficientHybrid · 18 m", "EfficientHybrid · 18 m", "Hybrid-Bus, 18 Meter"],
		art: ["Gelenkbus", "Articulated bus", "Langer Bus mit Gelenk"],
		modern: true,
		fakten: [
			["18 m lang, mit Gelenk", "18 m long, articulated", "18 Meter lang"],
			["Hybrid: nutzt die Bremsenergie und spart Kraftstoff", "Hybrid: reuses braking energy and saves fuel", "Spart Sprit beim Bremsen."],
			["Viel Platz für Kinderwagen und Rollstuhl", "Plenty of room for prams and wheelchairs", "Viel Platz für Kinderwagen."]
		],
		seite: "zahlen-fakten"
	}
};

// Text in der gewählten Sprache aus [Deutsch, Englisch, Einfach].
function fahrzeugText(dreiTexte) {
	return t(dreiTexte[0], dreiTexte[1], dreiTexte[2]);
}

// Karten: echtes Foto, Name mit Fahrzeug-Symbol, Art und Daten.
function fahrzeugKarten(kennungen, klein) {
	return '<div class="fahrzeug-karten' + (klein ? " klein" : "") + '">' + kennungen.map(function (kennung) {
		const fahrzeug = FAHRZEUGE[kennung];
		if (!fahrzeug) {
			return "";
		}
		return '<a class="fahrzeug-karte" href="seite.html?id=' + fahrzeug.seite + '">' +
			// Echtes Foto des Fahrzeugs (© unten rechts), darunter Name mit dem Fahrzeug-Symbol.
			'<span class="fahrzeug-foto"><img src="' + fahrzeug.foto + '" alt="' + sichererText(fahrzeug.fotoText) + '" loading="lazy" draggable="false">' +
				'<small class="fahrzeug-foto-recht">© ' + sichererText(fahrzeug.fotograf) + "</small>" +
				(fahrzeug.modern ? '<span class="fahrzeug-modern">' + t("Modern", "Modern", "Neu") + "</span>" : "") + "</span>" +
			'<span class="fahrzeug-art">' + sichererText(fahrzeugText(fahrzeug.art)) + "</span>" +
			'<strong class="fahrzeug-name">' + symbol(kennung) + sichererText(fahrzeug.name) + "</strong>" +
			'<span class="fahrzeug-beiname">' + sichererText(fahrzeugText(fahrzeug.beiname)) + "</span>" +
			(klein ? "" : '<ul class="fahrzeug-fakten">' + fahrzeug.fakten.map(function (fakt) { return "<li>" + symbol("haken") + "<span>" + sichererText(fahrzeugText(fakt)) + "</span></li>"; }).join("") + "</ul>") +
		"</a>";
	}).join("") + "</div>";
}

// Kleine Zeile: Symbol + Name (z. B. im Kopf der Liniengruppen).
function fahrzeugChips(kennungen) {
	return '<span class="fahrzeug-chips">' + kennungen.map(function (kennung) {
		const fahrzeug = FAHRZEUGE[kennung];
		return '<a class="fahrzeug-chip" href="seite.html?id=' + fahrzeug.seite + '" title="' + sichererText(fahrzeug.name + " – " + fahrzeugText(fahrzeug.beiname)) + '">' +
			symbol(kennung) + "<span>" + sichererText(fahrzeug.name) + "</span></a>";
	}).join("") + "</span>";
}

// In übernommenen Texten: Symbol vor Fahrzeug-Namen setzen (je Absatz/Zelle höchstens einmal).
const FAHRZEUG_MUSTER = [
	[/\bNGT\s?10\s?D\b|\bFlexity\b/i, "ngt10d"],
	[/\bNGT\s?8\s?D\b/i, "ngt8d"],
	[/\bGelenkbus(se)?\b/i, "man18"],
	[/\bStandard(linien)?bus(se)?\b|\bSolobus(se)?\b/i, "man12"]
];
function fahrzeugSymboleImText(behaelter) {
	if (!behaelter) {
		return;
	}
	// TreeWalker geht alle Textstücke im Behälter der Reihe nach durch.
	const gehen = document.createTreeWalker(behaelter, NodeFilter.SHOW_TEXT);
	const treffer = [];
	let knoten;
	while ((knoten = gehen.nextNode())) {
		const eltern = knoten.parentElement;
		if (!eltern || eltern.closest("script, style, .fahrzeug-im-text, .fahrzeug-karten, figcaption, a.knopf, h1")) {
			continue;
		}
		const block = eltern.closest("p, li, td, th, h2, h3, h4, dd, dt, div") || eltern;
		if (block.dataset.fahrzeugSymbol) {
			continue;
		}
		for (const [muster, kennung] of FAHRZEUG_MUSTER) {
			const stelle = knoten.textContent.search(muster);
			if (stelle >= 0) {
				treffer.push({ knoten: knoten, stelle: stelle, kennung: kennung });
				block.dataset.fahrzeugSymbol = kennung;
				break;
			}
		}
	}
	treffer.forEach(function (eintrag) {
		const rest = eintrag.knoten.splitText(eintrag.stelle);
		const zeichen = document.createElement("span");
		zeichen.className = "fahrzeug-im-text";
		zeichen.title = FAHRZEUGE[eintrag.kennung].name;
		zeichen.innerHTML = symbol(eintrag.kennung);
		rest.parentNode.insertBefore(zeichen, rest);
	});
}

// <div data-fahrzeuge="ngt10d,ngt8d"></div> beim Laden füllen.
document.addEventListener("DOMContentLoaded", function () {
	document.querySelectorAll("[data-fahrzeuge]").forEach(function (behaelter) {
		behaelter.innerHTML = fahrzeugKarten(behaelter.dataset.fahrzeuge.split(","), behaelter.hasAttribute("data-klein"));
	});
});
