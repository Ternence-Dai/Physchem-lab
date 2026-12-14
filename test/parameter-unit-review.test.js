import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getParameterUnitReview,
  listParameterUnitReview,
  createParameterUnitReviewSnapshot,
  validateParameterUnitReviewSnapshot
} from '../src/domain/parameter-unit-review.js';

test('only the two evidence-register unresolved fields receive a unit-review warning', () => {
  const k13 = getParameterUnitReview('k13', 'k');
  const k27 = getParameterUnitReview('k27', 'A');
  assert.equal(k13.label, '本征活性 k');
  assert.equal(k27.label, '吸收强度 A');
  assert.equal(k13.status, 'not_specified_requires_review');
  assert.equal(k27.status, 'not_specified_requires_review');
  assert.equal(k13.warning, '单位未提供 · 待核验');
  assert.equal(k27.warning, '单位未提供 · 待核验');
  assert.equal(Object.prototype.hasOwnProperty.call(k13, 'unit'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(k27, 'unit'), false);
  assert.equal(getParameterUnitReview('k13', 'A'), null);
  assert.equal(getParameterUnitReview('p1', 'v0'), null);
});

test('the per-experiment review list is exact and ordered', () => {
  assert.deepEqual(listParameterUnitReview('k13').map(item => item.key), ['k']);
  assert.deepEqual(listParameterUnitReview('k27').map(item => item.key), ['A']);
  assert.deepEqual(listParameterUnitReview('p1'), []);
});

test('archive snapshot stores only the unresolved parameter keys', () => {
  assert.deepEqual(createParameterUnitReviewSnapshot('k13'),
    { schemaVersion: 1, unresolvedKeys: ['k'] });
  assert.deepEqual(createParameterUnitReviewSnapshot('k27'),
    { schemaVersion: 1, unresolvedKeys: ['A'] });
  assert.equal(createParameterUnitReviewSnapshot('p1'), null);
});

test('archive snapshot validation refuses accessors and hidden metadata without executing getters', () => {
  let getterCalls = 0;
  const schemaAccessor = { unresolvedKeys: ['k'] };
  Object.defineProperty(schemaAccessor, 'schemaVersion', {
    enumerable: true,
    get() {
      getterCalls += 1;
      return 1;
    }
  });
  assert.equal(validateParameterUnitReviewSnapshot('k13', schemaAccessor), false);
  assert.equal(getterCalls, 0);

  const keysAccessor = { schemaVersion: 1 };
  Object.defineProperty(keysAccessor, 'unresolvedKeys', {
    enumerable: true,
    get() {
      getterCalls += 1;
      return ['k'];
    }
  });
  assert.equal(validateParameterUnitReviewSnapshot('k13', keysAccessor), false);
  assert.equal(getterCalls, 0);

  const nonEnumerableExtra = { schemaVersion: 1, unresolvedKeys: ['k'] };
  Object.defineProperty(nonEnumerableExtra, 'unit', { value: '1' });
  assert.equal(validateParameterUnitReviewSnapshot('k13', nonEnumerableExtra), false);

  const symbolExtra = { schemaVersion: 1, unresolvedKeys: ['k'] };
  symbolExtra[Symbol('hidden-metadata')] = true;
  assert.equal(validateParameterUnitReviewSnapshot('k13', symbolExtra), false);
});

test('archive snapshot validation accepts an exact null-prototype data record', () => {
  const snapshot = Object.assign(Object.create(null), {
    schemaVersion: 1,
    unresolvedKeys: ['k']
  });
  assert.equal(validateParameterUnitReviewSnapshot('k13', snapshot), true);
});

test('archive snapshot validation is bound to exact experiment and keys', () => {
  assert.equal(validateParameterUnitReviewSnapshot('k13',
    { schemaVersion: 1, unresolvedKeys: ['k'] }), true);
  assert.equal(validateParameterUnitReviewSnapshot('k27',
    { schemaVersion: 1, unresolvedKeys: ['A'] }), true);
  for (const candidate of [
    { schemaVersion: 1, unresolvedKeys: ['A'] },
    { schemaVersion: 2, unresolvedKeys: ['k'] },
    { schemaVersion: 1, unresolvedKeys: ['k', 'k'] },
    { schemaVersion: 1, unresolvedKeys: ['k'], unit: '1' },
    { schemaVersion: 1, unresolvedKeys: Object.assign(new Array(1), { 0: 'k', extra: true }) },
    null, ['k']
  ]) assert.equal(validateParameterUnitReviewSnapshot('k13', candidate), false);
  assert.equal(validateParameterUnitReviewSnapshot('p1',
    { schemaVersion: 1, unresolvedKeys: ['k'] }), false);
});
