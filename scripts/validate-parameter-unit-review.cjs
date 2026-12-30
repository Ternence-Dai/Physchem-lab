'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const read = path => fs.readFileSync(path, 'utf8');

const html = read('index.html');
const app = read('assets/js/legacy-app.js');
const css = read('assets/css/parameter-unit-review.css');
const worker = read('service-worker.js');
const helper = read('src/domain/parameter-unit-review.js');
const uncertaintyDomain = read('src/domain/uncertainty.js');
const uncertaintyBudgetUi = read('assets/js/uncertainty-budget-v1.js');
const domain = read('src/domain/index.js');
const manifest = JSON.parse(read('data/experiment-evidence-manifest.json'));
const archiveTests = read('test/archive-migration-registry.test.js');
const unitTests = read('test/parameter-unit-review.test.js');
const packageJson = JSON.parse(read('package.json'));
const verify = read('scripts/verify.cjs');
const workflow = read('.github/workflows/validate.yml');

const unresolved = manifest.experiments.flatMap(experiment =>
  experiment.parameters.filter(parameter => parameter.unitEvidence === 'not_specified_requires_review')
    .map(parameter => experiment.id + '.' + parameter.key)
).sort();
assert.deepEqual(unresolved, ['k13.k', 'k27.A'],
  'the evidence manifest must retain exactly the two unresolved units');

assert.ok(helper.includes('k13: Object.freeze') && helper.includes('k27: Object.freeze'),
  'the unit-review registry must identify the two exact fields');
assert.ok(helper.includes('not_specified_requires_review') && helper.includes('单位未提供 · 待核验'),
  'unit status must be explicit');
assert.ok(!helper.includes('unit:'),
  'the review registry must not assign or infer any physical unit');
assert.ok(domain.includes('parameterUnitReview') && domain.includes('validateParameterUnitReviewSnapshot'),
  'the domain archive validator must accept only a valid unit-review snapshot');
assert.ok(uncertaintyDomain.includes('const normalizedContributions = standardUncertainty === 0') &&
  uncertaintyDomain.includes('    ? null\n    : contributions.map') &&
  uncertaintyDomain.includes('normalized variance contribution exceeds'),
  'zero-total-variance shares must remain undefined and non-finite normalized shares must be rejected');
assert.ok(uncertaintyBudgetUi.includes('component.varianceFraction===null') &&
  uncertaintyBudgetUi.includes('不适用（总方差为0）') &&
  uncertaintyBudgetUi.includes('归一化贡献比例未定义'),
  'the budget UI must disclose undefined normalized shares rather than rendering 0%');
assert.ok(app.includes('parameter-unit-review-note') && app.includes('param-unit-review-badge') &&
  app.includes('单位待核验'),
  'the active parameter panel must display the unresolved unit state');
assert.ok(app.includes('parameterUnitReview:snapshot.parameterUnitReview') &&
  app.includes('createParameterUnitReviewSnapshot'),
  'new archive records must preserve the unit-review snapshot');
assert.ok(app.includes('w9-archive-unit-review') && app.includes('旧档案未记录单位状态快照'),
  'archive review must distinguish new snapshots from legacy records');

assert.ok(html.includes('parameter-unit-review.css?v=20261209-unit-review-v1') &&
  html.includes('legacy-app.js?v=20261222-bench-dock-stack-v1'),
  'the updated disclosure styles and UI runtime must be loaded');
assert.ok(css.includes('.parameter-unit-review-note') &&
  css.includes('.param-unit-review-badge') && css.includes('.w9-archive-unit-review'),
  'warning state must have control-panel and archive styling');
assert.ok(worker.includes("const CACHE = 'physchem-v25'") &&
  worker.includes('./assets/css/parameter-unit-review.css?v=20261209-unit-review-v1') &&
  worker.includes('./assets/css/instrument-workbench-v3.css?v=20261222-bench-dock-v1') &&
  worker.includes('./src/domain/parameter-unit-review.js') &&
  worker.includes('./src/domain/uncertainty.js'),
  'offline shell must cache exact new assets under a new generation');

assert.ok(packageJson.scripts.check.includes('validate-parameter-unit-review.cjs') &&
  verify.includes("'validate-parameter-unit-review.cjs'") &&
  workflow.includes('node scripts/validate-parameter-unit-review.cjs'),
  'npm check, unified verify and hosted validation must include the guard');
assert.ok(archiveTests.includes('unitReviewSnapshotRow') &&
  unitTests.includes('only the two evidence-register unresolved fields'),
  'tests must cover archive round trips and exact unresolved-key validation');

console.log('PhysChem unresolved parameter-unit disclosure and archive snapshot validation passed.');
