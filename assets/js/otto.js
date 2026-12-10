/* =====================================================================
   otto.js – OTTO, DER DIGITALE ASSISTENT DER MVB
   Wird auf jeder Seite nach bausteine.js geladen. Der grüne Sprechblasen-Knopf
   unten rechts (#hilfe-knopf) öffnet das Chat-Fenster.

   SO ARBEITET OTTO
     Otto läuft komplett im Browser. Er erkennt, was gefragt wird (Abschnitt 5),
     und antwortet mit ECHTEN Daten dieser Webseite: Live-Abfahrten, Verbindungen,
     Störungen, Pünktlichkeit, Fahrpreise, Verkaufsstellen und alle MVB-Seiten.

   LEGENDE
     1. Gespräch merken (bleibt beim Seitenwechsel erhalten)
     2. Fenster öffnen und schließen
     3. Nachrichten anzeigen (Otto Buchstabe für Buchstabe, Kunde in einer Box)
     4. Begrüßung und Einwilligung (Ja / Nein / Datenschutzerklärung)
     5. Verstehen: Was möchte die Person?
     6. Antworten mit echten Daten
     7. Klicks und Eingabe
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. GESPRÄCH MERKEN
   sessionStorage gilt nur, solange der Browser-Tab offen ist – wechselt man
   die Seite, geht das Gespräch weiter. Die Einwilligung (Ja/Nein) merkt sich
   der Browser dauerhaft (speichere/lade aus grundlagen.js).
   --------------------------------------------------------------------- */
const OTTO_SPEICHER = "otto-gespraech";

// Das Gespräch: offen (Fenster sichtbar?) und alle Nachrichten.
// Eine Nachricht: { von: "otto" | "kunde", text: "…", zusatz: "<html>" }
let ottoGespraech = { offen: false, nachrichten: [] };
let ottoVorschlaege = [];   // Vorschlags-Knöpfe unter der letzten Antwort
let ottoBeschaeftigt = false;

function ladeOttoGespraech() {
	try {
		const gespeichert = JSON.parse(sessionStorage.getItem(OTTO_SPEICHER) || "null");
		if (gespeichert && Array.isArray(gespeichert.nachrichten)) {
			ottoGespraech = gespeichert;
			ottoVorschlaege = gespeichert.vorschlaege || [];
		}
	} catch (fehler) {
		// Privater Modus o. Ä.: dann eben ohne Gedächtnis.
	}
}

function speichereOttoGespraech() {
	try {
		ottoGespraech.vorschlaege = ottoVorschlaege;
		// Nur die letzten 40 Nachrichten behalten.
		ottoGespraech.nachrichten = ottoGespraech.nachrichten.slice(-40);
		sessionStorage.setItem(OTTO_SPEICHER, JSON.stringify(ottoGespraech));
	} catch (fehler) {
		// nichts zu tun
	}
}

// Hat die Person der Auswertung zugestimmt? "ja", "nein" oder null (noch nicht gefragt).
function ottoEinwilligung() {
	return lade("otto-einwilligung", null);
}

// Mit Einwilligung: Frage und erkannte Absicht für die Verbesserung von Otto vormerken.
// (Liegt im Browser bereit, bis eine Auswertung sie abholt – ohne Einwilligung wird nichts gemerkt.)
function merkeFuerAuswertung(frage, absicht) {
	if (ottoEinwilligung() !== "ja") {
		return;
	}
	const liste = lade("otto-auswertung", []);
	liste.push({ zeitpunkt: new Date().toISOString(), seite: location.pathname.split("/").pop() || "index.html", frage: frage, absicht: absicht });
	speichere("otto-auswertung", liste.slice(-200));
}


/* ---------------------------------------------------------------------
   2. FENSTER ÖFFNEN UND SCHLIESSEN
   Das Fenster liegt unten rechts über der Seite (auf dem Handy über dem
   ganzen Bildschirm). Die Seite dahinter bleibt benutzbar.
   --------------------------------------------------------------------- */
function baueOttoFenster() {
	const fenster = document.createElement("section");
	fenster.className = "otto-fenster";
	fenster.id = "otto";
	fenster.setAttribute("role", "dialog");
	fenster.setAttribute("aria-label", "OTTO – digitaler Assistent der MVB");
	fenster.hidden = true;
	fenster.innerHTML =
		// Kopf: Bild von Otto, Name, Unterzeile, Knöpfe
		'<header class="otto-kopf">' +
			'<span class="otto-bild" aria-hidden="true">' + symbol("funkeln") + "</span>" +
			'<div class="otto-name"><strong>OTTO</strong><span>Digitaler Assistent der MVB</span></div>' +
			'<button class="symbol-knopf" type="button" data-otto="neu" aria-label="Neues Gespräch" title="Neues Gespräch">' + symbol("neuLaden") + "</button>" +
			'<button class="symbol-knopf" type="button" data-otto="schliessen" aria-label="Schließen">' + symbol("schliessen") + "</button>" +
		"</header>" +
		// Verlauf: hier erscheinen die Nachrichten. aria-live liest neue Nachrichten vor.
		'<div class="otto-verlauf" aria-live="polite"></div>' +
		// Vorschläge (Knöpfe) über dem Eingabefeld
		'<div class="otto-vorschlaege"></div>' +
		// Eingabe
		'<form class="otto-eingabe" autocomplete="off">' +
			'<input class="feld-eingabe" type="text" placeholder="Frag OTTO …" aria-label="Nachricht an OTTO" maxlength="300">' +
			'<button class="knopf knopf-gruen" type="submit" aria-label="Senden">' + symbol("senden") + "</button>" +
		"</form>";
	document.body.appendChild(fenster);
	return fenster;
}

function ottoFenster() {
	return document.querySelector("#otto") || baueOttoFenster();
}

function oeffneOtto() {
	const fenster = ottoFenster();
	fenster.hidden = false;
	document.body.classList.add("otto-offen");
	ottoGespraech.offen = true;
	speichereOttoGespraech();
	// Neues Gespräch: Otto stellt sich vor.
	if (!ottoGespraech.nachrichten.length) {
		begruessung();
	} else if (!fenster.querySelector(".otto-verlauf").children.length) {
		// Gespräch von der letzten Seite wieder anzeigen (ohne Animation).
		ottoGespraech.nachrichten.forEach(function (nachricht) { zeigeNachricht(nachricht, false); });
		zeigeVorschlaege();
		sperreEingabe(ottoEinwilligung() === null);
	}
	setTimeout(function () {
		const eingabe = fenster.querySelector(".otto-eingabe input");
		if (!eingabe.disabled) {
			eingabe.focus();
		}
	}, 50);
	scrolleNachUnten();
}

function schliesseOtto() {
	const fenster = document.querySelector("#otto");
	if (fenster) {
		fenster.hidden = true;
	}
	document.body.classList.remove("otto-offen");
	ottoGespraech.offen = false;
	speichereOttoGespraech();
	const knopf = document.querySelector("#hilfe-knopf");
	if (knopf) {
		knopf.focus();
	}
}

function neuesGespraech() {
	ottoGespraech = { offen: true, nachrichten: [] };
	ottoVorschlaege = [];
	ottoFenster().querySelector(".otto-verlauf").innerHTML = "";
	zeigeVorschlaege();
	speichereOttoGespraech();
	begruessung();
}


/* ---------------------------------------------------------------------
   3. NACHRICHTEN ANZEIGEN
   Otto: Text erscheint Buchstabe für Buchstabe (jeder Buchstabe blendet schnell
   von unsichtbar auf sichtbar ein, einer nach dem anderen). Danach erscheint
   der Zusatz (Listen, Knöpfe …).
   Kunde: der Text in einer Box mit leichten Rundungen (4px).
   --------------------------------------------------------------------- */
function scrolleNachUnten() {
	const verlauf = document.querySelector("#otto .otto-verlauf");
	if (verlauf) {
		verlauf.scrollTop = verlauf.scrollHeight;
	}
}

// Wartet die angegebene Zeit (für „await warte(300)“).
function warte(millisekunden) {
	return new Promise(function (fertig) { setTimeout(fertig, millisekunden); });
}

// Zeigt eine Nachricht. animiert = true: Buchstabe für Buchstabe.
// Gibt ein Promise zurück, das fertig ist, wenn die Animation vorbei ist.
function zeigeNachricht(nachricht, animiert) {
	const verlauf = ottoFenster().querySelector(".otto-verlauf");
	const zeile = document.createElement("div");
	zeile.className = "otto-nachricht von-" + nachricht.von;
	verlauf.appendChild(zeile);

	// Kunde: einfache Box.
	if (nachricht.von === "kunde") {
		zeile.innerHTML = '<div class="otto-kunde-box">' + sichererText(nachricht.text) + "</div>";
		scrolleNachUnten();
		return Promise.resolve();
	}

	// Otto: Text + Zusatz.
	zeile.innerHTML = '<p class="otto-text"></p>' + (nachricht.zusatz ? '<div class="otto-zusatz">' + nachricht.zusatz + "</div>" : "");
	const textElement = zeile.querySelector(".otto-text");
	const zusatz = zeile.querySelector(".otto-zusatz");
	// Ohne Animation (oder im Betriebssystem ist „Bewegung reduzieren“ an): sofort alles zeigen.
	if (!animiert || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		textElement.innerHTML = sichererText(nachricht.text).replace(/\n/g, "<br>");
		if (zusatz) {
			zusatz.classList.add("sichtbar");
		}
		scrolleNachUnten();
		return Promise.resolve();
	}
	// Jeden Buchstaben in ein eigenes <span> mit Verzögerung packen.
	const buchstaben = Array.from(nachricht.text);
	// Lange Texte etwas schneller, damit niemand warten muss (höchstens ca. 2,5 Sekunden).
	const abstand = Math.min(16, 2500 / Math.max(1, buchstaben.length));
	textElement.innerHTML = buchstaben.map(function (zeichen, stelle) {
		if (zeichen === "\n") {
			return "<br>";
		}
		// style="animation-delay" verschiebt den Start jedes Buchstabens (style.css Abschnitt 27).
		return '<span class="otto-buchstabe" style="animation-delay:' + Math.round(stelle * abstand) + 'ms">' + sichererText(zeichen) + "</span>";
	}).join("");
	scrolleNachUnten();
	// Während der Animation mitscrollen.
	const scrollen = setInterval(scrolleNachUnten, 120);
	const dauer = buchstaben.length * abstand + 180;
	return warte(dauer).then(function () {
		clearInterval(scrollen);
		// Aufräumen: die vielen <span> durch normalen Text ersetzen.
		textElement.innerHTML = sichererText(nachricht.text).replace(/\n/g, "<br>");
		if (zusatz) {
			zusatz.classList.add("sichtbar");
		}
		scrolleNachUnten();
	});
}

// Otto sagt etwas (mit Animation) und merkt es sich.
async function ottoSagt(text, zusatz) {
	const nachricht = { von: "otto", text: text, zusatz: zusatz || "" };
	ottoGespraech.nachrichten.push(nachricht);
	speichereOttoGespraech();
	await zeigeNachricht(nachricht, true);
}

// Die Person schreibt etwas.
function kundeSagt(text) {
	const nachricht = { von: "kunde", text: text };
	ottoGespraech.nachrichten.push(nachricht);
	speichereOttoGespraech();
	zeigeNachricht(nachricht, false);
}

// „Otto schreibt …“ (drei hüpfende Punkte), solange eine Antwort lädt.
function zeigeSchreibt() {
	const verlauf = ottoFenster().querySelector(".otto-verlauf");
	const punkte = document.createElement("div");
	punkte.className = "otto-nachricht von-otto otto-schreibt";
	punkte.innerHTML = '<span></span><span></span><span></span><span class="nur-fuer-bildschirmleser">OTTO schreibt …</span>';
	verlauf.appendChild(punkte);
	scrolleNachUnten();
	return function entferne() { punkte.remove(); };
}

// Vorschläge unter dem Verlauf: [{ text: "Aktuelle Störungen" }] – Klick schickt den Text als Frage.
function setzeVorschlaege(liste) {
	ottoVorschlaege = liste || [];
	speichereOttoGespraech();
	zeigeVorschlaege();
}

function zeigeVorschlaege() {
	const bereich = ottoFenster().querySelector(".otto-vorschlaege");
	bereich.innerHTML = ottoVorschlaege.map(function (vorschlag) {
		return '<button class="knopf knopf-klein" type="button" data-frage="' + sichererText(vorschlag) + '">' + sichererText(vorschlag) + "</button>";
	}).join("");
	bereich.hidden = !ottoVorschlaege.length;
}

// Eingabefeld sperren, solange Otto auf Ja/Nein wartet.
function sperreEingabe(gesperrt) {
	const formular = ottoFenster().querySelector(".otto-eingabe");
	formular.querySelector("input").disabled = gesperrt;
	formular.querySelector("button").disabled = gesperrt;
	formular.querySelector("input").placeholder = gesperrt ? "Bitte zuerst oben auswählen" : "Frag OTTO …";
}

// Bausteine für Antworten (HTML-Text, der in „zusatz“ landet):
// Knopf-Reihe – knoepfe = [{ text, adresse | frage | aktion, art: "gruen" | "umrandet" }]
function ottoKnoepfe(knoepfe) {
	return '<div class="otto-knoepfe">' + knoepfe.map(function (knopf) {
		const klasse = "knopf knopf-klein" + (knopf.art ? " knopf-" + knopf.art : "");
		if (knopf.adresse) {
			return '<a class="' + klasse + '" href="' + sichererText(knopf.adresse) + '">' + sichererText(knopf.text) + "</a>";
		}
		return '<button class="' + klasse + '" type="button"' +
			(knopf.frage ? ' data-frage="' + sichererText(knopf.frage) + '"' : "") +
			(knopf.aktion ? ' data-aktion="' + sichererText(knopf.aktion) + '"' : "") + ">" + sichererText(knopf.text) + "</button>";
	}).join("") + "</div>";
}

// Liste mit ganzen Zeilen (wie die Pfeil-Liste) – zeilen = [{ html, adresse | fahrt }]
function ottoListe(zeilen) {
	return '<ul class="otto-liste">' + zeilen.map(function (zeile) {
		if (zeile.fahrt) {
			// Klick zeigt den Fahrtverlauf (bausteine.js Abschnitt 4).
			return '<li><button type="button" data-fahrt="' + sichererText(JSON.stringify(zeile.fahrt)) + '">' + zeile.html + "</button></li>";
		}
		return '<li><a href="' + sichererText(zeile.adresse) + '">' + zeile.html + symbol("pfeil") + "</a></li>";
	}).join("") + "</ul>";
}

const OTTO_STANDARD_VORSCHLAEGE = [
	"Abfahrten am Hasselbachplatz",
	"Von Hauptbahnhof nach Universität",
	"Aktuelle Störungen",
	"Was kostet eine Einzelfahrt?",
	"Wo kaufe ich Fahrkarten?",
	"Kontakt zum Kundenservice"
];


/* ---------------------------------------------------------------------
   4. BEGRÜSSUNG UND EINWILLIGUNG
   --------------------------------------------------------------------- */
async function begruessung() {
	setzeVorschlaege([]);
	sperreEingabe(true);
	await ottoSagt("Hallo, ich bin OTTO – der digitale Assistent der MVB.\nIch helfe dir bei Verbindungen, Live-Abfahrten, Störungen, Fahrpreisen und allen Fragen rund um Bus und Straßenbahn in Magdeburg.");
	if (ottoEinwilligung() === null) {
		await frageEinwilligung();
		return;
	}
	sperreEingabe(false);
	await ottoSagt("Was kann ich für dich tun?");
	setzeVorschlaege(OTTO_STANDARD_VORSCHLAEGE);
}

async function frageEinwilligung() {
	sperreEingabe(true);
	await ottoSagt(
		"Bevor es losgeht: Dürfen wir die Inhalte dieses Chats auswerten, um OTTO zu verbessern? Fragen kannst du mich in beiden Fällen alles.",
		ottoKnoepfe([
			{ text: "Ja", aktion: "einwilligung-ja", art: "gruen" },
			{ text: "Nein", aktion: "einwilligung-nein" },
			{ text: "Datenschutzerklärung", adresse: "seite.html?id=datenschutzbestimmungen", art: "umrandet" }
		])
	);
}

async function beantworteEinwilligung(ja) {
	// Die Ja/Nein-Knöpfe der Frage abschalten (man kann nur einmal antworten).
	ottoFenster().querySelectorAll("[data-aktion^='einwilligung']").forEach(function (knopf) { knopf.disabled = true; });
	speichere("otto-einwilligung", ja ? "ja" : "nein");
	kundeSagt(ja ? "Ja" : "Nein");
	sperreEingabe(false);
	await ottoSagt(ja
		? "Danke! Das hilft uns, OTTO besser zu machen. Was kann ich für dich tun?"
		: "Alles klar, dieser Chat wird nicht ausgewertet. Was kann ich für dich tun?");
	setzeVorschlaege(OTTO_STANDARD_VORSCHLAEGE);
	ottoFenster().querySelector(".otto-eingabe input").focus();
}


/* ---------------------------------------------------------------------
   5. VERSTEHEN: WAS MÖCHTE DIE PERSON?
   Die Frage wird vereinfacht (suchform: klein, ohne Umlaute) und mit
   Stichwörtern verglichen. Die erste passende Absicht gewinnt.
   --------------------------------------------------------------------- */
const OTTO_ABSICHTEN = [
	["gruss", /^(hallo|hi|hey|moin|servus|guten (tag|morgen|abend)|tag)\b/],
	["dank", /\b(danke|dankeschon|vielen dank|super danke|top)\b/],
	["wer", /\b(wer bist du|was kannst du|wie funktionierst du|hilfe|was bist du)\b/],
	["datenschutz", /\b(datenschutz|einwilligung|meine daten|auswerten|auswertung)\b/],
	["verbindung", /\bvon .+ (nach|zum|zur|zu|bis) |\bwie komme ich|\bverbindung|\broute\b/],
	["puenktlichkeit", /\bpunktlich/],
	["stoerung", /\b(stor\w*|baustell\w*|umleitung\w*|sperrung\w*|ersatzverkehr|schienenersatz|ausfall\w*|fallt aus|bauarbeiten)\b/],
	["abfahrt", /\b(abfahrt\w*|abfahrtszeit\w*|wann fahrt|wann kommt|nachste (bahn|bus|strassenbahn|tram)|fahrt .* ab\b|live)\b/],
	["fund", /\b(verloren|fundsache\w*|fundburo|liegen ?gelassen|vergessen)\b/],
	["verkauf", /\b(verkaufsstelle\w*|kundenzentrum|wo (kaufe|bekomme|gibt es)|automat\w*|hauschen)\b/],
	["preis", /\b(preis\w*|kost\w*|ticket\w*|fahrkarte\w*|fahrschein\w*|tarif\w*|einzelfahrt|einzelkarte|tageskarte|24 ?stunden|monatskarte|abo\w*|kurzstrecke|sozialticket|schulerticket|deutschlandticket|d ticket|euro)\b/],
	["kontakt", /\b(kontakt\w*|telefon\w*|anrufen|hotline|e ?mail|mail|erreiche\w*|beschwerde\w*|kundenservice|service ?team)\b/],
	["barrierefrei", /\b(barriere\w*|rollstuhl|rollator|kinderwagen|mobilitatshelfer|stufenlos|aufzug)\b/],
	["karriere", /\b(job\w*|stellen\w*|bewerb\w*|ausbildung|karriere|arbeiten bei|praktikum)\b/],
	["nacht", /\b(nacht\w*|nachtfalter)\b/],
	["fahrrad", /\b(fahrrad\w*|rad mitnehmen|e ?scooter|tretroller|hund\w*)\b/],
	["zukunft", /\b(zukunft\w*|projekt\w*|flexity|neue (bahn|strassenbahn)\w*|ausbau)\b/],
	["linie", /\b(linie|strassenbahn|tram|bus|nachtlinie) ?n?\d{1,3}\b/]
];

function erkenneAbsicht(text) {
	const einfach = suchform(text);
	const treffer = OTTO_ABSICHTEN.find(function (absicht) { return absicht[1].test(einfach); });
	return treffer ? treffer[0] : "suche";
}

// Findet die Haltestelle, deren Name am längsten im Text vorkommt („Abfahrten Alter Markt“ → Alter Markt).
function haltestelleImText(text) {
	if (!liniennetz) {
		return null;
	}
	const einfach = " " + suchform(text) + " ";
	let beste = null;
	Object.entries(liniennetz.haltestellen).forEach(function ([id, daten]) {
		const name = suchform(grundname(daten.name));
		if (name.length < 4 || !einfach.includes(" " + name + " ")) {
			return;
		}
		if (!beste || name.length > beste.laenge) {
			beste = { laenge: name.length, ort: haltestellenOrt(id) };
		}
	});
	if (beste) {
		return beste.ort;
	}
	// Sonst: Wörter nach „am/an der/ab/in/für“ als Suchtext nehmen.
	const rest = suchform(text).match(/\b(?:am|an der|an|ab|in der|in|fur|von|bei|haltestelle)\s+(.+)$/);
	if (rest) {
		const gefunden = sucheHaltestellen(rest[1], 1)[0];
		if (gefunden) {
			return haltestellenOrt(gefunden.id);
		}
	}
	return null;
}

// Haltestelle als „Ort“ (so, wie ihn die Verbindungssuche und die Abfahrten erwarten).
function haltestellenOrt(id) {
	const daten = haltestelle(id);
	return { id: id, name: daten.name, breitengrad: daten.breitengrad, laengengrad: daten.laengengrad, haltepunkt: daten.haltepunkt, art: "haltestelle" };
}

// Findet einen Ort für Start oder Ziel: zuerst im Liniennetz, sonst per Adress-Suche.
async function findeOrt(text) {
	const sauber = String(text || "").replace(/[?.!,]+$/g, "").replace(/^(der|die|dem|den|zum|zur)\s+/i, "").trim();
	if (!sauber) {
		return null;
	}
	const haltestellen = sucheHaltestellen(sauber, 1);
	if (haltestellen.length) {
		return haltestellenOrt(haltestellen[0].id);
	}
	const orte = await sucheOrte(sauber);
	return orte[0] || null;
}

// Linie im Text finden („Linie 4“, „Bus 52“, „N3“).
function linieImText(text) {
	const treffer = suchform(text).match(/\b(?:linie|strassenbahn|tram|bus|nachtlinie)?\s*(n?\d{1,3})\b/);
	if (!treffer || !liniennetz) {
		return null;
	}
	const nummer = treffer[1].toUpperCase();
	return liniennetz.linien.find(function (linie) { return String(linie.nummer).toUpperCase() === nummer; }) || null;
}


/* ---------------------------------------------------------------------
   6. ANTWORTEN MIT ECHTEN DATEN
   Jede Antwort-Funktion bekommt die Frage und sagt etwas mit ottoSagt.
   --------------------------------------------------------------------- */
async function beantworte(frage) {
	ottoBeschaeftigt = true;
	setzeVorschlaege([]);
	const absicht = erkenneAbsicht(frage);
	merkeFuerAuswertung(frage, absicht);
	const entferneSchreibt = zeigeSchreibt();
	let antwort = null;
	try {
		await ladeLiniennetz();
		antwort = await (OTTO_ANTWORTEN[absicht] || OTTO_ANTWORTEN.suche)(frage);
	} catch (fehler) {
		antwort = { text: "Da ist gerade etwas schiefgelaufen – die Daten sind im Moment nicht erreichbar. Versuch es bitte gleich noch einmal.", vorschlaege: OTTO_STANDARD_VORSCHLAEGE };
	}
	// Kurz „schreiben“ lassen, damit es natürlich wirkt.
	await warte(350);
	entferneSchreibt();
	await ottoSagt(antwort.text, antwort.zusatz);
	setzeVorschlaege(antwort.vorschlaege || OTTO_STANDARD_VORSCHLAEGE.slice(0, 4));
	ottoBeschaeftigt = false;
}

const OTTO_ANTWORTEN = {

	gruss: async function () {
		return { text: "Hallo! Schön, dass du da bist. Frag mich einfach – zum Beispiel nach der nächsten Bahn an deiner Haltestelle." };
	},

	dank: async function () {
		return { text: "Gern geschehen! Gute Fahrt mit der MVB. Kann ich sonst noch etwas für dich tun?" };
	},

	wer: async function () {
		return {
			text: "Ich bin OTTO, der digitale Assistent der MVB. Das kann ich für dich tun:",
			zusatz: '<ul class="otto-punkte">' +
				"<li>Live-Abfahrten an jeder Haltestelle</li>" +
				"<li>Verbindungen von A nach B</li>" +
				"<li>Aktuelle Störungen, Baustellen und die Pünktlichkeit</li>" +
				"<li>Fahrpreise, Verkaufsstellen und Abos</li>" +
				"<li>Kontakt, Fundsachen, Barrierefreiheit, Jobs und mehr</li></ul>"
		};
	},

	datenschutz: async function () {
		const stand = ottoEinwilligung();
		return {
			text: stand === "ja"
				? "Du hast zugestimmt, dass dieser Chat ausgewertet werden darf, um OTTO zu verbessern. Das kannst du jederzeit ändern."
				: "Du hast nicht zugestimmt – dieser Chat wird nicht ausgewertet. Das kannst du jederzeit ändern.",
			zusatz: ottoKnoepfe([
				stand === "ja" ? { text: "Zustimmung zurückziehen", aktion: "einwilligung-nein" } : { text: "Doch zustimmen", aktion: "einwilligung-ja", art: "gruen" },
				{ text: "Datenschutzerklärung", adresse: "seite.html?id=datenschutzbestimmungen", art: "umrandet" }
			])
		};
	},

	abfahrt: async function (frage) {
		const ort = haltestelleImText(frage);
		if (!ort) {
			return {
				text: "Für welche Haltestelle möchtest du die Abfahrten sehen? Schreib zum Beispiel „Abfahrten Alter Markt“.",
				vorschlaege: ["Abfahrten Hauptbahnhof", "Abfahrten Hasselbachplatz", "Abfahrten Universität", "Abfahrten Opernhaus"]
			};
		}
		const ergebnis = await ladeAbfahrten(ort);
		const naechste = ergebnis.liste
			.filter(function (abfahrt) { return new Date(abfahrt.zeit).getTime() > Date.now() - 60000; })
			.sort(function (erste, zweite) { return new Date(erste.zeit) - new Date(zweite.zeit); })
			.slice(0, 6);
		const name = grundname(ort.name);
		if (!naechste.length) {
			return { text: "An der Haltestelle " + name + " fährt in den nächsten 90 Minuten nichts mehr ab.", zusatz: ottoKnoepfe([{ text: "Abfahrtstafel öffnen", adresse: "abfahrten.html?haltestelle=" + encodeURIComponent(ort.id) }]) };
		}
		const zeilen = naechste.map(function (abfahrt) {
			const minuten = minutenBis(abfahrt.zeit);
			const wann = abfahrt.faelltAus ? '<span class="otto-ausfall">fällt aus</span>' : minuten <= 0 ? "jetzt" : minuten < 60 ? "in " + minuten + " Min." : uhrzeit(abfahrt.zeit);
			const verspaetung = abfahrt.verspaetungInMinuten > 0 && !abfahrt.faelltAus ? ' <small class="otto-spaet">+' + abfahrt.verspaetungInMinuten + "</small>" : "";
			return {
				html: linienZeichen(abfahrt.linie) + '<span class="otto-zeile-text">' + sichererText(abfahrt.richtung) + "</span>" +
					'<span class="otto-zeile-zeit">' + wann + verspaetung + "</span>",
				fahrt: abfahrt.fahrtId ? { linie: abfahrt.linie, richtung: abfahrt.richtung, fahrtId: abfahrt.fahrtId, fahrtQuelle: abfahrt.fahrtQuelle, abHaltestelle: ort.name } : null
			};
		});
		return {
			text: "Die nächsten Abfahrten an der Haltestelle " + name + ". Tipp auf eine Fahrt, um den ganzen Fahrtverlauf zu sehen.",
			zusatz: '<p class="otto-klein">' + barrierefreiheitsZeichen(ort.name) + sichererText(ergebnis.quelle) + " · Stand " + uhrzeit(new Date()) + " Uhr</p>" +
				ottoListe(zeilen) + ottoKnoepfe([{ text: "Ganze Abfahrtstafel", adresse: "abfahrten.html?haltestelle=" + encodeURIComponent(ort.id) }]),
			vorschlaege: ["Störungen an " + name, "Von " + name + " nach Hauptbahnhof", "Ist " + name + " barrierefrei?"]
		};
	},

	verbindung: async function (frage) {
		// „von A nach B“ herauslösen – den Originaltext nehmen, damit Namen richtig geschrieben bleiben.
		const teile = frage.match(/von\s+(.+?)\s+(?:nach|zum|zur|zu|bis)\s+(.+)$/i);
		if (!teile) {
			return {
				text: "Wohin möchtest du? Schreib mir Start und Ziel, zum Beispiel „von Alter Markt nach Universität“.",
				vorschlaege: ["Von Hauptbahnhof nach Universität", "Von Hasselbachplatz nach Messegelände", "Von Olvenstedt nach Hauptbahnhof"]
			};
		}
		const [start, ziel] = await Promise.all([findeOrt(teile[1]), findeOrt(teile[2])]);
		if (!start || !ziel) {
			return { text: "Ich konnte " + (!start ? "„" + teile[1] + "“" : "„" + teile[2] + "“") + " leider nicht finden. Probier es mit dem Namen einer Haltestelle." };
		}
		const verbindungen = await sucheVerbindungen({ start: start, ziel: ziel });
		// Anfrage merken: Der Knopf „Alle Verbindungen“ öffnet sie auf der Verbindungsseite.
		speichere("letzte-anfrage", { start: start, ziel: ziel, wann: "jetzt", zeit: "" });
		if (!verbindungen.length) {
			return { text: "Für diese Strecke habe ich gerade keine Verbindung gefunden.", zusatz: ottoKnoepfe([{ text: "Auf der Verbindungsseite suchen", adresse: "verbindungen.html?suchen=ja" }]) };
		}
		const zeilen = verbindungen.slice(0, 3).map(function (verbindung) {
			const linien = verbindung.abschnitte.filter(function (abschnitt) { return abschnitt.linie; })
				.map(function (abschnitt) { return linienZeichen(abschnitt.linie); }).join("");
			return {
				html: '<span class="otto-zeile-text"><strong>' + uhrzeit(verbindung.abfahrt) + " – " + uhrzeit(verbindung.ankunft) + " Uhr</strong>" +
					"<small>" + dauerAlsText(verbindung.minuten) + " · " + (verbindung.umstiege ? verbindung.umstiege + (verbindung.umstiege === 1 ? " Umstieg" : " Umstiege") : "ohne Umstieg") + "</small></span>" +
					'<span class="otto-linien">' + linien + "</span>",
				adresse: "verbindungen.html?suchen=ja"
			};
		});
		const beste = verbindungen[0];
		return {
			text: "Von " + grundname(start.name) + " nach " + grundname(ziel.name) + ": Die nächste Verbindung fährt um " + uhrzeit(beste.abfahrt) + " Uhr und ist " + dauerAlsText(beste.minuten) + " unterwegs.",
			zusatz: ottoListe(zeilen) + ottoKnoepfe([{ text: "Alle Verbindungen ansehen", adresse: "verbindungen.html?suchen=ja", art: "gruen" }]),
			vorschlaege: ["Abfahrten " + grundname(start.name), "Was kostet eine Einzelfahrt?", "Aktuelle Störungen"]
		};
	},

	stoerung: async function (frage) {
		const alle = await ladeAlleStoerungen();
		const linie = linieImText(frage);
		const ort = haltestelleImText(frage);
		let liste = alle;
		if (linie) {
			liste = alle.filter(function (stoerung) {
				return (stoerung.linien || []).some(function (andere) { return String(andere.nummer).toUpperCase() === String(linie.nummer).toUpperCase(); });
			});
		} else if (ort) {
			const name = suchform(grundname(ort.name));
			liste = alle.filter(function (stoerung) { return suchform(stoerung.titel + " " + stoerung.text).includes(name); });
		}
		const worum = linie ? "die Linie " + linie.nummer : ort ? "die Haltestelle " + grundname(ort.name) : "";
		if (!liste.length) {
			return { text: worum ? "Für " + worum + " sind gerade keine Störungen oder Baumaßnahmen gemeldet." : "Gerade sind keine Störungen gemeldet. Gute Fahrt!" };
		}
		const zeilen = liste.slice(0, 5).map(function (stoerung) {
			return {
				html: '<span class="otto-zeile-text"><span class="otto-linien">' + linienGruppen(stoerung.linien || []) + "</span>" + sichererText(stoerung.titel) + "</span>",
				adresse: stoerung.kurzname ? "meldung.html?id=" + encodeURIComponent(stoerung.kurzname) : "stoerungen.html"
			};
		});
		return {
			text: (worum ? "Für " + worum + " gibt es " : "Aktuell gibt es ") + liste.length + (liste.length === 1 ? " Meldung" : " Meldungen") + ":",
			zusatz: ottoListe(zeilen) + ottoKnoepfe([{ text: "Alle Störungen auf der Karte", adresse: "stoerungen.html" }]),
			vorschlaege: ["Wie pünktlich ist die MVB gerade?", "Abfahrten am Hasselbachplatz", "Kontakt zum Kundenservice"]
		};
	},

	puenktlichkeit: async function () {
		const ergebnis = await messePuenktlichkeit();
		return {
			text: "Gerade sind " + ergebnis.gesamt + " % der Fahrten im ganzen Netz pünktlich" +
				(ergebnis.strassenbahn !== null ? " – Straßenbahn " + ergebnis.strassenbahn + " %" : "") +
				(ergebnis.bus !== null ? ", Bus " + ergebnis.bus + " %" : "") + ".",
			zusatz: '<p class="otto-klein">' + ergebnis.anzahlFahrten + " Fahrten an den 10 größten Haltestellen · Stand " + uhrzeit(new Date(ergebnis.zeitpunkt)) + " Uhr</p>"
		};
	},

	preis: async function (frage) {
		const einfach = suchform(frage);
		// Gezielte Fragen gezielt beantworten.
		const einzelpreise = [
			[/deutschland ?ticket|d ticket/, "Das Deutschland-Ticket kostet 63,00 € im Monat und gilt deutschlandweit im Regional- und Nahverkehr."],
			[/kurzstrecke/, "Die Kurzstrecke kostet 2,00 € (mit FAIRTIQ 1,80 €) – bis zur 3. Haltestelle, höchstens 30 Minuten."],
			[/sozial/, "Das Sozialticket kostet 19,00 € im Monat – für Inhaber des Stadtpasses bzw. der Otto-City-Card."],
			[/schuler/, "Das Schülerticket Magdeburg ist kostenlos oder kostet 9,00 € im Monat – nur als Chipkarte."],
			[/24 ?stunden|tageskarte|tagesticket/, "Die 24-Stunden-Karte kostet 6,50 € (in der App 5,90 €). Bis zu 3 Kinder fahren kostenlos mit."],
			[/monatskarte|monat/, "Die Monatskarte kostet 82,00 €, ermäßigt 62,00 €. Im Abo gibt es sie ab 55,00 € im Monat."],
			[/abo/, "Die persönliche Abo-Monatskarte kostet 55,00 € im Monat, mit Abo-Plus 70,00 €. Ermäßigt sind es 49,40 €."],
			[/kind/, "Die Einzelfahrkarte Kind kostet 2,50 € (in der App 2,30 €) – für Kinder vom 6. bis 15. Geburtstag."],
			[/fahrrad|rad/, "Die Fahrradkarte kostet 3,00 €, die Fahrradmonatskarte 7,00 € im Monat."],
			[/einzel|fahrt|ticket|fahrkarte|fahrschein|kost|preis/, "Eine Einzelkarte kostet 3,30 € (in der App 3,00 €) und gilt 60 Minuten. Die Kurzstrecke kostet 2,00 €."]
		];
		const passend = einzelpreise.find(function (eintrag) { return eintrag[0].test(einfach); });
		return {
			text: passend ? passend[1] : "Hier sind die wichtigsten Fahrpreise:",
			zusatz: '<table class="otto-tabelle"><tbody>' +
				"<tr><th>Einzelkarte</th><td>3,30 €</td></tr>" +
				"<tr><th>Kurzstrecke</th><td>2,00 €</td></tr>" +
				"<tr><th>24-Stunden-Karte</th><td>6,50 €</td></tr>" +
				"<tr><th>Monatskarte</th><td>82,00 €</td></tr>" +
				"<tr><th>Deutschland-Ticket</th><td>63,00 € / Monat</td></tr>" +
				"</tbody></table>" +
				ottoKnoepfe([{ text: "Alle Fahrpreise", adresse: "tickets.html", art: "gruen" }, { text: "Verkaufsstellen", adresse: "tickets.html#verkaufsstellen" }]),
			vorschlaege: ["Was kostet das Deutschland-Ticket?", "Wo kaufe ich Fahrkarten?", "Gibt es ein Sozialticket?"]
		};
	},

	verkauf: async function () {
		const daten = await ladeJson("data/verkaufsstellen.json", 8000);
		const kundenzentren = (daten.verkaufsstellen || []).filter(function (stelle) { return stelle.art === "kundenzentrum" || stelle.art === "haeuschen"; }).slice(0, 4);
		const zeilen = kundenzentren.map(function (stelle) {
			return {
				html: '<span class="otto-zeile-text"><strong>' + sichererText(stelle.name) + "</strong><small>" + sichererText(stelle.adresse) +
					(stelle.oeffnungszeiten && stelle.oeffnungszeiten[0] ? " · " + sichererText(stelle.oeffnungszeiten[0]) : "") + "</small></span>",
				adresse: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(stelle.adresse + ", Magdeburg")
			};
		});
		return {
			text: "Fahrkarten gibt es an den Automaten in fast allen Bahnen und Bussen, an den Haltestellen und in diesen MVB-Verkaufsstellen:",
			zusatz: ottoListe(zeilen) + ottoKnoepfe([{ text: "Alle " + (daten.verkaufsstellen || []).length + " Verkaufsstellen", adresse: "tickets.html#verkaufsstellen", art: "gruen" }]),
			vorschlaege: ["Was kostet eine Einzelfahrt?", "Was kostet das Deutschland-Ticket?", "Kontakt zum Abo-Büro"]
		};
	},

	kontakt: async function (frage) {
		const abo = /abo/.test(suchform(frage));
		return {
			text: abo ? "So erreichst du das Abo-Büro der MVB:" : "So erreichst du die MVB:",
			zusatz: '<ul class="kontakt-liste kontakt-liste-eng">' +
				(abo ? "" : '<li><a href="tel:+498005481245"><span class="kontakt-symbol">' + symbol("telefon") + "</span><span><small>Kundenservice · kostenlos</small>0800 548 1245</span></a></li>") +
				'<li><a href="tel:+493915481229"><span class="kontakt-symbol">' + symbol("fahrkarte") + "</span><span><small>Abo-Büro</small>0391 548 1229</span></a></li>" +
				'<li><a href="mailto:' + (abo ? "abo" : "info") + '@mvbnet.de"><span class="kontakt-symbol">' + symbol("brief") + "</span><span><small>E-Mail</small>" + (abo ? "abo" : "info") + "@mvbnet.de</span></a></li>" +
				"</ul>" + ottoKnoepfe([{ text: "Alle Kontaktwege", adresse: "seite.html?id=kontakte" }])
		};
	},

	fund: async function () {
		return await antwortMitSeite("fundsachen", "Etwas in Bahn oder Bus vergessen? Fundsachen werden gesammelt und an das Fundbüro gegeben. Hier steht, wie du sie zurückbekommst:");
	},

	barrierefrei: async function (frage) {
		const ort = haltestelleImText(frage);
		if (ort) {
			const zeichen = barrierefreiheitsZeichen(ort.name);
			// Stufe aus liniennetz.js (Abschnitt 5): "beide", "bahn", "bus", "keine" – oder gar nichts bekannt.
			const stufe = barrierefreiheit[suchform(grundname(ort.name))];
			const saetze = {
				beide: "ist für Straßenbahn und Bus barrierefrei.",
				bahn: "ist nur für die Straßenbahn barrierefrei.",
				bus: "ist nur für den Bus barrierefrei.",
				keine: "ist laut unseren Daten nicht barrierefrei ausgebaut."
			};
			return {
				text: saetze[stufe]
					? "Die Haltestelle " + grundname(ort.name) + " " + saetze[stufe]
					: "Zur Haltestelle " + grundname(ort.name) + " liegen mir gerade keine Angaben zur Barrierefreiheit vor. Der Mobilitätshelfer der MVB hilft dir trotzdem gern.",
				zusatz: (zeichen ? '<p class="otto-klein">' + zeichen + sichererText(grundname(ort.name)) + "</p>" : "") +
					ottoKnoepfe([{ text: "Abfahrten " + grundname(ort.name), frage: "Abfahrten " + grundname(ort.name) }, { text: "Mobilitätshelfer", adresse: "seite.html?id=mobilitaetshelfer" }])
			};
		}
		return await antwortMitSeite("mobilitaetshelfer", "Die MVB hilft beim Ein-, Aus- und Umsteigen. Nenn mir eine Haltestelle, dann sage ich dir, ob sie barrierefrei ist.");
	},

	karriere: async function () {
		const stellen = await ladeStellen().catch(function () { return []; });
		return {
			text: stellen.length
				? "Die MVB sucht gerade Verstärkung – " + stellen.length + (stellen.length === 1 ? " Stelle ist" : " Stellen sind") + " ausgeschrieben. Du kannst dich direkt hier bewerben."
				: "Gerade sind keine Stellen ausgeschrieben – eine Initiativbewerbung ist aber jederzeit möglich.",
			zusatz: (stellen.length ? ottoListe(stellen.slice(0, 4).map(function (stelle) {
				return { html: '<span class="otto-zeile-text">' + sichererText(stelle.titel) + "<small>" + sichererText(stelle.art) + "</small></span>", adresse: "stelle.html?id=" + encodeURIComponent(stelle.kurzname) };
			})) : "") + ottoKnoepfe([{ text: "Alle Stellen", adresse: "karriere.html", art: "gruen" }, { text: "Jetzt bewerben", adresse: "bewerbung.html" }])
		};
	},

	nacht: async function () {
		const nachtlinien = liniennetz.linien.filter(function (linie) { return istNachtlinie(linie.nummer); });
		return {
			text: "Nachts fahren die Nachtfalter-Linien der MVB" + (nachtlinien.length ? " (" + nachtlinien.map(function (linie) { return linie.nummer; }).join(", ") + ")" : "") + ". Die Abfahrten siehst du live an jeder Haltestelle.",
			zusatz: '<p class="otto-linien">' + linienGruppen(nachtlinien.map(function (linie) { return erstelleLinie(linie.nummer, linie.verkehrsmittel); })) + "</p>" +
				ottoKnoepfe([{ text: "Alle Linien", adresse: "linien.html" }, { text: "Karte mit Nachtlinien", adresse: "karte.html" }])
		};
	},

	fahrrad: async function (frage) {
		if (/hund/.test(suchform(frage))) {
			return { text: "Hunde fahren mit einer Einzelfahrkarte Kind (2,50 €) oder 24-Stunden-Karte Kind (4,90 €) mit. Mit Abo-Plus fährt abends und am Wochenende 1 Hund kostenlos mit.", zusatz: ottoKnoepfe([{ text: "Alle Fahrpreise", adresse: "tickets.html" }]) };
		}
		return { text: "Für dein Fahrrad brauchst du eine Fahrradkarte (3,00 €) oder eine Fahrradmonatskarte (7,00 € im Monat). Mit der persönlichen Abo-Monatskarte fährt 1 Fahrrad kostenlos mit.", zusatz: ottoKnoepfe([{ text: "Alle Fahrpreise", adresse: "tickets.html" }]) };
	},

	zukunft: async function () {
		return { text: "Die MVB baut das Netz aus – mit neuen Gleisen, neuen Flexity-Straßenbahnen und neuen Strecken. Alle Projekte findest du hier:", zusatz: ottoKnoepfe([{ text: "Zukunftsprojekte", adresse: "zukunft.html", art: "gruen" }]) };
	},

	linie: async function (frage) {
		const linie = linieImText(frage);
		if (!linie) {
			return await OTTO_ANTWORTEN.suche(frage);
		}
		const zeichen = erstelleLinie(linie.nummer, linie.verkehrsmittel);
		const ziele = Array.from(new Set(linie.varianten.map(function (variante) { return variante.ziel; }))).slice(0, 2);
		const halte = Math.max.apply(null, linie.varianten.map(function (variante) { return variante.haltestellen.length; }));
		const stoerungen = (await ladeAlleStoerungen()).filter(function (stoerung) {
			return (stoerung.linien || []).some(function (andere) { return String(andere.nummer).toUpperCase() === String(linie.nummer).toUpperCase(); });
		});
		return {
			text: (linie.verkehrsmittel === "strassenbahn" ? "Straßenbahnlinie " : "Buslinie ") + linie.nummer + " fährt zwischen " + ziele.map(ohneStadtname).join(" und ") + " und hält an " + halte + " Haltestellen." +
				(stoerungen.length ? " Achtung: Für diese Linie " + (stoerungen.length === 1 ? "gibt es eine Meldung." : "gibt es " + stoerungen.length + " Meldungen.") : " Gerade ist keine Störung gemeldet."),
			zusatz: '<p class="otto-linien">' + linienZeichen(zeichen, "gross") + "</p>" +
				(stoerungen.length ? ottoListe(stoerungen.slice(0, 3).map(function (stoerung) {
					return { html: '<span class="otto-zeile-text">' + sichererText(stoerung.titel) + "</span>", adresse: stoerung.kurzname ? "meldung.html?id=" + encodeURIComponent(stoerung.kurzname) : "stoerungen.html" };
				})) : "") +
				ottoKnoepfe([{ text: "Auf der Karte zeigen", adresse: "karte.html?linie=" + encodeURIComponent(linie.kennung), art: "gruen" }, { text: "Alle Linien", adresse: "linien.html" }])
		};
	},

	// Alles andere: Haltestelle genannt → Abfahrten. Sonst die MVB-Seiten und Meldungen durchsuchen.
	suche: async function (frage) {
		const einfach = suchform(frage);
		const ort = haltestelleImText(frage);
		if (ort && suchform(grundname(ort.name)).length >= einfach.length - 4) {
			return await OTTO_ANTWORTEN.abfahrt(frage);
		}
		const woerter = einfach.split(" ").filter(function (wort) { return wort.length > 3 && !OTTO_FUELLWOERTER.includes(wort); });
		if (!woerter.length) {
			return { text: "Das habe ich nicht ganz verstanden. Frag mich zum Beispiel nach Abfahrten, einer Verbindung oder den Fahrpreisen.", vorschlaege: OTTO_STANDARD_VORSCHLAEGE };
		}
		const [seiten, meldungen] = await Promise.all([ladeAlleSeiten().catch(function () { return []; }), ladeNeuigkeiten().catch(function () { return []; })]);
		// Punkte: Wort im Titel = 3 Punkte, im Text = 1 Punkt.
		function punkte(titel, text) {
			const titelEinfach = suchform(titel);
			const textEinfach = suchform(text).slice(0, 4000);
			return woerter.reduce(function (summe, wort) {
				return summe + (titelEinfach.includes(wort) ? 3 : 0) + (textEinfach.includes(wort) ? 1 : 0);
			}, 0);
		}
		const treffer = seiten.map(function (seite) {
			return { titel: seite.titel, adresse: "seite.html?id=" + encodeURIComponent(seite.kurzname), punkte: punkte(seite.titel, textAusHtml(seite.html)) };
		}).concat(meldungen.map(function (meldung) {
			return { titel: meldung.titel, adresse: "meldung.html?id=" + encodeURIComponent(meldung.kurzname), punkte: punkte(meldung.titel, meldung.text) };
		})).filter(function (eintrag) { return eintrag.punkte >= Math.min(3, woerter.length * 2); })
			.sort(function (erster, zweiter) { return zweiter.punkte - erster.punkte; })
			.slice(0, 4);
		if (!treffer.length) {
			return {
				text: "Dazu weiß ich leider noch nichts. Das Service-Team der MVB hilft dir gern weiter.",
				zusatz: ottoKnoepfe([{ text: "Kontakt", frage: "Kontakt zum Kundenservice" }, { text: "Häufige Fragen", adresse: "seite.html?id=haeufige-fragen" }]),
				vorschlaege: OTTO_STANDARD_VORSCHLAEGE
			};
		}
		return {
			text: "Dazu habe ich das hier gefunden:",
			zusatz: ottoListe(treffer.map(function (eintrag) { return { html: '<span class="otto-zeile-text">' + sichererText(eintrag.titel) + "</span>", adresse: eintrag.adresse }; }))
		};
	}
};

// Wörter, die bei der Suche nichts bedeuten.
const OTTO_FUELLWOERTER = ["bitte", "kann", "konnen", "mochte", "mochten", "wurde", "gibt", "habe", "haben", "eine", "einen", "einer", "dass", "wann", "warum", "welche", "welcher", "welches", "wieso", "wo", "mvb", "magdeburg", "magdeburger", "eigentlich", "mal", "auch", "noch", "schon", "sind", "wird", "werden", "mich", "mir", "dich", "dir"];

// Antwort mit einer übernommenen MVB-Seite: kurzer Text + Auszug + Knopf zur Seite.
async function antwortMitSeite(kurzname, text) {
	const seite = await ladeSeite(kurzname).catch(function () { return null; });
	return {
		text: text,
		zusatz: seite ? '<p class="otto-auszug">' + sichererText(gekuerzt(textAusHtml(bereinigtesHtml(seite.html)), 220)) + "</p>" +
			ottoKnoepfe([{ text: seite.titel, adresse: "seite.html?id=" + encodeURIComponent(kurzname), art: "gruen" }]) : ""
	};
}


/* ---------------------------------------------------------------------
   7. KLICKS UND EINGABE
   --------------------------------------------------------------------- */
async function sendeFrage(text) {
	text = String(text || "").trim();
	if (!text || ottoBeschaeftigt) {
		return;
	}
	// Noch keine Antwort auf die Einwilligung? Erst fragen.
	if (ottoEinwilligung() === null) {
		return;
	}
	kundeSagt(text);
	await beantworte(text);
}

document.addEventListener("DOMContentLoaded", function () {
	const knopf = document.querySelector("#hilfe-knopf");
	if (!knopf) {
		return;
	}
	knopf.setAttribute("aria-label", "OTTO, den digitalen Assistenten, öffnen");
	knopf.addEventListener("click", function () {
		if (document.body.classList.contains("otto-offen")) {
			schliesseOtto();
		} else {
			oeffneOtto();
		}
	});

	const fenster = ottoFenster();
	// Klicks im Fenster (ein Zuhörer für alles: Knöpfe, Vorschläge, Fahrten).
	fenster.addEventListener("click", function (ereignis) {
		const ziel = ereignis.target.closest("[data-otto], [data-aktion], [data-frage], [data-fahrt]");
		if (!ziel || ziel.disabled) {
			return;
		}
		if (ziel.dataset.otto === "schliessen") {
			schliesseOtto();
		} else if (ziel.dataset.otto === "neu") {
			neuesGespraech();
		} else if (ziel.dataset.aktion === "einwilligung-ja" || ziel.dataset.aktion === "einwilligung-nein") {
			beantworteEinwilligung(ziel.dataset.aktion === "einwilligung-ja");
		} else if (ziel.dataset.frage) {
			sendeFrage(ziel.dataset.frage);
		} else if (ziel.dataset.fahrt) {
			zeigeFahrtverlauf(JSON.parse(ziel.dataset.fahrt));
		}
	});
	// Eingabe abschicken.
	fenster.querySelector(".otto-eingabe").addEventListener("submit", function (ereignis) {
		ereignis.preventDefault();
		const eingabe = fenster.querySelector(".otto-eingabe input");
		const text = eingabe.value;
		eingabe.value = "";
		sendeFrage(text);
	});
	// Esc schließt Otto (aber nur, wenn kein anderes Fenster offen ist).
	document.addEventListener("keydown", function (ereignis) {
		if (ereignis.key === "Escape" && document.body.classList.contains("otto-offen") && !document.querySelector("#fenster, .bildansicht")) {
			schliesseOtto();
		}
	}, { capture: true });   // capture: vor dem Esc aus seite.js prüfen, ob noch ein anderes Fenster offen ist

	// War Otto auf der letzten Seite offen? Dann wieder öffnen.
	ladeOttoGespraech();
	if (ottoGespraech.offen) {
		oeffneOtto();
	}
});
