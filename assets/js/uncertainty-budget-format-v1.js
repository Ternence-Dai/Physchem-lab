export function parseFiniteInput(value) {
  if (typeof value === "string" && value.trim() === "") return NaN;
  if (typeof value !== "string" && typeof value !== "number") return NaN;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : NaN;
}

export function varianceBarPresentation(fraction, maximumAbsoluteFraction) {
  if (!Number.isFinite(fraction) || !Number.isFinite(maximumAbsoluteFraction) || maximumAbsoluteFraction < 0) {
    throw new RangeError("variance contribution and scale must be finite; scale must be non-negative");
  }
  return {
    direction: fraction < 0 ? "negative" : "positive",
    widthPercent: maximumAbsoluteFraction === 0
      ? 0
      : 50 * Math.min(1, Math.abs(fraction) / maximumAbsoluteFraction),
    signedPercent: fraction * 100
  };
}

export function csvCell(value) {
  let text = String(value ?? "");
  if (typeof value === "string" && /^[\s]*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}
