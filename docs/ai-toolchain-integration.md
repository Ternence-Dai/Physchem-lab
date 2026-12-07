# AI toolchain integration contract

## Scope
Add a project-specific contract for reproducible teaching visuals and experiment-data analysis.

- Python: numerical analysis, plotting/export, deterministic experiment fixtures and tolerance-based checks.
- Manim: derive explainer animations from documented equations and valid-domain constraints.
- Three.js: optional interactive molecular/experiment scene layer; keep numerical source of truth in the existing domain core.
- Blender: create optimized educational 3D assets, exported as versioned glTF.
- Remotion: render lesson/demo clips from approved data and scene manifests.
- ComfyUI: optional decorative illustrations only; never invent scientific structures or numerical results.

Every visualization must distinguish simulated values from measured data, expose units and assumptions, and preserve reproducibility. CI uses synthetic/reference cases; renderers are optional.

## Delivery gates
1. Pin dependencies and record upstream licenses before adding runtime packages.
2. Keep workstation renderers out of the application runtime and mobile/offline core.
3. Use synthetic data in CI; do not upload confidential or personal data to generation services.
4. Add deterministic output tests (metadata, dimensions, numerical labels, provenance) before enabling cloud rendering.
5. Do not merge renderer code until the repository's existing typecheck, tests, build and deployment checks pass.
