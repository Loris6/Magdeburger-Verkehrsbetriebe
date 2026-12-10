/* =====================================================================
   seiten/stelle.js – NUR FÜR stelle.html
   Zeigt eine einzelne Stelle (stelle.html?id=kurzname) mit Ansprech-
   person und dem Knopf „Jetzt bewerben“, der auf unserer Seite bleibt.
   ===================================================================== */

document.addEventListener("DOMContentLoaded", async function () {

	const bereich = document.querySelector("#stelle");
	const kurzname = leseAusAdresse("id");
	const stellen = await ladeStellen();
	// Die passende Stelle heraussuchen.
	const stelle = stellen.find(function (eintrag) { return eintrag.kurzname === kurzname; });

	if (!stelle) {
		bereich.innerHTML = '<p class="leer-hinweis">Diese Stelle ist nicht mehr ausgeschrieben.</p><p><a class="knopf" href="karriere.html">Alle Stellen</a></p>';
		return;
	}

	document.title = stelle.titel + " – Karriere bei der MVB";
	document.querySelector("#brotkrumen-titel").textContent = gekuerzt(stelle.titel, 60);
	// Link zur Bewerbung: Die Stelle wird mitgegeben, damit das Formular sie kennt.
	const bewerbungsLink = "bewerbung.html?stelle=" + encodeURIComponent(stelle.kurzname);

	bereich.innerHTML =
		'<h1 style="margin-bottom:8px">' + sichererText(stelle.titel) + "</h1>" +
		'<p class="datum-zeile">' + sichererText(stelle.art) + " · " + sichererText(bereichEinerStelle(stelle).name) + "</p>" +
		'<div class="stellen-aufbau">' +
			// Linke Spalte: die Beschreibung von mvbnet.de.
			'<div class="stellen-kasten uebernommener-text">' + bereinigtesHtml(stelle.html) + "</div>" +
			// Rechte Spalte: Fakten, Ansprechperson und Bewerben-Knopf.
			'<aside class="stellen-kasten">' +
				'<ul class="stellen-fakten">' +
					"<li>" + symbol("ort") + "<span>Magdeburg</span></li>" +
					"<li>" + symbol("koffer") + "<span>" + sichererText(stelle.art) + "</span></li>" +
					(stelle.ansprechperson ? "<li>" + symbol("person") + "<span>" + sichererText(stelle.ansprechperson) + "</span></li>" : "") +
				"</ul>" +
				// Telefon und E-Mail als anklickbare Zeilen (style.css Abschnitt 11, Kontakt-Liste).
				(stelle.telefon || stelle.email ? '<ul class="kontakt-liste kontakt-liste-eng">' +
					(stelle.telefon ? '<li><a href="tel:' + stelle.telefon.replace(/[^\d+]/g, "") + '"><span class="kontakt-symbol">' + symbol("telefon") + "</span><span><small>Telefon</small>" + sichererText(stelle.telefon) + "</span></a></li>" : "") +
					(stelle.email ? '<li><a href="mailto:' + sichererText(stelle.email) + '"><span class="kontakt-symbol">' + symbol("brief") + "</span><span><small>E-Mail</small>" + sichererText(stelle.email) + "</span></a></li>" : "") +
				"</ul>" : "") +
				'<a class="knopf knopf-gruen knopf-volle-breite" href="' + bewerbungsLink + '">Jetzt bewerben' + symbol("pfeil") + "</a>" +
			"</aside>" +
		"</div>";
	// Bilder und Videos im Text vorbereiten (bausteine.js Abschnitt 8).
	bereiteMedienVor(bereich.querySelector(".uebernommener-text"), { vergroessern: true });
});
