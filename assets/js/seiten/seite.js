/* =====================================================================
   seiten/seite.js – NUR FÜR seite.html
   Zeigt eine Seite der MVB. Welche, steht in der Adresse:
   seite.html?id=flexity
   Die Inhalte kommen aus data/seiten.json (oder live von der MVB) und
   werden mit bereinigtesHtml() in unser Design gebracht.
   ===================================================================== */

// Zu welchem Bereich DIESER Webseite gehört eine Elternseite der MVB?
// (Kurzname der Elternseite → Link und Name für die Brotkrumen)
const BEREICHE = {
	fahrkarten: { adresse: "tickets.html", name: "Fahrpreise", bereich: "tickets" },
	"abo-uebersicht": { adresse: "seite.html?id=abo-uebersicht", name: "Abos", bereich: "tickets" },
	service: { adresse: "service.html", name: "Service", bereich: "service" },
	unternehmen: { adresse: "unternehmen.html", name: "Unternehmen", bereich: "unternehmen" },
	presse: { adresse: "seite.html?id=presse", name: "Presse", bereich: "unternehmen" },
	fahrinfo: { adresse: "linien.html", name: "Netz und Linien", bereich: "linien" },
	netz_fahrplaene: { adresse: "linien.html", name: "Netz und Linien", bereich: "linien" },
	zukunft: { adresse: "zukunft.html", name: "Zukunftsprojekte", bereich: "zukunft" }
};

document.addEventListener("DOMContentLoaded", async function () {

	const bereich = document.querySelector("#seite");
	const kurzname = leseAusAdresse("id");
	// Der Netzausbau hat eine eigene Seite mit allem von mvbnetzausbau.de.
	if (kurzname === "netzausbau") {
		location.replace("netzausbau.html");
		return;
	}
	const seite = kurzname ? await ladeSeite(kurzname) : null;

	// Keine Seite? Vielleicht ist es eine Meldung → dorthin weiterleiten.
	if (!seite) {
		if (kurzname && await ladeMeldung(kurzname)) {
			location.replace("meldung.html?id=" + encodeURIComponent(kurzname));
			return;
		}
		bereich.innerHTML = '<p class="leer-hinweis">Diese Seite gibt es nicht (mehr).</p><p><a class="knopf" href="index.html">Zur Startseite</a></p>';
		return;
	}

	// Zukunftsprojekte haben keine Elternseite – wir ordnen sie selbst zu.
	const elternName = ZUKUNFTSPROJEKTE.includes(seite.kurzname) ? "zukunft" : seite.eltern;
	const oberbereich = BEREICHE[elternName];

	// Tab-Titel und Brotkrumen: Startseite › Bereich › Titel
	document.title = seite.titel + " – MVB";
	const brotkrumen = document.querySelector("#brotkrumen");
	if (oberbereich) {
		brotkrumen.insertAdjacentHTML("beforeend", "<span>›</span>" + '<a href="' + oberbereich.adresse + '">' + oberbereich.name + "</a>");
		// Den passenden Menüpunkt markieren.
		document.querySelectorAll(".hauptnavigation a, .menue-karte a").forEach(function (link) {
			if (link.dataset.bereich === oberbereich.bereich) {
				link.setAttribute("aria-current", "page");
			} else {
				link.removeAttribute("aria-current");
			}
		});
	}
	brotkrumen.insertAdjacentHTML("beforeend", "<span>›</span><span>" + sichererText(gekuerzt(seite.titel, 60)) + "</span>");

	// Titel und Text einsetzen.
	bereich.innerHTML =
		'<h1 class="artikel-titel">' + sichererText(seite.titel) + "</h1>" +
		'<div class="uebernommener-text">' + bereinigtesHtml(seite.html) + "</div>";
	// Bilder (© unten rechts, Klick = groß) und Videos (eigener Player) – bausteine.js Abschnitt 8.
	bereiteMedienVor(bereich, { vergroessern: true });
	// Seiten über Fahrzeuge: oben die passenden Fahrzeug-Karten mit Fotos (bausteine.js, Abschnitt 9).
	const FAHRZEUG_SEITEN = {
		flexity: ["ngt10d"],
		"zahlen-fakten": ["ngt10d", "ngt8d", "man12", "man18"],
		fahrzeugvermietung: ["ngt10d", "ngt8d"],
		pressefotos: ["ngt10d", "ngt8d", "man12", "man18"],
		verkehrsmittelwerbung: ["ngt10d", "ngt8d", "man12", "man18"]
	};
	if (FAHRZEUG_SEITEN[seite.kurzname]) {
		bereich.querySelector(".artikel-titel").insertAdjacentHTML("afterend",
			'<section class="fahrzeug-leiste" aria-label="' + t("Fahrzeuge", "Vehicles") + '">' + fahrzeugKarten(FAHRZEUG_SEITEN[seite.kurzname], FAHRZEUG_SEITEN[seite.kurzname].length > 2) + "</section>");
	}

	// „Mehr zum Thema“: andere Seiten mit derselben Elternseite (bzw. andere Zukunftsprojekte).
	const alle = await ladeAlleSeiten();
	const verwandte = alle.filter(function (andere) {
		if (andere.kurzname === seite.kurzname) {
			return false;
		}
		if (elternName === "zukunft") {
			return ZUKUNFTSPROJEKTE.includes(andere.kurzname);
		}
		return elternName && andere.eltern === elternName && !/^(strassenbahnlinie|buslinie|nachtfalter)/.test(andere.kurzname);
	}).slice(0, 12);

	if (verwandte.length) {
		const mehr = document.querySelector("#mehr-zum-thema");
		mehr.querySelector("ul").innerHTML = verwandte.map(function (andere) {
			return '<li><a href="seite.html?id=' + encodeURIComponent(andere.kurzname) + '"><span>' + sichererText(andere.titel) + "</span>" + symbol("pfeil") + "</a></li>";
		}).join("");
		mehr.hidden = false;
	}
});
