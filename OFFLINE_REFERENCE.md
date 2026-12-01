# Offline-Merkblätter

Feature 7 exports reference descriptions as a standalone UTF-8 HTML document. Each site detail on the list and map has **Offline-Merkblatt speichern**. The document includes the seven stored description sections, coordinates and heights (including both Schwengimatt positions), stored access/landing/return fields, source links and source/snapshot dates. It preserves the dataset-wide conflict register verbatim in a native expandable appendix, explicitly labelled as the entire register with its original assignments and decision texts.

The exported document uses inline styles and no scripts, fonts, images, runtime imports or map resources. A restrictive Content Security Policy blocks resource loading and scripts. All plain data is HTML-escaped; external source links require valid HTTPS URLs without credentials or control characters. Personal notes, favourite flags, browser storage and unlisted data fields are never read or exported. Canonical JSON is unchanged, SHA-256 `68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a`.

The snapshot is the export time, not a fresh source review. Stored review dates and dataset dates keep their own labels; missing facts say **Nicht hinterlegt**. The HTML explains that weather, airspace, rules, operations and return arrangements require current checks. It stores no tiles, service worker or backend and makes no claim that the website is available offline.

## Integration API

`js/offline-reference.js` is independent of the application modules:

- `buildOfflineReference(data, siteIds, {snapshotDate})` returns HTML for one or several canonical integer site IDs. It retains selection order, removes duplicate IDs and rejects empty/unknown/malformed selections. `snapshotDate` defaults to the current time; tests may supply a fixed date.
- `downloadOfflineReference(data, siteIds, options)` creates a Blob download. It returns `download-started` with a safe filename, or `open-reference` with a temporary Blob URL when the anchor download attribute is unsupported. The latter can be opened and saved using the browser. Download URLs are revoked after one minute; fallback URLs after five minutes. Optional browser API dependencies in `options` support unit testing.
- `offlineReferenceActionHTML(siteId, siteName)` supplies the German action, site-specific accessible name, explanation, live status and hidden fallback link.
- `bindOfflineReferences(root, getData)` delegates clicks so filtering, reopening and variant selection need no repeated event registration. It announces download initiation and asks the user to verify the actual saved file; it cannot confirm that a user kept a download. Unsupported downloads reveal the open-and-save link. Missing Blob URL APIs and blocked downloads produce an accessible error.

Hooks are two lines in each of `js/common.js`, `js/index.js` and `js/map.js`. Future selection or favourites controls can pass an array of IDs to the same export API without accessing or including personal notes. The existing browser test harness only adds module routing. Map provider URLs, layers, no-grouping behaviour, fan zoom threshold and launch-wind filtering are unchanged.

## Verification

- `npm test`: existing regressions and the new offline unit file pass. `node tests/offline-reference.test.js` reports the eight named offline cases: unchanged data/variants, self-contained output/dates, escaping/safe URLs, privacy/missing facts, selection validation, Blob download lifecycle, unsupported/blocked downloads and accessible error status.
- `node tests/offline-reference-browser.mjs`: 22 actual Chromium checks, including a mobile download saved and read back from disk, a map variant download, filter rerendering, standalone rendering from the downloaded bytes while the browser is offline, exact stored access text/coordinates, zero HTTP(S) requests, hostile text escaping, unsupported download fallback popup and missing Blob API status. Playwright/Chromium paths can be overridden with `PLAYWRIGHT_MODULE`/`CHROMIUM_PATH`. The local acceptance server uses port 8774. This managed environment requires local network permission for the server.
- Actual browser results and hashes are recorded in `docs/offline-reference-verification.json`.

**Environment limitation:** managed Chromium rejects direct `file://` navigation with `ERR_BLOCKED_BY_ADMINISTRATOR`. The acceptance test does not bypass that policy. It verifies actual downloaded bytes rendered in an allowed in-memory HTML document with the browser network disabled. Opening the saved HTML directly from a local file remains unverified here and must be checked in an unrestricted browser before claiming native-file acceptance. The product asks users to open their saved file without a connection themselves. Mobile OS save/share behaviour and other browser engines are not covered by Chromium acceptance.
