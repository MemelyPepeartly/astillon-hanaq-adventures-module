# Style browser implementation

1. Extend the trusted theme index and catalog declaration with collection and optional search terms. Package small WebP compositions in `src/assets/your-turn/thumbnails`. Only the editor uses them.
2. Bind a browser in `your-turn-browser.ts` to the existing editor in `your-turn.ts`. Use native DOM controls inside the current [DialogV2](https://foundryvtt.com/api/v14/classes/foundry.applications.api.DialogV2.html) and fallback. Keep the current field, snapshot, preview ownership and flag writer. Scope styles to the editor in `module.css` and localize in `en.json`. API reference checked against [Foundry 14.371](https://foundryvtt.com/releases/14.371). No new system or Foundry APIs.
3. Bind listeners only to editor descendants. Reuse normal dialog teardown. No new timers, global listeners, settings, migrations or combat-time work. A failed thumbnail leaves the text choice active.
4. Adjust only the blessing layers in `bannermanes/bellmare.json`, update the previews and document the controls. Package, merge and publish. Record [live acceptance](spec.md#live-acceptance) separately.
