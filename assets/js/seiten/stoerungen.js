/* =====================================================================
   seiten/stoerungen.js – NUR FÜR stoerungen.html
   Alle Baustellen und Störungen, gefiltert und nach Straßenbahn/Bus
   gruppiert. Jeder Eintrag klappt auf und zeigt die Störungskarte.
   ===================================================================== */

document.addEventListener("DOMContentLoaded", async function () {

	const bereich = document.querySelector("#stoerungs-gruppen");   // hier erscheinen die Gruppen
	const anzahl = document.querySelector("#anzahl");               // „Es wurden … gefunden“
	const linienFeld = document.querySelector("#filter-linie");
	const artFeld = document.querySelector("#filter-art");
	const zeitraumFeld = document.querySelector("#filter-zeitraum");

	// Alle Störungen laden (einmal).
	const alle = await ladeAlleStoerungen();

	// Alle vorkommenden Linien in die Auswahl „Linie“ eintragen.
	const vorkommendeLinien = sortiereLinien(alle.flatMap(function (stoerung) { return stoerung.linien; }))
		.filter(function (linie, stelle, liste) {
			// Nur das erste Vorkommen jeder Linie behalten.
			return liste.findIndex(function (andere) { return andere.nummer === linie.nummer && andere.verkehrsmittel === linie.verkehrsmittel; }) === stelle;
		});
	linienFeld.innerHTML += vorkommendeLinien.map(function (linie) {
		const name = (linie.verkehrsmittel === "strassenbahn" ? "Straßenbahn " : "Bus ") + linie.nummer;
		return '<option value="' + linie.verkehrsmittel + "-" + linie.nummer + '">' + name + "</option>";
	}).join("");

	// Liste nach den Filtern zeichnen.
	function zeichne() {
		const gewaehlteLinie = linienFeld.value;
		const gewaehlteArt = artFeld.value;
		const tage = Number(zeitraumFeld.value);
		const liste = alle.filter(function (stoerung) {
			const passtLinie = !gewaehlteLinie || stoerung.linien.some(function (linie) { return linie.verkehrsmittel + "-" + linie.nummer === gewaehlteLinie; });
			const passtArt = !gewaehlteArt || stoerung.schilder.some(function (schild) { return schild.text === gewaehlteArt; });
			// Datum innerhalb des Zeitraums? (Tage × 86 400 000 ms)
			const passtZeit = Date.now() - new Date(stoerung.datum) < tage * 86400000 || (stoerung.gueltigBis && new Date(stoerung.gueltigBis) > Date.now());
			return passtLinie && passtArt && passtZeit;
		});
		anzahl.innerHTML = "Es wurden <strong>" + liste.length + " Ergebnisse</strong> gefunden.";

		// Drei Gruppen: Straßenbahn, Bus, Allgemein (ohne Linie).
		const gruppen = [
			["strassenbahn", "Straßenbahn", liste.filter(function (stoerung) { return stoerung.linien.some(function (linie) { return linie.verkehrsmittel === "strassenbahn"; }); })],
			["bus", "Bus", liste.filter(function (stoerung) { return stoerung.linien.some(function (linie) { return linie.verkehrsmittel === "bus"; }); })],
			["", "Allgemein", liste.filter(function (stoerung) { return !stoerung.linien.length; })]
		];
		bereich.innerHTML = gruppen.filter(function (gruppe) { return gruppe[2].length; }).map(function ([verkehrsmittel, titel, eintraege]) {
			return '<section class="stoerungs-gruppe"><h2>' + (verkehrsmittel ? verkehrsmittelZeichen(verkehrsmittel) : symbol("warnung")) + titel + "</h2>" +
				eintraege.map(function (stoerung) {
					return '<div class="aufklapp-eintrag" data-kennung="' + sichererText(stoerung.kennung) + '">' +
						'<button class="aufklapp-kopf" aria-expanded="false"><span>' +
						'<span class="stoerung-titel">' + linienGruppen(stoerung.linien) + " " + sichererText(stoerung.titel) + "</span>" +
						'<span class="stoerung-schilder">' + schilderHtml(stoerung.schilder) + "</span>" +
						'<span class="datum-zeile">Von ' + datumKurz(stoerung.gueltigAb || stoerung.datum) + (stoerung.gueltigBis ? " bis " + datumKurz(stoerung.gueltigBis) : " · bis auf Weiteres") + "</span>" +
						"</span>" + symbol("winkelRunter") + "</button>" +
						'<div class="aufklapp-inhalt" hidden></div></div>';
				}).join("") + "</section>";
		}).join("") || '<p class="leer-hinweis">Keine Meldungen für diese Auswahl.</p>';
	}

	// Klick auf einen Eintrag: auf- oder zuklappen. Beim ersten Öffnen Inhalt und Karte erzeugen.
	bereich.addEventListener("click", function (ereignis) {
		const kopf = ereignis.target.closest(".aufklapp-kopf");
		if (!kopf) {
			return;
		}
		const eintrag = kopf.parentElement;
		const inhalt = eintrag.querySelector(".aufklapp-inhalt");
		const offen = eintrag.classList.toggle("offen");
		kopf.setAttribute("aria-expanded", offen);
		inhalt.hidden = !offen;
		if (offen && !inhalt.innerHTML) {
			const stoerung = alle.find(function (eintragDaten) { return eintragDaten.kennung === eintrag.dataset.kennung; });
			inhalt.innerHTML = stoerungsDetails(stoerung, true);   // true: Datum steht schon im Kopf
			zeigeStoerungskarte(inhalt.querySelector(".stoerungskarte-bereich"), stoerung);
		}
	});

	// Jede Änderung an einem Filter zeichnet neu.
	[linienFeld, artFeld, zeitraumFeld].forEach(function (feld) {
		feld.addEventListener("change", zeichne);
	});

	zeichne();
});
