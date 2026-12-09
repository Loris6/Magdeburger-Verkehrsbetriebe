# MVB – Magdeburger Verkehrsbetriebe (Webseite)

Webseite für die **Magdeburger Verkehrsbetriebe**. Reines HTML, CSS und JavaScript – ohne Build-Schritt, ohne Framework. Jede Seite ist eine eigene HTML-Datei, die man direkt öffnen und bearbeiten kann. Läuft direkt auf GitHub Pages.

**Zum Lernen gebaut:** Jede Datei beginnt mit einer **Legende** (Inhaltsverzeichnis mit Nummern), jede Zeile ist erklärt, alle Namen sind ganze deutsche Wörter (keine Abkürzungen).

## Wo steht was?

```
index.html            Startseite (hier ist JEDE Zeile HTML erklärt)
verbindungen.html     Verbindung suchen          ┐
abfahrten.html        Abfahrten an einer Haltestelle ├ gehören zusammen (Reiter oben)
karte.html            Interaktive Karte          ┘
stoerungen.html       Baumaßnahmen und Störungen mit Karte
neuigkeiten.html      Alle Meldungen von mvbnet.de
meldung.html          Eine Meldung (meldung.html?id=…)
linien.html           Alle Linien
tickets.html          Tickets und Abos
service.html          Service und Kontakt
unternehmen.html      Unternehmen
karriere.html         Alle Stellen
stelle.html           Eine Stelle (stelle.html?id=…)
bewerbung.html        Bewerbung in 5 Schritten (alle Felder stehen hier im HTML)
konto.html            Mein Konto (nur im Browser gespeichert)

assets/css/variables.css   ALLE Farben (hell und dunkel), Scrollbar
assets/css/style.css       Aussehen – Legende mit 22 Abschnitten oben in der Datei

assets/js/grundlagen.js    Einstellungen (Adressen!) und kleine Helfer – wird zuerst geladen
assets/js/seite.js         Auf jeder Seite: Kopfleiste (Menü-Karte, Darstellung, Suche, Ausblenden beim Scrollen), dunkler Modus, Symbole, kein Zoom, Fenster
assets/js/linien.js        Linien-Zeichen im Muvit-Stil [Tram][9] und Status-Farben
assets/js/liniennetz.js    Liniennetz laden, Haltestellen suchen, schnellsten Weg berechnen
assets/js/fahrplan.js      Verbindungen und Abfahrten mit Echtzeit holen
assets/js/meldungen.js     Neuigkeiten, Störungen und Stellen von mvbnet.de holen
assets/js/karten.js        Karten zeichnen (Liniennetz, Route, Störungskarte)
assets/js/bausteine.js     Wiederverwendbare Teile (Eingabefeld mit Vorschlägen, Meldungs-Karten …)
assets/js/seiten/*.js      Ein Skript pro Seite (z. B. seiten/karte.js nur für karte.html)
```

Die Skripte werden auf jeder Seite in dieser Reihenfolge geladen – jede Datei darf benutzen, was vor ihr steht:
`grundlagen → seite → linien → liniennetz → fahrplan → meldungen → karten → bausteine → Seiten-Skript`

## Schreibweise

```css
.kachel {
	background: var(--farbe-kachel);     /* jede Eigenschaft in eigener Zeile, mit Erklärung */
	display: flex;
}
```

- Eingerückt wird mit Tabulator.
- Farben stehen **nur** in `variables.css` und werden mit `var(--farbe-…)` benutzt.
- Symbole im HTML: `<span data-symbol="uhr"></span>` – `seite.js` setzt das Bild ein (alle Namen in `grundlagen.js`, Abschnitt 8).

## Farben ändern – eine Datei

**`assets/css/variables.css`**

| Variable | Wofür |
|---|---|
| `--farbe-mvb-gruen` (+ `-dunkel`, `-hell`) | MVB-Hauptfarbe – falls das Grün nicht stimmt, nur hier ändern |
| `--scrollbar-…` (oben und im Block `[data-farbschema="dunkel"]`) | Scrollbar im hellen und dunklen Modus |
| `--farbe-linie-strassenbahn-1` … `-15`, `--farbe-linie-nacht`, `--farbe-linie-bus` | Linienfarben (aus Muvit) |
| `--farbe-puenktlich`, `--farbe-frueher`, `--farbe-leicht-verspaetet`, `--farbe-verspaetet` | Status-System wie in Muvit |
| `--farbe-gesperrt`, `--farbe-sperr-kreuz`, `--farbe-linie-ersatzverkehr` | Störungskarte |

## Funktionen

- **Interaktive Karte** – *Ebene 1*: ganzes Liniennetz, Straßenbahn / Bus / Nacht umschaltbar, Linie antippen zeigt Verlauf mit allen Haltestellen. *Ebene 2*: Start und Ziel wählen → schnellster Weg mit Umstiegen und Fußwegen, jeder Abschnitt in seiner Linienfarbe, dazu live die nächste erreichbare Abfahrt je Abschnitt.
- **Störungen** – gefiltert nach Linie, Art und Zeitraum; jede Meldung hat eine Karte: gesperrter Abschnitt grau, rotes Kreuz, neuer Fahrweg bzw. Ersatzverkehr eingezeichnet.
- **Bewerbung bleibt auf der Seite** – 5 Schritte: Persönliche Daten → Qualifikation → Unterlagen (Lebenslauf, **Zeugnis 1 und 2 je Vorder- und Rückseite**, Führerschein, Sonstiges) → Motivation (mind. 200 Zeichen oder Anschreiben) → Prüfen und Absenden. Entwurf wird automatisch gespeichert.
- Schwebende Kopfleiste wie zuvor: Logo als grüne Sprechblase, Links Startseite · Verbindungen · Abos & Tickets · Service & Kontakt · MVB-Konto · Unternehmen, rechts Darstellung (dunkler Modus, Bewegungen reduzieren), Suche und Menü-Karte; blendet sich beim Herunterscrollen aus.
- Dunkler Modus, kein elastisches Scrollen, kein Hineinzoomen, Schrift **Rubik**, keine Animation beim Seitenwechsel.

## Daten – echt und automatisch aktuell

| Was | Quelle |
|---|---|
| Neuigkeiten, Baustellen, Stellen | live von **mvbnet.de** (WordPress-Schnittstelle), alle 5 Minuten neu; Ersatzstand `data/neuigkeiten.json` |
| Störungsmeldungen | zusätzlich Verkehrsmeldungen über den Muvit-Dienst |
| Abfahrten (Echtzeit) | MVB-Echtzeit über den Muvit-Dienst, sonst Transitous |
| Verbindungen | Transitous |
| Liniennetz `data/liniennetz.json` | aus den Fahrplandaten gebaut: `node tools/build-network.mjs` |
| Karte | OpenFreeMap / OpenStreetMap |

Die GitHub Action **„MVB-Daten aktualisieren“** (`.github/workflows/daten.yml`) sichert alle 30 Minuten den Stand von mvbnet.de und baut montags das Liniennetz neu.

### Störungskarten genauer machen
Die Karte entsteht automatisch aus dem Meldungstext („zwischen X und Y“, Straßennamen, Linien). Für eine exakte Darstellung kann man eine Meldung in `data/umleitungen.json` überschreiben. Schlüssel = Kurzname der Meldung (steht in der Adresse `meldung.html?id=…`), Punkte als `[Längengrad, Breitengrad]`:

```json
{
  "brueckensperrung-nachtbuslinie-n4-wird-umgeleitet-2": {
    "gesperrt": [[[11.6070, 52.1010], [11.6150, 52.1000]]],
    "kreuze": [[11.6110, 52.1005]],
    "umleitungen": [[[11.6070, 52.1010], [11.6100, 52.1050], [11.6150, 52.1000]]]
  }
}
```

### Bewerbungen empfangen
In `assets/js/grundlagen.js` bei `adresseBewerbungen` die Adresse eines Formular-Empfängers eintragen (nimmt `multipart/form-data` an). Solange das Feld leer ist, läuft die Bewerbung im Vorschau-Modus und nichts verlässt das Gerät.

## Hinweis zum Muvit-Dienst
Der Muvit-Dienst erlaubt Abfragen von `https://loris6.github.io` – die Seite muss also dort (GitHub Pages) liegen, damit die MVB-Echtzeit funktioniert. Ohne ihn nutzt die Seite Transitous.
