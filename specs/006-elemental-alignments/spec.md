# Your Turn elements and alignments

Requested December 18, 2026 · [Selection and playback](../004-your-turn-styles/spec.md) · [Proportional art](../005-class-introductions/spec.md)

## Outcome

Owners and GMs can pick eight elements and all nine classic alignments in the actor sheet. Each has a distinct palette, moving parts, a readable name and a Your Turn caption. All choices are cosmetic and available to any actor.

- FR-023. Offer Air, Earth, Fire, Ice, Lightning, Metal, Water and Wood. Redesign Fire in place. Add the nine alignments in good, neutral and evil rows, ordered lawful, neutral and chaotic in each. Keep Holy, Unholy and Chaotic separate. The selector has 56 choices including Electric Impact.
- DATA-006. Keep all existing style IDs and preferences. A saved or inherited `fire` choice plays the redesign automatically. No new flags, actor writes, alignment or trait checks, migrations or compendium changes.
- PERF-006. Use the existing selected-only loader with at most 12 proportional pieces per design, 3100 ms playback and the 1250 ms reduced-motion fade. Keep existing preview, portrait, audio, cancellation and fallback behavior.

## Elements

| Style | Signature motion |
| --- | --- |
| Air — Jetstream | The pennant catches a gust. Brass chimes swing as the clouds part and a swallow banks into open sky. |
| Earth — Fault Line | A stone splits along a seam of gold. Amethyst and amber crystals rise through the gap as the loose stones fall. |
| Fire — Heart of the Caldera | A coal flares white. A volcanic arch splits and twin streams of fire climb the broken edges before cooling into obsidian. |
| Ice — Diamond Dust | Frost spreads from a diamond core. Crystal spires rise into a curtain of icicles as two snowflakes drift past. |
| Lightning — Thunderhead | Two copper rods draw a fork of lightning from the clouds. A pulse jumps between them and strikes the plate below. |
| Metal — Lodestone | A floating magnet pulls loose shards into two fans of polished blades. A glint runs along the steel as the fans lock together. |
| Water — The Ninth Wave | Two curling breakers race past one another. A silver fish leaps through the spray and a pearl rises from the surf. |
| Wood — Heartwood | An acorn splits. Young branches race along growth rings and burst into pink flowers while a maple seed spirals away. |

## Alignments

| Style | Signature motion |
| --- | --- |
| Lawful Good — The Dawn Watch | The city towers rise in step. A bell rings above the causeway and a star of dawn lights the gate. |
| Neutral Good — A Light Left On | A lantern sways in the evening air. Fireflies carry its light across a sleeping village to a second lantern. |
| Chaotic Good — Jailbreak | A winged key trips the lock. The chain snaps, a scarlet ribbon unfurls and a blue swallow flies free. |
| Lawful Neutral — Exact Measure | A brass balance dips first one way and then the other. A plumb weight comes to rest as the pans level out. |
| True Neutral — Equinox | Spring and autumn meet at the horizon. The sun and moon take opposite sides of the sky as a single leaf drifts between them. |
| Chaotic Neutral — Wild Card | The wheel spins. A heart and a spade trade places under a shower of ribbons, and the jester’s cap lands askew. |
| Lawful Evil — The Fine Print | A contract unfurls between iron pillars. A black quill signs it and a heavy brass stamp seals the bargain in scarlet wax. |
| Neutral Evil — The Last Coin | A vault unlocks. Twin serpents guard a stolen emerald as the last coin falls, bounces and disappears into the hoard. |
| Chaotic Evil — The Maw | A single eye opens in the dark. Two rows of teeth snap apart as claw marks tear through the rim of the vortex. |

## Real Foundry acceptance

Check saved and inherited Fire choices, compare old and new choices in held previews, play all 17 designs in combat, then verify long names, portrait placement, interruptions, reduced motion and playback on a second client.

**NOT RUN — no real Foundry instance.** Art previews are supplied separately.

## Delivery

Published in [0.13.0](https://github.com/MemelyPepeartly/astillon-hanaq-adventures-module/releases/tag/0.13.0). Reload all clients after updating. No actor migration or reimport is needed. See [delivery and pending live acceptance](tasks.md).
