# Your Turn style tasks

[Spec](spec.md) · [Plan](plan.md)

## Implementation

- [x] T001 (FR-021) Import the supplied files in `src/assets/your-turn/themes/` without replacing Electric Impact.
- [x] T002 (FR-021, after T001) Implement the typed layer renderer, text and motion in `src/scripts/features/your-turn-composition.ts` and scoped `src/styles/module.css` rules.
- [x] T003 (PERF-004, after T001) Package the index with `build/build.mjs` and `src/scripts/features/your-turn-catalog.d.ts`, load selected layers in `your-turn-themes.ts` with bounded retryable caching.
- [x] T004 (FR-020, DATA-004, PERF-004, after T002–003) Connect editor, flags, preview, playback and cleanup in `src/scripts/features/your-turn.ts`, add choices in `src/lang/en.json`.
- [x] T005 (after T004) Update `README.md`, baseline, spec index, current state, architecture and performance notes.

## Delivery

- [x] T006 (after T005) Version `package.json` and `package-lock.json` and package 0.11.0. Local release packaging succeeded.
- [x] T007 (after T006) Commit scoped files, push, merge to main and confirm publication, manifest and ZIP. [0.11.0](https://github.com/MemelyPepeartly/astillon-hanaq-adventures-module/releases/tag/0.11.0) at `4ed53ec`. [Build](https://github.com/MemelyPepeartly/astillon-hanaq-adventures-module/actions/runs/50192713270) and [Build and Release](https://github.com/MemelyPepeartly/astillon-hanaq-adventures-module/actions/runs/50192713452) succeeded. Latest manifest and uploaded ZIP confirmed.

## Real-instance acceptance

- [ ] A001 Verify stored preferences and token inheritance across clients.
- [ ] A002 Verify held previews, painted outlines, text fitting and editor isolation.
- [ ] A003 Observe each timed animation and interrupt loading or playback in Foundry.

**NOT RUN — no real Foundry instance.** T002 and T003 have separate file ownership and can proceed in parallel.
