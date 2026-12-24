const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function loadMiniProgramDomain() {
  const module = { exports: {} };
  const source = fs.readFileSync(
    path.join(__dirname, "../miniprogram/utils/domain.js"),
    "utf8"
  );
  vm.runInNewContext(source, {
    module,
    exports: module.exports,
    Math,
    Number,
    Error
  }, { filename: "miniprogram/utils/domain.js", timeout: 1000 });
  return module.exports;
}

const domain = loadMiniProgramDomain();

test("Nernst potential matches a 25 °C one-electron reference vector", () => {
  const value = domain.nernstPotentialFromLog10Quotient({
    standardPotentialV: 0.34,
    electronCount: 1,
    log10ReactionQuotient: 1,
    temperatureK: 298.15
  });
  assert.ok(Math.abs(value - 0.28084065031318817) < 1e-12);
});

test("Nernst potential is E° at standard reaction quotient", () => {
  const value = domain.nernstPotentialFromLog10Quotient({
    standardPotentialV: -0.76,
    electronCount: 2,
    log10ReactionQuotient: 0,
    temperatureK: 373.15
  });
  assert.equal(value, -0.76);
});

test("Nernst potential respects electron count and temperature", () => {
  const value = domain.nernstPotentialFromLog10Quotient({
    standardPotentialV: 0.34,
    electronCount: 2,
    log10ReactionQuotient: 6,
    temperatureK: 310.15
  });
  assert.ok(Math.abs(value - 0.15537877941943964) < 1e-12);
});

test("Nernst input validation rejects invalid physical parameters", () => {
  const base = {
    standardPotentialV: 0.34,
    electronCount: 1,
    log10ReactionQuotient: 1,
    temperatureK: 298.15
  };
  assert.throws(() => domain.nernstPotentialFromLog10Quotient({ ...base, electronCount: 0 }), /电子转移数必须大于 0/);
  assert.throws(() => domain.nernstPotentialFromLog10Quotient({ ...base, electronCount: 1.5 }), /电子转移数必须是正整数/);
  assert.throws(() => domain.nernstPotentialFromLog10Quotient({ ...base, temperatureK: 0 }), /温度\s*必须大于 0/);
  assert.throws(() => domain.nernstPotentialFromLog10Quotient({ ...base, log10ReactionQuotient: Infinity }), /反应商对数\s*必须是有限数值/);
  assert.throws(() => domain.nernstPotentialFromLog10Quotient({ ...base, standardPotentialV: NaN }), /标准电势\s*必须是有限数值/);
});
