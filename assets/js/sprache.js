/* =====================================================================
   sprache.js – DEUTSCH, ENGLISH UND EINFACHE SPRACHE
   Wird auf jeder Seite direkt nach grundlagen.js geladen.

   SO FUNKTIONIERT ES
   Die Webseite ist auf Deutsch geschrieben. Ist eine andere Sprache gewählt
   (gespeichert unter „sprache“: "de", "en" oder "einfach"), geht diese Datei
   über alle Texte der Seite und tauscht sie aus – mithilfe des Wörterbuchs
   unten. Auch Texte, die später per JavaScript dazukommen (Abfahrten,
   Linien …), werden sofort getauscht (MutationObserver, Abschnitt 4).
   Nicht getauscht werden Inhalte, die ständig neu dazukommen
   (Neuigkeiten, Baustellen-Meldungen, Bautagebuch, übernommene MVB-Seiten).

   NEUEN TEXT ÜBERSETZEN
   Im WOERTERBUCH eine Zeile ergänzen:
       ["Deutscher Text", "English text", "Text in Einfacher Sprache"]
   null bei Einfacher Sprache heißt: Der deutsche Text ist schon einfach genug.

   LEGENDE
     1. Welche Sprache ist gewählt?
     2. Wörterbuch (Deutsch → English → Einfache Sprache)
     3. Muster für Texte mit Zahlen („in 5 Min.“, „36 Halte“ …)
     4. Seite übersetzen (und alles, was später dazukommt)
     5. t() – Übersetzen in JavaScript-Dateien
   ===================================================================== */


/* ---------------------------------------------------------------------
   1. WELCHE SPRACHE IST GEWÄHLT?
   --------------------------------------------------------------------- */
function aktuelleSprache() {
	const sprache = lade("sprache", "de");
	return ["de", "en", "einfach"].includes(sprache) ? sprache : "de";
}

// Am <html>-Element vermerken: lang="en" für Bildschirmleser, data-sprache für style.css.
document.documentElement.lang = aktuelleSprache() === "en" ? "en" : "de";
document.documentElement.dataset.sprache = aktuelleSprache();


/* ---------------------------------------------------------------------
   2. WÖRTERBUCH
   Jede Zeile: [Deutsch, English, Einfache Sprache (oder null)]
   --------------------------------------------------------------------- */
const WOERTERBUCH = [
	// ---- Kopf, Menü, Fuß (auf jeder Seite) ----
	["Zum Inhalt springen", "Skip to content", "Zum Inhalt"],
	["Startseite", "Home", null],
	["Verbindungen", "Journeys", "Fahrt suchen"],
	["Fahrpreise", "Fares", "Preise"],
	["Service & Kontakt", "Service & contact", "Hilfe und Kontakt"],
	["Service und Kontakt", "Service and contact", "Hilfe und Kontakt"],
	["MVB-Konto", "MVB account", "Mein Konto"],
	["Unternehmen", "Company", "Über die MVB"],
	["Netz & Linien", "Network & lines", "Alle Linien"],
	["Karriere", "Careers", "Arbeiten bei der MVB"],
	["Neuigkeiten", "News", "Nachrichten"],
	["Zukunftsprojekte", "Future projects", "Neue Projekte"],
	["Netzausbau", "Network expansion", "Neue Straßenbahn-Strecken"],
	["Dunkler Modus", "Dark mode", "Dunkle Farben"],
	["Heller Modus", "Light mode", "Helle Farben"],
	["Einfache Sprache", "Plain German", null],
	["Einfache Sprache aus", "Plain German off", "Einfache Sprache aus"],
	["Sprache", "Language", null],
	["MVB Startseite", "MVB home", "MVB Startseite"],
	["Hauptmenü", "Main menu", "Menü"],
	["Barrierefreiheit und Darstellung", "Accessibility, language and display", "Sprache und Aussehen"],
	["Barrierefreiheit, Sprache und Darstellung", "Accessibility, language and display", "Sprache und Aussehen"],
	["Suche", "Search", "Suchen"],
	["Menü", "Menu", null],
	["Alle Seiten", "All pages", null],
	["Brotkrumen", "Breadcrumbs", "Sie sind hier"],
	["Unterwegs", "On the go", "Unterwegs"],
	["Aktuell", "Current", "Neu"],
	["MVB", "MVB", null],
	["Kontakt", "Contact", null],
	["Rechtliches", "Legal", null],
	["Impressum", "Legal notice", null],
	["Datenschutz", "Privacy", null],
	["Barrierefreiheit", "Accessibility", "Ohne Hindernisse"],
	["© Magdeburger Verkehrsbetriebe GmbH & Co. KG", "© Magdeburger Verkehrsbetriebe GmbH & Co. KG", null],
	["Kundenservice 0800 548 1245", "Customer service 0800 548 1245", "Hilfe am Telefon: 0800 548 1245"],
	["Hilfe", "Help", null],
	["Bildquelle anzeigen", "Show image credit", "Wer hat das Bild gemacht?"],
	["Schließen", "Close", null],
	["Zurück", "Back", null],
	["Weiter", "Next", null],
	["Mehr erfahren", "Learn more", "Mehr lesen"],
	["Mehr anzeigen", "Show more", "Mehr zeigen"],
	["Alle anzeigen", "Show all", "Alle zeigen"],
	["Zur Startseite", "Go to home page", null],
	["Zur Übersicht", "Back to overview", null],
	["Diese Seite gibt es nicht (mehr).", "This page does not exist (any more).", "Diese Seite gibt es nicht."],
	["Nichts gefunden.", "Nothing found.", null],
	["Neu bei der MVB", "New at MVB", "Neu bei der MVB"],
	["Suchen", "Search", null],

	// ---- Suche / Verbindung ----
	["Start", "From", "Von hier"],
	["Ziel", "To", "Nach hier"],
	["Wann", "When", "Wann fahren Sie?"],
	["Jetzt losfahren", "Leave now", "Jetzt"],
	["Abfahrt um …", "Depart at …", "Abfahren um …"],
	["Ankunft um …", "Arrive by …", "Ankommen um …"],
	["Datum und Uhrzeit", "Date and time", "Tag und Uhrzeit"],
	["Verbindung finden", "Find journey", "Fahrt suchen"],
	["Verbindung", "Journey", "Fahrt"],
	["Abfahrt", "Departure", "Abfahren"],
	["Ankunft", "Arrival", "Ankommen"],
	["Haltestelle oder Adresse", "Stop or address", "Haltestelle oder Straße"],
	["Start und Ziel tauschen", "Swap from and to", "Von und Nach tauschen"],
	["Mein Standort", "My location", "Wo bin ich?"],
	["Verkehrsmittel", "Transport", "Fahrzeuge"],
	["Alle (auch Regionalzug)", "All (incl. regional trains)", "Alle, auch Zug"],
	["Nur Straßenbahn und Bus", "Tram and bus only", "Nur Straßenbahn und Bus"],
	["Barrierefrei (ohne Treppen)", "Step-free (no stairs)", "Ohne Treppen"],
	["Fahrinfo", "Travel info", "Fahrt-Infos"],
	["Bitte Start und Ziel eingeben.", "Please enter from and to.", "Bitte schreiben Sie: Von wo? Nach wo?"],
	["Keine Verbindung gefunden.", "No journey found.", "Wir haben keine Fahrt gefunden."],
	["Keine Verbindung im Netz gefunden.", "No journey found in the network.", "Wir haben keine Fahrt gefunden."],
	["Von Haltestelle zu Haltestelle oder von Adresse zu Adresse – mit Echtzeit der MVB.",
		"From stop to stop or address to address – with MVB real-time data.",
		"Hier finden Sie Ihre Fahrt. Sie sehen auch, ob Bahn oder Bus zu spät ist."],
	["Umsteigen", "Change", null],
	["Fußweg", "Walk", "Zu Fuß gehen"],
	["Fahrtverlauf anzeigen", "Show route", "Alle Haltestellen zeigen"],
	["Der Fahrtverlauf ist gerade nicht verfügbar.", "The route is not available right now.", "Wir können die Haltestellen gerade nicht zeigen."],
	["Standort ist auf diesem Gerät nicht verfügbar.", "Location is not available on this device.", "Wir finden Ihren Ort nicht."],
	["Standort wurde nicht freigegeben.", "Location access was not allowed.", "Sie haben den Ort nicht erlaubt."],

	// ---- Startseite ----
	["Interaktive Karte", "Interactive map", "Karte"],
	["Ganzes Liniennetz, schnellster Weg mit Umstiegen.", "Whole network, fastest route with changes.", "Alle Linien auf einer Karte."],
	["Abfahrten live", "Live departures", "Wann fährt die Bahn?"],
	["Nächste Bahnen und Busse mit Verspätung.", "Next trams and buses with delays.", "Die nächsten Bahnen und Busse."],
	["Tickets und Preise", "Tickets and fares", "Fahrkarten und Preise"],
	["Einzelfahrt, Tageskarte, Deutschlandticket.", "Single ticket, day ticket, Deutschlandticket.", "Was kostet die Fahrt?"],
	["Jetzt bewerben", "Apply now", "Bei der MVB arbeiten"],
	["Fahrdienst, Technik, Ausbildung – direkt hier bewerben.", "Driving, engineering, apprenticeships – apply right here.", "Sie suchen Arbeit? Bewerben Sie sich hier."],
	["Baumaßnahmen und Störungen", "Construction work and disruptions", "Baustellen und Probleme"],
	["Wichtige Hinweise", "Important notices", "Wichtig"],
	["Pünktlichkeit jetzt", "Punctuality now", "Pünktlich?"],
	["der Fahrten im ganzen Netz sind gerade pünktlich", "of all trips in the network are on time right now", "der Bahnen und Busse sind gerade pünktlich"],
	["Die Pünktlichkeit kann gerade nicht ermittelt werden.", "Punctuality cannot be determined right now.", "Wir wissen gerade nicht, ob alles pünktlich ist."],
	["MVB-News", "MVB news", "Nachrichten"],
	["Alle Neuigkeiten", "All news", "Alle Nachrichten"],
	["Pünktlichkeit im Netz", "Network punctuality", "Pünktlichkeit"],

	// ---- Schilder ----
	["Ersatzverkehr", "Replacement service", "Ersatz-Bus"],
	["Umleitung", "Diversion", "Anderer Weg"],
	["Sperrung", "Closure", "Gesperrt"],
	["Haltestelle verlegt", "Stop moved", "Haltestelle an anderer Stelle"],
	["Wieder regulär", "Back to normal", "Wieder normal"],
	["Allgemein", "General", null],

	// ---- Verkehrsmittel ----
	["Straßenbahn", "Tram", null],
	["Bus", "Bus", null],
	["Nachtlinien", "Night lines", "Linien in der Nacht"],
	["Nacht", "Night", null],
	["Alle", "All", null],
	["Tram", "Tram", null],

	// ---- Abfahrten ----
	["Abfahrten", "Departures", "Wann fährt die Bahn?"],
	["Haltestelle", "Stop", null],
	["In der Nähe", "Nearby", "Hier in der Nähe"],
	["Wähle eine Haltestelle, um die nächsten Abfahrten zu sehen.", "Choose a stop to see the next departures.", "Wählen Sie eine Haltestelle. Dann sehen Sie die nächsten Bahnen und Busse."],
	["z. B. Alter Markt", "e.g. Alter Markt", "zum Beispiel: Alter Markt"],
	["Die nächsten Bahnen und Busse an deiner Haltestelle – alle 30 Sekunden aktualisiert.", "The next trams and buses at your stop – updated every 30 seconds.", "Hier sehen Sie: Wann kommt die nächste Bahn? Wann kommt der nächste Bus?"],
	["Jetzt", "Now", null],
	["Pünktlich", "On time", null],
	["Fällt aus", "Cancelled", "Fährt nicht"],
	["In den nächsten 90 Minuten keine Abfahrten.", "No departures in the next 90 minutes.", "In den nächsten 90 Minuten fährt hier nichts."],
	["Richtung", "Direction", "Fährt nach"],
	["Linie", "Line", null],

	// ---- Fahrpreise ----
	["Einzelfahrkarten", "Single tickets", "Fahrkarten für eine Fahrt"],
	["Tagesfahrkarten", "Day tickets", "Fahrkarten für einen Tag"],
	["Monatskarten", "Monthly tickets", "Fahrkarten für einen Monat"],
	["Abos", "Subscriptions", "Abo (jeden Monat)"],
	["Verkaufsstellen", "Ticket outlets", "Hier gibt es Fahrkarten"],
	["Fahrkarte", "Ticket", null],
	["Gültig für", "Valid for", "Für wen?"],
	["Preis", "Price", null],
	["App-Preis", "App price", "Preis in der App"],
	["Kurzstrecke", "Short trip", "Kurze Fahrt"],
	["Einzelkarte", "Single ticket", "Fahrkarte für eine Fahrt"],
	["Einzelfahrkarte Kind", "Single ticket child", "Fahrkarte für Kinder"],
	["Fahrradkarte MVB", "MVB bicycle ticket", "Fahrkarte für das Fahrrad"],
	["24-Stunden-Karte", "24-hour ticket", "Fahrkarte für 24 Stunden"],
	["24-Stunden-Karte Kind", "24-hour ticket child", "24 Stunden für Kinder"],
	["24-Stunden-Karte Gruppe", "24-hour group ticket", "24 Stunden für Gruppen"],
	["Gruppen ab 16 Personen, Preis pro Person", "Groups of 16 or more, price per person", "Für Gruppen ab 16 Personen. Der Preis gilt für jede Person."],
	["Monatskarten ohne Abo", "Monthly tickets without subscription", "Monats-Karten ohne Abo"],
	["Monatskarte", "Monthly ticket", "Karte für einen Monat"],
	["Monatskarte ermäßigt", "Monthly ticket reduced", "Monats-Karte billiger"],
	["Sozialticket", "Social ticket", "Billige Karte mit Stadt-Pass"],
	["Hinweis", "Note", "Wichtig"],
	["Persönliche Abo-Monatskarte", "Personal monthly subscription", "Abo nur für Sie"],
	["Abo-Monatskarte mit Abo-Plus", "Monthly subscription with Abo-Plus", "Abo mit Plus"],
	["Ermäßigte Abo-Monatskarte", "Reduced monthly subscription", "Abo billiger"],
	["Ermäßigte Abo-Monatskarte ab 65", "Reduced monthly subscription 65+", "Abo billiger ab 65 Jahren"],
	["Deutschland-Ticket", "Deutschland-Ticket", null],
	["Deutschlandticket", "Deutschlandticket", null],
	["Fahrradmonatskarte", "Monthly bicycle ticket", "Fahrrad-Karte für einen Monat"],
	["Schülerticket Magdeburg", "Magdeburg pupil ticket", "Karte für Schüler in Magdeburg"],
	["Schülerticket", "Pupil ticket", "Karte für Schüler"],
	["Nicht übertragbar", "Not transferable", "Nur für Sie"],
	["Nur als Chipkarte", "Smart card only", "Nur als Plastik-Karte"],
	["Mit Berechtigungsnachweis", "With proof of eligibility", "Mit Nachweis"],
	["Mit Lichtbildausweis", "With photo ID", "Mit Ausweis mit Foto"],
	["1 Person ab dem 15. Geburtstag, 60 Minuten ab Entwertung", "1 person aged 15 or over, 60 minutes from validation", "Für 1 Person ab 15 Jahren. Gilt 60 Minuten."],
	["1 Person, alle Linien in der Preisstufe Magdeburg", "1 person, all lines in the Magdeburg fare zone", "Für 1 Person. Für alle Linien in Magdeburg."],
	["Inhaber eines gültigen Stadtpasses bzw. der Otto-City-Card", "Holders of a valid Stadtpass or Otto-City-Card", "Für Menschen mit Stadt-Pass oder Otto-City-Card"],
	["1 Person, bis zu 3 Kinder (6 bis 15) und 1 Fahrrad kostenlos", "1 person, up to 3 children (6 to 15) and 1 bicycle free", "Für 1 Person. 3 Kinder und 1 Fahrrad fahren gratis mit."],
	["Schulpflichtige, Schüler, Studenten und Auszubildende", "Pupils, students and apprentices", "Für Schüler, Studenten und Azubis"],
	["1 Person ab 65 Jahren", "1 person aged 65 or over", "Für 1 Person ab 65 Jahren"],
	["1 Person, deutschlandweit im Regional- und Nahverkehr", "1 person, local and regional transport all over Germany", "Für 1 Person. Gilt in ganz Deutschland in Bus und Bahn."],
	["1 Fahrrad in MVB-Fahrzeugen", "1 bicycle on MVB vehicles", "Für 1 Fahrrad in Bahn und Bus"],
	["Kinder, Schüler und Auszubildende in Magdeburg", "Children, pupils and apprentices in Magdeburg", "Für Kinder, Schüler und Azubis in Magdeburg"],
	["Alle Preise für die Preisstufe Magdeburg (010), gültig ab 1. August 2026. In der MVB App und bei FAIRTIQ sind viele Fahrkarten günstiger.",
		"All prices for the Magdeburg fare zone (010), valid from 1 August 2026. Many tickets are cheaper in the MVB app and with FAIRTIQ.",
		"Das sind die Preise für Magdeburg. Sie gelten ab 1. August 2026. In der Handy-App sind viele Fahrkarten billiger."],
	["Für eine Fahrt. Umsteigen nur in Fahrtrichtung, keine Rück-, Rund- oder Ringfahrten.", "For one trip. Changes only in the direction of travel, no return or round trips.", "Für eine Fahrt in eine Richtung. Sie dürfen umsteigen. Zurück fahren geht nicht."],
	["1 Person ab Einstieg bis zur 3. Haltestelle (Einstieg zählt nicht mit), höchstens 30 Minuten, nur bei der MVB", "1 person up to the 3rd stop after boarding, max. 30 minutes, MVB only", "Für 1 Person. Sie fahren höchstens 3 Haltestellen weit."],
	["1 Kind vom 6. bis 15. Geburtstag – oder 1 Hund, 1 Handwagen, 1 Fahrradanhänger oder 1 sperriger Gegenstand; 60 Minuten", "1 child aged 6 to 15 – or 1 dog, 1 handcart, 1 bike trailer or 1 bulky item; 60 minutes", "Für 1 Kind von 6 bis 15 Jahren. Oder für 1 Hund. Gilt 60 Minuten."],
	["1 Fahrrad oder 1 nicht zusammengeklappter E-Tretroller, so lange wie die Hauptfahrkarte (mit Deutschland-Ticket: 60 Minuten)", "1 bicycle or 1 unfolded e-scooter, as long as the main ticket (with Deutschland-Ticket: 60 minutes)", "Für 1 Fahrrad oder 1 E-Roller."],
	["24 Stunden ab Entwertung auf allen Linien in alle Richtungen. Nicht übertragbar.", "24 hours from validation on all lines in all directions. Not transferable.", "Sie fahren 24 Stunden mit allen Linien. Die Karte ist nur für Sie."],
	["1 Person ab dem 15. Geburtstag – bis zu 3 Kinder vom 6. bis 15. Geburtstag fahren kostenlos mit", "1 person aged 15 or over – up to 3 children aged 6 to 15 travel free", "Für 1 Person ab 15 Jahren. 3 Kinder fahren gratis mit."],
	["1 Kind vom 6. bis 15. Geburtstag – oder 1 Hund, 1 Handwagen, 1 Fahrradanhänger oder 1 sperriger Gegenstand", "1 child aged 6 to 15 – or 1 dog, 1 handcart, 1 bike trailer or 1 bulky item", "Für 1 Kind von 6 bis 15 Jahren. Oder für 1 Hund."],
	["Vom ersten Geltungstag 0 Uhr bis zum gleichen Kalendertag im Folgemonat 4 Uhr. 1 Fahrrad fährt kostenlos mit.", "From 0:00 on the first day to 4:00 on the same day of the next month. 1 bicycle travels free.", "Die Karte gilt einen Monat. 1 Fahrrad fährt gratis mit."],
	["Schulpflichtige vom 6. bis 15. Geburtstag, Schüler ab 15, Studenten und Auszubildende", "Pupils aged 6 to 15, pupils over 15, students and apprentices", "Für Schüler, Studenten und Azubis"],
	["Monatlich abgebucht und monatlich kündbar. Abschluss im Kundenzentrum (sofort zum Mitnehmen) oder in einem MVB-Häuschen bis zum 10. des Vormonats.", "Debited and cancellable monthly. Sign up at the customer centre (take it with you right away) or at an MVB kiosk by the 10th of the previous month.", "Sie zahlen jeden Monat. Sie können jeden Monat kündigen. Das Abo bekommen Sie im Kunden-Zentrum."],
	["Übertragbar, am Wochenende verbundweit, abends und am Wochenende 1 weitere Person, 1 Hund und 1 Fahrrad kostenlos", "Transferable, network-wide at weekends, evenings and weekends 1 extra person, 1 dog and 1 bicycle free", "Andere dürfen die Karte auch benutzen. Am Abend fährt 1 Person gratis mit."],
	["Mehr zu Fahrkarten und Abos", "More about tickets and subscriptions", "Mehr über Fahrkarten"],
	["Abo abschließen und ändern", "Start or change a subscription", "Abo bestellen oder ändern"],
	["Handyticket", "Mobile ticket", "Fahrkarte auf dem Handy"],
	["Semesterticket", "Semester ticket", "Karte für Studenten"],
	["Jobticket", "Job ticket", "Karte für die Arbeit"],
	["Mieterticket", "Tenant ticket", "Karte für Mieter"],
	["Sondertickets", "Special tickets", "Andere Karten"],
	["Chipkarte", "Smart card", "Plastik-Karte"],
	["Abo kündigen", "Cancel subscription", "Abo beenden"],
	["Tarifbestimmungen", "Fare regulations", "Regeln für die Preise"],
	["Beförderungsbedingungen", "Conditions of carriage", "Regeln für die Fahrt"],
	["Abo-Karten", "Subscription cards", null],
	["EC-Karte", "Debit card", "Bank-Karte"],
	["Barrierefrei", "Step-free", "Ohne Stufen"],
	["MVB-Kundenzentrum", "MVB customer centre", "Kunden-Zentrum der MVB"],
	["Fahrscheine", "Tickets", "Fahrkarten"],
	["Abo-Karten ausstellen", "Subscription cards issued", "Abo-Karten gibt es hier"],
	["EC-Kartenzahlung", "Debit card payment", "Zahlen mit Bank-Karte"],
	["Barrierefrei (keine Angabe)", "Step-free (no information)", "Ohne Stufen? (wissen wir nicht)"],
	["EC-Kartenzahlung (keine Angabe)", "Debit card payment (no information)", "Bank-Karte? (wissen wir nicht)"],
	["Weg in Google Maps", "Route in Google Maps", "Weg auf der Karte"],
	["Automaten in Bahn und Bus", "Machines on trams and buses", "Automaten in Bahn und Bus"],
	["Automaten an Haltestellen", "Machines at stops", "Automaten an Haltestellen"],
	["Wo gibt es Fahrscheine, Monatskarten und Abo-Karten? Mit Öffnungszeiten, Zahlung per EC-Karte, Barrierefreiheit und dem Weg dorthin in Google Maps.", "Where can you buy tickets, monthly tickets and subscription cards? With opening hours, card payment, accessibility and directions in Google Maps.", "Hier können Sie Fahrkarten kaufen. Sie sehen auch: Wann ist offen?"],
	["Alle Angelegenheiten rund um die MVB. Abo-Karten werden hier sofort ausgestellt. Erreichbar mit 3, 8, 9, 13 (Verkehrsbetriebe), 2, 5 (Leiterstraße) und 1, 4, 6 (City Carré).", "Everything about MVB. Subscription cards are issued here immediately. Served by lines 3, 8, 9, 13 (Verkehrsbetriebe), 2, 5 (Leiterstraße) and 1, 4, 6 (City Carré).", "Hier hilft Ihnen die MVB bei allen Fragen. Hier bekommen Sie sofort Ihre Abo-Karte."],
	["Fahrkarten für jede Preisstufe im marego-Verbund. Abo-Bestellscheine bis zum 10. des Vormonats.", "Tickets for every fare zone in the marego network. Subscription order forms by the 10th of the previous month.", "Hier gibt es alle Fahrkarten."],
	["Fahrkarten für jede Preisstufe im marego-Verbund.", "Tickets for every fare zone in the marego network.", "Hier gibt es alle Fahrkarten."],
	["Fahrkarten für jede Tarifzone im marego-Verbund.", "Tickets for every fare zone in the marego network.", "Hier gibt es alle Fahrkarten."],
	["Fahrkarten für jede Tarifzone im marego-Verbund – auch Monatskarten.", "Tickets for every fare zone in the marego network – including monthly tickets.", "Hier gibt es alle Fahrkarten. Auch Monats-Karten."],
	["In fast allen Fahrzeugen: alle Fahrkarten außer 4er-Karten und Abo-Karten, sofort gültig. Bezahlen mit Bargeld, EC-Karte, Kreditkarte oder kontaktlos.", "On almost all vehicles: all tickets except 4-trip and subscription cards, valid immediately. Pay with cash, debit card, credit card or contactless.", "In fast jeder Bahn und jedem Bus gibt es einen Automaten. Sie können mit Geld oder Karte zahlen."],
	["Rund um die Uhr Fahrkarten für die gewünschte Preisstufe – Kurzstrecken gibt es hier nicht.", "Tickets for any fare zone, 24 hours a day – no short-trip tickets here.", "Hier gibt es Tag und Nacht Fahrkarten."],
	["Stadtteil, Haltestelle oder Name", "District, stop or name", "Stadt-Teil oder Haltestelle"],
	["Keine Verkaufsstelle passt zu diesen Filtern.", "No outlet matches these filters.", "Hier gibt es keine Verkaufs-Stelle."],
	["Die Verkaufsstellen konnten nicht geladen werden.", "The ticket outlets could not be loaded.", "Wir können die Verkaufs-Stellen gerade nicht zeigen."],
	["Abo-Büro", "Subscription office", "Abo-Büro"],
	["Telefon", "Phone", null],
	["E-Mail", "Email", null],
	["Abschnitte", "Sections", "Teile"],
	["kostenlos", "free", "gratis"],

	// ---- Service ----
	["Service", "Service", "Hilfe"],
	["Häufige Themen", "Popular topics", "Oft gefragt"],
	["Verkaufsstellen und Kundenzentrum", "Ticket outlets and customer centre", "Hier gibt es Fahrkarten"],
	["Wo es Fahrkarten, Monatskarten und Abo-Karten gibt", "Where to get tickets, monthly tickets and subscription cards", "Wo kann ich Fahrkarten kaufen?"],
	["Barrierefrei unterwegs", "Accessible travel", "Ohne Hindernisse fahren"],
	["Fundsachen", "Lost property", "Etwas verloren?"],
	["Etwas in Bahn oder Bus verloren?", "Lost something on a tram or bus?", "Sie haben etwas in Bahn oder Bus vergessen?"],
	["Fahren ohne Fahrausweis", "Travelling without a ticket", "Ohne Fahrkarte fahren"],
	["Ticketkontrolle und erhöhtes Beförderungsentgelt", "Ticket checks and penalty fare", "Was passiert, wenn Sie keine Fahrkarte haben?"],
	["Häufige Fragen", "FAQ", "Fragen und Antworten"],
	["Antworten auf einen Blick", "Answers at a glance", "Hier finden Sie Antworten."],
	["Fahrzeugvermietung", "Vehicle hire", "Bahn oder Bus mieten"],
	["Werbung auf Bahnen und Bussen", "Advertising on trams and buses", "Werbung auf Bahn und Bus"],
	["Verkehrsmittelwerbung bei der MVB", "Vehicle advertising at MVB", "Werbung bei der MVB"],
	["Kostenloses WLAN", "Free Wi-Fi", "Gratis Internet"],
	["Surfen in Bahn und Bus", "Surf on trams and buses", "Internet in Bahn und Bus"],
	["Schülerprojekte", "School projects", "Projekte für Schüler"],
	["Sicher unterwegs mit Bus und Bahn", "Travel safely by bus and tram", "Sicher fahren mit Bus und Bahn"],
	["Ratgeber", "Guide", "Tipps"],
	["Tipps für die Fahrt", "Tips for your journey", null],
	["Fahrgastbeirat", "Passenger advisory board", "Fahrgast-Beirat"],
	["Service-Team", "Service team", "Hilfe-Team"],
	["Kundenservice · kostenlos", "Customer service · free", "Hilfe am Telefon · gratis"],
	["Kundenservice (kostenlos)", "Customer service (free)", "Hilfe am Telefon (gratis)"],
	["Rund um die Uhr", "24 hours a day", "Tag und Nacht"],
	["Störungen und Umleitungen live", "Live disruptions and diversions", "Probleme und Umwege jetzt"],
	["Alle wichtigen Servicethemen auf einen Blick. Noch Fragen? Dann wende dich direkt an das Service-Team der MVB.", "All important service topics at a glance. Any questions? Contact the MVB service team directly.", "Hier finden Sie Hilfe. Sie haben noch Fragen? Rufen Sie uns an."],
	["Werbung auf Bus und Bahn", "Advertising on buses and trams", "Werbung auf Bus und Bahn"],
	["Fahrkartenkontrolle", "Ticket inspection", "Fahrkarten-Kontrolle"],
	["Kontakte", "Contacts", "Kontakt"],
	["Mehr zum Thema", "More on this topic", "Mehr dazu"],

	// ---- Konto ----
	["Mein Konto", "My account", null],
	["Anmelden", "Log in", null],
	["Registrieren", "Register", "Neues Konto"],
	["Vorname", "First name", null],
	["Passwort", "Password", null],
	["Hallo!", "Hello!", null],
	["Dabei seit", "Member since", "Dabei seit"],
	["Abmelden", "Log out", null],
	["Das Konto wird nur in diesem Browser gespeichert – es gibt keinen Server.", "The account is only stored in this browser – there is no server.", "Das Konto ist nur auf diesem Gerät."],
	["Du bist abgemeldet.", "You are logged out.", "Sie sind abgemeldet."],
	["E-Mail oder Passwort stimmt nicht.", "Email or password is wrong.", "E-Mail oder Passwort ist falsch."],
	["Zu dieser E-Mail gibt es schon ein Konto.", "An account with this email already exists.", "Mit dieser E-Mail gibt es schon ein Konto."],

	// ---- Unternehmen ----
	["Baustellen, Angebote und Projekte – immer aktuell.", "Construction, offers and projects – always up to date.", "Neues von der MVB"],
	["Offene Stellen und Ausbildung – direkt hier bewerben.", "Vacancies and apprenticeships – apply right here.", "Arbeit bei der MVB"],
	["Unser Netz", "Our network", "Unsere Linien"],
	["Alle Straßenbahn- und Buslinien im Überblick.", "All tram and bus lines at a glance.", "Alle Linien von Bahn und Bus"],
	["Mehr über die MVB", "More about MVB", "Mehr über die MVB"],
	["Neue Strecken, neue Bahnen, neue Betriebshöfe", "New lines, new trams, new depots", "Neue Strecken und neue Bahnen"],
	["Wir über uns", "About us", "Wer sind wir?"],
	["Unternehmensprofil, Geschichte und Verantwortung", "Company profile, history and responsibility", "Über die MVB"],
	["Zahlen und Fakten", "Facts and figures", "Zahlen"],
	["Linien, Fahrzeuge, Fahrgäste", "Lines, vehicles, passengers", null],
	["Bauprojekte für das Straßenbahnnetz", "Construction projects for the tram network", "Neue Strecken für die Straßenbahn"],
	["Presse", "Press", null],
	["Pressemitteilungen und Kontakt für Medien", "Press releases and media contact", "Für Zeitungen und Fernsehen"],
	["Pressefotos", "Press photos", "Fotos für Zeitungen"],
	["Bilder von Bahnen, Bussen und Projekten", "Pictures of trams, buses and projects", "Fotos von Bahnen und Bussen"],
	["Fanshop", "Fan shop", null],
	["Lieferkettengesetz", "Supply Chain Act", "Gesetz über Lieferketten"],
	["Grundsatzerklärung der MVB", "MVB policy statement", "Das ist der MVB wichtig"],
	["Hinweisgebersystem", "Whistleblower system", "Etwas melden"],
	["Hinweise vertraulich melden", "Report concerns confidentially", "Geheim etwas melden"],
	["Mit Straßenbahn und Bus bringen die Magdeburger Verkehrsbetriebe die Landeshauptstadt rund um die Uhr in Bewegung – zuverlässig und klimafreundlich.", "With trams and buses, Magdeburger Verkehrsbetriebe keep the state capital moving around the clock – reliably and climate-friendly.", "Die MVB fährt mit Bahn und Bus durch Magdeburg. Tag und Nacht. Das ist gut für das Klima."],

	// ---- Netz & Linien ----
	["Straßenbahn, Bus und Nachtlinien auf einen Blick. Wählen Sie eine Linie, um alle Halte, Fahrzeiten und Umstiege zu sehen.", "Trams, buses and night lines at a glance. Choose a line to see all stops, travel times and connections.", "Hier sind alle Linien. Klicken Sie auf eine Linie. Dann sehen Sie alle Haltestellen."],
	["Netzplan", "Network map", "Plan mit allen Linien"],
	["Fahren Sie mit der Maus über eine Linie – ein Klick öffnet ihren Verlauf.", "Hover over a line – click to open its route.", "Klicken Sie auf eine Linie."],
	["Linie oder Haltestelle, z. B. 9 oder Hasselbachplatz", "Line or stop, e.g. 9 or Hasselbachplatz", "Linie oder Haltestelle"],
	["Linie oder Haltestelle suchen", "Search line or stop", "Linie oder Haltestelle suchen"],
	["Das Rückgrat des Netzes – schnell, häufig und an vielen Halten barrierefrei.", "The backbone of the network – fast, frequent and step-free at many stops.", "Die Straßenbahn ist schnell. Sie fährt oft."],
	["Busse bringen Sie in die Stadtteile und ins Umland.", "Buses take you to the districts and the surrounding area.", "Busse fahren in alle Stadt-Teile."],
	["Die Nachtfalter fahren, wenn die anderen schlafen – jede Nacht.", "The night lines run while everyone else sleeps – every night.", "Diese Linien fahren in der Nacht."],
	["Linienverlauf mit allen Halten, Fahrzeiten und Umstiegen.", "Route with all stops, travel times and connections.", "Hier sehen Sie alle Haltestellen der Linie."],
	["Auf der Karte", "On the map", "Auf der Karte zeigen"],
	["Auf der Karte zeigen", "Show on map", null],
	["Fahrpläne", "Timetables", "Fahr-Pläne"],
	["Fahrpläne und Infos", "Timetables and info", "Fahr-Pläne"],
	["Meldungen zur Linie", "Notices for this line", "Neues zu dieser Linie"],
	["Gerade ist nichts gemeldet – die Linie fährt planmäßig.", "Nothing reported right now – the line is running as scheduled.", "Alles ist normal."],
	["Keine Linie gefunden.", "No line found.", "Wir haben keine Linie gefunden."],
	["Alle Linien", "All lines", null],
	["Linienverlauf", "Route", "Alle Haltestellen"],
	["ab", "dep", "los"],

	// ---- Karte ----
	["Ebene 1", "Layer 1", "Teil 1"],
	["Liniennetz", "Network", "Alle Linien"],
	["Ebene 2", "Layer 2", "Teil 2"],
	["Schnellster Weg", "Fastest route", "Schnellster Weg"],
	["Karte des Liniennetzes", "Network map", "Karte mit allen Linien"],
	["Komplettes Liniennetz der MVB. Linie antippen, um ihren Verlauf zu sehen – oder eine Haltestelle auf der Karte für „Von hier / Nach hier“.", "The complete MVB network. Tap a line to see its route – or a stop on the map for “From here / To here”.", "Hier sind alle Linien auf einer Karte. Tippen Sie auf eine Linie."],
	["Die Karte konnte nicht geladen werden.", "The map could not be loaded.", "Wir können die Karte gerade nicht zeigen."],
	["Von hier", "From here", null],
	["Nach hier", "To here", null],

	// ---- Karriere / Bewerbung ----
	["Karriere bei der MVB", "Careers at MVB", "Arbeiten bei der MVB"],
	["Initiativ bewerben", "Speculative application", "Einfach so bewerben"],
	["Initiativbewerbung", "Speculative application", "Bewerbung ohne Stelle"],
	["Fahrdienst", "Driving", "Fahren"],
	["Verwaltung und Planung", "Administration and planning", "Büro und Planung"],
	["Technik und Handwerk", "Engineering and trades", "Technik und Handwerk"],
	["Ausbildung", "Apprenticeship", null],
	["Stellenangebot · MVB Magdeburg", "Job offer · MVB Magdeburg", "Arbeit · MVB Magdeburg"],
	["Ausbildung · MVB Magdeburg", "Apprenticeship · MVB Magdeburg", null],
	["Fahr mit uns in die Zukunft: Im Fahrdienst, in der Technik oder in der Ausbildung. Du bewirbst dich direkt hier auf der Seite – ohne Umweg.", "Ride with us into the future: driving, engineering or an apprenticeship. Apply right here on this page.", "Sie suchen Arbeit? Bei der MVB gibt es viele Stellen. Sie können sich hier bewerben."],
	["Gerade sind keine Stellen ausgeschrieben. Eine Initiativbewerbung ist jederzeit möglich.", "There are no vacancies at the moment. You can send a speculative application at any time.", "Gerade gibt es keine Stellen. Sie können sich trotzdem bewerben."],
	["Diese Stelle ist nicht mehr ausgeschrieben.", "This position is no longer advertised.", "Diese Stelle gibt es nicht mehr."],
	["Bewerbung", "Application", null],
	["Deine Bewerbung", "Your application", "Ihre Bewerbung"],
	["Initiativbewerbung oder Bewerbung auf eine Stelle", "Speculative application or application for a position", "Bewerben Sie sich hier."],
	["– in fünf Schritten. Deine Eingaben werden automatisch als Entwurf gespeichert.", "– in five steps. Your entries are saved automatically as a draft.", "– in 5 Schritten. Wir speichern alles für Sie."],
	["Persönliche Daten", "Personal details", "Über Sie"],
	["Qualifikation", "Qualifications", "Schule und Beruf"],
	["Unterlagen", "Documents", "Papiere"],
	["Prüfen und Absenden", "Check and send", "Prüfen und Senden"],
	["Anrede *", "Title *", "Anrede *"],
	["Herr", "Mr", null],
	["Frau", "Ms", null],
	["Keine Angabe", "Not specified", "Keine Angabe"],
	["Vorname *", "First name *", null],
	["Nachname *", "Last name *", null],
	["Geburtsdatum *", "Date of birth *", "Geburtstag *"],
	["Staatsangehörigkeit", "Nationality", "Aus welchem Land?"],
	["E-Mail *", "Email *", null],
	["Telefon *", "Phone *", null],
	["Straße und Hausnummer *", "Street and house number *", null],
	["Postleitzahl *", "Postcode *", null],
	["Ort *", "Town *", "Stadt *"],
	["Stelle *", "Position *", null],
	["Stelle", "Position", null],
	["Alle Stellen", "All positions", null],
	["Höchster Schulabschluss *", "Highest school qualification *", "Schul-Abschluss *"],
	["Bitte wählen", "Please choose", "Bitte wählen"],
	["Hauptschulabschluss", "Lower secondary school certificate", null],
	["Realschulabschluss", "Secondary school certificate", null],
	["Fachhochschulreife", "Advanced technical college entrance qualification", null],
	["Abitur", "A levels (Abitur)", null],
	["Studium", "University degree", null],
	["Anderer Abschluss", "Other qualification", null],
	["Berufsausbildung oder Studium", "Vocational training or degree", "Beruf oder Studium"],
	["Führerscheinklassen", "Driving licence classes", "Führerschein"],
	["Berufserfahrung", "Work experience", "Wo haben Sie schon gearbeitet?"],
	["Lebenslauf", "CV", null],
	["Lebenslauf *", "CV *", null],
	["PDF, JPG oder PNG · max. 10 MB", "PDF, JPG or PNG · max. 10 MB", null],
	["Zeugnis 1", "Certificate 1", null],
	["Zeugnis 1 – Vorderseite *", "Certificate 1 – front *", null],
	["Zeugnis 1 – Rückseite", "Certificate 1 – back", null],
	["Zeugnis 2", "Certificate 2", null],
	["Zeugnis 2 – Vorderseite", "Certificate 2 – front", null],
	["Zeugnis 2 – Rückseite", "Certificate 2 – back", null],
	["Führerschein", "Driving licence", null],
	["Führerschein – Vorderseite", "Driving licence – front", null],
	["Führerschein – Rückseite", "Driving licence – back", null],
	["Weitere Nachweise", "Other documents", "Andere Papiere"],
	["Warum möchtest du zur MVB?", "Why do you want to join MVB?", "Warum möchten Sie zur MVB?"],
	["… oder ein Anschreiben hochladen", "… or upload a cover letter", "… oder einen Brief hochladen"],
	["Anschreiben", "Cover letter", "Brief"],
	["Bewerbung absenden", "Send application", "Bewerbung senden"],
	["Wird gesendet …", "Sending …", null],
	["Geschafft!", "Done!", null],
	["Zurück zu den Stellen", "Back to positions", null],
	["z. B. Kfz-Mechatroniker (2019)", "e.g. car mechatronics technician (2019)", "zum Beispiel: Kfz-Mechatroniker (2019)"],
	["Wo hast du bisher gearbeitet?", "Where have you worked so far?", "Wo haben Sie schon gearbeitet?"],
	["Klicke in ein Feld oder ziehe eine Datei hinein. Pflicht sind Lebenslauf und die Vorderseite von Zeugnis 1.", "Click a field or drag a file into it. CV and the front of certificate 1 are required.", "Klicken Sie in ein Feld. Wir brauchen Ihren Lebenslauf und 1 Zeugnis."],
	["Ich bin einverstanden, dass meine Daten zur Bearbeitung der Bewerbung gespeichert werden. *", "I agree that my data will be stored to process the application. *", "Die MVB darf meine Daten für die Bewerbung speichern. *"],
	["Erzähl uns von dir: Was reizt dich an der Stelle, was bringst du mit?", "Tell us about yourself: what appeals to you about the position, what do you bring?", "Schreiben Sie etwas über sich."],
	["Bitte die markierten Felder prüfen.", "Please check the highlighted fields.", "Bitte prüfen Sie die roten Felder."],
	["Dein gespeicherter Entwurf wurde geladen.", "Your saved draft has been loaded.", "Ihre Daten sind wieder da."],
	["Die Datei ist größer als 10 MB.", "The file is larger than 10 MB.", "Die Datei ist zu groß."],
	["Senden hat nicht geklappt. Bitte später erneut versuchen.", "Sending failed. Please try again later.", "Das Senden hat nicht geklappt. Bitte später noch einmal."],

	// ---- Neuigkeiten / Störungen / Meldung ----
	["Alle Meldungen der MVB – News, Baustellen und Angebote.", "All MVB notices – news, construction work and offers.", "Hier gibt es alle Nachrichten der MVB."],
	["News", "News", "Nachrichten"],
	["Baustellen", "Construction work", null],
	["Störungen", "Disruptions", "Probleme"],
	["Art", "Type", null],
	["Alle Arten", "All types", null],
	["Zeitraum", "Period", "Wann?"],
	["Letzte 30 Tage", "Last 30 days", null],
	["Letzte 3 Monate", "Last 3 months", null],
	["Letztes Jahr", "Last year", null],
	["Es wurden", "Found", "Wir haben"],
	["gefunden.", ".", "gefunden."],
	["Aktuelle Baustellen und Meldungen aus der Echtzeit. Jede Meldung klappt auf und zeigt den gesperrten Abschnitt und den neuen Fahrweg auf der Karte.", "Current construction work and real-time notices. Each notice expands to show the closed section and the new route on the map.", "Hier sind alle Baustellen und Probleme. Klicken Sie auf eine Meldung. Dann sehen Sie eine Karte."],
	["Keine Meldungen.", "No notices.", "Es gibt nichts Neues."],
	["Zurzeit keine Meldungen.", "No notices at the moment.", "Gerade gibt es nichts Neues."],
	["Keine Meldungen für diese Auswahl.", "No notices for this selection.", "Hier gibt es nichts."],
	["Meldung", "Notice", "Nachricht"],
	["Alle Meldungen", "All notices", "Alle Nachrichten"],
	["Diese Meldung gibt es nicht (mehr).", "This notice does not exist (any more).", "Diese Nachricht gibt es nicht."],

	// ---- Zukunft / Netzausbau ----
	["Neue Gleise, neue Bahnen, neue Betriebshöfe: So macht die MVB Magdeburg fit für morgen.", "New tracks, new trams, new depots: how MVB is getting Magdeburg ready for tomorrow.", "Die MVB baut neue Gleise. Und sie kauft neue Bahnen."],
	["Die Projekte konnten gerade nicht geladen werden.", "The projects could not be loaded right now.", "Wir können die Projekte gerade nicht zeigen."],
	["Übersicht", "Overview", null],
	["Das Projekt", "The project", null],
	["Bauabschnitte", "Construction sections", "Bau-Abschnitte"],
	["Bautagebuch", "Construction diary", "Neues von der Baustelle"],
	["Bilder & Medien", "Pictures & media", "Bilder und Videos"],
	["Liniennetz 2020+", "Network 2020+", "Linien ab 2020"],
	["MVB-Netzausbau", "MVB network expansion", "Neue Strecken"],
	["2. Nord-Süd-Verbindung der Straßenbahn", "2nd north-south tram link", "Neue Straßenbahn von Nord nach Süd"],
	["Eines der größten Bauprojekte Magdeburgs – in acht Bauabschnitten.", "One of Magdeburg's largest construction projects – in eight sections.", "Das ist eine sehr große Baustelle in Magdeburg. Sie hat 8 Teile."],
	["neue Straßenbahnstrecke", "of new tram line", "neue Gleise"],
	["Menschen bekommen eine neue Anbindung", "people get a new connection", "Menschen haben dann eine Straßenbahn"],
	["Abschnitte gerade im Bau", "sections under construction", "Teile werden gerade gebaut"],
	["Alle Bauabschnitte", "All sections", "Alle Bau-Teile"],
	["Im Bau", "Under construction", "Wird gebaut"],
	["Fertiggestellt", "Completed", "Fertig"],
	["Neu im Bautagebuch", "New in the construction diary", "Neues von der Baustelle"],
	["Ganzes Bautagebuch", "Whole construction diary", "Alles von der Baustelle"],
	["Bereiche des Netzausbaus", "Sections of the network expansion", null],
	["Straßenbahn der MVB auf einer neuen Strecke", "MVB tram on a new line", null],
	["Im Bautagebuch suchen, z. B. Milchweg", "Search the construction diary, e.g. Milchweg", "Suchen, zum Beispiel: Milchweg"],
	["Im Bautagebuch suchen", "Search the construction diary", null],
	["Dazu gibt es keinen Eintrag.", "There is no entry for this.", "Dazu gibt es nichts."],
	["Älterer Eintrag", "Older entry", "Davor"],
	["Neuerer Eintrag", "Newer entry", "Danach"],
	["Fragen zur Baustelle?", "Questions about the construction site?", "Fragen zur Baustelle?"],
	["Aus dem Bautagebuch", "From the construction diary", "Von der Baustelle"],
	["Die Inhalte zum Netzausbau konnten gerade nicht geladen werden.", "The network expansion content could not be loaded right now.", "Wir können die Seite gerade nicht zeigen."],
	["Die 2. Nord-Süd-Verbindung für die Straßenbahn in Magdeburg ist eines der größten Bauprojekte der Landeshauptstadt Magdeburg und der Magdeburger Verkehrsbetriebe. In acht Bauabschnitten wird das Straßenbahnnetz um 13,5 Kilometer erweitert.",
		"The 2nd north-south tram link is one of the largest construction projects of the city of Magdeburg and Magdeburger Verkehrsbetriebe. In eight sections, the tram network is extended by 13.5 kilometres.",
		"Die MVB baut neue Gleise für die Straßenbahn. Die neuen Gleise sind 13,5 Kilometer lang. Es gibt 8 Bau-Teile."],
	["Mehr als 44.000 Menschen erhalten dadurch eine neue Anbindung an das Straßenbahnnetz. Erstmals werden die Stadtteile Reform, Neustädter Feld und Kannenstieg direkt mit der Straßenbahn erreichbar sein.",
		"More than 44,000 people will get a new connection to the tram network. For the first time, the districts of Reform, Neustädter Feld and Kannenstieg will be served directly by tram.",
		"Mehr als 44.000 Menschen können dann mit der Straßenbahn fahren. Zum Beispiel in Reform, Neustädter Feld und Kannenstieg."],

	// ---- Otto ----
	["OTTO", "OTTO", null],
	["Digitaler Assistent der MVB", "MVB's digital assistant", "Ich helfe Ihnen."],
	["OTTO, den digitalen Assistenten, öffnen", "Open OTTO, the digital assistant", "OTTO öffnen"],
	["OTTO – digitaler Assistent der MVB", "OTTO – MVB's digital assistant", null],
	["Neues Gespräch", "New conversation", "Neu anfangen"],
	["Frag OTTO …", "Ask OTTO …", "Ihre Frage an OTTO …"],
	["Nachricht an OTTO", "Message to OTTO", "Nachricht an OTTO"],
	["Senden", "Send", null],
	["Ja", "Yes", null],
	["Nein", "No", null],
	["Datenschutzerklärung", "Privacy policy", "Datenschutz"],

	// ---- Seitentitel (Teile vor „ – MVB“) ----
	["MVB – Magdeburger Verkehrsbetriebe", "MVB – Magdeburger Verkehrsbetriebe", null],
	["Alle Linien – MVB", "All lines – MVB", null]
];


/* ---------------------------------------------------------------------
   3. MUSTER FÜR TEXTE MIT ZAHLEN
   [Suchmuster, English, Einfache Sprache] – $1, $2 … setzen die Zahlen ein.
   --------------------------------------------------------------------- */
const TAGE_EN = { Mo: "Mon", Di: "Tue", Mi: "Wed", Do: "Thu", Fr: "Fri", Sa: "Sat", So: "Sun" };
const WOCHENTAGE = { Montag: "Monday", Dienstag: "Tuesday", Mittwoch: "Wednesday", Donnerstag: "Thursday", Freitag: "Friday", Samstag: "Saturday", Sonntag: "Sunday" };
const MONATE = { Januar: "January", Februar: "February", März: "March", April: "April", Mai: "May", Juni: "June", Juli: "July", August: "August", September: "September", Oktober: "October", November: "November", Dezember: "December" };

const MUSTER = [
	[/^in (\d+) Min\.$/, "in $1 min", "in $1 Minuten"],
	[/^(\d+) Min\.$/, "$1 min", "$1 Minuten"],
	[/^(\d+) Halte$/, "$1 stops", "$1 Haltestellen"],
	[/^(\d+) Halte · (\d+) Min\. · ([\d,]+) km$/, function (t, a, b, c) { return a + " stops · " + b + " min · " + c.replace(",", ".") + " km"; }, "$1 Haltestellen · $2 Minuten"],
	[/^([\d,]+) km$/, function (t, a) { return a.replace(",", ".") + " km"; }, null],
	[/^(\d+) barrierefrei$/, "$1 step-free", "$1 ohne Stufen"],
	[/^Früher \(-(\d+) Min\.\)$/, "Early (-$1 min)", "$1 Minuten zu früh"],
	[/^Leicht verspätet \(\+(\d+) Min\.\)$/, "Slightly late (+$1 min)", "$1 Minuten zu spät"],
	[/^Verspätet \(\+(\d+) Min\.\)$/, "Late (+$1 min)", "$1 Minuten zu spät"],
	[/^\+(\d+) Min\.$/, "+$1 min", "$1 Minuten zu spät"],
	[/^Bstg\. (\w+)$/, "Platform $1", "Steig $1"],
	[/^Straßenbahn (\w+)$/, "Tram $1", null],
	[/^Haltestelle (.+)$/, "Stop $1", null],
	[/^Partneragentur · (.+)$/, "Partner outlet · $1", "Verkaufs-Stelle · $1"],
	[/^Kundenzentrum · (.+)$/, "Customer centre · $1", "Kunden-Zentrum · $1"],
	[/^MVB-Häuschen · (.+)$/, "MVB kiosk · $1", null],
	[/^Von (\S+) · bis auf Weiteres$/, "From $1 · until further notice", "Ab $1"],
	[/^Von (\S+) bis (\S+)$/, "From $1 to $2", "Von $1 bis $2"],
	[/^(\d+) Ergebnisse?$/, "$1 results", "$1 Meldungen"],
	[/^Stand: gespeichert am (\S+)$/, "Saved on $1", "Stand: $1"],
	[/^MVB-Echtzeit · (\d+:\d+) Uhr$/, "MVB real-time · $1", "Live · $1 Uhr"],
	[/^(\d+) Fahrten an den (\d+) größten Haltestellen · Stand (\d+:\d+) Uhr$/, "$1 trips at the $2 busiest stops · as of $3", "$1 Fahrten · $3 Uhr"],
	[/^(\d+) offene Stellen und Ausbildungsplätze$/, "$1 vacancies and apprenticeships", "$1 freie Stellen"],
	[/^(\d+) \/ (\d+) Zeichen$/, "$1 / $2 characters", "$1 von $2 Zeichen"],
	[/^Quelle: (.+) · Stand (\S+)$/, "Source: $1 · as of $2", "Quelle: $1 · Stand $2"],
	[/^Was passiert gerade auf den Baustellen der 2\. Nord-Süd-Verbindung\? Hier steht es – mit Bildern und Videos\. (\d+) Einträge\.$/,
		"What is happening on the construction sites of the 2nd north-south link? Find out here – with pictures and videos. $1 entries.",
		"Was passiert auf der Baustelle? Das steht hier. Mit Bildern und Videos."],
	[/^Bautagebuch · (.+)$/, function (t, datum) { return "Construction diary · " + datumAufEnglisch(datum); }, "Baustelle · $1"],
	[/^(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag), (\d+)\. (\S+) (\d{4})$/, function (t) { return datumAufEnglisch(t); }, null],
	// Öffnungszeiten: „Mo – Fr: 09:00 – 17:00 Uhr“
	[/^((?:Mo|Di|Mi|Do|Fr|Sa|So)(?:[ ,–\-]+(?:Mo|Di|Mi|Do|Fr|Sa|So))*): (.+)$/, function (t, tage, zeiten) {
		return tage.replace(/Mo|Di|Mi|Do|Fr|Sa|So/g, function (tag) { return TAGE_EN[tag]; }) + ": " +
			zeiten.replace("rund um die Uhr", "24 hours").replace("geschlossen", "closed").replace(/ und /g, " and ").replace(/ Uhr$/, "");
	}, null],
	[/^(.+) \(Stellenangebot\)$/, "$1 (job offer)", "$1 (Arbeit)"],
	[/^(.+) \(Ausbildung\)$/, "$1 (apprenticeship)", null],
	[/^([\d,]+) € \/ Monat$/, "€$1 / month", "$1 € im Monat"],
	[/^kostenlos oder ([\d,]+) € \/ Monat$/, "free or €$1 / month", "gratis oder $1 € im Monat"]
];

// „Mittwoch, 18. November 2026“ → „Wednesday, 18 November 2026“
function datumAufEnglisch(text) {
	return String(text).replace(/(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)/, function (tag) { return WOCHENTAGE[tag]; })
		.replace(/(\d+)\. (Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)/, function (ganz, zahl, monat) { return zahl + " " + MONATE[monat]; });
}


/* ---------------------------------------------------------------------
   4. SEITE ÜBERSETZEN
   --------------------------------------------------------------------- */
// Wörterbuch einmal in zwei Nachschlage-Tabellen umbauen (schneller als jedes Mal suchen).
const NACHSCHLAGEN = { en: new Map(), einfach: new Map() };
WOERTERBUCH.forEach(function (zeile) {
	NACHSCHLAGEN.en.set(zeile[0], zeile[1]);
	if (zeile[2]) {
		NACHSCHLAGEN.einfach.set(zeile[0], zeile[2]);
	}
});

// Einen Text übersetzen. Unbekannt → unverändert zurück.
function uebersetzeText(text, sprache) {
	const ziel = sprache || aktuelleSprache();
	if (ziel === "de" || !text) {
		return text;
	}
	const sauber = String(text).replace(/\s+/g, " ").trim();
	if (NACHSCHLAGEN[ziel].has(sauber)) {
		return NACHSCHLAGEN[ziel].get(sauber);
	}
	for (const [muster, englisch, einfach] of MUSTER) {
		const ersatz = ziel === "en" ? englisch : einfach;
		if (ersatz && muster.test(sauber)) {
			return sauber.replace(muster, ersatz);
		}
	}
	return text;
}

// Diese Bereiche bleiben, wie sie sind (Inhalte, die ständig neu dazukommen).
const NICHT_UEBERSETZEN = ".uebernommener-text, .neuigkeit-titel, .stoerung-titel, .otto-verlauf, .netzausbau-beitrag h1, .bautagebuch-karte h3, [data-nicht-uebersetzen], script, style";

function uebersetzeBereich(wurzel) {
	const sprache = aktuelleSprache();
	if (sprache === "de" || !wurzel) {
		return;
	}
	// a) Alle Textstücke
	const wanderer = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
	const knoten = [];
	while (wanderer.nextNode()) {
		knoten.push(wanderer.currentNode);
	}
	knoten.forEach(function (textKnoten) {
		const alt = textKnoten.nodeValue;
		if (!alt.trim() || !textKnoten.parentElement || textKnoten.parentElement.closest(NICHT_UEBERSETZEN)) {
			return;
		}
		const neu = uebersetzeText(alt, sprache);
		if (neu !== alt) {
			// Leerzeichen am Anfang/Ende behalten (sonst kleben Wörter aneinander).
			textKnoten.nodeValue = alt.match(/^\s*/)[0] + neu + alt.match(/\s*$/)[0];
		}
	});
	// b) Beschriftungen in Attributen (Platzhalter, Bildschirmleser-Texte, Tooltips, Bildtexte)
	const elemente = wurzel.nodeType === 1 ? [wurzel].concat(Array.from(wurzel.querySelectorAll("[placeholder], [aria-label], [title], img[alt]"))) : [];
	elemente.forEach(function (element) {
		if (element.closest && element.closest(NICHT_UEBERSETZEN)) {
			return;
		}
		["placeholder", "aria-label", "title", "alt"].forEach(function (name) {
			const wert = element.getAttribute && element.getAttribute(name);
			if (wert) {
				const neu = uebersetzeText(wert, sprache);
				if (neu !== wert) {
					element.setAttribute(name, neu);
				}
			}
		});
	});
}

// Hinweis über übernommenen Texten: „Nur auf Deutsch“ / „Nicht in Einfacher Sprache“.
function setzeSprachhinweise() {
	const sprache = aktuelleSprache();
	if (sprache === "de") {
		return;
	}
	document.querySelectorAll(".uebernommener-text:not([data-sprachhinweis])").forEach(function (text) {
		if (!text.textContent.trim()) {
			return;
		}
		text.dataset.sprachhinweis = "ja";
		text.insertAdjacentHTML("beforebegin", '<p class="sprach-hinweis" data-nicht-uebersetzen>' + symbol("info") +
			(sprache === "en" ? "This text is only available in German." : "Dieser Text ist von der MVB. Er ist nicht in Einfacher Sprache.") + "</p>");
	});
}

// Seitentitel (Tab) übersetzen: „Bautagebuch – Netzausbau – MVB“ → jedes Stück zwischen den Strichen einzeln.
function uebersetzeTitel() {
	const neu = document.title.split(" – ").map(function (stueck) { return uebersetzeText(stueck); }).join(" – ");
	if (neu !== document.title) {
		document.title = neu;
	}
}

// Was der Beobachter melden soll: neue Elemente, geänderte Texte und geänderte Beschriftungen.
const BEOBACHTEN = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "aria-label", "title", "alt"] };

if (aktuelleSprache() !== "de") {
	document.addEventListener("DOMContentLoaded", function () {
		uebersetzeBereich(document.body);
		setzeSprachhinweise();
		uebersetzeTitel();
		// Alles, was später dazukommt, sofort mit übersetzen.
		// requestAnimationFrame sammelt viele kleine Änderungen und übersetzt sie in einem Rutsch.
		let wartend = new Set();
		let geplant = false;
		const beobachter = new MutationObserver(function (aenderungen) {
			aenderungen.forEach(function (aenderung) {
				if (aenderung.type === "characterData") {
					wartend.add(aenderung.target);
				}
				if (aenderung.type === "attributes") {
					wartend.add(aenderung.target);
				}
				aenderung.addedNodes.forEach(function (neu) { wartend.add(neu); });
			});
			if (!geplant) {
				geplant = true;
				requestAnimationFrame(function () {
					geplant = false;
					const liste = wartend;
					wartend = new Set();
					beobachter.disconnect();   // eigene Änderungen nicht wieder beobachten
					liste.forEach(function (neu) {
						if (neu.nodeType === 3 && neu.parentElement) {
							uebersetzeBereich(neu.parentElement);
						} else if (neu.nodeType === 1) {
							uebersetzeBereich(neu);
						}
					});
					setzeSprachhinweise();
					uebersetzeTitel();
					beobachter.observe(document.body, BEOBACHTEN);
				});
			}
		});
		beobachter.observe(document.body, BEOBACHTEN);
	});
}


/* ---------------------------------------------------------------------
   5. t() – ÜBERSETZEN IN JAVASCRIPT-DATEIEN
   t("Deutsch", "English", "Einfach") – passt zur gewählten Sprache.
   Fehlt die Einfache Fassung, wird der deutsche Text genommen.
   --------------------------------------------------------------------- */
function t(deutsch, englisch, einfach) {
	const sprache = aktuelleSprache();
	if (sprache === "en") {
		return englisch || uebersetzeText(deutsch, "en");
	}
	if (sprache === "einfach") {
		return einfach || uebersetzeText(deutsch, "einfach");
	}
	return deutsch;
}
