# Rückkehr zum Auto planen

The compass cards and map details share `js/return-planning.js`, called by
`common.detailHTML()`. The component presents stored landing and access summaries
once, followed by the explicitly labelled raw solo-return description. A native
`details` disclosure provides the stored public-transport and footpath context.
The other five original sections retain their existing presentation.

The selected launch name/GPS and Google Maps link describe **only the launch**.
No car, landing or transport-stop coordinates, route calculation, current
timetable, live status, shuttle availability or per-site review date is added.
Missing descriptions receive explicit unknown text. Existing uncertainty,
permission restrictions and differences between stored descriptions remain
visible; the component does not reconcile factual conflicts.

## Integration

- Import the component in `js/common.js` and call `returnPlanningHTML()` once.
- Exclude `PLANNING_SECTIONS` from the ordinary section loop to avoid duplication.
- Both HTML entry points link the separate `return-planning.css` stylesheet.
- The component accepts the existing validated launch link and shared HTML
  escaping function. It introduces no event handler, storage or map-layer hook.
- The VM browser harness resolves the additional module.

The canonical dataset remains byte-for-byte unchanged, SHA-256
`68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a`.
Providers, filters, site IDs, variants and marker/fan behavior are unchanged.

## Verification

`npm test` runs all five test files. The new file adds five named regressions:
original descriptions/bytes, unresolved landing and return facts, selected launch
navigation and unknown data, escaping, and map variant changes.

For explicit named output:

```sh
node --experimental-vm-modules tests/return-planning.test.js
```

An optional rendered check uses already installed Python Playwright and Chromium:
serve this directory locally, then run
`python3 tests/return-planning-browser.py http://127.0.0.1:8771`.
It checks both pages at 390, 768 and 1440 CSS pixels, keyboard disclosure, layout,
selected map variant, and Brandberg's unresolved landing/permission restrictions.
Browser results are stored in `docs/return-planning-browser-verification.json`.
These are headless browser viewport checks, not native-device verification.
The recorded run could not load the external MapLibre library, so rendered map
details were checked through the existing fallback; map-layer behavior is
covered by the unchanged VM regressions rather than this browser run.
