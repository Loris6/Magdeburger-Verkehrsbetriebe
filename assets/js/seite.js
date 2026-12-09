/* =====================================================================
   seite.js – WAS AUF JEDER SEITE PASSIERT
   Wird auf jeder Seite nach grundlagen.js geladen.

   LEGENDE
     1. Dunkler Modus (an/aus, merken)
     2. Menü auf dem Handy öffnen/schließen
     3. Aktuelle Seite im Menü markieren
     4. Kein Hineinzoomen
     5. Hilfe-Knopf
     6. Fenster (Dialog) öffnen und schließen
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. DUNKLER MODUS
   Das Farbschema steht als Attribut am <html>-Element:
   data-farbschema="hell" oder "dunkel". variables.css reagiert darauf.
   --------------------------------------------------------------------- */
function setzeFarbschema() {
	// Hat die Person selbst gewählt? (gespeichert unter „farbschema“)
	const eigeneWahl = lade("farbschema", null);
	// Sonst: Was ist im Betriebssystem eingestellt? matchMedia fragt das ab.
	const systemIstDunkel = window.matchMedia("(prefers-color-scheme: dark)").matches;
	// Eigene Wahl gewinnt, sonst Systemeinstellung.
	const dunkel = eigeneWahl ? eigeneWahl === "dunkel" : systemIstDunkel;
	// Attribut setzen → variables.css schaltet die Farben um.
	document.documentElement.dataset.farbschema = dunkel ? "dunkel" : "hell";
	// Symbol im Knopf anpassen: im Dunkeln eine Sonne (zum Hellmachen), im Hellen einen Mond.
	const knopf = document.querySelector("#farbschema-knopf");
	if (knopf) {
		knopf.innerHTML = symbol(dunkel ? "sonne" : "mond");
		knopf.setAttribute("aria-label", dunkel ? "Heller Modus" : "Dunkler Modus");
	}
	// Anderen Dateien Bescheid geben (z. B. damit die Karte ihr Aussehen wechselt).
	document.dispatchEvent(new Event("farbschema-geaendert"));
}

// Sofort ausführen, damit die Seite gleich in der richtigen Farbe erscheint.
setzeFarbschema();


/* ---------------------------------------------------------------------
   „DOMContentLoaded“ wird ausgelöst, wenn das HTML fertig eingelesen ist.
   Erst dann kann man Elemente wie Knöpfe finden.
   --------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", function () {

	// Symbol im Farbschema-Knopf richtig setzen (jetzt gibt es den Knopf).
	setzeFarbschema();

	// Symbole im HTML einsetzen: Aus <span data-symbol="uhr"></span>
	// wird das passende Bild aus grundlagen.js (Abschnitt 8).
	// So muss im HTML kein langer SVG-Code stehen.
	document.querySelectorAll("[data-symbol]").forEach(function (platzhalter) {
		platzhalter.outerHTML = symbol(platzhalter.dataset.symbol, platzhalter.className);
	});

	// Klick auf den Farbschema-Knopf: umschalten und merken.
	const farbschemaKnopf = document.querySelector("#farbschema-knopf");
	if (farbschemaKnopf) {
		farbschemaKnopf.addEventListener("click", function () {
			const jetztDunkel = document.documentElement.dataset.farbschema === "dunkel";
			speichere("farbschema", jetztDunkel ? "hell" : "dunkel");
			setzeFarbschema();
		});
	}


	/* -----------------------------------------------------------------
	   2. MENÜ AUF DEM HANDY
	   Die Klasse „offen“ an der Navigation macht sie sichtbar (style.css 22).
	   ----------------------------------------------------------------- */
	const menueKnopf = document.querySelector("#menue-knopf");
	const navigation = document.querySelector(".hauptnavigation");
	if (menueKnopf && navigation) {
		// Symbol „drei Striche“ in den Knopf setzen (das HTML lässt ihn leer).
		menueKnopf.innerHTML = symbol("menue");
		menueKnopf.addEventListener("click", function () {
			// toggle = an, wenn aus – aus, wenn an. Gibt zurück, ob jetzt an.
			const offen = navigation.classList.toggle("offen");
			// aria-expanded sagt Bildschirmlesern, ob das Menü offen ist.
			menueKnopf.setAttribute("aria-expanded", offen);
			// Symbol wechseln: offen → Kreuz zum Schließen, zu → drei Striche.
			menueKnopf.innerHTML = symbol(offen ? "schliessen" : "menue");
		});
	}


	/* -----------------------------------------------------------------
	   3. AKTUELLE SEITE IM MENÜ MARKIEREN
	   Jede Seite hat am <body> z. B. data-bereich="verbindungen".
	   Der Menü-Link mit demselben data-bereich bekommt aria-current="page".
	   ----------------------------------------------------------------- */
	const bereich = document.body.dataset.bereich;
	document.querySelectorAll(".hauptnavigation a").forEach(function (link) {
		if (link.dataset.bereich === bereich) {
			link.setAttribute("aria-current", "page");
		}
	});


	/* -----------------------------------------------------------------
	   5. HILFE-KNOPF: öffnet ein Fenster mit den häufigsten Wegen.
	   ----------------------------------------------------------------- */
	const hilfeKnopf = document.querySelector("#hilfe-knopf");
	if (hilfeKnopf) {
		// Sprechblasen-Symbol in den runden Knopf setzen.
		hilfeKnopf.innerHTML = symbol("sprechblase");
		hilfeKnopf.addEventListener("click", function () {
			oeffneFenster("Wie können wir helfen?",
				'<ul class="pfeil-liste">' +
				'<li><a href="verbindungen.html">Verbindung suchen' + symbol("pfeil") + "</a></li>" +
				'<li><a href="abfahrten.html">Abfahrten an meiner Haltestelle' + symbol("pfeil") + "</a></li>" +
				'<li><a href="stoerungen.html">Störungen und Umleitungen' + symbol("pfeil") + "</a></li>" +
				'<li><a href="tickets.html">Tickets und Preise' + symbol("pfeil") + "</a></li>" +
				'<li><a href="karriere.html">Jobs und Bewerbung' + symbol("pfeil") + "</a></li>" +
				'<li><a href="https://www.mvbnet.de/service/kontakte/" target="_blank" rel="noopener">Kontakt zur MVB' + symbol("nachAussen") + "</a></li>" +
				"</ul>");
		});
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

// Escape-Taste schließt das Fenster.
document.addEventListener("keydown", function (ereignis) {
	if (ereignis.key === "Escape") {
		schliesseFenster();
	}
});
