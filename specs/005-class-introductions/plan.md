# Class collection implementation plan

[Spec](spec.md) · 005-class-introductions

## Scope and ownership

Author class-specific artwork as isolated transparent PNG pieces under `src/assets/your-turn/themes/<class>/` with a design manifest. Register the choices in the existing theme index and English locale. Use the renderer's full-stage pivot and timed tracks. Add optional percentage image bounds for trimmed pieces to `your-turn-composition.ts`. Original padded layers retain the full-stage default.

## Native contracts and state

Use the 0.11.0 style, text and audio paths. No new Foundry or PF2e interfaces, compatibility changes, actors or flag keys. Every selection is manual. Keep all IDs stable.

## Performance and lifecycle

Only the chosen illustrated design loads. Small, transparent sprites retain native proportions and avoid decoding a full square per piece. Reuse cancellation, deadline, cache, held draft and single local audio ownership. No new hooks, jobs or recurring writes.

## Implementation sequence and delivery

Make and preview the five example compositions first. Apply their art direction to the other 19. Deliver downloadable motion previews separately from the module. Update project context, usage and scope. Package, merge, publish and verify the release. The [live checks](spec.md) stay separate.
