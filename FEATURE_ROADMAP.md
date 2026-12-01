# Ordered feature backlog

## Markers and launch-wind filter

[PR #6](https://github.com/michu173/Jura-Startplatzkompass/pull/6) published individual launch markers at every zoom. Colour shows stored difficulty, A–D shows personal priority, and wind fans appear from zoom 11.5. [PR #7](https://github.com/michu173/Jura-Startplatzkompass/pull/7) published task 1, the shared launch-wind filter with responsive controls, URL/navigation persistence and reset. It preserves exclusions, uncertainty and unknown directions.

The marker and wind-filter release runtime came from `2f2d3382aa9f041c2127de21b0d93f22ddda01bf`. The release evidence is on main at `871ad70bdd81c96bc306e66feb9df17a757b9fde` after [PR #8](https://github.com/michu173/Jura-Startplatzkompass/pull/8). [CI](https://github.com/michu173/Jura-Startplatzkompass/actions/runs/46605646942) and [Pages](https://github.com/michu173/Jura-Startplatzkompass/actions/runs/46605645468) succeeded for that commit. All nine public runtime/data files and both release evidence files match main. See [RELEASE_VERIFICATION.md](RELEASE_VERIFICATION.md) for the 15 published Chromium/WebGL checks.

## Published planning features

All six PRs merged into main in order. The production runtime commit is `11724e7e6741dd54ae5fd95d40d133b6e55eab56`. The table pins the merged commits.

| Task | Branch | Merge commit | PR |
| --- | --- | --- | --- |
| 2. Independent return-to-car planning | `feature/return-planning` | `8f63a432bfb3d1e1a96dc2f5075cb8abbfbd586c` | [#9](https://github.com/michu173/Jura-Startplatzkompass/pull/9) |
| 3. Compare up to three sites | `feature/site-comparison` | `b90318afd5f4db064368b8df005f888ee4699b2e` | [#10](https://github.com/michu173/Jura-Startplatzkompass/pull/10) |
| 4. Device-local favourites and notes | `feature/favourites-notes` | `131a9722e473e1fd80ddb5416cde93fa34750dba` | [#11](https://github.com/michu173/Jura-Startplatzkompass/pull/11) |
| 5. Source dates and unresolved evidence | `feature/source-context` | `f4dd6b1f3a9f197d0a4fb1337909c262a077448d` | [#12](https://github.com/michu173/Jura-Startplatzkompass/pull/12) |
| 6. Official weather and airspace links | `feature/briefing-links` | `83995aca52922ffd61223dc1b13d133a4d90843b` | [#13](https://github.com/michu173/Jura-Startplatzkompass/pull/13) |
| 7. Offline site reference sheets | `feature/offline-reference` | `11724e7e6741dd54ae5fd95d40d133b6e55eab56` | [#14](https://github.com/michu173/Jura-Startplatzkompass/pull/14) |

## Combined verification on 1 December 2026

- All 58 named Node regressions passed. The canonical data still has SHA-256 `68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a`.
- All 15 local Chromium 154.0.8037.57 / SwiftShader WebGL checks passed with live map providers. These covered the three basemaps, 30 individual positions, the 11.5 threshold, rapid style changes, variants, wind filtering, navigation, reset and phone/tablet layouts.
- Feature-specific Chromium runs covered seven return-planning cases, 45 comparison checks, 43 favourites/notes checks, 32 comparison/favourites interaction checks, six source cases, four briefing cases and 22 offline checks. Counts describe the individual runs and can overlap. Responsive layouts used browser viewport emulation.
- Chromium saved the offline HTML and rendered the downloaded bytes with networking disabled. Managed Chromium policy blocked direct `file://` navigation. Direct reopening and native iPhone Safari remain unverified.

All 58 Node regressions passed. On the public site, 15 Chromium/SwiftShader WebGL checks and 14 end-to-end feature checks passed across desktop and responsive viewports. See [release verification](RELEASE_VERIFICATION.md) for deployment and published file parity.
