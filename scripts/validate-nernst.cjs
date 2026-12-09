'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

(async () => {
  const domain = await import('../src/domain/index.js');
  const catalogue = fs.readFileSync('assets/js/experiment-catalogue.js', 'utf8');
  const html = fs.readFileSync('index.html', 'utf8') + '\n' + catalogue + '\n' +
    fs.readFileSync('assets/js/legacy-app.js', 'utf8');

  function sectionFor(id) {
    const start = catalogue.indexOf(`id:'${id}'`);
    if (start < 0) throw new Error('Nernst experiment ' + id + ' not found');
    const end = catalogue.indexOf('\n];', start);
    if (end < 0) throw new Error('Nernst experiment array terminator not found for ' + id);
    return catalogue.slice(start, end);
  }

  for (const id of ['ch12', 'k9']) {
    const section = sectionFor(id);
    const match = section.match(/fn:function\(p,x\)\{return [^;]+;\}/);
    if (!match) throw new Error('Nernst chart function not found for ' + id);
    const fn = new Function('window', 'return (' + match[0].slice(3) + ')')({ PHYS_DOMAIN: domain });

    for (const parameters of [
      { E0: 1.1, n: 2, T: 298.15 },
      { E0: 0.34, n: 1, T: 310.15 },
      { E0: -0.76, n: 2, T: 373.15 }
    ]) {
      assert.ok(Math.abs(fn(parameters, 0) - parameters.E0) < 1e-12,
        id + ' must pass through E0 at lg Q = 0');
      const expected = domain.nernstPotentialFromLog10Quotient({
        standardPotentialV: parameters.E0,
        electronCount: parameters.n,
        log10ReactionQuotient: 6,
        temperatureK: parameters.T
      });
      assert.ok(Math.abs(fn(parameters, 6) - expected) < 1e-12,
        id + ' chart must use the temperature-aware shared Nernst solver');
      assert.ok(Number.isFinite(fn(parameters, -6)), id + ' must remain finite at lg Q = -6');
    }

    assert.match(section, /xR:\[-6,6\]/, id + ' x-axis must be lg Q in [-6, 6]');
    assert.match(section, /xL:'lg Q'/, id + ' x-axis label must match log10 quotient');
    assert.match(section, /temperatureK:p\.T/, id + ' must pass its temperature control to the solver');
    assert.match(section, /nernstCellPotential/, id + ' readouts must use the shared cell-potential solver');
  }

  const halfCell = sectionFor('ch12');
  assert.match(halfCell, /半电池电势/, 'ch12 must identify its result as a half-cell potential');
  assert.ok(!halfCell.includes('ΔG=−nFE'), 'a half-cell potential must not be used alone to calculate full-cell ΔG');
  assert.ok(!halfCell.includes('E>0'), 'a half-cell potential must not be labelled spontaneous by its own sign');

  const fullCell = sectionFor('k9');
  assert.match(fullCell, /E>0/, 'full-cell EMF may state the spontaneous direction');
  assert.match(fullCell, /ΔG=−nFE/, 'full-cell EMF may be used to calculate reaction Gibbs energy');

  console.log('Nernst shared-domain regression checks passed.');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
