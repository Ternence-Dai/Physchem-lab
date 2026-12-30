/**
 * First-order GUM-style propagation for independent or caller-supplied correlated input quantities.
 * The caller supplies local sensitivity coefficients; units and derivatives
 * are intentionally not inferred by this module.
 */
function inspectOwnDescriptor(value, key, label) {
  try {
    return Object.getOwnPropertyDescriptor(value, key);
  } catch {
    throw new TypeError(label + " must have inspectable own data properties");
  }
}

function inspectOwnKeys(value, label) {
  try {
    return Reflect.ownKeys(value);
  } catch {
    throw new TypeError(label + " must have inspectable own properties");
  }
}

function inspectPrototype(value, label) {
  try {
    return Object.getPrototypeOf(value);
  } catch {
    throw new TypeError(label + " must have an inspectable prototype");
  }
}

function inspectArray(value, label, expectedKind = "array") {
  try {
    return Array.isArray(value);
  } catch {
    throw new TypeError(label + " must be an inspectable " + expectedKind);
  }
}

function inspectArrayLength(value, label) {
  if (!inspectArray(value, label, "array")) return null;
  let length;
  try {
    length = value.length;
  } catch {
    throw new TypeError(label + " must have an inspectable array length");
  }
  if (!Number.isInteger(length) || length < 0) {
    throw new TypeError(label + " must have a valid array length");
  }
  return length;
}

function ownDataValue(record, key, label) {
  const descriptor = inspectOwnDescriptor(record, key, label);
  if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
    throw new TypeError(label + "." + key + " must be an own data property");
  }
  return descriptor.value;
}

function assertPlainRecord(value, label) {
  if (!value || typeof value !== "object" ||
      inspectArray(value, label, "plain object")) {
    throw new TypeError(label + " must be a plain object");
  }
  const prototype = inspectPrototype(value, label);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(label + " must be a plain object");
  }
}

function assertExactKeys(value, expected, label) {
  const keys = inspectOwnKeys(value, label);
  if (keys.length !== expected.length || keys.some(key => typeof key !== "string" || !expected.includes(key))) {
    throw new TypeError(label + " contains missing or unsupported fields");
  }
}


function copyDenseArray(value, size, label) {
  const shapeLabel = label === "components" ? "dense array" : "dense matrix";
  if (inspectArrayLength(value, label) !== size) {
    throw new RangeError(label + " must be a dense array matching the component count");
  }
  try {
    if (inspectPrototype(value, label) !== Array.prototype) {
      throw new TypeError(label + " must be a standard dense array");
    }
    const keys = inspectOwnKeys(value, label);
    if (keys.length < size + 1) {
      throw new TypeError(label + " must be a " + shapeLabel + " of own data values");
    }
    if (keys.length > size + 1) {
      throw new TypeError(label + " must not contain extra properties");
    }
    const copy = [];
    for (let index = 0; index < size; index += 1) {
      const descriptor = inspectOwnDescriptor(value, String(index), label);
      if (!descriptor) {
        throw new TypeError(label + " must be a " + shapeLabel + " of own data values");
      }
      if (!descriptor.enumerable ||
          !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw new TypeError(label + " must contain only own data values");
      }
      copy.push(descriptor.value);
    }
    return copy;
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) throw error;
    throw new TypeError(label + " must contain only inspectable own data values");
  }
}

function validateCorrelationMatrix(value, size) {
  const matrixLength = inspectArrayLength(value, "correlationMatrix");
  if (matrixLength !== size) {
    throw new RangeError("correlationMatrix must be a square matrix matching the component count");
  }

  const rows = copyDenseArray(value, size, "correlationMatrix");
  const matrix = rows.map((row, rowIndex) => {
    const entries = copyDenseArray(
      row, size, "correlationMatrix row " + rowIndex
    );
    return entries.map((coefficient, columnIndex) => {
      if (typeof coefficient !== "number" || !Number.isFinite(coefficient) ||
          coefficient < -1 || coefficient > 1) {
        throw new RangeError("correlationMatrix coefficients must be finite numbers from -1 to 1");
      }
      if (rowIndex === columnIndex && coefficient !== 1) {
        throw new RangeError("correlationMatrix diagonal coefficients must equal 1");
      }
      return coefficient;
    });
  });

  for (let row = 0; row < size; row += 1) {
    for (let column = row + 1; column < size; column += 1) {
      const left = matrix[row][column];
      const right = matrix[column][row];
      if (Math.abs(left - right) > 1e-12) {
        throw new RangeError("correlationMatrix must be symmetric");
      }
      const symmetric = (left + right) / 2;
      matrix[row][column] = symmetric;
      matrix[column][row] = symmetric;
    }
  }

  // Cholesky factorization with semidefinite pivots.
  const lower = Array.from({ length: size }, () => Array(size).fill(0));
  const tolerance = 1e-12;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column <= row; column += 1) {
      let residual = matrix[row][column];
      for (let prior = 0; prior < column; prior += 1) {
        residual -= lower[row][prior] * lower[column][prior];
      }
      if (row === column) {
        if (residual < -tolerance) {
          throw new RangeError("correlationMatrix must be positive semidefinite");
        }
        lower[row][column] = Math.sqrt(Math.max(0, residual));
      } else if (lower[column][column] > tolerance) {
        lower[row][column] = residual / lower[column][column];
      } else if (Math.abs(residual) > tolerance) {
        throw new RangeError("correlationMatrix must be positive semidefinite");
      }
    }
  }

  return {
    matrix: Object.freeze(matrix.map(row => Object.freeze(row))),
    lower
  };
}

function correlatedNorm(lower, contributions) {
  const transformed = [];
  for (let column = 0; column < contributions.length; column += 1) {
    // Kahan summation limits cancellation error in L^T c.
    let sum = 0;
    let compensation = 0;
    for (let row = column; row < contributions.length; row += 1) {
      const term = lower[row][column] * contributions[row];
      const adjusted = term - compensation;
      const next = sum + adjusted;
      compensation = (next - sum) - adjusted;
      sum = next;
    }
    if (!Number.isFinite(sum)) {
      throw new RangeError("correlated uncertainty exceeds the finite numeric range");
    }
    transformed.push(sum);
  }
  return Math.hypot(...transformed);
}

/**
 * Propagate standard uncertainty through a first-order linear approximation.
 * Each component contains: name, sensitivity, standardUncertainty.
 */
export function propagateStandardUncertainty(input) {
  assertPlainRecord(input, "input");
  const inputKeys = inspectOwnKeys(input, "input");
  if (inputKeys.some(key => typeof key !== "string" ||
      !["value", "components", "coverageFactor", "correlationMatrix"].includes(key))) {
    throw new TypeError("input contains unsupported fields");
  }

  const value = ownDataValue(input, "value", "input");
  const components = ownDataValue(input, "components", "input");
  const coverageDescriptor = inspectOwnDescriptor(input, "coverageFactor", "input");
  const coverageFactor = coverageDescriptor
    ? ownDataValue(input, "coverageFactor", "input")
    : 2;

  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError("value must be a finite number");
  }
  const componentLength = inspectArrayLength(components, "components");
  if (componentLength === null || componentLength < 1 || componentLength > 100) {
    throw new RangeError("components must contain between 1 and 100 input quantities");
  }
  // Copy every component through own data descriptors before reading any
  // indexed value. Sparse slots, accessor-backed entries and hidden metadata
  // are rejected without executing caller-provided getters.
  const componentValues = copyDenseArray(components, componentLength, "components");
  if (typeof coverageFactor !== "number" || !Number.isFinite(coverageFactor) || coverageFactor <= 0) {
    throw new RangeError("coverageFactor must be a finite positive number");
  }

  // Validate component container shape before looking at correlation data so
  // malformed primary inputs fail deterministically at their own boundary.
  const correlationDescriptor = inspectOwnDescriptor(input, "correlationMatrix", "input");
  const correlation = correlationDescriptor
    ? validateCorrelationMatrix(ownDataValue(input, "correlationMatrix", "input"), componentValues.length)
    : null;

  const names = new Set();
  const validated = [];
  const contributions = [];

  for (let index = 0; index < componentValues.length; index += 1) {
    const component = componentValues[index];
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

  // Math.hypot scales internally. With correlations, R = L L^T and
  // u_c = ||L^T c||, where c_i = (partial y / partial x_i) * u(x_i).
  const standardUncertainty = correlation
    ? correlatedNorm(correlation.lower, contributions)
    : Math.hypot(...contributions);
  const expandedUncertainty = coverageFactor * standardUncertainty;
  if (!Number.isFinite(standardUncertainty) || !Number.isFinite(expandedUncertainty)) {
    throw new RangeError("propagated uncertainty exceeds the finite numeric range");
  }

  // A normalized variance budget divides each component covariance
  // contribution by the total propagated variance. When the total standard
  // uncertainty is exactly zero (for example, equal contributions under
  // perfect anticorrelation), that ratio is undefined, not 0%.
  const normalizedContributions = standardUncertainty === 0
    ? null
    : contributions.map(contribution => contribution / standardUncertainty);
  const budget = validated.map((component, index) => {
    let varianceFraction = null;
    if (normalizedContributions !== null) {
      varianceFraction = normalizedContributions[index] ** 2;
      if (correlation) {
        let correlatedContribution = 0;
        for (let column = 0; column < normalizedContributions.length; column += 1) {
          correlatedContribution += correlation.matrix[index][column] * normalizedContributions[column];
        }
        // Correlated component fractions are signed because covariance can
        // reduce an individual input's net contribution to total variance.
        varianceFraction = normalizedContributions[index] * correlatedContribution;
      }
      if (!Number.isFinite(varianceFraction)) {
        throw new RangeError("normalized variance contribution exceeds the finite numeric range");
      }
    }
    return Object.freeze({ ...component, varianceFraction });
  });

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
    method: correlation
      ? "first-order sensitivity-coefficient propagation; correlated inputs"
      : "first-order sensitivity-coefficient propagation; independent inputs",
    ...(correlation ? { correlationMatrix: correlation.matrix } : {}),
    value,
    standardUncertainty,
    expandedUncertainty,
    coverageFactor,
    relativeStandardUncertainty,
    relativeStandardUncertaintyPercent,
    components: Object.freeze(budget)
  });
}
