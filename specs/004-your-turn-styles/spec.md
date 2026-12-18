# Your Turn animation styles

Requested December 17, 2026. Implemented and packaged as 0.11.0, based on 0.10.24 and [FR-006, FR-007, FR-019](../001-module-baseline/spec.md). The supplied Astillon chooser, motion helper and design manifests define the new compositions.

## Outcome and boundaries

Actors can choose one of 16 introductions in the existing Your Turn editor. Retain the GM world switch, eligible viewers, placement controls, outline painter, stinger and existing Electric Impact playback. No new combat hooks, gameplay rules, dependencies or world migration.

## Requirements

- FR-020. Owners and GMs can select a style, preview a stationary composition and save once with other preferences. Clearing a token override resumes inheritance. An explicit Electric Impact overrides an inherited style. Missing or unknown styles resolve safely without writing during playback.
- FR-021. Render the 15 authored designs in back, portrait, front and live text order. Preserve each layer's full square, pivot, timing, typography and relationship to the portrait. Anchor the configured portrait by its bottom center without fitting down. Keep Electric Impact's tint and 2600 ms path. Fortune’s Wheel and Front Page run 2670 ms, other designs 3100 ms, with a 1250 ms reduced-motion fade for the new styles.
- PERF-004. Keep inactive work idle. Decode only requested art with bounded reuse and retry on failure. Show Electric Impact if an illustration fails. Replace or cancel pending loads and motions safely, keep one local announcement and sound, and let a started stinger finish after normal expiration.
- DATA-004. Save stable IDs only. Resolve draft, actor, token base actor, then default. Preserve art, placement, sound, color and image-specific exclusions across style changes. Cancel never persists. Preserve distinct editor sessions.

## Real Foundry acceptance scenarios

1. Compare an existing tinted actor and a saved illustrated actor after reload on GM and player clients. Change and clear a token override.
2. With automatic cut-ins disabled, hold a preview, switch designs, edit placement and outline, and cancel one of two editors. Check text and Save at a small viewport.
3. Inspect every animation, text attachment and exit. Interrupt cold loads, switch scenes, toggle reduced motion, resize the sidebar and try missing art. Listen for only one stinger.

**NOT RUN — no real Foundry instance** available for this change.

## Delivery

Implemented, packaged and [published as 0.11.0](https://github.com/MemelyPepeartly/astillon-hanaq-adventures-module/releases/tag/0.11.0) at `4ed53ec`. Reload clients after updating. No reimport. The supplied chooser source, motion helper, comparison sheet and reel provided the references. See [delivery and pending live acceptance](tasks.md).
