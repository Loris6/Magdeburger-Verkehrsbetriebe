/* =====================================================================
   seite.js – WAS AUF JEDER SEITE PASSIERT
   Wird auf jeder Seite nach grundlagen.js geladen.

   LEGENDE
     1. Dunkler Modus und Sprache (Deutsch, English, Einfache Sprache)
     2. Kopfleiste: Menü-Karte, Darstellungs-Karte, Ein-/Ausblenden beim Scrollen
     3. Aktuelle Seite im Menü markieren
     4. Kein Hineinzoomen
     5. Hilfe-Knopf
     6. Fenster (Dialog) öffnen und schließen
     7. Suche (Haltestellen, Linien, Seiten, Neuigkeiten)
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. DUNKLER MODUS UND SPRACHE
   Das Farbschema steht als Attribut am <html>-Element:
   data-farbschema="hell" oder "dunkel". variables.css reagiert darauf.
   --------------------------------------------------------------------- */
function setzeFarbschema() {
	// Hat die Person selbst gewählt? (gespeichert unter „farbschema“)
	const eigeneWahl = lade("farbschema", null);
	// Sonst: Was ist im Betriebssystem eingestellt? matchMedia fragt das ab.
	const systemIstDunkel = window.matchMedia("(prefers-color-scheme: dark)").matches;
	// Eigene Wahl gewinnt, sonst Systemeinstellung. Ist der dunkle Modus abgeschaltet, bleibt alles hell.
	const dunkel = EINSTELLUNGEN.dunklerModusErlaubt && (eigeneWahl ? eigeneWahl === "dunkel" : systemIstDunkel);
	// Attribut setzen → variables.css schaltet die Farben um.
	document.documentElement.dataset.farbschema = dunkel ? "dunkel" : "hell";
	// Knopf in der Darstellungs-Karte: Symbol und Text passend setzen.
	const knopf = document.querySelector("#farbschema-knopf");
	if (knopf) {
		knopf.hidden = !EINSTELLUNGEN.dunklerModusErlaubt;
		knopf.innerHTML = symbol(dunkel ? "sonne" : "mond") + "<span>" + (dunkel ? "Heller Modus" : "Dunkler Modus") + "</span>";
	}
	// Anderen Dateien Bescheid geben (z. B. damit die Karte ihr Aussehen wechselt).
	document.dispatchEvent(new Event("farbschema-geaendert"));
}

// Knöpfe für die Sprache beschriften: „Einfache Sprache“ an/aus, Deutsch / English.
// Die Sprache selbst wechselt sprache.js (Seite wird dafür neu geladen).
function setzeSprachKnoepfe() {
	const sprache = aktuelleSprache();
	const einfachKnopf = document.querySelector("#einfach-knopf");
	if (einfachKnopf) {
		einfachKnopf.innerHTML = symbol("sprechblase") + "<span>" + (sprache === "einfach" ? "Einfache Sprache aus" : "Einfache Sprache") + "</span>";
		einfachKnopf.setAttribute("aria-pressed", sprache === "einfach");
		// Auf Englisch gibt es keine Einfache Sprache → Knopf ausblenden.
		einfachKnopf.hidden = sprache === "en";
	}
	// Sprachknopf ganz unten im Menü: zeigt immer die ANDERE Sprache mit ihrer Flagge.
	// Seite auf Deutsch (oder Einfacher Sprache) → „English“, Seite auf Englisch → „Deutsch“.
	const sprachKnopf = document.querySelector("#sprach-knopf");
	if (sprachKnopf) {
		const ziel = sprache === "en" ? "de" : "en";
		sprachKnopf.dataset.sprache = ziel;
		sprachKnopf.lang = ziel;   // Bildschirmleser lesen „English“ englisch vor
		sprachKnopf.innerHTML = FLAGGEN[ziel] + "<span>" + (ziel === "en" ? "English" : "Deutsch") + "</span>";
	}
}

// Kleine Flaggen als Bild (SVG): Großbritannien für Englisch, Deutschland für Deutsch.
const FLAGGEN = {
	en: '<svg class="flagge" viewBox="0 0 60 30" aria-hidden="true"><clipPath id="flagge-uk"><path d="M0,0 v30 h60 v-30 z"/></clipPath>' +
		'<g clip-path="url(#flagge-uk)"><path d="M0,0 v30 h60 v-30 z" fill="#012169"/>' +
		'<path d="M0,0 L60,30 M60,0 L0,30" stroke="#FFFFFF" stroke-width="6"/>' +
		'<path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" stroke-width="2.4"/>' +
		'<path d="M30,0 v30 M0,15 h60" stroke="#FFFFFF" stroke-width="10"/>' +
		'<path d="M30,0 v30 M0,15 h60" stroke="#C8102E" stroke-width="6"/></g></svg>',
	de: '<svg class="flagge" viewBox="0 0 5 3" aria-hidden="true"><path d="M0,0 h5 v1 h-5 z" fill="#000000"/>' +
		'<path d="M0,1 h5 v1 h-5 z" fill="#DD0000"/><path d="M0,2 h5 v1 h-5 z" fill="#FFCE00"/></svg>'
};

// Neue Sprache merken und die Seite neu laden (dann übersetzt sprache.js alles).
function wechsleSprache(neueSprache) {
	if (neueSprache === aktuelleSprache()) {
		return;
	}
	speichere("sprache", neueSprache);
	location.reload();
}

// Sofort ausführen, damit die Seite gleich in der richtigen Farbe erscheint.
setzeFarbschema();


/* ---------------------------------------------------------------------
   „DOMContentLoaded“ wird ausgelöst, wenn das HTML fertig eingelesen ist.
   Erst dann kann man Elemente wie Knöpfe finden.
   --------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", function () {

	// Symbole im HTML einsetzen: Aus <span data-symbol="uhr"></span>
	// wird das passende Bild aus grundlagen.js (Abschnitt 8).
	// So muss im HTML kein langer SVG-Code stehen.
	document.querySelectorAll("[data-symbol]").forEach(function (platzhalter) {
		platzhalter.outerHTML = symbol(platzhalter.dataset.symbol, platzhalter.className);
	});

	// Knöpfe in der Darstellungs-Karte beschriften (jetzt gibt es sie).
	setzeFarbschema();
	setzeSprachKnoepfe();


	/* -----------------------------------------------------------------
	   2. KOPFLEISTE
	   Zwei Karten klappen unter ihren Knöpfen auf:
	     #menue-knopf       → #menue        (alle Seiten)
	     #darstellung-knopf → #darstellung  (Dunkler Modus …)
	   Es ist immer höchstens eine Karte offen.
	   ----------------------------------------------------------------- */
	const kopfbereich = document.querySelector("#kopfbereich");
	const menueKnopf = document.querySelector("#menue-knopf");
	const menue = document.querySelector("#menue");
	const darstellungKnopf = document.querySelector("#darstellung-knopf");
	const darstellung = document.querySelector("#darstellung");

	// Eine Karte öffnen oder schließen. „offen“ ist true oder false.
	function setzeKarte(karte, knopf, offen) {
		karte.hidden = !offen;
		// aria-expanded sagt Bildschirmlesern, ob die Karte offen ist (und färbt den Knopf grau, style.css 4).
		knopf.setAttribute("aria-expanded", offen);
		// Der Menü-Knopf zeigt ein Kreuz, solange das Menü offen ist.
		if (knopf === menueKnopf) {
			knopf.innerHTML = symbol(offen ? "schliessen" : "menue");
		}
	}

	function schliesseKarten() {
		setzeKarte(menue, menueKnopf, false);
		setzeKarte(darstellung, darstellungKnopf, false);
	}

	menueKnopf.addEventListener("click", function (ereignis) {
		// stopPropagation: Der Klick soll nicht weiter zum „Klick daneben schließt“-Zuhörer unten wandern.
		ereignis.stopPropagation();
		const offen = menue.hidden;   // war zu → wird jetzt geöffnet
		schliesseKarten();
		setzeKarte(menue, menueKnopf, offen);
	});

	darstellungKnopf.addEventListener("click", function (ereignis) {
		ereignis.stopPropagation();
		const offen = darstellung.hidden;
		schliesseKarten();
		setzeKarte(darstellung, darstellungKnopf, offen);
	});

	// Klick irgendwo anders auf der Seite schließt die Karten.
	document.addEventListener("click", function (ereignis) {
		if (!ereignis.target.closest(".menue-karte")) {
			schliesseKarten();
		}
	});

	// Knöpfe in der Darstellungs-Karte.
	document.querySelector("#farbschema-knopf").addEventListener("click", function () {
		const jetztDunkel = document.documentElement.dataset.farbschema === "dunkel";
		speichere("farbschema", jetztDunkel ? "hell" : "dunkel");
		setzeFarbschema();
	});
	document.querySelector("#einfach-knopf").addEventListener("click", function () {
		wechsleSprache(aktuelleSprache() === "einfach" ? "de" : "einfach");
	});
	document.querySelector("#sprach-knopf").addEventListener("click", function (ereignis) {
		wechsleSprache(ereignis.currentTarget.dataset.sprache);
	});

	// Leiste beim Herunterscrollen ausblenden, beim Hochscrollen wieder zeigen.
	let letzteScrollPosition = window.scrollY;
	window.addEventListener("scroll", function () {
		const position = window.scrollY;
		// Nur reagieren, wenn mehr als 4 Pixel gescrollt wurde (sonst flackert es).
		if (Math.abs(position - letzteScrollPosition) < 5) {
			return;
		}
		const nachUnten = position > letzteScrollPosition;
		const karteOffen = !menue.hidden || !darstellung.hidden;
		// Verstecken nur, wenn nach unten gescrollt, nicht ganz oben und keine Karte offen ist.
		kopfbereich.classList.toggle("versteckt", nachUnten && position > 120 && !karteOffen);
		letzteScrollPosition = position;
	});

	// Lupe öffnet die Suche (Abschnitt 7).
	document.querySelector("#suche-knopf").addEventListener("click", oeffneSuche);


	/* -----------------------------------------------------------------
	   3. AKTUELLE SEITE IM MENÜ MARKIEREN
	   Jede Seite hat am <body> z. B. data-bereich="verbindungen".
	   Jeder Link mit demselben data-bereich bekommt aria-current="page"
	   und wird dadurch unterstrichen (style.css 4).
	   ----------------------------------------------------------------- */
	const bereich = document.body.dataset.bereich;
	document.querySelectorAll(".hauptnavigation a, .menue-karte a").forEach(function (link) {
		if (link.dataset.bereich === bereich) {
			link.setAttribute("aria-current", "page");
		}
	});


	/* -----------------------------------------------------------------
	   5. HILFE-KNOPF: öffnet OTTO, den digitalen Assistenten (otto.js).
	   ----------------------------------------------------------------- */
	const hilfeKnopf = document.querySelector("#hilfe-knopf");
	if (hilfeKnopf) {
		// Sprechblasen-Symbol in den runden Knopf setzen. Den Klick übernimmt otto.js.
		hilfeKnopf.innerHTML = symbol("sprechblase");
	}
});


/* ---------------------------------------------------------------------
   4. KEIN HINEINZOOMEN
   Der Browser würde sonst bei zwei Fingern oder Strg + Mausrad zoomen.
   preventDefault() verhindert das, was der Browser normalerweise tun würde.
   Karten zoomen trotzdem: Die Kartenbibliothek bekommt die Bewegung vorher.
   --------------------------------------------------------------------- */
// Safari (iPhone, iPad, Mac-Touchpad) meldet Zoom-Gesten als „gesturestart“.
document.addEventListener("gesturestart", function (ereignis) {
	ereignis.preventDefault();
});
// Zwei Finger bewegen sich auf dem Bildschirm.
document.addEventListener("touchmove", function (ereignis) {
	if (ereignis.touches.length > 1) {
		ereignis.preventDefault();
	}
}, { passive: false });   // passive: false ist nötig, damit preventDefault erlaubt ist
// Strg + Mausrad (oder Zwei-Finger-Zoom auf dem Touchpad).
window.addEventListener("wheel", function (ereignis) {
	if (ereignis.ctrlKey) {
		ereignis.preventDefault();
	}
}, { passive: false });
// Strg + Plus / Minus / 0
window.addEventListener("keydown", function (ereignis) {
	if ((ereignis.ctrlKey || ereignis.metaKey) && ["+", "-", "=", "0"].includes(ereignis.key)) {
		ereignis.preventDefault();
	}
});


/* ---------------------------------------------------------------------
   6. FENSTER (Dialog) ÖFFNEN UND SCHLIESSEN
   oeffneFenster("Titel", "<p>Inhalt</p>") legt ein Fenster über die Seite.
   Gibt das Inhalts-Element zurück, damit man darin weiterarbeiten kann.
   --------------------------------------------------------------------- */
function oeffneFenster(titel, inhaltHtml) {
	// Ein schon offenes Fenster zuerst schließen.
	schliesseFenster();
	// Dunkler Hintergrund über der ganzen Seite.
	const hintergrund = document.createElement("div");
	hintergrund.className = "fenster-hintergrund";
	hintergrund.id = "fenster";
	// Das Fenster selbst mit Kopf (Titel + Schließen-Knopf) und Inhalt.
	hintergrund.innerHTML =
		'<div class="fenster" role="dialog" aria-modal="true" aria-label="' + sichererText(titel) + '">' +
		'<div class="fenster-kopf"><h2>' + sichererText(titel) + "</h2>" +
		'<button class="symbol-knopf" id="fenster-schliessen" aria-label="Schließen">' + symbol("schliessen") + "</button></div>" +
		'<div class="fenster-inhalt">' + inhaltHtml + "</div></div>";
	// Auf die Seite setzen.
	document.body.appendChild(hintergrund);
	// Seite dahinter soll nicht mitscrollen.
	document.documentElement.style.overflow = "hidden";
	// Klick auf den dunklen Hintergrund (nicht aufs Fenster) oder auf „Schließen“ schließt.
	hintergrund.addEventListener("click", function (ereignis) {
		if (ereignis.target === hintergrund || ereignis.target.closest("#fenster-schliessen")) {
			schliesseFenster();
		}
	});
	// Inhalts-Element zurückgeben.
	return hintergrund.querySelector(".fenster-inhalt");
}

function schliesseFenster() {
	const fenster = document.querySelector("#fenster");
	if (fenster) {
		fenster.remove();
		document.documentElement.style.overflow = "";   // Scrollen wieder erlauben
	}
}

// Escape-Taste schließt Fenster und Karten in der Kopfleiste.
document.addEventListener("keydown", function (ereignis) {
	if (ereignis.key === "Escape") {
		schliesseFenster();
		document.querySelectorAll(".menue-karte").forEach(function (karte) { karte.hidden = true; });
		document.querySelectorAll("#menue-knopf, #darstellung-knopf").forEach(function (knopf) { knopf.setAttribute("aria-expanded", "false"); });
		const menueKnopf = document.querySelector("#menue-knopf");
		if (menueKnopf) {
			menueKnopf.innerHTML = symbol("menue");
		}
	}
});


/* ---------------------------------------------------------------------
   7. SUCHE
   Öffnet ein Fenster mit Suchfeld. Beim Tippen werden vier Gruppen
   durchsucht: Linien, Haltestellen, Seiten und Neuigkeiten.
   --------------------------------------------------------------------- */
// Alle Seiten, die man über die Suche finden kann: [Titel, Datei, Symbol]
const SEITEN_FUER_SUCHE = [
	["Startseite", "index.html", "haus"],
	["Verbindungen", "verbindungen.html", "route"],
	["Abfahrten", "abfahrten.html", "uhr"],
	["Interaktive Karte", "karte.html", "karte"],
	["Störungen und Baumaßnahmen", "stoerungen.html", "warnung"],
	["Fahrpreise", "tickets.html", "euro"],
	["Verkaufsstellen", "tickets.html#verkaufsstellen", "ort"],
	["Zukunftsprojekte", "zukunft.html", "stern"],
	["Service und Kontakt", "service.html", "info"],
	["MVB-Konto", "konto.html", "person"],
	["Unternehmen", "unternehmen.html", "herz"],
	["Netz und Linien", "linien.html", "ebenen"],
	["Karriere", "karriere.html", "rakete"],
	["Bewerbung", "bewerbung.html", "brief"],
	["Neuigkeiten", "neuigkeiten.html", "zeitung"]
];

function oeffneSuche() {
	const inhalt = oeffneFenster("Suche",
		'<label class="feld"><span class="feld-beschriftung">Suchbegriff</span>' +
		'<input class="feld-eingabe" id="suchbegriff" type="search" autocomplete="off" placeholder="Haltestelle, Linie, Seite …"></label>' +
		'<div class="such-ergebnisse" id="such-ergebnisse"></div>');
	const eingabe = inhalt.querySelector("#suchbegriff");
	const ergebnisse = inhalt.querySelector("#such-ergebnisse");
	eingabe.focus();   // Cursor gleich ins Feld setzen

	// Eine Gruppe als Überschrift + Pfeil-Liste. Leere Gruppen fallen weg.
	function gruppe(titel, eintraege) {
		if (!eintraege.length) {
			return "";
		}
		return "<h3>" + titel + '</h3><ul class="pfeil-liste">' + eintraege.join("") + "</ul>";
	}

	// Jede Suche bekommt eine Nummer. Kommt eine ältere, langsamere Suche
	// erst nach einer neueren zurück, wird sie verworfen.
	let suchNummer = 0;

	// verzoegert: erst suchen, wenn 150 ms lang nicht getippt wurde.
	eingabe.addEventListener("input", verzoegert(async function () {
		const meineNummer = ++suchNummer;
		const text = eingabe.value.trim();
		if (!text) {
			ergebnisse.innerHTML = "";
			return;
		}
		// Liniennetz und Neuigkeiten laden (beim zweiten Mal kommen sie sofort aus dem Speicher).
		await ladeLiniennetz().catch(function () { return null; });
		const meldungen = await ladeNeuigkeiten().catch(function () { return []; });
		// Inzwischen weitergetippt? Dann ist dieses Ergebnis veraltet.
		if (meineNummer !== suchNummer) {
			return;
		}
		const gesucht = suchform(text);

		// Linien: „9“, „Linie 9“, „Tram 9“ oder „Bus 73“ findet die Linie.
		const nummer = text.toLowerCase().replace(/^(linie|tram|bus|straßenbahn)\s*/, "");
		const linien = (liniennetz ? liniennetz.linien : []).filter(function (linie) {
			return linie.nummer.toLowerCase() === nummer;
		}).map(function (linie) {
			return '<li><a href="karte.html?linie=' + encodeURIComponent(linie.kennung) + '"><span>' + linienZeichen(linie) + " Richtung " +
				sichererText(linie.varianten[0].ziel) + "</span>" + symbol("pfeil") + "</a></li>";
		});

		// Haltestellen: führen zur Abfahrtstafel.
		const haltestellen = sucheHaltestellen(text, 6).map(function (halt) {
			return '<li><a href="abfahrten.html?haltestelle=' + encodeURIComponent(halt.id) + '"><span>' + sichererText(halt.name) + barrierefreiheitsZeichen(halt.name) +
				"<small>Abfahrten anzeigen</small></span>" + symbol("pfeil") + "</a></li>";
		});

		// Seiten: Titel enthält den Suchtext – unsere Seiten und alle Seiten der MVB (seite.html).
		const mvbSeiten = await ladeAlleSeiten().catch(function () { return []; });
		const seiten = SEITEN_FUER_SUCHE.filter(function (seite) {
			return suchform(seite[0]).includes(gesucht);
		}).map(function (seite) {
			return '<li><a href="' + seite[1] + '"><span>' + sichererText(seite[0]) + "</span>" + symbol("pfeil") + "</a></li>";
		}).concat(mvbSeiten.filter(function (seite) {
			return suchform(seite.titel).includes(gesucht);
		}).slice(0, 8).map(function (seite) {
			return '<li><a href="seite.html?id=' + encodeURIComponent(seite.kurzname) + '"><span>' + sichererText(seite.titel) + "</span>" + symbol("pfeil") + "</a></li>";
		}));

		// Neuigkeiten: Titel enthält den Suchtext (höchstens 5).
		const neuigkeiten = meldungen.filter(function (meldung) {
			return suchform(meldung.titel).includes(gesucht);
		}).slice(0, 5).map(function (meldung) {
			return '<li><a href="meldung.html?id=' + encodeURIComponent(meldung.kurzname) + '"><span>' + sichererText(meldung.titel) +
				"<small>" + datumKurz(meldung.datum) + "</small></span>" + symbol("pfeil") + "</a></li>";
		});

		ergebnisse.innerHTML = gruppe("Linien", linien) + gruppe("Haltestellen", haltestellen) +
			gruppe("Seiten", seiten) + gruppe("Neuigkeiten", neuigkeiten) ||
			'<p class="leer-hinweis">Nichts gefunden.</p>';
	}, 150));
}
