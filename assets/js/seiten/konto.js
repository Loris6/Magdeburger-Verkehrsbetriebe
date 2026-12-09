/* =====================================================================
   seiten/konto.js – NUR FÜR konto.html
   Ein einfaches Konto, das nur in diesem Browser gespeichert wird
   (es gibt keinen Server). Gut zum Üben: Formular, Prüfen, Speichern.

   LEGENDE
     1. Elemente finden
     2. Passwort verschlüsseln
     3. Zwischen „Anmelden“ und „Registrieren“ wechseln
     4. Formular absenden
     5. Mein Bereich (angemeldet)
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {

	/* -----------------------------------------------------------------
	   1. ELEMENTE FINDEN
	   ----------------------------------------------------------------- */
	const anmeldeBereich = document.querySelector("#anmelde-bereich");
	const kontoBereich = document.querySelector("#konto-bereich");
	const formular = document.querySelector("#anmeldeformular");
	const nameFeld = document.querySelector("#name-feld");          // nur beim Registrieren sichtbar
	const absendenKnopf = document.querySelector("#anmelden-knopf");
	let modus = "anmelden";                                         // "anmelden" oder "registrieren"


	/* -----------------------------------------------------------------
	   2. PASSWORT VERSCHLÜSSELN
	   Passwörter speichert man NIE im Klartext. SHA-256 macht daraus
	   eine lange Zeichenkette, aus der man das Passwort nicht zurückrechnen kann.
	   ----------------------------------------------------------------- */
	async function verschluessle(passwort) {
		// Text → Bytes → SHA-256 → Bytes → Hex-Text (z. B. "9f86d0…")
		const bytes = new TextEncoder().encode(passwort);
		const ergebnis = await crypto.subtle.digest("SHA-256", bytes);
		return Array.from(new Uint8Array(ergebnis)).map(function (zahl) {
			return zahl.toString(16).padStart(2, "0");
		}).join("");
	}


	/* -----------------------------------------------------------------
	   3. ZWISCHEN „ANMELDEN“ UND „REGISTRIEREN“ WECHSELN
	   ----------------------------------------------------------------- */
	document.querySelector("#modus-auswahl").addEventListener("click", function (ereignis) {
		const knopf = ereignis.target.closest("[data-modus]");
		if (!knopf) {
			return;
		}
		modus = knopf.dataset.modus;
		document.querySelectorAll("#modus-auswahl [data-modus]").forEach(function (andererKnopf) {
			andererKnopf.classList.toggle("aktiv", andererKnopf === knopf);
		});
		// Namensfeld nur beim Registrieren zeigen – und nur dann Pflicht.
		nameFeld.hidden = modus !== "registrieren";
		nameFeld.querySelector("input").required = modus === "registrieren";
		absendenKnopf.textContent = modus === "registrieren" ? "Konto anlegen" : "Anmelden";
	});


	/* -----------------------------------------------------------------
	   4. FORMULAR ABSENDEN
	   ----------------------------------------------------------------- */
	formular.addEventListener("submit", async function (ereignis) {
		ereignis.preventDefault();
		// Alle Werte auf einmal holen: { name: "…", email: "…", passwort: "…" }
		const werte = Object.fromEntries(new FormData(formular));
		const email = werte.email.trim().toLowerCase();
		const passwort = await verschluessle(werte.passwort);
		// Alle Konten dieses Browsers: { "anna@example.de": { name, passwort } }
		const konten = lade("konten", {});

		if (modus === "registrieren") {
			if (konten[email]) {
				zeigeKurzhinweis("Zu dieser E-Mail gibt es schon ein Konto.");
				return;
			}
			konten[email] = { name: werte.name.trim(), passwort: passwort, seit: new Date().toISOString() };
			speichere("konten", konten);
		} else if (!konten[email] || konten[email].passwort !== passwort) {
			zeigeKurzhinweis("E-Mail oder Passwort stimmt nicht.");
			return;
		}
		// Merken, wer angemeldet ist.
		speichere("angemeldet", email);
		formular.reset();
		zeigeBereich();
	});


	/* -----------------------------------------------------------------
	   5. MEIN BEREICH
	   ----------------------------------------------------------------- */
	function zeigeBereich() {
		const email = lade("angemeldet", null);
		const konto = email ? lade("konten", {})[email] : null;
		// Nicht angemeldet → Anmeldeformular zeigen.
		anmeldeBereich.hidden = !!konto;
		kontoBereich.hidden = !konto;
		if (!konto) {
			return;
		}
		document.querySelector("#begruessung").textContent = "Hallo " + konto.name + "!";
		document.querySelector("#konto-email").textContent = email;
		document.querySelector("#konto-seit").textContent = datumLang(konto.seit);

		// Letzte Suche und Bewerbungsentwurf anzeigen, falls vorhanden.
		const letzteAnfrage = lade("letzte-anfrage", null);
		const entwurf = lade("bewerbung-entwurf", null);
		const eintraege = [];
		if (letzteAnfrage) {
			eintraege.push('<li><a href="verbindungen.html?suchen=ja"><span>Letzte Suche<small>' +
				sichererText(letzteAnfrage.start.name) + " → " + sichererText(letzteAnfrage.ziel.name) + "</small></span>" + symbol("pfeil") + "</a></li>");
		}
		if (entwurf) {
			eintraege.push('<li><a href="bewerbung.html"><span>Bewerbung fortsetzen<small>Entwurf' +
				(entwurf.stelle ? " · " + sichererText(entwurf.stelle) : "") + "</small></span>" + symbol("pfeil") + "</a></li>");
		}
		eintraege.push('<li><a href="abfahrten.html"><span>Abfahrten<small>Live an deiner Haltestelle</small></span>' + symbol("pfeil") + "</a></li>");
		document.querySelector("#konto-liste").innerHTML = eintraege.join("");
	}

	// Abmelden: gemerkte Anmeldung löschen.
	document.querySelector("#abmelden").addEventListener("click", function () {
		localStorage.removeItem("mvb-angemeldet");
		zeigeBereich();
		zeigeKurzhinweis("Du bist abgemeldet.");
	});

	zeigeBereich();
});
