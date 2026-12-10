/* =====================================================================
   seiten/linienuebersicht.js – NUR FÜR linien.html
   Netz und Linien im neuen Design:
     linien.html                         → Netzplan + alle Linien (Straßenbahn, Bus, Nacht)
     linien.html?linie=strassenbahn-9    → eine Linie: Streckenband mit allen Halten,
                                           Fahrzeit, Umstiege, kleiner Netzplan, Störungen

   LEGENDE
     1. Kleine Helfer (Gruppe, Endhalte, Fahrzeit, Länge)
     2. Netzplan als SVG (aus den echten Strecken gezeichnet)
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
	{ kennung: "strassenbahn", name: "Straßenbahn", symbol: "strassenbahn", text: "Das Rückgrat des Netzes – schnell, häufig und an vielen Halten barrierefrei." },
	{ kennung: "bus", name: "Bus", symbol: "bus", text: "Busse bringen Sie in die Stadtteile und ins Umland." },
	{ kennung: "nacht", name: "Nachtlinien", symbol: "mond", text: "Die Nachtfalter fahren, wenn die anderen schlafen – jede Nacht." }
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
   2. NETZPLAN ALS SVG
   Wir zeichnen die echten Strecken (Längengrad/Breitengrad) als Linien.
   Längengrade liegen in Magdeburg enger zusammen → mal cos(Breite),
   sonst wäre die Stadt in die Breite gezogen.
   hervorheben: Kennungen der Linien, die kräftig sein sollen (Rest blass).
   --------------------------------------------------------------------- */
function netzplanSvg(linien, hervorheben, optionen) {
	const einstellung = optionen || {};
	// Grenzen aus allen Punkten aller Linien.
	let westen = 999;
	let osten = -999;
	let sueden = 999;
	let norden = -999;
	(einstellung.ausschnitt || linien).forEach(function (linie) {
		(hauptvariante(linie).verlauf || []).forEach(function (punkt) {
			westen = Math.min(westen, punkt[0]);
			osten = Math.max(osten, punkt[0]);
			sueden = Math.min(sueden, punkt[1]);
			norden = Math.max(norden, punkt[1]);
		});
	});
	const streckung = Math.cos(((norden + sueden) / 2) * Math.PI / 180);
	const massstab = 1000 / Math.max((osten - westen) * streckung, norden - sueden);
	const rand = 24;
	const breite = (osten - westen) * streckung * massstab + rand * 2;
	const hoehe = (norden - sueden) * massstab + rand * 2;
	// Ein Punkt [Länge, Breite] → x,y im Bild.
	function xy(punkt) {
		return ((punkt[0] - westen) * streckung * massstab + rand).toFixed(1) + "," + ((norden - punkt[1]) * massstab + rand).toFixed(1);
	}

	// Reihenfolge: Busse unten, Straßenbahnen oben; hervorgehobene ganz oben.
	const reihenfolge = linien.slice().sort(function (erste, zweite) {
		const gewicht = function (linie) { return (hervorheben.includes(linie.kennung) ? 10 : 0) + (linie.verkehrsmittel === "strassenbahn" ? 2 : 0) + (istNachtlinie(linie.nummer) ? -1 : 0); };
		return gewicht(erste) - gewicht(zweite);
	});
	const striche = reihenfolge.map(function (linie) {
		const variante = hauptvariante(linie);
		if (!variante.verlauf || variante.verlauf.length < 2) {
			return "";
		}
		const kraeftig = !hervorheben.length || hervorheben.includes(linie.kennung);
		const dicke = (linie.verkehrsmittel === "strassenbahn" ? 7 : 4.5) * (einstellung.dicke || 1);
		return '<polyline class="netzplan-linie' + (kraeftig ? "" : " blass") + (istNachtlinie(linie.nummer) ? " nacht" : "") + '" data-kennung="' + linie.kennung + '" ' +
			'points="' + variante.verlauf.map(xy).join(" ") + '" stroke="' + linienfarbeAufKarte(linie) + '" stroke-width="' + dicke + '">' +
			"<title>" + sichererText((linie.verkehrsmittel === "strassenbahn" ? "Straßenbahn " : "Bus ") + linie.nummer) + "</title></polyline>";
	}).join("");

	// Knotenpunkte: Haltestellen, an denen viele der sichtbaren Linien halten.
	const zaehler = {};
	(hervorheben.length ? linien.filter(function (linie) { return hervorheben.includes(linie.kennung); }) : linien).forEach(function (linie) {
		new Set(linie.varianten.flatMap(function (variante) { return variante.haltestellen; })).forEach(function (id) {
			const name = grundname(haltestelle(id).name);
			zaehler[name] = zaehler[name] || { anzahl: 0, id: id };
			zaehler[name].anzahl++;
		});
	});
	const mindestens = einstellung.alleHalte ? 1 : 4;
	const knoten = Object.entries(zaehler).filter(function (eintrag) { return eintrag[1].anzahl >= mindestens; })
		.sort(function (erster, zweiter) { return zweiter[1].anzahl - erster[1].anzahl; })
		.slice(0, einstellung.alleHalte ? 80 : 18);
	const punkte = knoten.map(function (eintrag, stelle) {
		const daten = haltestelle(eintrag[1].id);
		const [x, y] = xy([daten.laengengrad, daten.breitengrad]).split(",");
		const beschriften = einstellung.alleHalte ? stelle === 0 || stelle === knoten.length - 1 || eintrag[1].beschriften : stelle < 10;
		return '<circle class="netzplan-knoten" cx="' + x + '" cy="' + y + '" r="' + (einstellung.alleHalte ? 6 : 8) + '"></circle>' +
			(beschriften ? '<text class="netzplan-name" x="' + (Number(x) + 11) + '" y="' + (Number(y) + 5) + '">' + sichererText(eintrag[0]) + "</text>" : "");
	}).join("");

	return '<svg class="netzplan" viewBox="0 0 ' + breite.toFixed(0) + " " + hoehe.toFixed(0) + '" role="img" aria-label="Netzplan der MVB">' + striche + punkte + "</svg>";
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
		// Netzplan: alle Linien, die passenden kräftig.
		const allePassen = kennungen.length === liniennetz.linien.length;
		document.querySelector("#netzplan").innerHTML = netzplanSvg(liniennetz.linien, allePassen ? [] : kennungen);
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
				"<div><h2>" + eintrag.name + " <small>" + inGruppe.length + "</small></h2><p>" + eintrag.text + "</p></div></div>" +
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
	document.querySelector("#linie-netzplan").innerHTML = netzplanSvg(liniennetz.linien, [linie.kennung], { ausschnitt: [linie], dicke: 1.4 });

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
