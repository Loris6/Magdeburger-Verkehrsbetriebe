/* =====================================================================
   otto.js – OTTO, DER DIGITALE ASSISTENT DER MVB
   Wird auf jeder Seite nach bausteine.js geladen. Der grüne Sprechblasen-Knopf
   unten rechts (#hilfe-knopf) öffnet das Chat-Fenster.

   SO ARBEITET OTTO
     Otto läuft komplett im Browser. Er erkennt, was gefragt wird (Abschnitt 5),
     und antwortet mit ECHTEN Daten dieser Webseite: Live-Abfahrten, Verbindungen
     (auch „morgen um 8 Uhr“), Haltestellen in der Nähe, Linienverläufe, Linien an
     einer Haltestelle, Störungen, Pünktlichkeit, Fahrpreise und Ticket-Berater,
     Verkaufsstellen, Netzausbau und Bautagebuch und alle MVB-Seiten.
     Er merkt sich das Thema: „und zurück?“, „und am Alter Markt?“ funktionieren.
     Er kann sogar die Webseite umstellen (Dunkler Modus, Englisch, Einfache Sprache).

   LEGENDE
     1. Gespräch merken (bleibt beim Seitenwechsel erhalten)
     2. Fenster öffnen und schließen
     3. Nachrichten anzeigen (Otto Buchstabe für Buchstabe, Kunde in einer Box)
     4. Sprache und Gedächtnis (Deutsch / Englisch / Einfache Sprache, Rückfragen)
     5. Begrüßung und Einwilligung (Ja / Nein / Datenschutzerklärung)
     6. Verstehen: Was möchte die Person? (Deutsch und Englisch, Uhrzeiten)
     7. Antworten mit echten Daten (7b: Anhänge über die Büroklammer)
     8. Klicks und Eingabe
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
		'<div class="otto-vorschlaege" data-nicht-uebersetzen></div>' +
		// Eingabe: ein langes Rechteck. Links die Büroklammer (Foto/Datei anhängen), in der Mitte
		// der Text, rechts das Senden-Symbol. Darüber erscheinen die gewählten Anhänge.
		'<form class="otto-eingabe" autocomplete="off">' +
			'<div class="otto-anhang-liste" hidden></div>' +
			'<div class="otto-eingabe-feld">' +
				'<label class="otto-symbol-knopf otto-anhang-knopf" title="Foto oder Datei anhängen">' + symbol("klammer") +
					'<span class="nur-fuer-bildschirmleser">Foto oder Datei anhängen</span>' +
					'<input type="file" multiple accept="image/*,.pdf,.doc,.docx,.txt,.odt" hidden>' +
				"</label>" +
				'<input class="otto-text-eingabe" type="text" placeholder="Frag OTTO …" aria-label="Nachricht an OTTO" maxlength="400" enterkeyhint="send">' +
				'<button class="otto-symbol-knopf otto-senden" type="submit" aria-label="Senden">' + symbol("senden") + "</button>" +
			"</div>" +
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
		const eingabe = fenster.querySelector(".otto-eingabe .otto-text-eingabe");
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
		zeile.innerHTML = (nachricht.anhaenge && nachricht.anhaenge.length ? anhaengeHtml(nachricht.anhaenge, false) : "") +
			(nachricht.text ? '<div class="otto-kunde-box">' + sichererText(nachricht.text) + "</div>" : "");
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
function kundeSagt(text, anhaenge) {
	const nachricht = { von: "kunde", text: text, anhaenge: anhaenge || [] };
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
	formular.querySelector(".otto-text-eingabe").disabled = gesperrt;
	formular.querySelector(".otto-senden").disabled = gesperrt;
	formular.querySelector(".otto-anhang-knopf input").disabled = gesperrt;
	formular.querySelector(".otto-anhang-knopf").classList.toggle("gesperrt", gesperrt);
	formular.querySelector(".otto-text-eingabe").placeholder = gesperrt
		? ot("Bitte zuerst oben auswählen", "Please choose above first", "Bitte zuerst oben wählen")
		: ot("Frag OTTO …", "Ask OTTO …", "Ihre Frage an OTTO …");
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

// Liste mit ganzen Zeilen (wie die Pfeil-Liste) – zeilen = [{ html, adresse | fahrt | frage }]
function ottoListe(zeilen) {
	return '<ul class="otto-liste">' + zeilen.map(function (zeile) {
		if (zeile.fahrt) {
			// Klick zeigt den Fahrtverlauf (bausteine.js Abschnitt 4).
			return '<li><button type="button" data-fahrt="' + sichererText(JSON.stringify(zeile.fahrt)) + '">' + zeile.html + "</button></li>";
		}
		if (zeile.frage) {
			// Klick stellt Otto diese Frage.
			return '<li><button type="button" data-frage="' + sichererText(zeile.frage) + '">' + zeile.html + symbol("pfeil") + "</button></li>";
		}
		return '<li><a href="' + sichererText(zeile.adresse) + '">' + zeile.html + symbol("pfeil") + "</a></li>";
	}).join("") + "</ul>";
}

// Vorschläge zum Start – in der Sprache der Webseite.
function ottoStandardVorschlaege() {
	return [
		ot("Abfahrten am Hasselbachplatz", "Departures at Hasselbachplatz", "Abfahrten am Hasselbachplatz"),
		ot("Von Hauptbahnhof nach Universität", "From Hauptbahnhof to Universität", "Von Hauptbahnhof nach Universität"),
		ot("Haltestelle in meiner Nähe", "Stops near me", "Haltestelle in meiner Nähe"),
		ot("Welches Ticket lohnt sich für mich?", "Which ticket is best for me?", "Welche Fahrkarte passt zu mir?"),
		ot("Aktuelle Störungen", "Current disruptions", "Probleme bei Bus und Bahn"),
		ot("Was kannst du alles?", "What can you do?", "Was können Sie?")
	];
}


/* ---------------------------------------------------------------------
   4. SPRACHE UND GEDÄCHTNIS
   Otto spricht in der Sprache der Webseite (sprache.js): Deutsch, Englisch
   oder Einfache Sprache. Außerdem merkt er sich das Thema („Kontext“), damit
   Rückfragen wie „und zurück?“ oder „und die Linie 5?“ funktionieren.
   --------------------------------------------------------------------- */
// ot("Deutsch", "English", "Einfache Sprache") – ohne einfache Fassung nimmt Otto die deutsche.
function ot(deutsch, englisch, einfach) {
	const sprache = typeof aktuelleSprache === "function" ? aktuelleSprache() : "de";
	if (sprache === "en") {
		return englisch;
	}
	if (sprache === "einfach" && einfach) {
		return einfach;
	}
	return deutsch;
}

function ottoAufEnglisch() {
	return typeof aktuelleSprache === "function" && aktuelleSprache() === "en";
}

// Erster Buchstabe groß („tram line 4“ → „Tram line 4“).
function gross(text) {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

// Uhrzeit passend zur Sprache: „14:05 Uhr“ bzw. „14:05“.
function ottoUhr(datum) {
	return uhrzeit(datum) + ot(" Uhr", "", " Uhr");
}

// Dauer: „25 Min.“ bzw. „25 min“ / „1 h 5 min“.
function ottoDauer(minuten) {
	minuten = Math.round(minuten);
	if (!ottoAufEnglisch()) {
		return dauerAlsText(minuten);
	}
	return minuten < 60 ? minuten + " min" : Math.floor(minuten / 60) + " h " + (minuten % 60) + " min";
}

// Eine Zahl mit Einheit in Einzahl oder Mehrzahl: anzahl(3, "Haltestelle", "Haltestellen").
function anzahl(zahl, einzahl, mehrzahl) {
	return zahl + " " + (zahl === 1 ? einzahl : mehrzahl);
}

// Name einer Linie in Worten: „Straßenbahnlinie 4“, „Buslinie 52“, „Nachtlinie N1“.
function linienName(linie) {
	if (istNachtlinie(linie.nummer)) {
		return ot("Nachtlinie ", "night line ", "Nacht-Linie ") + linie.nummer;
	}
	if (linie.verkehrsmittel === "strassenbahn") {
		return ot("Straßenbahnlinie ", "tram line ", "Straßenbahn ") + linie.nummer;
	}
	return ot("Buslinie ", "bus line ", "Bus ") + linie.nummer;
}

// Das Gedächtnis des Gesprächs (wird mit dem Gespräch gespeichert, Abschnitt 1).
function ottoKontext() {
	if (!ottoGespraech.kontext) {
		ottoGespraech.kontext = {};
	}
	return ottoGespraech.kontext;
}

function merkeKontext(werte) {
	Object.assign(ottoKontext(), werte);
	speichereOttoGespraech();
}

// Otto wartet auf eine Ergänzung (z. B. „Von wo fährst du los?“).
// vorlage: die vollständige Frage, {} wird durch die nächste Eingabe ersetzt.
function warteAufAntwort(vorlage) {
	merkeKontext({ wartet: vorlage });
}


/* ---------------------------------------------------------------------
   5. BEGRÜSSUNG UND EINWILLIGUNG
   --------------------------------------------------------------------- */
async function begruessung() {
	setzeVorschlaege([]);
	sperreEingabe(true);
	await ottoSagt(ot(
		"Hallo, ich bin OTTO – der digitale Assistent der MVB.\nIch kenne Live-Abfahrten, Verbindungen, Störungen, Fahrpreise, alle Linien und Haltestellen, den Netzausbau und vieles mehr rund um Bus und Straßenbahn in Magdeburg.",
		"Hi, I'm OTTO – MVB's digital assistant.\nI know live departures, journeys, disruptions, fares, every line and stop, the network expansion and much more about buses and trams in Magdeburg.",
		"Hallo! Ich bin OTTO.\nIch bin ein Computer-Programm von der MVB.\nIch helfe Ihnen bei Fragen zu Bus und Straßenbahn in Magdeburg."
	));
	if (ottoEinwilligung() === null) {
		await frageEinwilligung();
		return;
	}
	sperreEingabe(false);
	await ottoSagt(ot("Was kann ich für dich tun?", "How can I help you?", "Was möchten Sie wissen?"));
	setzeVorschlaege(ottoStandardVorschlaege());
}

async function frageEinwilligung() {
	sperreEingabe(true);
	await ottoSagt(
		ot("Bevor es losgeht: Dürfen wir die Inhalte dieses Chats auswerten, um OTTO zu verbessern? Fragen kannst du mich in beiden Fällen alles.",
			"Before we start: may we analyse the contents of this chat to improve OTTO? You can ask me anything either way.",
			"Eine Frage vorab: Dürfen wir lesen, was Sie hier schreiben? Dann können wir OTTO besser machen. Sie können mich immer alles fragen. Auch wenn Sie Nein sagen."),
		ottoKnoepfe([
			{ text: ot("Ja", "Yes"), aktion: "einwilligung-ja", art: "gruen" },
			{ text: ot("Nein", "No"), aktion: "einwilligung-nein" },
			{ text: ot("Datenschutzerklärung", "Privacy policy", "Datenschutz"), adresse: "seite.html?id=datenschutzbestimmungen", art: "umrandet" }
		])
	);
}

async function beantworteEinwilligung(ja) {
	// Die Ja/Nein-Knöpfe der Frage abschalten (man kann nur einmal antworten).
	ottoFenster().querySelectorAll("[data-aktion^='einwilligung']").forEach(function (knopf) { knopf.disabled = true; });
	speichere("otto-einwilligung", ja ? "ja" : "nein");
	kundeSagt(ja ? ot("Ja", "Yes") : ot("Nein", "No"));
	sperreEingabe(false);
	await ottoSagt(ja
		? ot("Danke! Das hilft uns, OTTO besser zu machen. Was kann ich für dich tun?", "Thank you! That helps us improve OTTO. How can I help you?", "Danke! Was möchten Sie wissen?")
		: ot("Alles klar, dieser Chat wird nicht ausgewertet. Was kann ich für dich tun?", "All right, this chat will not be analysed. How can I help you?", "In Ordnung. Wir lesen nichts. Was möchten Sie wissen?"));
	setzeVorschlaege(ottoStandardVorschlaege());
	ottoFenster().querySelector(".otto-eingabe .otto-text-eingabe").focus();
}


/* ---------------------------------------------------------------------
   6. VERSTEHEN: WAS MÖCHTE DIE PERSON?
   Die Frage wird vereinfacht (suchform: klein, ohne Umlaute, ß → ss) und mit
   Stichwörtern verglichen – auf Deutsch UND Englisch. Die erste passende
   Absicht gewinnt, deshalb steht Genaues vor Allgemeinem.
   --------------------------------------------------------------------- */
const OTTO_ABSICHTEN = [
	// Einstellungen der Webseite (Dunkler Modus, Sprache)
	["einstellung", /\b(dunkle[rn]? modus|dunkelmodus|dark ?mode|nachtmodus|helle[rn]? modus|light ?mode|(auf|in|nach) (englisch|english|deutsch|german)|switch to (english|german)|english please|englisch bitte|einfache sprache|leichte sprache|simple (language|german)|easy language|plain language|sprichst du (englisch|deutsch)|do you speak (english|german)|normale sprache)\b/],
	["gruss", /^(hallo|hi|hey|moin|servus|huhu|guten (tag|morgen|abend)|tag|hello|good (morning|afternoon|evening))\b/],
	["dank", /\b(danke|dankeschon|vielen dank|super danke|top|thanks|thank you|cheers|perfekt|klasse)\b/],
	["tschuess", /^(tschuss|ciao|bye|goodbye|auf wiedersehen|bis bald|bis dann|see you)\b/],
	["befinden", /\b(wie geht es dir|wie gehts|wie geht s|how are you|alles gut bei dir)\b/],
	["name", /\b(warum heisst du|wieso heisst du|why (are you called|is your name)|woher kommt dein name|otto von guericke)\b/],
	["mensch", /\b(bist du (ein )?(mensch|roboter|bot|echt|ki)|are you (a )?(human|robot|bot|real|ai)|wer hat dich (gebaut|gemacht|programmiert))\b/],
	["witz", /\b(witz|erzahl (mir )?was lustiges|joke|funny)\b/],
	["zeit", /\b(wie spat|uhrzeit|what time is it|welcher tag|welches datum|what day|today s date)\b/],
	["wetter", /\b(wetter|regen|weather|rain|schnee|snow)\b/],
	["wer", /\b(wer bist du|was kannst du|was kann ich (dich )?fragen|wie funktionierst du|was bist du|who are you|what can you do)\b|^(hilfe|help)$/],
	["datenschutz", /\b(datenschutz|einwilligung|meine daten|auswerten|auswertung|privacy|my data)\b/],
	// Rückfragen zum Gespräch
	["rueckweg", /^(und )?(zuruck|ruckfahrt|ruckweg|und wieder zuruck|back|and back|return trip|the way back)\b/],
	["naehe", /\b(in meiner nahe|in der nahe|nachste haltestelle|nachstgelegene|wo ist die nachste|um mich herum|hier in der nahe|near me|nearby|nearest stop|closest stop|wo bin ich|mein standort|my location)\b/],
	["ticketberater", /\b(ticket berater|welches? (ticket|fahrkarte)|welche fahrkarte|was lohnt|lohnt|gunstigst\w*|billigst\w*|spar\w*|which ticket|best ticket|cheapest|\d+ ?(mal|x) (pro|die|in der|im|am|a|per)|(times|trips) (a|per) (week|month|day)|pendle\w*|commute)\b/],
	// Navigation: „Zeig mir …“, „Wo finde ich …“ – greift nur, wenn eine Seite genannt wird (sonst die anderen Absichten).
	["navigation", /^(wo finde ich|zeig( mir)?|offne|gehe? zu|bring mich zu|wo ist die seite|where (can|do) i find|show me|open|go to|take me to)\b/],
	["fahrzeuge", /\b(fahrzeug\w*|fuhrpark|flotte|flexity|ngt ?\d+ ?d?|tatra|hybrid\w*|gelenkbus\w*|lion s city|efficienthybrid|welche (bahnen|bus|busse|strassenbahnen|fahrzeuge) (hat|haben|habt|gibt es|setzt)|was fur (bus|busse|bahnen|strassenbahnen|fahrzeuge|trams)|(bus|busse|bahnen|strassenbahnen) (fahrt|habt|nutzt) ihr|what (buses|trams|vehicles)|vehicle\w*|fleet)\b/],
	["linienAnHalt", /\b(welche (linien|bahnen|bus|busse|strassenbahnen)|which (lines|trams|buses))\b|^(linien|lines) (an|am|ab|at)\b/],
	["linienverlauf", /\b(verlauf|linienverlauf|wo (fahrt|langt?) (die )?(linie )?n?\d|wo halt (die )?(linie )?n?\d|halte(stellen)? der (linie )?n?\d|route of (line )?n?\d|stops of (line )?n?\d|where does (line )?n?\d|wo fahrt (sie|die) (lang|entlang)|where does it go)/],
	["verbindung", /\bvon .+ (nach|zum|zur|zu|bis) |\bfrom .+ to |\bwie komme ich|\bwie kommt man|\bhow (do|can) i get|\bget to\b|\bverbindung|\broute\b|\bjourney\b|\bwie lange (dauert|brauche)/],
	["puenktlichkeit", /\b(punktlich\w*|on time|punctual\w*)\b/],
	["netzausbau", /\b(netzausbau|nord sud|north south|bauabschnitt\w*|ba ?[1-8]a?|bautagebuch|gleisbau|neue strecke\w*|network expansion|construction diary)\b/],
	["stoerung", /\b(stor\w*|baustell\w*|umleitung\w*|sperrung\w*|gesperrt|ersatzverkehr|schienenersatz|ausfall\w*|fallt aus|bauarbeiten|verspat\w*|disruption\w*|delay\w*|diversion\w*|construction|closed|cancel\w*|replacement bus)\b/],
	["abfahrt", /\b(abfahrt\w*|abfahrtszeit\w*|wann fahrt|wann kommt|nachste (bahn|bus|strassenbahn|tram)|fahrt .* ab\b|live|departure\w*|next (tram|bus)|when does|when is the next|leaves?)\b/],
	["fund", /\b(verloren|fundsache\w*|fundburo|liegen ?gelassen|vergessen|lost|forgot|left (my|behind))\b/],
	["verkauf", /\b(verkaufsstelle\w*|kundenzentrum|wo (kaufe|bekomme|gibt es)|automat\w*|hauschen|offnungszeit\w*|geoffnet|where (can|do) i buy|buy (a )?ticket|ticket office|sales point|ticket machine|opening hours)\b/],
	["preis", /\b(preis\w*|kost\w*|teuer\w*|bezahl\w*|zahlen|expensive|ticket\w*|fahrkarte\w*|fahrschein\w*|tarif\w*|einzelfahrt|einzelkarte|tageskarte|24 ?stunden|monatskarte|abo\w*|kurzstrecke|sozialticket|schulerticket|deutschlandticket|d ticket|euro|price\w*|cost\w*|how much|fare\w*|day pass|monthly|single)\b/],
	["kontakt", /\b(kontakt\w*|telefon\w*|anrufen|hotline|e ?mail|mail|erreiche\w*|beschwerde\w*|kundenservice|service ?team|contact|phone|call|complain\w*|customer service)\b/],
	["barrierefrei", /\b(barriere\w*|rollstuhl|rollator|kinderwagen|mobilitatshelfer|stufenlos|aufzug|wheelchair|accessib\w*|step free|pram|stroller|lift|elevator)\b/],
	["karriere", /\b(job\w*|stellen\w*|bewerb\w*|ausbildung|karriere|arbeiten bei|praktikum|career\w*|apply|apprentice\w*|work for)\b/],
	["nacht", /\b(nacht\w*|nachtfalter|night)\b/],
	["fahrrad", /\b(fahrrad\w*|rad mitnehmen|e ?scooter|tretroller|hund\w*|bike\w*|bicycle\w*|dog\w*|scooter)\b/],
	["zukunft", /\b(zukunft\w*|projekt\w*|flexity|neue (bahn|strassenbahn)\w*|ausbau|future|project\w*|new trams?)\b/],
	["linie", /\b(linie|strassenbahn|tram|bus|nachtlinie|line) ?n?\d{1,3}\b/]
];

/* ---------------------------------------------------------------------
   6b. VERSTEHEN TROTZ TIPPFEHLERN, UMGANGSSPRACHE UND ZAHLWÖRTERN
   Menschen schreiben, wie sie wollen: ohne Satzzeichen, klein, mit
   Tippfehlern („abfarten hasselbachplaz“), mit „ae/oe/ue“ statt Umlauten,
   Abkürzungen („hbf“, „uni“) oder Zahlen als Wort („zweimal die woche“).
   Bevor Otto eine Frage versteht, wird sie hier aufgeräumt:
     a) Abkürzungen und Umgangssprache → bekannte Wörter
     b) Tippfehler → das ähnlichste bekannte Wort (Editierabstand)
     c) Haltestellen auch mit Tippfehlern finden
     d) Häufigkeiten („15mal pro woche“, „2 tage die woche“) ausrechnen
   --------------------------------------------------------------------- */

// a) Abkürzungen und Umgangssprache (in Suchform: klein, ohne Umlaute)
const OTTO_ABKUERZUNGEN = {
	hbf: "hauptbahnhof", hauptbhf: "hauptbahnhof", bhf: "bahnhof", uni: "universitat", unni: "universitat",
	dticket: "deutschlandticket", "49euroticket": "deutschlandticket", "58euroticket": "deutschlandticket", "63euroticket": "deutschlandticket",
	str: "str", strab: "strassenbahn", bahn: "bahn", tram: "tram", busse: "bus",
	ne: "eine", nen: "einen", n: "ein", wg: "wegen", weil: "weil", pls: "bitte", plz: "bitte", bitti: "bitte",
	u: "und", jz: "jetzt", grad: "gerade", gleich: "gleich", heut: "heute", morgn: "morgen",
	tix: "ticket", tickt: "ticket", fahrschein: "fahrschein", fahrkate: "fahrkarte",
	wieviel: "wie viel", wiviel: "wie viel", wiefiel: "wie viel", wieviele: "wie viele",
	gehts: "geht es", gibts: "gibt es", isses: "ist es", kommste: "kommst du", fahrste: "fahrst du",
	un: "und", nd: "und", wan: "wann", wen: "wenn", komt: "kommt", kommd: "kommt", komd: "kommt", fart: "fahrt", fahrd: "fahrt", gehd: "geht", wo: "wo",
	nachste: "nachste", nachstes: "nachste", nexte: "nachste", naechste: "nachste", stoerung: "storung", stoerungen: "storungen",
	thx: "danke", thanks: "thanks", danki: "danke", merci: "danke",
	nxt: "next", u2: "und", wanna: "want to", gonna: "going to", whats: "what is", wheres: "where is", hows: "how is"
};

// Häufige Alltagswörter – die sind richtig geschrieben und werden nie „verbessert“.
const OTTO_ALLTAGSWOERTER = new Set(("ich du er sie es wir ihr man mein meine meinen dein deine sein seine unser kann will muss soll darf " +
	"habe hab hast hat bin bist ist sind war waren wird mit ohne fur auf aus bei nach von zum zur dem den der die das des " +
	"ein eine einen einem und oder aber nicht kein keine noch auch schon mal hier dort da wie was wer wo wann warum " +
	"gut gerne gern ja nein okay heute morgen gestern immer nie oft viel viele mehr weniger alle alles etwas nichts " +
	"handy tasche jacke schirm regenschirm schlussel geldborse portemonnaie rucksack brille buch laptop " +
	"richtig falsch genau bitte danke super toll schlecht schnell langsam gross klein neu alt alten alter " +
	"the a an and or of in on at to for with from my your is are was be can do does did have has will would " +
	"phone bag wallet keys umbrella jacket").split(" "));

// b) Wörter, die Otto kennt (Suchform). Ein unbekanntes Wort mit Tippfehler wird zum ähnlichsten davon.
const OTTO_WORTSCHATZ = ("abfahrt abfahrten abfahrtszeit abfahrtszeiten nachste nachsten naechste wann kommt fahrt fahrst fahren fahre " +
	"verbindung verbindungen route weg komme kommen hinkommen zuruck ruckfahrt ruckweg " +
	"storung storungen baustelle baustellen umleitung umleitungen sperrung gesperrt ersatzverkehr verspatung verspatungen ausfall ausfalle " +
	"punktlich punktlichkeit linie linien linienverlauf verlauf haltestelle haltestellen strassenbahn strassenbahnen bus busse nachtlinie nachtlinien " +
	"fahrkarte fahrkarten ticket tickets fahrschein preis preise kostet kosten teuer gunstig gunstigste billig billigste lohnt tarif " +
	"einzelfahrt einzelkarte tageskarte monatskarte deutschlandticket abo kurzstrecke sozialticket schulerticket " +
	"verkaufsstelle verkaufsstellen kundenzentrum automat automaten offnungszeiten " +
	"kontakt telefon telefonnummer anrufen beschwerde kundenservice email " +
	"barrierefrei barrierefreiheit rollstuhl rollator kinderwagen aufzug stufen " +
	"verloren vergessen fundsache fundsachen fundburo " +
	"bewerbung bewerben ausbildung karriere stellen praktikum " +
	"fahrrad fahrrader hund hunde roller scooter netzausbau bautagebuch bauabschnitt zukunft projekte " +
	"fahrzeug fahrzeuge fuhrpark flotte flexity tatra hybrid hybridbus gelenkbus gelenkbusse vehicle vehicles fleet " +
	"woche wochen monat monate jahr taglich jeden werktags wochenende mal fahrten tage " +
	"morgen heute abend uhr minuten stunden jetzt gleich spater " +
	"hallo danke bitte tschuss welche welcher welches wieviel warum woher wohin " +
	"universitat hauptbahnhof bahnhof " +
	"departure departures next when tram trams buses journey connection disruption disruptions delay delays diversion " +
	"ticket price prices cost costs expensive cheap cheapest fare fares single monthly subscription " +
	"accessible wheelchair contact phone complaint lost forgot bicycle dog night lines line stop stops station " +
	"week month day daily times trips hello thanks please tomorrow today tonight").split(" ");

// Editierabstand (wie viele Buchstaben muss man ändern, einfügen, löschen oder tauschen?)
function editierabstand(erstes, zweites, grenze) {
	if (Math.abs(erstes.length - zweites.length) > grenze) {
		return grenze + 1;
	}
	const zeilen = [];
	for (let i = 0; i <= erstes.length; i++) {
		zeilen[i] = [i];
	}
	for (let j = 0; j <= zweites.length; j++) {
		zeilen[0][j] = j;
	}
	for (let i = 1; i <= erstes.length; i++) {
		let kleinsterInZeile = Infinity;
		for (let j = 1; j <= zweites.length; j++) {
			const kosten = erstes[i - 1] === zweites[j - 1] ? 0 : 1;
			zeilen[i][j] = Math.min(zeilen[i - 1][j] + 1, zeilen[i][j - 1] + 1, zeilen[i - 1][j - 1] + kosten);
			// Zwei Buchstaben vertauscht („abfhart“) zählt nur als 1 Fehler.
			if (i > 1 && j > 1 && erstes[i - 1] === zweites[j - 2] && erstes[i - 2] === zweites[j - 1]) {
				zeilen[i][j] = Math.min(zeilen[i][j], zeilen[i - 2][j - 2] + 1);
			}
			kleinsterInZeile = Math.min(kleinsterInZeile, zeilen[i][j]);
		}
		if (kleinsterInZeile > grenze) {
			return grenze + 1;   // wird nicht mehr besser – abbrechen
		}
	}
	return zeilen[erstes.length][zweites.length];
}

// Wie viele Fehler sind bei dieser Wortlänge erlaubt?
function erlaubteFehler(laenge) {
	return laenge <= 4 ? 0 : laenge <= 7 ? 1 : laenge <= 11 ? 2 : 3;
}

// Alle Wörter aus Haltestellennamen (die sollen nicht „verbessert“ werden).
let ottoHaltestellenWoerter = null;
function haltestellenWoerter() {
	if (!ottoHaltestellenWoerter && liniennetz) {
		ottoHaltestellenWoerter = new Set();
		Object.values(liniennetz.haltestellen).forEach(function (daten) {
			suchform(daten.name).split(" ").forEach(function (wort) { ottoHaltestellenWoerter.add(wort); });
		});
	}
	return ottoHaltestellenWoerter || new Set();
}

// Ein Wort verbessern: Umlaute als ae/oe/ue, Abkürzung, Tippfehler.
function verbessertesWort(wort) {
	if (!wort || /\d/.test(wort) || wort.length < 2) {
		return wort;
	}
	if (OTTO_ABKUERZUNGEN[wort]) {
		return OTTO_ABKUERZUNGEN[wort];
	}
	const bekannt = new Set(OTTO_WORTSCHATZ);
	if (bekannt.has(wort) || haltestellenWoerter().has(wort) || OTTO_ALLTAGSWOERTER.has(wort) || OTTO_FUELLWOERTER.includes(wort)) {
		return wort;
	}
	// „naechste“, „stoerung“, „puenktlich“ → „nachste“, „storung“, „punktlich“
	const ohneUmlautSchreibung = wort.replace(/ae/g, "a").replace(/oe/g, "o").replace(/ue/g, "u");
	if (bekannt.has(ohneUmlautSchreibung)) {
		return ohneUmlautSchreibung;
	}
	const grenze = erlaubteFehler(wort.length);
	if (!grenze) {
		return wort;
	}
	let bestes = null;
	let besterAbstand = grenze + 1;
	OTTO_WORTSCHATZ.forEach(function (kandidat) {
		// Fehlergrenze gilt für BEIDE Wörter (sonst würde aus „hasselbachplaz“ ein kurzes Wort wie „weg“).
		const kandidatGrenze = Math.min(grenze, erlaubteFehler(kandidat.length));
		const abstand = editierabstand(wort, kandidat, kandidatGrenze);
		if (abstand <= kandidatGrenze && abstand < besterAbstand) {
			besterAbstand = abstand;
			bestes = kandidat;
		}
	});
	return bestes || wort;
}

// Ganzen Text verbessern. Zahlen, Uhrzeiten („18:30“) und Satzzeichen bleiben, wie sie sind.
function korrigiereText(text) {
	return String(text || "")
		.replace(/(\d)([a-zA-ZäöüÄÖÜ])/g, "$1 $2")          // „15mal“ → „15 mal“
		.replace(/\s+/g, " ")
		.trim()
		.split(" ")
		.map(function (stueck) {
			// Wort ohne Satzzeichen am Rand („wann?“ → „wann“)
			const teile = stueck.match(/^([^\p{L}\p{N}]*)([\p{L}\p{N}'’-]*)([^\p{L}\p{N}]*)$/u);
			if (!teile || !teile[2] || /\d/.test(teile[2])) {
				return stueck;
			}
			const einfach = suchform(teile[2]).replace(/\s+/g, "");
			const besser = verbessertesWort(einfach);
			// Nichts zu verbessern → Original behalten (mit Groß-/Kleinschreibung).
			return besser === einfach ? stueck : teile[1] + besser + teile[3];
		})
		.join(" ");
}

// c) Haltestelle trotz Tippfehler finden („hasselbachplaz“, „alte markt“, „universtät“).
//    Vergleicht 1 bis 4 aufeinanderfolgende Wörter mit allen Haltestellennamen.
function haltestelleUngefaehr(text) {
	if (!liniennetz) {
		return null;
	}
	const woerter = suchform(text).split(" ").filter(Boolean);
	const namen = {};
	Object.entries(liniennetz.haltestellen).forEach(function ([id, daten]) {
		const ganz = grundname(daten.name);
		[ganz].concat(ganz.split(/[\/,]/).map(function (teil) { return teil.trim(); }).filter(function (teil) { return teil.length >= 6; }))
			.forEach(function (teil) {
				const name = suchform(teil);
				if (name.length >= 4 && !namen[name]) {
					namen[name] = id;
				}
			});
	});
	let beste = null;
	for (let anzahlWoerter = 4; anzahlWoerter >= 1; anzahlWoerter--) {
		for (let start = 0; start + anzahlWoerter <= woerter.length; start++) {
			const stueck = woerter.slice(start, start + anzahlWoerter).join(" ");
			// Füllwörter allein sind nie eine Haltestelle.
			if (stueck.length < 5 || OTTO_WORTSCHATZ.includes(stueck) || OTTO_FUELLWOERTER.includes(stueck)) {
				continue;
			}
			const grenze = erlaubteFehler(stueck.length);
			Object.keys(namen).forEach(function (name) {
				const abstand = editierabstand(stueck, name, grenze);
				// Je weniger Fehler im Verhältnis zur Länge, desto besser.
				const guete = abstand / name.length;
				if (abstand <= grenze && (!beste || guete < beste.guete || (guete === beste.guete && name.length > beste.laenge))) {
					beste = { guete: guete, laenge: name.length, id: namen[name] };
				}
			});
		}
	}
	return beste ? haltestellenOrt(beste.id) : null;
}

// d) Zahlwörter → Ziffern („zweimal“ → „2 mal“, „fünfzehn“ → „15“, „twice“ → „2 times“)
const OTTO_ZAHLWOERTER = {
	ein: 1, eine: 1, einen: 1, eins: 1, einmal: "1 mal", zwei: 2, zweimal: "2 mal", drei: 3, dreimal: "3 mal", vier: 4, viermal: "4 mal",
	funf: 5, funfmal: "5 mal", sechs: 6, sechsmal: "6 mal", sieben: 7, siebenmal: "7 mal", acht: 8, achtmal: "8 mal", neun: 9, zehn: 10, zehnmal: "10 mal",
	elf: 11, zwolf: 12, dreizehn: 13, vierzehn: 14, funfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19, zwanzig: 20,
	dreissig: 30, vierzig: 40, funfzig: 50, paar: 3, one: 1, once: "1 times", two: 2, twice: "2 times", three: 3, four: 4, five: 5, six: 6,
	seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30
};

// Wie viele Fahrten im Monat? Versteht z. B.:
// „10 mal pro woche“, „15mal die woche“, „2 tage pro woche“, „zweimal täglich“, „jeden tag zur arbeit“,
// „werktags hin und zurück“, „nur am wochenende“, „3-5 mal die woche“, „40 fahrten im monat“, „ist immer unterschiedlich“.
// Ergebnis: { fahrten, erklaerung } – oder { unsicher: true } – oder null (keine Häufigkeit im Text).
function fahrtenProMonat(text) {
	let einfach = " " + suchform(String(text).replace(/(\d)([a-zA-Z])/g, "$1 $2")) + " ";
	Object.keys(OTTO_ZAHLWOERTER).forEach(function (wort) {
		einfach = einfach.replace(new RegExp(" " + wort + " ", "g"), " " + OTTO_ZAHLWOERTER[wort] + " ");
	});
	einfach = einfach.replace(/\b(\d+) ?x\b/g, "$1 mal").replace(/\s+/g, " ");
	const unsicher = /unterschiedlich|unregelmassig|verschieden|mal mehr mal weniger|kommt drauf an|keine ahnung|weiss nicht|weiss ich nicht|varies|different|irregular|depends|not sure|dont know/.test(einfach);
	// Zeitraum: „pro/die/im/am/jeden … Woche/Monat/Jahr/Tag“ oder „wöchentlich/täglich …“.
	// (Das Wort „Tage“ in „2 Tage“ ist die Einheit, nicht der Zeitraum.)
	const zeitraumWort = einfach.match(/\b(?:pro|die|im|in der|am|a|an|per|jede[nrs]?|every|each|the|in|einer|einem)\s+(woche|monat|jahr|tag|week|month|year|day)\b/);
	const zeitraumNamen = { woche: "woche", week: "woche", monat: "monat", month: "monat", jahr: "jahr", year: "jahr", tag: "tag", day: "tag" };
	let zeitraum = zeitraumWort ? zeitraumNamen[zeitraumWort[1]] : null;
	if (!zeitraum) {
		if (/\b(wochentlich|weekly|woche|week)\b/.test(einfach)) {
			zeitraum = "woche";
		} else if (/\b(monatlich|monthly|monat|month)\b/.test(einfach)) {
			zeitraum = "monat";
		} else if (/\b(jahrlich|yearly|jahr|year)\b/.test(einfach)) {
			zeitraum = "jahr";
		} else if (/\b(taglich|daily)\b/.test(einfach)) {
			zeitraum = "tag";
		}
	}
	const nurHin = /\b(nur hin|nur eine richtung|one way|einfache fahrt)\b/.test(einfach);
	// Zahl (oder Spanne „3 bis 5“) mit Einheit: Fahrten oder Tage
	const spanne = einfach.match(/\b(\d+) ?(?:bis|-|oder|to|or) ?(\d+)\b/);
	const mitEinheit = einfach.match(/\b(\d+) (mal|fahrten|fahrt|times|trips|rides|tage|tag|days|day|werktage)\b/);
	let zahl = spanne ? (Number(spanne[1]) + Number(spanne[2])) / 2 : mitEinheit ? Number(mitEinheit[1]) : null;
	let einheit = mitEinheit ? (/^(tage|tag|days|day|werktage)$/.test(mitEinheit[2]) ? "tage" : "fahrten") : null;
	if (spanne && !einheit) {
		const nachSpanne = einfach.slice(einfach.indexOf(spanne[0]) + spanne[0].length);
		einheit = /^ ?(tage|tag|days|werktage)\b/.test(nachSpanne) ? "tage" : "fahrten";
	}
	// Ohne Zahl: typische Wörter
	if (zahl === null) {
		if (/\b(jeden tag|taglich|every day|daily)\b/.test(einfach)) {
			zahl = 30; einheit = "tage"; zeitraum = "monat";
		} else if (/\b(werktags|werktag|montag bis freitag|mo bis fr|unter der woche|weekdays|zur arbeit|zur schule|zur uni|pendle\w*|commute\w*)\b/.test(einfach)) {
			zahl = 22; einheit = "tage"; zeitraum = "monat";
		} else if (/\b(wochenende|weekend|weekends)\b/.test(einfach)) {
			zahl = 8; einheit = "tage"; zeitraum = "monat";
		} else if (/\b(selten|rarely|ab und zu|manchmal|sometimes|gelegentlich)\b/.test(einfach)) {
			zahl = 4; einheit = "fahrten"; zeitraum = "monat";
		} else if (/^ \d{1,2} $/.test(einfach)) {
			// Nur eine Zahl als Antwort auf „Wie oft pro Woche?“
			zahl = Number(einfach.trim()); einheit = "fahrten"; zeitraum = "woche";
		}
	}
	if (zahl === null) {
		return unsicher ? { unsicher: true } : null;
	}
	zeitraum = zeitraum || "woche";
	// „2 mal am tag“: ohne Angabe der Tage → an ca. 22 Werktagen
	const tageImMonat = /jeden tag|every day|taglich am wochenende/.test(einfach) ? 30 : 22;
	const faktor = { woche: 4.3, monat: 1, jahr: 1 / 12, tag: tageImMonat }[zeitraum];
	let fahrten;
	let erklaerung;
	if (einheit === "tage") {
		// Tage pro Woche/Monat: an jedem Tag hin und zurück = 2 Fahrten.
		// „2 Tage am Tag“ gibt es nicht – dann sind Tage pro Woche gemeint.
		if (zeitraum === "tag") {
			zeitraum = "woche";
		}
		const tage = zahl * { woche: 4.3, monat: 1, jahr: 1 / 12 }[zeitraum];
		fahrten = Math.round(tage * (nurHin ? 1 : 2));
		erklaerung = ot("Ich rechne mit " + formatZahl(zahl) + (zahl === 1 ? " Tag" : " Tagen") + " pro " + { woche: "Woche", monat: "Monat", jahr: "Jahr", tag: "Tag" }[zeitraum] + (nurHin ? " (nur eine Richtung)" : ", jeweils hin und zurück") + " – das sind etwa " + fahrten + " Fahrten im Monat.",
			"I'm assuming " + formatZahl(zahl) + (zahl === 1 ? " day" : " days") + " per " + { woche: "week", monat: "month", jahr: "year", tag: "day" }[zeitraum] + (nurHin ? " (one way)" : ", there and back each time") + " – that's about " + fahrten + " trips a month.",
			"Sie fahren an " + formatZahl(zahl) + " Tagen. Hin und zurück. Das sind etwa " + fahrten + " Fahrten im Monat.");
	} else {
		fahrten = Math.round(zahl * faktor);
		erklaerung = ot("Ich rechne mit " + formatZahl(zahl) + " Fahrten pro " + { woche: "Woche", monat: "Monat", jahr: "Jahr", tag: "Tag (an ca. " + tageImMonat + " Tagen)" }[zeitraum] + " – das sind etwa " + fahrten + " Fahrten im Monat.",
			"I'm assuming " + formatZahl(zahl) + " trips per " + { woche: "week", monat: "month", jahr: "year", tag: "day (on about " + tageImMonat + " days)" }[zeitraum] + " – that's about " + fahrten + " trips a month.",
			"Sie fahren etwa " + fahrten + " mal im Monat.");
	}
	return { fahrten: Math.max(1, fahrten), erklaerung: erklaerung, unsicher: unsicher || !!spanne };
}

// 2.5 → „2,5“ (Deutsch) bzw. „2.5“ (Englisch)
function formatZahl(zahl) {
	const text = String(Math.round(zahl * 10) / 10);
	return ottoAufEnglisch() ? text : text.replace(".", ",");
}

// Steht im Text eine Häufigkeit, die nach dem Ticket-Berater klingt?
function istHaeufigkeitsFrage(text) {
	const einfach = suchform(String(text).replace(/(\d)([a-zA-Z])/g, "$1 $2"));
	const ticketWort = /\b(ticket\w*|fahrkarte\w*|lohnt|kost\w*|gunstig\w*|billig\w*|abo|fahre|pendle|cheap\w*|worth|travel|commute|ride|monatskarte|deutschlandticket)\b/.test(einfach);
	const zahlWort = "(\\d+|ein|zwei|drei|vier|funf|sechs|sieben|acht|neun|zehn|elf|zwolf|funfzehn|zwanzig|paar|one|two|three|four|five|ten)";
	const haeufigkeit = new RegExp("\\b" + zahlWort + " ?(mal|x|fahrten|tage?|werktage|times|trips|rides|days?)\\b.*\\b(woche|monat|tag|jahr|week|month|day|year)\\b|\\b(zweimal|dreimal|viermal|funfmal|einmal|twice|once) (die|pro|in der|am|im|a|per|taglich|daily)\\b").test(einfach);
	return haeufigkeit || (ticketWort && /\b(jeden tag|taglich|werktags|wochenende|every day|daily|weekdays|weekends|unterschiedlich|unregelmassig)\b/.test(einfach));
}

// Mehrere Fragen in einem Satz („abfahrten hasselbachplatz und was kostet ein ticket“) trennen.
function teileFrage(frage) {
	const teile = frage.split(/\s*(?:[?!;]+|\.\s+|\s(?:und|and|außerdem|ausserdem|also|plus)\s(?=(?:was|wie|wann|wo|welche|gibt|ist|kann|what|how|when|where|which|is|can|abfahrt|stor|preis)))\s*/i)
		.map(function (teil) { return teil.trim(); })
		.filter(function (teil) { return teil.split(" ").length >= 2; });
	if (teile.length < 2) {
		return [frage];
	}
	// Nur trennen, wenn jeder Teil für sich verstanden wird – und es verschiedene Themen sind.
	const absichten = teile.map(function (teil) { return erkenneAbsicht(korrigiereText(teil)); });
	if (absichten.includes("suche") || new Set(absichten).size < 2) {
		return [frage];
	}
	return teile.slice(0, 3);
}

function erkenneAbsicht(text) {
	const einfach = suchform(text);
	// „Hallo Otto, wann fährt die 9?“ – den Gruß abschneiden und den Rest verstehen.
	const ohneGruss = einfach.replace(/^(hallo|hi|hey|moin|servus|huhu|guten (tag|morgen|abend)|hello|good (morning|afternoon|evening))( otto)?\s+/, "");
	if (ohneGruss !== einfach && ohneGruss.split(" ").length >= 2) {
		return erkenneAbsicht(ohneGruss);
	}
	// Häufigkeit („15 mal pro woche“, „2 tage die woche“) → Ticket-Berater
	if (istHaeufigkeitsFrage(text) && !/\b(von .+ nach|from .+ to)\b/.test(einfach)) {
		return "ticketberater";
	}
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
		// Ganzer Name – oder ein Teil vor „/“ bzw. „,“ („Hauptbahnhof/Kölner Platz“ → „Hauptbahnhof“).
		const ganz = grundname(daten.name);
		const namen = [ganz].concat(ganz.split(/[\/,]/).map(function (teil) { return teil.trim(); }).filter(function (teil) { return teil.length >= 6; }));
		namen.forEach(function (teil, stelle) {
			const name = suchform(teil);
			// Teilnamen zählen etwas weniger als der ganze Name.
			const laenge = name.length - (stelle ? 0.5 : 0);
			if (name.length < 4 || !einfach.includes(" " + name + " ")) {
				return;
			}
			if (!beste || laenge > beste.laenge) {
				beste = { laenge: laenge, ort: haltestellenOrt(id) };
			}
		});
	});
	if (beste) {
		return beste.ort;
	}
	// Sonst: Wörter nach „am/an der/ab/in/für/at“ als Suchtext nehmen.
	const rest = suchform(text).match(/\b(?:am|an der|an|ab|in der|in|fur|von|bei|haltestelle|at|from|stop)\s+(.+)$/);
	if (rest) {
		const gefunden = sucheHaltestellen(rest[1], 1)[0];
		if (gefunden) {
			return haltestellenOrt(gefunden.id);
		}
	}
	// Zuletzt: mit Tippfehlern suchen („hasselbachplaz“).
	return haltestelleUngefaehr(text);
}

// Wurde ein Name genannt, den es als Haltestelle nicht gibt? („abfahrten am damaschkeplatz“)
// Gibt den Namen zurück und eine Antwort mit ähnlichen Haltestellen – oder null.
function unbekannteHaltestelle(frage, vorlage) {
	const rest = String(frage).match(/\b(?:am|an der|an|ab|bei|haltestelle|at|from|stop)\s+([\p{L}][\p{L}\s.\/-]{3,40})[?.!]*$/iu);
	if (!rest) {
		return null;
	}
	const name = rest[1].trim();
	// Ähnliche Haltestellen: gleicher Anfang (erste 4 Buchstaben).
	const aehnlich = sucheHaltestellen(suchform(name).slice(0, 4), 3).map(function (eintrag) { return grundname(eintrag.name); })
		.filter(function (eintrag, stelle, liste) { return liste.indexOf(eintrag) === stelle; });
	if (vorlage) {
		warteAufAntwort(vorlage);
	}
	return {
		text: ot("Eine Haltestelle „" + name + "“ kenne ich leider nicht." + (aehnlich.length ? " Meintest du eine von diesen?" : " Schreib mir bitte den Namen einer MVB-Haltestelle."),
			"I don't know a stop called \"" + name + "\"." + (aehnlich.length ? " Did you mean one of these?" : " Please type the name of an MVB stop."),
			"Die Haltestelle „" + name + "“ kenne ich nicht." + (aehnlich.length ? " Meinen Sie diese?" : "")),
		wartet: !!vorlage,
		vorschlaege: aehnlich.length ? aehnlich : ["Hasselbachplatz", "Alter Markt", "Hauptbahnhof"]
	};
}

// Haltestelle als „Ort“ (so, wie ihn die Verbindungssuche und die Abfahrten erwarten).
function haltestellenOrt(id) {
	const daten = haltestelle(id);
	return { id: id, name: daten.name, breitengrad: daten.breitengrad, laengengrad: daten.laengengrad, haltepunkt: daten.haltepunkt, art: "haltestelle" };
}

// Findet einen Ort für Start oder Ziel: zuerst im Liniennetz, sonst per Adress-Suche.
async function findeOrt(text) {
	const sauber = String(text || "").replace(/[?.!,]+$/g, "").replace(/^(der|die|dem|den|zum|zur|the)\s+/i, "").trim();
	if (!sauber) {
		return null;
	}
	// „hier“, „meinem Standort“: den Standort des Geräts nehmen.
	if (/^(hier|meinem standort|mir|my location|here|me)$/i.test(sauber)) {
		const position = await meinStandort().catch(function () { return null; });
		return position ? { name: ot("Mein Standort", "My location"), breitengrad: position.breitengrad, laengengrad: position.laengengrad, art: "adresse" } : null;
	}
	const haltestellen = sucheHaltestellen(sauber, 1);
	if (haltestellen.length) {
		return haltestellenOrt(haltestellen[0].id);
	}
	// Tippfehler im Haltestellennamen? („Univeristät“)
	const ungefaehr = haltestelleUngefaehr(sauber);
	if (ungefaehr) {
		return ungefaehr;
	}
	const orte = await sucheOrte(sauber);
	return orte[0] || null;
}

// Linie im Text finden („Linie 4“, „Bus 52“, „N3“, „line 9“).
function linieImText(text) {
	const treffer = suchform(text).match(/\b(?:linie|strassenbahn|tram|bus|nachtlinie|line|die)?\s*(n?\d{1,3})\b/);
	if (!treffer || !liniennetz) {
		return null;
	}
	const nummer = treffer[1].toUpperCase();
	return liniennetz.linien.find(function (linie) { return String(linie.nummer).toUpperCase() === nummer; }) || null;
}

// Zeitangaben aus dem Text lesen: „um 18 Uhr“, „um 7:30“, „morgen“, „in 20 Minuten“,
// „at 6 pm“, „tomorrow“, „Ankunft um 9“. Gibt den Text OHNE die Zeitangabe zurück.
function zeitAusText(text) {
	let rest = String(text);
	let zeitpunkt = null;
	let ankunft = false;
	const jetzt = new Date();
	// Ankunft gewünscht? („Ankunft um“, „bis 9 Uhr da sein“, „arrive by“)
	if (/\b(ankunft|ankommen|an um|da sein|arrive|arrival|be there)\b/i.test(rest)) {
		ankunft = true;
		rest = rest.replace(/,?\s*\b(mit )?(ankunft|ankommen|da sein|arrive by|arrive at|arrival|be there by|be there at)\b/gi, " ");
	}
	// Tag: morgen / übermorgen / tomorrow
	let tage = 0;
	if (/\bübermorgen\b|\bday after tomorrow\b/i.test(rest)) {
		tage = 2;
	} else if (/\bmorgen\b|\btomorrow\b/i.test(rest)) {
		tage = 1;
	}
	rest = rest.replace(/\b(übermorgen|morgen früh|morgen|day after tomorrow|tomorrow morning|tomorrow|heute|today|tonight|heute abend)\b/gi, function (wort) {
		if (/abend|tonight/i.test(wort) && !zeitpunkt) {
			zeitpunkt = new Date(jetzt);
			zeitpunkt.setHours(19, 0, 0, 0);
		}
		if (/früh|morning/i.test(wort)) {
			zeitpunkt = new Date(jetzt);
			zeitpunkt.setHours(7, 30, 0, 0);
		}
		return " ";
	});
	// In X Minuten / in X Stunden
	const spaeter = rest.match(/\bin (\d{1,3}) ?(minuten|min|minutes|mins|stunden|std|hours?)\b/i);
	if (spaeter) {
		const menge = Number(spaeter[1]) * (/^(stunden|std|hour)/i.test(spaeter[2]) ? 60 : 1);
		zeitpunkt = new Date(jetzt.getTime() + menge * 60000);
		rest = rest.replace(spaeter[0], " ");
	}
	// Uhrzeit: „um 18 Uhr“, „um 7:30“, „at 6 pm“, „18.30 Uhr“, „gegen 8“.
	// Eine Zahl zählt nur als Uhrzeit mit „Uhr/h/am/pm“, mit Minuten oder mit „um/gegen/at …“ davor
	// (sonst wäre „Linie 9“ auch 9 Uhr). „am“ zählt nur am Satzende („9 am“, nicht „9 am Alter Markt“).
	const uhrMuster = /(\d{1,2})(?:[:.](\d{2}))?\s*(uhr|h\b|pm|am(?=\s*(?:$|[?.!,]|tomorrow|today|morgen)))?/gi;
	let uhr = null;
	let vorwort = "";
	for (const treffer of rest.matchAll(uhrMuster)) {
		const davor = rest.slice(0, treffer.index).match(/\b(um|gegen|ab|bis|at|by|around|from)\s*$/i);
		if (treffer[3] || treffer[2] || davor) {
			uhr = treffer;
			vorwort = davor ? davor[0] : "";
			break;
		}
	}
	if (uhr) {
		let stunde = Number(uhr[1]);
		const minute = Number(uhr[2] || 0);
		if (/pm/i.test(uhr[3] || "") && stunde < 12) {
			stunde += 12;
		}
		if (/am/i.test(uhr[3] || "") && stunde === 12) {
			stunde = 0;
		}
		if (stunde < 24 && minute < 60) {
			zeitpunkt = new Date(jetzt);
			zeitpunkt.setHours(stunde, minute, 0, 0);
			// Schon vorbei und kein Tag genannt? Dann ist morgen gemeint.
			if (!tage && zeitpunkt.getTime() < jetzt.getTime() - 30 * 60000) {
				tage = 1;
			}
			// Zeitangabe samt „um“ aus dem Text nehmen.
			rest = rest.slice(0, uhr.index - vorwort.length) + " " + rest.slice(uhr.index + uhr[0].length);
		}
	}
	if (tage) {
		zeitpunkt = zeitpunkt || new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate(), jetzt.getHours(), jetzt.getMinutes());
		zeitpunkt.setDate(zeitpunkt.getDate() + tage);
	}
	return { zeitpunkt: zeitpunkt, ankunft: ankunft && !!zeitpunkt, rest: rest.replace(/\s+/g, " ").trim() };
}

// Wann ist das? „heute“, „morgen“ oder das Datum.
function tagAlsText(datum) {
	const heute = new Date();
	const morgen = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() + 1);
	if (datum.toDateString() === heute.toDateString()) {
		return ot("heute", "today");
	}
	if (datum.toDateString() === morgen.toDateString()) {
		return ot("morgen", "tomorrow");
	}
	return datum.toLocaleDateString(ottoAufEnglisch() ? "en-GB" : "de-DE", { weekday: "long", day: "numeric", month: "long" });
}

// Standort des Geräts (fragt die Person um Erlaubnis).
function meinStandort() {
	return new Promise(function (fertig, fehler) {
		if (!navigator.geolocation) {
			fehler(new Error("kein Standort"));
			return;
		}
		navigator.geolocation.getCurrentPosition(function (position) {
			fertig({ breitengrad: position.coords.latitude, laengengrad: position.coords.longitude });
		}, fehler, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
	});
}

// Die nächsten Haltestellen zu einem Punkt (gleicher Name = eine Haltestelle).
function naechsteHaltestellen(breitengrad, laengengrad, wieviele) {
	const nachName = {};
	Object.entries(liniennetz.haltestellen).forEach(function ([id, daten]) {
		const meter = entfernungInMetern(breitengrad, laengengrad, daten.breitengrad, daten.laengengrad);
		const name = grundname(daten.name);
		if (!nachName[name] || meter < nachName[name].meter) {
			nachName[name] = { id: id, name: name, meter: meter };
		}
	});
	return Object.values(nachName).sort(function (erste, zweite) { return erste.meter - zweite.meter; }).slice(0, wieviele || 3);
}

// Alle Linien an einer Haltestelle (alle Haltepunkte mit demselben Namen).
function linienAmOrt(ort) {
	const name = suchform(grundname(ort.name));
	const linien = [];
	Object.keys(liniennetz.haltestellen).forEach(function (id) {
		if (suchform(grundname(liniennetz.haltestellen[id].name)) !== name) {
			return;
		}
		linienAnHaltestelle(id).forEach(function (linie) {
			if (!linien.includes(linie)) {
				linien.push(linie);
			}
		});
	});
	// Straßenbahn zuerst, dann Bus, dann Nacht – jeweils nach Nummer.
	function rang(linie) {
		return (istNachtlinie(linie.nummer) ? 2000 : linie.verkehrsmittel === "strassenbahn" ? 0 : 1000) + (parseInt(String(linie.nummer).replace(/\D/g, ""), 10) || 0);
	}
	return linien.sort(function (erste, zweite) { return rang(erste) - rang(zweite); });
}

// Die längste Fahrtrichtung einer Linie (für den Linienverlauf).
function laengsteVariante(linie) {
	return linie.varianten.slice().sort(function (erste, zweite) { return zweite.haltestellen.length - erste.haltestellen.length; })[0];
}


/* ---------------------------------------------------------------------
   7. ANTWORTEN MIT ECHTEN DATEN
   Jede Antwort-Funktion bekommt die Frage und gibt zurück:
   { text, zusatz (HTML), vorschlaege, kontext (was sich Otto merkt) }
   --------------------------------------------------------------------- */
async function beantworte(frage, anhaenge) {
	ottoBeschaeftigt = true;
	setzeVorschlaege([]);
	const entferneSchreibt = zeigeSchreibt();
	let absicht = "suche";
	anhaenge = anhaenge || [];
	// Nur Anhänge, kein Text: Otto antwortet nur auf die Anhänge.
	if (!frage && anhaenge.length) {
		await warte(350);
		entferneSchreibt();
		const nurAnhang = anhangAntwort("", anhaenge, "suche");
		await ottoSagt(nurAnhang.text, nurAnhang.zusatz);
		setzeVorschlaege(nurAnhang.vorschlaege || []);
		ottoBeschaeftigt = false;
		return;
	}
	await ladeLiniennetz().catch(function () { return null; });
	// Mehrere Fragen in einer Nachricht? Dann nacheinander beantworten.
	const teile = liniennetz ? teileFrage(frage) : [frage];
	let antwort = null;
	for (let stelle = 0; stelle < teile.length; stelle++) {
		// Ab der zweiten Antwort wieder „OTTO schreibt …“ zeigen.
		const schreibtWeg = stelle === 0 ? entferneSchreibt : zeigeSchreibt();
		const ergebnis = await antwortAuf(teile[stelle]);
		antwort = ergebnis.antwort;
		absicht = ergebnis.absicht;
		// Merken, worum es ging (für Rückfragen).
		merkeKontext(Object.assign({ absicht: absicht }, antwort.kontext || {}));
		if (!antwort.wartet) {
			merkeKontext({ wartet: null });
		}
		// Kurz „schreiben“ lassen, damit es natürlich wirkt.
		await warte(350);
		schreibtWeg();
		await ottoSagt(antwort.text, antwort.zusatz);
	}
	// Text UND Anhänge: zweite kurze Nachricht zu den Anhängen.
	if (anhaenge.length) {
		const zumAnhang = anhangAntwort(frage, anhaenge, absicht);
		await ottoSagt(zumAnhang.text, zumAnhang.zusatz);
	}
	setzeVorschlaege(antwort.vorschlaege || ottoStandardVorschlaege().slice(0, 4));
	ottoBeschaeftigt = false;
}

// Eine einzelne Frage beantworten → { antwort, absicht }
async function antwortAuf(frage) {
	let absicht = "suche";
	try {
		await ladeLiniennetz();
		const vorbereitet = verstehe(frage);
		absicht = vorbereitet.absicht;
		merkeFuerAuswertung(frage, absicht);
		const antwort = await (OTTO_ANTWORTEN[absicht] || OTTO_ANTWORTEN.suche)(vorbereitet.frage);
		return { antwort: antwort, absicht: absicht };
	} catch (fehler) {
		console.warn("OTTO:", fehler);
		return {
			absicht: absicht,
			antwort: {
				text: ot("Da ist gerade etwas schiefgelaufen – die Daten sind im Moment nicht erreichbar. Versuch es bitte gleich noch einmal.",
					"Something went wrong – the data can't be reached right now. Please try again in a moment.",
					"Das hat leider nicht geklappt. Bitte versuchen Sie es gleich noch einmal."),
				vorschlaege: ottoStandardVorschlaege()
			}
		};
	}
}

// Versteht die Frage im Zusammenhang des Gesprächs:
// a) Otto hat eine Rückfrage gestellt („Von wo fährst du los?“) → Antwort einsetzen.
// b) Kurze Anschlussfrage („und am Alter Markt?“, „und die 5?“) → gleiches Thema wie eben.
function verstehe(frage) {
	// Tippfehler, Abkürzungen und „ae/oe/ue“ vorher aufräumen (Abschnitt 6b).
	frage = korrigiereText(frage);
	const kontext = ottoKontext();
	let absicht = erkenneAbsicht(frage);
	const einfach = suchform(frage);
	// a) Rückfrage offen und die Antwort ist kein neues Thema.
	if (kontext.wartet && (absicht === "suche" || absicht === "linie")) {
		const ganzeFrage = kontext.wartet.replace("{}", frage.replace(/[?.!]+$/, ""));
		return { absicht: erkenneAbsicht(ganzeFrage), frage: ganzeFrage };
	}
	// b) Anschlussfrage mit „und …“ / „and …“ / „what about …“
	const anschluss = /^(und|and|what about|how about|auch|und was ist mit|und wie ist es mit)\b/.test(einfach);
	const themen = ["abfahrt", "stoerung", "barrierefrei", "linie", "linienverlauf", "linienAnHalt", "verbindung", "netzausbau"];
	if (kontext.absicht && themen.includes(kontext.absicht) && (anschluss || absicht === "suche") && (linieImText(frage) || haltestelleImText(frage) || /\b(ba ?\d|morgen|tomorrow|uhr|um \d|at \d|pm|am)\b/.test(einfach))) {
		// Verbindung: „und morgen um 8?“ → gleiche Strecke, neue Zeit. „und nach X?“ → gleicher Start.
		if (kontext.absicht === "verbindung" && kontext.start && kontext.ziel) {
			const nach = frage.match(/\b(?:nach|zum|zur|to)\s+(.+)$/i);
			if (nach) {
				return { absicht: "verbindung", frage: ot("von ", "from ") + grundname(kontext.start.name) + ot(" nach ", " to ") + nach[1] };
			}
			const zeit = zeitAusText(frage);
			if (zeit.zeitpunkt) {
				return { absicht: "verbindung", frage: "von " + grundname(kontext.start.name) + " nach " + grundname(kontext.ziel.name) + " " + frage.replace(/^(und|and)\s+/i, "") };
			}
		}
		if (kontext.absicht !== "verbindung") {
			return { absicht: kontext.absicht, frage: frage };
		}
	}
	// b2) Eben ging es um den Ticket-Berater und jetzt kommt eine Häufigkeit („nur am wochenende“, „zweimal täglich“, „ist unterschiedlich“).
	if (["ticketberater", "preis"].includes(kontext.absicht) && absicht === "suche" && fahrtenProMonat(frage)) {
		return { absicht: "ticketberater", frage: frage };
	}
	// c) Abfahrten / Barrierefreiheit / Linien ohne Haltestelle: die zuletzt genannte nehmen.
	// (Nicht, wenn ein anderer, unbekannter Name genannt wurde: „… am Damaschkeplatz“.)
	if (["abfahrt", "barrierefrei", "linienAnHalt"].includes(absicht) && !haltestelleImText(frage) && kontext.haltestelle && !/\b(allgemein|general)\b/.test(einfach) &&
		!/\b(am|an der|an|ab|bei|haltestelle|at|from)\s+\p{L}{4,}/iu.test(frage)) {
		return { absicht: absicht, frage: frage + " " + grundname(kontext.haltestelle.name) };
	}
	// d) „Wo fährt sie lang?“ – Linie von eben.
	if (absicht === "linienverlauf" && !linieImText(frage) && kontext.linie) {
		const linie = linieMitKennung(kontext.linie);
		if (linie) {
			return { absicht: absicht, frage: frage + " Linie " + linie.nummer };
		}
	}
	return { absicht: absicht, frage: frage };
}

const OTTO_ANTWORTEN = {
	// ---- Kleine Gespräche ----
	gruss: async function () {
		const stunde = new Date().getHours();
		const gruss = stunde < 11 ? ot("Guten Morgen", "Good morning") : stunde < 18 ? ot("Hallo", "Hello") : ot("Guten Abend", "Good evening");
		return { text: gruss + ot("! Wobei kann ich helfen?", "! How can I help?", "! Was möchten Sie wissen?"), vorschlaege: ottoStandardVorschlaege() };
	},

	dank: async function () {
		return { text: ot("Gern geschehen! Gute Fahrt mit der MVB.", "You're welcome! Have a good trip with MVB.", "Gern! Gute Fahrt!") };
	},

	tschuess: async function () {
		return { text: ot("Tschüss und gute Fahrt! Du findest mich jederzeit hier unten rechts.", "Bye and have a good trip! You'll always find me here in the bottom right corner.", "Tschüss! Gute Fahrt! Sie finden mich immer unten rechts."), vorschlaege: [] };
	},

	befinden: async function () {
		return { text: ot("Mir geht es bestens, danke! Ich bin ja nie im Stau. Und dir? Wohin soll es heute gehen?", "I'm great, thanks! I never get stuck in traffic. And you? Where are you heading today?", "Mir geht es gut, danke! Wohin möchten Sie fahren?") };
	},

	name: async function () {
		return { text: ot(
			"Ich heiße wie Otto von Guericke – der berühmte Magdeburger Forscher mit den Halbkugeln. Magdeburg ist ja auch die Ottostadt. Und wie er bin ich neugierig: Frag mich ruhig alles!",
			"I'm named after Otto von Guericke – Magdeburg's famous scientist with the hemispheres. Magdeburg even calls itself the Ottostadt. And like him, I'm curious: ask me anything!",
			"Mein Name kommt von Otto von Guericke. Er war ein Forscher aus Magdeburg. Darum heißt Magdeburg auch Ottostadt.") };
	},

	mensch: async function () {
		return { text: ot(
			"Ich bin kein Mensch, sondern ein Computer-Programm. Ich laufe direkt in deinem Browser und schaue für dich in die echten Daten dieser Webseite: Fahrplan, Live-Abfahrten, Störungen und alle MVB-Seiten. Bei kniffligen Fällen hilft dir das Service-Team.",
			"I'm not a human but a computer program. I run right in your browser and look up the real data of this website for you: timetable, live departures, disruptions and all MVB pages. For tricky cases, the service team is happy to help.",
			"Ich bin kein Mensch. Ich bin ein Computer-Programm. Ich suche für Sie in den Daten von der MVB. Bei schweren Fragen hilft Ihnen das Service-Team."),
			zusatz: ottoKnoepfe([{ text: ot("Kontakt", "Contact"), frage: ot("Kontakt zum Kundenservice", "Contact customer service", "Kontakt zum Kundenservice") }]) };
	},

	witz: async function () {
		const witze = [
			[
				"Treffen sich zwei Straßenbahnen. Sagt die eine: „Fährst du heute auch die 9?“ – „Nein, ich bin heute auf der Schiene.“",
				"Why did the tram break up with the bus? It wanted someone who stays on track."
			],
			[
				"Was ist das Lieblingsessen einer Straßenbahn? Gleis-Suppe – am liebsten mit Schienen-Einlage.",
				"What do you call a tram that sings? A track-star."
			],
			[
				"Warum fahren Busse nie in Urlaub? Sie haben schon genug Haltestellen gesehen.",
				"Why don't buses ever get lost? Because they always know their next stop."
			]
		];
		const witz = witze[Math.floor(Math.random() * witze.length)];
		return { text: ot(witz[0], witz[1]), vorschlaege: [ot("Noch ein Witz", "Another joke"), ot("Aktuelle Störungen", "Current disruptions")] };
	},

	zeit: async function () {
		const jetzt = new Date();
		const datum = jetzt.toLocaleDateString(ottoAufEnglisch() ? "en-GB" : "de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
		return {
			text: ot("Es ist " + ottoUhr(jetzt) + ", heute ist " + datum + ".", "It's " + ottoUhr(jetzt) + ", today is " + datum + ".", "Es ist " + ottoUhr(jetzt) + ". Heute ist " + datum + "."),
			vorschlaege: [ot("Abfahrten in meiner Nähe", "Departures near me"), ot("Aktuelle Störungen", "Current disruptions")]
		};
	},

	wetter: async function () {
		return { text: ot(
			"Das Wetter kann ich leider nicht vorhersagen. Aber eins weiß ich: In Bahn und Bus bleibst du trocken! Bei Sturm oder Glätte stehen mögliche Einschränkungen sofort unter den Störungen.",
			"I can't forecast the weather, unfortunately. But I do know this: you'll stay dry on trams and buses! In storms or icy conditions, any restrictions appear right away under disruptions.",
			"Das Wetter kenne ich nicht. Bei Sturm oder Eis kann es Probleme geben. Das steht dann bei den Störungen."),
			zusatz: ottoKnoepfe([{ text: ot("Aktuelle Störungen", "Current disruptions"), frage: ot("Aktuelle Störungen", "Current disruptions") }]) };
	},

	wer: async function () {
		const themen = [
			[ot("Live-Abfahrten", "Live departures"), ot("Abfahrten am Alter Markt", "Departures at Alter Markt")],
			[ot("Verbindungen, auch mit Uhrzeit", "Journeys, also at a set time"), ot("Von Hauptbahnhof nach Universität morgen um 8 Uhr", "From Hauptbahnhof to Universität tomorrow at 8 am")],
			[ot("Haltestellen in deiner Nähe", "Stops near you"), ot("Haltestelle in meiner Nähe", "Stops near me")],
			[ot("Störungen und Baustellen", "Disruptions and construction"), ot("Störungen Linie 9", "Disruptions line 9")],
			[ot("Linienverläufe", "Line routes"), ot("Wo fährt die Linie 4 lang?", "Route of line 4")],
			[ot("Linien an einer Haltestelle", "Lines at a stop"), ot("Welche Linien fahren am Hasselbachplatz?", "Which lines stop at Hasselbachplatz?")],
			[ot("Fahrpreise und Ticket-Berater", "Fares and ticket advisor"), ot("Ich fahre 10 mal pro Woche", "I travel 10 times a week")],
			[ot("Netzausbau und Bautagebuch", "Network expansion and construction diary"), ot("Wie weit ist der Netzausbau?", "How far is the network expansion?")],
			[ot("Barrierefreiheit", "Accessibility"), ot("Ist der Hauptbahnhof barrierefrei?", "Is Hauptbahnhof accessible?")],
			[ot("Einstellungen der Webseite", "Website settings"), ot("Dunkler Modus", "Dark mode")]
		];
		return {
			text: ot(
				"Ich bin OTTO, der digitale Assistent der MVB. Ich verstehe Deutsch und Englisch, merke mir, worüber wir sprechen („und zurück?“), und antworte mit echten Daten. Das kann ich zum Beispiel:",
				"I'm OTTO, MVB's digital assistant. I understand German and English, remember what we're talking about (\"and back?\") and answer with real data. For example, I can help with:",
				"Ich bin OTTO. Ich helfe Ihnen bei diesen Fragen:"),
			zusatz: ottoListe(themen.map(function (thema) {
				return { html: '<span class="otto-zeile-text">' + sichererText(thema[0]) + "<small>„" + sichererText(thema[1]) + "“</small></span>", frage: thema[1] };
			})),
			vorschlaege: ottoStandardVorschlaege()
		};
	},

	datenschutz: async function () {
		const jetzt = ottoEinwilligung();
		return {
			text: ot("Du hast der Auswertung " + (jetzt === "ja" ? "zugestimmt" : "nicht zugestimmt") + ". Du kannst deine Wahl jederzeit ändern. Ich laufe komplett in deinem Browser – das Gespräch verschwindet, wenn du den Tab schließt.",
				"You have " + (jetzt === "ja" ? "agreed" : "not agreed") + " to the analysis. You can change your choice at any time. I run entirely in your browser – the conversation disappears when you close the tab.",
				"Sie haben " + (jetzt === "ja" ? "Ja" : "Nein") + " gesagt. Sie können das ändern. Das Gespräch ist weg, wenn Sie die Seite schließen."),
			zusatz: ottoKnoepfe([
				{ text: jetzt === "ja" ? ot("Auswertung ablehnen", "Decline analysis", "Nein sagen") : ot("Auswertung erlauben", "Allow analysis", "Ja sagen"), aktion: jetzt === "ja" ? "einwilligung-nein" : "einwilligung-ja" },
				{ text: ot("Datenschutzerklärung", "Privacy policy", "Datenschutz"), adresse: "seite.html?id=datenschutzbestimmungen", art: "umrandet" }
			])
		};
	},

	// ---- Einstellungen: Dunkler Modus, Sprache ----
	einstellung: async function (frage) {
		const einfach = suchform(frage);
		if (/dunkl|dunkel|dark|nachtmodus/.test(einfach) || /helle?[rn]? modus|light ?mode/.test(einfach)) {
			const dunkel = /dunkl|dunkel|dark|nachtmodus/.test(einfach);
			speichere("farbschema", dunkel ? "dunkel" : "hell");
			setzeFarbschema();
			return { text: dunkel
				? ot("Erledigt – der dunkle Modus ist an. Schont die Augen am Abend.", "Done – dark mode is on. Easier on the eyes in the evening.", "Fertig. Die Seite ist jetzt dunkel.")
				: ot("Erledigt – die Seite ist wieder hell.", "Done – the page is light again.", "Fertig. Die Seite ist jetzt hell.") };
		}
		let neu = null;
		if (/einfache sprache|leichte sprache|simple|easy language|plain language/.test(einfach)) {
			neu = "einfach";
		} else if (/(englisch|english)/.test(einfach) && !/^(sprichst|do you speak)/.test(einfach)) {
			neu = "en";
		} else if (/(deutsch|german|normale sprache)/.test(einfach) && !/^(sprichst|do you speak)/.test(einfach)) {
			neu = "de";
		}
		if (!neu) {
			return {
				text: ot("Ja! Ich spreche Deutsch, Englisch und Einfache Sprache. Soll ich die ganze Webseite umstellen?", "Yes! I speak German, English and simple German. Shall I switch the whole website?", "Ja. Ich kann Deutsch, Englisch und Einfache Sprache."),
				zusatz: ottoKnoepfe([{ text: "English", frage: "switch to English" }, { text: "Deutsch", frage: "auf Deutsch" }, { text: "Einfache Sprache", frage: "Einfache Sprache" }])
			};
		}
		if (neu === aktuelleSprache()) {
			return { text: ot("Die Webseite ist schon auf Deutsch.", "The website is already in English.", "Die Seite ist schon in Einfacher Sprache.") };
		}
		// Kurz Bescheid sagen, dann neu laden (das Gespräch bleibt erhalten, Abschnitt 1).
		setTimeout(function () { wechsleSprache(neu); }, 1600);
		return { text: { en: "Switching to English – one moment …", de: "Ich stelle auf Deutsch um – einen Moment …", einfach: "Ich stelle auf Einfache Sprache um. Einen Moment bitte." }[neu], vorschlaege: [] };
	},

	// ---- Navigation auf der Webseite ----
	navigation: async function (frage) {
		const einfach = suchform(frage);
		const seiten = [
			[/netzausbau|bautagebuch|nord sud|bauabschnitt/, ot("Netzausbau", "Network expansion"), "netzausbau.html"],
			[/karte|map|plan/, ot("Interaktive Karte", "Interactive map", "Karte"), "karte.html"],
			[/linien|lines|netz/, ot("Netz & Linien", "Network & lines", "Alle Linien"), "linien.html"],
			[/abfahrt|departure|tafel/, ot("Abfahrten", "Departures"), "abfahrten.html"],
			[/verbindung|fahrplan|journey|planner/, ot("Verbindungen", "Journeys", "Fahrt suchen"), "verbindungen.html"],
			[/verkaufsstelle|sales|kundenzentrum/, ot("Verkaufsstellen", "Sales points", "Hier gibt es Fahrkarten"), "tickets.html#verkaufsstellen"],
			[/preis|ticket|fahrkarte|tarif|fare/, ot("Fahrpreise", "Fares", "Fahrkarten"), "tickets.html"],
			[/stor|disruption|baustelle/, ot("Störungen", "Disruptions", "Probleme"), "stoerungen.html"],
			[/neuigkeit|news|presse|aktuelles/, ot("Neuigkeiten", "News"), "neuigkeiten.html"],
			[/bewerb|apply/, ot("Bewerbung", "Application"), "bewerbung.html"],
			[/karriere|job|stellen|career/, ot("Karriere", "Careers", "Arbeit bei der MVB"), "karriere.html"],
			[/konto|login|anmeld|account|profil/, ot("Mein Konto", "My account"), "konto.html"],
			[/zukunft|projekt|future/, ot("Zukunftsprojekte", "Future projects"), "zukunft.html"],
			[/unternehmen|uber (uns|die mvb)|about|company/, ot("Unternehmen", "Company"), "unternehmen.html"],
			[/service|haufige fragen|faq/, ot("Service", "Service", "Hilfe"), "service.html"],
			[/impressum|imprint/, ot("Impressum", "Imprint"), "seite.html?id=impressum"],
			[/datenschutz|privacy/, ot("Datenschutz", "Privacy"), "seite.html?id=datenschutzbestimmungen"],
			[/startseite|home/, ot("Startseite", "Home"), "index.html"]
		];
		const ohneVerb = einfach.replace(/^(wo finde ich|zeig( mir)?|offne|gehe? zu|bring mich zu|wo ist die seite|where (can|do) i find|show me|open|go to|take me to)\s*/, "");
		const seite = seiten.find(function (eintrag) { return eintrag[0].test(ohneVerb); });
		// Keine Seite genannt („Zeig mir Abfahrten am Alter Markt“ ist auch eine Seite – aber mit Haltestelle lieber gleich antworten).
		if (!seite || haltestelleImText(frage) || linieImText(ohneVerb)) {
			const andere = erkenneAbsicht(ohneVerb);
			return await (OTTO_ANTWORTEN[andere === "navigation" ? "suche" : andere] || OTTO_ANTWORTEN.suche)(ohneVerb || frage);
		}
		return {
			text: ot("Hier geht es zur Seite „" + seite[1] + "“:", "Here's the \"" + seite[1] + "\" page:", "Hier ist die Seite „" + seite[1] + "“:"),
			zusatz: ottoKnoepfe([{ text: seite[1], adresse: seite[2], art: "gruen" }])
		};
	},

	// ---- Abfahrten ----
	abfahrt: async function (frage) {
		const ort = haltestelleImText(frage);
		const unbekannt = !ort && unbekannteHaltestelle(frage, ot("Abfahrten an {}", "Departures at {}"));
		if (unbekannt) {
			return unbekannt;
		}
		if (!ort) {
			warteAufAntwort(ot("Abfahrten an {}", "Departures at {}"));
			return {
				text: ot("An welcher Haltestelle? Schreib mir einfach den Namen – oder ich suche die nächste Haltestelle bei dir.",
					"At which stop? Just type its name – or I can find the stop nearest to you.",
					"An welcher Haltestelle? Schreiben Sie den Namen."),
				wartet: true,
				vorschlaege: [ot("Haltestelle in meiner Nähe", "Stops near me"), "Hasselbachplatz", "Alter Markt", ot("Hauptbahnhof", "Hauptbahnhof")]
			};
		}
		const zeit = zeitAusText(frage);
		const ergebnis = await ladeAbfahrten(ort, zeit.zeitpunkt || undefined);
		const ab = zeit.zeitpunkt ? zeit.zeitpunkt.getTime() : Date.now() - 60000;
		// Nur eine Linie gewünscht? („Wann kommt die 9 am Alter Markt?“)
		const linie = linieImText(zeit.rest);
		const naechste = ergebnis.liste
			.filter(function (abfahrt) { return new Date(abfahrt.zeit).getTime() > ab; })
			.filter(function (abfahrt) { return !linie || String(abfahrt.linie.nummer).toUpperCase() === String(linie.nummer).toUpperCase(); })
			.sort(function (erste, zweite) { return new Date(erste.zeit) - new Date(zweite.zeit); })
			.slice(0, 6);
		const name = grundname(ort.name);
		const kontext = { haltestelle: ort, linie: linie ? linie.kennung : ottoKontext().linie };
		const tafel = { text: ot("Abfahrtstafel öffnen", "Open departure board", "Alle Abfahrten"), adresse: "abfahrten.html?haltestelle=" + encodeURIComponent(ort.id) };
		if (!naechste.length) {
			return {
				text: linie
					? ot("Die Linie " + linie.nummer + " fährt an der Haltestelle " + name + " in den nächsten 90 Minuten nicht ab.", "Line " + linie.nummer + " doesn't leave from " + name + " in the next 90 minutes.", "Die Linie " + linie.nummer + " fährt bald nicht an der Haltestelle " + name + ".")
					: ot("An der Haltestelle " + name + " fährt in den nächsten 90 Minuten nichts mehr ab.", "Nothing leaves from " + name + " in the next 90 minutes.", "An der Haltestelle " + name + " fährt bald nichts."),
				zusatz: ottoKnoepfe([tafel]), kontext: kontext
			};
		}
		const zeilen = naechste.map(function (abfahrt) {
			const minuten = minutenBis(abfahrt.zeit);
			const wann = abfahrt.faelltAus ? '<span class="otto-ausfall">' + ot("fällt aus", "cancelled") + "</span>"
				: minuten <= 0 ? ot("jetzt", "now") : minuten < 60 ? ot("in " + minuten + " Min.", "in " + minuten + " min") : uhrzeit(abfahrt.zeit);
			const verspaetung = abfahrt.verspaetungInMinuten > 0 && !abfahrt.faelltAus ? ' <small class="otto-spaet">+' + abfahrt.verspaetungInMinuten + "</small>" : "";
			return {
				html: linienZeichen(abfahrt.linie) + '<span class="otto-zeile-text">' + sichererText(abfahrt.richtung) + "</span>" +
					'<span class="otto-zeile-zeit">' + wann + verspaetung + "</span>",
				fahrt: abfahrt.fahrtId ? { linie: abfahrt.linie, richtung: abfahrt.richtung, fahrtId: abfahrt.fahrtId, fahrtQuelle: abfahrt.fahrtQuelle, abHaltestelle: ort.name } : null
			};
		});
		const erste = naechste[0];
		const ersteMinuten = minutenBis(erste.zeit);
		// Für den Vorschlag „Von … nach …“ ein anderes Ziel als die Haltestelle selbst.
		const andererOrt = /hauptbahnhof/i.test(name) ? "Alter Markt" : "Hauptbahnhof";
		const kurz = linie && !erste.faelltAus
			? ot("Die nächste " + linie.nummer + " fährt " + (ersteMinuten <= 0 ? "jetzt" : ersteMinuten < 60 ? "in " + ersteMinuten + " Minuten" : "um " + ottoUhr(erste.zeit)) + " ab " + name + ". ",
				"The next " + linie.nummer + " leaves " + name + " " + (ersteMinuten <= 0 ? "now" : ersteMinuten < 60 ? "in " + ersteMinuten + " minutes" : "at " + ottoUhr(erste.zeit)) + ". ")
			: "";
		return {
			text: kurz + (zeit.zeitpunkt
				? ot("Abfahrten an der Haltestelle " + name + " ab " + ottoUhr(zeit.zeitpunkt) + " (" + tagAlsText(zeit.zeitpunkt) + "):", "Departures from " + name + " from " + ottoUhr(zeit.zeitpunkt) + " (" + tagAlsText(zeit.zeitpunkt) + "):")
				: ot("Die nächsten Abfahrten an der Haltestelle " + name + ". Tipp auf eine Fahrt, um den ganzen Fahrtverlauf zu sehen.",
					"The next departures from " + name + ". Tap a trip to see its full route.",
					"Diese Bahnen und Busse fahren bald an der Haltestelle " + name + ".")),
			zusatz: '<p class="otto-klein">' + barrierefreiheitsZeichen(ort.name) + sichererText(ergebnis.quelle) + " · " + ot("Stand ", "as of ") + ottoUhr(new Date()) + "</p>" +
				ottoListe(zeilen) + ottoKnoepfe([tafel]),
			vorschlaege: [
				ot("Von " + name + " nach " + andererOrt, "From " + name + " to " + andererOrt),
				ot("Linien an " + name, "Lines at " + name),
				ot("Ist " + name + " barrierefrei?", "Is " + name + " accessible?"),
				ot("Störungen an " + name, "Disruptions at " + name)
			],
			kontext: kontext
		};
	},

	// ---- Haltestellen in der Nähe ----
	naehe: async function () {
		let position = null;
		try {
			position = await meinStandort();
		} catch (fehler) {
			warteAufAntwort(ot("Abfahrten an {}", "Departures at {}"));
			return {
				text: ot("Ich kann deinen Standort leider nicht sehen – vielleicht ist die Standortfreigabe aus. Schreib mir einfach, wo du bist (Haltestelle oder Straße).",
					"I can't see your location – maybe location sharing is off. Just tell me where you are (stop or street).",
					"Ich weiß nicht, wo Sie sind. Schreiben Sie mir den Namen von der Haltestelle."),
				wartet: true,
				vorschlaege: ["Hasselbachplatz", "Alter Markt", "Hauptbahnhof"]
			};
		}
		const naechste = naechsteHaltestellen(position.breitengrad, position.laengengrad, 4);
		const erste = naechste[0];
		// Weit weg von Magdeburg? Dann ehrlich sagen.
		if (!erste || erste.meter > 15000) {
			return { text: ot("Du bist gerade nicht in Magdeburg – die nächste MVB-Haltestelle ist über 15 km entfernt.", "You're not in Magdeburg right now – the nearest MVB stop is more than 15 km away.", "Sie sind nicht in Magdeburg. Hier gibt es keine Haltestelle von der MVB.") };
		}
		const zeilen = naechste.map(function (eintrag) {
			const linien = linienAmOrt({ name: eintrag.name }).slice(0, 6).map(function (linie) { return linienZeichen(erstelleLinie(linie.nummer, linie.verkehrsmittel)); }).join("");
			const gehen = Math.max(1, Math.round(eintrag.meter / 80));   // ca. 80 m pro Minute zu Fuß
			return {
				html: '<span class="otto-zeile-text"><strong>' + sichererText(eintrag.name) + "</strong><small>" + Math.round(eintrag.meter / 10) * 10 + " m · " + ot("ca. " + gehen + " Min. zu Fuß", "about " + gehen + " min walk") + "</small></span>" +
					'<span class="otto-linien">' + linien + "</span>",
				frage: ot("Abfahrten an ", "Departures at ") + eintrag.name
			};
		});
		return {
			text: ot("Die nächste Haltestelle ist " + erste.name + " – etwa " + Math.round(erste.meter / 10) * 10 + " m von dir. Tipp auf eine Haltestelle für die Live-Abfahrten:",
				"The nearest stop is " + erste.name + " – about " + Math.round(erste.meter / 10) * 10 + " m away. Tap a stop for live departures:",
				"Die nächste Haltestelle ist " + erste.name + ". Sie ist " + Math.round(erste.meter / 10) * 10 + " Meter weg."),
			zusatz: ottoListe(zeilen) + ottoKnoepfe([{ text: ot("Auf der Karte zeigen", "Show on map"), adresse: "karte.html" }]),
			vorschlaege: [ot("Abfahrten an ", "Departures at ") + erste.name, ot("Von " + erste.name + " nach Hauptbahnhof", "From " + erste.name + " to Hauptbahnhof")],
			kontext: { haltestelle: haltestellenOrt(erste.id) }
		};
	},

	// ---- Verbindungen (mit Uhrzeit, Ankunft, Rückfahrt) ----
	verbindung: async function (frage) {
		const zeit = zeitAusText(frage);
		const text = zeit.rest;
		// „von A nach B“ / „from A to B“ – den Originaltext nehmen, damit Namen richtig geschrieben bleiben.
		let teile = text.match(/(?:von|ab|from)\s+(.+?)\s+(?:nach|zum|zur|zu|bis|to)\s+(.+?)$/i);
		let startText = teile ? teile[1] : null;
		let zielText = teile ? teile[2] : null;
		if (!teile) {
			// Nur ein Ziel genannt („Wie komme ich zum Hauptbahnhof?“, „How do I get to Hauptbahnhof?“)
			const nurZiel = text.match(/(?:nach|zum|zur|zu|bis|to)\s+(.+?)$/i);
			if (nurZiel) {
				zielText = nurZiel[1];
				const bekannt = ottoKontext().haltestelle;
				if (bekannt && grundname(bekannt.name) !== zielText) {
					startText = grundname(bekannt.name);
				} else {
					warteAufAntwort(ot("von {} nach ", "from {} to ") + zielText + (zeit.zeitpunkt ? " " + ot("um ", "at ") + uhrzeit(zeit.zeitpunkt) : ""));
					return {
						text: ot("Gern! Von wo fährst du los?", "Sure! Where are you starting from?", "Gern. Wo fahren Sie los?"),
						wartet: true,
						vorschlaege: [ot("hier", "here"), "Hauptbahnhof", "Hasselbachplatz", "Alter Markt"]
					};
				}
			}
		}
		if (!startText || !zielText) {
			return {
				text: ot("Wohin möchtest du? Schreib mir Start und Ziel, zum Beispiel „von Alter Markt nach Universität um 18 Uhr“.",
					"Where would you like to go? Tell me start and destination, e.g. \"from Alter Markt to Universität at 6 pm\".",
					"Wohin möchten Sie? Schreiben Sie: von … nach … Zum Beispiel: von Alter Markt nach Universität."),
				vorschlaege: [ot("Von Hauptbahnhof nach Universität", "From Hauptbahnhof to Universität"), ot("Von Hasselbachplatz nach Messegelände morgen um 9 Uhr", "From Hasselbachplatz to Messegelände tomorrow at 9 am"), ot("Von hier nach Hauptbahnhof", "From here to Hauptbahnhof")]
			};
		}
		const [start, ziel] = await Promise.all([findeOrt(startText), findeOrt(zielText)]);
		if (!start || !ziel) {
			const fehlt = !start ? startText : zielText;
			return { text: ot("Ich konnte „" + fehlt + "“ leider nicht finden. Probier es mit dem Namen einer Haltestelle oder einer Adresse.", "I couldn't find \"" + fehlt + "\". Try the name of a stop or an address.", "Ich finde „" + fehlt + "“ nicht. Bitte schreiben Sie den Namen von einer Haltestelle.") };
		}
		const verbindungen = await sucheVerbindungen({ start: start, ziel: ziel, zeitpunkt: zeit.zeitpunkt, ankunft: zeit.ankunft });
		// Anfrage merken: Der Knopf „Alle Verbindungen“ öffnet sie auf der Verbindungsseite.
		speichere("letzte-anfrage", { start: start, ziel: ziel, wann: zeit.zeitpunkt ? (zeit.ankunft ? "ankunft" : "abfahrt") : "jetzt", zeit: zeit.zeitpunkt ? datumFuerEingabefeld(zeit.zeitpunkt) : "" });
		const kontext = { start: start, ziel: ziel, haltestelle: start.art === "haltestelle" ? start : ottoKontext().haltestelle };
		const startName = grundname(ohneStadtname(start.name));
		const zielName = grundname(ohneStadtname(ziel.name));
		if (!verbindungen.length) {
			return { text: ot("Für diese Strecke habe ich gerade keine Verbindung gefunden.", "I couldn't find a connection for this trip right now.", "Ich finde keine Fahrt."), zusatz: ottoKnoepfe([{ text: ot("Auf der Verbindungsseite suchen", "Search on the journeys page"), adresse: "verbindungen.html?suchen=ja" }]), kontext: kontext };
		}
		const zeilen = verbindungen.slice(0, 3).map(function (verbindung) {
			const linien = verbindung.abschnitte.filter(function (abschnitt) { return abschnitt.linie; })
				.map(function (abschnitt) { return linienZeichen(abschnitt.linie); }).join("");
			const umstiege = verbindung.umstiege
				? anzahl(verbindung.umstiege, ot("Umstieg", "change"), ot("Umstiege", "changes"))
				: ot("ohne Umstieg", "direct", "ohne Umsteigen");
			return {
				html: '<span class="otto-zeile-text"><strong>' + uhrzeit(verbindung.abfahrt) + " – " + ottoUhr(verbindung.ankunft) + "</strong>" +
					"<small>" + ottoDauer(verbindung.minuten) + " · " + umstiege + "</small></span>" +
					'<span class="otto-linien">' + linien + "</span>",
				adresse: "verbindungen.html?suchen=ja"
			};
		});
		const beste = verbindungen[0];
		const wann = zeit.zeitpunkt && new Date(beste.abfahrt).toDateString() !== new Date().toDateString() ? " (" + tagAlsText(new Date(beste.abfahrt)) + ")" : "";
		return {
			text: ot("Von " + startName + " nach " + zielName + ": Die " + (zeit.zeitpunkt ? "passende" : "nächste") + " Verbindung fährt um " + ottoUhr(beste.abfahrt) + wann + ", kommt um " + ottoUhr(beste.ankunft) + " an und ist " + dauerAlsText(beste.minuten) + " unterwegs.",
				"From " + startName + " to " + zielName + ": the " + (zeit.zeitpunkt ? "best" : "next") + " connection leaves at " + ottoUhr(beste.abfahrt) + wann + ", arrives at " + ottoUhr(beste.ankunft) + " and takes " + ottoDauer(beste.minuten) + ".",
				"Von " + startName + " nach " + zielName + ": Abfahrt um " + ottoUhr(beste.abfahrt) + wann + ". Ankunft um " + ottoUhr(beste.ankunft) + "."),
			zusatz: ottoListe(zeilen) + ottoKnoepfe([{ text: ot("Alle Verbindungen ansehen", "See all journeys", "Alle Fahrten"), adresse: "verbindungen.html?suchen=ja", art: "gruen" }]),
			vorschlaege: [ot("Und zurück?", "And back?"), ot("Und morgen um 8 Uhr?", "And tomorrow at 8 am?"), ot("Was kostet die Fahrt?", "How much is the fare?"), ot("Abfahrten ", "Departures ") + startName],
			kontext: kontext
		};
	},

	// Rückfahrt der letzten Verbindung.
	rueckweg: async function (frage) {
		const kontext = ottoKontext();
		if (!kontext.start || !kontext.ziel) {
			return { text: ot("Zurück von wo? Schreib mir Start und Ziel, z. B. „von Universität nach Hauptbahnhof“.", "Back from where? Tell me start and destination, e.g. \"from Universität to Hauptbahnhof\".", "Von wo möchten Sie zurück? Schreiben Sie: von … nach …") };
		}
		const zeit = zeitAusText(frage);
		const neueFrage = "von " + grundname(ohneStadtname(kontext.ziel.name)) + " nach " + grundname(ohneStadtname(kontext.start.name)) +
			(zeit.zeitpunkt ? " um " + uhrzeit(zeit.zeitpunkt) + (tagAlsText(zeit.zeitpunkt) === ot("morgen", "tomorrow") ? " morgen" : "") : "");
		// Die Orte direkt tauschen (sie sind schon gefunden – auch Adressen).
		const tausch = { start: kontext.ziel, ziel: kontext.start };
		const verbindungen = await sucheVerbindungen({ start: tausch.start, ziel: tausch.ziel, zeitpunkt: zeit.zeitpunkt });
		if (!verbindungen.length) {
			return await OTTO_ANTWORTEN.verbindung(neueFrage);
		}
		speichere("letzte-anfrage", { start: tausch.start, ziel: tausch.ziel, wann: zeit.zeitpunkt ? "abfahrt" : "jetzt", zeit: zeit.zeitpunkt ? datumFuerEingabefeld(zeit.zeitpunkt) : "" });
		const beste = verbindungen[0];
		const zeilen = verbindungen.slice(0, 3).map(function (verbindung) {
			return {
				html: '<span class="otto-zeile-text"><strong>' + uhrzeit(verbindung.abfahrt) + " – " + ottoUhr(verbindung.ankunft) + "</strong><small>" + ottoDauer(verbindung.minuten) + "</small></span>" +
					'<span class="otto-linien">' + verbindung.abschnitte.filter(function (abschnitt) { return abschnitt.linie; }).map(function (abschnitt) { return linienZeichen(abschnitt.linie); }).join("") + "</span>",
				adresse: "verbindungen.html?suchen=ja"
			};
		});
		return {
			text: ot("Und zurück: Von " + grundname(ohneStadtname(tausch.start.name)) + " nach " + grundname(ohneStadtname(tausch.ziel.name)) + " fährt die nächste Verbindung um " + ottoUhr(beste.abfahrt) + ".",
				"And back: from " + grundname(ohneStadtname(tausch.start.name)) + " to " + grundname(ohneStadtname(tausch.ziel.name)) + ", the next connection leaves at " + ottoUhr(beste.abfahrt) + ".",
				"Zurück: Abfahrt um " + ottoUhr(beste.abfahrt) + "."),
			zusatz: ottoListe(zeilen) + ottoKnoepfe([{ text: ot("Alle Verbindungen ansehen", "See all journeys", "Alle Fahrten"), adresse: "verbindungen.html?suchen=ja", art: "gruen" }]),
			kontext: tausch,
			vorschlaege: [ot("Und zurück?", "And back?"), ot("Aktuelle Störungen", "Current disruptions")]
		};
	},

	// ---- Linien an einer Haltestelle ----
	linienAnHalt: async function (frage) {
		const ort = haltestelleImText(frage);
		const unbekannt = !ort && unbekannteHaltestelle(frage, ot("Welche Linien fahren am {}", "Which lines stop at {}"));
		if (unbekannt) {
			return unbekannt;
		}
		if (!ort) {
			warteAufAntwort(ot("Welche Linien fahren am {}", "Which lines stop at {}"));
			return { text: ot("An welcher Haltestelle?", "At which stop?", "An welcher Haltestelle?"), wartet: true, vorschlaege: ["Hasselbachplatz", "Alter Markt", "Hauptbahnhof"] };
		}
		const linien = linienAmOrt(ort);
		const name = grundname(ort.name);
		if (!linien.length) {
			return { text: ot("An der Haltestelle " + name + " halten laut Liniennetz keine MVB-Linien.", "According to the network, no MVB lines stop at " + name + ".", "An der Haltestelle " + name + " hält keine Linie von der MVB."), kontext: { haltestelle: ort } };
		}
		const bahnen = linien.filter(function (linie) { return linie.verkehrsmittel === "strassenbahn" && !istNachtlinie(linie.nummer); });
		const busse = linien.filter(function (linie) { return linie.verkehrsmittel !== "strassenbahn" && !istNachtlinie(linie.nummer); });
		const nacht = linien.filter(function (linie) { return istNachtlinie(linie.nummer); });
		const teile = [];
		if (bahnen.length) {
			teile.push(anzahl(bahnen.length, ot("Straßenbahnlinie", "tram line"), ot("Straßenbahnlinien", "tram lines")));
		}
		if (busse.length) {
			teile.push(anzahl(busse.length, ot("Buslinie", "bus line"), ot("Buslinien", "bus lines")));
		}
		if (nacht.length) {
			teile.push(anzahl(nacht.length, ot("Nachtlinie", "night line"), ot("Nachtlinien", "night lines")));
		}
		return {
			text: ot("An der Haltestelle " + name + " halten " + teile.join(", ").replace(/, ([^,]*)$/, " und $1") + ". Tipp auf eine Linie für ihren Verlauf:",
				teile.join(", ").replace(/, ([^,]*)$/, " and $1").replace(/^./, function (zeichen) { return zeichen.toUpperCase(); }) + " stop at " + name + ". Tap a line for its route:",
				"An der Haltestelle " + name + " halten diese Linien:"),
			zusatz: ottoListe(linien.map(function (linie) {
				const variante = laengsteVariante(linie);
				const ziele = Array.from(new Set(linie.varianten.map(function (eintrag) { return ohneStadtname(eintrag.ziel); }))).slice(0, 2).join(" ⇄ ");
				return {
					html: linienZeichen(erstelleLinie(linie.nummer, linie.verkehrsmittel)) + '<span class="otto-zeile-text">' + sichererText(ziele) + "<small>" + anzahl(variante.haltestellen.length, ot("Halt", "stop"), ot("Halte", "stops")) + "</small></span>",
					adresse: "linien.html?linie=" + encodeURIComponent(linie.kennung)
				};
			})) + barrierefreiheitsZeichen(ort.name),
			vorschlaege: [ot("Abfahrten ", "Departures ") + name, ot("Ist " + name + " barrierefrei?", "Is " + name + " accessible?")],
			kontext: { haltestelle: ort }
		};
	},

	// ---- Linienverlauf ----
	linienverlauf: async function (frage) {
		const linie = linieImText(frage);
		if (!linie) {
			warteAufAntwort(ot("Linienverlauf Linie {}", "Route of line {}"));
			return { text: ot("Welche Linie meinst du?", "Which line do you mean?", "Welche Linie?"), wartet: true, vorschlaege: ["1", "4", "9", "N1"] };
		}
		const variante = laengsteVariante(linie);
		const halte = variante.haltestellen.map(function (id) { return grundname(ohneStadtname(liniennetz.haltestellen[id].name)); });
		const minuten = variante.fahrzeiten && variante.fahrzeiten.length ? variante.fahrzeiten[variante.fahrzeiten.length - 1] : null;
		// Wichtige Zwischenhalte: die mit den meisten Umstiegsmöglichkeiten.
		const knoten = variante.haltestellen.slice(1, -1)
			.map(function (id) { return { name: grundname(ohneStadtname(liniennetz.haltestellen[id].name)), linien: linienAnHaltestelle(id).length }; })
			.sort(function (erste, zweite) { return zweite.linien - erste.linien; })
			.slice(0, 3)
			.map(function (eintrag) { return eintrag.name; });
		const ueber = halte.filter(function (name) { return knoten.includes(name); });
		const zeilen = variante.haltestellen.map(function (id, stelle) {
			const plus = variante.fahrzeiten && variante.fahrzeiten[stelle] !== undefined ? "+" + variante.fahrzeiten[stelle] : "";
			return { html: '<span class="otto-zeile-text">' + sichererText(halte[stelle]) + "</span>" + '<span class="otto-zeile-zeit">' + plus + "</span>", frage: ot("Abfahrten an ", "Departures at ") + halte[stelle] };
		});
		return {
			text: ot(gross(linienName(linie)) + " fährt von " + halte[0] + (ueber.length ? " über " + ueber.join(", ") : "") + " nach " + halte[halte.length - 1] + " – " + halte.length + " Haltestellen" + (minuten ? ", etwa " + minuten + " Minuten" : "") + ".",
				gross(linienName(linie)) + " runs from " + halte[0] + (ueber.length ? " via " + ueber.join(", ") : "") + " to " + halte[halte.length - 1] + " – " + halte.length + " stops" + (minuten ? ", about " + minuten + " minutes" : "") + ".",
				gross(linienName(linie)) + " fährt von " + halte[0] + " nach " + halte[halte.length - 1] + ". Die Fahrt dauert etwa " + (minuten || "?") + " Minuten."),
			zusatz: '<p class="otto-linien">' + linienZeichen(erstelleLinie(linie.nummer, linie.verkehrsmittel), "gross") + "</p>" +
				'<details class="otto-aufklapp"><summary>' + ot("Alle " + halte.length + " Haltestellen", "All " + halte.length + " stops") + "</summary>" + ottoListe(zeilen) + "</details>" +
				ottoKnoepfe([
					{ text: ot("Linienverlauf ansehen", "View line route", "Linie ansehen"), adresse: "linien.html?linie=" + encodeURIComponent(linie.kennung), art: "gruen" },
					{ text: ot("Auf der Karte", "On the map"), adresse: "karte.html?linie=" + encodeURIComponent(linie.kennung) }
				]),
			vorschlaege: [ot("Störungen Linie ", "Disruptions line ") + linie.nummer, ot("Abfahrten ", "Departures ") + halte[0]],
			kontext: { linie: linie.kennung }
		};
	},

	// ---- Störungen ----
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
		const worum = linie ? ot("die Linie ", "line ") + linie.nummer : ort ? ot("die Haltestelle ", "the stop ") + grundname(ort.name) : "";
		const kontext = linie ? { linie: linie.kennung } : ort ? { haltestelle: ort } : {};
		if (!liste.length) {
			return {
				text: worum
					? ot("Für " + worum + " sind gerade keine Störungen oder Baumaßnahmen gemeldet.", "No disruptions or construction work are reported for " + worum + " right now.", "Für " + worum + " gibt es gerade keine Probleme.")
					: ot("Gerade sind keine Störungen gemeldet. Gute Fahrt!", "No disruptions are reported right now. Have a good trip!", "Gerade gibt es keine Probleme. Gute Fahrt!"),
				kontext: kontext
			};
		}
		const zeilen = liste.slice(0, 5).map(function (stoerung) {
			return {
				html: '<span class="otto-zeile-text"><span class="otto-linien">' + linienGruppen(stoerung.linien || []) + "</span>" + sichererText(stoerung.titel) + "</span>",
				adresse: stoerung.kurzname ? "meldung.html?id=" + encodeURIComponent(stoerung.kurzname) : "stoerungen.html"
			};
		});
		return {
			text: (worum ? ot("Für " + worum + " gibt es ", "For " + worum + " there " + (liste.length === 1 ? "is " : "are ")) : ot("Aktuell gibt es ", "There " + (liste.length === 1 ? "is " : "are ") + "currently ")) +
				anzahl(liste.length, ot("Meldung", "notice"), ot("Meldungen", "notices")) + ":" +
				(ottoAufEnglisch() ? " (the notices are only available in German)" : ""),
			zusatz: ottoListe(zeilen) + ottoKnoepfe([{ text: ot("Alle Störungen auf der Karte", "All disruptions on the map", "Alle Probleme auf der Karte"), adresse: "stoerungen.html" }]),
			vorschlaege: [ot("Wie pünktlich ist die MVB gerade?", "How punctual is MVB right now?"), ot("Haltestelle in meiner Nähe", "Stops near me"), ot("Kontakt zum Kundenservice", "Contact customer service")],
			kontext: kontext
		};
	},

	puenktlichkeit: async function () {
		const ergebnis = await messePuenktlichkeit();
		const urteil = ergebnis.gesamt >= 90 ? ot("Das ist richtig gut.", "That's really good.", "Das ist gut.") : ergebnis.gesamt >= 75 ? ot("Das ist ordentlich.", "That's decent.", "Das ist in Ordnung.") : ot("Heute hakt es leider etwas – schau am besten auch bei den Störungen.", "Things are a bit bumpy today – best check the disruptions too.", "Heute gibt es leider Verspätungen.");
		return {
			text: ot("Gerade sind " + ergebnis.gesamt + " % der Fahrten im ganzen Netz pünktlich", "Right now " + ergebnis.gesamt + "% of trips across the network are on time", "Gerade sind " + ergebnis.gesamt + " von 100 Fahrten pünktlich") +
				(ergebnis.strassenbahn !== null ? ot(" – Straßenbahn " + ergebnis.strassenbahn + " %", " – tram " + ergebnis.strassenbahn + "%") : "") +
				(ergebnis.bus !== null ? ot(", Bus " + ergebnis.bus + " %", ", bus " + ergebnis.bus + "%") : "") + ". " + urteil,
			zusatz: '<p class="otto-klein">' + ot(ergebnis.anzahlFahrten + " Fahrten an den 10 größten Haltestellen · Stand ", ergebnis.anzahlFahrten + " trips at the 10 largest stops · as of ") + ottoUhr(new Date(ergebnis.zeitpunkt)) + "</p>",
			vorschlaege: [ot("Aktuelle Störungen", "Current disruptions"), ot("Haltestelle in meiner Nähe", "Stops near me")]
		};
	},

	// ---- Fahrpreise ----
	preis: async function (frage) {
		const einfach = suchform(frage);
		// Steht eine Häufigkeit in der Frage („3 mal pro Woche“)? Dann rechnet der Ticket-Berater.
		if (/\d+ ?(mal|x|fahrten|times|trips)/.test(einfach)) {
			return await OTTO_ANTWORTEN.ticketberater(frage);
		}
		// Gezielte Fragen gezielt beantworten.
		const einzelpreise = [
			[/deutschland ?ticket|d ticket|germany ticket/, ot("Das Deutschland-Ticket kostet 63,00 € im Monat und gilt deutschlandweit im Regional- und Nahverkehr.", "The Deutschlandticket costs €63.00 a month and is valid on all local and regional transport across Germany.", "Das Deutschland-Ticket kostet 63 Euro im Monat. Sie können damit in ganz Deutschland mit Bus und Bahn fahren. Aber nicht mit dem ICE.")],
			[/kurzstrecke|short/, ot("Die Kurzstrecke kostet 2,00 € (mit FAIRTIQ 1,80 €) – bis zur 3. Haltestelle, höchstens 30 Minuten.", "A short-distance ticket costs €2.00 (€1.80 with FAIRTIQ) – up to the 3rd stop, max. 30 minutes.", "Die Kurzstrecke kostet 2 Euro. Damit fahren Sie bis zu 3 Haltestellen weit.")],
			[/sozial|social|reduced/, ot("Das Sozialticket kostet 19,00 € im Monat – für Inhaber des Stadtpasses bzw. der Otto-City-Card.", "The social ticket costs €19.00 a month – for holders of the city pass (Otto-City-Card).", "Das Sozial-Ticket kostet 19 Euro im Monat. Dafür brauchen Sie den Stadt-Pass.")],
			[/schuler|student|pupil|school/, ot("Das Schülerticket Magdeburg ist kostenlos oder kostet 9,00 € im Monat – nur als Chipkarte.", "The Magdeburg school ticket is free or costs €9.00 a month – chip card only.", "Das Schüler-Ticket ist kostenlos oder kostet 9 Euro im Monat.")],
			[/24 ?stunden|tageskarte|tagesticket|day ?pass|day ticket|24 ?hour/, ot("Die 24-Stunden-Karte kostet 6,50 € (in der App 5,90 €). Bis zu 3 Kinder fahren kostenlos mit.", "The 24-hour ticket costs €6.50 (€5.90 in the app). Up to 3 children travel free.", "Die Fahrkarte für 1 Tag kostet 6,50 Euro. 3 Kinder dürfen kostenlos mitfahren.")],
			[/monatskarte|monat|month/, ot("Die Monatskarte kostet 82,00 €, ermäßigt 62,00 €. Im Abo gibt es sie ab 55,00 € im Monat.", "The monthly ticket costs €82.00, reduced €62.00. As a subscription it's from €55.00 a month.", "Die Fahrkarte für 1 Monat kostet 82 Euro. Im Abo kostet sie 55 Euro.")],
			[/abo|subscription/, ot("Die persönliche Abo-Monatskarte kostet 55,00 € im Monat, mit Abo-Plus 70,00 €. Ermäßigt sind es 49,40 €.", "The personal monthly subscription costs €55.00 a month, €70.00 with Abo-Plus. Reduced: €49.40.", "Das Abo kostet 55 Euro im Monat.")],
			[/kind|child/, ot("Die Einzelfahrkarte Kind kostet 2,50 € (in der App 2,30 €) – für Kinder vom 6. bis 15. Geburtstag.", "A child single ticket costs €2.50 (€2.30 in the app) – for children aged 6 to 14.", "Kinder von 6 bis 14 Jahren zahlen 2,50 Euro. Kleine Kinder unter 6 fahren kostenlos.")],
			[/fahrrad|rad|bike|bicycle/, ot("Die Fahrradkarte kostet 3,00 €, die Fahrradmonatskarte 7,00 € im Monat.", "A bicycle ticket costs €3.00, a monthly bicycle ticket €7.00.", "Die Fahrkarte für ein Fahrrad kostet 3 Euro.")],
			[/einzel|fahrt|ticket|fahrkarte|fahrschein|kost|preis|single|fare|price|cost|how much/, ot("Eine Einzelkarte kostet 3,30 € (in der App 3,00 €) und gilt 60 Minuten. Die Kurzstrecke kostet 2,00 €.", "A single ticket costs €3.30 (€3.00 in the app) and is valid for 60 minutes. A short-distance ticket costs €2.00.", "Eine Fahrkarte für 1 Fahrt kostet 3,30 Euro. Sie gilt 1 Stunde.")]
		];
		const passend = einzelpreise.find(function (eintrag) { return eintrag[0].test(einfach); });
		// Preis passend zur Sprache: „3,30 €“ bzw. „€3.30“.
		const euro = function (betrag) { return ottoAufEnglisch() ? "€" + betrag.toFixed(2) : betrag.toFixed(2).replace(".", ",") + " €"; };
		return {
			text: passend ? passend[1] : ot("Hier sind die wichtigsten Fahrpreise:", "Here are the most important fares:", "Das kosten die Fahrkarten:"),
			zusatz: '<table class="otto-tabelle"><tbody>' +
				"<tr><th>" + ot("Einzelkarte", "Single ticket", "1 Fahrt") + "</th><td>" + euro(3.3) + "</td></tr>" +
				"<tr><th>" + ot("Kurzstrecke", "Short distance") + "</th><td>" + euro(2) + "</td></tr>" +
				"<tr><th>" + ot("24-Stunden-Karte", "24-hour ticket", "1 Tag") + "</th><td>" + euro(6.5) + "</td></tr>" +
				"<tr><th>" + ot("Monatskarte", "Monthly ticket", "1 Monat") + "</th><td>" + euro(82) + "</td></tr>" +
				"<tr><th>Deutschland-Ticket</th><td>" + euro(63) + " " + ot("/ Monat", "/ month", "im Monat") + "</td></tr>" +
				"</tbody></table>" +
				ottoKnoepfe([{ text: ot("Alle Fahrpreise", "All fares", "Alle Preise"), adresse: "tickets.html", art: "gruen" }, { text: ot("Verkaufsstellen", "Sales points", "Hier kaufen"), adresse: "tickets.html#verkaufsstellen" }]),
			vorschlaege: [ot("Welches Ticket lohnt sich für mich?", "Which ticket is best for me?"), ot("Wo kaufe ich Fahrkarten?", "Where can I buy tickets?"), ot("Gibt es ein Sozialticket?", "Is there a social ticket?")]
		};
	},

	// ---- Ticket-Berater: rechnet aus, welche Fahrkarte am günstigsten ist ----
	ticketberater: async function (frage) {
		const ergebnis = fahrtenProMonat(frage);
		const euro = function (betrag) { return ottoAufEnglisch() ? "€" + betrag.toFixed(2) : betrag.toFixed(2).replace(".", ",") + " €"; };
		// Noch gar keine Angabe → nachfragen.
		if (!ergebnis) {
			warteAufAntwort("Ticket-Berater: {}");
			return {
				text: ot("Gern rechne ich das aus! Wie oft fährst du ungefähr mit Bus oder Bahn? Schreib es so, wie du willst – z. B. „10 mal pro Woche“, „2 Tage die Woche“, „jeden Tag zur Arbeit“ oder „ist immer unterschiedlich“.",
					"Happy to work that out! How often do you travel by bus or tram? Write it however you like – e.g. \"10 times a week\", \"2 days a week\", \"every day to work\" or \"it varies\".",
					"Wie oft fahren Sie mit Bus oder Bahn? Zum Beispiel: 2 Tage in der Woche."),
				wartet: true,
				vorschlaege: [ot("2 Tage pro Woche", "2 days a week"), ot("10 mal pro Woche", "10 times a week"), ot("Jeden Tag zur Arbeit", "Every day to work"), ot("Ist immer unterschiedlich", "It varies")]
			};
		}
		// Unterschiedlich und keine Zahl → Faustregel zeigen.
		if (!ergebnis.fahrten) {
			warteAufAntwort("Ticket-Berater: {}");
			return {
				text: ot("Kein Problem – dann hilft diese Faustregel (Einzelkarte in der App: 3,00 €). Schätz einfach grob, wie viele Fahrten es im Monat sind:",
					"No problem – this rule of thumb helps (single ticket in the app: €3.00). Just roughly estimate your trips per month:",
					"Kein Problem. So können Sie es sich merken:"),
				zusatz: '<table class="otto-tabelle"><tbody>' +
					"<tr><th>" + ot("bis 18 Fahrten im Monat", "up to 18 trips a month", "bis 18 Fahrten im Monat") + "<small>" + ot("Einzelkarten in der App", "single tickets in the app") + "</small></th><td>" + ot("je ", "each ") + euro(3) + "</td></tr>" +
					"<tr><th>" + ot("2 oder mehr Fahrten an einem Tag", "2 or more trips in one day") + "<small>" + ot("24-Stunden-Karte in der App", "24-hour ticket in the app") + "</small></th><td>" + euro(5.9) + "</td></tr>" +
					'<tr class="otto-beste"><th>' + ot("ab 19 Fahrten im Monat", "from 19 trips a month") + "<small>" + ot("Abo-Monatskarte (12 Monate)", "monthly subscription (12 months)") + "</small></th><td>" + euro(55) + "</td></tr>" +
					"<tr><th>" + ot("ab 21 Fahrten im Monat", "from 21 trips a month") + "<small>" + ot("Deutschland-Ticket (monatlich kündbar)", "Deutschlandticket (cancel monthly)") + "</small></th><td>" + euro(63) + "</td></tr>" +
					"</tbody></table>" +
					'<p class="otto-klein">' + ot("Schreib mir eine grobe Spanne wie „3 bis 5 mal pro Woche“ – dann rechne ich genau.", "Give me a rough range like \"3 to 5 times a week\" – then I'll calculate exactly.", "Schreiben Sie zum Beispiel: 3 bis 5 mal pro Woche.") + "</p>",
				wartet: true,
				vorschlaege: [ot("3 bis 5 mal pro Woche", "3 to 5 times a week"), ot("Nur am Wochenende", "Only at weekends"), ot("Selten", "Rarely")]
			};
		}
		const fahrten = ergebnis.fahrten;
		const optionen = [
			{ name: ot("Einzelkarten in der App", "Single tickets in the app", "Einzel-Fahrkarten"), preis: fahrten * 3.00, hinweis: ot(fahrten + " × 3,00 €", fahrten + " × €3.00") },
			{ name: ot("Kurzstrecken (nur kurze Wege)", "Short-distance tickets (short trips only)", "Kurzstrecke"), preis: fahrten * 1.80, hinweis: ot("nur bis 3 Haltestellen", "max. 3 stops"), nurKurz: true },
			{ name: ot("Monatskarte", "Monthly ticket", "Monats-Karte"), preis: 82.00, hinweis: ot("ohne Vertrag", "no contract") },
			{ name: "Deutschland-Ticket", preis: 63.00, hinweis: ot("deutschlandweit, monatlich kündbar", "Germany-wide, cancel monthly") },
			{ name: ot("Abo-Monatskarte", "Monthly subscription", "Abo"), preis: 55.00, hinweis: ot("Abo für 12 Monate", "12-month subscription") }
		];
		const sortiert = optionen.filter(function (option) { return !option.nurKurz; }).sort(function (erste, zweite) { return erste.preis - zweite.preis; });
		const beste = sortiert[0];
		const zeilen = optionen.map(function (option) {
			const istBeste = option === beste;
			return "<tr" + (istBeste ? ' class="otto-beste"' : "") + "><th>" + sichererText(option.name) + "<small>" + sichererText(option.hinweis) + "</small></th><td>" + euro(option.preis) + (istBeste ? " ★" : "") + "</td></tr>";
		}).join("");
		return {
			text: ergebnis.erklaerung + " " + ot("Am günstigsten ist für dich: " + beste.name + " für " + euro(beste.preis) + " im Monat." + (beste.preis === 55 ? " Fährst du auch außerhalb von Magdeburg, lohnt sich für 8 € mehr das Deutschland-Ticket – es gilt in ganz Deutschland." : ""),
				"The cheapest option for you is: " + beste.name + " for " + euro(beste.preis) + " a month." + (beste.preis === 55 ? " If you also travel outside Magdeburg, the Deutschlandticket is worth the extra €8 – it's valid all over Germany." : ""),
				"Am billigsten ist: " + beste.name + ". Das kostet " + euro(beste.preis) + " im Monat."),
			zusatz: '<table class="otto-tabelle"><tbody>' + zeilen + "</tbody></table>" +
				'<p class="otto-klein">' + ot("Preise pro Monat, gerundet. Ermäßigungen (Sozialticket 19 €, Schülerticket) siehst du unter Fahrpreise.", "Prices per month, rounded. Reductions (social ticket €19, school ticket) are listed under fares.", "Preise für 1 Monat. Es gibt auch billigere Fahrkarten, zum Beispiel für Schüler.") + "</p>" +
				ottoKnoepfe([{ text: ot("Alle Fahrpreise", "All fares", "Alle Preise"), adresse: "tickets.html", art: "gruen" }, { text: ot("Abo abschließen", "Get a subscription", "Abo"), adresse: "tickets.html#abos" }]),
			vorschlaege: [ot("Gibt es ein Sozialticket?", "Is there a social ticket?"), ot("Wo kaufe ich Fahrkarten?", "Where can I buy tickets?")]
		};
	},

	verkauf: async function (frage) {
		const daten = await ladeJson("data/verkaufsstellen.json", 8000);
		const alle = daten.verkaufsstellen || [];
		// Eine Gegend genannt? („Verkaufsstelle in Sudenburg“) – dann dort suchen.
		const einfach = suchform(frage);
		const woerter = einfach.split(" ").filter(function (wort) { return wort.length > 4 && !/verkauf|stelle|kunden|zentrum|automat|fahrkart|ticket|offnung|kaufe|bekomme|where|office|machine|opening|hours/.test(wort); });
		let auswahl = woerter.length ? alle.filter(function (stelle) {
			const text = suchform(stelle.name + " " + stelle.adresse + " " + (stelle.stadtteil || ""));
			return woerter.some(function (wort) { return text.includes(wort); });
		}) : [];
		const gefiltert = auswahl.length > 0;
		if (!gefiltert) {
			auswahl = alle.filter(function (stelle) { return stelle.art === "kundenzentrum" || stelle.art === "haeuschen"; });
		}
		const oeffnung = function (text) { return ottoAufEnglisch() && typeof uebersetzeText === "function" ? uebersetzeText(text, "en") : text; };
		const zeilen = auswahl.slice(0, 4).map(function (stelle) {
			return {
				html: '<span class="otto-zeile-text"><strong>' + sichererText(stelle.name) + "</strong><small>" + sichererText(stelle.adresse) +
					(stelle.oeffnungszeiten && stelle.oeffnungszeiten.length ? " · " + sichererText(stelle.oeffnungszeiten.map(oeffnung).join(" · ")) : "") + "</small></span>",
				adresse: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(stelle.adresse + ", Magdeburg")
			};
		});
		return {
			text: gefiltert
				? ot("Diese Verkaufsstellen passen zu deiner Frage:", "These sales points match your question:", "Hier gibt es Fahrkarten:")
				: ot("Fahrkarten gibt es in der MVB-App, an den Automaten in fast allen Bahnen und Bussen, an Haltestellen und in diesen MVB-Verkaufsstellen:",
					"You can buy tickets in the MVB app, at the machines on almost all trams and buses, at stops and at these MVB sales points:",
					"Fahrkarten gibt es: in der App, am Automaten in Bus und Bahn und hier:"),
			zusatz: ottoListe(zeilen) + ottoKnoepfe([{ text: ot("Alle " + alle.length + " Verkaufsstellen", "All " + alle.length + " sales points", "Alle Verkaufs-Stellen"), adresse: "tickets.html#verkaufsstellen", art: "gruen" }]),
			vorschlaege: [ot("Was kostet eine Einzelfahrt?", "How much is a single ticket?"), ot("Welches Ticket lohnt sich für mich?", "Which ticket is best for me?"), ot("Kontakt zum Abo-Büro", "Contact the subscription office")]
		};
	},

	kontakt: async function (frage) {
		const abo = /abo|subscription/.test(suchform(frage));
		return {
			text: abo ? ot("So erreichst du das Abo-Büro der MVB:", "Here's how to reach the MVB subscription office:", "So erreichen Sie das Abo-Büro:") : ot("So erreichst du die MVB:", "Here's how to reach MVB:", "So erreichen Sie die MVB:"),
			zusatz: '<ul class="kontakt-liste kontakt-liste-eng">' +
				(abo ? "" : '<li><a href="tel:+498005481245"><span class="kontakt-symbol">' + symbol("telefon") + "</span><span><small>" + ot("Kundenservice · kostenlos", "Customer service · free of charge", "Telefon · kostenlos") + "</small>0800 548 1245</span></a></li>") +
				'<li><a href="tel:+493915481229"><span class="kontakt-symbol">' + symbol("fahrkarte") + "</span><span><small>" + ot("Abo-Büro", "Subscription office") + "</small>0391 548 1229</span></a></li>" +
				'<li><a href="mailto:' + (abo ? "abo" : "info") + '@mvbnet.de"><span class="kontakt-symbol">' + symbol("brief") + "</span><span><small>E-Mail</small>" + (abo ? "abo" : "info") + "@mvbnet.de</span></a></li>" +
				"</ul>" + ottoKnoepfe([{ text: ot("Alle Kontaktwege", "All contact options", "Mehr Kontakte"), adresse: "seite.html?id=kontakte" }])
		};
	},

	fund: async function () {
		return await antwortMitSeite("fundsachen", ot("Etwas in Bahn oder Bus vergessen? Fundsachen werden gesammelt und an das Fundbüro gegeben. Hier steht, wie du sie zurückbekommst:",
			"Left something on a tram or bus? Lost property is collected and handed to the lost-and-found office. Here's how to get it back:",
			"Sie haben etwas in Bus oder Bahn vergessen? Hier steht, wie Sie es zurückbekommen:"));
	},

	barrierefrei: async function (frage) {
		const ort = haltestelleImText(frage);
		if (ort) {
			const zeichen = barrierefreiheitsZeichen(ort.name);
			// Stufe aus liniennetz.js (Abschnitt 5): "beide", "bahn", "bus", "keine" – oder gar nichts bekannt.
			const stufe = barrierefreiheit[suchform(grundname(ort.name))];
			const name = grundname(ort.name);
			const saetze = {
				beide: ot("ist für Straßenbahn und Bus barrierefrei.", "is step-free for both tram and bus.", "hat keine Stufen. Für Bahn und Bus."),
				bahn: ot("ist nur für die Straßenbahn barrierefrei.", "is step-free for trams only.", "hat nur für die Straßenbahn keine Stufen."),
				bus: ot("ist nur für den Bus barrierefrei.", "is step-free for buses only.", "hat nur für den Bus keine Stufen."),
				keine: ot("ist laut unseren Daten nicht barrierefrei ausgebaut.", "is not step-free according to our data.", "hat Stufen.")
			};
			return {
				text: saetze[stufe]
					? ot("Die Haltestelle " + name + " ", "The stop " + name + " ", "Die Haltestelle " + name + " ") + saetze[stufe]
					: ot("Zur Haltestelle " + name + " liegen mir gerade keine Angaben zur Barrierefreiheit vor. Der Mobilitätshelfer der MVB hilft dir trotzdem gern.",
						"I don't have accessibility details for " + name + " right now. MVB's mobility helpers are still happy to assist you.",
						"Ich weiß nicht, ob die Haltestelle " + name + " Stufen hat. Die Helfer von der MVB helfen Ihnen gern."),
				zusatz: (zeichen ? '<p class="otto-klein">' + zeichen + sichererText(name) + "</p>" : "") +
					ottoKnoepfe([{ text: ot("Abfahrten ", "Departures ") + name, frage: ot("Abfahrten ", "Departures ") + name }, { text: ot("Mobilitätshelfer", "Mobility helpers", "Helfer"), adresse: "seite.html?id=mobilitaetshelfer" }]),
				kontext: { haltestelle: ort }
			};
		}
		return await antwortMitSeite("mobilitaetshelfer", ot("Die MVB hilft beim Ein-, Aus- und Umsteigen. Nenn mir eine Haltestelle, dann sage ich dir, ob sie barrierefrei ist. Fast alle Bahnen und Busse der MVB sind Niederflurfahrzeuge.",
			"MVB helps you get on, off and change. Name a stop and I'll tell you whether it's step-free. Almost all MVB trams and buses are low-floor vehicles.",
			"Die MVB hilft beim Einsteigen und Aussteigen. Sagen Sie mir eine Haltestelle. Dann sage ich Ihnen, ob es dort Stufen gibt."));
	},

	karriere: async function () {
		const stellen = await ladeStellen().catch(function () { return []; });
		return {
			text: stellen.length
				? ot("Die MVB sucht gerade Verstärkung – " + anzahl(stellen.length, "Stelle ist", "Stellen sind") + " ausgeschrieben. Du kannst dich direkt hier bewerben.",
					"MVB is hiring – " + anzahl(stellen.length, "position is", "positions are") + " open. You can apply right here (the job ads are in German).",
					"Die MVB sucht " + stellen.length + " neue Mitarbeiter. Sie können sich hier bewerben.")
				: ot("Gerade sind keine Stellen ausgeschrieben – eine Initiativbewerbung ist aber jederzeit möglich.", "There are no open positions right now – but you're always welcome to send a speculative application.", "Gerade gibt es keine freien Stellen. Sie können sich trotzdem bewerben."),
			zusatz: (stellen.length ? ottoListe(stellen.slice(0, 4).map(function (stelle) {
				return { html: '<span class="otto-zeile-text">' + sichererText(stelle.titel) + "<small>" + sichererText(stelle.art) + "</small></span>", adresse: "stelle.html?id=" + encodeURIComponent(stelle.kurzname) };
			})) : "") + ottoKnoepfe([{ text: ot("Alle Stellen", "All positions"), adresse: "karriere.html", art: "gruen" }, { text: ot("Jetzt bewerben", "Apply now", "Bewerben"), adresse: "bewerbung.html" }])
		};
	},

	nacht: async function () {
		const nachtlinien = liniennetz.linien.filter(function (linie) { return istNachtlinie(linie.nummer); });
		return {
			text: ot("Nachts fahren die Nachtfalter-Linien der MVB", "At night, MVB's \"Nachtfalter\" night lines run", "In der Nacht fahren diese Linien") + (nachtlinien.length ? " (" + nachtlinien.map(function (linie) { return linie.nummer; }).join(", ") + ")" : "") +
				ot(". Tipp auf eine Linie für ihren Verlauf.", ". Tap a line to see its route.", "."),
			zusatz: ottoListe(nachtlinien.map(function (linie) {
				const ziele = Array.from(new Set(linie.varianten.map(function (eintrag) { return ohneStadtname(eintrag.ziel); }))).slice(0, 2).join(" ⇄ ");
				return { html: linienZeichen(erstelleLinie(linie.nummer, linie.verkehrsmittel)) + '<span class="otto-zeile-text">' + sichererText(ziele) + "</span>", adresse: "linien.html?linie=" + encodeURIComponent(linie.kennung) };
			})) + ottoKnoepfe([{ text: ot("Alle Linien", "All lines"), adresse: "linien.html" }, { text: ot("Karte mit Nachtlinien", "Map with night lines"), adresse: "karte.html" }])
		};
	},

	fahrrad: async function (frage) {
		if (/hund|dog/.test(suchform(frage))) {
			return { text: ot("Hunde fahren mit einer Einzelfahrkarte Kind (2,50 €) oder 24-Stunden-Karte Kind (4,90 €) mit. Mit Abo-Plus fährt abends und am Wochenende 1 Hund kostenlos mit.",
				"Dogs travel with a child single ticket (€2.50) or child 24-hour ticket (€4.90). With Abo-Plus, 1 dog travels free in the evenings and at weekends.",
				"Für einen Hund brauchen Sie eine Kinder-Fahrkarte. Die kostet 2,50 Euro."), zusatz: ottoKnoepfe([{ text: ot("Alle Fahrpreise", "All fares", "Alle Preise"), adresse: "tickets.html" }]) };
		}
		if (/scooter|roller/.test(suchform(frage))) {
			return { text: ot("E-Scooter dürfen nur mit, wenn sie zusammengeklappt sind und das Modell eine Freigabe für Bus und Bahn hat. Im Zweifel hilft das Service-Team.",
				"E-scooters may only be taken along folded and if the model is approved for public transport. If in doubt, ask the service team.",
				"E-Scooter dürfen nur zusammengeklappt mitfahren."), zusatz: ottoKnoepfe([{ text: ot("Kontakt", "Contact"), frage: ot("Kontakt zum Kundenservice", "Contact customer service") }]) };
		}
		return { text: ot("Für dein Fahrrad brauchst du eine Fahrradkarte (3,00 €) oder eine Fahrradmonatskarte (7,00 € im Monat). Mit der persönlichen Abo-Monatskarte fährt 1 Fahrrad kostenlos mit. Kinderwagen und Rollstühle haben Vorrang.",
			"Your bike needs a bicycle ticket (€3.00) or a monthly bicycle ticket (€7.00). With the personal monthly subscription, 1 bike travels free. Prams and wheelchairs have priority.",
			"Für ein Fahrrad brauchen Sie eine Fahrrad-Karte. Die kostet 3 Euro."), zusatz: ottoKnoepfe([{ text: ot("Alle Fahrpreise", "All fares", "Alle Preise"), adresse: "tickets.html" }]) };
	},

	// ---- Fahrzeuge: Karten mit den eigenen Fahrzeug-Symbolen (bausteine.js, Abschnitt 9) ----
	fahrzeuge: async function (frage) {
		const einfach = suchform(frage);
		let kennungen = ["ngt10d", "ngt8d", "man12", "man18"];
		if (/flexity|ngt ?10|neue (bahn|strassenbahn)/.test(einfach)) {
			kennungen = ["ngt10d"];
		} else if (/ngt ?8/.test(einfach)) {
			kennungen = ["ngt8d"];
		} else if (/bus|hybrid|lion|man\b/.test(einfach)) {
			kennungen = ["man12", "man18"];
		} else if (/bahn|tram/.test(einfach)) {
			kennungen = ["ngt10d", "ngt8d"];
		}
		return {
			text: kennungen.length === 1 && kennungen[0] === "ngt10d"
				? ot("Die neue Straßenbahn heißt NGT10 D „Flexity Magdeburg“: 38 Meter lang, Platz für 241 Fahrgäste und fast komplett barrierefrei.",
					"The new tram is the NGT10 D “Flexity Magdeburg”: 38 metres long, room for 241 passengers and almost fully step-free.",
					"Die neue Straßenbahn heißt Flexity. Sie ist 38 Meter lang. 241 Menschen passen hinein.")
				: ot("Das sind die Fahrzeuge der MVB:", "These are MVB's vehicles:", "Mit diesen Fahrzeugen fährt die MVB:"),
			zusatz: fahrzeugKarten(kennungen, true) + ottoKnoepfe([{ text: ot("Zahlen und Fakten", "Facts and figures", "Zahlen"), adresse: "seite.html?id=zahlen-fakten" }])
		};
	},

	zukunft: async function () {
		return {
			text: ot("Die MVB baut das Netz aus – mit der 2. Nord-Süd-Verbindung, neuen Flexity-Straßenbahnen und neuen Strecken. Alle Projekte findest du hier:",
				"MVB is expanding its network – with the 2nd north-south link, new Flexity trams and new routes. You'll find all projects here:",
				"Die MVB baut neue Strecken und kauft neue Straßenbahnen. Hier steht mehr:"),
			zusatz: ottoKnoepfe([{ text: ot("Zukunftsprojekte", "Future projects"), adresse: "zukunft.html", art: "gruen" }, { text: ot("Netzausbau", "Network expansion"), frage: ot("Wie weit ist der Netzausbau?", "How far is the network expansion?") }])
		};
	},

	// ---- Netzausbau (Daten aus data/netzausbau.json) ----
	netzausbau: async function (frage) {
		const daten = await ladeJson("data/netzausbau.json", 15000);
		const einfach = suchform(frage);
		const seiten = daten.seiten || {};
		const beitraege = daten.beitraege || [];
		const abschnitte = Object.values(seiten).filter(function (seite) { return /^ba-/.test(seite.kurzname); })
			.sort(function (erste, zweite) { return erste.kurzname.localeCompare(zweite.kurzname, "de", { numeric: true }); });
		const standText = function (stand) { return stand === "Im Bau" ? ot("im Bau", "under construction", "wird gebaut") : stand === "Fertiggestellt" ? ot("fertig", "completed", "fertig") : (stand || "?"); };
		const englischHinweis = ottoAufEnglisch() ? " (details in German)" : "";

		// a) Ein bestimmter Bauabschnitt („BA 4“, „Neustädter Feld“, „Kannenstieg“)
		const nummer = einfach.match(/\b(?:ba|bauabschnitt|section) ?([1-8]a?)\b/);
		const abschnitt = abschnitte.find(function (seite) {
			if (nummer) {
				return seite.kurzname.startsWith("ba-" + nummer[1] + "-");
			}
			const titel = suchform(seite.titel.replace(/^BA \S+ – /, ""));
			return titel.split(" ").some(function (wort) { return wort.length > 4 && einfach.includes(wort); });
		});
		if (abschnitt) {
			return {
				text: abschnitt.titel + ": " + standText(abschnitt.stand) + ". " + (abschnitt.kurztext ? gekuerzt(abschnitt.kurztext, 260) : "") + englischHinweis,
				zusatz: ottoKnoepfe([
					{ text: ot("Zum Bauabschnitt", "View section", "Mehr lesen"), adresse: "netzausbau.html?id=" + encodeURIComponent(abschnitt.kurzname), art: "gruen" },
					{ text: ot("Bautagebuch", "Construction diary", "Neues von der Baustelle"), frage: ot("Was gibt es Neues im Bautagebuch?", "What's new in the construction diary?") }
				]),
				vorschlaege: [ot("Wie weit ist der Netzausbau?", "How far is the network expansion?"), ot("Störungen durch Baustellen", "Disruptions due to construction")]
			};
		}

		// b) Bautagebuch / Neuigkeiten / ein Stichwort aus den Beiträgen („Milchweg“)
		const stichwoerter = einfach.split(" ").filter(function (wort) {
			return wort.length > 4 && !/netzausbau|bautagebuch|neues|neuigkeit|aktuell|latest|news|construction|diary|expansion|network|strassenbahn|nord|sud|north|south|verbindung|gibt|baustelle|gleisbau|strecke/.test(wort);
		});
		let treffer = stichwoerter.length ? beitraege.filter(function (beitrag) {
			const text = suchform(beitrag.titel + " " + beitrag.auszug);
			return stichwoerter.some(function (wort) { return text.includes(wort); });
		}) : [];
		if (treffer.length || /bautagebuch|neues|neuigkeit|aktuell|latest|news|diary/.test(einfach)) {
			const gesucht = treffer.length > 0;
			treffer = (gesucht ? treffer : beitraege).slice(0, 4);
			return {
				text: gesucht
					? ot("Dazu habe ich im Bautagebuch " + anzahl(treffer.length, "Eintrag", "Einträge") + " gefunden:", "I found " + anzahl(treffer.length, "entry", "entries") + " in the construction diary" + englischHinweis + ":", "Das steht im Bau-Tagebuch:")
					: ot("Das Neueste aus dem Bautagebuch:", "The latest from the construction diary" + englischHinweis + ":", "Neues von der Baustelle:"),
				zusatz: ottoListe(treffer.map(function (beitrag) {
					return { html: '<span class="otto-zeile-text">' + sichererText(beitrag.titel) + "<small>" + datumKurz(beitrag.datum) + "</small></span>", adresse: "netzausbau.html?beitrag=" + encodeURIComponent(beitrag.kurzname) };
				})) + ottoKnoepfe([{ text: ot("Ganzes Bautagebuch", "Full construction diary", "Alles lesen"), adresse: "netzausbau.html?id=bautagebuch", art: "gruen" }])
			};
		}

		// c) Überblick: alle Bauabschnitte mit Stand
		const fertig = abschnitte.filter(function (seite) { return seite.stand === "Fertiggestellt"; }).length;
		const imBau = abschnitte.filter(function (seite) { return seite.stand === "Im Bau"; }).length;
		return {
			text: ot("Die 2. Nord-Süd-Verbindung erweitert das Straßenbahnnetz um 13,5 km. " + fertig + " Bauabschnitte sind fertig, " + imBau + " sind gerade im Bau:",
				"The 2nd north-south link extends the tram network by 13.5 km. " + fertig + " sections are complete, " + imBau + " are under construction:",
				"Die MVB baut 13,5 Kilometer neue Gleise. " + fertig + " Teile sind fertig. " + imBau + " Teile werden gerade gebaut."),
			zusatz: ottoListe(abschnitte.map(function (seite) {
				return {
					html: '<span class="otto-zeile-text">' + sichererText(seite.titel) + "</span>" + '<span class="bauabschnitt-stand' + (seite.stand === "Im Bau" ? " im-bau" : "") + '">' + sichererText(standText(seite.stand)) + "</span>",
					adresse: "netzausbau.html?id=" + encodeURIComponent(seite.kurzname)
				};
			})) + ottoKnoepfe([{ text: ot("Zum Netzausbau", "Network expansion", "Mehr lesen"), adresse: "netzausbau.html", art: "gruen" }]),
			vorschlaege: [ot("Was gibt es Neues im Bautagebuch?", "What's new in the construction diary?"), ot("Wann ist BA 4 fertig?", "When will section 4 be finished?"), ot("Störungen durch Baustellen", "Disruptions due to construction")]
		};
	},

	// ---- Eine Linie ----
	linie: async function (frage) {
		const linie = linieImText(frage);
		if (!linie) {
			return await OTTO_ANTWORTEN.suche(frage);
		}
		const zeichen = erstelleLinie(linie.nummer, linie.verkehrsmittel);
		const ziele = Array.from(new Set(linie.varianten.map(function (variante) { return variante.ziel; }))).slice(0, 2);
		const halte = laengsteVariante(linie).haltestellen.length;
		const stoerungen = (await ladeAlleStoerungen()).filter(function (stoerung) {
			return (stoerung.linien || []).some(function (andere) { return String(andere.nummer).toUpperCase() === String(linie.nummer).toUpperCase(); });
		});
		return {
			text: ot(gross(linienName(linie)) + " fährt zwischen " + ziele.map(ohneStadtname).join(" und ") + " und hält an " + halte + " Haltestellen.",
				gross(linienName(linie)) + " runs between " + ziele.map(ohneStadtname).join(" and ") + " and serves " + halte + " stops.",
				gross(linienName(linie)) + " fährt von " + ziele.map(ohneStadtname).join(" nach ") + ".") +
				(stoerungen.length
					? ot(" Achtung: Für diese Linie " + (stoerungen.length === 1 ? "gibt es eine Meldung." : "gibt es " + stoerungen.length + " Meldungen."), " Note: there " + (stoerungen.length === 1 ? "is 1 notice" : "are " + stoerungen.length + " notices") + " for this line.", " Achtung: Es gibt Probleme auf dieser Linie.")
					: ot(" Gerade ist keine Störung gemeldet.", " No disruptions are reported right now.", " Gerade gibt es keine Probleme.")),
			zusatz: '<p class="otto-linien">' + linienZeichen(zeichen, "gross") + "</p>" +
				(stoerungen.length ? ottoListe(stoerungen.slice(0, 3).map(function (stoerung) {
					return { html: '<span class="otto-zeile-text">' + sichererText(stoerung.titel) + "</span>", adresse: stoerung.kurzname ? "meldung.html?id=" + encodeURIComponent(stoerung.kurzname) : "stoerungen.html" };
				})) : "") +
				ottoKnoepfe([
					{ text: ot("Linienverlauf", "Line route", "Linie ansehen"), adresse: "linien.html?linie=" + encodeURIComponent(linie.kennung), art: "gruen" },
					{ text: ot("Auf der Karte zeigen", "Show on map"), adresse: "karte.html?linie=" + encodeURIComponent(linie.kennung) }
				]),
			vorschlaege: [ot("Wo fährt die " + linie.nummer + " lang?", "Route of line " + linie.nummer), ot("Wann kommt die " + linie.nummer + " am Hasselbachplatz?", "When is the next " + linie.nummer + " at Hasselbachplatz?")],
			kontext: { linie: linie.kennung }
		};
	},

	// Alles andere: Haltestelle genannt → Abfahrten. Linie genannt → Linie. Sonst die MVB-Seiten, Meldungen und den Netzausbau durchsuchen.
	suche: async function (frage) {
		const einfach = suchform(frage);
		const ort = haltestelleImText(frage);
		if (ort && suchform(grundname(ort.name)).length >= einfach.length - 4) {
			return await OTTO_ANTWORTEN.abfahrt(frage);
		}
		if (/^(linie |line )?n?\d{1,3}$/.test(einfach) && linieImText(einfach)) {
			return await OTTO_ANTWORTEN.linie(frage);
		}
		const woerter = einfach.split(" ").filter(function (wort) { return wort.length > 3 && !OTTO_FUELLWOERTER.includes(wort); });
		if (!woerter.length) {
			return {
				text: ot("Das habe ich nicht ganz verstanden. Frag mich zum Beispiel nach Abfahrten, einer Verbindung, einer Linie oder den Fahrpreisen.",
					"I didn't quite get that. Ask me about departures, a journey, a line or fares, for example.",
					"Das verstehe ich nicht. Fragen Sie mich zum Beispiel: Wann fährt die nächste Bahn?"),
				vorschlaege: ottoStandardVorschlaege()
			};
		}
		const [seiten, meldungen, netzausbau] = await Promise.all([
			ladeAlleSeiten().catch(function () { return []; }),
			ladeNeuigkeiten().catch(function () { return []; }),
			ladeJson("data/netzausbau.json", 15000).catch(function () { return null; })
		]);
		// Punkte: Wort im Titel = 3 Punkte, im Text = 1 Punkt.
		function punkte(titel, text) {
			const titelEinfach = suchform(titel);
			const textEinfach = suchform(text).slice(0, 4000);
			return woerter.reduce(function (summe, wort) {
				return summe + (titelEinfach.includes(wort) ? 3 : 0) + (textEinfach.includes(wort) ? 1 : 0);
			}, 0);
		}
		const netzausbauSeiten = netzausbau ? Object.values(netzausbau.seiten || {}).map(function (seite) {
			return { titel: seite.titel, adresse: "netzausbau.html?id=" + encodeURIComponent(seite.kurzname), punkte: punkte(seite.titel, textAusHtml(seite.html)) };
		}).concat((netzausbau.beitraege || []).map(function (beitrag) {
			return { titel: beitrag.titel, adresse: "netzausbau.html?beitrag=" + encodeURIComponent(beitrag.kurzname), punkte: punkte(beitrag.titel, beitrag.auszug) };
		})) : [];
		const treffer = seiten.map(function (seite) {
			return { titel: seite.titel, adresse: "seite.html?id=" + encodeURIComponent(seite.kurzname), punkte: punkte(seite.titel, textAusHtml(seite.html)) };
		}).concat(meldungen.map(function (meldung) {
			return { titel: meldung.titel, adresse: "meldung.html?id=" + encodeURIComponent(meldung.kurzname), punkte: punkte(meldung.titel, meldung.text) };
		})).concat(netzausbauSeiten).filter(function (eintrag) { return eintrag.punkte >= Math.min(3, woerter.length * 2); })
			.sort(function (erster, zweiter) { return zweiter.punkte - erster.punkte; })
			.slice(0, 5);
		if (!treffer.length) {
			// Vielleicht ein Tippfehler bei einer Haltestelle? Ähnliche Namen vorschlagen.
			const aehnlich = woerter.map(function (wort) { return sucheHaltestellen(wort.slice(0, 5), 1)[0]; }).filter(Boolean).slice(0, 2);
			return {
				text: ot("Dazu weiß ich leider noch nichts. Das Service-Team der MVB hilft dir gern weiter.",
					"I don't know anything about that yet. MVB's service team is happy to help." + (ottoAufEnglisch() ? " Tip: names of stops stay in German." : ""),
					"Das weiß ich leider nicht. Das Service-Team von der MVB hilft Ihnen gern."),
				zusatz: ottoKnoepfe([{ text: ot("Kontakt", "Contact"), frage: ot("Kontakt zum Kundenservice", "Contact customer service") }, { text: ot("Häufige Fragen", "FAQ", "Hilfe"), adresse: "seite.html?id=haeufige-fragen" }]),
				vorschlaege: aehnlich.length
					? aehnlich.map(function (eintrag) { return ot("Abfahrten ", "Departures ") + grundname(eintrag.name); }).concat([ot("Was kannst du alles?", "What can you do?")])
					: ottoStandardVorschlaege()
			};
		}
		return {
			text: ot("Dazu habe ich das hier gefunden:", "Here's what I found" + (ottoAufEnglisch() ? " (pages in German)" : "") + ":", "Das habe ich gefunden:"),
			zusatz: ottoListe(treffer.map(function (eintrag) { return { html: '<span class="otto-zeile-text">' + sichererText(eintrag.titel) + "</span>", adresse: eintrag.adresse }; }))
		};
	}
};

/* ---------------------------------------------------------------------
   7b. ANHÄNGE (Büroklammer: Fotos und Dateien)
   Die Dateien bleiben IM BROWSER – nichts wird hochgeladen. Von Bildern
   wird nur ein kleines Vorschaubild (höchstens 240 px) gemerkt.
   Otto kann Bilder nicht „sehen“, versteht aber, WORUM es geht (Fundsache,
   Schaden, Bewerbung, Abo …), und zeigt den passenden Weg.
   --------------------------------------------------------------------- */
let ottoAnhaenge = [];   // gewählt, aber noch nicht abgeschickt

// Größe lesbar: 1,2 MB / 340 KB
function dateiGroesse(bytes) {
	const text = bytes > 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
	return ottoAufEnglisch() ? text : text.replace(".", ",");
}

// Eine Datei lesen → { name, groesse, art, bild (kleines Vorschaubild) }
async function leseAnhang(datei) {
	const anhang = { name: datei.name, groesse: datei.size, art: datei.type || "" };
	if (/^image\//.test(datei.type)) {
		try {
			const bild = await createImageBitmap(datei);
			const massstab = Math.min(1, 240 / Math.max(bild.width, bild.height));
			const leinwand = document.createElement("canvas");
			leinwand.width = Math.round(bild.width * massstab);
			leinwand.height = Math.round(bild.height * massstab);
			leinwand.getContext("2d").drawImage(bild, 0, 0, leinwand.width, leinwand.height);
			anhang.bild = leinwand.toDataURL("image/jpeg", 0.75);
		} catch (fehler) {
			// Bildformat unbekannt (z. B. HEIC) – dann wie eine Datei zeigen.
		}
	}
	return anhang;
}

// Anhänge als HTML: Bilder als Vorschau, Dateien als Kärtchen. entfernbar = mit ×-Knopf (vor dem Senden).
function anhaengeHtml(anhaenge, entfernbar) {
	return '<div class="otto-anhaenge">' + anhaenge.map(function (anhang, stelle) {
		const weg = entfernbar ? '<button type="button" class="otto-anhang-weg" data-anhang-weg="' + stelle + '" aria-label="' + ot("Entfernen", "Remove") + '">' + symbol("schliessen") + "</button>" : "";
		if (anhang.bild) {
			return '<span class="otto-anhang otto-anhang-bild"><img src="' + anhang.bild + '" alt="' + sichererText(anhang.name) + '">' + weg + "</span>";
		}
		return '<span class="otto-anhang otto-anhang-datei">' + symbol("datei") + '<span><strong>' + sichererText(anhang.name) + "</strong><small>" + dateiGroesse(anhang.groesse) + "</small></span>" + weg + "</span>";
	}).join("") + "</div>";
}

function zeigeGewaehlteAnhaenge() {
	const liste = ottoFenster().querySelector(".otto-anhang-liste");
	liste.innerHTML = ottoAnhaenge.length ? anhaengeHtml(ottoAnhaenge, true) : "";
	liste.hidden = !ottoAnhaenge.length;
}

// Otto antwortet auf Anhänge – passend zum Thema der Frage (oder des Dateinamens).
function anhangAntwort(frage, anhaenge, absicht) {
	const bilder = anhaenge.filter(function (anhang) { return anhang.bild; }).length;
	const was = anhaenge.length === 1
		? (bilder ? ot("dein Foto", "your photo", "Ihr Foto") : ot("deine Datei", "your file", "Ihre Datei"))
		: ot("deine " + anhaenge.length + " Anhänge", "your " + anhaenge.length + " attachments", "Ihre " + anhaenge.length + " Dateien");
	// Thema erkennen: zuerst aus dem geschriebenen Text, erst danach aus den Dateinamen.
	const MUSTER = [
		["bewerbung", /lebenslauf|bewerb|zeugnis|anschreiben|\bcv\b|resume|application|zertifikat/],
		["fund", /verlor|vergess|fund|liegen ?gelassen|lost|forgot/],
		["hinweis", /schaden|kaputt|defekt|dreck|schmutz|mull|graffiti|beschwer|unfreundlich|arger|broken|damage|dirty|complain/],
		["abo", /fahrkarte|ticket|abo|beleg|quittung|rechnung|erstatt|kontrolle|nachzahl|receipt|refund|fine/]
	];
	const ausAbsicht = { karriere: "bewerbung", fund: "fund", preis: "abo" };
	function themaAus(text) {
		const treffer = MUSTER.find(function (muster) { return muster[1].test(text); });
		return treffer ? treffer[0] : null;
	}
	const thema = themaAus(suchform(frage)) || ausAbsicht[absicht] ||
		themaAus(suchform(anhaenge.map(function (anhang) { return anhang.name; }).join(" "))) || "unbekannt";
	// E-Mail vorbereiten (Betreff + Text). Die Datei selbst muss man in der E-Mail noch anhängen.
	function email(adresse, betreff) {
		const text = ot("Hallo MVB-Team,\n\n", "Hello MVB team,\n\n") + (frage ? frage + "\n\n" : "") +
			ot("(Anhang: ", "(Attachment: ") + anhaenge.map(function (anhang) { return anhang.name; }).join(", ") + ")";
		return { text: ot("E-Mail an ", "Email ") + adresse, adresse: "mailto:" + adresse + "?subject=" + encodeURIComponent(betreff) + "&body=" + encodeURIComponent(text), art: "gruen" };
	}
	const hinweisDatenschutz = '<p class="otto-klein">' + symbol("info") + ot("Deine Dateien bleiben in deinem Browser – nichts wird hochgeladen. Hänge sie in der E-Mail bitte noch einmal an.",
		"Your files stay in your browser – nothing is uploaded. Please attach them again in the email.",
		"Ihre Dateien bleiben auf Ihrem Gerät. Bitte schicken Sie die Dateien mit der E-Mail.") + "</p>";
	if (thema === "bewerbung") {
		return {
			text: ot("Danke für " + was + "! Für deine Bewerbung nimm bitte das Bewerbungsformular – dort lädst du Lebenslauf und Zeugnisse direkt hoch und die MVB bekommt alles sicher.",
				"Thanks for " + was + "! For your application, please use the application form – you can upload your CV and certificates there and MVB receives everything securely.",
				"Danke! Für eine Bewerbung gibt es ein Formular. Dort können Sie Ihre Dateien hochladen."),
			zusatz: ottoKnoepfe([{ text: ot("Zum Bewerbungsformular", "Application form", "Bewerben"), adresse: "bewerbung.html", art: "gruen" }, { text: ot("Offene Stellen", "Open positions"), adresse: "karriere.html" }])
		};
	}
	if (thema === "fund") {
		return {
			text: ot("Danke für " + was + " – das hilft bei der Suche! Am schnellsten geht es über die Service-Hotline (Mo–Fr 8–18:30 Uhr). Du kannst die Fundsache auch per E-Mail mit Foto melden.",
				"Thanks for " + was + " – that helps with the search! The fastest way is the service hotline (Mon–Fri 8 am–6:30 pm). You can also report the lost item by email with a photo.",
				"Danke! Rufen Sie am besten an: 0800 548 1245. Oder schreiben Sie eine E-Mail mit dem Foto."),
			zusatz: hinweisDatenschutz + ottoKnoepfe([email("info@mvbnet.de", ot("Fundsache", "Lost property")), { text: "0800 548 1245", adresse: "tel:+498005481245" }])
		};
	}
	if (thema === "hinweis") {
		return {
			text: ot("Danke für " + was + "! Schäden, Verschmutzungen oder Ärger meldest du am besten direkt per E-Mail an den Kundenservice – mit Linie, Haltestelle und Uhrzeit, dann kann die MVB schnell handeln.",
				"Thanks for " + was + "! Please report damage, dirt or complaints directly to customer service by email – with line, stop and time so MVB can act quickly.",
				"Danke! Schreiben Sie bitte eine E-Mail an die MVB. Schreiben Sie dazu: Welche Linie? Welche Haltestelle? Wann?"),
			zusatz: hinweisDatenschutz + ottoKnoepfe([email("info@mvbnet.de", ot("Hinweis / Beschwerde", "Report / complaint")), { text: ot("Kontakt", "Contact"), frage: ot("Kontakt zum Kundenservice", "Contact customer service") }])
		};
	}
	if (thema === "abo") {
		return {
			text: ot("Danke für " + was + "! Bei Fragen zu Fahrkarte, Abo oder Erstattung hilft das Abo-Büro – schick ihm die Datei einfach per E-Mail.",
				"Thanks for " + was + "! For questions about tickets, subscriptions or refunds, the subscription office can help – just email them the file.",
				"Danke! Bei Fragen zur Fahrkarte hilft das Abo-Büro. Schreiben Sie eine E-Mail."),
			zusatz: hinweisDatenschutz + ottoKnoepfe([email("abo@mvbnet.de", ot("Frage zu Fahrkarte / Abo", "Question about ticket / subscription")), { text: "0391 548 1229", adresse: "tel:+493915481229" }])
		};
	}
	// Thema unklar: nachfragen, worum es geht.
	return {
		text: ot("Ich habe " + was + " bekommen. Bilder und Dokumente kann ich selbst nicht auslesen – sag mir kurz, worum es geht, dann zeige ich dir den richtigen Weg:",
			"I've received " + was + ". I can't read images or documents myself – tell me briefly what it's about and I'll show you the right way:",
			"Ich habe " + was + " bekommen. Ich kann Bilder nicht lesen. Worum geht es?"),
		zusatz: ottoKnoepfe([
			{ text: ot("Etwas verloren", "I lost something"), frage: ot("Ich habe etwas verloren", "I lost something") },
			{ text: ot("Schaden oder Beschwerde", "Damage or complaint"), frage: ot("Ich möchte einen Schaden melden", "I want to report damage") },
			{ text: ot("Bewerbung", "Application"), frage: ot("Ich möchte mich bewerben", "I want to apply") },
			{ text: ot("Fahrkarte oder Abo", "Ticket or subscription"), frage: ot("Frage zu meinem Abo", "Question about my subscription") }
		]),
		vorschlaege: []
	};
}

// Wörter, die bei der Suche nichts bedeuten (Deutsch und Englisch).
const OTTO_FUELLWOERTER = ["bitte", "kann", "konnen", "mochte", "mochten", "wurde", "gibt", "habe", "haben", "eine", "einen", "einer", "dass", "wann", "warum", "welche", "welcher", "welches", "wieso", "wo", "mvb", "magdeburg", "magdeburger", "eigentlich", "mal", "auch", "noch", "schon", "sind", "wird", "werden", "mich", "mir", "dich", "dir",
	"please", "what", "where", "when", "which", "there", "have", "does", "could", "would", "about", "with", "this", "that", "your", "from", "tell"];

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
   8. KLICKS UND EINGABE
   --------------------------------------------------------------------- */
async function sendeFrage(text, mitAnhaengen) {
	text = String(text || "").trim();
	const anhaenge = mitAnhaengen ? ottoAnhaenge : [];
	if ((!text && !anhaenge.length) || ottoBeschaeftigt) {
		return;
	}
	// Noch keine Antwort auf die Einwilligung? Erst fragen.
	if (ottoEinwilligung() === null) {
		return;
	}
	// Gewählte Anhänge gehören jetzt zur Nachricht.
	if (mitAnhaengen) {
		ottoAnhaenge = [];
		zeigeGewaehlteAnhaenge();
	}
	kundeSagt(text, anhaenge);
	await beantworte(text, anhaenge);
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
		const eingabe = fenster.querySelector(".otto-eingabe .otto-text-eingabe");
		const text = eingabe.value;
		eingabe.value = "";
		sendeFrage(text, true);
	});
	// Büroklammer: Fotos oder Dateien wählen (höchstens 5).
	fenster.querySelector(".otto-anhang-knopf input").addEventListener("change", async function (ereignis) {
		const dateien = Array.from(ereignis.target.files || []).slice(0, 5 - ottoAnhaenge.length);
		for (const datei of dateien) {
			ottoAnhaenge.push(await leseAnhang(datei));
		}
		ereignis.target.value = "";   // dieselbe Datei kann noch einmal gewählt werden
		zeigeGewaehlteAnhaenge();
		fenster.querySelector(".otto-text-eingabe").focus();
	});
	// × an einem Anhang: wieder entfernen.
	fenster.querySelector(".otto-anhang-liste").addEventListener("click", function (ereignis) {
		const weg = ereignis.target.closest("[data-anhang-weg]");
		if (weg) {
			ottoAnhaenge.splice(Number(weg.dataset.anhangWeg), 1);
			zeigeGewaehlteAnhaenge();
		}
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
