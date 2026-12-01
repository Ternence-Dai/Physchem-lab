# Physchem-lab — Agent Instructions

## Mission
Build a scientifically rigorous physical-chemistry learning and simulation laboratory. Numerical outputs must be reproducible and must not be presented as measured experimental data.

## Scientific requirements
- Read docs/DOMAIN_CORE.md, docs/EXPERIMENT_EVIDENCE_REGISTER.md, and the relevant experiment entry before changing equations or constants.
- Every model must state assumptions, units, valid domain, numerical method, expected error and source/derivation.
- Compare analytical models against independently computed reference vectors or cited authoritative references; do not use the implementation itself as its own oracle.
- Distinguish simulation, reference values, imported data and measured data. Never label generated values as measured.
- Preserve all existing experiment IDs and archive compatibility. Avoid breaking saved local notebooks or experiment archives.
- Validate dimensional consistency, limiting cases, singularities, finite values, overflow/underflow, convergence and boundary conditions.
- NIST Chemistry WebBook values are manual references unless a validated adapter and provenance workflow is explicitly implemented.

## Validation
- Run npm test, npm run check, npm run verify, full browser regression and Windows portable packaging when affected.
- Add independent reference vectors and boundary tests for each changed equation. Keep reduced-motion and mobile behavior accessible.
- Never weaken scientific evidence validators to make a build pass.

## Codex security
- Use least privilege, keep user archives local, do not upload private experiment data, and merge only after tests and post-merge verification.