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
	// Dunkler Modus erlaubt? false = die Seite ist immer hell, der Knopf „Dunkler Modus“ ist ausgeblendet.
	// Zum Wieder-Einschalten einfach auf true setzen.
	dunklerModusErlaubt: false,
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
   Stil: runde, dunkle Umrisslinien mit EINEM Akzent in MVB-Grün
   (wie moderne Verkehrs-Piktogramme).
   Jedes Symbol ist ein kleiner Pfad („path“) in einem SVG-Bild.
   Die Buchstaben im Pfad sind Zeichenbefehle: M = gehe zu, L/h/v = Linie,
   a = Bogen, z = Form schließen. Man muss sie nicht verstehen, um sie zu benutzen:
   symbol("pfeil") liefert das fertige Bild als HTML-Text.

   Schreibweisen:
     name: "Pfad"                    → einfarbig (Bedien-Zeichen wie Pfeile, Kreuz, Menü)
     name: ["Pfad", "Akzent"]        → feine dunkle Linie + ein Teil in MVB-Grün (#018E4A)
   Die Akzentfarbe kommt aus der CSS-Variable --symbol-akzent (Standard: MVB-Grün).
   Auf grünen Flächen setzt style.css sie auf die Schriftfarbe.
   --------------------------------------------------------------------- */
const SYMBOL_PFADE = {
	// --- Bedien-Zeichen: Pfeile und Menü (Spitze bzw. ein Teil in MVB-Grün) ---
	pfeil: ["M4.5 12h13.5", "M13 6.5l5.5 5.5-5.5 5.5"],                 // Pfeil nach rechts („weiter“)
	pfeilLinks: ["M19.5 12H6", "M11 6.5L5.5 12l5.5 5.5"],               // Pfeil nach links („zurück“)
	pfeilHoch: ["M12 19.5V6", "M6.5 11L12 5.5l5.5 5.5"],                // Pfeil nach oben
	pfeilRunter: ["M12 4.5V18", "M6.5 13l5.5 5.5 5.5-5.5"],             // Pfeil nach unten
	pfeilExtern: ["M18 13.5v4.5a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 18V8a1.5 1.5 0 0 1 1.5-1.5H11", "M14 4.5h5.5V10M19.5 4.5L11 13"],   // Link auf andere Webseite
	pfeilKreis: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M8 12h7.5M12.5 8.5L16 12l-3.5 3.5"],
	winkelRechts: "M9.5 6l6 6-6 6",                                     // schmaler Winkel ›
	winkelLinks: "M14.5 6l-6 6 6 6",                                    // schmaler Winkel ‹
	winkelRunter: "M6 9.5l6 6 6-6",                                     // Winkel nach unten (Aufklappen)
	winkelHoch: "M6 14.5l6-6 6 6",                                      // Winkel nach oben (Zuklappen)
	tauschen: ["M7.5 19V5.5M3.5 9.5l4-4 4 4", "M16.5 5v13.5M12.5 14.5l4 4 4-4"],
	neuLaden: ["M19.5 12a7.5 7.5 0 1 1-2.2-5.3", "M19.5 4v4.5H15"],
	// Menü („Hamburger“): drei Linien bündig links, oben mittel, Mitte kurz (grün), unten lang.
	menue: ["M4.5 6.5h10.5M4.5 17.5h15", "M4.5 12h8"],
	menuePunkte: ["M12 6.8a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zM12 19.8a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z", "M12 13.3a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z"],   // ⋮ weitere Möglichkeiten
	raster: ["M5.5 4.5h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1zM15.5 14.5h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1zM5.5 14.5h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z", "M15.5 4.5h3a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z"],   // Kacheln / alle Angebote
	regler: ["M4 7h9.5M17.5 7H20M4 17h2.5M10.5 17H20", "M15.5 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"],   // Filter / Einstellungen
	filter: ["M4 6.5h16M7 12h10", "M10 17.5h4"],
	zahnrad: ["M18.6 9.6L20.8 10L20.8 14L18.6 14.4L18.3 15L19.6 16.8L16.8 19.6L15 18.3L14.4 18.6L14 20.8L10 20.8L9.6 18.6L9 18.3L7.2 19.6L4.4 16.8L5.7 15L5.4 14.4L3.2 14L3.2 10L5.4 9.6L5.7 9L4.4 7.2L7.2 4.4L9 5.7L9.6 5.4L10 3.2L14 3.2L14.4 5.4L15 5.7L16.8 4.4L19.6 7.2L18.3 9z", "M12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z"],
	// --- Einfache Bedien-Zeichen (einfarbig, so ruhig wie möglich) ---
	abspielen: "M8 5.8v12.4a.8.8 0 0 0 1.2.7l10-6.2a.8.8 0 0 0 0-1.4l-10-6.2a.8.8 0 0 0-1.2.7z",
	pause: "M8.5 5.5v13M15.5 5.5v13",
	vollbild: "M4.5 9V5.5a1 1 0 0 1 1-1H9M19.5 9V5.5a1 1 0 0 0-1-1H15M4.5 15v3.5a1 1 0 0 0 1 1H9M19.5 15v3.5a1 1 0 0 1-1 1H15",
	vollbildEnde: "M9 4.5V8a1 1 0 0 1-1 1H4.5M15 4.5V8a1 1 0 0 0 1 1h3.5M9 19.5V16a1 1 0 0 0-1-1H4.5M15 19.5V16a1 1 0 0 1 1-1h3.5",
	plus: "M12 5.5v13M5.5 12h13",
	minus: "M5.5 12h13",
	schliessen: "M6.5 6.5l11 11M17.5 6.5l-11 11",
	haken: "M5.5 12.5l4 4L18.5 7.5",
	klammer: "M20.5 11.5l-8.1 8.1a5.2 5.2 0 0 1-7.4-7.4l8.4-8.4a3.5 3.5 0 0 1 5 5l-8.3 8.3a1.8 1.8 0 0 1-2.5-2.5l7.7-7.7",   // Büroklammer (Datei anhängen)

	// --- Piktogramme: dunkle, feine Linie + ein Teil der Linie in MVB-Grün (#018E4A) ---
	senden: ["M4.6 11.2L19 4.6a.5.5 0 0 1 .7.6l-6.4 14.6a.5.5 0 0 1-.9-.1l-1.7-5.3a1.2 1.2 0 0 0-.8-.8L4.6 12a.5.5 0 0 1 0-.8z", "M10.9 13.1l8.6-8.3"],
	lautsprecher: ["M4.5 9.5h2.8l4.3-3.4a.6.6 0 0 1 .9.5v10.8a.6.6 0 0 1-.9.5l-4.3-3.4H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z", "M15.8 9.5a3.5 3.5 0 0 1 0 5M18.3 7a7 7 0 0 1 0 10"],
	stumm: ["M4.5 9.5h2.8l4.3-3.4a.6.6 0 0 1 .9.5v10.8a.6.6 0 0 1-.9.5l-4.3-3.4H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1z", "M16 10l4 4M20 10l-4 4"],
	copyright: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M14.7 9.7a3.4 3.4 0 1 0 0 4.6"],
	funkeln: ["M11 4.5l1.6 4.4a2 2 0 0 0 1.2 1.2l4.4 1.6-4.4 1.6a2 2 0 0 0-1.2 1.2L11 18.9l-1.6-4.4a2 2 0 0 0-1.2-1.2L3.8 11.7l4.4-1.6a2 2 0 0 0 1.2-1.2L11 4.5z", "M18.5 3v3.5M16.75 4.75h3.5"],
	rollstuhl: ["M10.5 4.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM10.5 7.5v5h5l2.6 5.7 1.9-.7M10.5 10h4", "M8 10.8a5.3 5.3 0 1 0 7.2 6.8"],
	haltestelle: ["M12 2.8a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.2zM12 12v9.2M9.5 21.2h5", "M10.3 5.2v4.4M13.7 5.2v4.4M10.3 7.4h3.4"],
	suche: ["M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.6 15.6l4.9 4.9", "M7.2 9.3a3.5 3.5 0 0 1 2.6-2.5"],
	uhr: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7.2V12l3 2"],
	info: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5", "M12 7.8v.1"],
	warnung: ["M10.4 4.6L3.1 17.4a1.8 1.8 0 0 0 1.6 2.8h14.6a1.8 1.8 0 0 0 1.6-2.8L13.6 4.6a1.8 1.8 0 0 0-3.2 0z", "M12 9.5v4.3M12 16.9v.1"],
	ort: ["M12 21.3s6.8-6 6.8-11.8a6.8 6.8 0 1 0-13.6 0c0 5.8 6.8 11.8 6.8 11.8z", "M12 11.8a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z"],
	fahrkarte: ["M3.5 7.5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v2.4a2.1 2.1 0 0 0 0 4.2v2.4a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-2.4a2.1 2.1 0 0 0 0-4.2V7.5zM15 6v1.5M15 10.25v1.5M15 14.5V16M15 18v.5", "M7 10h4.5"],
	person: ["M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4.8 20.5a7.2 7.2 0 0 1 14.4 0"],
	gebaeude: ["M4.5 21V6a1 1 0 0 1 .8-1l6-1.4a.6.6 0 0 1 .7.6V21M12 8.5h6.5a1 1 0 0 1 1 1V21M2.5 21h19M7.5 8.5h1.5M7.5 12h1.5M7.5 15.5h1.5", "M15 12h1.5M15 15.5h1.5"],
	koffer: ["M5 8h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 8zM9 8V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V8", "M7 16.5h4"],
	zeitung: ["M5.5 5h10a1 1 0 0 1 1 1v13H7A2.5 2.5 0 0 1 4.5 16.5V6a1 1 0 0 1 1-1zM16.5 9.5h2.5a.5.5 0 0 1 .5.5v6.5A2.5 2.5 0 0 1 17 19M7.5 12.5h6M7.5 15.5h4", "M7.5 8.5h6"],
	telefon: ["M6.4 3.8h2.2a1 1 0 0 1 .9.6l1.2 3.1a1 1 0 0 1-.3 1.1L9 9.8a10 10 0 0 0 5.2 5.2l1.2-1.4a1 1 0 0 1 1.1-.3l3.1 1.2a1 1 0 0 1 .6.9v2.2a1.7 1.7 0 0 1-1.8 1.7A14.5 14.5 0 0 1 4.7 5.6a1.7 1.7 0 0 1 1.7-1.8z", "M14.5 4a5.5 5.5 0 0 1 5.5 5.5M14.5 7a2.5 2.5 0 0 1 2.5 2.5"],
	// Brief: Umschlag mit herausschauendem Blatt, oberste Zeile grün.
	brief: ["M3.5 10.5v8A1.5 1.5 0 0 0 5 20h14a1.5 1.5 0 0 0 1.5-1.5v-8M3.8 10.2l8.2 6 8.2-6M6.5 12.2V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v7.2M9 9.5h6M9 12h4", "M9 7h6"],
	mond: ["M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z", "M17 3.5v3M15.5 5h3"],
	sonne: ["M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M12 2.8v1.8M12 19.4v1.8M5.5 5.5l1.3 1.3M17.2 17.2l1.3 1.3M2.8 12h1.8M19.4 12h1.8M5.5 18.5l1.3-1.3M17.2 6.8l1.3-1.3"],
	hochladen: ["M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3", "M12 15V4.5M8 8.5l4-4 4 4"],
	herunterladen: ["M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3", "M12 4.5V15M8 11l4 4 4-4"],
	datei: ["M7.5 3.5h6l4.5 4.5v12a1 1 0 0 1-1 1H7.5a1 1 0 0 1-1-1v-15.5a1 1 0 0 1 1-1zM13.5 3.5V7a1 1 0 0 0 1 1H18M9.5 15.5h5M9.5 18h3", "M9.5 12.5h5"],
	kalender: ["M5.5 5.5h13a1.5 1.5 0 0 1 1.5 1.5v11.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5V7a1.5 1.5 0 0 1 1.5-1.5zM8.5 3.5v3.5M15.5 3.5v3.5M8.3 13.5h.2M11.9 13.5h.2M15.5 13.5h.2M8.3 16.8h.2M11.9 16.8h.2", "M4.5 10h15"],
	euro: ["M17.5 7.3a6 6 0 1 0 0 9.4", "M5 10.3h8M5 13.7h8"],
	route: ["M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 10.5s3-2.7 3-5a3 3 0 0 0-6 0c0 2.3 3 5 3 5z", "M8 18h7.5a2.5 2.5 0 0 0 0-5h-7a2.5 2.5 0 0 1 0-5H12"],
	karte: ["M3.5 6.8l5-2.1a1.5 1.5 0 0 1 1.1 0l4.8 2a1.5 1.5 0 0 0 1.1 0l4.3-1.8a.5.5 0 0 1 .7.5v11.8l-5 2.1a1.5 1.5 0 0 1-1.1 0l-4.8-2a1.5 1.5 0 0 0-1.1 0l-4.3 1.8a.5.5 0 0 1-.7-.5V6.8zM9 4.6v12.6M15 6.8v12.6", "M12 14s2-1.8 2-3.6a2 2 0 0 0-4 0c0 1.8 2 3.6 2 3.6z"],
	haus: ["M4 11l7.4-6.3a1 1 0 0 1 1.2 0L20 11M6 9.5V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9.5", "M10.3 20v-4.3a1 1 0 0 1 1-1h1.4a1 1 0 0 1 1 1V20"],
	frage: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.6v.1", "M9.7 9.3a2.4 2.4 0 1 1 3.4 2.2c-.7.3-1.1.9-1.1 1.6v.3"],
	// Zwei Sprechblasen, eine Zeile grün.
	sprechblase: ["M3.5 6.5a1.5 1.5 0 0 1 1.5-1.5h9a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5H8.5l-3.5 2.8v-2.8a1.5 1.5 0 0 1-1.5-1.5V6.5zM18.5 9H19a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 1-1.5 1.5v2.8l-3.5-2.8h-4a1.5 1.5 0 0 1-1.5-1.5v-.5", "M6.5 9.3h6"],
	fussgaenger: ["M10 21.5l2-7 3 3v4M7.5 12l1.8-3.8 3.7-.9 2 3.7 2.8 1M12 14.5l-1-4.5", "M13 4.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"],
	stern: ["M11.5 3.6a.6.6 0 0 1 1 0l2.2 4.5 4.9.7a.6.6 0 0 1 .3 1l-3.5 3.4.8 4.9a.6.6 0 0 1-.8.6L12 16.4l-4.4 2.3a.6.6 0 0 1-.8-.6l.8-4.9-3.5-3.4a.6.6 0 0 1 .3-1l4.9-.7 2.2-4.5z", "M19.5 2.5v2.8M18.1 3.9h2.8"],
	// Herz: linke Hälfte des Umrisses grün.
	herz: ["M12 7.3a4.4 4.4 0 0 1 7.9 2.4c0 5.6-7.9 10.1-7.9 10.1S4.1 15.3 4.1 9.7", "M4.1 9.7A4.4 4.4 0 0 1 12 7.3"],
	rakete: ["M9 15l-3-3c1-4 4-7.8 10.8-8.8C15.8 10 12 13 9 15zM14.3 9.7a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM6 12l-2.3-.5L6 9.2h2.8M12 18l.5 2.3 2.3-2.3v-2.8", "M5.6 15.4c-1 1-1.4 3.4-1.4 3.4s2.4-.4 3.4-1.4"],
	muelleimer: ["M10 11v6M14 11v6M6.3 7l.9 12.1a1 1 0 0 0 1 .9h7.6a1 1 0 0 0 1-.9L17.7 7M9.3 7V4.5a.5.5 0 0 1 .5-.5h4.4a.5.5 0 0 1 .5.5V7", "M4.5 7h15"],
	ebenen: ["M3.5 13l8.5 4.7 8.5-4.7M3.5 16.8l8.5 4.7 8.5-4.7", "M12.4 3.3l7.6 4.1a.5.5 0 0 1 0 .9l-7.6 4.1a.9.9 0 0 1-.8 0L4 8.3a.5.5 0 0 1 0-.9l7.6-4.1a.9.9 0 0 1 .8 0z"],
	welt: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18M3.6 15h16.8", "M3.6 9h16.8"],
	// Fahrrad: Schutzblech am Vorderrad grün.
	fahrrad: ["M6 18.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6zM18 18.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6zM6 15.2l3.8-6.7h5l3.2 6.7M9.8 8.5l2.5 6.7H6M14 5.5h2.3l-1.5 3", "M2.5 13.7A3.8 3.8 0 0 1 7.6 11.5"],
	barrierefreiheit: ["M12 21.3a9.3 9.3 0 1 0 0-18.6 9.3 9.3 0 0 0 0 18.6zM7.2 9.5l4.8 1 4.8-1M12 10.5V14l-2.1 3.8M12 14l2.1 3.8", "M12 8a1.2 1.2 0 1 0 0-2.4A1.2 1.2 0 0 0 12 8z"],
	auge: ["M2.8 12s3.6-6.3 9.2-6.3 9.2 6.3 9.2 6.3-3.6 6.3-9.2 6.3S2.8 12 2.8 12z", "M12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z"],
	// Echtzeit (wie WLAN-Wellen): oberster Bogen grün.
	echtzeit: ["M12 19.5a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6zM8.6 14.6a4.8 4.8 0 0 1 6.8 0M5.6 11.6a9 9 0 0 1 12.8 0", "M2.8 8.6a13.2 13.2 0 0 1 18.4 0"],

	// --- Weitere Piktogramme (Reise, Service, Geld, Technik) ---
	wecker: ["M12 20.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM4 6.5L7 4M20 6.5L17 4M6.8 18.5l-1.5 2M17.2 18.5l1.5 2", "M12 9v4l2.5 1.5"],
	glocke: ["M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14l1.5-2zM12 3.5v2", "M10 20.5a2 2 0 0 0 4 0"],
	lesezeichen: ["M7 3.5h10a1 1 0 0 1 1 1v16l-6-4-6 4v-16a1 1 0 0 1 1-1z", "M9.5 8h5"],
	schloss: ["M6 10.5h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8 10.5v-3a4 4 0 0 1 8 0v3", "M12 14.3v2.4"],
	schluessel: ["M8 19.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM11.2 11.8l8.3-8.3", "M16.5 6.5l2.3 2.3M14 9l1.8 1.8"],
	kamera: ["M4.5 8h3L9 5.5h6L16.5 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z", "M12 16.5a3.3 3.3 0 1 0 0-6.6 3.3 3.3 0 0 0 0 6.6z"],
	gluehbirne: ["M9 17.5h6M10 20.5h4M9 17.5c0-2.2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.3-3 7.5", "M12 7a3 3 0 0 1 3 3"],
	blatt: ["M5.5 18.5C4.5 10 10 4.5 19.5 4.5c0 9.5-5.5 15-14 14z", "M5.5 18.5L13 11"],   // Umwelt
	teilen: ["M17.5 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6.5 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM17.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z", "M8.7 10.8l6.6-3.6M8.7 13.2l6.6 3.6"],
	link: ["M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1", "M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"],
	kopieren: ["M9 8.5h9.5A1.5 1.5 0 0 1 20 10v9.5a1.5 1.5 0 0 1-1.5 1.5H9a1.5 1.5 0 0 1-1.5-1.5V10A1.5 1.5 0 0 1 9 8.5z", "M16.5 8.5V5A1.5 1.5 0 0 0 15 3.5H5.5A1.5 1.5 0 0 0 4 5v9.5A1.5 1.5 0 0 0 5.5 16h2"],
	bearbeiten: ["M15.5 4.5l4 4L9 19H5v-4L15.5 4.5z", "M13 7l4 4"],
	drucker: ["M7 9V3.5h10V9M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2M7 14h10v6.5H7z", "M16.5 12h.1"],
	abmelden: ["M10 20H6a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 6 4h4", "M10 12h10M16 8l4 4-4 4"],
	uebersetzen: ["M4 5.5h9M8.5 3.5v2M6 5.5c.5 3.5 3 6 6 7.5M11 5.5c-.5 3.5-3 6.5-6.5 8", "M12.5 20.5l4-9.5 4 9.5M14 17h5"],
	handy: ["M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5z", "M11 18.5h2"],
	handyticket: ["M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM11 18.5h2", "M9.5 6.5h5v5h-5zM11.5 8.5h1v1h-1z"],
	qrcode: ["M4.5 4.5h5v5h-5zM14.5 4.5h5v5h-5zM4.5 14.5h5v5h-5z", "M14.5 14.5h2v2M19.5 14.5v.1M17.5 17.5h2v2M14.5 19.5h.1"],
	kreditkarte: ["M4.5 5.5h15A1.5 1.5 0 0 1 21 7v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17V7a1.5 1.5 0 0 1 1.5-1.5zM6.5 15h3", "M3 9.5h18"],
	geldboerse: ["M5 6.5h12.5a1 1 0 0 1 1 1V9M4 7.5v11A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 18.5 9h-13A1.5 1.5 0 0 1 4 7.5a1 1 0 0 1 1-1", "M16.3 15.6a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2z"],
	muenzen: ["M4.5 6.5v5c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-5M4.5 11.5v5c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-5", "M12 9.5c4.1 0 7.5-1.3 7.5-3s-3.4-3-7.5-3-7.5 1.3-7.5 3 3.4 3 7.5 3z"],
	preis: ["M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8a1 1 0 0 1 .7.3l8.2 8.2a1 1 0 0 1 0 1.4l-7.8 7.8a1 1 0 0 1-1.4 0L3.8 13a1 1 0 0 1-.3-.7z", "M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"],
	geschenk: ["M4.5 8.5h15V12h-15zM5.5 12v8.5h13V12M12 8.5v12", "M12 8.5C10.5 5 7 4.5 7 6.8 7 8.5 12 8.5 12 8.5zM12 8.5c1.5-3.5 5-4 5-1.7 0 1.7-5 1.7-5 1.7z"],
	ausweis: ["M4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11A1.5 1.5 0 0 1 4.5 5zM13.5 10H18M13.5 13.5h3", "M8.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 16a3 3 0 0 1 6 0"],   // Kundenkarte
	gruppe: ["M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.8 20a6.2 6.2 0 0 1 12.4 0", "M16 4.3a3.5 3.5 0 0 1 0 6.4M18 13.8a6.2 6.2 0 0 1 3.2 6.2"],
	kinderwagen: ["M3.5 5h2l1.8 4.5M7.3 9.5h12.2a6 6 0 0 1-6 6h-1a6 6 0 0 1-5.2-6M9 21a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 9 21zM17 21a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z", "M13.5 9.5v-6a6 6 0 0 1 6 6"],
	sitzplatz: ["M6.5 4l1.5 9.5a1.5 1.5 0 0 0 1.5 1.3H17M9 14.8l-1.5 5.7M16 14.8l1.5 5.7", "M10 11.5h6.5a1.6 1.6 0 0 1 0 3.3"],
	rollkoffer: ["M7 7.5h10a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 18V9A1.5 1.5 0 0 1 7 7.5zM10 7.5V4h4v3.5M8 19.5V21M16 19.5V21", "M9.5 10.5v6M14.5 10.5v6"],
	aufzug: ["M5 3.5h14A1.5 1.5 0 0 1 20.5 5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5zM12 3.5v17", "M6 10l2-2.5 2 2.5M14 14l2 2.5 2-2.5"],
	steckdose: ["M9 3.5v4M15 3.5v4M6.5 7.5h11v3a5.5 5.5 0 0 1-11 0v-3zM12 16v4.5", "M12.8 9.5L11 12h2l-1.8 2.5"],   // Strom / Laden
	wlan: ["M8.6 15.6a4.8 4.8 0 0 1 6.8 0M5.6 12.6a9 9 0 0 1 12.8 0M2.8 9.6a13.2 13.2 0 0 1 18.4 0", "M12 20a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6z"],
	kopfhoerer: ["M4 14.5h2.5a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5zM20 14.5h-2.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1H19a1 1 0 0 0 1-1v-5z", "M4 14.5V12a8 8 0 0 1 16 0v2.5"],
	kaffee: ["M5 9h11v5.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M4 21h14", "M9 3.5c-.8 1 .8 2 0 3M12.5 3.5c-.8 1 .8 2 0 3"],
	besteck: ["M7 3v7.5a2 2 0 0 0 2 2M11 3v7.5a2 2 0 0 1-2 2V21M9 3v6", "M17 21V3c-2 1-3 3.5-3 6.5V14h3"],
	auto: ["M5 17v1.5a1 1 0 0 0 1 1h1.5a1 1 0 0 0 1-1V17h7v1.5a1 1 0 0 0 1 1H18a1 1 0 0 0 1-1V17M4.5 11.5l1.6-4.5a1.5 1.5 0 0 1 1.4-1h9a1.5 1.5 0 0 1 1.4 1l1.6 4.5M4.5 11.5h15a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-3.5a1 1 0 0 1 1-1z", "M6.8 14.2h1.4M15.8 14.2h1.4"],
	parken: ["M5 3.5h14A1.5 1.5 0 0 1 20.5 5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z", "M9.5 17V7.5H13a2.8 2.8 0 0 1 0 5.6H9.5"],   // Park & Ride
	escooter: ["M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 17h8.5M18 15L15.8 4.5", "M13.8 4.5h4"],
	zug: ["M7 3.5h10a2.5 2.5 0 0 1 2.5 2.5v9.5a2.5 2.5 0 0 1-2.5 2.5H7a2.5 2.5 0 0 1-2.5-2.5V6A2.5 2.5 0 0 1 7 3.5zM4.5 11.5h15M8 18l-2 3M16 18l2 3M6.5 21h11", "M8 15h.5M15.5 15h.5"],
	schiff: ["M4.5 14l1.5 4h12l1.5-4h-15zM7 14v-4h10v4M10 10V6.5h4V10", "M3 21c1.5 0 1.5-.8 3-.8s1.5.8 3 .8 1.5-.8 3-.8 1.5.8 3 .8 1.5-.8 3-.8 1.5.8 3 .8"],   // Fähre
	baustelle: ["M4 9.5h16V14H4zM6.5 14v6.5M17.5 14v6.5M5 20.5h3M16 20.5h3M7 9.5v-2M17 9.5v-2", "M9 9.5L6 14M14 9.5L11 14M19 9.5L16 14"],
	ampel: ["M9 3h6a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 15 19H9a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 9 3zM12 19v2.5M12 8.1a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2zM12 12.6a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z", "M12 17.1a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z"],
	schild: ["M12 3l7 2.8v5.4c0 4.3-2.9 8.1-7 9.3-4.1-1.2-7-5-7-9.3V5.8L12 3z", "M9 12l2.2 2.2 4.3-4.2"],   // Sicherheit
	ersteHilfe: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7.5v9M7.5 12h9"],
	klima: ["M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9", "M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"],
	thermometer: ["M10 14.2V5a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0z", "M12 9v8"],
	kompass: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M15.5 8.5l-2 5-5 2 2-5 5-2z"],
	ziel: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z", "M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z"],
	flagge: ["M5.5 21V3.5", "M5.5 4.5h12l-2.2 3.5 2.2 3.5h-12"],
	diagramm: ["M4 20.5h16M6.5 20.5v-5M11 20.5v-8M15.5 20.5v-11", "M5 10.5l4.5-4 4 2.5 6-5.5"],
	abfahrtstafel: ["M4.5 4.5h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1zM9 16.5l-1.5 4M15 16.5l1.5 4M7 8h4M7 11.5h6", "M14.5 8H17M16 11.5h1"],

	// --- Verkehrsmittel und Fahrzeuge der MVB (von vorn, quadratisch wie alle Symbole) ---
	// NGT10 D „Flexity Magdeburg“: runde, nach oben schmaler werdende Front, großes Panoramafenster.
	ngt10d: ["M9.8 2.6h4.4M12 2.6v1.6M8.5 4.2h7c2.6 0 4.7 2.1 4.7 4.7v8.3a2.8 2.8 0 0 1-2.8 2.8H6.6a2.8 2.8 0 0 1-2.8-2.8V8.9c0-2.6 2.1-4.7 4.7-4.7zM6.4 8.8a2 2 0 0 1 2-1.9h7.2a2 2 0 0 1 2 1.9l.2 3.4H6.2l.2-3.4zM7 15.2h1.2M15.8 15.2H17M8.6 20l-1.1 1.6M15.4 20l1.1 1.6", "M5.4 17.6c2 .9 4.2 1.3 6.6 1.3s4.6-.4 6.6-1.3"],
	// NGT8 D: kantige Front, geteilte Frontscheibe, Farbband.
	ngt8d: ["M9.8 2.6h4.4M12 2.6v1.6M6.3 4.2h11.4a2 2 0 0 1 2 2v11.6a2 2 0 0 1-2 2H6.3a2 2 0 0 1-2-2V6.2a2 2 0 0 1 2-2zM6.5 7.2h11v5h-11zM12 7.2v5M7 17.2h1.2M15.8 17.2H17M8.6 19.8l-1.1 1.7M15.4 19.8l1.1 1.7", "M4.3 14.6h15.4"],
	// MAN Lion's City 12: Stadtbus von vorn mit großem Fenster, Spiegeln und Zielanzeige.
	man12: ["M7.2 3.5h9.6a2.5 2.5 0 0 1 2.5 2.5v12.7a1 1 0 0 1-1 1H5.7a1 1 0 0 1-1-1V6a2.5 2.5 0 0 1 2.5-2.5zM6.6 8.3a1 1 0 0 1 1-1h8.8a1 1 0 0 1 1 1v5.2H6.6V8.3zM4.7 7.5H4a1 1 0 0 0-1 1v2.2M19.3 7.5h.7a1 1 0 0 1 1 1v2.2M7.5 19.7v1.8M16.5 19.7v1.8M7.3 16.6h1.4M15.3 16.6h1.4", "M9.2 5.4h5.6"],
	// MAN Lion's City 18: Gelenkbus – vorn der Bus, dahinter der zweite Wagen mit Gelenk.
	man18: ["M5.2 4.5h8.1a2.2 2.2 0 0 1 2.2 2.2v12a.8.8 0 0 1-.8.8H3.8a.8.8 0 0 1-.8-.8v-12a2.2 2.2 0 0 1 2.2-2.2zM4.6 8.6a.8.8 0 0 1 .8-.8h7.7a.8.8 0 0 1 .8.8v4.4H4.6V8.6zM5.8 19.5v1.8M12.7 19.5v1.8M15.5 7.5h4.3a1.2 1.2 0 0 1 1.2 1.2v9.6a1.2 1.2 0 0 1-1.2 1.2h-4.3M18.6 19.5v1.8", "M6.8 6.2h5M17.2 9.5v6"]
};
// Straßenbahn und Bus allgemein = die modernen Fahrzeuge der MVB.
SYMBOL_PFADE.strassenbahn = SYMBOL_PFADE.ngt10d;
SYMBOL_PFADE.bus = SYMBOL_PFADE.man12;
SYMBOL_PFADE.flexity = SYMBOL_PFADE.ngt10d;

// Liefert ein Symbol als HTML-Text. zusatzKlasse ist optional (z. B. "kachel-pfeil").
function symbol(name, zusatzKlasse) {
	// Eintrag heraussuchen; falls es den Namen nicht gibt, das Info-Symbol nehmen.
	const eintrag = SYMBOL_PFADE[name] || SYMBOL_PFADE.info;
	// Einfarbig: nur ein Pfad. Zweifarbig: [dunkler Pfad, grüner Akzent].
	const [pfad, akzent] = Array.isArray(eintrag) ? eintrag : [eintrag, ""];
	// aria-hidden="true": Bildschirmleser überspringen das Bild (es ist nur Schmuck).
	return '<svg class="symbol' + (zusatzKlasse ? " " + zusatzKlasse : "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
		'<path d="' + pfad + '"/>' + (akzent ? '<path class="symbol-akzent" d="' + akzent + '"/>' : "") + "</svg>";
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
