# Favoriten und persönliche Notizen

Feature 4 adds device-local favourite entries and personal notes to both the compass and map. “Meine Angaben” is visually separate from the reference descriptions and explicitly identifies notes as personal, unverified content. A note belongs to the entry ID, so both Schwengimatt launch positions share the same note/favourite. Notes are saved explicitly, edited in a textarea, and individually deletable. Unsubmitted edits are held in a per-entry session draft map and visibly marked “Ungespeicherte Änderung.” They survive filtering, closing details, switching sites and switching variants. Reloading or navigating to another page discards these drafts; only explicitly saved notes enter backups.

“Nur meine Favoriten” composes with the existing search, launch wind, general-weather, access and priority filters. `favourites=1` carries that view between pages using the existing filter-navigation mechanism. Reset clears the view flag and the other filters, without deleting saved personal data. Entry titles show a star and/or “Notiz” when applicable. Removing a selected map entry from the favourites-only result closes its details and updates marker membership normally; launch variants remain independent map points.

“Eigene Daten & Sicherung” provides JSON export, validated replacement import and explicit deletion of all feature data. Import/replacement and delete actions ask for confirmation. Export includes saved notes, so the UI describes its private contents. Unknown/noncanonical IDs are ignored during import; invalid entries for existing IDs, unsupported versions and oversized files are rejected without changing current data.

## Storage contract

Only `jura-startplatzkompass:personal:v1` is read/written/removed. The schema is `{ "version": 1, "sites": { "10": { "favourite": true, "note": "…" } } }`. Only actual dataset entry IDs are accepted; notes are strings of at most 4000 JavaScript string characters. Empty entries are omitted. Backups are limited to 1,000,000 bytes when selected and 1,000,000 string characters when parsed, enough for maximum-length notes on all 29 entries even with JSON escape expansion.

If access to localStorage is unavailable, changes remain in memory with a visible export/reload warning. Write/quota failure also preserves the current session state and warns that it is not durable. A read error, malformed saved data or unknown schema version blocks ordinary overwrites and retains the original value; an explicit clear or valid replacement import recovers the store. Failed storage deletion is reported and does not claim success. No storage-wide clear is used. Other tabs notify the UI through the storage event; their saved changes update membership while current compass textarea drafts are preserved. There are no accounts, backend requests or new runtime dependencies.

All HTML interpolation of notes uses the existing escaping function; notes never become reference facts, HTML, links or scripts. The canonical JSON bytes remain unchanged at SHA256 `68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a`.

## Integration surface

`js/personal-data.js` owns validation, storage and backup serialization. `js/personal-ui.js` exposes `createPersonalUI(sites, host, onChange)` with `filter(rows)`, `marker(id)`, `detailHTML(site)`, `bindDetails(root)`, `refreshDetails(root)` and `reset()`. Callbacks identify `filter`, `favourite`, `note`, `replace` or `external` changes. `index.js` and `map.js` append the personal section after shared `detailHTML`; common.js and canonical presentation remain untouched. The map focus trap now includes textarea/input/select elements. Both pages provide a `personal-tools` host; style additions are scoped to `personal-*` classes.

## Verification

- `node --experimental-vm-modules --test --test-isolation=none tests/*.test.js`: 32 named tests, including all 27 previous regressions and five storage/backup boundary tests.
- Real Chromium at a 430px viewport: 34 checks in `tests/personal-browser-check.html`, including text/XSS handling, persistence, note edit/delete, backup export/import, wind + favourites composition/reset, map variants, filtered-selection removal, unrelated-key preservation, malformed storage and storage-denied session fallback.
- Reproduce: serve the repository locally, then `python3 tests/run-personal-browser.py http://127.0.0.1:8779` with Python Playwright and `/usr/bin/chromium` installed. This optional test tool is not a runtime dependency. It uses an ephemeral browser context and blocks external map-provider requests; this verifies the map's list/details fallback rather than WebGL/provider rendering. The existing map harness isolates the personal controls with a small module stub; the browser page exercises the actual personal module and DOM.
