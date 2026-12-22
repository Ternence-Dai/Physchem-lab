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
 * Read an array only through its own data descriptors. Imported/constructed
 * scientific inputs are data, not executable caller logic: array getters,
 * sparse slots, symbols and extra properties are rejected before access.
 */
function denseArrayValues(value, expectedLength, label, lengthError) {
  if (!Array.isArray(value) || value.length !== expectedLength) {
    throw new RangeError(lengthError);
  }
  let keys;
  try {
    keys = Reflect.ownKeys(value);
  } catch {
    throw new TypeError(label + " must be a dense array of own data values");
  }
  if (keys.length !== expectedLength + 1 ||
      !keys.includes("length") ||
      keys.some(key => typeof key !== "string" ||
        (key !== "length" && !/^(0|[1-9]\d*)$/.test(key)))) {
    throw new TypeError(label + " must be a dense array of own data values");
  }

  const values = [];
  for (let index = 0; index < expectedLength; index += 1) {
    let descriptor;
    try {
      descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    } catch {
      throw new TypeError(label + " must be a dense array of own data values");
    }
    if (!descriptor || !descriptor.enumerable ||
        !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
      throw new TypeError(label + " must be a dense array of own data values");
    }
    values.push(descriptor.value);
  }
  return values;
}

function validateCorrelationMatrix(value, size) {
  const rows = denseArrayValues(
    value,
    size,
    "correlationMatrix",
    "correlationMatrix must be a square matrix matching the component count"
  );

  const matrix = [];
  for (let rowIndex = 0; rowIndex < size; rowIndex += 1) {
    const row = denseArrayValues(
      rows[rowIndex],
      size,
      "correlationMatrix dense matrix row " + rowIndex,
      "correlationMatrix must be a square matrix matching the component count"
    );
    const normalizedRow = [];
    for (let columnIndex = 0; columnIndex < size; columnIndex += 1) {
      const coefficient = row[columnIndex];
      if (typeof coefficient !== "number" || !Number.isFinite(coefficient) ||
          coefficient < -1 || coefficient > 1) {
        throw new RangeError("correlationMatrix coefficients must be finite numbers from -1 to 1");
      }
      if (rowIndex === columnIndex && coefficient !== 1) {
        throw new RangeError("correlationMatrix diagonal coefficients must equal 1");
      }
      normalizedRow.push(coefficient);
    }
    matrix.push(normalizedRow);
  }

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
  const inputKeys = Reflect.ownKeys(input);
  if (inputKeys.some(key => typeof key !== "string" ||
      !["value", "components", "coverageFactor", "correlationMatrix"].includes(key))) {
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
  const componentValues = denseArrayValues(
    components,
    components.length,
    "components",
    "components must contain between 1 and 100 independent input quantities"
  );
  if (typeof coverageFactor !== "number" || !Number.isFinite(coverageFactor) || coverageFactor <= 0) {
    throw new RangeError("coverageFactor must be a finite positive number");
  }
  const hasCorrelationMatrix = Object.prototype.hasOwnProperty.call(input, "correlationMatrix");
  const correlation = hasCorrelationMatrix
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

  const normalizedContributions = standardUncertainty === 0
    ? contributions.map(() => 0)
    : contributions.map(contribution => contribution / standardUncertainty);
  const budget = validated.map((component, index) => {
    let varianceFraction = normalizedContributions[index] ** 2;
    if (correlation && standardUncertainty !== 0) {
      let correlatedContribution = 0;
      for (let column = 0; column < normalizedContributions.length; column += 1) {
        correlatedContribution += correlation.matrix[index][column] * normalizedContributions[column];
      }
      // Correlated component fractions are signed because covariance can
      // reduce an individual input's net contribution to total variance.
      varianceFraction = normalizedContributions[index] * correlatedContribution;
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
