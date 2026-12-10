import test from 'node:test';
import assert from 'node:assert/strict';
import { luckWinRate, chanceOfMatching, chanceAnyMatches, tradesNeeded, assess, runCrowd, makeRandom } from '../js/stats.js';

const close = (got, want, rel = 1e-9) =>
  assert.ok(Math.abs(got - want) <= rel * Math.abs(want), `got ${got}, want ${want}`);

test('a no-skill trader wins L/(1+L) of the time, which breaks even', () => {
  assert.equal(luckWinRate(1), 0.5);
  close(luckWinRate(9), 0.9);
  for (const L of [0.5, 2, 3, 5]) { const p = luckWinRate(L); assert.ok(Math.abs(p - L * (1 - p)) < 1e-12); }
});

test('coin-flip tail equals exact integer counting', () => {
  const exact = (k, n) => { // sum of C(n, i) for i >= k, over 2^n, in BigInt
    let c = 1n, sum = 0n;
    for (let i = 0; i <= n; i++) { if (i >= k) sum += c; c = c * BigInt(n - i) / BigInt(i + 1); }
    return Number(sum * 10n ** 30n / 2n ** BigInt(n)) / 1e30;
  };
  for (const [k, n] of [[18, 25], [1, 1], [13, 25], [40, 50], [60, 100], [5, 200]]) close(chanceOfMatching(k, n, 0.5), exact(k, n));
});

test('matches scipy reference values', () => {
  const ref = [[18, 25, 1, 0.021642625331878662], [20, 25, 1, 0.0020386576652526855], [40, 50, 1, 1.1930665838377763e-05],
    [45, 50, 9, 0.6161230077242773], [65, 100, 1, 0.0017588208614850794], [550, 1000, 1, 0.0008652680424881513], [30, 40, 2, 0.17143518822043485]];
  for (const [k, n, L, want] of ref) close(chanceOfMatching(k, n, luckWinRate(L)), want, 1e-8);
  close(chanceAnyMatches(0.0020386576652526855, 500), 0.6395381950977523);
  close(chanceAnyMatches(1.1930665838377763e-05, 500), 0.0059476110214935485);
});

test('edge cases of the tail', () => {
  assert.equal(chanceOfMatching(0, 25, 0.5), 1);
  close(chanceOfMatching(25, 25, 0.5), 2 ** -25);
  assert.equal(chanceAnyMatches(1, 500), 1);
});

test('trades needed matches the exact-fraction reference', () => {
  assert.equal(tradesNeeded(18, 25, 1), 73);
  assert.equal(tradesNeeded(20, 25, 1), 37);
  assert.equal(tradesNeeded(3, 5, 1), 351);
  assert.equal(tradesNeeded(45, 50, 5), 393);
  assert.equal(tradesNeeded(55, 100, 1), 1390);
});

test('trades needed is null when no realistic number would do', () => {
  assert.equal(tradesNeeded(51, 100, 1), null);  // more than 5,000
  assert.equal(tradesNeeded(45, 50, 9), null);   // exactly break-even
  assert.equal(tradesNeeded(10, 25, 1), null);   // losing record
});

test('verdicts', () => {
  const kind = (wins, trades, loss) => assess({ wins, trades, loss }).kind;
  assert.equal(kind(18, 25, 1), 'luck');
  assert.equal(kind(65, 100, 1), 'maybe');
  assert.equal(kind(40, 50, 1), 'strong');
  assert.equal(kind(45, 50, 9), 'breakeven');
  assert.equal(kind(8, 25, 1), 'losing');
  assert.equal(kind(80, 100, 5), 'losing'); // 80% win rate still loses money
});

test('simulated crowd agrees with the formula', () => {
  const random = makeRandom(7); let matches = 0; const runs = 400;
  for (let r = 0; r < runs; r++) matches += runCrowd({ trades: 25, loss: 1, random }).filter(m => m.wins >= 18).length;
  const n = runs * 500, p = chanceOfMatching(18, 25, 0.5), se = Math.sqrt(n * p * (1 - p));
  assert.ok(Math.abs(matches - n * p) < 4 * se, `${matches} vs ${n * p}`);
});

test('each monkey reports its trades in order, and seeds repeat', () => {
  const a = runCrowd({ trades: 30, loss: 2, random: makeRandom(3) });
  const b = runCrowd({ trades: 30, loss: 2, random: makeRandom(3) });
  assert.equal(a.length, 500);
  for (const m of a) assert.equal(m.results.reduce((s, x) => s + x, 0), m.wins);
  assert.deepEqual(a.map(m => m.wins), b.map(m => m.wins));
});
