/* =====================================================================
   seiten/linienuebersicht.js – NUR FÜR linien.html
   Listet alle Linien wie in der Muvit-App. Ein Klick auf eine Linie
   öffnet ihren Linienverlauf (alle Halte, beide Richtungen) mit Knöpfen
   „Auf der Karte zeigen“ und „Fahrpläne und Infos“.
   ===================================================================== */

// Kurzname der Linien-Seite der MVB (mit Fahrplänen), z. B. „strassenbahnlinie-9“.
function linienSeitenName(linie) {
	if (istNachtlinie(linie.nummer)) {
		return "nachtfalter-linie-" + linie.nummer.toLowerCase();
	}
	return (linie.verkehrsmittel === "strassenbahn" ? "strassenbahnlinie-" : "buslinie-") + linie.nummer.toLowerCase();
}

document.addEventListener("DOMContentLoaded", async function () {

	await ladeLiniennetz();
	const bereich = document.querySelector("#linien");
	const seiten = await ladeAlleSeiten();

	// Eine Gruppe (z. B. alle Straßenbahnen) als Kachel-Raster.
	function gruppe(titel, linien) {
		if (!linien.length) {
			return "";
		}
		return '<section class="abschnitt"><h2 class="abschnitt-titel">' + titel + '</h2><div class="kachel-raster">' +
			linien.map(function (linie) {
				// Alle Ziele der Linie, jedes nur einmal: „Reform ↔ Neustädter See“.
				const ziele = linie.varianten.map(function (variante) { return variante.ziel; })
					.filter(function (ziel, stelle, liste) { return liste.indexOf(ziel) === stelle; });
				// <button>: öffnet den Linienverlauf (siehe unten).
				return '<button class="kachel" type="button" data-kennung="' + sichererText(linie.kennung) + '">' +
					linienZeichen(linie, "gross") +
					'<span class="kachel-text">' + sichererText(ziele.join(" ↔ ")) + " · " + linie.varianten[0].haltestellen.length + " Halte</span>" +
					symbol("pfeil", "kachel-pfeil") + "</button>";
			}).join("") + "</div></section>";
	}

	bereich.innerHTML =
		gruppe("Straßenbahn", liniennetz.linien.filter(function (linie) { return linie.verkehrsmittel === "strassenbahn" && !istNachtlinie(linie.nummer); })) +
		gruppe("Bus", liniennetz.linien.filter(function (linie) { return linie.verkehrsmittel === "bus" && !istNachtlinie(linie.nummer); })) +
		gruppe("Nachtlinien", liniennetz.linien.filter(function (linie) { return istNachtlinie(linie.nummer); })) +
		'<p class="datum-zeile quellen-zeile">Quelle: ' + sichererText(liniennetz.quelle) + " · Stand " + datumKurz(liniennetz.erstellt) + "</p>";

	// Linienverlauf einer Richtung (Variante) als senkrechte Linie mit allen Halten.
	function verlaufHtml(linie, variantenNummer) {
		const variante = linie.varianten[variantenNummer];
		return '<ol class="fahrtverlauf ohne-zeit" style="--linienfarbe:' + linienfarbe(linie) + '">' +
			variante.haltestellen.map(function (id) {
				const daten = haltestelle(id);
				// Andere Linien an diesem Halt (zum Umsteigen), ohne die Linie selbst.
				const umstiege = linienAnHaltestelle(id).filter(function (andere) { return andere.nummer !== linie.nummer && !istNachtlinie(andere.nummer); });
				return '<li><span class="fahrtverlauf-punkt"></span><span class="fahrtverlauf-name">' +
					'<a href="abfahrten.html?haltestelle=' + encodeURIComponent(id) + '">' + sichererText(grundname(daten.name)) + "</a>" +
					barrierefreiheitsZeichen(daten.name) +
					(umstiege.length ? '<span class="umstiege">' + umstiege.slice(0, 8).map(function (andere) { return linienZeichen(andere); }).join("") + "</span>" : "") +
					"</span></li>";
			}).join("") + "</ol>";
	}

	// Klick auf eine Linie → Fenster mit dem Linienverlauf.
	bereich.addEventListener("click", function (ereignis) {
		const kachel = ereignis.target.closest(".kachel[data-kennung]");
		if (!kachel) {
			return;
		}
		const linie = linieMitKennung(kachel.dataset.kennung);
		const seitenName = linienSeitenName(linie);
		const hatSeite = seiten.some(function (seite) { return seite.kurzname === seitenName; });
		// Richtungs-Knöpfe: eine pro Variante (meist Hin- und Rückrichtung).
		const richtungen = linie.varianten.map(function (variante, nummer) {
			return '<button type="button" class="auswahl-knopf' + (nummer === 0 ? " aktiv" : "") + '" data-variante="' + nummer + '">Richtung ' + sichererText(variante.ziel) + "</button>";
		}).join("");
		const inhalt = oeffneFenster("Linienverlauf",
			'<div class="fahrtverlauf-kopf">' + linienZeichen(linie, "gross") + "</div>" +
			'<div class="auswahl-knoepfe linien-richtungen">' + richtungen + "</div>" +
			'<p class="artikel-ende">' +
			'<a class="knopf knopf-klein" href="karte.html?linie=' + encodeURIComponent(linie.kennung) + '">' + symbol("karte") + "Auf der Karte zeigen</a>" +
			(hatSeite ? '<a class="knopf knopf-umrandet knopf-klein" href="seite.html?id=' + encodeURIComponent(seitenName) + '">' + symbol("datei") + "Fahrpläne und Infos</a>" : "") +
			"</p>" +
			'<div class="linien-verlauf">' + verlaufHtml(linie, 0) + "</div>");
		// Richtung wechseln.
		inhalt.querySelector(".linien-richtungen").addEventListener("click", function (klick) {
			const knopf = klick.target.closest("[data-variante]");
			if (!knopf) {
				return;
			}
			inhalt.querySelectorAll("[data-variante]").forEach(function (anderer) { anderer.classList.toggle("aktiv", anderer === knopf); });
			inhalt.querySelector(".linien-verlauf").innerHTML = verlaufHtml(linie, Number(knopf.dataset.variante));
		});
	});
});
