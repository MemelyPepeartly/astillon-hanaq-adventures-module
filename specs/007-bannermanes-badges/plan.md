# Implementation plan

[Spec](spec.md) · 007-bannermanes-badges

1. Author original transparent enamel pins, illustrated scenes, props and fitted plates. Keep the source sketches and separate presentation files out of the package. Store each design beside the shared artwork under `src/assets/your-turn/themes/bannermanes/`.
2. Append the catalog entries and English labels. Use a native option group in the existing Your Turn editor. Resolve sprite folders from the trusted catalog manifest path and retain the existing filename restrictions.
3. Reuse the composition renderer, existing style flag, save, preview, inheritance, fallback and teardown paths. No new Foundry API calls, dependencies, per-token work or world writes.
4. Supply separate art previews. Update the baseline, usage, release metadata and project state. Package, merge, publish and confirm the release assets separately from live acceptance.
