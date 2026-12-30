import test from "node:test";
import assert from "node:assert/strict";
import { propagateStandardUncertainty } from "../src/domain/index.js";

test("propagates independent input uncertainties using sensitivity coefficients", () => {
  // y = x + 2z; u(x)=0.3 and u(z)=0.4, hence u(y)=sqrt(0.3² + 0.8²).
  const result = propagateStandardUncertainty({
    value: 12,
    components: [
      { name: "x", sensitivity: 1, standardUncertainty: 0.3 },
      { name: "z", sensitivity: 2, standardUncertainty: 0.4 }
    ]
  });
  assert.ok(Math.abs(result.standardUncertainty - Math.hypot(0.3, 0.8)) < 1e-14);
  assert.equal(result.coverageFactor, 2);
  assert.ok(Math.abs(result.expandedUncertainty - 2 * Math.hypot(0.3, 0.8)) < 1e-14);
  assert.equal(result.relativeStandardUncertainty, result.standardUncertainty / 12);
  assert.equal(result.components[1].signedOutputContribution, 0.8);
  assert.ok(Math.abs(result.components.reduce((sum, item) => sum + item.varianceFraction, 0) - 1) < 1e-14);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.components), true);
});

test("preserves signed sensitivity contributions and supports zero uncertainty", () => {
  const result = propagateStandardUncertainty({
    value: -5,
    coverageFactor: 1.96,
    components: [
      { name: "temperature", sensitivity: -2, standardUncertainty: 0.25 },
      { name: "calibration", sensitivity: 3, standardUncertainty: 0 }
    ]
  });
  assert.equal(result.components[0].signedOutputContribution, -0.5);
  assert.equal(result.standardUncertainty, 0.5);
  assert.equal(result.expandedUncertainty, 0.98);
  assert.equal(result.components[1].varianceFraction, 0);
});

test("uses scaled hypot for large uncertainty budgets without squaring overflow", () => {
  const result = propagateStandardUncertainty({
    value: 1e308,
    components: [
      { name: "a", sensitivity: 1, standardUncertainty: 1e308 },
      { name: "b", sensitivity: 1, standardUncertainty: 1e308 }
    ],
    coverageFactor: 1
  });
  assert.ok(Number.isFinite(result.standardUncertainty));
  assert.ok(Math.abs(result.standardUncertainty / (Math.SQRT2 * 1e308) - 1) < 1e-14);
});


test("rejects relative uncertainty ratios and percentages outside the finite numeric range", () => {
  assert.throws(() => propagateStandardUncertainty({
    value: Number.MIN_VALUE,
    components: [{ name: "resolution", sensitivity: 1, standardUncertainty: 1 }]
  }), /relative standard uncertainty exceeds the finite numeric range/);

  // The ratio itself is finite (~1e308), but expressing it as a percentage
  // would overflow binary64. Do not serialize Infinity as an ambiguous JSON null.
  assert.throws(() => propagateStandardUncertainty({
    value: 1e-308,
    components: [{ name: "resolution", sensitivity: 1, standardUncertainty: 1 }]
  }), /relative standard uncertainty percentage exceeds the finite numeric range/);
});

test("returns null relative uncertainty for a zero-valued output", () => {
  const result = propagateStandardUncertainty({
    value: 0,
    components: [{ name: "offset", sensitivity: 1, standardUncertainty: 0.2 }]
  });
  assert.equal(result.standardUncertainty, 0.2);
  assert.equal(result.relativeStandardUncertainty, null);
  assert.equal(result.relativeStandardUncertaintyPercent, null);
});

test("rejects incomplete, ambiguous, invalid and unsafe uncertainty budgets", () => {
  const good = {
    value: 1,
    components: [{ name: "x", sensitivity: 1, standardUncertainty: 0.1 }]
  };
  assert.throws(() => propagateStandardUncertainty({ ...good, value: Infinity }), /finite number/);
  assert.throws(() => propagateStandardUncertainty({ ...good, coverageFactor: 0 }), /positive number/);
  assert.throws(() => propagateStandardUncertainty({ ...good, correlation: [[1]] }), /unsupported fields/);
  assert.throws(() => propagateStandardUncertainty({
    ...good,
    components: [
      { name: "x", sensitivity: 1, standardUncertainty: 0.1 },
      { name: "x", sensitivity: 2, standardUncertainty: 0.2 }
    ]
  }), /unique/);
  assert.throws(() => propagateStandardUncertainty({
    ...good,
    components: [{ name: "x", sensitivity: 1, standardUncertainty: -0.1 }]
  }), /non-negative/);
  assert.throws(() => propagateStandardUncertainty({
    ...good,
    components: [{ name: "x", sensitivity: Infinity, standardUncertainty: 0.1 }]
  }), /sensitivity.*finite/);
  const sparse = [];
  sparse.length = 1;
  assert.throws(() => propagateStandardUncertainty({ value: 1, components: sparse }), /dense array/);
  assert.throws(() => propagateStandardUncertainty({
    value: 1,
    components: [{ name: "x", sensitivity: 1e308, standardUncertainty: 10 }]
  }), /finite numeric range/);
});

test("rejects property accessors instead of evaluating hidden caller logic", () => {
  const component = { name: "x", sensitivity: 1 };
  Object.defineProperty(component, "standardUncertainty", {
    enumerable: true,
    get() { throw new Error("must not run"); }
  });
  assert.throws(() => propagateStandardUncertainty({ value: 1, components: [component] }), /own data property/);
});

 
test("propagates correlated input uncertainty through a validated correlation matrix", () => {
  // y = x + z; rho(x,z)=0.5, so u^2(y)=0.3^2+0.4^2+2*0.5*0.3*0.4=0.37.
  const result = propagateStandardUncertainty({
    value: 12,
    components: [
      { name: "x", sensitivity: 1, standardUncertainty: 0.3 },
      { name: "z", sensitivity: 1, standardUncertainty: 0.4 }
    ],
    correlationMatrix: [[1, 0.5], [0.5, 1]]
  });
  assert.ok(Math.abs(result.standardUncertainty - Math.sqrt(0.37)) < 1e-14);
  assert.match(result.method, /correlated inputs/);
  assert.deepEqual(result.correlationMatrix, [[1, 0.5], [0.5, 1]]);
  assert.ok(Math.abs(result.components.reduce((sum, item) => sum + item.varianceFraction, 0) - 1) < 1e-14);
  assert.ok(result.components.every(item => Number.isFinite(item.varianceFraction)));
});

test("negative and perfect anticorrelation reduce propagated uncertainty without invalid variance", () => {
  const partial = propagateStandardUncertainty({
    value: 10,
    components: [
      { name: "x", sensitivity: 1, standardUncertainty: 1 },
      { name: "z", sensitivity: 1, standardUncertainty: 1 }
    ],
    correlationMatrix: [[1, -0.5], [-0.5, 1]]
  });
  assert.equal(partial.standardUncertainty, 1);

  const cancelled = propagateStandardUncertainty({
    value: 10,
    components: [
      { name: "x", sensitivity: 1, standardUncertainty: 1 },
      { name: "z", sensitivity: 1, standardUncertainty: 1 }
    ],
    correlationMatrix: [[1, -1], [-1, 1]]
  });
  assert.equal(cancelled.standardUncertainty, 0);
  assert.ok(cancelled.components.every(item => item.varianceFraction === null));
});

test("rejects malformed, asymmetric, non-unit-diagonal and non-PSD correlation matrices", () => {
  const components = [
    { name: "x", sensitivity: 1, standardUncertainty: 1 },
    { name: "y", sensitivity: 1, standardUncertainty: 1 }
  ];
  const base = { value: 1, components };
  assert.throws(() => propagateStandardUncertainty({
    ...base, correlationMatrix: [[1]]
  }), /square matrix/);
  assert.throws(() => propagateStandardUncertainty({
    ...base, correlationMatrix: [[1, 0.5], [0.2, 1]]
  }), /symmetric/);
  assert.throws(() => propagateStandardUncertainty({
    ...base, correlationMatrix: [[0.9, 0.5], [0.5, 1]]
  }), /diagonal coefficients must equal 1/);
  assert.throws(() => propagateStandardUncertainty({
    ...base, correlationMatrix: [[1, 1.01], [1.01, 1]]
  }), /from -1 to 1/);

  const sparse = [[1, 0], [0, 1]];
  delete sparse[1][0];
  assert.throws(() => propagateStandardUncertainty({
    ...base, correlationMatrix: sparse
  }), /dense matrix/);

  assert.throws(() => propagateStandardUncertainty({
    value: 1,
    components: [
      { name: "a", sensitivity: 1, standardUncertainty: 1 },
      { name: "b", sensitivity: 1, standardUncertainty: 1 },
      { name: "c", sensitivity: 1, standardUncertainty: 1 }
    ],
    correlationMatrix: [[1, -1, -1], [-1, 1, -1], [-1, -1, 1]]
  }), /positive semidefinite/);
});

test("correlation matrix must be composed of own data values rather than accessors", () => {
  const row = [1, 0.5];
  Object.defineProperty(row, "1", {
    enumerable: true,
    configurable: true,
    get() { throw new Error("must not run"); }
  });
  assert.throws(() => propagateStandardUncertainty({
    value: 1,
    components: [
      { name: "x", sensitivity: 1, standardUncertainty: 0.1 },
      { name: "y", sensitivity: 1, standardUncertainty: 0.1 }
    ],
    correlationMatrix: [row, [0.5, 1]]
  }), /own data values/);
});


test("correlation matrix rejects outer-row accessors without invoking getters", () => {
  let getterCalls = 0;
  const matrix = [[1, 0.5], [0.5, 1]];
  Object.defineProperty(matrix, "0", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      throw new Error("outer matrix getter must not run");
    }
  });

  assert.throws(() => propagateStandardUncertainty({
    value: 1,
    components: [
      { name: "x", sensitivity: 1, standardUncertainty: 0.1 },
      { name: "y", sensitivity: 1, standardUncertainty: 0.1 }
    ],
    correlationMatrix: matrix
  }), /own data values/);
  assert.equal(getterCalls, 0);
});

test("correlation matrix and rows reject hidden, symbol and custom properties", () => {
  const components = [
    { name: "x", sensitivity: 1, standardUncertainty: 0.1 },
    { name: "y", sensitivity: 1, standardUncertainty: 0.1 }
  ];
  const base = { value: 1, components };

  const rowWithExtra = [[1, 0.5], [0.5, 1]];
  rowWithExtra[0].metadata = "must not be ignored";
  assert.throws(() => propagateStandardUncertainty({
    ...base, correlationMatrix: rowWithExtra
  }), /extra properties/);

  const matrixWithHidden = [[1, 0.5], [0.5, 1]];
  Object.defineProperty(matrixWithHidden, "metadata", { value: true });
  assert.throws(() => propagateStandardUncertainty({
    ...base, correlationMatrix: matrixWithHidden
  }), /extra properties/);

  const matrixWithSymbol = [[1, 0.5], [0.5, 1]];
  matrixWithSymbol[Symbol("metadata")] = true;
  assert.throws(() => propagateStandardUncertainty({
    ...base, correlationMatrix: matrixWithSymbol
  }), /extra properties/);

  const customPrototype = [[1, 0.5], [0.5, 1]];
  Object.setPrototypeOf(customPrototype, Object.create(Array.prototype));
  assert.throws(() => propagateStandardUncertainty({
    ...base, correlationMatrix: customPrototype
  }), /standard dense array/);
});

test("component arrays reject accessors and extra hidden properties before reading entries", () => {
  let getterCalls = 0;
  const components = [
    { name: "x", sensitivity: 1, standardUncertainty: 0.1 }
  ];
  Object.defineProperty(components, "0", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      throw new Error("component array getter must not run");
    }
  });

  assert.throws(() => propagateStandardUncertainty({
    value: 1,
    components
  }), /components must contain only own data values/);
  assert.equal(getterCalls, 0);

  const withHiddenMetadata = [
    { name: "x", sensitivity: 1, standardUncertainty: 0.1 }
  ];
  Object.defineProperty(withHiddenMetadata, "metadata", {
    value: "not part of the scientific budget"
  });
  assert.throws(() => propagateStandardUncertainty({
    value: 1,
    components: withHiddenMetadata
  }), /components must not contain extra properties/);
});

test("component shape is validated before correlation-matrix dimensions are inspected", () => {
  assert.throws(() => propagateStandardUncertainty({
    value: 1,
    components: null,
    correlationMatrix: [[1]]
  }), /components must contain between 1 and 100/);
});


test("normalizes revoked proxies at object, component-array, component and correlation-array boundaries", () => {
  const validComponent = { name: "x", sensitivity: 1, standardUncertainty: 0.1 };
  const validInput = {
    value: 1,
    components: [validComponent]
  };

  const revokedInput = Proxy.revocable(validInput, {});
  revokedInput.revoke();
  assert.throws(
    () => propagateStandardUncertainty(revokedInput.proxy),
    /input must be an inspectable plain object/
  );

  const revokedComponents = Proxy.revocable([validComponent], {});
  revokedComponents.revoke();
  assert.throws(
    () => propagateStandardUncertainty({ value: 1, components: revokedComponents.proxy }),
    /components must be an inspectable array/
  );

  const revokedComponent = Proxy.revocable(validComponent, {});
  revokedComponent.revoke();
  assert.throws(
    () => propagateStandardUncertainty({ value: 1, components: [revokedComponent.proxy] }),
    /components\[0\] must be an inspectable plain object/
  );

  const revokedMatrix = Proxy.revocable([[1]], {});
  revokedMatrix.revoke();
  assert.throws(
    () => propagateStandardUncertainty({
      value: 1,
      components: [validComponent],
      correlationMatrix: revokedMatrix.proxy
    }),
    /correlationMatrix must be an inspectable array/
  );

  const revokedRow = Proxy.revocable([1], {});
  revokedRow.revoke();
  assert.throws(
    () => propagateStandardUncertainty({
      value: 1,
      components: [validComponent],
      correlationMatrix: [revokedRow.proxy]
    }),
    /correlationMatrix row 0 must be an inspectable array/
  );
});


test("zero total variance marks every normalized variance share as undefined", () => {
  const result = propagateStandardUncertainty({
    value: 10,
    components: [
      { name: "x", sensitivity: 1, standardUncertainty: 1 },
      { name: "z", sensitivity: 1, standardUncertainty: 1 }
    ],
    correlationMatrix: [[1, -1], [-1, 1]]
  });
  assert.equal(result.standardUncertainty, 0);
  assert.equal(result.expandedUncertainty, 0);
  assert.deepEqual(result.components.map(item => item.varianceFraction), [null, null]);
});

test("zero independent uncertainties do not report fabricated zero-percent shares", () => {
  const result = propagateStandardUncertainty({
    value: 10,
    components: [
      { name: "x", sensitivity: 1, standardUncertainty: 0 },
      { name: "z", sensitivity: -2, standardUncertainty: 0 }
    ]
  });
  assert.equal(result.standardUncertainty, 0);
  assert.deepEqual(result.components.map(item => item.varianceFraction), [null, null]);
});
