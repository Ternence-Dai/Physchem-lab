function resolveExperimentRoute(options, experiments) {
  if (!options || typeof options !== "object" ||
      typeof options.id !== "string" || options.id.trim() === "") {
    return { valid: false, reason: "missing-id" };
  }

  if (!Array.isArray(experiments)) {
    return { valid: false, reason: "catalogue-unavailable" };
  }

  const id = options.id.trim();
  const experiment = experiments.find(item => item && item.id === id);
  if (!experiment) return { valid: false, reason: "unknown-experiment" };

  return { valid: true, experiment };
}

module.exports = { resolveExperimentRoute };
