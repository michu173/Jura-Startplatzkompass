# Weather and airspace briefing destinations

Link verification date: **2026-12-01 (UTC)**. This date records public destination verification only. It is not a review date for any site, weather forecast, airspace status, launch permission, or stored club source. No live data is fetched by the application.

Verified using the available web search/open tool against the public primary-source pages. Pages may render their interactive content with JavaScript. No authenticated briefing was run, no account created, and no current conditions or flight clearance were assessed.

| Destination shipped | Primary-source evidence observed | Scope and access limits |
| --- | --- | --- |
| [MeteoSchweiz](https://www.meteoschweiz.admin.ch/) | Public page opened successfully with title `Startseite - MeteoSchweiz`; search also returned the official homepage. The tool exposes only the navigation shell. | General Swiss weather entry; no station or local forecast preselected. Interactive weather content was not verified by the text tool. |
| [skybriefing weather](https://www.skybriefing.com/de/services/weather-briefing) | Opened German page `Wetter Briefing`. Its product description names MeteoSchweiz as weather supplier and says access follows registration. The listed products include observations, forecasts and warnings, including the Swiss gliding forecast. | Public product overview, not a live forecast. Briefing access requires registration; terms and availability must be checked with the provider. |
| [skyguide DABS](https://www.skybriefing.com/de/dabs) | Opened page `DABS (CH)`, copyright skyguide. Description explains that the chart supplements NOTAM and explicitly points to NOTAM for details. The DABS application requires JavaScript. | Swiss overview, no site-specific airspace assessment or fixed-date PDF. User chooses and checks date, version and validity at the provider. |
| [skyguide NOTAM](https://www.skybriefing.com/de/services/notam-briefing) | Opened German page `NOTAM Briefing`; product description names skyguide AIM Services Switzerland, a worldwide NOTAM database and area/route/airport briefings. | Public product overview. No NOTAM content embedded; provider controls briefing access and geographic selection. |

The weather and NOTAM product pages were also reached through actual `Read more` links on the [skybriefing homepage](https://www.skybriefing.com/); the German paths above were opened separately and confirmed. The [SHV airspace overview](https://www.shv-fsvl.ch/fluggebiete-sicherheit/fluggebiete/luftraum/) independently links to DABS and skybriefing. It is research corroboration, not an extra runtime link or a source for inferred legal requirements.

Candidate MeteoSchweiz subpaths `/service-und-publikationen/service/flugwetter.html` and `/wetter/messwerte.html` could not be opened by the tool and are **not shipped**. No station URL, coordinate query or undocumented deep-link format is inferred. Network denials were not bypassed.

## Stored original site sources

The adjacent Datenstand und Quellen section keeps the stored source link. Those records were not revalidated externally for this feature. The briefing links are general official destinations for checking current information directly with their providers.

Canonical data SHA-256: `68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a`.

## Integration and verification

`js/briefing-links.js` exports `briefingLinksHTML()`, an immutable destination list, and the explicit link-verification date. `common.js` calls it once from the shared `detailHTML`, covering the compass and map, including variants and map fallback. The map position link remains separate. Both HTML pages load `css/briefing-links.css`.

Source freshness, unresolved evidence and per-site review metadata belong to the separate source-context feature. The briefings component does not infer or change them. It uses no backend, key, API request, embedded external frame, service worker or new dependency. Existing runtime map providers and marker/wind modules are untouched.

Verification runs with the Node regression suite and `node tests/briefing-browser-check.cjs`. The browser runner serves real files through Playwright request fulfillment and deliberately aborts external requests. It checks the four destinations, site source placement, access by keyboard, responsive compass and map details, and the absence of implicit data requests. Tests use Chromium, including the map fallback, with no native-device claim.
