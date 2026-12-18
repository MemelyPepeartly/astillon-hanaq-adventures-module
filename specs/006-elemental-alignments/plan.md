# Implementation plan

[Spec](spec.md) · 006-elemental-alignments

1. Author original transparent pieces and motion tracks in `src/assets/your-turn/themes/<id>/`. Use each piece's source aspect ratio, uniform motion and inset reveals. Animate the name and caption with their plates.
2. Keep `fire` in the existing folder. Retire its superseded art. Place the two collections together in the index and localize their titles in `src/lang/en.json`.
3. Reuse the 0.12.1 composition, style flag, hooks, media ownership, dismissal and timeout paths. No new Foundry or PF2e API calls, dependency, compatibility or permissions changes.
4. Render separate illustrations and motion previews using the supplied sample portrait. Update current documentation, version and package 0.13.0, merge and publish. Confirm assets independently of live Foundry acceptance.
