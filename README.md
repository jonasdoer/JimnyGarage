# Jimny Garage 1.4

**Werkstatt** · Auf der Startseite oder unter Mehr öffnen. Im Fehlerprotokoll Symptome, Messwerte, Fehlercodes und Anhänge erfassen. Unter Planung einen Fehler auswählen und Produkte, Werkzeug, Priorität und Termin ergänzen. Das Häkchen für die Einkaufsliste markiert die Produkte beim Speichern. „Nach dem Speichern ins Serviceheft übernehmen“ öffnet einen Entwurf. Erst das Speichern des Serviceeintrags verbucht tatsächliche Kosten und schließt die verknüpften Vorgänge ab. Fotos, PDF und Videos (MP4, MOV, WebM) bleiben in der Fahrzeugakte. Ob ein Video abspielbar ist, hängt vom Gerät und Codec ab.

**Handbuch und Betriebsstoffe** · Eigene Anleitungen, Herstellerangaben mit Quelle, Weblinks, vorhandene Dokumente, Zeichnungen und Teile zuordnen. Das Handbuch zeigt auch vorhandene Werkstattunterlagen. Technische Werte werden selbst gepflegt. Unter Betriebsstoffe zeigt die App letzte Wechsel und Fälligkeiten aus dem Wartungsplan. Bei mehreren Flüssigkeiten im selben Service den Einsatzbereich pro Produkt wählen.

**Zustand & Rost** · Fahrzeugstelle aussuchen oder bei einem neuen Eintrag selbst benennen. Zwei Aufnahmen derselben Stelle können unabhängig nach Datum ausgewählt und zum Vergrößern geöffnet werden.

**Garage durchsuchen** · Die lokale Suche findet unter anderem Produkte, Fehlercodes, Zeichnungspositionen, Werkstattdaten, Rechnungen, erfasste Belegtexte und bereits ausgelesenen PDF-Text. Bilder ohne Text werden über Namen, Zuordnung und Notizen gefunden.

**Tanken und Statistiken** · Strecke zwischen Tankstopps, bis zu fünf abgeschlossene Volltankabschnitte, nach Strecke gewichtete Saisonwerte, bezahlte Dieselpreise und Stationsvergleich. Die Jahreshochrechnung verwendet die Ausgaben nach der ersten Tankfüllung bis zur letzten bei mindestens 30 Tagen Abstand. Für den Servicevergleich werden je bis zu fünf vollständige Abschnitte vor und nach dem ausgewählten Service verwendet. Der Abschnitt über die Reparatur hinweg bleibt unberücksichtigt.

Vor dem Abgleich auf allen Geräten aktualisieren. Frühere Sicherungen werden beim Laden ergänzt. Für eine vollständige Sicherung inklusive Medien den JSON-Export nutzen. Große Videos erhöhen Speicherbedarf und Übertragungsdauer.

## Neu in Version 1.3

**Teile & Betriebsstoffe** · Unter Teile ein Produkt mit Stückpreis oder Gebindegröße und Preis erfassen. OEM- und Artikelnummer sind optional. Für Betriebsstoffe berechnet die App den Literpreis aus dem Gebinde. Beim Eintragen einer Wartung lassen sich Produkte suchen oder direkt anlegen. Ein Produktfoto wird als Anhang in der Fahrzeugakte abgelegt.

**Wartungen wiederverwenden** · Service → Vorlagen → Neue Vorlage. Arbeiten aus dem Wartungsplan auswählen und Material mit Menge und Einzelpreis hinzufügen. Eine Vorlage verändert weder Kosten noch Fälligkeiten. Die Vorlage antippen, um eine Wartung zu erfassen. Über den Stift lässt sich die Vorlage ändern. Im Serviceheft gibt es auch „Als Vorlage speichern“ und „Wartung wiederholen“. Für eine Wiederholung werden die gespeicherten Materialien und Preise vorgeschlagen. Kilometerstand, Rechnung, Gesamtbetrag und Arbeitskosten werden neu erfasst. Ältere Verknüpfungen enthalten keine historischen Mengen oder Einzelpreise.

**Kosten** · Jede Position wird auf Cent gerundet. Nur bekannte Beträge fließen in die Summe ein. Eine Materialpauschale ersetzt diese Summe, ein Gesamtbetrag hat Vorrang. Beim Speichern bleiben Produktangaben und Einzelpreise am Serviceeintrag erhalten. Vor Synchronisation auf allen Geräten die neue Version laden.

**Tankbuch übernehmen** · Unter Tanken → CSV importieren den semikolongetrennten Export auswählen, Vorschau prüfen und bestätigen. Die Datei bleibt privat. Bei einem Diesel-Fahrzeug lassen sich als Benzin markierte Zeilen optional gemeinsam korrigieren. Gleiche Kilometerstände, bereits importierte IDs und passende Kraftstoffkosten werden übersprungen. Vorhandene Daten bleiben erhalten. Belegbilder sind in diesem CSV-Format nicht enthalten. Bei aktivierter Synchronisierung nur auf einem Gerät importieren.

**Neu für iPhone und PC** · [Google Drive einrichten und vorhandene Daten übernehmen](SYNC.md). Der Abgleich ist bis zur ausdrücklichen Aktivierung ausgeschaltet.

Deutsches Fahrzeugtagebuch als statische Progressive Web App für den Suzuki Jimny JB53 1.5 DDiS. Im lokalen Betrieb läuft die Anwendung ohne Konto und ohne Scriptable. Alle Laufzeitbibliotheken und die deutsche Texterkennung sind enthalten. Für die Benutzung ist kein Build nötig.

**Dieser Ordner ist für das Hosting vorgesehen.** Privates ZIP, Einzeldatei-Vorschau, Originalbilder, Backups und eigene Dokumente gehören außerhalb des Repositories. Das stilisierte Fahrzeugsymbol ist Teil des Designs und wird beim Hosting öffentlich sichtbar. Das Modellprofil ist allgemein, das Feld für die FIN bleibt bis zur Einrichtung leer.

## Auf dem Windows-PC ausprobieren

1. Entpacke das Projekt. Für die separate HTML-Vorschau genügt ein Doppelklick in Edge oder Chrome. Sie nutzt einen eigenen Speicher. Auf dem iPhone kann die Dateivorschau JavaScript blockieren.
2. Für den vollständigen PWA-Test öffne im Ordner mit index.html ein Terminal. Mit installiertem Python 3 starte `py -m http.server 8080 --bind 127.0.0.1`. Unter Linux und macOS verwende `python3` anstelle von `py`.
3. Öffne [die lokale App](http://127.0.0.1:8080/) und warte unter **Mehr** auf „Offline verfügbar“. Diese Adresse funktioniert nur auf dem PC. Das direkte Öffnen von index.html als Datei erlaubt keinen regulären Service Worker.
4. Über „Deinen Jimny einrichten“ lässt sich das persönliche ZIP als Datei auswählen. Es wird im Browser verarbeitet. Die Erstinstallation vom Homescreen muss separat eingerichtet werden.

## Erst nach eigener Freigabe über GitHub Pages bereitstellen

1. Erstelle auf GitHub ein eigenes Repository, etwa `jimny-garage`. Prüfe vorab, welche Sichtbarkeit dein Tarif für Pages zulässt. Ein öffentliches Repository macht den Quellcode für alle sichtbar.
2. Öffne „Add file“ und „Upload files“. Ziehe **den Inhalt des entpackten Projektordners** hinein. index.html, manifest.webmanifest und service-worker.js müssen direkt auf der obersten Ebene liegen. Die Ordner js, css, libraries und assets müssen unverändert danebenliegen. Bei einer leeren Seite im Repository kannst du „uploading an existing file“ wählen.
3. Überprüfe die Dateiliste auf persönliche Inhalte. Übernimm die Dateien mit „Commit changes“ in main. Es ist kein npm-Installationsschritt erforderlich.
4. Öffne **Settings → Pages → Build and deployment**. Wähle **Deploy from a branch**, dann **main** und **/(root)**. Speichere. Der Upload in ein bereits aktiviertes Pages-Repository löst eine neue Veröffentlichung aus.
5. Öffne die angezeigte HTTPS-Adresse mit abschließendem Schrägstrich, etwa `https://DEIN-NAME.github.io/jimny-garage/`. Das allgemeine Profil zeigt zunächst das Icon. Besuche die App in einem normalen Browserfenster. „Offline verfügbar“ unter Mehr bestätigt die abgeschlossene Installation. Das Onlineangebot von PartSouq braucht weiterhin eine Internetverbindung.

[Anleitung von GitHub](https://docs.github.com/de/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Auf iPhone und iPad installieren

1. Öffne die HTTPS-Adresse in Safari. Gehe auf „Teilen“, je nach Layout über die Taste „Mehr“.
2. Tippe auf „Zu Home-Bildschirm hinzufügen“. Falls der Punkt fehlt, wähle „Aktionen bearbeiten“. Aktiviere „Als Web-App öffnen“, falls angezeigt. Bestätige mit „Hinzufügen“.
3. Starte die App **über das neue Symbol**, während du noch online bist. Warte unter Mehr auf „Offline verfügbar“. Erst jetzt deine Daten importieren. Safari und die installierte App können getrennte Speicher verwenden.
4. Speichere das persönliche ZIP in „Dateien“. Wähle in der Garage **Deinen Jimny einrichten** oder **Mehr → Daten und Sicherung → Privatpaket ergänzen**. Wähle das ZIP selbst, ohne es zu entpacken. Tippe anschließend in der Garage auf den Kilometerstand, um den tatsächlichen Stand zu ergänzen.
5. Bei vorhandenem Scriptable- oder HTML-Backup zunächst das Privatpaket und anschließend unter **Backup laden** die frühere JSON-Datei wählen. Der Altimport ersetzt die Aufzeichnungen einschließlich aktueller Notizen und Termine. Das Fahrzeugprofil, die Zeichnungen und App-Einstellungen bleiben erhalten. Lege vor einem Import in eine bereits genutzte App eine Sicherung an.
6. Schließe die App nach erfolgreicher Einrichtung, aktiviere den Flugmodus und öffne sie erneut. Teste eine Zeichnung und einen Beleg aus „Fotos“. Erlaube die Kamera erst beim Scannen. Das konkrete Auswahlmenü hängt vom Gerät ab.

[Apple-Anleitung zur Web-App](https://support.apple.com/de-de/guide/iphone/iphea86e5236/ios)

## Bedienung

- **Garage** öffnet über den Fahrzeugnamen das Profil. Der Hauptwert ist das Maximum aus Startwert, manuellen Ablesungen sowie erfassten Kilometerständen. Unter Mehr lassen sich Ablesungen korrigieren. Für falsche Werte in Tankbuch, Teileliste oder Serviceheft den verursachenden Eintrag ändern.
- **Tanken** speichert das vom System übergebene Originalbild. Den Bon flach, vollständig und bei diffusem Licht aufnehmen. Alle OCR-Vorschläge bleiben bis zur Prüfung markiert. Fehlende Angaben bleiben leer, zwei Zahlen erlauben die Berechnung der dritten. Der bezahlte Betrag ist nach Rabatt. Im Feld „Rabatt“ den absoluten Abzug in Euro eintragen. Das Kontrollfoto lässt sich vergrößern. Bei Problemen Belegtext aus Fotos einfügen oder manuell erfassen.
- **Verbrauch** wird von Volltankung zu Volltankung gemessen. Die erste Füllmenge ist der Ausgangspunkt, alle folgenden Teilmengen und die nächste Volltankung zählen. Der Gesamtdurchschnitt ist streckengewichtet. Unvollständige Abschnitte zählen zu den Käufen. Bei mehreren Kraftstoffsorten führt die App ein gemeinsames Tankbuch für dieses Dieselfahrzeug. Der effektive Dieselpreis entspricht den Ausgaben geteilt durch die Liter. Die Reichweite gilt für einen vollen Tank mit dem im Fahrzeugprofil einstellbaren Volumen. Kilometerwerte werden dem Ablesetag, Abschnitte dem Ende zugeordnet. Eine Auswertung nach Zeiträumen kann bei seltenen Ablesungen deshalb sprunghaft wirken.
- **Service** zeigt die nächste Frist nach Zeit und Strecke. Tippe auf eine Position und dann „Durchgeführt“ oder wähle in einem neuen Eintrag alle betroffenen Arbeiten aus. Das Datum der letzten erledigten Arbeit und deren km-Stand sind die Basis. Einmalige Vorgaben haben Vorrang in der jeweiligen Einheit und werden bei einer neuen Durchführung entfernt. Ein verknüpfter Auftrag darf mehrere Positionen und Teile enthalten. Bei freien Titeln die Zuordnung prüfen. Für eine einmalige HU die Vorgabe im Eintrag Hauptuntersuchung nutzen.
- Die Warnschwellen in den Einstellungen sind Voreinstellungen der App. Gelb gilt bei höchstens 30 Tagen oder 1.000 km Rest, Rot ab Fälligkeit. Grau bezeichnet fehlende Historie oder eine offene Vorgabe. Ein unbekannter Stand ist kein Nachweis einer erfolgten Wartung.
- **Teile** enthält eine private Merkliste und Originalzeichnungen. Suche nach Nummern auch ohne Bindestrich. Der Suchindex der fotografierten Tabellen ist maschinell gelesen und kann Fehler enthalten. Kontrolliere die Originaltabelle und die Ausstattungsvariante. Namen aus den Zeichnungen sind teilweise englisch. Über „Position verknüpfen“ eine Nummer im Bild antippen und die belegte Teilenummer eintragen. Für mehrere Listen das Auswahlfeld über der Zeichnung nutzen. Der Onlineaufruf öffnet PartSouq nur nach Bestätigung und kann dabei die FIN übermitteln.
- **Kosten** übernimmt Tankbuch und Service genau einmal. Ein Gesamtbetrag hat Vorrang vor den Einzelkosten für Arbeit und Material. Stunden haben keinen automatisch angenommenen Preis. Angebote und Stückpreise im Katalog werden nicht automatisch gebucht. Fehlende Beträge zählen nicht zur Summe. Ähnliche manuelle Buchungen lösen eine Rückfrage aus. Kilometerkosten setzen eine erfasste Fahrstrecke voraus.
- **Akte** zeigt Belege, Fotos und PDFs. Durchsucht werden Titel, Ordner, Notizen, erfasste Belegtexte und die extrahierbare Textebene direkt importierter PDFs bis etwa 500.000 Zeichen. Für reine Scans gibt es keine allgemeine Volltext-OCR. HEIC und HEIF werden gespeichert, die Anzeige hängt vom Browser ab. Bei Problemen das Original speichern oder JPEG verwenden. Beim Entfernen eines Vorgangs bleiben Anlagen in der Akte, bis sie einzeln gelöscht werden.
- **Erinnerungen** werden beim Öffnen, bei Rückkehr in die App und nach Änderungen ausgewertet. Für externe Benachrichtigungen den gespeicherten Termin oder die Wartungsposition mit Datum öffnen, ICS exportieren und in einen Kalender importieren. Bei Bedarf die Datei am Mac in Kalender importieren oder über eine auf dem Gerät unterstützte Kalender-App öffnen. Erinnerungszeit im Kalender prüfen. Ein später geänderter Termin erfordert eine Aktualisierung im Kalender. Bei geschlossener PWA ist kein eigener Push-Dienst aktiv.
- **Statistiken** filtern nach Monat, Jahr und Zeitraum. Wähle den Diagrammtyp, tippe Datenpunkte an und nutze bei vielen Werten die seitliche Bewegung im Diagramm. In der Kostenübersicht filtert eine Kategorie unter dem Ring die Buchungen.

## Sicherung, Gerätewechsel und Updates

1. In der laufenden App **Mehr → Daten und Sicherung → JSON sichern**. Prüfe, dass die Datei tatsächlich gespeichert wurde. Sie enthält alle Anhänge als Base64 einschließlich des privaten Katalogs und ist unverschlüsselt. Bewahre mindestens zwei Generationen getrennt vom Browser auf. Ein Downloadstart bestätigt noch keine gespeicherte Datei.
2. Eine lokale Sicherung vor jeder Änderung exportieren. Bei einem Wechsel auf einen anderen PC, eine andere URL oder ein neues iPhone nach dem Start der neuen App **Backup laden** wählen. Prüfe die Zusammenfassung und bestätige das Ersetzen. Bestehende Daten werden nicht zusammengeführt. CSV, Excel und das PDF sind Auswertungen und keine vollständigen Sicherungen.
3. Ein fertig geliefertes Update im selben Repository unter demselben Pfad einspielen. Bei eigener Codeänderung vorher im Projektordner `py tools/cache-aktualisieren.py` ausführen. Es aktualisiert die Dateiliste und die Versionskennung im Service Worker. Die erste Lieferung ist bereits vorbereitet.
4. In der App unter **Mehr → Daten und Sicherung → Auf Updates prüfen** online prüfen. Nach Abschluss des Downloads alle Fenster dieser App schließen, auch in Safari. Erneut öffnen und die Daten kontrollieren. Die App löscht bei einem Update nur alte Programm-Caches ihres eigenen Pfads. IndexedDB bleibt separat erhalten. Gespeicherte Einträge, Anlagen und Einstellungen liegen nicht im Code.
5. Website-Daten und das Homescreen-Symbol für ein Update stehen lassen. Bei einer leeren Ansicht zuerst Adresse, Browser und Start über das gewohnte Symbol kontrollieren. Bei Bedarf über die Sicherung wiederherstellen. Das Backup ist wichtig, weil Browser unter Speicherdruck lokale Daten entfernen können. „Beständigen Speicher anfragen“ ist nur bei verfügbarer Browserfunktion sichtbar und die Zusage hängt vom Browser ab.

Optional lässt sich die Garage über ein eigenes Google Apps Script abgleichen. Bitte die Hinweise in [SYNC.md](SYNC.md) beachten. Ein GitHub-Pages-Aufruf übermittelt dem Hoster übliche HTTP-Anfragedaten. Die App lädt deine lokalen Einträge nicht auf GitHub hoch. Projekte unter demselben Web-Ursprung teilen sich die Sicherheitsgrenze des Browsers. Für sensible Dokumente möglichst eine eigene vertrauenswürdige Domain verwenden und auf derselben Domain keine fremden Apps betreiben.

[WebKit zur Speicherung und Löschung von Websitedaten](https://webkit.org/blog/14403/updates-to-storage-policy/)

## Quellen und Grenzen

Die vorliegenden älteren App-Varianten liefern das Datenmodell für den Import. Im persönlichen Paket liegen die historischen Angaben aus dem Auftrag, der persönliche Kataloglink, das Titelbild sowie 120 Zeichnungen mit 249 abweichenden weiteren Bilddateien aus dem bereitgestellten Archiv. Die Zeichnungen können Varianten enthalten. 19 Positionen in drei Zeichnungen sind direkt hinterlegt. Eine bekannte, noch zu prüfende OEM-Nummer ist entsprechend markiert. Alte Wartungsrechnungen, HU-Frist oder zusätzlich erledigte Arbeiten ohne eindeutigen Nachweis wurden nicht vorausgesetzt.

Die ursprüngliche Wartungstabelle war nicht als überprüfbares Dokument verfügbar. Grundlage der allgemeinen Intervalle ist der [Suzuki-Werkstatthandbuch-Nachtrag 99501-81A20-01E](https://jdmfsm.info/Auto/Japan/Suzuki/Jimny/2006%20Jimny%20SN413%20SN415D%20Supplementary%20Service%20Manual%20%2899501-81A20-01E%29.pdf), Vorwort und Abschnitte 0B-3 bis 0B-5, K9K, normale Bedingungen, Schaltgetriebe. Die Quelle unterscheidet Inspektion und Wechsel. Die Erstwartung ist kein wiederkehrender Wechsel. Ungeklärte Intervalle beispielsweise für Wasserpumpe, Batterie, Innenraumfilter und Korrosionsschutz bleiben offen. Eventuell abweichende fahrzeugspezifische Vorgaben und den tatsächlichen Stand im eigenen Serviceheft prüfen. Als veränderbarer Richtwert für die Reichweite sind [40 Liter für den 86-PS-DDiS](https://www.largus.fr/fiche-technique/Suzuki/Jimny/I/2007/SUV%2B3%2BPortes/15%2BDDiS%2BSerie%2BSpeciale-890522.html) vorbelegt.

## Programmstruktur und Tests

Die Module in js trennen Darstellung, Fachlogik, OCR, Dokumente, Katalog, Exporte und IndexedDB. Aktualisierungen erfolgen über eine gemeinsame Transaktion für Nutzdaten und Anlagen. Das Versionsfeld des JSON-Backups ist unabhängig von der Service-Worker-Version. Ändert sich das Datenformat in einer Folgeversion, muss die zugehörige Migration ältere Versionen lesen können.

- Für die reproduzierbaren Fachtests reicht Node.js 22 oder neuer. Im entpackten Projekt `node --test tests/*.test.js` aufrufen. Die Tests schreiben keine Nutzerdaten.
- Im Entwicklungsdurchlauf der Basisversion in Chromium und Playwright-WebKit geprüft wurden Profildatei, Offline-Neustart, synthetischer deutschsprachiger Bon, Teilbetankung, Wartung, Bildanhang, Teileposition, PDF-Vorschau, Exporte, JSON-Wiederherstellung und Seitenbreiten von 320 bis 1.440 CSS-Pixeln. WebKit lief unter Linux mit mobiler Emulation. Die Tests verwendeten eine getrennte Datenbank. Die Bilder und Werte der Testbons sind nicht in der produktiven Datenbank enthalten.
- Zusätzlich in Chromium geprüft wurden die Einzeldatei mit OCR und Neuladen, alte JSON-Formate anhand nachgebildeter Sicherungen, ein fehlender Anhang und ein Service-Worker-Wechsel ohne Verlust der Daten oder der Anlage.
- Auf echten Geräten offen sind Kameraverhalten, HEIC, Fotos-App, Safari-Installation, Home-Bildschirm, Sicherheitsabstände, Speichergrenzen großer Backups, ICS-Import sowie ein realer Tankbeleg. GitHub Pages wurde nicht aktiviert. Eine Browser-Vorschau im Chat kann Skripte und Downloads sperren.
- Drittkomponenten liegen lokal in libraries. Verwendet werden Tesseract.js 6.0.1, tesseract.js-core 6.0.0, deutsche LSTM-Daten über @tesseract.js-data/deu 1.0.0, fflate 0.8.4, jsPDF 4.2.1, PDF.js 4.10.38 und Lucide 0.468.0. Lizenzen liegen in libraries/licenses und assets/fonts. Die Benutzeroberfläche verwendet die Systemschrift.
