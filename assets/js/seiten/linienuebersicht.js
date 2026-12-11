/* =====================================================================
   seiten/linienuebersicht.js – NUR FÜR linien.html
   Netz und Linien im neuen Design:
     linien.html                         → Netzplan + alle Linien (Straßenbahn, Bus, Nacht)
     linien.html?linie=strassenbahn-9    → eine Linie: Streckenband mit allen Halten,
                                           Fahrzeit, Umstiege, kleiner Netzplan, Störungen

   LEGENDE
     1. Kleine Helfer (Gruppe, Endhalte, Fahrzeit, Länge)
     2. Netzplan als Schema (klare 45°-Linien, parallele Linien, saubere Namen)
     3. Übersicht: Filter, Suche, Linien-Karten
     4. Eine Linie: Kopf, Richtungen, Streckenband, Seitenleiste
     5. Start
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. KLEINE HELFER
   --------------------------------------------------------------------- */
// Kurzname der Linien-Seite der MVB (mit Fahrplänen), z. B. „strassenbahnlinie-9“.
function linienSeitenName(linie) {
	if (istNachtlinie(linie.nummer)) {
		return "nachtfalter-linie-" + linie.nummer.toLowerCase();
	}
	return (linie.verkehrsmittel === "strassenbahn" ? "strassenbahnlinie-" : "buslinie-") + linie.nummer.toLowerCase();
}

// Zu welcher Gruppe gehört eine Linie? „strassenbahn“, „bus“ oder „nacht“.
function liniengruppe(linie) {
	return istNachtlinie(linie.nummer) ? "nacht" : linie.verkehrsmittel;
}

const LINIENGRUPPEN = [
	{ kennung: "strassenbahn", name: "Straßenbahn", symbol: "strassenbahn", text: "Das Rückgrat des Netzes – schnell, häufig und an vielen Halten barrierefrei.", fahrzeuge: ["ngt10d", "ngt8d"] },
	{ kennung: "bus", name: "Bus", symbol: "bus", text: "Busse bringen Sie in die Stadtteile und ins Umland.", fahrzeuge: ["man12", "man18"] },
	{ kennung: "nacht", name: "Nachtlinien", symbol: "mond", text: "Die Nachtfalter fahren, wenn die anderen schlafen – jede Nacht.", fahrzeuge: ["ngt8d", "man12"] }
];

// Erste und letzte Haltestelle einer Richtung (ohne „(Tram)“ u. Ä.).
function endhalte(variante) {
	const erste = haltestelle(variante.haltestellen[0]);
	const letzte = haltestelle(variante.haltestellen[variante.haltestellen.length - 1]);
	return [grundname(erste ? erste.name : "?"), grundname(letzte ? letzte.name : variante.ziel)];
}

// Fahrzeit vom ersten bis zum letzten Halt (Minuten).
function fahrzeit(variante) {
	const zeiten = variante.fahrzeiten || [];
	return zeiten.length ? zeiten[zeiten.length - 1] - zeiten[0] : 0;
}

// Länge einer Strecke in Kilometern (aus dem Verlauf, Punkt für Punkt).
function streckenlaenge(variante) {
	const punkte = variante.verlauf || [];
	let meter = 0;
	for (let nummer = 1; nummer < punkte.length; nummer++) {
		meter += entfernungInMetern(punkte[nummer - 1][1], punkte[nummer - 1][0], punkte[nummer][1], punkte[nummer][0]);
	}
	return meter / 1000;
}

// Die längste Richtung einer Linie (für Netzplan und Karten).
function hauptvariante(linie) {
	return linie.varianten.slice().sort(function (erste, zweite) { return zweite.haltestellen.length - erste.haltestellen.length; })[0];
}

// Schriftfarbe, die auf der Linienfarbe gut lesbar ist (gelbe 3 → schwarz).
function schriftAufLinie(linie) {
	return punktfarbeAufLinie(linienfarbe(linie));
}


/* ---------------------------------------------------------------------
   2. NETZPLAN ALS SCHEMA (wie ein gedruckter Liniennetzplan)
   Nicht die echten Kurven, sondern ein klarer Plan:
     a) Haltestellen mit gleichem Namen werden zu einem Punkt.
     b) „Wichtige“ Halte (Endhalte, Abzweige, Umstiege) kommen auf ein
        Raster. Die Innenstadt wird dabei etwas aufgezogen (Lupe),
        damit dort genug Platz für Namen ist.
     c) Zwischen zwei wichtigen Halten läuft ein „Korridor“ – nur waagrecht,
        senkrecht oder im 45°-Winkel, mit höchstens einem Knick.
     d) Fahren mehrere Linien durch einen Korridor, liegen sie nebeneinander
        (parallel versetzt) statt übereinander.
     e) Namen werden so gesetzt, dass sie sich nicht überdecken.
   --------------------------------------------------------------------- */
const NETZPLAN_RASTER = 24;          // Abstand der Rasterpunkte
const NETZPLAN_LUECKE = 1;         // Lücke zwischen parallelen Linien
const netzplanSpeicher = {};         // fertige Pläne (Berechnung nur einmal)

// Reihenfolge der Linien im Bündel: Straßenbahn, Bus, Nacht – jeweils nach Nummer.
function netzplanOrdnung(linie) {
	const art = istNachtlinie(linie.nummer) ? 2 : linie.verkehrsmittel === "strassenbahn" ? 0 : 1;
	return art * 1000 + (parseInt(String(linie.nummer).replace(/\D/g, ""), 10) || 0);
}

// Strichbreite: Straßenbahn kräftig, Bus und Nacht schmaler.
function netzplanBreite(linie) {
	if (istNachtlinie(linie.nummer)) {
		return 3.5;
	}
	return linie.verkehrsmittel === "strassenbahn" ? 6 : 3.5;
}

// Schlüssel für eine Verbindung zweier Halte (Reihenfolge egal).
function netzplanKante(erster, zweiter) {
	return erster < zweiter ? erster + "\n" + zweiter : zweiter + "\n" + erster;
}

// Weg von a nach b nur mit 0°, 45° und 90° – höchstens ein Knick.
// hinweis: ungefähre Lage der Zwischenhalte; der Knick kommt auf die Seite, wo sie liegen.
function netzplanOktiWeg(a, b, hinweis) {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const breit = Math.abs(dx);
	const hoch = Math.abs(dy);
	if (!breit || !hoch || breit === hoch) {
		return [a, b];
	}
	const schritt = Math.min(breit, hoch);
	const schraegZuerst = { x: a.x + Math.sign(dx) * schritt, y: a.y + Math.sign(dy) * schritt };
	const geradeZuerst = { x: b.x - Math.sign(dx) * schritt, y: b.y - Math.sign(dy) * schritt };
	if (!hinweis) {
		return [a, schraegZuerst, b];
	}
	const abstand = function (punkt) { return Math.hypot(punkt.x - hinweis.x, punkt.y - hinweis.y); };
	return [a, abstand(schraegZuerst) <= abstand(geradeZuerst) ? schraegZuerst : geradeZuerst, b];
}

// Punkt auf einem Linienzug bei Anteil t (0…1) – mit Richtung an dieser Stelle.
function netzplanPunktBei(punkte, anteil) {
	let gesamt = 0;
	for (let i = 1; i < punkte.length; i++) {
		gesamt += Math.hypot(punkte[i].x - punkte[i - 1].x, punkte[i].y - punkte[i - 1].y);
	}
	let rest = gesamt * anteil;
	for (let i = 1; i < punkte.length; i++) {
		const laenge = Math.hypot(punkte[i].x - punkte[i - 1].x, punkte[i].y - punkte[i - 1].y);
		if (rest <= laenge || i === punkte.length - 1) {
			const t = laenge ? Math.min(1, rest / laenge) : 0;
			return {
				x: punkte[i - 1].x + (punkte[i].x - punkte[i - 1].x) * t,
				y: punkte[i - 1].y + (punkte[i].y - punkte[i - 1].y) * t,
				rx: (punkte[i].x - punkte[i - 1].x) / (laenge || 1),
				ry: (punkte[i].y - punkte[i - 1].y) / (laenge || 1)
			};
		}
		rest -= laenge;
	}
	return { x: punkte[0].x, y: punkte[0].y, rx: 1, ry: 0 };
}

// Linienzug seitlich verschieben (für parallele Linien). Ecken bleiben sauber (Gehrung).
function netzplanVerschiebe(punkte, abstand) {
	if (!abstand) {
		return punkte.slice();
	}
	const normale = function (von, nach) {
		const laenge = Math.hypot(nach.x - von.x, nach.y - von.y) || 1;
		return { x: -(nach.y - von.y) / laenge, y: (nach.x - von.x) / laenge };
	};
	return punkte.map(function (punkt, stelle) {
		const vorher = stelle > 0 ? normale(punkte[stelle - 1], punkt) : null;
		const nachher = stelle < punkte.length - 1 ? normale(punkt, punkte[stelle + 1]) : null;
		if (!vorher || !nachher) {
			const n = vorher || nachher;
			return { x: punkt.x + n.x * abstand, y: punkt.y + n.y * abstand };
		}
		const summe = { x: vorher.x + nachher.x, y: vorher.y + nachher.y };
		const laenge = Math.hypot(summe.x, summe.y) || 1;
		const mitte = { x: summe.x / laenge, y: summe.y / laenge };
		const faktor = abstand / Math.max(0.4, mitte.x * vorher.x + mitte.y * vorher.y);
		return { x: punkt.x + mitte.x * faktor, y: punkt.y + mitte.y * faktor };
	});
}

// Linienzug als SVG-Pfad mit abgerundeten Ecken.
function netzplanPfad(punkte) {
	const sauber = punkte.filter(function (punkt, stelle) {
		return !stelle || Math.hypot(punkt.x - punkte[stelle - 1].x, punkt.y - punkte[stelle - 1].y) > 0.3;
	});
	const zahl = function (wert) { return wert.toFixed(1); };
	let pfad = "M" + zahl(sauber[0].x) + " " + zahl(sauber[0].y);
	for (let i = 1; i < sauber.length; i++) {
		const punkt = sauber[i];
		if (i === sauber.length - 1) {
			pfad += "L" + zahl(punkt.x) + " " + zahl(punkt.y);
			break;
		}
		// Ecke: kurz davor abbiegen, Bogen um die Ecke, kurz danach weiter.
		const vorher = sauber[i - 1];
		const nachher = sauber[i + 1];
		const laenge1 = Math.hypot(punkt.x - vorher.x, punkt.y - vorher.y);
		const laenge2 = Math.hypot(nachher.x - punkt.x, nachher.y - punkt.y);
		const bogen = Math.min(12, laenge1 / 2, laenge2 / 2);
		const start = { x: punkt.x - (punkt.x - vorher.x) / laenge1 * bogen, y: punkt.y - (punkt.y - vorher.y) / laenge1 * bogen };
		const ende = { x: punkt.x + (nachher.x - punkt.x) / laenge2 * bogen, y: punkt.y + (nachher.y - punkt.y) / laenge2 * bogen };
		pfad += "L" + zahl(start.x) + " " + zahl(start.y) + "Q" + zahl(punkt.x) + " " + zahl(punkt.y) + " " + zahl(ende.x) + " " + zahl(ende.y);
	}
	return pfad;
}

// Berechnet den schematischen Plan für eine Gruppe von Linien.
function netzplanAufbau(linien) {
	const schluessel = linien.map(function (linie) { return linie.kennung; }).sort().join(",");
	if (netzplanSpeicher[schluessel]) {
		return netzplanSpeicher[schluessel];
	}

	// a) Knoten (ein Punkt je Haltestellenname) und Folgen (Halte je Richtung).
	// Teil-Halte desselben Ortes („Hauptbahnhof/Kölner Platz“, „Hauptbahnhof/Willy-Brandt-Platz“)
	// werden zu einem Punkt („Hauptbahnhof“), wenn sie höchstens 400 m auseinanderliegen.
	const lageJeName = {};
	linien.forEach(function (linie) {
		linie.varianten.forEach(function (variante) {
			variante.haltestellen.forEach(function (id) {
				const daten = haltestelle(id);
				if (daten) {
					lageJeName[grundname(daten.name)] = daten;
				}
			});
		});
	});
	const zusammen = {};
	Object.keys(lageJeName).forEach(function (name) {
		const vorne = name.split("/")[0].trim();
		if (vorne !== name && vorne.length >= 4) {
			zusammen[vorne] = (zusammen[vorne] || []).concat(name);
		}
	});
	const punktName = {};
	Object.entries(zusammen).forEach(function (eintrag) {
		const teile = eintrag[1];
		const nah = teile.length >= 2 && teile.every(function (erster) {
			return teile.every(function (zweiter) {
				const a = lageJeName[erster];
				const b = lageJeName[zweiter];
				return Math.hypot((a.breitengrad - b.breitengrad) * 111000, (a.laengengrad - b.laengengrad) * 68000) <= 400;
			});
		});
		if (nah) {
			teile.forEach(function (name) { punktName[name] = eintrag[0]; });
		}
	});
	const knoten = {};
	const folgen = [];
	linien.forEach(function (linie) {
		linie.varianten.forEach(function (variante) {
			const namen = [];
			variante.haltestellen.forEach(function (id) {
				const daten = haltestelle(id);
				if (!daten) {
					return;
				}
				const name = punktName[grundname(daten.name)] || grundname(daten.name);
				if (!knoten[name]) {
					knoten[name] = { name: name, id: id, laenge: 0, breite: 0, anzahl: 0, linien: new Set(), nachbarn: new Set(), endhalt: new Set() };
				}
				const eintrag = knoten[name];
				eintrag.laenge += daten.laengengrad;
				eintrag.breite += daten.breitengrad;
				eintrag.anzahl++;
				eintrag.linien.add(linie.kennung);
				if (namen[namen.length - 1] !== name) {
					namen.push(name);
				}
			});
			if (namen.length >= 2) {
				folgen.push({ linie: linie, namen: namen });
				knoten[namen[0]].endhalt.add(linie.kennung);
				knoten[namen[namen.length - 1]].endhalt.add(linie.kennung);
			}
		});
	});
	const kanten = {};
	folgen.forEach(function (folge) {
		for (let i = 0; i < folge.namen.length - 1; i++) {
			const [a, b] = [folge.namen[i], folge.namen[i + 1]];
			knoten[a].nachbarn.add(b);
			knoten[b].nachbarn.add(a);
			const kante = netzplanKante(a, b);
			kanten[kante] = kanten[kante] || new Set();
			kanten[kante].add(folge.linie.kennung);
		}
	});
	const linienDerKante = function (a, b) { return Array.from(kanten[netzplanKante(a, b)] || []).sort().join(","); };
	const liste = Object.values(knoten).filter(function (eintrag) { return eintrag.nachbarn.size; });

	// Wichtig: Endhalt, Abzweig (nicht genau 2 Nachbarn) oder hier ändert sich, welche Linien fahren.
	liste.forEach(function (eintrag) {
		const nachbarn = Array.from(eintrag.nachbarn);
		eintrag.wichtig = eintrag.endhalt.size > 0 || nachbarn.length !== 2 ||
			linienDerKante(eintrag.name, nachbarn[0]) !== linienDerKante(eintrag.name, nachbarn[1]);
	});

	// b) Lage: Länge/Breite → x/y, dann „Lupe“: nahe der Mitte gestreckt, außen gestaucht.
	liste.forEach(function (eintrag) {
		eintrag.laenge /= eintrag.anzahl;
		eintrag.breite /= eintrag.anzahl;
	});
	// Mitte der Lupe: Schwerpunkt, gewichtet nach Anzahl der Linien (hoch drei) → liegt in der Innenstadt.
	const zentrum = { laenge: 0, breite: 0 };
	let gewichte = 0;
	liste.forEach(function (eintrag) {
		const gewicht = Math.pow(eintrag.linien.size, 3);
		zentrum.laenge += eintrag.laenge * gewicht;
		zentrum.breite += eintrag.breite * gewicht;
		gewichte += gewicht;
	});
	zentrum.laenge /= gewichte;
	zentrum.breite /= gewichte;
	const streckung = Math.cos(zentrum.breite * Math.PI / 180);
	let weiteste = 0;
	liste.forEach(function (eintrag) {
		eintrag.gx = (eintrag.laenge - zentrum.laenge) * streckung * 1.25; // etwas breiter – Magdeburg ist lang und schmal
		eintrag.gy = zentrum.breite - eintrag.breite;
		weiteste = Math.max(weiteste, Math.hypot(eintrag.gx, eintrag.gy));
	});
	const radius = 640; // halbe Größe des Plans
	liste.forEach(function (eintrag) {
		const abstand = Math.hypot(eintrag.gx, eintrag.gy);
		const faktor = abstand ? Math.pow(abstand / weiteste, 0.55) * radius / abstand : 0;
		eintrag.x0 = eintrag.gx * faktor;
		eintrag.y0 = eintrag.gy * faktor;
	});

	// c) Korridore zwischen wichtigen Halten. Doppelte Wege oder Schleifen → einen Zwischenhalt wichtig machen.
	let korridore = [];
	for (let runde = 0; runde < 30; runde++) {
		korridore = [];
		const besucht = new Set();
		const anfaenge = liste.filter(function (eintrag) { return eintrag.wichtig; });
		anfaenge.forEach(function (start) {
			start.nachbarn.forEach(function (nachbar) {
				if (besucht.has(netzplanKante(start.name, nachbar))) {
					return;
				}
				const weg = [start.name];
				let vorher = start.name;
				let jetzt = nachbar;
				while (true) {
					besucht.add(netzplanKante(vorher, jetzt));
					weg.push(jetzt);
					if (knoten[jetzt].wichtig || weg.length > 400) {
						break;
					}
					const weiter = Array.from(knoten[jetzt].nachbarn).find(function (name) { return name !== vorher; });
					vorher = jetzt;
					jetzt = weiter;
				}
				korridore.push({ namen: weg });
			});
		});
		// Ringe ohne wichtigen Halt: einen Halt wichtig machen und neu rechnen.
		const uebrig = Object.keys(kanten).find(function (kante) { return !besucht.has(kante); });
		if (uebrig) {
			knoten[uebrig.split("\n")[0]].wichtig = true;
			continue;
		}
		const paare = {};
		let geaendert = false;
		korridore.forEach(function (korridor) {
			const ende = korridor.namen[korridor.namen.length - 1];
			const paar = netzplanKante(korridor.namen[0], ende);
			const innen = korridor.namen.slice(1, -1);
			if ((korridor.namen[0] === ende || paare[paar]) && innen.length) {
				knoten[innen[Math.floor(innen.length / 2)]].wichtig = true;
				geaendert = true;
			}
			paare[paar] = true;
		});
		if (!geaendert) {
			break;
		}
	}

	// Wichtige Halte aufs Raster setzen (wichtigste zuerst, Kollisionen → nächster freier Punkt).
	const belegt = new Set();
	liste.filter(function (eintrag) { return eintrag.wichtig; })
		.sort(function (erster, zweiter) { return zweiter.linien.size - erster.linien.size; })
		.forEach(function (eintrag) {
			const rx = eintrag.x0 / NETZPLAN_RASTER;
			const ry = eintrag.y0 / NETZPLAN_RASTER;
			let bester = null;
			for (let ring = 0; ring < 8 && !bester; ring++) {
				for (let gx = Math.round(rx) - ring; gx <= Math.round(rx) + ring; gx++) {
					for (let gy = Math.round(ry) - ring; gy <= Math.round(ry) + ring; gy++) {
						if (belegt.has(gx + "," + gy)) {
							continue;
						}
						const abstand = Math.hypot(gx - rx, gy - ry);
						if (!bester || abstand < bester.abstand) {
							bester = { gx: gx, gy: gy, abstand: abstand };
						}
					}
				}
			}
			belegt.add(bester.gx + "," + bester.gy);
			eintrag.x = bester.gx * NETZPLAN_RASTER;
			eintrag.y = bester.gy * NETZPLAN_RASTER;
		});

	// Korridore zeichnen: Richtung immer „nach rechts/unten“, damit die Reihenfolge der Linien überall gleich ist.
	const korridorDerKante = {};
	const ordnung = {};
	linien.forEach(function (linie) { ordnung[linie.kennung] = linie; });
	korridore.forEach(function (korridor, nummer) {
		let namen = korridor.namen;
		const a = knoten[namen[0]];
		const b = knoten[namen[namen.length - 1]];
		if (b.x < a.x || (b.x === a.x && b.y < a.y)) {
			namen = namen.slice().reverse();
		}
		korridor.namen = namen;
		const anfang = knoten[namen[0]];
		const ende = knoten[namen[namen.length - 1]];
		const innen = namen.slice(1, -1).map(function (name) { return knoten[name]; });
		const mitte = innen.length ? innen[Math.floor(innen.length / 2)] : null;
		korridor.punkte = netzplanOktiWeg(anfang, ende, mitte ? { x: mitte.x0, y: mitte.y0 } : null);
		// Linien im Korridor nebeneinander: Gesamtbreite, dann jede Linie an ihren Platz.
		korridor.linien = Array.from(kanten[netzplanKante(namen[0], namen[1])]).map(function (kennung) { return ordnung[kennung]; })
			.sort(function (erste, zweite) { return netzplanOrdnung(erste) - netzplanOrdnung(zweite); });
		const breiten = korridor.linien.map(netzplanBreite);
		korridor.gesamt = breiten.reduce(function (summe, breite) { return summe + breite; }, 0) + NETZPLAN_LUECKE * (breiten.length - 1);
		korridor.versatz = {};
		let lauf = -korridor.gesamt / 2;
		korridor.linien.forEach(function (linie, stelle) {
			korridor.versatz[linie.kennung] = lauf + breiten[stelle] / 2;
			lauf += breiten[stelle] + NETZPLAN_LUECKE;
		});
		// Zwischenhalte gleichmäßig verteilen.
		korridor.halte = innen.map(function (eintrag, stelle) {
			const lage = netzplanPunktBei(korridor.punkte, (stelle + 1) / (innen.length + 1));
			eintrag.x = lage.x;
			eintrag.y = lage.y;
			eintrag.richtung = { x: lage.rx, y: lage.ry };
			return eintrag;
		});
		for (let i = 0; i < namen.length - 1; i++) {
			korridorDerKante[netzplanKante(namen[i], namen[i + 1])] = nummer;
		}
	});

	// d) Linienwege: Folge der Halte → Korridore hintereinander, jeweils mit dem Versatz der Linie.
	const wege = {};
	folgen.forEach(function (folge) {
		const punkte = [];
		let i = 0;
		while (i < folge.namen.length - 1) {
			const korridor = korridore[korridorDerKante[netzplanKante(folge.namen[i], folge.namen[i + 1])]];
			const stelle = korridor.namen.indexOf(folge.namen[i]);
			const vorwaerts = korridor.namen[stelle + 1] === folge.namen[i + 1];
			let stueck = netzplanVerschiebe(korridor.punkte, korridor.versatz[folge.linie.kennung] || 0);
			if (!vorwaerts) {
				stueck = stueck.reverse();
			}
			punkte.push.apply(punkte, stueck);
			i += vorwaerts ? korridor.namen.length - 1 - stelle : stelle;
		}
		wege[folge.linie.kennung] = wege[folge.linie.kennung] || [];
		wege[folge.linie.kennung].push(punkte);
	});

	const ergebnis = { knoten: liste, korridore: korridore, wege: wege, linien: linien };
	netzplanSpeicher[schluessel] = ergebnis;
	return ergebnis;
}

// Schneidet eine Strecke (a→b) ein Rechteck? (für die Platzwahl der Namen)
function netzplanStreckeImKasten(a, b, kasten) {
	let t0 = 0;
	let t1 = 1;
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const pruefe = [[-dx, a.x - kasten.x1], [dx, kasten.x2 - a.x], [-dy, a.y - kasten.y1], [dy, kasten.y2 - a.y]];
	for (const [p, q] of pruefe) {
		if (!p) {
			if (q < 0) {
				return false;
			}
			continue;
		}
		const r = q / p;
		if (p < 0) {
			t0 = Math.max(t0, r);
		} else {
			t1 = Math.min(t1, r);
		}
		if (t0 > t1) {
			return false;
		}
	}
	return true;
}

// Zeichnet den Plan.
// hervorheben: Kennungen, die kräftig bleiben (leer = alle kräftig).
// optionen.ausschnitt: nur um diese Linien herum zeigen (Linien-Seite), alle ihre Halte beschriften.
function netzplanSvg(linien, hervorheben, optionen) {
	const einstellung = optionen || {};
	const plan = netzplanAufbau(linien);
	const kraeftig = function (kennung) { return !hervorheben.length || hervorheben.includes(kennung); };
	const zahl = function (wert) { return wert.toFixed(1); };

	// Linien: Busse unten, Straßenbahnen darüber, hervorgehobene ganz oben.
	const reihenfolge = linien.filter(function (linie) { return plan.wege[linie.kennung]; }).sort(function (erste, zweite) {
		const gewicht = function (linie) { return (kraeftig(linie.kennung) ? 10 : 0) + (linie.verkehrsmittel === "strassenbahn" ? 2 : 0); };
		return gewicht(erste) - gewicht(zweite);
	});
	const striche = reihenfolge.map(function (linie) {
		const breite = netzplanBreite(linie);
		const nacht = istNachtlinie(linie.nummer);
		return '<g class="netzplan-linie' + (kraeftig(linie.kennung) ? "" : " blass") + (nacht ? " nacht" : "") + '" data-kennung="' + linie.kennung + '" stroke="' + linienfarbeAufKarte(linie) + '" stroke-width="' + breite + '"' +
			(nacht ? ' stroke-dasharray="' + breite * 1.6 + " " + breite * 1.1 + '"' : "") + ">" +
			"<title>" + sichererText((nacht ? "Nachtlinie " : linie.verkehrsmittel === "strassenbahn" ? "Straßenbahn " : "Bus ") + linie.nummer) + "</title>" +
			plan.wege[linie.kennung].map(function (punkte) { return '<path d="' + netzplanPfad(punkte) + '"></path>'; }).join("") +
		"</g>";
	}).join("");

	// Halte auf dem Weg: kleine weiße „Kapseln“ quer über alle Linien des Korridors.
	const halte = [];
	plan.korridore.forEach(function (korridor) {
		const sichtbar = korridor.linien.some(function (linie) { return kraeftig(linie.kennung); });
		korridor.halte.forEach(function (eintrag) {
			const n = { x: -eintrag.richtung.y, y: eintrag.richtung.x };
			const erste = korridor.versatz[korridor.linien[0].kennung];
			const letzte = korridor.versatz[korridor.linien[korridor.linien.length - 1].kennung];
			const von = { x: eintrag.x + n.x * erste, y: eintrag.y + n.y * erste };
			const bis = { x: eintrag.x + n.x * letzte, y: eintrag.y + n.y * letzte };
			const d = "M" + zahl(von.x) + " " + zahl(von.y) + "L" + zahl(bis.x + 0.01) + " " + zahl(bis.y);
			halte.push('<g class="netzplan-halt' + (sichtbar ? "" : " blass") + '"><path class="rand" d="' + d + '"></path><path d="' + d + '"></path></g>');
		});
	});

	// Wichtige Halte: weißer Kreis – oder bei breiten Bündeln eine Kapsel quer über alle Linien.
	const breitester = {};
	plan.korridore.forEach(function (korridor) {
		const punkte = korridor.punkte;
		[[korridor.namen[0], punkte[0], punkte[1]], [korridor.namen[korridor.namen.length - 1], punkte[punkte.length - 1], punkte[punkte.length - 2]]].forEach(function (ende) {
			if (!breitester[ende[0]] || korridor.gesamt > breitester[ende[0]].gesamt) {
				const laenge = Math.hypot(ende[2].x - ende[1].x, ende[2].y - ende[1].y) || 1;
				breitester[ende[0]] = { gesamt: korridor.gesamt, nx: -(ende[2].y - ende[1].y) / laenge, ny: (ende[2].x - ende[1].x) / laenge };
			}
		});
	});
	const wichtige = plan.knoten.filter(function (eintrag) { return eintrag.wichtig; });
	const kreise = wichtige.map(function (eintrag) {
		const sichtbar = Array.from(eintrag.linien).some(kraeftig);
		const buendel = breitester[eintrag.name] || { gesamt: 0, nx: 0, ny: 1 };
		const halb = Math.max(0, buendel.gesamt / 2 - 2.5);
		const klasse = "netzplan-knoten" + (sichtbar ? "" : " blass");
		if (halb < 1.5) {
			eintrag.r = 6;
			eintrag.kasten = { x1: eintrag.x - 6, y1: eintrag.y - 6, x2: eintrag.x + 6, y2: eintrag.y + 6 };
			return '<circle class="' + klasse + '" cx="' + zahl(eintrag.x) + '" cy="' + zahl(eintrag.y) + '" r="6"></circle>';
		}
		const von = { x: eintrag.x - buendel.nx * halb, y: eintrag.y - buendel.ny * halb };
		const bis = { x: eintrag.x + buendel.nx * halb, y: eintrag.y + buendel.ny * halb };
		eintrag.r = Math.max(7, halb * Math.max(Math.abs(buendel.nx), Math.abs(buendel.ny)) + 6);
		eintrag.kasten = { x1: Math.min(von.x, bis.x) - 7, y1: Math.min(von.y, bis.y) - 7, x2: Math.max(von.x, bis.x) + 7, y2: Math.max(von.y, bis.y) + 7 };
		const d = "M" + zahl(von.x) + " " + zahl(von.y) + "L" + zahl(bis.x) + " " + zahl(bis.y);
		return '<g class="' + klasse + ' kapsel"><path class="rand" d="' + d + '"></path><path d="' + d + '"></path></g>';
	}).join("");

	// Ausschnitt: Grenzen der hervorgehobenen Linien (oder des ganzen Plans).
	const imAusschnitt = einstellung.ausschnitt ? einstellung.ausschnitt.map(function (linie) { return linie.kennung; }) : null;
	let grenzen = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
	Object.keys(plan.wege).forEach(function (kennung) {
		if (imAusschnitt && !imAusschnitt.includes(kennung)) {
			return;
		}
		plan.wege[kennung].forEach(function (punkte) {
			punkte.forEach(function (punkt) {
				grenzen = { x1: Math.min(grenzen.x1, punkt.x), y1: Math.min(grenzen.y1, punkt.y), x2: Math.max(grenzen.x2, punkt.x), y2: Math.max(grenzen.y2, punkt.y) };
			});
		});
	});

	// e) Namen setzen. Hindernisse: Kreise, schon gesetzte Namen, Linien.
	const strecken = [];
	Object.values(plan.wege).forEach(function (liste) {
		liste.forEach(function (punkte) {
			for (let i = 1; i < punkte.length; i++) {
				strecken.push([punkte[i - 1], punkte[i]]);
			}
		});
	});
	const belegt = wichtige.map(function (eintrag) { return eintrag.kasten; });
	const ueberlappt = function (a, b) { return a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1; };

	// Welche Halte bekommen einen Namen?
	let kandidaten;
	if (imAusschnitt) {
		kandidaten = plan.knoten.filter(function (eintrag) { return imAusschnitt.some(function (kennung) { return eintrag.linien.has(kennung); }); });
	} else {
		kandidaten = wichtige.filter(function (eintrag) { return Array.from(eintrag.linien).some(kraeftig); });
	}
	kandidaten.sort(function (erster, zweiter) {
		const wert = function (eintrag) { return (eintrag.endhalt.size ? 25 : 0) + eintrag.linien.size * 10 + (eintrag.wichtig ? 5 : 0); };
		return wert(zweiter) - wert(erster);
	});

	const namen = [];
	kandidaten.forEach(function (eintrag) {
		const gross = eintrag.linien.size >= 4;
		const faktor = einstellung.schriftFaktor || 1;
		const schrift = (gross ? 14 : 12.5) * faktor;
		const text = eintrag.name;
		const textBreite = text.length * schrift * 0.56;
		// Linien-Zeichen an Endhalten (nur sichtbare Linien, höchstens 6).
		const zeichen = Array.from(eintrag.endhalt).filter(kraeftig).map(function (kennung) { return plan.linien.find(function (linie) { return linie.kennung === kennung; }); })
			.filter(Boolean).sort(function (erste, zweite) { return netzplanOrdnung(erste) - netzplanOrdnung(zweite); }).slice(0, 6);
		const zeichenBreiten = zeichen.map(function (linie) { return 10 + String(linie.nummer).length * 7; });
		const zeichenZeile = zeichenBreiten.reduce(function (summe, breite) { return summe + breite + 3; }, 0) - (zeichen.length ? 3 : 0);
		const breite = Math.max(textBreite, zeichenZeile);
		const hoehe = schrift + 3 + (zeichen.length ? 18 : 0);
		// Abstand zum Halt: bei Kapseln die halbe Breite/Höhe des Kastens.
		const k = eintrag.kasten || { x1: eintrag.x - 4, y1: eintrag.y - 4, x2: eintrag.x + 4, y2: eintrag.y + 4 };
		const rw = (k.x2 - k.x1) / 2;
		const rh = (k.y2 - k.y1) / 2;
		const richtung = eintrag.richtung;
		// Mögliche Plätze: rechts, links, oben, unten, schräg.
		let plaetze = [
			[eintrag.x + rw + 4, eintrag.y, "start", "mitte"],
			[eintrag.x - rw - 4, eintrag.y, "end", "mitte"],
			[eintrag.x + rw * 0.7 + 3, eintrag.y - rh * 0.7 - 2, "start", "unten"],
			[eintrag.x + rw * 0.7 + 3, eintrag.y + rh * 0.7 + 2, "start", "oben"],
			[eintrag.x - rw * 0.7 - 3, eintrag.y - rh * 0.7 - 2, "end", "unten"],
			[eintrag.x - rw * 0.7 - 3, eintrag.y + rh * 0.7 + 2, "end", "oben"],
			[eintrag.x, eintrag.y - rh - 3, "middle", "unten"],
			[eintrag.x, eintrag.y + rh + 3, "middle", "oben"]
		];
		// Zwischenhalt auf einem waagrechten Stück: Namen lieber darüber/darunter.
		if (richtung && Math.abs(richtung.y) < 0.2) {
			plaetze = [plaetze[2], plaetze[3], plaetze[4], plaetze[5], plaetze[6], plaetze[7], plaetze[0], plaetze[1]];
		}
		let bester = null;
		plaetze.forEach(function (platz, stelle) {
			const [px, py, waagrecht, senkrecht] = platz;
			const links = waagrecht === "start" ? px : waagrecht === "end" ? px - breite : px - breite / 2;
			const oben = senkrecht === "mitte" ? py - schrift / 2 - 2 : senkrecht === "oben" ? py : py - hoehe;
			const kasten = { x1: links - 2, y1: oben - 1, x2: links + breite + 2, y2: oben + hoehe + 1 };
			if (belegt.some(function (anderer) { return ueberlappt(kasten, anderer); })) {
				return;
			}
			const kreuzungen = strecken.filter(function (strecke) { return netzplanStreckeImKasten(strecke[0], strecke[1], kasten); }).length;
			const wertung = kreuzungen * 10 + stelle;
			if (!bester || wertung < bester.wertung) {
				bester = { wertung: wertung, links: links, oben: oben, waagrecht: waagrecht, kasten: kasten };
			}
		});
		if (!bester || (bester.wertung >= 30 && !eintrag.endhalt.size && eintrag.linien.size < 3 && !imAusschnitt)) {
			return;
		}
		belegt.push(bester.kasten);
		const ankerX = bester.waagrecht === "start" ? bester.links : bester.waagrecht === "end" ? bester.links + breite : bester.links + breite / 2;
		let inhalt = '<text class="netzplan-name' + (gross ? " gross" : "") + '" x="' + zahl(ankerX) + '" y="' + zahl(bester.oben + schrift - 1) + '" text-anchor="' + bester.waagrecht + '"' + (faktor !== 1 ? ' style="font-size:' + zahl(schrift) + 'px"' : "") + ">" + sichererText(text) + "</text>";
		if (zeichen.length) {
			let x = bester.waagrecht === "start" ? bester.links : bester.waagrecht === "end" ? bester.links + breite - zeichenZeile : bester.links + (breite - zeichenZeile) / 2;
			const y = bester.oben + schrift + 3;
			zeichen.forEach(function (linie, stelle) {
				const farbe = linienfarbeAufKarte(linie);
				inhalt += '<g class="netzplan-zeichen" data-kennung="' + linie.kennung + '"><rect x="' + zahl(x) + '" y="' + zahl(y) + '" width="' + zeichenBreiten[stelle] + '" height="15" rx="4" fill="' + farbe + '"></rect>' +
					'<text x="' + zahl(x + zeichenBreiten[stelle] / 2) + '" y="' + zahl(y + 11.3) + '" fill="' + punktfarbeAufLinie(farbe) + '">' + sichererText(linie.nummer) + "</text></g>";
				x += zeichenBreiten[stelle] + 3;
			});
		}
		namen.push('<g class="netzplan-beschriftung">' + inhalt + "</g>");
		// Der Name soll ganz zu sehen sein → Ausschnitt wächst mit.
		grenzen = { x1: Math.min(grenzen.x1, bester.kasten.x1), y1: Math.min(grenzen.y1, bester.kasten.y1), x2: Math.max(grenzen.x2, bester.kasten.x2), y2: Math.max(grenzen.y2, bester.kasten.y2) };
	});

	const rand = imAusschnitt ? 24 : 16;
	// Kurze, flache Linien: Ausschnitt nach oben und unten erweitern, damit der Plan nicht winzig wird.
	if (imAusschnitt && grenzen.y2 - grenzen.y1 < (grenzen.x2 - grenzen.x1) * 0.7) {
		const mehr = ((grenzen.x2 - grenzen.x1) * 0.7 - (grenzen.y2 - grenzen.y1)) / 2;
		grenzen.y1 -= mehr;
		grenzen.y2 += mehr;
	}
	const ansicht = [grenzen.x1 - rand, grenzen.y1 - rand, grenzen.x2 - grenzen.x1 + rand * 2, grenzen.y2 - grenzen.y1 + rand * 2].map(zahl).join(" ");
	return '<svg class="netzplan" viewBox="' + ansicht + '" role="img" aria-label="Schematischer Netzplan der MVB">' +
		striche + '<g class="netzplan-halte">' + halte.join("") + "</g>" + kreise + namen.join("") + "</svg>";
}


/* ---------------------------------------------------------------------
   3. ÜBERSICHT: FILTER, SUCHE, LINIEN-KARTEN
   --------------------------------------------------------------------- */
// Eine Linien-Karte: Farbstreifen links, großes Linien-Zeichen, Endhalte, Halte und Fahrzeit.
function linienKarte(linie) {
	const variante = linie.varianten[0];
	const [von, nach] = endhalte(variante);
	return '<a class="linien-karte" href="linien.html?linie=' + encodeURIComponent(linie.kennung) + '" style="--linienfarbe:' + linienfarbeAufKarte(linie) + '" data-kennung="' + linie.kennung + '">' +
		linienZeichen(linie, "gross") +
		'<span class="linien-karte-text">' +
			// Mini-Strecke: zwei Punkte in Linienfarbe, verbunden durch einen Strich – oben Start, unten Ziel.
			'<span class="linien-karte-strecke"><span>' + sichererText(von) + "</span><span>" + sichererText(nach) + "</span></span>" +
			"<small>" + variante.haltestellen.length + " Halte · " + fahrzeit(variante) + " Min. · " + streckenlaenge(variante).toFixed(1).replace(".", ",") + " km</small>" +
		"</span>" +
		symbol("pfeil", "linien-karte-weiter") +
	"</a>";
}

function zeigeUebersicht(bereich) {
	let gruppe = lade("linien-gruppe", "alle");
	let suche = "";

	const zaehle = function (kennung) { return liniennetz.linien.filter(function (linie) { return liniengruppe(linie) === kennung; }).length; };
	bereich.innerHTML =
		'<div class="netz-steuerung">' +
			'<div class="netz-schalter" id="netz-schalter" role="tablist" aria-label="Verkehrsmittel">' +
				'<button type="button" data-gruppe="alle">' + symbol("ebenen") + "<span>Alle</span><small>" + liniennetz.linien.length + "</small></button>" +
				LINIENGRUPPEN.map(function (eintrag) {
					return '<button type="button" data-gruppe="' + eintrag.kennung + '" class="netz-schalter-' + eintrag.kennung + '">' + symbol(eintrag.symbol) + "<span>" + eintrag.name + "</span><small>" + zaehle(eintrag.kennung) + "</small></button>";
				}).join("") +
			"</div>" +
			'<input class="feld-eingabe netz-suche" id="netz-suche" type="search" placeholder="Linie oder Haltestelle, z. B. 9 oder Hasselbachplatz" autocomplete="off" aria-label="Linie oder Haltestelle suchen">' +
		"</div>" +
		'<section class="netzplan-kasten" aria-label="Netzplan">' +
			'<div class="netzplan-kopf"><h2>Netzplan</h2><p>Fahren Sie mit der Maus über eine Linie – ein Klick öffnet ihren Verlauf.</p></div>' +
			'<div class="netzplan-flaeche" id="netzplan"></div>' +
			'<div class="netzplan-legende" id="netzplan-legende"></div>' +
		"</section>" +
		'<div id="linien-gruppen"></div>' +
		'<p class="datum-zeile quellen-zeile">Quelle: ' + sichererText(liniennetz.quelle) + " · Stand " + datumKurz(liniennetz.erstellt) + "</p>";

	// Welche Linien passen zu Gruppe und Suche?
	function passendeLinien() {
		const gesucht = suchform(suche);
		return liniennetz.linien.filter(function (linie) {
			if (gruppe !== "alle" && liniengruppe(linie) !== gruppe) {
				return false;
			}
			if (!gesucht) {
				return true;
			}
			if (suchform(linie.nummer) === gesucht || suchform("linie " + linie.nummer) === gesucht) {
				return true;
			}
			// Haltestellenname: Linie hält dort?
			return linie.varianten.some(function (variante) {
				return variante.haltestellen.some(function (id) { return suchform(haltestelle(id).name).includes(gesucht); });
			});
		});
	}

	function zeichne() {
		document.querySelectorAll("#netz-schalter button").forEach(function (knopf) {
			knopf.setAttribute("aria-selected", knopf.dataset.gruppe === gruppe);
		});
		const liste = sortiereLinien(passendeLinien());
		const kennungen = liste.map(function (linie) { return linie.kennung; });
		// Netzplan: alle Linien der Gruppe (bei „Alle“ ohne Nachtlinien – die fahren auf denselben Wegen),
		// die zur Suche passenden kräftig.
		const basis = liniennetz.linien.filter(function (linie) {
			return gruppe === "alle" ? !istNachtlinie(linie.nummer) || (suche && kennungen.includes(linie.kennung)) : liniengruppe(linie) === gruppe;
		});
		const allePassen = basis.every(function (linie) { return kennungen.includes(linie.kennung); });
		const flaeche = document.querySelector("#netzplan");
		flaeche.innerHTML = netzplanSvg(basis, allePassen ? [] : kennungen);
		// Auf dem Handy ist der Plan breiter als der Bildschirm → in die Mitte (Innenstadt) scrollen.
		flaeche.scrollLeft = (flaeche.scrollWidth - flaeche.clientWidth) / 2;
		document.querySelector("#netzplan-legende").innerHTML = liste.slice(0, 40).map(function (linie) {
			return '<a href="linien.html?linie=' + linie.kennung + '" data-kennung="' + linie.kennung + '">' + linienZeichen(linie) + "</a>";
		}).join("");
		// Gruppen mit Karten.
		document.querySelector("#linien-gruppen").innerHTML = LINIENGRUPPEN.map(function (eintrag) {
			const inGruppe = liste.filter(function (linie) { return liniengruppe(linie) === eintrag.kennung; });
			if (!inGruppe.length) {
				return "";
			}
			return '<section class="abschnitt linien-gruppe linien-gruppe-' + eintrag.kennung + '">' +
				'<div class="linien-gruppe-kopf"><span class="linien-gruppe-symbol">' + symbol(eintrag.symbol) + "</span>" +
				"<div><h2>" + eintrag.name + " <small>" + inGruppe.length + "</small></h2><p>" + eintrag.text + "</p>" + fahrzeugChips(eintrag.fahrzeuge) + "</div></div>" +
				'<div class="linien-karten">' + inGruppe.map(linienKarte).join("") + "</div></section>";
		}).join("") || '<p class="leer-hinweis abschnitt">Keine Linie gefunden.</p>';
	}

	document.querySelector("#netz-schalter").addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest("button[data-gruppe]");
		if (knopf) {
			gruppe = knopf.dataset.gruppe;
			speichere("linien-gruppe", gruppe);
			zeichne();
		}
	});
	document.querySelector("#netz-suche").addEventListener("input", verzoegert(function (ereignis) {
		suche = ereignis.target.value;
		zeichne();
	}, 150));

	// Netzplan: Maus über einer Linie (oder ihrem Zeichen) → diese hervorheben; Klick → Linie öffnen.
	const flaeche = document.querySelector("#netzplan");
	function markiere(kennung) {
		flaeche.querySelectorAll(".netzplan-linie").forEach(function (strich) {
			strich.classList.toggle("markiert", strich.dataset.kennung === kennung);
		});
		flaeche.classList.toggle("hat-markierung", Boolean(kennung));
	}
	[flaeche, document.querySelector("#netzplan-legende"), document.querySelector("#linien-gruppen")].forEach(function (behaelter) {
		behaelter.addEventListener("mouseover", function (ereignis) {
			const treffer = ereignis.target.closest("[data-kennung]");
			markiere(treffer ? treffer.dataset.kennung : "");
		});
		behaelter.addEventListener("mouseleave", function () { markiere(""); });
	});
	flaeche.addEventListener("click", function (ereignis) {
		const strich = ereignis.target.closest(".netzplan-linie");
		if (strich) {
			location.href = "linien.html?linie=" + encodeURIComponent(strich.dataset.kennung);
		}
	});

	zeichne();
}


/* ---------------------------------------------------------------------
   4. EINE LINIE
   --------------------------------------------------------------------- */
async function zeigeLinie(bereich, linie, seiten) {
	const gruppe = LINIENGRUPPEN.find(function (eintrag) { return eintrag.kennung === liniengruppe(linie); });
	const name = (istNachtlinie(linie.nummer) ? "Nachtlinie " : linie.verkehrsmittel === "strassenbahn" ? "Straßenbahn " : "Bus ") + linie.nummer;
	const seitenName = linienSeitenName(linie);
	const hatSeite = seiten.some(function (seite) { return seite.kurzname === seitenName; });
	const [von, nach] = endhalte(linie.varianten[0]);
	document.title = name + " – Linienverlauf – MVB";
	document.querySelector("#seitenkopf-titel").textContent = name;
	document.querySelector("#seitenkopf-text").textContent = "Linienverlauf mit allen Halten, Fahrzeiten und Umstiegen.";
	document.querySelector("#brotkrumen-ende").outerHTML = '<a href="linien.html">Netz &amp; Linien</a><span>›</span><span>' + sichererText(name) + "</span>";

	bereich.innerHTML =
		'<section class="linie-kopf" style="--linienfarbe:' + linienfarbeAufKarte(linie) + "; --linienschrift:" + schriftAufLinie(linie) + '">' +
			'<div class="linie-kopf-zeichen">' + linienZeichen(linie, "riesig") + "</div>" +
			'<div class="linie-kopf-text">' +
				'<span class="linie-kopf-gruppe">' + symbol(gruppe.symbol) + gruppe.name + "</span>" +
				"<h2>" + sichererText(von) + ' <span aria-hidden="true">⇄</span> ' + sichererText(nach) + "</h2>" +
				'<div class="linie-fakten" id="linie-fakten"></div>' +
				// Fahrzeuge, die auf dieser Art von Linie unterwegs sind (eigene Fahrzeug-Symbole).
				'<div class="linie-fahrzeuge"><small>' + t("Unterwegs mit", "Vehicles", "Diese Fahrzeuge fahren hier") + "</small>" + fahrzeugChips(gruppe.fahrzeuge) + "</div>" +
			"</div>" +
			'<div class="linie-kopf-knoepfe">' +
				'<a class="knopf knopf-klein" href="karte.html?linie=' + encodeURIComponent(linie.kennung) + '">' + symbol("karte") + "Auf der Karte</a>" +
				(hatSeite ? '<a class="knopf knopf-klein knopf-umrandet" href="seite.html?id=' + encodeURIComponent(seitenName) + '">' + symbol("datei") + "Fahrpläne</a>" : "") +
			"</div>" +
		"</section>" +
		'<div class="linie-spalten">' +
			'<div class="linie-haupt">' +
				'<div class="netz-schalter linie-richtungen" id="linie-richtungen" role="tablist" aria-label="Richtung">' +
					linie.varianten.map(function (variante, nummer) {
						return '<button type="button" data-variante="' + nummer + '">' + symbol("pfeil") + "<span>" + sichererText(grundname(variante.ziel)) + "</span><small>" + variante.haltestellen.length + " Halte</small></button>";
					}).join("") +
				"</div>" +
				'<ol class="linien-strecke" id="linien-strecke" style="--linienfarbe:' + linienfarbeAufKarte(linie) + '"></ol>' +
			"</div>" +
			'<aside class="linie-seitenleiste">' +
				'<div class="netzplan-kasten klein"><div class="netzplan-flaeche" id="linie-netzplan"></div></div>' +
				'<div class="netzausbau-kasten" id="linie-meldungen"><h3>Meldungen zur Linie</h3><div class="lade-kreisel"></div></div>' +
			"</aside>" +
		"</div>";

	// Kleiner Netzplan: ganzes Netz blass, diese Linie kräftig, Ausschnitt um die Linie.
	const umfeld = liniennetz.linien.filter(function (andere) { return andere === linie || istNachtlinie(andere.nummer) === istNachtlinie(linie.nummer); });
	document.querySelector("#linie-netzplan").innerHTML = netzplanSvg(umfeld, [linie.kennung], { ausschnitt: [linie], schriftFaktor: 1.3 });

	// Streckenband einer Richtung zeichnen.
	function zeichneRichtung(nummer) {
		const variante = linie.varianten[nummer];
		document.querySelectorAll("#linie-richtungen button").forEach(function (knopf) {
			knopf.setAttribute("aria-selected", Number(knopf.dataset.variante) === nummer);
		});
		const zeiten = variante.fahrzeiten || [];
		const barrierefrei = variante.haltestellen.filter(function (id) { return barrierefreiheitsZeichen(haltestelle(id).name); }).length;
		document.querySelector("#linie-fakten").innerHTML =
			"<span>" + symbol("haltestelle") + variante.haltestellen.length + " Halte</span>" +
			"<span>" + symbol("uhr") + fahrzeit(variante) + " Min.</span>" +
			"<span>" + symbol("route") + streckenlaenge(variante).toFixed(1).replace(".", ",") + " km</span>" +
			(barrierefrei ? "<span>" + symbol("rollstuhl") + barrierefrei + " barrierefrei</span>" : "");
		document.querySelector("#linien-strecke").innerHTML = variante.haltestellen.map(function (id, stelle) {
			const daten = haltestelle(id);
			const umstiege = sortiereLinien(linienAnHaltestelle(id).filter(function (andere) {
				return andere.nummer !== linie.nummer && istNachtlinie(andere.nummer) === istNachtlinie(linie.nummer);
			}));
			const ende = stelle === 0 || stelle === variante.haltestellen.length - 1;
			const minuten = zeiten.length ? zeiten[stelle] - zeiten[0] : null;
			return '<li class="' + (ende ? "endhalt" : "") + (umstiege.length >= 3 ? " knoten" : "") + '">' +
				'<span class="strecke-zeit">' + (minuten === null ? "" : stelle === 0 ? "ab" : "+" + minuten + "′") + "</span>" +
				'<span class="strecke-punkt" aria-hidden="true"></span>' +
				'<a class="strecke-halt" href="abfahrten.html?haltestelle=' + encodeURIComponent(id) + '">' +
					'<span class="strecke-name">' + sichererText(grundname(daten.name)) + barrierefreiheitsZeichen(daten.name) + "</span>" +
					(umstiege.length ? '<span class="strecke-umstiege">' + linienGruppen(umstiege) + "</span>" : "") +
				"</a>" +
			"</li>";
		}).join("");
	}
	document.querySelector("#linie-richtungen").addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest("button[data-variante]");
		if (knopf) {
			zeichneRichtung(Number(knopf.dataset.variante));
		}
	});
	zeichneRichtung(0);

	// Meldungen (Baustellen, Störungen), die diese Linie nennen.
	const meldungen = (await ladeAlleStoerungen().catch(function () { return []; })).filter(function (stoerung) {
		return (stoerung.linien || []).some(function (andere) { return String(andere.nummer).toUpperCase() === String(linie.nummer).toUpperCase(); });
	});
	document.querySelector("#linie-meldungen").innerHTML = "<h3>Meldungen zur Linie</h3>" + (meldungen.length
		? '<ul class="pfeil-liste">' + meldungen.slice(0, 6).map(function (stoerung) {
			return '<li><a href="' + (stoerung.kurzname ? "meldung.html?id=" + encodeURIComponent(stoerung.kurzname) : "stoerungen.html") + '"><span>' +
				sichererText(stoerung.titel) + "<small>" + schilderHtml(stoerung.schilder) + "</small></span>" + symbol("pfeil") + "</a></li>";
		}).join("") + "</ul>"
		: '<p class="linie-alles-gut">' + symbol("haken") + "Gerade ist nichts gemeldet – die Linie fährt planmäßig.</p>");
}


/* ---------------------------------------------------------------------
   5. START
   --------------------------------------------------------------------- */
document.addEventListener("DOMContentLoaded", async function () {
	await ladeLiniennetz();
	const bereich = document.querySelector("#linien");
	const kennung = leseAusAdresse("linie");
	const linie = kennung ? linieMitKennung(kennung) : null;
	if (linie) {
		zeigeLinie(bereich, linie, await ladeAlleSeiten());
		return;
	}
	zeigeUebersicht(bereich);
});
