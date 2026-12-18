# Your Turn style browser

Requested December 18, 2026 · [Editor and playback](../001-module-baseline/spec.md) · [Plan](plan.md) · [Tasks](tasks.md)

## Outcome

Owners and GMs can recognize a style from its illustration and find it by name or category inside the existing actor editor.

- FR-025. Show the current selection and an inline browser with thumbnail buttons, text search, clear filters, result count and grouped choices. Include General, Classes, Elements, Alignments and Bannermanes Badges. Support the original five class styles, including Panache for Swashbuckler. Keep names usable with missing thumbnails and make keyboard navigation possible without submitting the editor.
- DATA-008. Search and filters never change the draft. A choice updates the existing held preview, without replaying a stinger. Keep explicit Electric Impact separate from token inheritance. Save only the existing delta. Retain artwork, sound, color, placement, exclusions and all saved IDs. Cancel discards edits.
- PERF-008. Render small local thumbnails on demand. Browsing must never prepare full animations, query world documents, touch combat hooks or write persistent data. Keep state scoped to one open editor.

The accompanying Bellmare correction keeps the blessing in the pool beside the left palm and behind the portrait.

## Live acceptance

On GM and owner clients, browse all groups, search by name and alias, clear an empty result and use the keyboard in a narrow window. Compare two open editors, a held preview and a token inheriting a style. Check explicit Electric Impact, Cancel, Save and reopening. Confirm that Bellmare's ripples stay behind different portraits.

**NOT RUN — no real Foundry instance.**
