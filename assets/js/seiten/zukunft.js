/* =====================================================================
   seiten/zukunft.js – NUR FÜR zukunft.html
   Baut für jedes Zukunftsprojekt eine Kachel: Bild, Titel, kurzer Text.
   Die Liste der Projekte steht in meldungen.js (ZUKUNFTSPROJEKTE).
   ===================================================================== */

document.addEventListener("DOMContentLoaded", async function () {

	const raster = document.querySelector("#projekte");
	const alle = await ladeAlleSeiten();

	// Für jeden Kurznamen die gespeicherte Seite suchen (fehlende fallen weg).
	const projekte = ZUKUNFTSPROJEKTE.map(function (kurzname) {
		return alle.find(function (seite) { return seite.kurzname === kurzname; });
	}).filter(Boolean);

	if (!projekte.length) {
		raster.innerHTML = '<p class="leer-hinweis">Die Projekte konnten gerade nicht geladen werden.</p>';
		return;
	}

	raster.innerHTML = projekte.map(function (projekt) {
		const bild = erstesBild(projekt.html);
		// Kurzer Text: die ersten ca. 160 Zeichen ohne WordPress-Kürzel.
		const text = gekuerzt(textAusHtml(projekt.html).replace(/\[[^\]]*\]/g, "").replace(/-->/g, ""), 160);
		// Der Netzausbau hat eine eigene, große Seite (alles von mvbnetzausbau.de).
		const adresse = projekt.kurzname === "netzausbau" ? "netzausbau.html" : "seite.html?id=" + encodeURIComponent(projekt.kurzname);
		return '<a class="projekt-kachel" href="' + adresse + '">' +
			(bild ? '<img src="' + sichererText(bild) + '" alt="" loading="lazy">' : '<span class="projekt-ohne-bild">' + symbol("stern") + "</span>") +
			'<span class="projekt-text"><h3>' + sichererText(projekt.titel) + "</h3><p>" + sichererText(text) + "</p></span>" +
			"</a>";
	}).join("");
});
