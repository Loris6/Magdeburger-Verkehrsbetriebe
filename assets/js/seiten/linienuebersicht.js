/* =====================================================================
   seiten/linienuebersicht.js – NUR FÜR linien.html
   Listet alle Linien. Ein Klick öffnet die Linie auf der Karte.
   ===================================================================== */

document.addEventListener("DOMContentLoaded", async function () {

	await ladeLiniennetz();
	const bereich = document.querySelector("#linien");

	// Eine Gruppe (z. B. alle Straßenbahnen) als Kachel-Raster.
	function gruppe(titel, linien) {
		if (!linien.length) {
			return "";
		}
		return '<section class="abschnitt"><h2 style="margin-bottom:20px">' + titel + '</h2><div class="kachel-raster">' +
			linien.map(function (linie) {
				// Alle Ziele der Linie, jedes nur einmal: „Reform ↔ Neustädter See“.
				const ziele = linie.varianten.map(function (variante) { return variante.ziel; })
					.filter(function (ziel, stelle, liste) { return liste.indexOf(ziel) === stelle; });
				return '<a class="kachel" href="karte.html?linie=' + encodeURIComponent(linie.kennung) + '">' +
					linienZeichen(linie, "gross") +
					'<span class="kachel-text">' + sichererText(ziele.join(" ↔ ")) + " · " + linie.varianten[0].haltestellen.length + " Halte</span>" +
					symbol("pfeil", "kachel-pfeil") + "</a>";
			}).join("") + "</div></section>";
	}

	bereich.innerHTML =
		gruppe("Straßenbahn", liniennetz.linien.filter(function (linie) { return linie.verkehrsmittel === "strassenbahn" && !istNachtlinie(linie.nummer); })) +
		gruppe("Bus", liniennetz.linien.filter(function (linie) { return linie.verkehrsmittel === "bus" && !istNachtlinie(linie.nummer); })) +
		gruppe("Nachtlinien", liniennetz.linien.filter(function (linie) { return istNachtlinie(linie.nummer); })) +
		'<p class="datum-zeile" style="margin-top:24px">Quelle: ' + sichererText(liniennetz.quelle) + " · Stand " + datumKurz(liniennetz.erstellt) + "</p>";
});
