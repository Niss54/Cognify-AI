const test = require('node:test');
const assert = require('node:assert/strict');
const { position, report } = require('../public/motion/engine.js');

test('Swapping the lead preserves both velocities at every slider tick', () => {
  for (const swap of [true, false]) {
    for (let i = 0; i <= 240; i++) {
      const [a, b] = position(i / 10, swap);
      assert.equal(Math.round(a * 10), 2 * i + (swap ? 0 : 120));
      assert.equal(Math.round(b * 10), i + (swap ? 120 : 0));
    }
  }
  assert.deepEqual(position(12, true), [24, 24]);
  assert.deepEqual(position(13, true), [26, 25]);
});

test('Only a stated height rule plus both matching predictions flags the shortcut', () => {
  const options = ['A', 'B', 'tie'];
  let count = 0;
  for (const first of options)
    for (const rule of ['height', 'slope', 'unsure'])
      for (const second of options)
        for (const tank of options)
          for (const rates of [
            [3, 1],
            [3, 2],
            [1, 1],
            [0, 0],
          ]) {
            const r = report({ first, rule, second, tank, rates });
            assert.equal(r.repeated, [first, rule, second].join('/') === 'A/height/B');
            assert.equal(r.verified, rates.join('/') === '3/1');
            assert.equal(r.goal, tank !== 'A' ? 'compare' : r.verified ? 'delayed' : 'units');
            count++;
          }
  assert.equal(count, 324);
});

test('Incomplete and out-of-range inputs fail explicitly', () => {
  for (const t of [-1, 25, NaN, Infinity, '6']) assert.throws(() => position(t, true));
  const valid = { first: 'A', rule: 'height', second: 'B', tank: 'A', rates: [3, 1] };
  for (const patch of [
    { first: null },
    { rule: '' },
    { second: '?' },
    { tank: 'X' },
    { rates: [3] },
    { rates: [NaN, 1] },
    { rates: [-1, 1] },
    { rates: [3, 1000] },
  ])
    assert.throws(() => report({ ...valid, ...patch }));
});
