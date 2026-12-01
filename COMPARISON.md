# Comparison of two or three sites

The compass offers an independent comparison action below every card. Select two or three canonical site entries, then open the comparison above the results. The eleven field groups show canonical difficulty separately from personal A–D priority, stored start wind, terrain, access, hazards, rules, landing, return descriptions, launch variants and source qualifications. On phones each field stacks the selected sites in order, without horizontal table scrolling. Facts and unresolved evidence come from the existing dataset; missing values read “Nicht hinterlegt / unklar”. Neither current conditions nor new return routes are computed.

Selection is limited to three unique canonical IDs. Unselected actions disable at the cap; selected actions, named remove controls and “Auswahl leeren” remain available. A comparison requires two entries. Dropping below two closes it. Opening focuses its heading; closing returns to its button, and removing/clearing uses a surviving control or the selection heading. Card actions are native buttons outside the details/summary control. Selection survives card filtering, filter reset and compass/map navigation through the validated `compare=1,10,28` URL parameter. Clearing comparison preserves filters. Selection is shareable via the URL and is not local-device storage.

## Integration

- `js/comparison.js` exports pure `comparisonIds`, `comparisonRows`, `comparisonHTML`, and `createComparison`.
- The controller receives canonical `sites`, `issues`, the `#site-comparison` container and `#cards`. `buttonHTML(site)` is appended after each card's details inside `.comparison-card-shell`. These sibling actions avoid interactive descendants of summaries and allow other card controls alongside them.
- `onSelectionChange` calls the existing `writeFilters(state)`. Call `comparison.syncNavigation()` immediately after normal filter/navigation writes so both states reach links even when history replacement is throttled. `refreshButtons()` is available for external card rerenders; the compass instead renders fresh actions through `buttonHTML`.
- `comparison.css` contains component styles. Common data utilities, canonical JSON, map scripts/markers/providers and existing filter controls are unchanged.
- The map preserves `compare` through its existing shared URL handling; comparison controls are on the compass.

## Verification

`npm test` passes all 32 named regressions, including five new comparison tests: complete canonical ID validation/cap, difficulty versus priority versus wind, variants/open evidence, missing values, and escaping. `git diff --check` passes.

Run `node tests/comparison-browser.cjs` where Playwright and system Chromium are available (`CHROMIUM_PATH` can override `/usr/bin/chromium`). The browser test uses a random loopback port and blocks external requests. `--screenshots` refreshes the two previews in `docs/`. The test passed 45 checks in actual headless Chromium 154.0.8037.57, at 1440, 768, 390 and 320 CSS pixels, covering selection/removal/cap, keyboard focus, filtering/reset/expand, URL validation, map fallback roundtrip, unresolved wind/operating evidence, variants, control sizes, overflow and throttled-history navigation. These are desktop-browser responsive checks; native mobile devices and live map-provider loading were not tested by this feature's browser check.

Canonical data SHA256 remains `68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a` (29 entries, 30 launch positions). No dependency, account, backend or provider was added. The existing ungrouped markers and zoom 11.5 wind-fan threshold are untouched.
