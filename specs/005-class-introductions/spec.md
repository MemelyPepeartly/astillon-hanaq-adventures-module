# Your Turn class collection

Requested December 18, 2026 · [Original styles](../004-your-turn-styles/spec.md) · FR-020–021

## Outcome and boundaries

Give each of 29 PF2e classes an illustrated entrance. Keep Barbarian / Brute, Bardic / Performance, Druid, Ranger and Panache for Swashbuckler. Preserve the other 11 existing designs and all actor preferences. Offer 24 additional choices to everyone.

## Requirements

- FR-022. Each new option has distinct original artwork, a signature animated sequence, legible moving nameplate and caption, and a composed still for the existing editor. Start with Alchemist, Gunslinger, Investigator, Witch and Kineticist. Supply motion previews outside the package.
- PERF-005. Use 7–12 independent pieces for each design, a 3100 ms timeline, the existing 1250 ms reduced-motion fade and the same selected-only loader. Keep unrelated features idle.
- DATA-005. Manual style choice persists through the existing flag, with all prior inheritance, media, transform, mask, cleanup and fallback rules. No class lookup, automatic reassignment, new document writes or migration.

## New designs

The [catalog](../../src/assets/your-turn/themes/index.json) lists the new choices after Panache. Each folder holds only the illustrated pieces and motion data. The portrait, actor name, localized caption and stinger come from the existing presentation.

| Style | Signature animation |
| --- | --- |
| Alchemist — Volatile Reaction | Twin vials tip inward. Emerald and amber clouds flare behind the flask as bubbles rise. |
| Animist — Borrowed Voices | Three masks circle a jade gateway. The stag turns to face you as the others recede into the mist. |
| Champion — Oathbound | A sword plants itself before the sun. Twin standards fall from the hilt and a golden light runs down the blade. |
| Cleric — The Reliquary | The doors of a chapel swing wide. Stained glass casts colored light over a swinging censer. |
| Commander — The War Table | A battle map unrolls. Rival standards land and a scarlet arrow marks the knight’s flanking move. |
| Exemplar — Stolen Spark | A divine spark jumps from spear to shield to amulet. Gold fractures spread across the top of the nameplate. |
| Fighter — Clash of Steel | Sword meets axe in a shower of sparks. A forged iron plate hits the shield and shudders into place. |
| Guardian — Hold the Line | A wall of tower shields rises from the dust. A steel bar slides across the line and bolts lock it in place. |
| Gunslinger — High Noon | Saloon doors swing apart. The cylinder turns and a puff of powder reveals a bullet hole. |
| Inventor — Overdrive | An exploded schematic fits itself together. Pistons pump, a gear spins up and the needle slams into the red. |
| Investigator — The Missing Link | Photos pin themselves to the case board. Red threads snap taut and a brass lens sweeps over the fingerprint. |
| Kineticist — Elemental Gate | Six elemental currents coil around the gate. The segments align in a burst as the portrait appears. |
| Magus — Spellstrike | A spell courses down the sword. One diagonal cut cleaves an arcane seal into two glowing halves. |
| Monk — Still Waters | A jade drop strikes still water. Ripples spread, two ink strokes close the circle and lotus petals drift down. |
| Necromancer — Grave Chorus | A headstone breaks the soil. Skeletal fingers reach out as the grave lights kindle one after another. |
| Oracle — The Price of Sight | The moon eclipses a blazing sun. A winged eye opens and a golden fissure races down the obsidian. |
| Psychic — Mindquake | Floating shards of porcelain stop in midair, then snap together in concentric waves of thought. |
| Rogue — Skeleton Key | Two picks work the lock. Tumblers click into place, the dial spins and the vault springs open. |
| Runesmith — Stroke of Power | A hammer strikes a chisel. Three inscriptions light in sequence and discharge through a stone arch. |
| Sorcerer — Bloodline | A single ruby drop strikes a golden crest. Luminous veins branch into a mantle of crimson fire. |
| Summoner — Twin Pulse | Two seals pulse out of time. A tether draws them together and their next heartbeat lands as one. |
| Thaumaturge — Just the Thing | The cabinet opens with a rattle of relics. A silver key turns in the lock. |
| Witch — Patron’s Thread | A spindle twirls and pulls a scarlet thread around thornwood. Feather charms settle with a single swing of a bell. |
| Wizard — Master of the Written Word | Volumes stack around a celestial globe. A quill sweeps across the page, trailing a line of gold. |

## 0.12.1 correction to FR-022

Keep the native proportions of each class layer while stationary and in motion. Fit trimmed PNGs inside their bounds, position each plate and its text together and preserve the five original padded layouts. Use uniform scaling, rotation and translation. A directional reveal may animate an inset clip on the existing layer. Wizard’s tomes overlap at their original proportions and the quill tracks the gold flourish below the sample portrait’s face.

The change affects the 29 class manifests and shared composition code. It introduces no new image work, timers, settings or actor updates. Existing cancellation, reduced motion, saved selection and fallback rules apply.

## Real Foundry acceptance

Compare the first five in combat and a held preview. Check the other class entrances, long names, placement, reduced motion and interruptions. Inspect Wizard’s books and quill, Ranger’s map and moving labels for distortion. Reopen an old actor and verify two viewers still see the original preference.

**NOT RUN — no real Foundry instance.** The separately rendered art previews show the compositions with the sample portrait.

## Delivery

The collection shipped in [0.12.0](https://github.com/MemelyPepeartly/astillon-hanaq-adventures-module/releases/tag/0.12.0) and the proportion repair in [0.12.1](https://github.com/MemelyPepeartly/astillon-hanaq-adventures-module/releases/tag/0.12.1). See [delivery and acceptance](tasks.md). Reload clients after updating. No actor or compendium changes.
