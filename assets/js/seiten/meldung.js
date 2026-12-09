/* =====================================================================
   seiten/meldung.js – NUR FÜR meldung.html
   Zeigt eine einzelne Meldung. Welche, steht in der Adresse:
   meldung.html?id=weihnachtsticket
   Bei Baustellen erscheint zusätzlich die Störungskarte.
   ===================================================================== */

document.addEventListener("DOMContentLoaded", async function () {

	const bereich = document.querySelector("#meldung");
	const kurzname = leseAusAdresse("id");
	const meldung = kurzname ? await ladeMeldung(kurzname) : null;

	// Nicht gefunden?
	if (!meldung) {
		bereich.innerHTML = '<p class="leer-hinweis">Diese Meldung gibt es nicht (mehr). <a href="neuigkeiten.html">Alle Meldungen</a></p>';
		return;
	}

	const baustelle = istBaustelle(meldung);
	// Titel des Browser-Tabs anpassen.
	document.title = meldung.titel + " – MVB";
	// Letzten Brotkrumen-Eintrag mit dem Titel füllen.
	document.querySelector("#brotkrumen-titel").textContent = gekuerzt(meldung.titel, 60);

	bereich.innerHTML =
		'<p class="datum-zeile">' + datumLang(meldung.datum) + "</p>" +
		'<h1 style="margin:8px 0 16px">' + sichererText(meldung.titel) + "</h1>" +
		(meldung.linien.length ? "<p>" + linienGruppen(meldung.linien) + " " + schilderHtml(meldung.schilder) + "</p>" : "") +
		// Baustelle: Platz für die Karte. Sonst: Beitragsbild.
		(baustelle ? '<div class="stoerungskarte-bereich"></div>' : (meldung.bild ? '<img src="' + sichererText(meldung.bild) + '" alt="" style="border-radius:12px;margin:16px 0 24px">' : "")) +
		'<div class="uebernommener-text">' + bereinigtesHtml(meldung.html) + "</div>" +
		'<p style="margin-top:24px;display:flex;gap:12px;flex-wrap:wrap">' +
		'<a class="knopf knopf-umrandet" href="' + sichererText(meldung.link) + '" target="_blank" rel="noopener">' + symbol("nachAussen") + "Originalmeldung auf mvbnet.de</a>" +
		'<a class="knopf" href="neuigkeiten.html">' + symbol("pfeilLinks") + "Alle Meldungen</a></p>";

	if (baustelle) {
		zeigeStoerungskarte(bereich.querySelector(".stoerungskarte-bereich"), meldung);
	}
});
