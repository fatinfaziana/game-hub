/* ---------- Mancala (Kalah, Congkak, Oware) ---------- */
(function () {
const ANTE = 20;
// styles: 0 Kalah, 1 Congkak, 2 Oware. Seat s owns indices s*(N+1) .. +N-1, with its store at s*(N+1)+N.
const pitsOf = st => (st === 1 ? 7 : 6), seedsOf = st => (st === 1 ? 7 : 4);
const storeAt = (s, N) => s * (N + 1) + N;
const fresh = st => { const N = pitsOf(st), side = [...Array(N).fill(seedsOf(st)), 0]; return [...side, ...side]; };
const sideSum = (b, s, N) => { let t = 0; for (let p = 0; p < N; p++) t += b[s * (N + 1) + p]; return t; };
/* Sows pit p of seat s. rec (optional) collects the animation: i = a seed dropped in pit i, -(i+1) = pit i picked up. */
function sow(b, s, p, st = 0, rec) {
  const N = (b.length - 2) / 2, len = b.length, from = s * (N + 1) + p, mine = storeAt(s, N), theirs = storeAt(1 - s, N);
  const own = i => i >= s * (N + 1) && i < mine;
  let seeds = b[from], i = from, guard = 0; b[from] = 0; if (rec) rec.push(-(from + 1));
  while (seeds > 0) {
    i = (i + 1) % len;
    if (i === theirs || (st === 2 && (i === mine || i === from))) continue;
    b[i]++; seeds--; if (rec) rec.push(i);
    // Congkak keeps going: end in a filled house and you pick it all up again
    if (st === 1 && !seeds && i !== mine && b[i] > 1 && ++guard < 60) { seeds = b[i]; b[i] = 0; if (rec) rec.push(-(i + 1)); }
  }
  if (st !== 2 && i === mine) return { again: true, cap: 0 };
  let cap = 0;
  if (st === 2) {                                   // Oware: take 2s and 3s from the far side, backwards
    const take = [];
    for (let k = i; k !== mine && k !== theirs && !own(k) && (b[k] === 2 || b[k] === 3); k = (k - 1 + len) % len) take.push(k);
    const total = take.reduce((a, k) => a + b[k], 0);
    if (total && total < sideSum(b, 1 - s, N)) { take.forEach(k => { b[k] = 0; }); b[mine] += total; cap = total; }   // never take everything
  } else if (own(i) && b[i] === 1) {
    const opp = (1 - s) * (N + 1) + (N - 1 - (i - s * (N + 1)));
    if (b[opp] > 0) { cap = b[opp] + 1; b[mine] += cap; b[opp] = 0; b[i] = 0; }
  }
  return { again: false, cap };
}
function legal(b, s, st = 0) {
  const N = (b.length - 2) / 2, all = [...Array(N).keys()].filter(p => b[s * (N + 1) + p] > 0);
  if (st !== 2 || sideSum(b, 1 - s, N) > 0) return all;
  return all.filter(p => b[s * (N + 1) + p] >= N - p);         // Oware: you must feed an empty opponent
}
// Ends the game when needed; next is the seat about to move.
function finish(b, st = 0, next = 0) {
  const N = (b.length - 2) / 2;
  const over = st === 2 ? b[storeAt(0, N)] > 24 || b[storeAt(1, N)] > 24 || !legal(b, next, st).length : !sideSum(b, 0, N) || !sideSum(b, 1, N);
  if (over) for (const t of [0, 1]) for (let p = 0; p < N; p++) { b[storeAt(t, N)] += b[t * (N + 1) + p]; b[t * (N + 1) + p] = 0; }
  return over;
}
function search(b, s, me, d, st, al, be) {
  const N = (b.length - 2) / 2, mv = legal(b, s, st);
  if (d === 0 || !mv.length || (st !== 2 && (!sideSum(b, 0, N) || !sideSum(b, 1, N)))) { const c = b.slice(); finish(c, st, s); return c[storeAt(me, N)] - c[storeAt(1 - me, N)]; }
  let best = s === me ? -1e9 : 1e9;
  for (const p of mv) {
    const nb = b.slice(), r = sow(nb, s, p, st), v = search(nb, r.again ? s : 1 - s, me, d - 1, st, al, be);
    if (s === me) { best = Math.max(best, v); al = Math.max(al, v); } else { best = Math.min(best, v); be = Math.min(be, v); }
    if (be <= al) break;
  }
  return best;
}
function botMove(b, s, lv = 1, st = 0) {
  const mv = legal(b, s, st); if (Math.random() < [0.4, 0.1, 0][lv]) return mv[rnd(mv.length)];
  let best = mv[0], bs = -1e9;
  for (const p of mv) { const nb = b.slice(), r = sow(nb, s, p, st); const v = search(nb, r.again ? s : 1 - s, s, (st === 1 ? [1, 4, 6] : [2, 5, 7])[lv], st, -1e9, 1e9) + Math.random() * 0.8; if (v > bs) { bs = v; best = p; } }
  return best;
}
const stepMs = n => Math.round(Math.max(110, Math.min(520, 7000 / Math.max(1, n))));   // long relays move faster
async function round(G, io) {
  const P = G.players, st = G.style, N = pitsOf(st);
  const M = G.mc = { b: fresh(st), turn: G.first % 2, over: false, winner: -1, last: -1, steps: [], ply: 0 };
  io.render(); await io.sleep(400);
  while (!M.over) {
    const s = M.turn; io.render();
    const mv = legal(M.b, s, st);
    const a = await io.turn(P[s], {}, { auto: { t: 'sow', p: mv[0] },
      validate: x => (x && x.t === 'sow' && Number.isInteger(x.p) && mv.includes(x.p) ? { t: 'sow', p: x.p } : null),
      bot: () => ({ t: 'sow', p: botMove(M.b.slice(), s, G.level, st) }), think: 1300 + Math.random() * 600 });
    const rec = [], r = sow(M.b, s, a.p, st, rec); M.last = s * (N + 1) + a.p; M.steps = rec; M.ply++;
    io.ev(P[s], r.again ? 'lands in their store and goes again' : r.cap ? `captures ${r.cap}` : 'sows seeds', r.again ? 'land in your store and go again' : r.cap ? `capture ${r.cap}` : 'sow seeds');
    const next = r.again ? s : 1 - s;
    if (finish(M.b, st, next) || M.ply >= 220) M.over = true; else M.turn = next;
    io.render(); await io.sleep(1200 + stepMs(rec.length) * rec.length);
  }
  if (M.ply >= 220) finish(M.b, 0, 0);
  const a = M.b[storeAt(0, N)], c = M.b[storeAt(1, N)]; M.winner = a === c ? -1 : a > c ? 0 : 1;
  settlePot(G, ANTE, M.winner >= 0 ? [M.winner] : []); potSummary(G);
  io.line(`Final stores: ${a} to ${c}.`, true); io.render();
}
function view(G) {
  const M = G.mc;
  if (!M) return { st: G.style, b: fresh(G.style), turn: -1, over: false, winner: -1, last: -1, steps: [], ply: 0, delta: [] };
  return { st: G.style, b: M.b, turn: M.over ? -1 : M.turn, over: M.over, winner: M.winner, last: M.last, steps: M.steps, ply: M.ply, delta: G.players.map(p => (M.over ? p.delta || 0 : 0)) };
}
let S0 = null;
// real pebbles: glossy stones scattered in each pit (deterministic, so they do not jump about between redraws)
const STONE = ['#f3ead8', '#c9c2b4', '#8fb8a8', '#d9b38c', '#a8a29a', '#e8d2a6', '#7f9bb0'];
function stones(n, seed, wide) {
  const d = Math.max(10, Math.min(30, 72 / Math.sqrt(n + 1))), out = [];
  for (let k = 0; k < n; k++) {
    const a = k * 2.399963 + seed * 1.7, r = Math.sqrt((k + 0.5) / n) * (wide ? 40 : 34), x = 50 + Math.cos(a) * r * (wide ? 0.62 : 1), y = 50 + Math.sin(a) * r * (wide ? 1.15 : 1);
    const c = STONE[(seed * 3 + k * 5) % STONE.length], rot = (k * 47 + seed * 31) % 180;
    out.push(`<i class="stone" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${d}%;height:${(d * (wide ? 0.62 : 0.82)).toFixed(1)}%;--sc:${c};transform:translate(-50%,-50%) rotate(${rot}deg)"></i>`);
  }
  return out.join('');
}
let prevB = null, prevPly = 0, animating = false, animTok = 0;
function draw(bd) {
  const S = S0, g = S.V.g, b = bd || g.b, me = S.me === 1 ? 1 : 0, opp = 1 - me, can = S.turn && !animating ? legal(b, me, g.st) : [];
  const N = (b.length - 2) / 2, base = x => x * (N + 1), store = x => storeAt(x, N), row = [...Array(N).keys()];
  // mirrored layout: my store on the LEFT, my pits run right to left, so seeds travel right to left along my row
  const top = row.map(p => `<div class="mc-p opp" data-i="${base(opp) + p}">${stones(b[base(opp) + p], base(opp) + p)}<b>${b[base(opp) + p]}</b></div>`).join('');
  const bot = row.slice().reverse().map(p => `<button type="button" class="mc-p${can.includes(p) ? ' ok' : ''}${!bd && g.last === base(me) + p ? ' last' : ''}" data-i="${base(me) + p}" data-p="${p}" ${can.includes(p) ? '' : 'disabled'} aria-label="Your pit ${p + 1}, ${b[base(me) + p]} seeds">${stones(b[base(me) + p], base(me) + p)}<b>${b[base(me) + p]}</b></button>`).join('');
  $('mc').classList.toggle('seven', N === 7);
  $('mc').innerHTML = `<div class="mc-s me" data-i="${store(me)}" aria-label="Your store">${stones(b[store(me)], store(me), true)}<b>${b[store(me)]}</b></div><div class="mc-rows"><div class="mc-r">${top}</div><div class="mc-r">${bot}</div></div><div class="mc-s opp" data-i="${store(opp)}" aria-label="Opponent store">${stones(b[store(opp)], store(opp), true)}<b>${b[store(opp)]}</b></div>`;
}
function flyStone(from, to, ms) {
  const m = $('mc'), a = m.querySelector(`[data-i="${from}"]`), z = m.querySelector(`[data-i="${to}"]`); if (!a || !z) return;
  const mr = m.getBoundingClientRect(), ar = a.getBoundingClientRect(), zr = z.getBoundingClientRect();
  const el = document.createElement('i'); el.className = 'stone fly';
  const sz = Math.max(12, Math.min(26, ar.width * 0.3));
  el.style.cssText = `left:${ar.left - mr.left + ar.width / 2}px;top:${ar.top - mr.top + ar.height / 2}px;width:${sz}px;height:${sz * 0.82}px;--sc:${STONE[(from * 3 + to) % STONE.length]}`;
  m.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transitionDuration = ms + 'ms'; el.style.left = zr.left - mr.left + zr.width / 2 + 'px'; el.style.top = zr.top - mr.top + zr.height / 2 + 'px'; }));
  setTimeout(() => el.remove(), ms + 60);
}
async function animateSow(pb, steps, tok) {
  const b = pb.slice(), ms = stepMs(steps.length); let at = -1;
  animating = true; draw(b);
  await delay(400);
  for (const k of steps) {
    if (tok !== animTok) return;
    if (k < 0) { at = -k - 1; b[at] = 0; draw(b); Snd.p('pop'); await delay(ms); continue; }
    flyStone(at, k, Math.round(ms * 0.75)); await delay(Math.round(ms * 0.75));
    if (tok !== animTok) return;
    b[k]++; at = k; draw(b); Snd.p('pebble');
    await delay(ms - Math.round(ms * 0.75));
  }
  animating = false;
}
const ui = {
  mount(stage) {
    prevB = null; prevPly = 0; animating = false; animTok++;
    stage.innerHTML = `<section class="table c4wrap"><div class="bt-opps" id="mcSeats"></div><div class="mc" id="mc"></div><div class="banner" id="mcBanner" aria-live="polite"></div><p class="hint bt-hint" id="mcHint"></p></section>`;
    $('mc').onclick = e => { const b = e.target.closest('[data-p]'); if (b && S0.turn && !animating) S0.send({ t: 'sow', p: +b.dataset.p }); };
  },
  update(S) {
    const V = S.V, g = V.g; S0 = S;
    const moved = prevB && prevB.length === g.b.length && g.ply !== prevPly && g.steps.length && prevB[g.last] > 0;
    const pb = prevB; prevB = g.b.slice(); prevPly = g.ply;
    const N = (g.b.length - 2) / 2;
    $('mcSeats').innerHTML = plates(S, { turn: g.turn, delta: g.delta, dot: true, doing: 'Sowing…', extra: i => `Store ${g.b[storeAt(i, N)]}` });
    if (moved && !animating) {
      const tok = ++animTok, fin = g.b.slice();
      animateSow(pb, g.steps, tok).then(() => { if (tok === animTok && S0) { animating = false; draw(); } });
    } else if (!animating) draw();
    $('mcBanner').innerHTML = g.over && V.summary.length ? `<span>${g.winner >= 0 ? S.text(V.summary.find(e => e.p === g.winner) || V.summary[0]) : 'A draw. Everyone keeps their chips.'}</span>` : '';
    $('mcHint').textContent = S.turn ? 'Your turn. Tap one of your pits (bottom row).' : '';
    return '';
  },
};
Club.register({
  id: 'mancala', cat: 'board', name: 'Mancala', tag: 'Sow seeds around the board and capture your opponent’s.', min: 2, max: 2, soloBots: 1, roundWord: 'Game', levels: true,
  styles: [
    { name: 'Kalah', note: '6 pits with 4 seeds. End in your store to go again; end in your own empty pit to capture.' },
    { name: 'Congkak', note: 'The Malaysian game: 7 houses with 7 seeds. Land in a filled house and you pick it all up and keep going.' },
    { name: 'Oware', note: 'The African game: no seeds go into stores. Capture by leaving 2 or 3 seeds in your opponent’s pits.' }],
  art: () => ['4', '4', '4'].map(c => `<div class="ltile">${c}</div>`).join(''),
  rules: `<p><b>Goal:</b> collect more seeds in your store (the big pit on your left) than your opponent.</p>
    <ol><li>Pick a <b>style of play</b> before you start: Kalah, Congkak or Oware. The steps below are Kalah; the note under each style says what changes.</li>
    <li>Each player has six pits, shown on their side, with four seeds in each. Yours are the bottom row.</li>
    <li>On your turn, tap one of your pits. Its seeds are picked up and dropped one by one into the next pits, going to the left along your row, into your store (on your left), then along your opponent’s row. You skip your opponent’s store.</li>
    <li>If your last seed lands in <b>your store</b>, you take another turn.</li>
    <li>If your last seed lands in an <b>empty pit on your side</b> and the pit opposite has seeds, you capture them and your last seed into your store.</li>
    <li>When one side has no seeds left, the other player puts their remaining seeds in their store. Most seeds wins.</li>
    <li>Each player puts in ${ANTE} chips and the winner takes both stakes. A draw returns the chips.</li></ol>`,
  round, view, ui, _test: { sow, legal, botMove, finish, fresh },
});
})();
