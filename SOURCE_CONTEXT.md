# Datenstand und offene Quellenfragen

Feature 5 zeigt gespeicherte Aktualitäts- und Quellenangaben oben in den Startplatzdetails auf Liste und Karte. Zwei ausdrücklich offene Sachfragen erhalten bereits auf der geschlossenen Listenkarte einen Hinweis. Die Anwendung führt keine neue Quellenprüfung und keine Live-Prüfung von Betrieb, Wetter oder Luftraum durch.

## Bedeutung der Daten

- `last_updated` des Datensatzes: 13.10.2026. Dies ist der gespeicherte Datenstand, kein Prüfdatum der verlinkten Websites.
- `Prüfdatum` des einzelnen Eintrags: im aktuellen Datensatz jeweils 12.10.2026. Diese vorhandenen Werte werden angezeigt; fehlende Werte werden als «nicht hinterlegt» ausgegeben.
- `last_reconciliation`, `aggregation_datum`, `last_checked` und `version` sind unter «Quellenherkunft und Prüfgrenzen» lesbar. Datumsangaben werden nicht aus dem Tagesdatum oder dem Dateiladedatum erzeugt.
- Die vorhandenen `club_reference`-/`Quellenlink`-Adressen werden dedupliziert angezeigt; `paraglidingmap_reference` wird ausdrücklich als regionaler Quellenkontext gekennzeichnet. Die Anwendung prüft diese Links beim Anzeigen nicht auf Aktualität.

Unverändert offene `comparison_issues` werden anhand des exakten Startplatznamens zugeordnet: Tannmatt Ost (Windsektor) und Niederwiler Stierenberg Nord (Status). Originale Quellenbeschreibung und bisheriger Klärungshinweis bleiben sichtbar und als weiterhin offen beschriftet. Insbesondere wird der Nordstatus nicht dem separaten Balm-Eintrag zugeschrieben.

Bekannte Nachweislücken aus DATA_SOURCES.md werden beim passenden Eintrag erklärt: der fremde Obere-Wengi-Klärungstext bei Schwengimatt, die wiederholte Windsektor-Entscheidung bei Chasseral Süd, Tannmatt Osts widersprüchliche SHV-Zuordnung, die nicht einzeln vermessenen Falaise-Höhen und die nutzerseitige Höhenangabe bei Les Roches d’Orvin. Gespeicherte SHV-Konflikthinweise und die allgemeine fehlende Feld-zu-Originalbeleg-Zuordnung sind einsehbar. Kein Konflikt wird damit aufgelöst.

## Integration

`js/source-context.js` enthält die reine Darstellung, `source-context.css` deren Gestaltung. `sourceContextHTML(site, data)` nutzt das vollständige geladene JSON; `sourceStatusHTML(site, data)` rendert ausschliesslich die ausdrücklich offenen Sachfragen als Kartenhinweis. Der gemeinsame Renderer akzeptiert optional `detailHTML(site, point, compact, data)`. Liste und Karte übergeben ihre bereits geladene Datenbank. Andere Aufrufer ohne Datensatz erhalten keine erfundene globale Aktualitätsangabe.

Die kanonische JSON-Datei bleibt bytegleich mit SHA-256 `68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a`. Kartenanbieter, Marker, IDs, Varianten und Filter wurden nicht verändert. Die geänderten Einstiegsmodule und der gemeinsame Import verwenden die Cachekennung `20261201-1`.

## Prüfung

`npm test` besteht. Zusätzlich wurden alle 33 benannten Regressionen explizit mit `node --experimental-vm-modules --test --test-isolation=none tests/*.test.js` ausgeführt. Sechs neue Tests schützen gespeicherte Datumsangaben und fehlende Metadaten, exakte Zuordnung der offenen Fragen, bekannte Auditlücken, sichere Quellenlinks, Detailintegration und tatsächliche Kartenauswahl gegen die DOM-/MapLibre-Doubles.

`python3 tests/source-context.browser.py http://127.0.0.1:8872` besteht in echtem headless Chromium bei 390, 768 und 1440 Pixeln. Je Grösse wurden Listenkarte und Kartendetail geprüft, einschliesslich Datums-/Warntexten, Tastaturbedienung der verschachtelten Quellenherkunft, Quellenlinks und horizontalem Überlauf. Die Kartendetailprüfung blockiert absichtlich externe CDN-Anfragen und bestätigt die verfügbare Quellenanzeige im Karten-Fallback. Eine 390-Pixel-Ansicht wurde zusätzlich visuell geprüft.

Dies ist keine erneute fliegerische Datenerhebung, kein vollständiger Live-WebGL-Abnahmelauf und keine native iPhone-/Safari- oder Windows-Edge-Abnahme. Die beiden offenen Betrieb-/Windfragen und die dokumentierten Beleglücken bleiben offen.
