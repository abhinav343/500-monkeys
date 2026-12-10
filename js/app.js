import { CROWD, luckWinRate, assess, makeRandom, runCrowd } from './stats.js';

const $ = id => document.getElementById(id);
const plural = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Drawing the monkeys ---------- */

const canvas = $('crowd'), ctx = canvas.getContext('2d');
const COLOURS = {
  plain: ['#5B3A1E', '#F6CFA0', '#24160B'],
  win: ['#24160B', '#FFFDF5', '#24160B'],
  lose: ['#C99A12', '#EBC24A', '#8A6A10'],
  match: ['#1B3CFF', '#FFFDF5', '#24160B'],
};
let W = 0, H = 0, dpr = 1, sprites = {};

function sprite(look, size) {
  const key = `${look}:${size}:${dpr}`;
  if (sprites[key]) return sprites[key];
  const c = document.createElement('canvas'), px = Math.max(1, Math.round(size * dpr));
  c.width = c.height = px;
  const g = c.getContext('2d'), [fur, face, ink] = COLOURS[look];
  g.scale(px / 32, px / 32);
  const dot = (x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  dot(5, 15, 4.5, fur); dot(27, 15, 4.5, fur); dot(5, 15, 2.2, face); dot(27, 15, 2.2, face);
  dot(16, 16, 12, fur);
  dot(12, 14, 4.6, face); dot(20, 14, 4.6, face);
  g.fillStyle = face; g.beginPath(); g.ellipse(16, 20, 8.4, 6.2, 0, 0, 7); g.fill();
  dot(12.4, 14.4, 1.7, ink); dot(19.600, 14.4, 1.7, ink);
  g.strokeStyle = ink; g.lineWidth = 1.5; g.lineCap = 'round';
  g.beginPath(); g.arc(16, 18.6, 4, 0.35, Math.PI - 0.35); g.stroke();
  return (sprites[key] = c);
}

const drawMonkey = (look, x, y, size) => ctx.drawImage(sprite(look, size), x, y, size, size);

function fitCanvas() {
  const box = canvas.getBoundingClientRect();
  dpr = Math.min(devicePixelRatio || 1, 2.5); W = box.width; H = box.height; sprites = {};
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
}

/* ---------- Where each monkey stands ---------- */

const BOTTOM = 46, TOP = 44;

function crowdLayout() {
  let size = 60;
  while (Math.floor(W / size) * Math.floor(H / size) < CROWD) size -= 0.5;
  const cols = Math.floor(W / size), rows = Math.ceil(CROWD / cols);
  const left = (W - cols * size) / 2, top = (H - rows * size) / 2;
  return Array.from({ length: CROWD }, (_, i) => ({ x: left + (i % cols) * size, y: top + Math.floor(i / cols) * size, size: size * 0.92 }));
}

// Stack monkeys by number of wins. Columns are lined up so the guru's score starts a column.
function columnLayout(monkeys, { wins: guruWins, trades }) {
  const scores = monkeys.map(m => m.wins);
  const low = Math.min(...scores, guruWins), high = Math.max(...scores, guruWins);
  const maxColumns = Math.max(5, Math.floor(W / (W < 560 ? 19 : 38)));
  const step = Math.ceil((high - low + 3) / maxColumns);
  const column = wins => Math.floor((wins - guruWins) / step);
  const first = column(low), last = column(high), count = last - first + 1;
  const width = Math.min(W / count, 110), left = (W - width * count) / 2;
  const heights = new Map();
  for (const w of scores) heights.set(column(w), (heights.get(column(w)) || 0) + 1);
  const tallest = Math.max(...heights.values()), room = H - BOTTOM - TOP;
  let size = 26;
  while (size > 3 && (Math.floor(width * 0.9 / size) < 1 || Math.ceil(tallest / Math.floor(width * 0.9 / size)) * size > room)) size -= 0.25;
  const across = Math.max(1, Math.floor(width * 0.9 / size)), placed = new Map();
  const spots = monkeys.map(m => {
    const c = column(m.wins), n = placed.get(c) || 0; placed.set(c, n + 1);
    const inRow = Math.min(across, heights.get(c) - Math.floor(n / across) * across);
    return { x: left + (c - first) * width + (width - inRow * size) / 2 + (n % across) * size,
      y: H - BOTTOM - (Math.floor(n / across) + 1) * size, size, column: c - first };
  });
  return { spots, first, last, left, width, step, guruWins, trades };
}

function drawAxis(layout, strength) {
  const { first, last, left, width, step, guruWins, trades } = layout;
  ctx.globalAlpha = strength;
  ctx.fillStyle = '#24160B'; ctx.fillRect(left, H - BOTTOM, width * (last - first + 1), 2);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const font = (weight, px) => { ctx.font = `${weight} ${px}px "Bricolage Grotesque", sans-serif`; };
  const name = c => {
    const from = Math.max(0, guruWins + c * step), to = Math.min(trades, guruWins + (c + 1) * step - 1);
    return from === to ? `${from}` : `${from}–${to}`;
  };
  // The guru's label goes first. Any other label that would touch one already drawn is skipped.
  const used = [];
  const order = [0, ...Array.from({ length: last - first + 1 }, (_, i) => first + i).filter(c => c !== 0)];
  for (const c of order) {
    font(c === 0 ? 800 : 500, 13); ctx.fillStyle = c === 0 ? '#1B3CFF' : '#24160B';
    const half = ctx.measureText(name(c)).width / 2;
    const x = Math.max(half, Math.min(W - half, left + (c - first + 0.5) * width));
    if (used.some(([l, r]) => x - half < r + 8 && x + half > l - 8)) continue;
    used.push([x - half, x + half]); ctx.fillText(name(c), x, H - BOTTOM + 7);
  }
  font(600, 13); ctx.fillStyle = '#5A4110'; ctx.fillText('winning trades', W / 2, H - 18);
  const x = left + -first * width, rightSide = x < W * 0.6;
  ctx.fillStyle = '#1B3CFF'; ctx.fillRect(x - 1.5, 26, 3, H - BOTTOM - 26);
  font(800, 16); ctx.textAlign = rightSide ? 'left' : 'right';
  ctx.fillText(`Guru: ${plural(guruWins, 'win')}`, Math.max(0, x + (rightSide ? 8 : -8)), 4);
  ctx.globalAlpha = 1;
}

/* ---------- Running the crowd ---------- */

let state = null, frame = 0;
const ease = t => 1 - (1 - t) ** 3;
const clamp = t => Math.max(0, Math.min(1, t));

function paint(time) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  if (!state) { for (const s of crowdLayout()) drawMonkey('plain', s.x, s.y, s.size); return true; }
  const { monkeys, claim, crowd, columns, tradeTime } = state;
  const FALL = 1300, SETTLE = 500;
  if (time < tradeTime) {
    const at = time / tradeTime * claim.trades, i = Math.min(claim.trades - 1, Math.floor(at)), hop = Math.sin((at - i) * Math.PI);
    $('ticker').textContent = `Trade ${i + 1} of ${claim.trades}`;
    monkeys.forEach((m, k) => {
      const s = crowd[k], won = m.results[i];
      drawMonkey(won ? 'win' : 'lose', s.x, s.y - (won ? hop * s.size * 0.16 : 0), s.size);
    });
    return false;
  }
  const t = time - tradeTime, reveal = clamp((t - FALL) / SETTLE);
  if (!state.sorted) { state.sorted = true; $('ticker').textContent = 'Lining up by number of wins'; }
  const spread = columns.last - columns.first + 1;
  monkeys.forEach((m, k) => {
    const a = crowd[k], b = columns.spots[k];
    const e = ease(clamp((t - b.column / spread * 450) / (FALL - 450)));
    const look = reveal === 0 ? 'plain' : m.wins >= claim.wins ? 'match' : 'lose';
    // Use the final size once landed, and whole sizes on the way, so few sprites are made.
    const size = e === 1 ? b.size : Math.round(a.size + (b.size - a.size) * e);
    drawMonkey(look, a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e, size);
  });
  if (t > FALL * 0.6) drawAxis(columns, clamp((t - FALL * 0.6) / 500));
  return reveal === 1;
}

function layoutAll() {
  fitCanvas();
  if (state) { state.crowd = crowdLayout(); state.columns = columnLayout(state.monkeys, state.claim); }
}

function play() {
  cancelAnimationFrame(frame);
  const start = performance.now();
  const step = now => {
    const done = paint(calm.matches || document.hidden ? Infinity : now - start);
    if (done) showVerdict(); else frame = requestAnimationFrame(step);
  };
  if (calm.matches || document.hidden) step(start); else frame = requestAnimationFrame(step);
}

// If the tab is hidden mid-run the browser stops animating, so jump to the result.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state && !state.done) { cancelAnimationFrame(frame); paint(Infinity); showVerdict(); }
});

/* ---------- The claim ---------- */

function readClaim() {
  const wins = $('wins').valueAsNumber, trades = $('trades').valueAsNumber, loss = Number($('loss').value);
  let error = '', bad = '';
  if (!Number.isInteger(trades) || trades < 1 || trades > 1000) { error = 'Enter a number of trades from 1 to 1,000.'; bad = 'trades'; }
  else if (!Number.isInteger(wins) || wins < 0) { error = 'Enter the number of winning trades as a whole number.'; bad = 'wins'; }
  else if (wins > trades) { error = `They can’t win ${wins} of ${plural(trades, 'trade')}. Check the two numbers.`; bad = 'wins'; }
  for (const id of ['wins', 'trades']) $(id).setAttribute('aria-invalid', String(id === bad));
  $('error').textContent = error;
  if (error) { $(bad).focus(); return null; }
  return { wins, trades, loss };
}

function setClaim({ wins, trades, loss }) { $('wins').value = wins; $('trades').value = trades; $('loss').value = String(loss); }

function run({ jump = false } = {}) {
  const claim = readClaim();
  if (!claim) return;
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const monkeys = runCrowd({ ...claim, random: makeRandom(seed) });
  state = { claim, monkeys, tradeTime: Math.min(2600, 700 + claim.trades * 70), done: false };
  $('verdict').hidden = true;
  history.replaceState(null, '', `?wins=${claim.wins}&trades=${claim.trades}&loss=${claim.loss}`);
  layoutAll();
  $('stage').scrollIntoView({ behavior: jump || calm.matches ? 'instant' : 'smooth', block: 'start' });
  play();
}

/* ---------- The verdict ---------- */

const percent = p => p >= 0.995 ? 'over 99%' : p >= 0.1 ? `${Math.round(p * 100)}%` : p >= 0.001 ? `${(p * 100).toFixed(1)}%` : 'under 0.1%';
const oneIn = p => p > 0.4 ? percent(p) : p < 1e-9 ? 'Under 1 in a billion' : `1 in ${Number((1 / p).toPrecision(2)).toLocaleString('en')}`;
const average = e => e >= 10 ? `About ${Math.round(e)}` : e >= 0.95 ? `About ${e.toFixed(1).replace('.0', '')}` : 'Fewer than 1';

function showVerdict() {
  state.done = true;
  const { claim, monkeys } = state, a = assess(claim);
  const matched = monkeys.filter(m => m.wins >= claim.wins).length;
  const did = matched === 0 ? 'None of the 500 monkeys did as well'
    : matched === CROWD ? 'All 500 monkeys did at least as well' : `${matched} of the 500 monkeys did at least as well`;
  const text = {
    luck: ['This could easily be luck.', `${did}, and they trade at random. You can’t tell this guru from a lucky monkey.`],
    maybe: ['Luck could still explain this.', `${did} this time. Across many crowds, at least one monkey matches ${percent(a.any)} of the time. Ask for a longer record.`],
    strong: ['Luck is a poor explanation.', `${did}. The chance that any of them would is ${percent(a.any)}. Now check the record is real and complete, because hiding losses would look the same.`],
    breakeven: ['This record makes no money.', `The losses cancel out the wins exactly. ${did} by trading at random.`],
    losing: ['This record loses money.', `With losses that size, winning ${claim.wins} of ${claim.trades} adds up to an overall loss.`],
  }[a.kind];
  $('ticker').textContent = `${matched} of 500 monkeys matched the guru`;
  canvas.setAttribute('aria-label', `500 monkeys stacked by number of winning trades. ${matched} have ${claim.wins} wins or more.`);
  $('headline').textContent = text[0]; $('explain').textContent = text[1];
  $('f-chance').textContent = oneIn(a.chance);
  $('f-expected').textContent = average(a.expected);
  $('f-needed').textContent = a.profit <= 1e-9 ? 'None would help'
    : a.needed === null ? 'Over 5,000' : a.needed <= claim.trades ? 'They have enough' : `About ${a.needed.toLocaleString('en')}`;
  const ask = [
    a.needed && a.needed > claim.trades ? `Can I see your last ${a.needed.toLocaleString('en')} trades in a row, not just ${claim.trades}?` : 'Can I see every trade you made in that period, including the losing ones?',
    'How big is your average loss compared with your average win?',
    'Can you share broker statements rather than screenshots?',
    'How much of your income comes from trading, and how much from courses or subscriptions?',
  ];
  $('questions').replaceChildren(...ask.map(q => Object.assign(document.createElement('li'), { textContent: q })));
  $('copied').textContent = '';
  $('verdict').hidden = false;
}

async function copy(text, message) {
  try { await navigator.clipboard.writeText(text); $('copied').textContent = message; }
  catch { $('copied').textContent = `Copying was blocked. Copy this instead: ${text}`; }
}

$('claim').addEventListener('submit', e => { e.preventDefault(); run(); });
document.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () => {
  const [wins, trades, loss] = b.dataset.claim.split(',').map(Number); setClaim({ wins, trades, loss }); run();
}));
$('again').addEventListener('click', () => { setClaim(state.claim); run(); });
$('copy').addEventListener('click', () => copy([...$('questions').children].map((li, i) => `${i + 1}. ${li.textContent}`).join('\n'), 'Questions copied.'));
$('share').addEventListener('click', () => copy(location.href, 'Link copied.'));

/* ---------- The high win-rate trap ---------- */

// One example account: 100 shuffled trades, with wins rounded to the nearest break-even number.
// The shuffle is seeded, so each slider position always shows the same account.
function drawAccount() {
  const loss = Number($('size').value), p = luckWinRate(loss), wins = Math.round(100 * p), losses = 100 - wins;
  const trades = [...Array(wins).fill(1), ...Array(losses).fill(-loss)], random = makeRandom(loss * 31 + 5);
  for (let i = 99; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [trades[i], trades[j]] = [trades[j], trades[i]]; }
  const balance = [0]; for (const t of trades) balance.push(balance.at(-1) + t);
  const low = Math.min(...balance), high = Math.max(...balance), y = v => 285 - (v - low) / (high - low || 1) * 270;
  const points = balance.map((v, i) => `${i * 10},${y(v).toFixed(1)}`).join(' ');
  $('account').innerHTML = `<line x1="0" x2="1000" y1="${y(0)}" y2="${y(0)}" stroke="#D9C9A3" stroke-dasharray="4 6" vector-effect="non-scaling-stroke"/>
    <polyline points="${points}" fill="none" stroke="#FFD43B" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
  $('size-out').textContent = loss === 1 ? 'exactly' : `${loss} times`;
  $('trap-rate').textContent = `${Math.round(p * 100)}%`;
  $('account-text').textContent = `One example account over 100 trades: ${plural(wins, 'small win')} and ${losses} ${losses === 1 ? 'loss' : 'losses'}. The dashed line is the starting balance.`;
}
$('account').setAttribute('preserveAspectRatio', 'none');
$('size').addEventListener('input', drawAccount);

/* ---------- Start ---------- */

drawAccount();
layoutAll(); paint(0);
let width = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === width) return; // phone address bars change only the height
  width = innerWidth; layoutAll();
  if (!state || state.done) paint(Infinity);
});
document.fonts?.ready.then(() => { if (state?.done) paint(Infinity); });

const link = new URLSearchParams(location.search);
if (link.has('wins') && link.has('trades')) {
  const loss = link.get('loss');
  setClaim({ wins: link.get('wins'), trades: link.get('trades'), loss: [...$('loss').options].some(o => o.value === loss) ? loss : '1' });
  // Wait for fonts and layout, or the page shifts and the scroll stops short.
  const start = () => document.fonts.ready.then(() => run({ jump: true }));
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
}
