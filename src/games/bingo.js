/* ---------- Bingo (75 balls) ---------- */
(function () {
const LINES = (() => { const L = []; for (let i = 0; i < 5; i++) { L.push([0,1,2,3,4].map(k => i * 5 + k)); L.push([0,1,2,3,4].map(k => k * 5 + i)); } L.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20], [0, 4, 20, 24]); return L; })();
const letter = v => 'BINGO'[Math.floor((v - 1) / 15)];
function makeCard() {
  const cols = [0, 1, 2, 3, 4].map(c => shuffle(Array.from({ length: 15 }, (_, k) => c * 15 + k + 1)).slice(0, 5).sort((a, b) => a - b));
  const card = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) card.push(r === 2 && c === 2 ? 0 : cols[c][r]);
  return card;
}
const lineOf = (card, called) => LINES.find(l => l.every(k => card[k] === 0 || called.has(card[k])));
const toGo = (card, called) => Math.min(...LINES.map(l => l.filter(k => card[k] !== 0 && !called.has(card[k])).length));
async function round(G, io) {
  const P = G.players, balls = shuffle(Array.from({ length: 75 }, (_, k) => k + 1));
  const B = G.bn = { cards: P.map(makeCard), called: [], winners: [], over: false, lines: {} };
  io.line('Get ready. The caller starts now.'); io.render(); await io.sleep(1800);
  const seen = new Set();
  while (!B.over && balls.length) {
    const v = balls.pop(); B.called.push(v); seen.add(v);
    P.forEach((p, i) => { const l = lineOf(B.cards[i], seen); if (l) { B.winners.push(i); B.lines[i] = l; } });
    if (B.winners.length) { B.over = true; break; }
    io.render(); await io.sleep(2600);
  }
  B.over = true;
  winRound(G, B.winners);
  for (const i of B.winners) io.ev(P[i], 'calls BINGO!', 'call BINGO!');
  io.render();
}
function view(G) {
  const B = G.bn;
  if (!B || B.cards.length !== G.players.length) return { called: [], togo: G.players.map(() => 5), winners: [], over: false, lines: {}, cards: null };
  const seen = new Set(B.called);
  return { called: B.called, togo: B.cards.map(c => toGo(c, seen)), winners: B.winners, over: B.over, lines: B.lines, cards: B.over ? B.cards : null };
}
let last = 0;
const ui = {
  mount(stage, ctl) {
    last = 0;
    stage.innerHTML = `<section class="table bn-wrap"><div class="bn-call"><div class="bn-ball" id="bnBall" aria-live="assertive"></div><div class="bn-recent" id="bnRecent"></div></div><div class="bn-card" id="bnCard" aria-label="Your bingo card"></div><div class="bn-players" id="bnPlayers"></div><div class="banner" id="bnBan" aria-live="polite"></div></section>`;
    ctl.innerHTML = '<div class="act"><p class="hint bt-hint">Numbers are marked for you. A full line, a diagonal or the four corners wins.</p></div>';
  },
  update(S) {
    const V = S.V, g = V.g, seen = new Set(g.called), v = g.called[g.called.length - 1];
    if (g.called.length !== last) { if (g.called.length > last) Snd.p('pop'); last = g.called.length; }
    $('bnBall').innerHTML = v ? `<small>${letter(v)}</small><b>${v}</b>` : '<b>…</b>';
    $('bnRecent').innerHTML = g.called.slice(-6, -1).reverse().map(x => `<span>${letter(x)}${x}</span>`).join('') + (g.called.length ? `<em>${g.called.length} called</em>` : '<em>Get ready</em>');
    const card = S.my && S.my.card ? S.my.card : null, line = g.lines[S.me] || [];
    $('bnCard').innerHTML = card ? 'BINGO'.split('').map(c => `<i>${c}</i>`).join('') + card.map((x, k) => `<span class="${x === 0 || seen.has(x) ? 'on' : ''}${line.includes(k) ? ' win' : ''}">${x || '★'}</span>`).join('') : '<p class="hint">You are watching. Take a seat to get a card next round.</p>';
    $('bnPlayers').innerHTML = V.seats.map((s, i) => `<span class="${g.winners.includes(i) ? 'won' : g.togo[i] === 1 ? 'near' : ''}"><b>${esc(S.nameOf(i))}</b>${g.winners.includes(i) ? 'BINGO!' : g.over ? (s.w || 0) + ' wins' : g.togo[i] + ' to go'}</span>`).join('');
    $('bnBan').innerHTML = g.over && V.summary.length ? V.summary.map(e => `<span>${S.text(e)}</span>`).join('') : '';
    return '';
  },
};
Club.register({
  id: 'bingo', cat: 'group', name: 'Bingo', tag: 'The caller draws numbers. First full line wins. Great for groups.', min: 2, max: 12, soloBots: 4, roundWord: 'Round', noChips: true,
  art: () => ['B', 'I', 'N'].map(c => `<div class="ltile">${c}</div>`).join(''),
  rules: `<p><b>Goal:</b> be the first to complete a line on your card.</p>
    <ol><li>Everyone gets a different 5 by 5 card. The centre square is free.</li>
    <li>The caller draws one number every few seconds. Matching squares are marked for you.</li>
    <li>A full row, column, diagonal or the four corners wins.</li>
    <li>Players who complete a line on the same number share the win.</li></ol>`,
  round, view, ui, priv: (G, i) => ({ card: G.bn && G.bn.cards[i] ? G.bn.cards[i] : null }),
  _test: { makeCard, lineOf, toGo },
});
})();
