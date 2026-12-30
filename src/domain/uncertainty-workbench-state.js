const MAX_DIMENSION = 100;

function copySquareMatrix(matrix) {
  if (!Array.isArray(matrix) || matrix.length < 1 || matrix.length > MAX_DIMENSION) {
    throw new RangeError("correlation matrix must contain between 1 and 100 rows");
  }
  const size = matrix.length;
  const copy = matrix.map((row, rowIndex) => {
    if (!Array.isArray(row) || row.length !== size) {
      throw new RangeError("correlation matrix must be square");
    }
    return row.map((value, columnIndex) => {
      if (typeof value !== "number" || !Number.isFinite(value) || value < -1 || value > 1) {
        throw new RangeError("correlation coefficients must be finite numbers from -1 to 1");
      }
      if (rowIndex === columnIndex && value !== 1) {
        throw new RangeError("correlation matrix diagonal coefficients must equal 1");
      }
      return value;
    });
  });
  for (let row = 0; row < size; row += 1) {
    for (let column = row + 1; column < size; column += 1) {
      if (Math.abs(copy[row][column] - copy[column][row]) > 1e-12) {
        throw new RangeError("correlation matrix must be symmetric");
      }
    }
  }
  return copy;
}

/** Add a new input that is independent of all existing inputs. */
export function addIndependentCorrelationDimension(matrix) {
  const copy = copySquareMatrix(matrix);
  if (copy.length >= MAX_DIMENSION) {
    throw new RangeError("correlation matrix dimension limit reached");
  }
  const next = copy.map(row => [...row, 0]);
  next.push(Array.from({ length: copy.length + 1 }, (_, index) =>
    index === copy.length ? 1 : 0
  ));
  return next;
}

/** Remove one input while preserving the remaining pairwise coefficients. */
export function removeCorrelationDimension(matrix, index) {
  const copy = copySquareMatrix(matrix);
  if (copy.length <= 1) {
    throw new RangeError("at least one correlation dimension must remain");
  }
  if (!Number.isSafeInteger(index) || index < 0 || index >= copy.length) {
    throw new RangeError("correlation dimension index is out of range");
  }
  return copy
    .filter((_, rowIndex) => rowIndex !== index)
    .map(row => row.filter((_, columnIndex) => columnIndex !== index));
}
