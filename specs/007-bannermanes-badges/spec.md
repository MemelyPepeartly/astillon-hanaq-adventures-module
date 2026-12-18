# Bannermanes Badges for Your Turn

Requested December 18, 2026 · [Playback](../004-your-turn-styles/spec.md) · [Aspect ratios](../005-class-introductions/spec.md)

## Outcome

Owners and GMs can choose a guild insignia for a combatant. An illustrated guild badge leads each entrance and remains visible next to the portrait. A short action connects the emblem to its setting. Aerilon shows magic at a castle school. Bakersville reveals a clue through a magnifier.

- FR-024. Add a **Bannermanes Badges** group with 46 illustrated choices. Combine alternate sketches for Basin Sage, Bleakburn and Whitewater. Offer the four house symbols individually in sheet order. Keep all four Mimelm divisions and both North Plateau Seaport branches separate. House names and banner colors follow Clawstone Academy. Other unsupplied colors and scenery are artistic interpretations.
- DATA-007. Preserve all 56 existing choices, actor and token preferences, default, inheritance, media, masks and placement. Selection is cosmetic. No automatic affiliation, flags beyond the existing style, migrations or compendium edits.
- PERF-007. Load only the selected design, with at most 12 pieces. Use proportionate art, 3100 ms motion, a stationary held preview and the existing 1250 ms reduced-motion fade. Retain cancellation, sound and error fallback.

## 0.14.1 artwork revision

- FR-024. Follow the supplied insignias closely, including silhouette, orientation, negative space and interior symbols. Use die-struck relief for 26 and embroidery for 20. Replace the earlier Aerilon design with the Senior crest. The general crest has a blank center. Each house places its own mark inside the central star. Preserve the angular gold Bleakburn badge and animate a separate flying goose.
- DATA-007 and PERF-007. Replace the badge sprites and size their existing layers to the new artwork. Keep the 46 IDs, actor preferences, portrait handling, duration, loading and cancellation unchanged. The separate portrait-free video is an illustration export only.

The [house descriptions](https://www.worldanvil.com/w/astillon-memely/a/clawstone-academy-houses-organization) and [Aerilon chapter](https://whitelabel.worldanvil.com/w/astillon-memely/a/ep-91---1033A-aerilon-arc--clawstone-academy--article) inform the four variants.

| Saved ID | Display name | Color |
| --- | --- | --- |
| `bannermanes-house-raven` | House Nevermore | Red |
| `bannermanes-house-clef` | House Semitone | Purple |
| `bannermanes-house-ankh` | House Amenta | Blue |
| `bannermanes-house-dragonfly` | House Wildfire | Green |

## 0.14.2 guild scenes

- FR-024. Barnsley hatches a sea turtle. Basin Sage lights the watch on a fortified wall. Bellmare's bell blesses a still desert spring surrounded by resort hotels and shaded terraces. Leurbost signals from a desert guard post. Whitewater takes a bearing over a trading harbor. Three question marks rise from Why's book before the bolt strikes.
- DATA-007 and PERF-007. Leave all insignia files, badge choreography, other styles, actor settings and timing intact. Use the existing illustration layers and export both full reels in the same order, with Swift and without a portrait.

The [0.15.0 adjustment](../008-your-turn-browser/spec.md) moves Bellmare's drop and both rings to the left edge of the pool, behind the portrait.

## Real Foundry acceptance

Open the actor editor on owner and GM clients. Compare all badge previews, then save a badge and observe a combat turn on both clients. Check the six revised scenes with existing portraits, held preview and reduced motion. Check inheritance, explicit overrides, long names, interruptions and switching back to a previously saved style.

**NOT RUN — no real Foundry instance.**

## Delivery

First published in [0.14.0](https://github.com/MemelyPepeartly/astillon-hanaq-adventures-module/releases/tag/0.14.0). [0.14.1](https://github.com/MemelyPepeartly/astillon-hanaq-adventures-module/releases/tag/0.14.1) revised the insignias and [0.14.2](https://github.com/MemelyPepeartly/astillon-hanaq-adventures-module/releases/tag/0.14.2) updated six scenes. Reload connected clients after updating. No reimport is needed. See [publication and live acceptance](tasks.md).
