/* ---------- Ludo ---------- */
(function () {
const ANTE = 20;
const TRACK = [[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7],[14,8],[13,8],[12,8],[11,8],[10,8],[9,8],[8,9],[8,10],[8,11],[8,12],[8,13],[8,14],[7,14],[6,14],[6,13],[6,12],[6,11],[6,10],[6,9],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8],[0,7],[0,6]];
const HOMECOL = [[1,2,3,4,5].map(x => [x, 7]), [1,2,3,4,5].map(y => [7, y]), [13,12,11,10,9].map(x => [x, 7]), [13,12,11,10,9].map(y => [7, y])];
const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
const YARD = [[0, 0], [9, 0], [9, 9], [0, 9]];
const COL = ['#e0443c', '#2f9e55', '#f0b320', '#2f7de0'], CNAME = ['Red', 'Green', 'Yellow', 'Blue'];
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const colourOf = (i, n) => (n === 2 ? i * 2 : i);
const abs = (c, p) => (c * 13 + p) % 52;
const movable = (toks, d) => toks.map((p, k) => (p < 0 ? d === 6 : p + d <= 56) ? k : -1).filter(k => k >= 0);
// Apply one move; returns the list of captured [player, token].
function apply(L, i, k, d) {
  const n = L.tok.length, c = colourOf(i, n), from = L.tok[i][k], to = from < 0 ? 0 : from + d, hit = [];
  L.tok[i][k] = to;
  if (to <= 50 && !SAFE.includes(abs(c, to))) L.tok.forEach((ts, j) => { if (j === i) return; ts.forEach((p, m) => { if (p >= 0 && p <= 50 && abs(colourOf(j, n), p) === abs(c, to)) { ts[m] = -1; hit.push([j, m]); } }); });
  return hit;
}
function danger(L, i, p) {
  if (p < 0 || p > 50) return false;
  const n = L.tok.length, a = abs(colourOf(i, n), p);
  if (SAFE.includes(a)) return false;
  return L.tok.some((ts, j) => j !== i && ts.some(q => { if (q < 0 || q > 50) return false; const gap = (a - abs(colourOf(j, n), q) + 52) % 52; return gap >= 1 && gap <= 6 && q + gap <= 50; }));
}
function botMove(L, i, d, ks, lv) {
  if (lv === 0 && Math.random() < 0.65) return ks[rnd(ks.length)];
  const score = k => {
    const from = L.tok[i][k], copy = { tok: L.tok.map(t => t.slice()) }, hit = apply(copy, i, k, d), to = copy.tok[i][k];
    let s = to / 4 + Math.random();
    if (to === 56) s += 50;
    if (hit.length) s += 40;
    if (from < 0) s += 30;
    if (lv === 2) { if (danger(L, i, from)) s += 15; if (danger(copy, i, to)) s -= 20; if (to > 50) s += 8; if (to <= 50 && SAFE.includes(abs(colourOf(i, L.tok.length), to))) s += 10; }
    return s;
  };
  return ks.map(k => [score(k), k]).sort((a, b) => b[0] - a[0])[0][1];
}
async function round(G, io) {
  const P = G.players, n = P.length;
  const L = G.lu = { tok: P.map(() => Array(G.style === 1 ? 2 : 4).fill(-1)), turn: G.first % n, die: 0, can: [], over: false, winner: -1, note: '', moves: 0, sixes: 0, rolls: 0 };
  io.render(); await io.sleep(400);
  while (!L.over) {
    const i = L.turn, p = P[i];
    L.can = []; io.render();
    await io.turn(p, {}, { auto: { t: 'roll' }, validate: x => (x && x.t === 'roll' ? { t: 'roll' } : null), bot: () => ({ t: 'roll' }), think: 500 });
    const d = 1 + rnd(6); L.die = d; L.rolls++; L.moves++;
    L.sixes = d === 6 ? L.sixes + 1 : 0;
    const ks = L.sixes >= 3 ? [] : movable(L.tok[i], d);
    L.note = L.sixes >= 3 ? 'Three sixes. Turn lost.' : ks.length ? '' : 'No token can move';
    io.ev(p, `rolls a ${d}`, `roll a ${d}`); io.render(); await io.sleep(ks.length ? 350 : 900);
    if (ks.length) {
      let k = ks[0];
      const same = ks.every(x => L.tok[i][x] === L.tok[i][k]);
      if (!same) {
        L.can = ks;
        const a = await io.turn(p, {}, { auto: { t: 'move', k: ks[0] }, validate: x => (x && x.t === 'move' && ks.includes(x.k) ? { t: 'move', k: x.k } : null), bot: () => ({ t: 'move', k: botMove(L, i, d, ks, G.level) }), think: 600 });
        k = a.k;
      }
      L.can = [];
      const hit = apply(L, i, k, d);
      if (hit.length) { L.note = 'Captured! Sent back home'; io.ev(p, 'captures a token', 'capture a token'); }
      else if (L.tok[i][k] === 56) { L.note = 'A token reached home'; io.ev(p, 'brings a token home', 'bring a token home'); }
      io.render(); await io.sleep(600);
      if (L.tok[i].every(x => x === 56)) { L.over = true; L.winner = i; break; }
    }
    if (L.moves >= 1200) { L.over = true; const s = L.tok.map(t => t.reduce((a, b) => a + b, 0)); L.winner = s.indexOf(Math.max(...s)); break; }
    if (d !== 6 || L.sixes >= 3) { L.turn = (i + 1) % n; L.sixes = 0; }
    io.render();
  }
  settlePot(G, ANTE, [L.winner]); potSummary(G); io.render();
}
function view(G) {
  const L = G.lu;
  if (!L || L.tok.length !== G.players.length) return { tok: G.players.map(() => Array(G.style === 1 ? 2 : 4).fill(-1)), turn: -1, die: 0, can: [], rolls: 0, note: '', over: false, delta: [] };
  return { tok: L.tok, turn: L.over ? -1 : L.turn, die: L.die, can: L.can, rolls: L.rolls, note: L.note, over: L.over, winner: L.winner, delta: G.players.map(p => (L.over ? p.delta || 0 : 0)) };
}
const star = (x, y) => `<text x="${x + 0.5}" y="${y + 0.78}" font-size=".8" text-anchor="middle" fill="rgba(40,30,10,.55)">★</text>`;
function boardSVG() {
  let s = '<rect x="0" y="0" width="15" height="15" fill="#fbf6e9"/>';
  YARD.forEach(([x, y], c) => { s += `<rect x="${x}" y="${y}" width="6" height="6" fill="${COL[c]}"/><rect x="${x + 0.8}" y="${y + 0.8}" width="4.4" height="4.4" rx=".6" fill="#fff"/>`; for (let k = 0; k < 4; k++) { const [px, py] = yardSpot(c, k); s += `<circle cx="${px}" cy="${py}" r=".62" fill="${COL[c]}" opacity=".3"/>`; } });
  TRACK.forEach(([x, y], k) => { const own = k % 13 === 0 ? k / 13 : -1; s += `<rect x="${x}" y="${y}" width="1" height="1" fill="${own >= 0 ? COL[own] : '#fff'}" stroke="#a89c80" stroke-width=".04"/>`; if (SAFE.includes(k)) s += star(x, y); });
  HOMECOL.forEach((cells, c) => cells.forEach(([x, y]) => { s += `<rect x="${x}" y="${y}" width="1" height="1" fill="${COL[c]}" stroke="#a89c80" stroke-width=".04"/>`; }));
  s += `<path d="M6 6L7.5 7.5L6 9Z" fill="${COL[0]}"/><path d="M6 6L7.5 7.5L9 6Z" fill="${COL[1]}"/><path d="M9 6L7.5 7.5L9 9Z" fill="${COL[2]}"/><path d="M6 9L7.5 7.5L9 9Z" fill="${COL[3]}"/>`;
  return s;
}
function yardSpot(c, k) { return [YARD[c][0] + 2 + (k % 2) * 2, YARD[c][1] + 2 + Math.floor(k / 2) * 2]; }
function spot(c, p, k) {
  if (p < 0) return yardSpot(c, k);
  if (p === 56) { const base = [[6.6, 7.5], [7.5, 6.6], [8.4, 7.5], [7.5, 8.4]][c]; return [base[0] + (c % 2 ? (k - 1.5) * 0.28 : 0), base[1] + (c % 2 ? 0 : (k - 1.5) * 0.28)]; }
  const [x, y] = p <= 50 ? TRACK[abs(c, p)] : HOMECOL[c][p - 51];
  return [x + 0.5, y + 0.5];
}
let S0 = null, seen = -1;
const ui = {
  mount(stage, ctl) {
    seen = -1;
    stage.innerHTML = `<section class="table lu-wrap"><div class="bt-opps" id="luSeats"></div><div class="lu-board"><svg viewBox="0 0 15 15" id="luSvg" role="img" aria-label="Ludo board">${boardSVG()}<g id="luToks"></g></svg></div><div class="lu-die" id="luDie" aria-live="polite"></div><div class="banner" id="luBan" aria-live="polite"></div></section>`;
    ctl.innerHTML = `<div class="act" id="luAct" hidden><button type="button" class="b gold" id="luRoll">Roll the dice</button><p class="hint bt-hint" id="luHint"></p></div>`;
    $('luRoll').onclick = () => S0.send({ t: 'roll' });
    $('luToks').addEventListener('pointerdown', e => { const t = e.target.closest('[data-k]'); if (t && S0 && S0.turn && S0.V.g.can.includes(+t.dataset.k)) S0.send({ t: 'move', k: +t.dataset.k }); });
  },
  update(S) {
    S0 = S;
    const V = S.V, g = V.g, n = V.seats.length;
    $('luSeats').innerHTML = plates(S, { turn: g.turn, delta: g.delta, doing: 'Playing…', extra: i => `${CNAME[colourOf(i, n)]} · ${g.tok[i].filter(p => p === 56).length}/${g.tok[i].length} home` });
    const used = {};
    let s = '';
    g.tok.forEach((ts, i) => ts.forEach((p, k) => {
      const c = colourOf(i, n); let [x, y] = spot(c, p, k);
      if (p >= 0 && p < 56) { const key = x + ',' + y, m = used[key] = (used[key] || 0) + 1; x += (m - 1) * 0.18; y -= (m - 1) * 0.18; }
      const can = S.turn && g.turn === i && g.can.includes(k);
      s += `<g${i === g.turn && g.can.length && S.turn ? ` data-k="${k}"` : ''} class="lu-tk${can ? ' can' : ''}">${can ? `<circle cx="${x}" cy="${y}" r=".72" class="lu-ring"/>` : ''}<circle cx="${x}" cy="${y}" r=".4" fill="${COL[c]}" stroke="#222" stroke-width=".09"/><circle cx="${x}" cy="${y}" r=".17" fill="#fff" opacity=".85"/></g>`;
    }));
    $('luToks').innerHTML = s;
    if (g.rolls !== seen) { if (seen >= 0 && g.rolls) Snd.p('dice'); seen = g.rolls; }
    $('luDie').innerHTML = g.die ? `<span class="dieface">${Array.from({ length: 9 }, (_, k) => `<i${PIPS[g.die].includes(k) ? ' class="on"' : ''}></i>`).join('')}</span><span>${esc(g.note || '')}</span>` : '';
    $('luBan').innerHTML = g.over && V.summary.length ? `<span>${S.text(V.summary.find(e => e.p === g.winner) || V.summary[0])}</span>` : '';
    $('luAct').hidden = !S.turn;
    $('luRoll').hidden = g.can.length > 0;
    $('luHint').textContent = g.can.length ? 'Tap a ringed token to move it.' : 'A six brings a token out and gives another roll.';
    return '';
  },
};
Club.register({
  id: 'ludo', cat: 'board', name: 'Ludo', tag: 'Race four tokens home. Roll a six to come out, capture your rivals.', min: 2, max: 4, soloBots: 3, roundWord: 'Game', levels: true,
  styles: [
    { name: 'Classic', note: 'Four tokens each.' },
    { name: 'Quick game', note: 'Two tokens each, for a much shorter game.' }],
  art: () => ['p0', 'p1', 'p2'].map(c => `<div class="disc ${c}"></div>`).join(''),
  rules: `<p><b>Goal:</b> be the first to bring all four tokens to the centre.</p>
    <ol><li>Press <b>Roll the dice</b> on your turn. You need a <b>six</b> to bring a token out of your yard.</li>
    <li>Tap a ringed token to move it. If only one move is possible it happens by itself.</li>
    <li>Landing on a rival token sends it back to its yard. Star squares and start squares are safe.</li>
    <li>A six gives another roll, but three sixes in a row lose the turn.</li>
    <li>You need the exact number to reach the centre.</li></ol>`,
  round, view, ui,
  _test: { TRACK, movable, apply },
});
})();
