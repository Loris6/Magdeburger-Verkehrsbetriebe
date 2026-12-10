/* =====================================================================
   seiten/netzausbau.js – NUR FÜR netzausbau.html
   Zeigt ALLES von mvbnetzausbau.de auf unserer eigenen Seite.
   Was angezeigt wird, steht in der Adresse:
     netzausbau.html                    → Übersicht
     netzausbau.html?id=ba-3-reform     → eine Seite
     netzausbau.html?id=bautagebuch     → alle Bautagebuch-Einträge
     netzausbau.html?beitrag=kurzname   → ein Bautagebuch-Eintrag
   Die Inhalte kommen aus data/netzausbau.json (tools/fetch-netzausbau.mjs)
   und werden mit bereinigtesHtml() (grundlagen.js) in unser Design gebracht.

   LEGENDE
     1. Bereiche (Reiter oben)
     2. Kleine Helfer (Bild, Bauabschnitt-Kachel, Bautagebuch-Karte)
     3. Übersicht
     4. Eine Seite
     5. Bautagebuch (alle Einträge, Suche, Jahre)
     6. Ein Bautagebuch-Eintrag
     7. Start
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. BEREICHE (Reiter oben)
   kennung = Kurzname der Seite, seiten = Unterseiten, die dazugehören.
   --------------------------------------------------------------------- */
const NETZAUSBAU_BEREICHE = [
	{ kennung: "start", name: "Übersicht", symbol: "haus" },
	{ kennung: "wir-bauen-fuer-sie", name: "Das Projekt", symbol: "stern", seiten: ["wir-bauen-fuer-sie", "vorteile", "finanzierung"] },
	{ kennung: "bauabschnitte", name: "Bauabschnitte", symbol: "route" },
	{ kennung: "bautagebuch", name: "Bautagebuch", symbol: "kalender" },
	{ kennung: "haeufige-fragen", name: "Häufige Fragen", symbol: "frage", seiten: ["haeufige-fragen", "faq-ba-4-neustaedter-feld", "faq-ba-5-ebendorfer-chaussee"] },
	{ kennung: "bilder-medien", name: "Bilder & Medien", symbol: "datei" },
	{ kennung: "liniennetz-2020", name: "Liniennetz 2020+", symbol: "ebenen" }
];

// Reihenfolge der Bauabschnitte (wie auf mvbnetzausbau.de: Nordast, Südast, Süd-West-Querung).
const BAUABSCHNITTE = ["ba-4-neustaedter-feld", "ba-5-ebendorfer-chaussee", "ba-6-kannenstieg", "ba-2a-leipziger-strasse", "ba-3-reform",
	"ba-1-europaring", "ba-2-wiener-strasse", "ba-7-raiffeisen-u-warschauerstr"];

// Zu welchem Reiter gehört eine Seite?
function bereichVon(kurzname) {
	if (BAUABSCHNITTE.includes(kurzname)) {
		return "bauabschnitte";
	}
	const bereich = NETZAUSBAU_BEREICHE.find(function (eintrag) {
		return eintrag.kennung === kurzname || (eintrag.seiten || []).includes(kurzname);
	});
	return bereich ? bereich.kennung : "start";
}

// Reiter zeichnen; der aktive ist grün.
function zeichneReiter(aktiv) {
	document.querySelector("#netzausbau-reiter").innerHTML = NETZAUSBAU_BEREICHE.map(function (bereich) {
		const adresse = bereich.kennung === "start" ? "netzausbau.html" : "netzausbau.html?id=" + bereich.kennung;
		return '<a href="' + adresse + '"' + (bereich.kennung === aktiv ? ' aria-current="page"' : "") + ">" +
			symbol(bereich.symbol) + "<span>" + sichererText(bereich.name) + "</span></a>";
	}).join("");
	// Den aktiven Reiter in die Mitte scrollen (auf dem Handy passen nicht alle nebeneinander).
	const aktiverReiter = document.querySelector("#netzausbau-reiter [aria-current]");
	if (aktiverReiter) {
		aktiverReiter.scrollIntoView({ block: "nearest", inline: "center" });
	}
}

// Brotkrumen ergänzen: … › Netzausbau › Bereich › Titel
function ergaenzeBrotkrumen(teile) {
	const brotkrumen = document.querySelector("#brotkrumen");
	teile.forEach(function (teil) {
		brotkrumen.insertAdjacentHTML("beforeend", "<span>›</span>" + (teil.adresse
			? '<a href="' + teil.adresse + '">' + sichererText(teil.name) + "</a>"
			: "<span>" + sichererText(gekuerzt(teil.name, 50)) + "</span>"));
	});
}


/* ---------------------------------------------------------------------
   2. KLEINE HELFER
   --------------------------------------------------------------------- */
// Ein mittelgroßes Bild statt des Originals (WordPress legt „-768x512“-Fassungen an).
function mittleresBild(adresse) {
	return String(adresse || "").replace(/-\d+x\d+(\.\w+)$/, "$1");
}

// Kachel eines Bauabschnitts: Bild, Stand („Im Bau“ / „Fertiggestellt“), Titel, kurzer Text.
function bauabschnittKachel(seite) {
	const bild = erstesBild(seite.html);
	const imBau = /bau/i.test(seite.stand || "") && !/fertig/i.test(seite.stand || "");
	return '<a class="projekt-kachel bauabschnitt-kachel" href="netzausbau.html?id=' + encodeURIComponent(seite.kurzname) + '">' +
		(bild ? '<img src="' + sichererText(bild) + '" alt="" loading="lazy">' : '<span class="projekt-ohne-bild">' + symbol("route") + "</span>") +
		'<span class="projekt-text">' +
		(seite.stand ? '<span class="bauabschnitt-stand' + (imBau ? " im-bau" : "") + '">' + symbol(imBau ? "warnung" : "haken") + sichererText(seite.stand) + "</span>" : "") +
		"<h3>" + sichererText(seite.ueberschrift || seite.titel) + "</h3>" +
		"<p>" + sichererText(gekuerzt(seite.kurztext || textAusHtml(seite.html), 150)) + "</p>" +
		"</span></a>";
}

// Vorschaubild eines Eintrags: erstes Bild – oder das Vorschaubild seines YouTube-Videos.
function beitragsBild(beitrag) {
	if (beitrag.bild) {
		return beitrag.bild;
	}
	const video = beitrag.html.match(/(?:embed\/|youtu\.be\/|shorts\/|[?&]v=)([\w-]{11})/);
	return video ? "https://i.ytimg.com/vi/" + video[1] + "/hqdefault.jpg" : "";
}

// Karte eines Bautagebuch-Eintrags: Bild, Datum, Titel.
function bautagebuchKarte(beitrag) {
	const bild = beitragsBild(beitrag);
	return '<a class="projekt-kachel bautagebuch-karte" href="netzausbau.html?beitrag=' + encodeURIComponent(beitrag.kurzname) + '">' +
		(bild ? '<img src="' + sichererText(bild) + '" alt="" loading="lazy">' : '<span class="projekt-ohne-bild">' + symbol("kalender") + "</span>") +
		'<span class="projekt-text">' +
		'<span class="neuigkeit-datum">' + datumLang(beitrag.datum + "T12:00:00") + "</span>" +
		"<h3>" + sichererText(beitrag.titel) + "</h3>" +
		"</span></a>";
}

// Lädt ein Vorschaubild nicht (z. B. YouTube gesperrt) → grüne Fläche mit Kalender statt Lücke.
// „true“ = schon beim Hinweg zuhören; Fehler beim Laden von Bildern steigen sonst nicht auf.
document.addEventListener("error", function (ereignis) {
	const bild = ereignis.target;
	if (bild.tagName === "IMG" && bild.closest(".bautagebuch-karte")) {
		bild.outerHTML = '<span class="projekt-ohne-bild">' + symbol("kalender") + "</span>";
	}
}, true);

// Text einer Seite in unser Design bringen + Bilder/Videos vorbereiten (bausteine.js Abschnitt 8).
function zeigeText(behaelter, html) {
	behaelter.innerHTML = bereinigtesHtml(html);
	bereiteMedienVor(behaelter, { vergroessern: true });
}


/* ---------------------------------------------------------------------
   3. ÜBERSICHT
   --------------------------------------------------------------------- */
function zeigeUebersicht(daten, bereich) {
	const start = daten.seiten.start || { html: "" };
	// Großes Bild: das erste FOTO der Startseite von mvbnetzausbau.de
	// (das allererste ist eine Grafik mit Schrift – die passt nicht unter unseren Titel).
	const fotos = Array.from(start.html.matchAll(/<img[^>]+src="([^"]+)"/g)).map(function (treffer) { return treffer[1]; });
	const buehnenBild = fotos.find(function (adresse) { return !/header|grafik|logo|icon/i.test(adresse); }) || fotos[0] || "";
	// Einleitung: die ersten Absätze der Startseite (ohne Bilder).
	const absaetze = Array.from(new DOMParser().parseFromString(start.html, "text/html").querySelectorAll("p"))
		.map(function (absatz) { return absatz.textContent.replace(/\s+/g, " ").trim(); })
		.filter(function (text) { return text.length > 80; })
		.slice(0, 2);
	const abschnitte = BAUABSCHNITTE.map(function (kurzname) { return daten.seiten[kurzname]; }).filter(Boolean);
	const imBau = abschnitte.filter(function (seite) { return /im bau/i.test(seite.stand || ""); }).length;
	const projekt = ["wir-bauen-fuer-sie", "vorteile", "finanzierung", "liniennetz-2020"].map(function (kurzname) { return daten.seiten[kurzname]; }).filter(Boolean);

	bereich.innerHTML =
		// Bühne mit Bild, Titel und den wichtigsten Zahlen.
		'<section class="netzausbau-buehne">' +
			(buehnenBild ? '<img id="netzausbau-buehnenbild" src="' + sichererText(buehnenBild) + '" alt="Straßenbahn der MVB auf einer neuen Strecke">' : "") +
			'<div class="netzausbau-buehne-text">' +
				'<span class="netzausbau-marke">' + symbol("strassenbahn") + "MVB-Netzausbau</span>" +
				"<h1>2. Nord-Süd-Verbindung der Straßenbahn</h1>" +
				"<p>Eines der größten Bauprojekte Magdeburgs – in acht Bauabschnitten.</p>" +
			"</div>" +
		"</section>" +
		'<div class="netzausbau-zahlen">' +
			'<div><strong>13,5 km</strong><span>neue Straßenbahnstrecke</span></div>' +
			"<div><strong>8</strong><span>Bauabschnitte</span></div>" +
			"<div><strong>44.000</strong><span>Menschen bekommen eine neue Anbindung</span></div>" +
			"<div><strong>" + imBau + "</strong><span>Abschnitte gerade im Bau</span></div>" +
		"</div>" +
		'<section class="abschnitt netzausbau-einleitung">' + absaetze.map(function (text) { return "<p>" + sichererText(text) + "</p>"; }).join("") + "</section>" +
		// Bauabschnitte
		'<section class="abschnitt">' +
			'<div class="abschnitt-kopf"><h2>Bauabschnitte</h2><a class="knopf knopf-klein knopf-umrandet" href="netzausbau.html?id=bauabschnitte">Alle Bauabschnitte</a></div>' +
			'<div class="projekt-raster">' + abschnitte.map(bauabschnittKachel).join("") + "</div>" +
		"</section>" +
		// Bautagebuch
		'<section class="abschnitt">' +
			'<div class="abschnitt-kopf"><h2>Neu im Bautagebuch</h2><a class="knopf knopf-klein knopf-umrandet" href="netzausbau.html?id=bautagebuch">Ganzes Bautagebuch</a></div>' +
			'<div class="projekt-raster">' + daten.beitraege.slice(0, 6).map(bautagebuchKarte).join("") + "</div>" +
		"</section>" +
		// Das Projekt
		'<section class="abschnitt">' +
			"<h2 class=\"abschnitt-titel\">Das Projekt</h2>" +
			'<ul class="pfeil-liste netzausbau-projektliste">' + projekt.map(function (seite) {
				return '<li><a href="netzausbau.html?id=' + seite.kurzname + '"><span>' + sichererText(seite.titel) + "</span>" + symbol("pfeil") + "</a></li>";
			}).join("") + "</ul>" +
		"</section>";

	// © unten rechts am großen Bild (bausteine.js Abschnitt 6).
	const bild = bereich.querySelector("#netzausbau-buehnenbild");
	if (bild) {
		setzeBildquelle(bereich.querySelector(".netzausbau-buehne"), bild);
	}
}


/* ---------------------------------------------------------------------
   4. EINE SEITE
   Links der Text, rechts die anderen Seiten desselben Bereichs.
   --------------------------------------------------------------------- */
function zeigeSeite(daten, seite, bereich) {
	const reiter = bereichVon(seite.kurzname);
	const reiterInfo = NETZAUSBAU_BEREICHE.find(function (eintrag) { return eintrag.kennung === reiter; });
	if (reiterInfo && reiterInfo.kennung !== seite.kurzname) {
		ergaenzeBrotkrumen([{ name: reiterInfo.name, adresse: "netzausbau.html?id=" + reiterInfo.kennung }]);
	}
	ergaenzeBrotkrumen([{ name: seite.titel }]);

	// Andere Seiten desselben Bereichs (für die Spalte rechts).
	const geschwister = reiter === "bauabschnitte"
		? ["bauabschnitte"].concat(BAUABSCHNITTE)
		: (reiterInfo && reiterInfo.seiten) || [];
	const andere = geschwister.map(function (kurzname) { return daten.seiten[kurzname]; }).filter(Boolean);

	// Seite „Bauabschnitte“: zuerst die Kacheln, dann der ausführliche Text.
	const kacheln = seite.kurzname === "bauabschnitte"
		? '<div class="projekt-raster netzausbau-kacheln">' + BAUABSCHNITTE.map(function (kurzname) { return daten.seiten[kurzname]; }).filter(Boolean).map(bauabschnittKachel).join("") + "</div>"
		: "";
	// Bauabschnitt: Stand als Schild unter dem Titel.
	const stand = seite.stand
		? '<p class="bauabschnitt-stand' + (/im bau/i.test(seite.stand) ? " im-bau" : "") + '">' + symbol(/im bau/i.test(seite.stand) ? "warnung" : "haken") + sichererText(seite.stand) + "</p>"
		: "";
	// Passende Bautagebuch-Einträge: Titel oder Text nennen den Abschnitt („BA 4“, „Bauabschnitt 4“).
	const nummer = (seite.kurzname.match(/^(?:faq-)?ba-(\d+a?)/) || [])[1];
	const passende = nummer ? daten.beitraege.filter(function (beitrag) {
		return new RegExp("(BA|Bauabschnitt)\\s*" + nummer + "(?![\\da-z])", "i").test(beitrag.titel + " " + beitrag.auszug);
	}).slice(0, 5) : [];

	bereich.innerHTML =
		'<div class="netzausbau-spalten">' +
			'<article class="netzausbau-artikel">' +
				'<h1 class="artikel-titel">' + sichererText(seite.titel) + "</h1>" + stand + kacheln +
				'<div class="uebernommener-text" id="netzausbau-text"></div>' +
			"</article>" +
			'<aside class="netzausbau-seitenleiste">' +
				(andere.length > 1 ? '<div class="netzausbau-kasten"><h3>' + sichererText(reiterInfo ? reiterInfo.name : "Mehr") + '</h3><ul class="pfeil-liste">' + andere.map(function (andereSeite) {
					return '<li><a href="netzausbau.html?id=' + andereSeite.kurzname + '"' + (andereSeite.kurzname === seite.kurzname ? ' aria-current="page"' : "") + "><span>" +
						sichererText(andereSeite.ueberschrift || andereSeite.titel) + "</span>" + symbol("pfeil") + "</a></li>";
				}).join("") + "</ul></div>" : "") +
				(passende.length ? '<div class="netzausbau-kasten"><h3>Aus dem Bautagebuch</h3><ul class="pfeil-liste">' + passende.map(function (beitrag) {
					return '<li><a href="netzausbau.html?beitrag=' + beitrag.kurzname + '"><span>' + sichererText(beitrag.titel) + "<small>" + datumKurz(beitrag.datum + "T12:00:00") + "</small></span>" + symbol("pfeil") + "</a></li>";
				}).join("") + "</ul></div>" : "") +
				'<div class="netzausbau-kasten"><h3>Fragen zur Baustelle?</h3><ul class="kontakt-liste kontakt-liste-eng">' +
					'<li><a href="tel:+498005481245"><span class="kontakt-symbol">' + symbol("telefon") + "</span><span><small>Kundenservice (kostenlos)</small>0800 548 1245</span></a></li>" +
					'<li><a href="mailto:info@mvbnet.de"><span class="kontakt-symbol">' + symbol("brief") + "</span><span><small>E-Mail</small>info@mvbnet.de</span></a></li>" +
				"</ul></div>" +
			"</aside>" +
		"</div>";

	const text = bereich.querySelector("#netzausbau-text");
	if (seite.html.trim()) {
		zeigeText(text, seite.html);
	}
	bereiteMedienVor(bereich.querySelector(".netzausbau-kacheln") || document.createElement("div"));
}


/* ---------------------------------------------------------------------
   5. BAUTAGEBUCH (alle Einträge)
   Suchfeld + Jahres-Knöpfe, 12 Einträge auf einmal, „Mehr anzeigen“.
   --------------------------------------------------------------------- */
function zeigeBautagebuch(daten, bereich) {
	ergaenzeBrotkrumen([{ name: "Bautagebuch" }]);
	const jahre = Array.from(new Set(daten.beitraege.map(function (beitrag) { return beitrag.datum.slice(0, 4); })));
	let jahr = "";
	let suche = "";
	let anzahl = 12;

	bereich.innerHTML =
		'<h1 class="artikel-titel">Bautagebuch</h1>' +
		'<p class="abschnitt-text">Was passiert gerade auf den Baustellen der 2. Nord-Süd-Verbindung? Hier steht es – mit Bildern und Videos. ' + daten.beitraege.length + " Einträge.</p>" +
		'<div class="bautagebuch-filter">' +
			'<input class="feld-eingabe bautagebuch-suche" id="bautagebuch-suche" type="search" placeholder="Im Bautagebuch suchen, z. B. Milchweg" autocomplete="off" aria-label="Im Bautagebuch suchen">' +
			'<div class="auswahl-knoepfe" id="bautagebuch-jahre"><button class="auswahl-knopf aktiv" type="button" data-jahr="">Alle</button>' +
				jahre.map(function (eintrag) { return '<button class="auswahl-knopf" type="button" data-jahr="' + eintrag + '">' + eintrag + "</button>"; }).join("") +
			"</div>" +
		"</div>" +
		'<div class="projekt-raster" id="bautagebuch-liste"></div>' +
		'<div class="artikel-ende" id="bautagebuch-mehr-bereich"><button class="knopf knopf-umrandet" type="button" id="bautagebuch-mehr">Mehr anzeigen</button></div>';

	function zeichne() {
		const gesucht = suchform(suche);
		const liste = daten.beitraege.filter(function (beitrag) {
			return (!jahr || beitrag.datum.startsWith(jahr)) && (!gesucht || suchform(beitrag.titel + " " + beitrag.auszug).includes(gesucht));
		});
		document.querySelector("#bautagebuch-liste").innerHTML = liste.slice(0, anzahl).map(bautagebuchKarte).join("") ||
			'<p class="leer-hinweis">Dazu gibt es keinen Eintrag.</p>';
		document.querySelector("#bautagebuch-mehr-bereich").hidden = liste.length <= anzahl;
	}

	document.querySelector("#bautagebuch-suche").addEventListener("input", verzoegert(function (ereignis) {
		suche = ereignis.target.value;
		anzahl = 12;
		zeichne();
	}, 200));
	document.querySelector("#bautagebuch-jahre").addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest(".auswahl-knopf");
		if (!knopf) {
			return;
		}
		jahr = knopf.dataset.jahr;
		anzahl = 12;
		document.querySelectorAll("#bautagebuch-jahre .auswahl-knopf").forEach(function (andererKnopf) {
			andererKnopf.classList.toggle("aktiv", andererKnopf === knopf);
		});
		zeichne();
	});
	document.querySelector("#bautagebuch-mehr").addEventListener("click", function () {
		anzahl += 12;
		zeichne();
	});
	zeichne();
}


/* ---------------------------------------------------------------------
   6. EIN BAUTAGEBUCH-EINTRAG
   Datum, Titel, Text – unten „Älter“ / „Neuer“.
   --------------------------------------------------------------------- */
function zeigeBeitrag(daten, beitrag, bereich) {
	ergaenzeBrotkrumen([{ name: "Bautagebuch", adresse: "netzausbau.html?id=bautagebuch" }, { name: beitrag.titel }]);
	const stelle = daten.beitraege.indexOf(beitrag);
	const neuer = daten.beitraege[stelle - 1];
	const aelter = daten.beitraege[stelle + 1];

	bereich.innerHTML =
		'<article class="lese-breite netzausbau-beitrag">' +
			'<p class="neuigkeit-datum">Bautagebuch · ' + datumLang(beitrag.datum + "T12:00:00") + "</p>" +
			'<h1 class="artikel-titel">' + sichererText(beitrag.titel) + "</h1>" +
			'<div class="uebernommener-text" id="netzausbau-text"></div>' +
			'<div class="artikel-ende">' +
				(aelter ? '<a class="knopf knopf-umrandet" href="netzausbau.html?beitrag=' + aelter.kurzname + '">' + symbol("pfeilLinks") + "Älterer Eintrag</a>" : "") +
				(neuer ? '<a class="knopf knopf-umrandet" href="netzausbau.html?beitrag=' + neuer.kurzname + '">Neuerer Eintrag' + symbol("pfeil") + "</a>" : "") +
				'<a class="knopf" href="netzausbau.html?id=bautagebuch">Ganzes Bautagebuch</a>' +
			"</div>" +
		"</article>";
	zeigeText(bereich.querySelector("#netzausbau-text"), beitrag.html);
}


/* ---------------------------------------------------------------------
   7. START
   --------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", async function () {
	const bereich = document.querySelector("#netzausbau");
	const daten = await ladeJson("data/netzausbau.json", 20000).catch(function () { return null; });
	if (!daten) {
		zeichneReiter("start");
		bereich.innerHTML = '<p class="leer-hinweis">Die Inhalte zum Netzausbau konnten gerade nicht geladen werden.</p>';
		return;
	}

	const kennung = leseAusAdresse("id");
	const beitragsName = leseAusAdresse("beitrag");

	// Ein Bautagebuch-Eintrag
	if (beitragsName) {
		const beitrag = daten.beitraege.find(function (eintrag) { return eintrag.kurzname === beitragsName; });
		zeichneReiter("bautagebuch");
		if (beitrag) {
			document.title = beitrag.titel + " – Netzausbau – MVB";
			zeigeBeitrag(daten, beitrag, bereich);
			return;
		}
	}
	// Alle Bautagebuch-Einträge
	if (kennung === "bautagebuch") {
		document.title = "Bautagebuch – Netzausbau – MVB";
		zeichneReiter("bautagebuch");
		zeigeBautagebuch(daten, bereich);
		return;
	}
	// Eine Seite
	if (kennung && kennung !== "start") {
		const seite = daten.seiten[kennung];
		zeichneReiter(bereichVon(kennung));
		if (seite) {
			document.title = seite.titel + " – Netzausbau – MVB";
			zeigeSeite(daten, seite, bereich);
			return;
		}
	}
	// Nicht gefunden → Hinweis; ohne Angabe → Übersicht.
	if (kennung && kennung !== "start" || beitragsName) {
		bereich.innerHTML = '<p class="leer-hinweis">Diese Seite gibt es nicht (mehr).</p><p><a class="knopf" href="netzausbau.html">Zur Übersicht</a></p>';
		return;
	}
	zeichneReiter("start");
	zeigeUebersicht(daten, bereich);
});
