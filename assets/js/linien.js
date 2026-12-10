/* =====================================================================
   linien.js – LINIEN IM MUVIT-STIL UND STATUS EINER FAHRT
   Zeigt Linien so an wie in Muvit:  [Tram][9]   [Bus][73]

   LEGENDE
     1. Welche Nummern sind Straßenbahnen? Was ist eine Nachtlinie?
     2. Linienfarbe herausfinden
     3. Linien-Zeichen als HTML bauen
     4. Linien sortieren und gruppieren
     5. Status einer Fahrt (pünktlich, verspätet …)
     6. Linien in einem Text finden („Linien 52, N5 und N9“)
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. STRASSENBAHN ODER BUS? NACHTLINIE?
   --------------------------------------------------------------------- */
// Alle Straßenbahn-Nummern der MVB. Alles andere ist ein Bus.
const STRASSENBAHN_NUMMERN = ["1", "2", "3", "4", "5", "6", "8", "9", "10", "13", "15"];

function istStrassenbahnNummer(nummer) {
	// includes prüft, ob der Wert in der Liste steht. String() macht aus 9 den Text "9".
	return STRASSENBAHN_NUMMERN.includes(String(nummer));
}

function istNachtlinie(nummer) {
	// /^N\s?\d/ ist ein „regulärer Ausdruck“ (Suchmuster): beginnt mit N, evtl. Leerzeichen, dann eine Ziffer.
	return /^N\s?\d/i.test(String(nummer || ""));
}

// Baut ein einheitliches Linien-Objekt: { nummer: "9", verkehrsmittel: "strassenbahn" }
// Rohtexte wie „Str 10“ oder „Bus 73“ werden aufgeräumt.
function erstelleLinie(rohtext, verkehrsmittel) {
	let nummer = String(rohtext || "").trim();
	// „Str 10“ oder „Tram 10“ → Straßenbahn
	if (/^(str|tram|straßenbahn)\b/i.test(nummer)) {
		verkehrsmittel = verkehrsmittel || "strassenbahn";
	}
	// „Bus 73“ → Bus
	if (/^bus\b/i.test(nummer)) {
		verkehrsmittel = verkehrsmittel || "bus";
	}
	// Das Wort vorne entfernen, nur die Nummer behalten.
	nummer = nummer.replace(/^(str|tram|straßenbahn|bus)\s+/i, "").trim();
	// Immer noch unklar? Dann anhand der Nummer entscheiden.
	if (!verkehrsmittel) {
		verkehrsmittel = istStrassenbahnNummer(nummer) ? "strassenbahn" : "bus";
	}
	return { nummer: nummer || "?", verkehrsmittel: verkehrsmittel };
}


/* ---------------------------------------------------------------------
   2. LINIENFARBE
   Die Farben stehen in variables.css. getComputedStyle liest sie aus,
   damit es nur EINE Stelle gibt, an der Farben festgelegt werden.
   --------------------------------------------------------------------- */
function farbeAusVariablen(name) {
	return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// Farbe für das Feld mit der Nummer.
function linienfarbe(linie) {
	if (istNachtlinie(linie.nummer)) {
		return farbeAusVariablen("--farbe-linie-nacht");
	}
	if (linie.verkehrsmittel === "strassenbahn") {
		// z. B. --farbe-linie-strassenbahn-9; falls unbekannt: rot wie das Tram-Zeichen.
		return farbeAusVariablen("--farbe-linie-strassenbahn-" + linie.nummer) || farbeAusVariablen("--farbe-zeichen-strassenbahn");
	}
	if (/^(SEV|EV)/i.test(linie.nummer)) {
		return farbeAusVariablen("--farbe-linie-ersatzverkehr");
	}
	return farbeAusVariablen("--farbe-linie-bus");
}

// Farbe für die Karte: Busse lila (sonst sieht man sie auf grauer Karte schlecht).
function linienfarbeAufKarte(linie) {
	if (!linie) {
		return farbeAusVariablen("--farbe-fussweg");
	}
	if (linie.verkehrsmittel === "bus" && !istNachtlinie(linie.nummer)) {
		return farbeAusVariablen("--farbe-linie-bus-auf-karte");
	}
	return linienfarbe(linie);
}

// Für Haltestellenpunkte: auf hellen Linien (z. B. gelbe 3) schwarze Punkte, sonst weiße.
function punktfarbeAufLinie(hexFarbe) {
	// "#EAD248" → Zahl; dann Rot-, Grün-, Blau-Anteil herausrechnen.
	const zahl = parseInt(String(hexFarbe || "#000000").replace("#", ""), 16);
	const rot = (zahl >> 16) & 255;
	const gruen = (zahl >> 8) & 255;
	const blau = zahl & 255;
	// Wahrgenommene Helligkeit: Grün wirkt am hellsten, Blau am dunkelsten.
	const helligkeit = (rot * 0.299 + gruen * 0.587 + blau * 0.114) / 255;
	return helligkeit > 0.7 ? "#000000" : "#FFFFFF";
}


/* ---------------------------------------------------------------------
   3. LINIEN-ZEICHEN ALS HTML
   groesse: "" (normal) oder "gross"
   --------------------------------------------------------------------- */
function verkehrsmittelZeichen(verkehrsmittel) {
	if (verkehrsmittel === "strassenbahn") {
		return '<span class="verkehrsmittel-zeichen strassenbahn" title="Straßenbahn">Tram</span>';
	}
	return '<span class="verkehrsmittel-zeichen bus" title="Bus">Bus</span>';
}

function liniennummerFeld(linie) {
	// Busse bekommen zusätzlich die Klasse „bus“ (runde Form, style.css 14).
	const zusatz = linie.verkehrsmittel === "bus" ? " bus" : "";
	// style="background: …" setzt die Farbe direkt an diesem einen Element.
	// Schrift: weiß – nur auf hellen Farben (gelbe 3) schwarz, damit man die Nummer lesen kann.
	const farbe = linienfarbe(linie);
	return '<span class="linien-nummer' + zusatz + '" style="background:' + farbe + ";color:" + punktfarbeAufLinie(farbe) + '">' + sichererText(linie.nummer) + "</span>";
}

// [Tram][9] – Zeichen und Nummer zusammen.
function linienZeichen(linie, groesse) {
	if (!linie) {
		return "";
	}
	const titel = (linie.verkehrsmittel === "strassenbahn" ? "Straßenbahn " : "Bus ") + linie.nummer;
	return '<span class="linie ' + (groesse || "") + '" title="' + sichererText(titel) + '">' +
		verkehrsmittelZeichen(linie.verkehrsmittel) + liniennummerFeld(linie) + "</span>";
}


/* ---------------------------------------------------------------------
   4. SORTIEREN UND GRUPPIEREN
   --------------------------------------------------------------------- */
// Zahl aus der Liniennummer holen („N5“ → 5), sonst 999.
function zahlAusNummer(nummer) {
	const treffer = String(nummer).match(/\d+/);
	return treffer ? Number(treffer[0]) : 999;
}

// Straßenbahn vor Bus, Tag vor Nacht, dann nach Nummer.
function sortiereLinien(linien) {
	// slice() macht eine Kopie, damit die Original-Liste unverändert bleibt.
	return (linien || []).slice().sort(function (erste, zweite) {
		if (erste.verkehrsmittel !== zweite.verkehrsmittel) {
			return erste.verkehrsmittel === "strassenbahn" ? -1 : 1;   // negativ = erste kommt zuerst
		}
		if (istNachtlinie(erste.nummer) !== istNachtlinie(zweite.nummer)) {
			return istNachtlinie(erste.nummer) ? 1 : -1;
		}
		return zahlAusNummer(erste.nummer) - zahlAusNummer(zweite.nummer);
	});
}

// Mehrere Linien kompakt: [Tram] 1 2 9  [Bus] 52 73
function linienGruppen(linien) {
	const strassenbahnen = [];
	const busse = [];
	sortiereLinien(linien).forEach(function (linie) {
		// Nach Verkehrsmittel aufteilen, doppelte Nummern überspringen.
		const ziel = linie.verkehrsmittel === "strassenbahn" ? strassenbahnen : busse;
		if (!ziel.some(function (vorhanden) { return vorhanden.nummer === linie.nummer; })) {
			ziel.push(linie);
		}
	});
	let html = "";
	if (strassenbahnen.length) {
		html += '<span class="linie">' + verkehrsmittelZeichen("strassenbahn") + strassenbahnen.map(liniennummerFeld).join("") + "</span> ";
	}
	if (busse.length) {
		html += '<span class="linie">' + verkehrsmittelZeichen("bus") + busse.map(liniennummerFeld).join("") + "</span>";
	}
	return html;
}


/* ---------------------------------------------------------------------
   5. STATUS EINER FAHRT (wie in Muvit)
   fahrt = { verspaetungInMinuten, hatEchtzeit, faelltAus }
   Gibt Text und CSS-Klasse zurück.
   --------------------------------------------------------------------- */
function statusEinerFahrt(fahrt) {
	if (fahrt.faelltAus) {
		return { text: "Fällt aus", klasse: "status-verspaetet" };
	}
	if (!fahrt.hatEchtzeit || fahrt.verspaetungInMinuten === null || fahrt.verspaetungInMinuten === undefined) {
		return { text: "Planmäßig", klasse: "status-planmaessig" };
	}
	if (fahrt.verspaetungInMinuten < 0) {
		return { text: "Früher (" + fahrt.verspaetungInMinuten + " Min.)", klasse: "status-frueher" };
	}
	if (fahrt.verspaetungInMinuten === 0) {
		return { text: "Pünktlich", klasse: "status-puenktlich" };
	}
	if (fahrt.verspaetungInMinuten < 5) {
		return { text: "Leicht verspätet (+" + fahrt.verspaetungInMinuten + " Min.)", klasse: "status-leicht-verspaetet" };
	}
	return { text: "Verspätet (+" + fahrt.verspaetungInMinuten + " Min.)", klasse: "status-verspaetet" };
}

// Uhrzeit mit Status: wenn verschoben, geplante Zeit durchgestrichen davor.
function uhrzeitMitStatus(geplant, tatsaechlich, fahrt) {
	const status = statusEinerFahrt(fahrt);
	// Gleich oder keine Echtzeit: nur eine Zeit anzeigen.
	if (!tatsaechlich || !geplant || Math.abs(new Date(tatsaechlich) - new Date(geplant)) < 30000) {
		return '<span class="' + status.klasse + '">' + uhrzeit(geplant || tatsaechlich) + "</span>";
	}
	return '<span class="geplante-zeit">' + uhrzeit(geplant) + '</span> <span class="' + status.klasse + '">' + uhrzeit(tatsaechlich) + "</span>";
}

// Die Legende der Status-Farben steht direkt im HTML (verbindungen.html, abfahrten.html).


/* ---------------------------------------------------------------------
   6. LINIEN IN EINEM TEXT FINDEN
   „Buslinien 52, N5 und N9 werden umgeleitet“ → drei Bus-Linien.
   --------------------------------------------------------------------- */
function linienImText(text) {
	const gefunden = [];
	// Suchmuster: ein Wort wie „Linie“/„Buslinien“, danach Nummern getrennt durch Komma oder „und“.
	const muster = /\b(Straßenbahnlinien?|Straßenbahn|Buslinien?|Nachtbuslinien?|Nachtlinien?|Linien?)\s+((?:N?\d{1,3})(?:\s*(?:,|und|sowie|\/)\s*N?\d{1,3})*)/gi;
	let treffer;
	// exec findet bei jedem Aufruf den nächsten Treffer, bis keiner mehr da ist (null).
	while ((treffer = muster.exec(String(text || ""))) !== null) {
		const wort = treffer[1].toLowerCase();
		// Die Nummern einzeln herauslösen.
		treffer[2].split(/\s*(?:,|und|sowie|\/)\s*/).forEach(function (nummer) {
			if (!nummer || Number(nummer) > 999) {
				return;   // keine Jahreszahlen o. Ä.
			}
			let verkehrsmittel;
			if (wort.includes("straßenbahn")) {
				verkehrsmittel = "strassenbahn";
			} else if (wort.includes("bus")) {
				verkehrsmittel = "bus";
			} else {
				verkehrsmittel = istStrassenbahnNummer(nummer) || nummer === "N2" || nummer === "N8" ? "strassenbahn" : "bus";
			}
			// Nur einmal aufnehmen.
			if (!gefunden.some(function (linie) { return linie.nummer === nummer && linie.verkehrsmittel === verkehrsmittel; })) {
				gefunden.push({ nummer: nummer, verkehrsmittel: verkehrsmittel });
			}
		});
	}
	return sortiereLinien(gefunden);
}
