# Ordered feature backlog

## Published baseline

[PR #6](https://github.com/michu173/Jura-Startplatzkompass/pull/6) published individual launch markers at every zoom. Colour shows stored difficulty, A–D shows personal priority, and wind fans appear from zoom 11.5. [PR #7](https://github.com/michu173/Jura-Startplatzkompass/pull/7) published task 1, the shared launch-wind filter with responsive controls, URL/navigation persistence and reset. It preserves exclusions, uncertainty and unknown directions.

The published runtime comes from `2f2d3382aa9f041c2127de21b0d93f22ddda01bf`. The release evidence is on main at `871ad70bdd81c96bc306e66feb9df17a757b9fde` after [PR #8](https://github.com/michu173/Jura-Startplatzkompass/pull/8). [CI](https://github.com/michu173/Jura-Startplatzkompass/actions/runs/46605646942) and [Pages](https://github.com/michu173/Jura-Startplatzkompass/actions/runs/46605645468) succeeded for that commit. All nine public runtime/data files and both release evidence files match main. See [RELEASE_VERIFICATION.md](RELEASE_VERIFICATION.md) for the 15 published Chromium/WebGL checks.

## Draft PRs in review order

Each PR targets the branch immediately above it, starting with main for task 2. All six are implemented and awaiting review. The SHA column pins the tested code.

| Task | Branch | Tested commit | PR |
| --- | --- | --- | --- |
| 2. Independent return-to-car planning | `feature/return-planning` | `88d514b6b2cf27e58cd45d22f7fd11cc5f5818be` | [#9](https://github.com/michu173/Jura-Startplatzkompass/pull/9) |
| 3. Compare up to three sites | `feature/site-comparison` | `e0dd056c9b5c8aff7f126644e818ef531f387b0c` | [#10](https://github.com/michu173/Jura-Startplatzkompass/pull/10) |
| 4. Device-local favourites and notes | `feature/favourites-notes` | `7b683c331e0b356db57a4482e88a9a3a902586ea` | [#11](https://github.com/michu173/Jura-Startplatzkompass/pull/11) |
| 5. Source dates and unresolved evidence | `feature/source-context` | `b6a881daf50d705ca50c262cf6aa4a999085f950` | [#12](https://github.com/michu173/Jura-Startplatzkompass/pull/12) |
| 6. Official weather and airspace links | `feature/briefing-links` | `ed4553a82d19229320444b73816eb8ba3348c818` | [#13](https://github.com/michu173/Jura-Startplatzkompass/pull/13) |
| 7. Offline site reference sheets | `feature/offline-reference` | `2d28d7b03a9524e58867d8617d6858a2e0522249` | [#14](https://github.com/michu173/Jura-Startplatzkompass/pull/14) |

## Combined verification on 1 December 2026

- All 58 named Node regressions passed. The canonical data still has SHA-256 `68e4e782fecb4b1e48c44b8fc8abcd95ab4868bf85275caaf1ed3de80c609c2a`.
- All 15 local Chromium 154.0.8037.57 / SwiftShader WebGL checks passed with live map providers. These covered the three basemaps, 30 individual positions, the 11.5 threshold, rapid style changes, variants, wind filtering, navigation, reset and phone/tablet layouts.
- Feature-specific Chromium runs covered seven return-planning cases, 45 comparison checks, 42 favourites/notes checks, 32 comparison/favourites interaction checks, six source cases, four briefing cases and 22 offline checks. Counts describe the individual runs and can overlap. Responsive layouts used browser viewport emulation.
- Chromium saved the offline HTML and rendered the downloaded bytes with networking disabled. Managed Chromium policy blocked direct `file://` navigation. Direct reopening and native iPhone Safari remain unverified.

Next step is to review [PR #9](https://github.com/michu173/Jura-Startplatzkompass/pull/9) first, then each dependent PR in order. Merge and production deployment of tasks 2–7 require user authorization. After any release, verify CI and Pages for the exact main SHA, check public file parity, and rerun the shipped browser flows.
