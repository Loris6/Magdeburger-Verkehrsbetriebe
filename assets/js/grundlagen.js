/* =====================================================================
   grundlagen.js – EINSTELLUNGEN UND HILFSFUNKTIONEN
   Diese Datei wird auf JEDER Seite als erste geladen. Alles, was hier
   steht, können die anderen Dateien benutzen.

   LEGENDE
     1. Einstellungen (Adressen, Kartenmitte …)
     2. Text sicher machen (gegen eingeschleusten Code)
     3. Uhrzeit und Datum
     4. Daten aus dem Internet laden
     5. Im Browser speichern
     6. Entfernung berechnen
     7. Kurzhinweis unten einblenden
     8. Symbole (Icons)
     9. Kleine Helfer
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. EINSTELLUNGEN
   „const“ = ein Wert, der sich nicht mehr ändert.
   Ein Objekt { name: wert, … } fasst mehrere Werte zusammen.
   --------------------------------------------------------------------- */
const EINSTELLUNGEN = {
	// Schnittstelle der echten MVB-Webseite (WordPress). Daraus kommen Neuigkeiten, Baustellen und Stellen.
	adresseMvbWebseite: "https://www.mvbnet.de/wp-json/wp/v2",
	// Nummern der Kategorien auf mvbnet.de: 11 = Baustellen, 12 = Verkehrsmeldungen, 100 = Startseite.
	kategorieBaustellen: 11,
	kategorieVerkehrsmeldungen: 12,
	kategorieStartseite: 100,
	// Fahrplan-Auskunft „Transitous“: liefert Verbindungen und Abfahrten.
	adresseFahrplan: "https://api.transitous.org/api",
	// Dein Muvit-Dienst: liefert Echtzeit (Verspätungen) der MVB und Verkehrsmeldungen.
	adresseMuvitDienst: "https://muvit-dienst.lorismziray01.workers.dev",
	// Aussehen der Karte (kostenlos von OpenFreeMap), hell und dunkel.
	kartenstilHell: "https://tiles.openfreemap.org/styles/positron",
	kartenstilDunkel: "https://tiles.openfreemap.org/styles/dark",
	// Mitte der Karte: Alter Markt in Magdeburg. Reihenfolge: [Längengrad, Breitengrad].
	kartenMitte: [11.6339, 52.1316],
	// Wie weit die Karte am Anfang hineingezoomt ist (höher = näher).
	kartenZoom: 12.3,
	// Wohin Bewerbungen geschickt werden. Leer = nichts wird verschickt (Vorschau-Modus).
	adresseBewerbungen: "",
	// Alle 5 Minuten neue Meldungen von mvbnet.de holen (Angabe in Millisekunden: 5 × 60 × 1000).
	aktualisierungAlleMillisekunden: 5 * 60 * 1000
};


/* ---------------------------------------------------------------------
   2. TEXT SICHER MACHEN
   Wenn wir Text von außen (z. B. von mvbnet.de) in die Seite schreiben,
   könnte darin HTML-Code stecken. Diese Funktion macht aus < und >
   harmlose Zeichen, damit der Browser sie nur als Text anzeigt.
   --------------------------------------------------------------------- */
function sichererText(text) {
	// Falls gar kein Text kommt (null oder undefined), mit leerem Text weitermachen.
	if (text === null || text === undefined) {
		return "";
	}
	// String(text) macht aus allem einen Text. replace ersetzt gefährliche Zeichen.
	return String(text)
		.replace(/&/g, "&amp;")   // & zuerst, sonst würden die folgenden Ersetzungen doppelt umgewandelt
		.replace(/</g, "&lt;")    // < öffnet sonst ein HTML-Element
		.replace(/>/g, "&gt;")    // > schließt ein HTML-Element
		.replace(/"/g, "&quot;")  // " beendet sonst ein Attribut wie class="…"
		.replace(/'/g, "&#39;");  // ' dasselbe für einfache Anführungszeichen
}

// Holt aus HTML-Code nur den reinen Text heraus (ohne <p>, <b> usw.).
function textAusHtml(html) {
	// DOMParser liest HTML, ohne es auf der Seite anzuzeigen.
	const dokument = new DOMParser().parseFromString(String(html || ""), "text/html");
	// textContent ist der reine Text; mehrere Leerzeichen werden zu einem.
	return (dokument.body.textContent || "").replace(/\s+/g, " ").trim();
}

// Seiten der MVB, die es auf DIESER Webseite als eigene Seite gibt.
// Links im übernommenen Text werden dorthin umgeleitet (Kurzname → Adresse).
const EIGENE_SEITEN = {
	"": "index.html",
	"fahrkarten": "tickets.html",
	"fahrpreise": "tickets.html",
	"verkaufsstellen": "tickets.html#verkaufsstellen",
	"aktuelles": "neuigkeiten.html",
	"category": "neuigkeiten.html",
	"baustellen": "stoerungen.html",
	"verkehrsmeldungen": "stoerungen.html",
	"fahrplanauskunft": "verbindungen.html",
	"netz_fahrplaene": "linien.html",
	"fahrinfo": "linien.html",
	"karriere": "karriere.html",
	"stellenangebote": "karriere.html",
	"ausbildung": "karriere.html",
	"onlinebewerbung": "bewerbung.html",
	"unternehmen": "unternehmen.html",
	"service": "service.html",
	"netzausbau": "netzausbau.html",
	"datenschutz": "seite.html?id=datenschutzbestimmungen"
};

// Macht aus einer Adresse von mvbnet.de eine Adresse auf dieser Webseite.
// Ergebnis: die neue Adresse – oder null, wenn der Link ganz wegfallen soll.
function interneAdresse(adresse) {
	// Sprungmarken (#abschnitt), E-Mail und Telefon bleiben, wie sie sind.
	if (!adresse || /^(#|mailto:|tel:)/i.test(adresse)) {
		return adresse;
	}
	let ziel;
	try {
		// new URL zerlegt die Adresse in Teile (Rechner, Pfad, …). Relative Pfade gehören zu mvbnet.de.
		ziel = new URL(adresse, "https://www.mvbnet.de/");
	} catch (fehler) {
		return null;
	}
	// mvbnetzausbau.de (2. Nord-Süd-Verbindung) ist komplett auf netzausbau.html übernommen.
	if (/(^|\.)mvbnetzausbau\.de$/i.test(ziel.hostname)) {
		return netzausbauAdresse(ziel);
	}
	// Fremde Seiten (z. B. marego.de) bleiben unverändert.
	if (!/(^|\.)mvbnet\.de$/i.test(ziel.hostname)) {
		return ziel.href;
	}
	// Dateien (PDF, Bilder, Videos) liegen nur dort – sie bleiben erreichbar.
	if (/\/(files|wp-content)\//.test(ziel.pathname) || /\.(pdf|jpe?g|png|gif|webp|mp4|docx?|xlsx?|zip)$/i.test(ziel.pathname)) {
		return ziel.href;
	}
	// Andere Teile von mvbnet.de (z. B. abo.mvbnet.de) haben hier keine Entsprechung → kein Link.
	if (!/^(www\.)?mvbnet\.de$/i.test(ziel.hostname)) {
		return null;
	}
	// Letztes Stück des Pfads = Kurzname, z. B. „/service/fundsachen/“ → „fundsachen“.
	const teile = ziel.pathname.split("/").filter(Boolean);
	const kurzname = teile.length ? teile[teile.length - 1] : "";
	// Kategorien und Seitenzahlen (z. B. /page/2/) führen zu den Neuigkeiten.
	if (teile[0] === "category" || teile[0] === "tag" || /^\d+$/.test(kurzname)) {
		return "neuigkeiten.html";
	}
	if (kurzname in EIGENE_SEITEN) {
		return EIGENE_SEITEN[kurzname];
	}
	// Alles andere zeigt seite.html an (Seiten UND einzelne Meldungen).
	return "seite.html?id=" + encodeURIComponent(kurzname);
}

// Kurzname einer Netzausbau-Adresse: letztes Stück des Pfads, nur a–z, 0–9 und „-“ (Emojis fallen weg).
// Genau so rechnet tools/fetch-netzausbau.mjs.
function netzausbauKurzname(pfad) {
	const teile = String(pfad || "").split("/").filter(Boolean);
	let letztes = teile.length ? teile[teile.length - 1] : "start";
	try {
		letztes = decodeURIComponent(letztes);
	} catch (fehler) {
		// bleibt, wie es ist
	}
	return letztes.toLowerCase().replace(/[^a-z0-9-]+/g, "").replace(/-+/g, "-").replace(/^-|-$/g, "") || "start";
}

// Adresse auf mvbnetzausbau.de → Adresse auf netzausbau.html.
//   /bauabschnitte/ba-3-reform/   → netzausbau.html?id=ba-3-reform
//   /2026/12/04/erste-schienen/   → netzausbau.html?beitrag=erste-schienen   (Bautagebuch)
//   /files/…pdf                   → bleibt (Dateien gibt es nur dort)
function netzausbauAdresse(ziel) {
	if (/\/(files|wp-content)\//.test(ziel.pathname) || /\.(pdf|jpe?g|png|gif|webp|mp4|docx?|zip)$/i.test(ziel.pathname)) {
		return ziel.href;
	}
	if (/^\/\d{4}\/\d{2}\/\d{2}\//.test(ziel.pathname)) {
		return "netzausbau.html?beitrag=" + netzausbauKurzname(ziel.pathname);
	}
	const kurzname = netzausbauKurzname(ziel.pathname);
	if (kurzname === "start" || /^\d+$/.test(kurzname)) {
		return "netzausbau.html";
	}
	if (/^\/(category|bautagebuch)\//.test(ziel.pathname)) {
		return "netzausbau.html?id=bautagebuch";
	}
	if (/^(datenschutzerklaerung|impressum)$/.test(kurzname)) {
		return "seite.html?id=" + (kurzname === "impressum" ? "impressum" : "datenschutzbestimmungen");
	}
	return "netzausbau.html?id=" + kurzname;
}

// Nimmt HTML von mvbnet.de und macht daraus sauberen Text in unserem Design:
// nichts Gefährliches (Skripte, Formulare), keine eingebetteten Fremd-Inhalte,
// keine WordPress-Bausteine – nur Überschriften, Absätze, Listen, Tabellen, Bilder.
function bereinigtesHtml(html) {
	// HTML einlesen, ohne es anzuzeigen.
	const dokument = new DOMParser().parseFromString(String(html || ""), "text/html");
	const inhalt = dokument.body;
	// Hier merken wir uns, welche Elemente eine Klasse aus UNSEREM Design bekommen.
	const neueKlassen = new Map();

	// a) Videos → Platzhalter für UNSEREN Videoplayer (bausteine.js Abschnitt 7).
	//    Der Platzhalter merkt sich nur die Art („youtube“ oder „datei“) und die Quelle.
	function videoPlatzhalter(art, quelle) {
		const platzhalter = dokument.createElement("div");
		neueKlassen.set(platzhalter, "video-spieler");
		platzhalter.setAttribute("data-art", art);
		platzhalter.setAttribute("data-quelle", quelle);
		return platzhalter;
	}
	// Findet die 11 Zeichen lange YouTube-Kennung in einer Adresse („…/embed/XErzVgR_IkU“, „youtu.be/…“, „?v=…“).
	function youtubeKennung(adresse) {
		const treffer = String(adresse || "").match(/(?:embed\/|youtu\.be\/|[?&]v=)([\w-]{11})/);
		return treffer ? treffer[1] : null;
	}
	const gefundeneVideos = new Set();   // Kennungen, für die es schon einen Player gibt
	// YouTube-Bausteine von WordPress und eingebettete YouTube-Rahmen.
	inhalt.querySelectorAll(".wptk-youtube, iframe[src*='youtu']").forEach(function (video) {
		const kennung = youtubeKennung(video.getAttribute("data-embed") || video.getAttribute("src"));
		const huelle = video.closest(".videofit, .kad-youtube-shortcode") || video;
		if (!kennung) {
			huelle.remove();
			return;
		}
		gefundeneVideos.add(kennung);
		huelle.replaceWith(videoPlatzhalter("youtube", kennung));
	});
	// Eigene Videodateien (MP4) von mvbnet.de.
	inhalt.querySelectorAll("video").forEach(function (video) {
		const quelle = video.getAttribute("src") || (video.querySelector("source") || { getAttribute: function () { return ""; } }).getAttribute("src");
		const huelle = video.closest(".wp-video") || video;
		if (!quelle) {
			huelle.remove();
			return;
		}
		huelle.replaceWith(videoPlatzhalter("datei", quelle.replace(/\?_=\d+$/, "").replace(/^http:/, "https:")));
	});
	// Links zu YouTube: Es gibt das Video schon hier → Link weg, Text bleibt.
	// Sonst kommt unser Player direkt hinter den Absatz mit dem Link.
	inhalt.querySelectorAll("a[href*='youtu']").forEach(function (link) {
		const kennung = youtubeKennung(link.getAttribute("href"));
		if (kennung && !gefundeneVideos.has(kennung)) {
			gefundeneVideos.add(kennung);
			const absatz = link.closest("p, h1, h2, h3, h4, h5, h6, li") || link;
			absatz.after(videoPlatzhalter("youtube", kennung));
		}
		link.replaceWith(...link.childNodes);
	});

	// b) Aufklapp-Elemente (WordPress „Accordion“) → <details>, das kann der Browser von selbst.
	inhalt.querySelectorAll(".panel").forEach(function (panel) {
		const kopf = panel.querySelector(".panel-heading");
		const koerper = panel.querySelector(".panel-body");
		if (!kopf || !koerper) {
			return;
		}
		const details = dokument.createElement("details");
		const titel = dokument.createElement("summary");
		titel.textContent = kopf.textContent.replace(/\s+/g, " ").trim();
		const text = dokument.createElement("div");
		text.innerHTML = koerper.innerHTML;
		details.append(titel, text);
		panel.replaceWith(details);
	});

	// c) Reiter (Tabs) → alle Inhalte nacheinander, jeder mit seiner Überschrift.
	inhalt.querySelectorAll(".nav-tabs").forEach(function (reiterLeiste) {
		reiterLeiste.querySelectorAll("a[href^='#']").forEach(function (reiter) {
			const bereich = inhalt.querySelector("[id='" + reiter.getAttribute("href").slice(1) + "']");
			if (bereich) {
				const ueberschrift = dokument.createElement("h2");
				ueberschrift.textContent = reiter.textContent.trim();
				bereich.prepend(ueberschrift);
			}
		});
		reiterLeiste.remove();
	});

	// d) Bilder-Karussells und Galerien → ein ruhiges Bilder-Raster.
	inhalt.querySelectorAll(".gallery, .kt-slickslider, .slick-slider").forEach(function (galerie) {
		if (!galerie.isConnected) {
			return;   // steckte in einer Galerie, die schon ersetzt wurde
		}
		const raster = dokument.createElement("div");
		neueKlassen.set(raster, "bilder-raster");
		galerie.querySelectorAll("img").forEach(function (bild) {
			const neu = dokument.createElement("img");
			neu.src = bild.getAttribute("data-src") || bild.getAttribute("src") || "";
			neu.alt = bild.getAttribute("alt") || "";
			raster.appendChild(neu);
		});
		galerie.replaceWith(raster);
	});

	// e) Knöpfe von WordPress → unsere Knöpfe. Tabellen → unsere Tabelle.
	inhalt.querySelectorAll(".kad-btn, .btn-shortcode, .wp-block-button__link").forEach(function (knopf) {
		neueKlassen.set(knopf, "knopf knopf-umrandet");
	});
	inhalt.querySelectorAll("table").forEach(function (tabelle) {
		neueKlassen.set(tabelle, "tabelle");
	});

	// f) Alles entfernen, was Code ausführt, eingebettet ist oder nur Platz füllt.
	inhalt.querySelectorAll("script, style, iframe, object, embed, video, audio, form, input, button, select, textarea, label, link, meta, noscript, svg, " +
		".kad-spacer, .hrule, .wpcf7, .screen-reader-response, .hp-message, i[class*='icon']").forEach(function (element) {
		element.remove();
	});

	// g) Jedes Element aufräumen.
	inhalt.querySelectorAll("*").forEach(function (element) {
		// Nur diese Attribute dürfen bleiben – alles andere (style, class, onclick …) fliegt raus.
		Array.from(element.attributes).forEach(function (attribut) {
			if (!["href", "src", "alt", "colspan", "rowspan", "data-art", "data-quelle"].includes(attribut.name.toLowerCase())) {
				element.removeAttribute(attribut.name);
			}
		});
		if (neueKlassen.has(element)) {
			element.className = neueKlassen.get(element);
		}
		// Links: mvbnet.de → eigene Seite. Fremde Seiten öffnen in einem neuen Tab.
		if (element.tagName === "A") {
			const ziel = interneAdresse(element.getAttribute("href"));
			if (ziel === null) {
				element.replaceWith(...element.childNodes);   // Link weg, Text bleibt
				return;
			}
			element.setAttribute("href", ziel);
			// Telefon und E-Mail: kein Text-Link, sondern ein kleiner Knopf mit Symbol (style.css Abschnitt 11).
			if (/^(tel|mailto):/i.test(ziel)) {
				element.className = "kontakt-knopf";
				element.insertAdjacentHTML("afterbegin", symbol(/^tel:/i.test(ziel) ? "telefon" : "brief"));
			}
			if (/^https?:/i.test(ziel)) {
				element.setAttribute("target", "_blank");
				element.setAttribute("rel", "noopener");
			}
		}
		// Bilder erst laden, wenn man hinscrollt.
		if (element.tagName === "IMG") {
			element.setAttribute("loading", "lazy");
		}
	});

	// h) Eine Seite hat nur EINE Hauptüberschrift (unsere) → h1 im Text wird zu h2.
	inhalt.querySelectorAll("h1").forEach(function (ueberschrift) {
		const neu = dokument.createElement("h2");
		neu.innerHTML = ueberschrift.innerHTML;
		ueberschrift.replaceWith(neu);
	});

	// i) HTML-Kommentare entfernen, danach WordPress-Kürzel wie „[icon …]“ oder „[/kt_box]“
	//    und lose Reste wie „-->“ aus dem Text löschen.
	const kommentare = dokument.createTreeWalker(inhalt, NodeFilter.SHOW_COMMENT);
	const gefundeneKommentare = [];
	while (kommentare.nextNode()) {
		gefundeneKommentare.push(kommentare.currentNode);
	}
	gefundeneKommentare.forEach(function (kommentar) {
		kommentar.remove();
	});
	inhalt.innerHTML = inhalt.innerHTML.replace(/\[\/?[a-z_]+[^\]]*\]/gi, "").replace(/--&gt;|-->/g, "");

	// j) Leere Elemente entfernen (von hinten nach vorne, damit leere Hüllen auch verschwinden).
	Array.from(inhalt.querySelectorAll("p, div, span, strong, em, b, h2, h3, h4, h5, h6, li, ul, figure")).reverse().forEach(function (element) {
		if (!element.textContent.trim() && !element.matches(".video-spieler") && !element.querySelector("img, table, .video-spieler")) {
			element.remove();
		}
	});

	// j2) Keine Text-Links, wo es anders geht:
	//     – Liste, in der jeder Punkt nur ein Link ist → unsere Pfeil-Liste (ganze Zeile klickbar).
	//     – Absatz, der nur aus einem Link besteht   → kleiner Knopf (Dateien mit Download-Symbol).
	inhalt.querySelectorAll("ul").forEach(function (liste) {
		const punkte = Array.from(liste.children);
		const nurLinks = punkte.length && punkte.every(function (punkt) {
			const link = punkt.querySelector("a[href]");
			return link && !link.matches(".kontakt-knopf") && punkt.textContent.trim() === link.textContent.trim();
		});
		if (nurLinks) {
			liste.className = "pfeil-liste";
			punkte.forEach(function (punkt) {
				const link = punkt.querySelector("a");
				punkt.innerHTML = '<a href="' + sichererText(link.getAttribute("href")) + '"' + (link.target ? ' target="_blank" rel="noopener"' : "") + "><span>" +
					sichererText(link.textContent.trim()) + "</span>" + symbol(/\.(pdf|docx?|xlsx?|zip)$/i.test(link.getAttribute("href")) ? "herunterladen" : "pfeil") + "</a>";
			});
		}
	});
	inhalt.querySelectorAll("p > a[href]:not(.kontakt-knopf)").forEach(function (link) {
		const absatz = link.parentElement;
		if (absatz.textContent.trim() !== link.textContent.trim() || absatz.querySelectorAll("a").length !== 1 || link.querySelector("img")) {
			return;
		}
		const datei = /\.(pdf|docx?|xlsx?|zip)$/i.test(link.getAttribute("href"));
		link.className = "knopf knopf-klein knopf-umrandet";
		link.insertAdjacentHTML(datei ? "afterbegin" : "beforeend", symbol(datei ? "herunterladen" : "pfeil"));
	});

	// k) Telefonnummern im Text („0800 / 548 1245“) → anklickbarer Kontakt-Knopf (wie bei tel:-Links oben).
	const textWanderer = dokument.createTreeWalker(inhalt, NodeFilter.SHOW_TEXT);
	const texte = [];
	while (textWanderer.nextNode()) {
		if (!textWanderer.currentNode.parentElement.closest("a")) {
			texte.push(textWanderer.currentNode);
		}
	}
	const telefonMuster = /\b(0\d{2,4})(?:\s*\/\s*|\s+)(\d{2,4}(?:[ -]\d{1,4}){0,2})\b/g;
	texte.forEach(function (textKnoten) {
		const text = textKnoten.nodeValue;
		if (!telefonMuster.test(text)) {
			return;
		}
		telefonMuster.lastIndex = 0;   // test() hat die Suchposition verschoben → zurücksetzen
		const html = sichererText(text).replace(telefonMuster, function (nummer) {
			// tel:-Adresse: nur Ziffern, führende 0 → +49 (Deutschland).
			const ziffern = nummer.replace(/[^\d]/g, "").replace(/^0/, "+49");
			return '<a class="kontakt-knopf" href="tel:' + ziffern + '">' + symbol("telefon") + nummer + "</a>";
		});
		const huelle = dokument.createElement("span");
		huelle.innerHTML = html;
		textKnoten.replaceWith(...huelle.childNodes);
	});
	return inhalt.innerHTML;
}


// Schlüssel eines Bildes von mvbnet.de: Pfad unter /files/ ohne Größenangabe und ohne Endung.
// „…/files/2026/12/foto-1200x400.jpg“ → „2026/12/foto“. tools/fetch-content.mjs rechnet genauso
// (damit findet bausteine.js den Namen der Fotografin / des Fotografen in data/bildquellen.json).
function bildSchluessel(adresse) {
	const treffer = String(adresse || "").match(/\/files\/(.+?)(?:-\d+x\d+)?(?:-scaled)?(?:-\d+x\d+)?\.(?:jpe?g|png|gif|webp)/i);
	return treffer ? treffer[1].toLowerCase() : "";
}

// Größte Fassung eines WordPress-Bildes: „-1024x683“ vor der Endung entfernen.
function groessteBildfassung(adresse) {
	return String(adresse || "").replace(/-\d+x\d+(\.\w+)$/, "$1");
}


/* ---------------------------------------------------------------------
   3. UHRZEIT UND DATUM
   Intl.DateTimeFormat formatiert Datum und Zeit auf Deutsch.
   --------------------------------------------------------------------- */
const formatUhrzeit = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const formatDatum = new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" });
const formatDatumLang = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" });

// Macht aus einem Datum „14:05“.
function uhrzeit(datum) {
	return datum ? formatUhrzeit.format(new Date(datum)) : "";
}

// Macht aus einem Datum „09.12.2026“.
function datumKurz(datum) {
	return datum ? formatDatum.format(new Date(datum)) : "";
}

// Macht aus einem Datum „Mittwoch, 9. Dezember 2026“.
function datumLang(datum) {
	return datum ? formatDatumLang.format(new Date(datum)) : "";
}

// Wie viele Minuten bis zu diesem Zeitpunkt? (negativ = schon vorbei)
function minutenBis(datum) {
	// new Date(datum) – Date.now() ergibt Millisekunden; durch 60000 teilen = Minuten.
	return Math.round((new Date(datum) - Date.now()) / 60000);
}

// Gibt eine Datumsangabe für ein <input type="datetime-local"> zurück („2026-12-09T14:05“).
function datumFuerEingabefeld(datum) {
	// Die Zeitzone abziehen, weil toISOString immer in UTC (Weltzeit) rechnet.
	const ohneZeitzone = new Date(datum.getTime() - datum.getTimezoneOffset() * 60000);
	// Nur die ersten 16 Zeichen „JJJJ-MM-TTTHH:MM“ behalten.
	return ohneZeitzone.toISOString().slice(0, 16);
}

// Macht aus 75 Minuten „1 Std. 15 Min.“.
function dauerAlsText(minuten) {
	minuten = Math.round(minuten);
	if (minuten < 60) {
		return minuten + " Min.";
	}
	const stunden = Math.floor(minuten / 60);   // ganze Stunden
	const rest = minuten % 60;                    // % = Rest beim Teilen
	return stunden + " Std." + (rest ? " " + rest + " Min." : "");
}


/* ---------------------------------------------------------------------
   4. DATEN AUS DEM INTERNET LADEN
   „async“ heißt: die Funktion wartet auf das Internet, ohne die Seite
   einzufrieren. Mit „await“ wartet man auf das Ergebnis.
   --------------------------------------------------------------------- */
async function ladeJson(adresse, wartezeitInMillisekunden) {
	// AbortController kann eine Anfrage abbrechen, wenn sie zu lange dauert.
	const abbrecher = new AbortController();
	// Nach der Wartezeit (Standard 15 Sekunden) abbrechen.
	const zeitgeber = setTimeout(function () {
		abbrecher.abort();
	}, wartezeitInMillisekunden || 15000);
	try {
		// fetch holt die Adresse aus dem Internet.
		const antwort = await fetch(adresse, { signal: abbrecher.signal, headers: { Accept: "application/json" } });
		// antwort.ok ist false bei Fehlern wie 404 (nicht gefunden).
		if (!antwort.ok) {
			throw new Error("Fehler " + antwort.status + " bei " + adresse);
		}
		// Die Antwort ist JSON-Text – .json() macht daraus JavaScript-Objekte.
		return await antwort.json();
	} finally {
		// „finally“ läuft immer – auch bei Fehlern. Den Zeitgeber aufräumen.
		clearTimeout(zeitgeber);
	}
}

// Baut aus { a: 1, b: "x" } den Text „a=1&b=x“ für eine Internet-Adresse.
function adressParameter(werte) {
	const teile = [];
	// Object.entries macht aus dem Objekt eine Liste von [Name, Wert]-Paaren.
	Object.entries(werte).forEach(function ([name, wert]) {
		// Leere Werte weglassen.
		if (wert === null || wert === undefined || wert === "") {
			return;
		}
		// encodeURIComponent macht Leerzeichen und Umlaute adress-tauglich.
		teile.push(encodeURIComponent(name) + "=" + encodeURIComponent(wert));
	});
	return teile.join("&");
}

// Liest einen Wert aus der Adresszeile, z. B. bei „stelle.html?id=busfahrer“ → leseAusAdresse("id") = "busfahrer".
function leseAusAdresse(name) {
	return new URLSearchParams(window.location.search).get(name);
}


/* ---------------------------------------------------------------------
   5. IM BROWSER SPEICHERN
   localStorage merkt sich Werte auf diesem Gerät, auch nach dem Schließen.
   Wir packen alles in try/catch, weil manche Browser (privater Modus)
   das Speichern verbieten – dann soll die Seite trotzdem funktionieren.
   --------------------------------------------------------------------- */
function speichere(schluessel, wert) {
	try {
		// JSON.stringify macht aus Objekten Text, weil localStorage nur Text kann.
		localStorage.setItem("mvb-" + schluessel, JSON.stringify(wert));
	} catch (fehler) {
		// Speichern geht nicht – dann eben nicht. Kein Grund, die Seite abstürzen zu lassen.
	}
}

function lade(schluessel, standardwert) {
	try {
		const text = localStorage.getItem("mvb-" + schluessel);
		// Nichts gespeichert? Dann den Standardwert zurückgeben.
		return text === null ? standardwert : JSON.parse(text);
	} catch (fehler) {
		return standardwert;
	}
}


/* ---------------------------------------------------------------------
   6. ENTFERNUNG ZWISCHEN ZWEI PUNKTEN (in Metern)
   „Haversine-Formel“: rechnet auf der Erdkugel statt auf einer Fläche.
   --------------------------------------------------------------------- */
function entfernungInMetern(breite1, laenge1, breite2, laenge2) {
	const erdradius = 6371000;                    // Erdradius in Metern
	const bogen = Math.PI / 180;                  // Umrechnung Grad → Bogenmaß
	const unterschiedBreite = (breite2 - breite1) * bogen;
	const unterschiedLaenge = (laenge2 - laenge1) * bogen;
	const a = Math.sin(unterschiedBreite / 2) ** 2 +
		Math.cos(breite1 * bogen) * Math.cos(breite2 * bogen) * Math.sin(unterschiedLaenge / 2) ** 2;
	return 2 * erdradius * Math.asin(Math.sqrt(a));
}


/* ---------------------------------------------------------------------
   7. KURZHINWEIS unten in der Mitte (verschwindet nach 3 Sekunden)
   --------------------------------------------------------------------- */
function zeigeKurzhinweis(text) {
	// Neues <div> erzeugen.
	const hinweis = document.createElement("div");
	// Klasse für das Aussehen (style.css, Abschnitt 19).
	hinweis.className = "kurzhinweis";
	// role="status" sagt Bildschirmlesern: bitte vorlesen.
	hinweis.setAttribute("role", "status");
	// textContent setzt reinen Text (sicher, kein HTML).
	hinweis.textContent = text;
	// Ans Ende der Seite hängen → wird sichtbar.
	document.body.appendChild(hinweis);
	// Nach 3200 Millisekunden wieder entfernen.
	setTimeout(function () {
		hinweis.remove();
	}, 3200);
}


/* ---------------------------------------------------------------------
   8. SYMBOLE (Icons)
   Jedes Symbol ist ein kleiner Pfad („path“) in einem SVG-Bild.
   Die Buchstaben im Pfad sind Zeichenbefehle: M = gehe zu, L/h/v = Linie,
   a = Bogen, z = Form schließen. Man muss sie nicht verstehen, um sie zu benutzen:
   symbol("pfeil") liefert das fertige Bild als HTML-Text.
   --------------------------------------------------------------------- */
const SYMBOL_PFADE = {
	pfeil: "M4 12h15M13 6l6 6-6 6",
	pfeilLinks: "M20 12H5M11 6l-6 6 6 6",
	abspielen: "M8 5v14l11-7z",
	pause: "M7 5h3v14H7zM14 5h3v14h-3z",
	lautsprecher: "M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11",
	stumm: "M4 9h4l5-4v14l-5-4H4zM16 9.5l5 5M21 9.5l-5 5",
	vollbild: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
	vollbildEnde: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5",
	copyright: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM14.8 9.6a3.5 3.5 0 1 0 0 4.8",
	senden: "M4 12l16-8-6 16-3-6.5L4 12zM11 13.5L20 4",
	klammer: "M20.5 11.5l-8.1 8.1a5.2 5.2 0 0 1-7.4-7.4l8.4-8.4a3.5 3.5 0 0 1 5 5l-8.3 8.3a1.8 1.8 0 0 1-2.5-2.5l7.7-7.7",   // Büroklammer (Datei anhängen)
	plus: "M12 5v14M5 12h14",
	minus: "M5 12h14",
	funkeln: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3zM19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7L19 15z",
	neuLaden: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
	rollstuhl: "M10 4.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM10 7v6h6l3 6M10 10h5M8 10.2A5.5 5.5 0 1 0 15.3 17",
	haltestelle: "M12 2a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5zM10 4.5v5M14 4.5v5M10 7h4M12 12v10M9 22h6",
	suche: "M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5",
	menue: "M4 7h16M4 12h16M4 17h16",
	schliessen: "M6 6l12 12M18 6L6 18",
	tauschen: "M7 4v15M3 8l4-4 4 4M17 20V5M13 16l4 4 4-4",
	uhr: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
	info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5",
	warnung: "M12 3l10 18H2L12 3zM12 10v5M12 18v.5",
	ort: "M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
	strassenbahn: "M8 3h8M12 3v3M6 6h12a1 1 0 0 1 1 1v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V7a1 1 0 0 1 1-1zM5 12h14M8 16h.5M15.5 16h.5M8 19l-2 2M16 19l2 2",
	bus: "M6 4h12a2 2 0 0 1 2 2v11H4V6a2 2 0 0 1 2-2zM4 11h16M7 17v3M17 17v3M7.5 14h1M15.5 14h1",
	fahrkarte: "M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7zM14 5v14",
	person: "M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM4 21a8 8 0 0 1 16 0",
	gebaeude: "M4 21V5l8-2v18M12 7h8v14M2 21h20M7 8h2M7 12h2M7 16h2M15 11h2M15 15h2",
	koffer: "M3 8h18v12H3zM8 8V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3M3 13h18",
	zeitung: "M4 5h13v14H6a2 2 0 0 1-2-2V5zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4",
	telefon: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z",
	brief: "M3 6h18v12H3zM3 7l9 7 9-7",
	mond: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z",
	sonne: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
	pfeilRunter: "M6 9l6 6 6-6",
	hochladen: "M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
	haken: "M5 12l5 5 9-10",
	datei: "M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6",
	kalender: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
	euro: "M18 7a6 6 0 1 0 0 10M4 10h9M4 14h9",
	route: "M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 15V9a4 4 0 0 1 4-4h6M18 9v6a4 4 0 0 1-4 4H8",
	karte: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6zM9 4v14M15 6v14",
	haus: "M3 11l9-7 9 7M5 9.5V20h14V9.5",
	frage: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 16.5v.5",
	sprechblase: "M4 5h16v11H9l-5 4V5zM8 9h8M8 12h5",
	fussgaenger: "M13 4.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM10 22l2-7 3 3v4M7 12l2-4 4-1 2 4 3 1M12 15l-1-5",
	stern: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z",
	herz: "M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.4 12 20 12 20z",
	rakete: "M5 15c-1 1-1.5 4-1.5 4s3-.5 4-1.5M9 15l-3-3c1-4 4-8 11-9 0 7-5 10-9 11zM14.5 9.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2z",
	herunterladen: "M12 4v12M7 11l5 5 5-5M4 20h16",
	muelleimer: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
	ebenen: "M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17l9 5 9-5",
	welt: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18",
	fahrrad: "M6 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15l4-7h5l3 7M14 5h3",
	barrierefreiheit: "M12 21.5a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19zM12 8.2a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zM7 9.5l5 1 5-1M12 10.5V14l-2.2 4M12 14l2.2 4",
	auge: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
	echtzeit: "M12 13a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7"
};

// Liefert ein Symbol als HTML-Text. zusatzKlasse ist optional (z. B. "kachel-pfeil").
function symbol(name, zusatzKlasse) {
	// Pfad heraussuchen; falls es den Namen nicht gibt, das Info-Symbol nehmen.
	const pfad = SYMBOL_PFADE[name] || SYMBOL_PFADE.info;
	// aria-hidden="true": Bildschirmleser überspringen das Bild (es ist nur Schmuck).
	return '<svg class="symbol' + (zusatzKlasse ? " " + zusatzKlasse : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + pfad + '"/></svg>';
}


/* ---------------------------------------------------------------------
   9. KLEINE HELFER
   --------------------------------------------------------------------- */

// Wartet mit dem Ausführen, bis eine Weile nichts passiert ist.
// Beispiel: Beim Tippen nicht nach jedem Buchstaben suchen, sondern erst nach einer kurzen Pause.
function verzoegert(funktion, wartezeitInMillisekunden) {
	let zeitgeber = null;                         // „let“ = Wert darf sich ändern
	return function (...werte) {                  // ...werte sammelt alle übergebenen Werte
		clearTimeout(zeitgeber);                  // alten Zeitgeber stoppen …
		zeitgeber = setTimeout(function () {      // … und neu starten
			funktion(...werte);
		}, wartezeitInMillisekunden);
	};
}

// Macht aus einem Titel einen Namen für Adressen: „Busfahrer (m/w/d)“ → „busfahrer-m-w-d“.
function kurznameAus(text) {
	return String(text || "")
		.toLowerCase()                                    // alles klein
		.normalize("NFD").replace(/[̀-ͯ]/g, "") // Akzente entfernen (é → e)
		.replace(/ß/g, "ss")                              // ß → ss
		.replace(/[^a-z0-9]+/g, "-")                      // alles andere → Bindestrich
		.replace(/^-|-$/g, "")                            // Bindestriche am Anfang/Ende weg
		.slice(0, 80);                                    // höchstens 80 Zeichen
}

// Vereinfacht einen Text für die Suche: „Lübecker Straße“ → „lubecker str“.
function suchform(text) {
	return String(text || "")
		.toLowerCase()
		.normalize("NFD").replace(/[̀-ͯ]/g, "")
		.replace(/ß/g, "ss")
		.replace(/strasse\b/g, "str")       // „Straße“ und „Str.“ sollen gleich gefunden werden
		.replace(/str\./g, "str")
		.replace(/[^a-z0-9]+/g, " ")        // Satzzeichen → Leerzeichen
		.trim();
}

// Kürzt einen Text auf eine Länge und hängt „…“ an.
function gekuerzt(text, laenge) {
	text = String(text || "");
	return text.length > laenge ? text.slice(0, laenge).replace(/\s+\S*$/, "") + " …" : text;
}
