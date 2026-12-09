/* =====================================================================
   seiten/fahrpreise.js – NUR FÜR tickets.html (Reiter „Fahrpreise“)
   Lädt data/verkaufsstellen.json und zeigt jede Verkaufsstelle als Karte:
   Öffnungszeiten, was es dort gibt (Fahrscheine, Monatskarten, Abo-Karten),
   EC-Zahlung, Barrierefreiheit und ein Link zu Google Maps.
   Die Suche und die Haken oben filtern die Liste.
   ===================================================================== */

// Namen der Arten, wie sie auf der Karte stehen.
const ARTEN = {
	kundenzentrum: "Kundenzentrum",
	haeuschen: "MVB-Häuschen",
	partner: "Partneragentur"
};

// Ein Merkmal als Listeneintrag: Haken (ja), Kreuz (nein) oder Fragezeichen (keine Angabe).
function merkmal(wert, text) {
	if (wert === true) {
		return '<li class="merkmal-ja">' + symbol("haken") + text + "</li>";
	}
	if (wert === false) {
		return '<li class="merkmal-nein">' + symbol("schliessen") + text + "</li>";
	}
	return '<li class="merkmal-unbekannt">' + symbol("frage") + text + " (keine Angabe)</li>";
}

// Eine Verkaufsstelle als HTML-Karte.
function verkaufsstelleKarte(stelle) {
	// Google Maps sucht die Adresse; encodeURIComponent macht Leerzeichen und Umlaute adresstauglich.
	const kartenAdresse = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(stelle.name + ", " + stelle.adresse + ", Magdeburg");
	return '<article class="verkaufsstelle">' +
		'<p class="verkaufsstelle-art">' + ARTEN[stelle.art] + " · " + sichererText(stelle.stadtteil) + "</p>" +
		"<h3>" + sichererText(stelle.name) + "</h3>" +
		'<p class="verkaufsstelle-adresse">' + symbol("ort") + "<span>" + sichererText(stelle.adresse) + "<br>Haltestelle " + sichererText(stelle.haltestelle) + "</span></p>" +
		'<ul class="oeffnungszeiten">' + stelle.oeffnungszeiten.map(function (zeit) { return "<li>" + sichererText(zeit) + "</li>"; }).join("") + "</ul>" +
		'<ul class="merkmale">' +
		merkmal(stelle.fahrscheine, "Fahrscheine") +
		merkmal(stelle.monatskarten, "Monatskarten") +
		merkmal(stelle.aboKarten, "Abo-Karten ausstellen") +
		merkmal(stelle.ecZahlung, "EC-Kartenzahlung") +
		merkmal(stelle.barrierefrei, "Barrierefrei") +
		"</ul>" +
		(stelle.hinweis ? '<p class="verkaufsstelle-hinweis">' + sichererText(stelle.hinweis) + "</p>" : "") +
		'<a class="knopf knopf-umrandet knopf-klein" href="' + kartenAdresse + '" target="_blank" rel="noopener">' + symbol("route") + "Weg in Google Maps</a>" +
		"</article>";
}

document.addEventListener("DOMContentLoaded", async function () {

	const liste = document.querySelector("#verkaufsstellen-liste");
	const suchfeld = document.querySelector("#verkaufsstellen-suche");
	const haken = document.querySelectorAll(".verkaufsstellen-filter input[type=checkbox]");

	const daten = await ladeJson("data/verkaufsstellen.json", 10000).catch(function () { return null; });
	if (!daten) {
		liste.innerHTML = '<p class="leer-hinweis">Die Verkaufsstellen konnten nicht geladen werden.</p>';
		return;
	}

	// Liste neu zeichnen – mit allen gesetzten Filtern.
	function zeichne() {
		const suchtext = suchfeld.value.trim().toLowerCase();
		// Welche Haken sind gesetzt? (z. B. ["monatskarten", "ecZahlung"])
		const verlangt = Array.from(haken).filter(function (feld) { return feld.checked; }).map(function (feld) { return feld.value; });
		const passend = daten.verkaufsstellen.filter(function (stelle) {
			const text = (stelle.name + " " + stelle.adresse + " " + stelle.stadtteil + " " + stelle.haltestelle).toLowerCase();
			// every = ALLE verlangten Merkmale müssen „true“ sein.
			return text.includes(suchtext) && verlangt.every(function (merkmalName) { return stelle[merkmalName] === true; });
		});
		liste.innerHTML = passend.length ? passend.map(verkaufsstelleKarte).join("") : '<p class="leer-hinweis">Keine Verkaufsstelle passt zu diesen Filtern.</p>';
	}

	suchfeld.addEventListener("input", zeichne);
	haken.forEach(function (feld) { feld.addEventListener("change", zeichne); });
	zeichne();
});
