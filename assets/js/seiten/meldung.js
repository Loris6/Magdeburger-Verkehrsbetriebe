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
		// Vielleicht ist es keine Meldung, sondern eine Seite (z. B. aus einem Link im Text).
		if (kurzname && await ladeSeite(kurzname)) {
			location.replace("seite.html?id=" + encodeURIComponent(kurzname));
			return;
		}
		bereich.innerHTML = '<p class="leer-hinweis">Diese Meldung gibt es nicht (mehr).</p><p><a class="knopf" href="neuigkeiten.html">Alle Meldungen</a></p>';
		return;
	}

	const baustelle = istBaustelle(meldung);
	// Titel des Browser-Tabs anpassen.
	document.title = meldung.titel + " – MVB";
	// Letzten Brotkrumen-Eintrag mit dem Titel füllen.
	document.querySelector("#brotkrumen-titel").textContent = gekuerzt(meldung.titel, 60);

	bereich.innerHTML =
		'<p class="datum-zeile">' + datumLang(meldung.datum) + "</p>" +
		'<h1 class="artikel-titel">' + sichererText(meldung.titel) + "</h1>" +
		(meldung.linien.length ? "<p>" + linienGruppen(meldung.linien) + " " + schilderHtml(meldung.schilder) + "</p>" : "") +
		// Baustelle: Platz für die Karte. Sonst: Beitragsbild.
		(baustelle ? '<div class="stoerungskarte-bereich"></div>' : (meldung.bild ? '<img class="artikel-bild" src="' + sichererText(meldung.bild) + '" alt="">' : "")) +
		'<div class="uebernommener-text">' + bereinigtesHtml(meldung.html) + "</div>" +
		'<p class="artikel-ende">' +
		'<a class="knopf" href="neuigkeiten.html">' + symbol("pfeilLinks") + "Alle Meldungen</a></p>";

	// Bilder (© unten rechts, Klick = groß) und Videos (eigener Player) – bausteine.js Abschnitt 8.
	bereiteMedienVor(bereich, { vergroessern: true });

	if (baustelle) {
		zeigeStoerungskarte(bereich.querySelector(".stoerungskarte-bereich"), meldung);
	}
});
