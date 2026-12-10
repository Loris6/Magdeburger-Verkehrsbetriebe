/* =====================================================================
   seiten/karriere.js – NUR FÜR karriere.html
   Lädt alle echten Stellen von mvbnet.de und zeigt sie nach Bereichen
   sortiert. Ein Klick öffnet die Stelle (stelle.html?id=kurzname).
   ===================================================================== */

document.addEventListener("DOMContentLoaded", async function () {

	const bereich = document.querySelector("#stellen");
	const anzahl = document.querySelector("#stellen-anzahl");

	// Stellen holen (live, sonst gespeicherter Stand).
	const stellen = await ladeStellen();

	// Keine Stellen? Dann Hinweis und Initiativbewerbung anbieten.
	if (!stellen.length) {
		bereich.innerHTML = '<p class="leer-hinweis">Gerade sind keine Stellen ausgeschrieben. Eine Initiativbewerbung ist jederzeit möglich.</p><p><a class="knopf knopf-gruen" href="bewerbung.html">Initiativ bewerben</a></p>';
		return;
	}
	anzahl.textContent = stellen.length + " offene Stellen und Ausbildungsplätze";

	// Stellen nach Bereich sammeln: { "Fahrdienst": [ … ], "Ausbildung": [ … ] }
	const gruppen = {};
	stellen.forEach(function (stelle) {
		const name = bereichEinerStelle(stelle).name;
		// Gibt es die Gruppe noch nicht, eine leere Liste anlegen.
		if (!gruppen[name]) {
			gruppen[name] = [];
		}
		gruppen[name].push(stelle);
	});

	// Jede Gruppe als Überschrift mit Pfeil-Liste darunter.
	bereich.innerHTML = Object.keys(gruppen).map(function (name) {
		const symbolName = bereichEinerStelle(gruppen[name][0]).symbol;
		// „stoerungs-gruppe“ gibt der Überschrift Symbol und Text nebeneinander (style.css 13).
		return '<section class="abschnitt stoerungs-gruppe"><h2>' + symbol(symbolName) + sichererText(name) + "</h2>" +
			'<ul class="pfeil-liste">' + gruppen[name].map(function (stelle) {
				return '<li><a href="stelle.html?id=' + encodeURIComponent(stelle.kurzname) + '"><span>' + sichererText(stelle.titel) +
					"<small>" + sichererText(stelle.art) + " · MVB Magdeburg</small></span>" + symbol("pfeil") + "</a></li>";
			}).join("") + "</ul></section>";
	}).join("");
});
