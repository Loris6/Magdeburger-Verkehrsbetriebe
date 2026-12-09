/* =====================================================================
   fahrplan.js – VERBINDUNGEN, ABFAHRTEN UND ECHTZEIT AUS DEM INTERNET

   Quellen:
     - Transitous (kostenlose Fahrplan-Auskunft für ganz Europa):
       Orte suchen, Verbindungen, Abfahrten
     - Dein Muvit-Dienst: echte Abfahrten der MVB mit Verspätungen

   LEGENDE
     1. Orte und Adressen suchen
     2. Verbindungen suchen
     3. Abfahrten an einer Haltestelle
     4. Nächste Abfahrt einer bestimmten Linie
   ===================================================================== */


// „Magdeburg, Alter Markt“ → „Alter Markt“ (wir sind ja in Magdeburg).
function ohneStadtname(name) {
	return String(name || "").replace(/^Magdeburg,\s*/, "").trim();
}

// Transitous nennt Verkehrsmittel „TRAM“, „BUS“ … – wir übersetzen.
function verkehrsmittelAusFahrplan(art) {
	if (art === "TRAM") {
		return "strassenbahn";
	}
	if (art === "BUS" || art === "COACH") {
		return "bus";
	}
	if (art === "WALK") {
		return "fussweg";
	}
	return "zug";   // alles andere (S-Bahn, Regionalzug …)
}


/* ---------------------------------------------------------------------
   1. ORTE UND ADRESSEN SUCHEN (für Start und Ziel)
   --------------------------------------------------------------------- */
async function sucheOrte(suchtext) {
	try {
		// „geocode“ = aus Text einen Ort mit Koordinaten machen.
		const adresse = EINSTELLUNGEN.adresseFahrplan + "/v1/geocode?" + adressParameter({
			text: suchtext + " Magdeburg",   // „Magdeburg“ anhängen, damit Orte hier bevorzugt werden
			language: "de",
			numResults: 8
		});
		const treffer = await ladeJson(adresse, 10000);
		// Nur Orte im Gebiet der MVB behalten (grob ein Rechteck um Magdeburg).
		return treffer
			.filter(function (ort) {
				return ort.lat > 52.02 && ort.lat < 52.24 && ort.lon > 11.47 && ort.lon < 11.80;
			})
			.map(function (ort) {
				// Adressen haben Straße + Hausnummer, andere Orte einen Namen.
				const name = ort.type === "ADDRESS" ? (ort.street || ort.name) + (ort.houseNumber ? " " + ort.houseNumber : "") : ort.name;
				return { name: ohneStadtname(name), breitengrad: ort.lat, laengengrad: ort.lon, art: ort.type === "STOP" ? "haltestelle" : "adresse" };
			});
	} catch (fehler) {
		return [];   // Bei Fehler einfach keine Vorschläge zeigen.
	}
}


/* ---------------------------------------------------------------------
   2. VERBINDUNGEN SUCHEN
   anfrage = { start, ziel, zeitpunkt (Date oder null), ankunft (true/false),
               verkehrsmittel ("" | "nahverkehr"), barrierefrei (true/false) }
   start und ziel = Ort mit breitengrad/laengengrad (und evtl. haltepunkt)
   --------------------------------------------------------------------- */
function ortFuerFahrplan(ort) {
	// Haltestellen aus unserem Netz haben eine Haltepunkt-Kennung – die ist genauer.
	if (ort.haltepunkt) {
		return ort.haltepunkt;
	}
	// Sonst Koordinaten „Breite,Länge“ mit 6 Nachkommastellen.
	return ort.breitengrad.toFixed(6) + "," + ort.laengengrad.toFixed(6);
}

async function sucheVerbindungen(anfrage) {
	const adresse = EINSTELLUNGEN.adresseFahrplan + "/v5/plan?" + adressParameter({
		fromPlace: ortFuerFahrplan(anfrage.start),
		toPlace: ortFuerFahrplan(anfrage.ziel),
		time: anfrage.zeitpunkt ? anfrage.zeitpunkt.toISOString() : null,   // leer = jetzt
		arriveBy: anfrage.ankunft ? "true" : null,                         // true = „Ankunft um“
		transitModes: anfrage.verkehrsmittel === "nahverkehr" ? "TRAM,BUS" : null,
		pedestrianProfile: anfrage.barrierefrei ? "WHEELCHAIR" : null,
		numItineraries: 6,                                                   // bis zu 6 Verbindungen
		language: "de"
	});
	const antwort = await ladeJson(adresse, 25000);
	// Jede Verbindung („itinerary“) in unsere einfache Form bringen.
	return (antwort.itineraries || []).map(function (verbindung) {
		const abschnitte = verbindung.legs.map(function (teil) {
			const art = verkehrsmittelAusFahrplan(teil.mode);
			// Zeiten: geplant und tatsächlich (mit Echtzeit).
			const abfahrtGeplant = teil.from.scheduledDeparture || teil.scheduledStartTime;
			const abfahrt = teil.from.departure || teil.startTime;
			const ankunftGeplant = teil.to.scheduledArrival || teil.scheduledEndTime;
			const ankunft = teil.to.arrival || teil.endTime;
			return {
				art: art,
				linie: art === "fussweg" ? null : erstelleLinie(teil.displayName || teil.routeShortName, art === "zug" ? "bus" : art),
				zugName: art === "zug" ? (teil.displayName || teil.routeShortName) : "",
				richtung: ohneStadtname(teil.headsign),
				von: ohneStadtname(teil.from.name),
				nach: ohneStadtname(teil.to.name),
				abfahrtGeplant: abfahrtGeplant,
				abfahrt: abfahrt,
				ankunftGeplant: ankunftGeplant,
				ankunft: ankunft,
				minuten: (teil.duration || 0) / 60,
				meter: teil.distance || 0,
				gleis: teil.from.track || "",
				zwischenhalte: (teil.intermediateStops || []).map(function (halt) {
					return { name: ohneStadtname(halt.name), zeit: halt.arrival || halt.departure };
				}),
				// Verspätung in Minuten (nur wenn Echtzeit vorhanden)
				verspaetungInMinuten: teil.realTime ? Math.round((new Date(abfahrt) - new Date(abfahrtGeplant)) / 60000) : null,
				hatEchtzeit: !!teil.realTime,
				faelltAus: !!teil.cancelled
			};
		}).filter(function (abschnitt) {
			// Winzige Fußwege (unter 1 Minute) weglassen.
			return !(abschnitt.art === "fussweg" && abschnitt.minuten < 1);
		});
		return {
			abfahrt: verbindung.startTime,
			ankunft: verbindung.endTime,
			minuten: verbindung.duration / 60,
			umstiege: verbindung.transfers,
			abschnitte: abschnitte
		};
	});
}


/* ---------------------------------------------------------------------
   3. ABFAHRTEN AN EINER HALTESTELLE
   haltestellenEintrag = { id: "de:15003:7333", haltepunkt, breitengrad, laengengrad }
   Zuerst die echte MVB-Echtzeit (Muvit-Dienst), sonst Transitous.
   --------------------------------------------------------------------- */
async function ladeAbfahrten(haltestellenEintrag, abZeitpunkt) {
	// Die Haltestellennummer ist der letzte Teil der Kennung: „de:15003:7333“ → „7333“.
	const nummer = String(haltestellenEintrag.id || "").split(":").pop();
	try {
		const adresse = EINSTELLUNGEN.adresseMuvitDienst + "/nv/departures?" + adressParameter({
			stop: nummer,
			duration: 90,                                          // die nächsten 90 Minuten
			when: abZeitpunkt ? abZeitpunkt.toISOString() : null
		});
		const antwort = await ladeJson(adresse, 12000);
		const liste = antwort.departures.map(function (abfahrt) {
			const produkt = abfahrt.line ? abfahrt.line.product : "";
			return {
				linie: erstelleLinie(abfahrt.line && abfahrt.line.name, produkt === "tram" ? "strassenbahn" : produkt === "bus" ? "bus" : null),
				richtung: ohneStadtname(abfahrt.direction),
				zeit: abfahrt.when || abfahrt.plannedWhen,
				geplant: abfahrt.plannedWhen || abfahrt.when,
				// Der Dienst liefert die Verspätung in Sekunden → durch 60 = Minuten.
				verspaetungInMinuten: abfahrt.delay !== null ? Math.round(abfahrt.delay / 60) : null,
				hatEchtzeit: abfahrt.delay !== null,
				faelltAus: !!abfahrt.cancelled,
				bahnsteig: abfahrt.platform || ""
			};
		});
		return { quelle: "MVB-Echtzeit", liste: liste };
	} catch (fehler) {
		// Muvit-Dienst nicht erreichbar → weiter mit Transitous.
	}
	const adresse = EINSTELLUNGEN.adresseFahrplan + "/v5/stoptimes?" + adressParameter({
		stopId: haltestellenEintrag.haltepunkt || null,
		center: haltestellenEintrag.haltepunkt ? null : haltestellenEintrag.breitengrad + "," + haltestellenEintrag.laengengrad,
		radius: 150,                                               // alle Bahnsteige im Umkreis von 150 m
		n: 40,
		time: abZeitpunkt ? abZeitpunkt.toISOString() : null,
		language: "de"
	});
	const antwort = await ladeJson(adresse, 15000);
	const liste = (antwort.stopTimes || []).map(function (abfahrt) {
		const geplant = abfahrt.place.scheduledDeparture;
		const zeit = abfahrt.place.departure || geplant;
		return {
			linie: erstelleLinie(abfahrt.routeShortName, verkehrsmittelAusFahrplan(abfahrt.mode)),
			richtung: ohneStadtname(abfahrt.headsign),
			zeit: zeit,
			geplant: geplant,
			verspaetungInMinuten: abfahrt.realTime ? Math.round((new Date(zeit) - new Date(geplant)) / 60000) : null,
			hatEchtzeit: !!abfahrt.realTime,
			faelltAus: !!abfahrt.cancelled,
			bahnsteig: abfahrt.place.track || ""
		};
	}).filter(function (abfahrt) {
		// Nur Straßenbahn und Bus (keine Züge).
		return abfahrt.linie.verkehrsmittel === "strassenbahn" || abfahrt.linie.verkehrsmittel === "bus";
	});
	return { quelle: "Fahrplan (Transitous)", liste: liste };
}


/* ---------------------------------------------------------------------
   4. NÄCHSTE ABFAHRT EINER BESTIMMTEN LINIE (für die interaktive Karte)
   Sucht die erste Fahrt der Linie in die richtige Richtung ab einer Zeit.
   --------------------------------------------------------------------- */
async function naechsteAbfahrt(haltestellenId, linie, richtung, abZeitpunkt) {
	try {
		const daten = haltestelle(haltestellenId);
		const ergebnis = await ladeAbfahrten({ id: haltestellenId, haltepunkt: daten.haltepunkt, breitengrad: daten.breitengrad, laengengrad: daten.laengengrad }, abZeitpunkt);
		// Nur diese Linie, nicht ausgefallen, nicht vor der gewünschten Zeit.
		const passend = ergebnis.liste.filter(function (abfahrt) {
			return abfahrt.linie.nummer === linie.nummer && !abfahrt.faelltAus && new Date(abfahrt.zeit) >= abZeitpunkt;
		});
		// Möglichst eine Fahrt in dieselbe Richtung (erstes Wort des Ziels vergleichen).
		const erstesWort = suchform(richtung).split(" ")[0];
		const gleicheRichtung = passend.find(function (abfahrt) {
			return suchform(abfahrt.richtung).includes(erstesWort);
		});
		return gleicheRichtung || passend[0] || null;
	} catch (fehler) {
		return null;
	}
}
