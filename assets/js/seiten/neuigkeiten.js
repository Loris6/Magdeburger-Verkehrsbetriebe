/* =====================================================================
   seiten/neuigkeiten.js – NUR FÜR neuigkeiten.html
   Alle Meldungen von mvbnet.de, wahlweise nur News oder nur Baustellen.
   ===================================================================== */

document.addEventListener("DOMContentLoaded", async function () {

	const raster = document.querySelector("#neuigkeiten");
	const quelle = document.querySelector("#quelle");
	let filter = "alle";   // "alle", "news" oder "baustellen"

	const meldungen = await ladeNeuigkeiten();

	function zeichne() {
		const liste = meldungen.filter(function (meldung) {
			if (filter === "news") {
				return !istBaustelle(meldung);
			}
			if (filter === "baustellen") {
				return istBaustelle(meldung);
			}
			return true;
		});
		raster.innerHTML = liste.map(neuigkeitKarte).join("") || '<p class="leer-hinweis">Keine Meldungen.</p>';
	}

	// Herkunft anzeigen: live oder gespeichert.
	quelle.textContent = neuigkeitenQuelle === "live" ? "Live von mvbnet.de · geladen um " + uhrzeit(new Date()) + " Uhr" : "Stand: " + neuigkeitenQuelle;

	// Filter-Knöpfe.
	document.querySelector("#filter").addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest(".auswahl-knopf");
		if (!knopf) {
			return;
		}
		filter = knopf.dataset.filter;
		document.querySelectorAll("#filter .auswahl-knopf").forEach(function (andererKnopf) {
			andererKnopf.classList.toggle("aktiv", andererKnopf === knopf);
		});
		zeichne();
	});

	zeichne();
});
