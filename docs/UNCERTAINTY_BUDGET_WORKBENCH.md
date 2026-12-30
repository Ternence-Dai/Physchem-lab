# Measurement uncertainty budget workbench

The workbench calls the shared `propagateStandardUncertainty` domain function; the browser layer does not implement a second uncertainty formula.

## Inputs

- Measured output value and output unit (the unit is a display label; dimensional analysis is not inferred).
- Positive coverage factor.
- One to 100 named components, each with a caller-supplied local sensitivity coefficient and standard uncertainty.
- Optional correlation matrix `R`, entered as JSON in the same row order as the component table.

When the correlation matrix is blank, the domain function uses its independent-input model. When supplied, the matrix must be square, dense, symmetric, finite, have unit diagonal, coefficients in [-1, 1], and be positive semidefinite. Invalid JSON or a matrix rejected by the domain function blocks the calculation and CSV export; the UI does not silently fall back to independence.

The first-order variance model is

`u_c^2(y) = c^T D R D c`

where `c` is the sensitivity vector and `D` is the diagonal matrix of input standard uncertainties. With `R = I`, this reduces to the independent-input sum of squared contributions.

When the propagated standard uncertainty is exactly zero, normalized variance contribution percentages are mathematically undefined because their denominator is the total variance. The domain returns `null` for every component share; the UI labels those shares as not applicable and CSV leaves their percentage cells blank. It does not fabricate 0% contributions. This occurs, for example, when equal and opposite contributions cancel under perfect negative correlation.

## Interpretation boundary

This is first-order propagation using locally supplied sensitivities. It does not estimate correlations, derive sensitivities, validate units, model nonlinear effects, quantify model bias, or infer a confidence probability from the coverage factor. Users must record the source, unit, calibration state and Type A/Type B basis for each component. A valid numerical result is not a calibration certificate or a claim of measurement traceability.

## Export

CSV includes the output value, combined and expanded standard uncertainty, coverage factor, method, whether a correlation matrix was explicitly supplied, and each component's sensitivity, standard uncertainty, signed output contribution and variance fraction. The correlation matrix itself is preserved in the export's metadata row as the user's input text. Text cells beginning with spreadsheet formula prefixes are neutralized; numeric cells remain numeric.

For correlated inputs, a component's variance fraction is a signed covariance contribution, not an independently attributable percentage. Negative fractions are valid and indicate covariance cancellation; positive fractions may exceed 100%, while all signed fractions sum to 100% up to floating-point rounding. The UI therefore uses a zero-centred diverging bar rather than clipping values to 0–100%.
