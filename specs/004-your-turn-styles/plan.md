# Implementation plan for Your Turn styles

[Feature specification](spec.md) · 004-your-turn-styles

## Scope and ownership

- Keep the existing seven Electric Impact images. Import only the catalog, designs and layered PNGs into `src/assets/your-turn/themes/`. Package the small catalog as an ES module through `build/build.mjs` so the editor has an allowlist even when automatic playback is disabled.
- `your-turn-themes.ts` owns selected-design loading and bounded reuse. `your-turn-composition.ts` and scoped rules in `src/styles/module.css` own new stage composition, typography and Web Animations adapted from the chooser and helper.
- `your-turn.ts` owns subject resolution, editor and flag writes, local presentation, preview replacement, insets, stinger and teardown. `src/lang/en.json` provides localized choices and guidance. Keep existing API, compendia and outline processing.

## Native contracts and state

Consulted the [Foundry release list](https://foundryvtt.com/releases/) and V14 [Actor](https://foundryvtt.com/api/v14/classes/foundry.documents.Actor.html), [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) and [getRoute](https://foundryvtt.com/api/v14/functions/foundry.utils.getRoute.html) references against stable 14.371. Reuse the module's getFlag, actor.update, native dialog and route paths. No PF2e schema changes or compatibility expansion. Only the editor writes preferences. An absent override inherits and explicit Electric Impact is a real ID.

## Performance and lifecycle

Prepare a single selected design alongside the existing portrait chain. Bound cached designs, cancel superseded loads and fence awaits by generation and editor revision. Keep motion and removal duration together. An invalid design falls back within that presentation. Recompose held previews locally without restarting sound. Clean up resize fitting, animations and media on replacement or teardown.

## Constitution check

No new hot hooks, scans, network broadcasts, persistent render writes, gameplay controls, dependencies, automatic tests or live-world edits. Keep artist assets separate from the reference actor and demo.

## Implementation sequence and delivery

Follow [tasks](tasks.md) in dependency order. Update affected documents and versions, package, merge, push and confirm GitHub release assets. Manual scenarios in the specification remain pending without real Foundry.
