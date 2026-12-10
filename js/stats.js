// The maths behind 500 Monkeys. No page code in here, so it can be tested on its own.

export const CROWD = 500;
const SURE = 0.05;        // "unlikely to be luck" means under a 5% chance that any monkey matches
const MAX_TRADES = 5000;  // beyond this, "ask for more trades" is not useful advice

// Win rate of a trader with no skill, who breaks even on average.
// loss = size of a typical loss divided by the size of a typical win.
export const luckWinRate = loss => loss / (1 + loss);

const logFactorials = [0, 0];
function logFactorial(n) {
  for (let i = logFactorials.length; i <= n; i++) logFactorials[i] = logFactorials[i - 1] + Math.log(i);
  return logFactorials[n];
}

// Chance that one random trader gets `wins` or more out of `trades` (binomial upper tail).
export function chanceOfMatching(wins, trades, p) {
  if (wins <= 0) return 1;
  let term = Math.exp(logFactorial(trades) - logFactorial(wins) - logFactorial(trades - wins)
    + wins * Math.log(p) + (trades - wins) * Math.log1p(-p));
  let sum = 0;
  for (let k = wins; k <= trades; k++) {
    sum += term;
    const ratio = (trades - k) / (k + 1) * p / (1 - p);
    if (ratio < 1 && term < sum * 1e-17) break;
    term *= ratio;
  }
  return Math.min(1, sum);
}

// Chance that at least one of `crowd` random traders does it.
export const chanceAnyMatches = (chance, crowd = CROWD) =>
  chance >= 1 ? 1 : -Math.expm1(crowd * Math.log1p(-chance));

// Average profit per trade, counted in typical wins.
const profitPerTrade = (wins, trades, loss) => (wins - loss * (trades - wins)) / trades;

// How long the record must be, at the same win rate, before luck becomes a poor explanation.
// Searches down from the top because the answer is not smooth from one trade count to the next.
export function tradesNeeded(wins, trades, loss) {
  if (profitPerTrade(wins, trades, loss) <= 1e-9) return null;
  const p = luckWinRate(loss);
  for (let n = MAX_TRADES; n >= 1; n--) {
    const k = Math.ceil(wins * n / trades); // wins * n is a whole number, so this stays exact
    if (chanceAnyMatches(chanceOfMatching(k, n, p)) >= SURE) return n === MAX_TRADES ? null : n + 1;
  }
  return 1;
}

export function assess({ wins, trades, loss }) {
  const chance = chanceOfMatching(wins, trades, luckWinRate(loss));
  const expected = CROWD * chance;
  const any = chanceAnyMatches(chance);
  const profit = profitPerTrade(wins, trades, loss);
  let kind = 'strong';
  if (profit < -1e-9) kind = 'losing';
  else if (profit <= 1e-9) kind = 'breakeven';
  else if (expected >= 1) kind = 'luck';
  else if (any >= SURE) kind = 'maybe';
  return { kind, chance, expected, any, profit, needed: tradesNeeded(wins, trades, loss) };
}

// Small seeded generator (mulberry32), so a run can be repeated exactly.
export function makeRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 500 monkeys each make `trades` random trades. results[i] is 1 for a win, 0 for a loss.
export function runCrowd({ trades, loss, random = Math.random }) {
  const p = luckWinRate(loss);
  return Array.from({ length: CROWD }, () => {
    const results = new Uint8Array(trades);
    let wins = 0;
    for (let i = 0; i < trades; i++) if (random() < p) { results[i] = 1; wins++; }
    return { results, wins };
  });
}
