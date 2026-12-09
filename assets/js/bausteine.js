/* =====================================================================
   bausteine.js – TEILE, DIE AUF MEHREREN SEITEN VORKOMMEN

   LEGENDE
     1. Eingabefeld für Haltestellen/Orte mit Vorschlägen
     2. Neuigkeiten-Karte (HTML)
     3. Störungen: Eintrag, Details und Karte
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
					"<span>" + sichererText(ort.name) + "</span>" +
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
		(stoerung.link ? '<p><a class="knopf knopf-umrandet knopf-klein" href="' + sichererText(stoerung.link) + '" target="_blank" rel="noopener">' + symbol("nachAussen") + "Originalmeldung auf mvbnet.de</a></p>" : "");
}

// Störungskarte in einen Bereich zeichnen (mit Legende).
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
	const ersteUmleitung = plan.umleitungen[0];
	bereich.innerHTML = '<div class="karten-legende">' +
		(plan.gesperrt.length ? '<span><i class="legende-gesperrt"></i>Gesperrter Abschnitt</span><span><i class="legende-kreuz"></i>Sperrung</span>' : "") +
		(ersteUmleitung ? '<span><i class="legende-umleitung" style="--farbe-legende:' + ersteUmleitung.farbe + '"></i>' + (plan.ersatzverkehr ? "Ersatzverkehr" : "Neuer Fahrweg") + "</span>" : "") +
		(plan.linien.length ? "<span>Betroffen: " + linienGruppen(plan.linien.map(function (linie) { return { nummer: linie.nummer, verkehrsmittel: linie.verkehrsmittel }; })) + "</span>" : "") +
		'</div><div class="stoerungskarte"></div>';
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
