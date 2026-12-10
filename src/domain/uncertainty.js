/**
 * First-order GUM-style propagation for mutually independent input quantities.
 * The caller supplies local sensitivity coefficients; units and derivatives
 * are intentionally not inferred by this module.
 */
function ownDataValue(record, key, label) {
  const descriptor = Object.getOwnPropertyDescriptor(record, key);
  if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
    throw new TypeError(label + "." + key + " must be an own data property");
  }
  return descriptor.value;
}

function assertPlainRecord(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) {
    throw new TypeError(label + " must be a plain object");
  }
}

function assertExactKeys(value, expected, label) {
  const keys = Reflect.ownKeys(value);
  if (keys.length !== expected.length || keys.some(key => typeof key !== "string" || !expected.includes(key))) {
    throw new TypeError(label + " contains missing or unsupported fields");
  }
}

/**
 * Propagate standard uncertainty through a first-order linear approximation.
 * Each component contains: name, sensitivity, standardUncertainty.
 */
export function propagateStandardUncertainty(input) {
  assertPlainRecord(input, "input");
  const inputKeys = Reflect.ownKeys(input);
  if (inputKeys.some(key => typeof key !== "string" ||
      !["value", "components", "coverageFactor"].includes(key))) {
    throw new TypeError("input contains unsupported fields");
  }

  const value = ownDataValue(input, "value", "input");
  const components = ownDataValue(input, "components", "input");
  const coverageFactor = Object.prototype.hasOwnProperty.call(input, "coverageFactor")
    ? ownDataValue(input, "coverageFactor", "input")
    : 2;

  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError("value must be a finite number");
  }
  if (!Array.isArray(components) || components.length < 1 || components.length > 100) {
    throw new RangeError("components must contain between 1 and 100 independent input quantities");
  }
  if (typeof coverageFactor !== "number" || !Number.isFinite(coverageFactor) || coverageFactor <= 0) {
    throw new RangeError("coverageFactor must be a finite positive number");
  }

  const names = new Set();
  const validated = [];
  const contributions = [];

  for (let index = 0; index < components.length; index += 1) {
    if (!Object.prototype.hasOwnProperty.call(components, index)) {
      throw new TypeError("components must be a dense array");
    }
    const component = components[index];
    assertPlainRecord(component, "components[" + index + "]");
    assertExactKeys(component, ["name", "sensitivity", "standardUncertainty"], "components[" + index + "]");

    const name = ownDataValue(component, "name", "components[" + index + "]");
    const sensitivity = ownDataValue(component, "sensitivity", "components[" + index + "]");
    const standardUncertainty = ownDataValue(component, "standardUncertainty", "components[" + index + "]");

    if (typeof name !== "string" || !name.trim() || name !== name.trim() ||
        name.length > 80 || /[\x00-\x1f\x7f]/.test(name)) {
      throw new TypeError("component name must be trimmed, non-empty text of at most 80 characters");
    }
    if (names.has(name)) throw new RangeError("component names must be unique");
    names.add(name);
    if (typeof sensitivity !== "number" || !Number.isFinite(sensitivity)) {
      throw new TypeError("sensitivity for " + name + " must be finite");
    }
    if (typeof standardUncertainty !== "number" ||
        !Number.isFinite(standardUncertainty) || standardUncertainty < 0) {
      throw new RangeError("standard uncertainty for " + name + " must be finite and non-negative");
    }

    const signedOutputContribution = sensitivity * standardUncertainty;
    if (!Number.isFinite(signedOutputContribution)) {
      throw new RangeError("uncertainty contribution for " + name + " exceeds the finite numeric range");
    }
    contributions.push(signedOutputContribution);
    validated.push({ name, sensitivity, standardUncertainty, signedOutputContribution });
  }

  // Math.hypot scales internally, avoiding overflow from naively summing c_i².
  const standardUncertainty = Math.hypot(...contributions);
  const expandedUncertainty = coverageFactor * standardUncertainty;
  if (!Number.isFinite(standardUncertainty) || !Number.isFinite(expandedUncertainty)) {
    throw new RangeError("propagated uncertainty exceeds the finite numeric range");
  }

  const budget = validated.map(component => Object.freeze({
    ...component,
    varianceFraction: standardUncertainty === 0
      ? 0
      : (component.signedOutputContribution / standardUncertainty) ** 2
  }));

  let relativeStandardUncertainty = null;
  let relativeStandardUncertaintyPercent = null;
  if (value !== 0) {
    relativeStandardUncertainty = standardUncertainty / Math.abs(value);
    if (!Number.isFinite(relativeStandardUncertainty)) {
      throw new RangeError("relative standard uncertainty exceeds the finite numeric range");
    }
    relativeStandardUncertaintyPercent = relativeStandardUncertainty * 100;
    if (!Number.isFinite(relativeStandardUncertaintyPercent)) {
      throw new RangeError("relative standard uncertainty percentage exceeds the finite numeric range");
    }
  }

  return Object.freeze({
    method: "first-order sensitivity-coefficient propagation; independent inputs",
    value,
    standardUncertainty,
    expandedUncertainty,
    coverageFactor,
    relativeStandardUncertainty,
    relativeStandardUncertaintyPercent,
    components: Object.freeze(budget)
  });
}
