/* ---------- Rummy (7 cards) ---------- */
(function () {
const ANTE = 20, HAND = 7;
const LAB = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUI = ['♠', '♥', '♦', '♣'];
const rank = c => c >> 2, suit = c => c & 3;
const cardH = (c, cls) => faceHTML(LAB[rank(c)], SUI[suit(c)], suit(c) === 1 || suit(c) === 2, cls);
const pts = c => Math.min(10, rank(c) + 1);
// Best way to group a hand: sets of 3 or 4 of a rank, or runs of 3+ in a suit.
function best(hand) {
  const melds = [];
  for (let r = 0; r < 13; r++) { const g = hand.filter(c => rank(c) === r); if (g.length >= 3) { melds.push(g); if (g.length === 4) for (let k = 0; k < 4; k++) melds.push(g.filter((_, j) => j !== k)); } }
  for (let s = 0; s < 4; s++) {
    const g = hand.filter(c => suit(c) === s).sort((a, b) => a - b);
    for (let a = 0; a < g.length; a++) { const run = [g[a]]; for (let b = a + 1; b < g.length && rank(g[b]) === rank(run[run.length - 1]) + 1; b++) { run.push(g[b]); if (run.length >= 3) melds.push(run.slice()); } }
  }
  const total = hand.reduce((s, c) => s + pts(c), 0);
  let top = { dead: total, groups: [] };
  const go = (from, used, got, groups) => {
    if (total - got < top.dead) top = { dead: total - got, groups: groups.slice() };
    for (let m = from; m < melds.length; m++) {
      if (melds[m].some(c => used.has(c))) continue;
      melds[m].forEach(c => used.add(c)); groups.push(melds[m]);
      go(m + 1, used, got + melds[m].reduce((s, c) => s + pts(c), 0), groups);
      groups.pop(); melds[m].forEach(c => used.delete(c));
    }
  };
  go(0, new Set(), 0, []);
  return top;
}
const near = (h, c) => h.reduce((s, d) => s + (d === c ? 0 : rank(d) === rank(c) ? 2 : suit(d) === suit(c) && Math.abs(rank(d) - rank(c)) === 1 ? 2 : suit(d) === suit(c) && Math.abs(rank(d) - rank(c)) === 2 ? 1 : 0), 0);
function bestDiscard(hand, banned) {
  return hand.filter(c => c !== banned).map(c => { const rest = hand.filter(d => d !== c); const b = best(rest); return { c, v: b.dead * 3 - rest.reduce((s, d) => s + near(rest, d), 0) + Math.random() }; }).sort((a, b) => a.v - b.v)[0].c;
}
async function round(G, io) {
  const P = G.players, n = P.length, deck = shuffle([...Array(52).keys()]);
  const R = G.rm = { draw: deck, disc: [], hands: P.map(() => []), turn: (G.round - 1) % n, stage: 'draw', over: false, winner: -1, taken: -1, turns: 0 };
  for (let i = 0; i < n; i++) for (let k = 0; k < HAND; k++) R.hands[i].push(R.draw.pop());
  R.disc.push(R.draw.pop());
  io.render(); await io.sleep(500);
  while (!R.over) {
    const i = R.turn, p = P[i], hand = R.hands[i];
    R.stage = 'draw'; R.taken = -1; io.render();
    const a = await io.turn(p, {}, {
      auto: { t: 'draw' },
      validate: x => (x && x.t === 'draw' ? { t: 'draw' } : x && x.t === 'take' && R.disc.length ? { t: 'take' } : null),
      bot: () => { const top = R.disc[R.disc.length - 1]; if (top === undefined || (G.level === 0 && Math.random() < 0.7)) return { t: 'draw' }; const with_ = hand.concat(top), d = bestDiscard(with_, top); return best(with_.filter(c => c !== d)).dead < best(hand).dead ? { t: 'take' } : { t: 'draw' }; },
      think: 600 + Math.random() * 400 });
    if (a.t === 'take') { const c = R.disc.pop(); hand.push(c); R.taken = c; io.ev(p, `takes ${LAB[rank(c)]}${SUI[suit(c)]}`, `take ${LAB[rank(c)]}${SUI[suit(c)]}`); }
    else {
      if (!R.draw.length) { const keep = R.disc.pop(); R.draw = shuffle(R.disc); R.disc = keep === undefined ? [] : [keep]; }
      hand.push(R.draw.length ? R.draw.pop() : R.disc.pop()); io.ev(p, 'draws a card', 'draw a card');
    }
    R.stage = 'drop'; io.render();
    const banned = R.taken;
    const b = await io.turn(p, {}, {
      auto: { t: 'drop', id: hand[hand.length - 1] === banned ? hand[0] : hand[hand.length - 1] },
      validate: x => (x && x.t === 'drop' && hand.includes(x.id) && x.id !== banned ? { t: 'drop', id: x.id } : null),
      bot: () => ({ t: 'drop', id: G.level === 0 && Math.random() < 0.15 ? hand.filter(c => c !== banned)[rnd(hand.length - 1)] : bestDiscard(hand, banned) }),
      think: 600 + Math.random() * 400 });
    hand.splice(hand.indexOf(b.id), 1); R.disc.push(b.id); R.turns++;
    io.ev(p, `discards ${LAB[rank(b.id)]}${SUI[suit(b.id)]}`, `discard ${LAB[rank(b.id)]}${SUI[suit(b.id)]}`);
    if (best(hand).dead === 0) { R.over = true; R.winner = i; io.ev(p, 'declares Rummy!', 'declare Rummy!'); break; }
    if (R.turns >= 40 * n) { R.over = true; const d = R.hands.map(h => best(h).dead); R.winner = d.indexOf(Math.min(...d)); break; }
    R.turn = (i + 1) % n; io.render(); await io.sleep(350);
  }
  settlePot(G, ANTE, [R.winner]); potSummary(G); io.render();
}
function view(G) {
  const R = G.rm;
  if (!R || R.hands.length !== G.players.length) return { counts: G.players.map(() => 0), turn: -1, stage: 'draw', top: -1, left: 0, over: false, show: null, delta: [] };
  return { counts: R.hands.map(h => h.length), turn: R.over ? -1 : R.turn, stage: R.stage, top: R.disc.length ? R.disc[R.disc.length - 1] : -1, left: R.draw.length,
    over: R.over, winner: R.winner, show: R.over ? R.hands[R.winner] : null, delta: G.players.map(p => (R.over ? p.delta || 0 : 0)) };
}
const grouped = hand => { const b = best(hand), used = new Set(b.groups.flat()); return { groups: b.groups, rest: hand.filter(c => !used.has(c)).sort((x, y) => suit(x) - suit(y) || rank(x) - rank(y)), dead: b.dead }; };
let S0 = null;
const ui = {
  mount(stage, ctl) {
    stage.innerHTML = `<section class="table rs"><div class="bt-opps" id="rmyOpps"></div><div class="rs-mid"><button type="button" class="rs-pile" id="rmyDraw" aria-label="Draw from the deck"><div class="card back"></div><span id="rmyLeft"></span></button><button type="button" class="rmy-disc" id="rmyTake" aria-label="Take the top discard"></button></div><div class="rmy-show" id="rmyShow"></div><div class="banner" id="rmyBan" aria-live="polite"></div><div class="rmy-hand" id="rmyHand" aria-label="Your cards"></div></section>`;
    ctl.innerHTML = '<div class="act" id="rmyAct"><p class="hint bt-hint" id="rmyHint"></p></div>';
    $('rmyDraw').onclick = () => { if (S0 && S0.turn && S0.V.g.stage === 'draw') S0.send({ t: 'draw' }); };
    $('rmyTake').onclick = () => { if (S0 && S0.turn && S0.V.g.stage === 'draw') S0.send({ t: 'take' }); };
    $('rmyHand').onclick = e => { const b = e.target.closest('[data-c]'); if (b && S0 && S0.turn && S0.V.g.stage === 'drop') S0.send({ t: 'drop', id: +b.dataset.c }); };
  },
  update(S) {
    S0 = S;
    const V = S.V, g = V.g, hand = S.my && S.my.h ? S.my.h : [];
    $('rmyOpps').innerHTML = plates(S, { turn: g.turn, delta: g.delta, doing: 'Playing…', extra: i => g.counts[i] + ' cards' });
    $('rmyLeft').textContent = g.left ? g.left + ' left' : '';
    $('rmyTake').innerHTML = g.top >= 0 ? cardH(g.top, 'big') : '';
    const drawing = !!S.turn && g.stage === 'draw', dropping = !!S.turn && g.stage === 'drop';
    $('rmyDraw').classList.toggle('ready', drawing); $('rmyTake').classList.toggle('ready', drawing && g.top >= 0);
    const m = grouped(hand), btn = c => `<button type="button" class="bt-card${dropping ? ' ok' : ''}" data-c="${c}">${cardH(c)}</button>`;
    $('rmyHand').innerHTML = m.groups.map(gr => `<div class="rmy-meld">${gr.map(btn).join('')}</div>`).join('') + m.rest.map(btn).join('');
    $('rmyShow').innerHTML = g.over && g.show ? `<span>${esc(S.nameOf(g.winner))}: winning hand</span><div class="rmy-meld">${grouped(g.show).groups.flat().concat(grouped(g.show).rest).map(c => cardH(c)).join('')}</div>` : '';
    $('rmyBan').innerHTML = g.over && V.summary.length ? `<span>${S.text(V.summary.find(e => e.p === g.winner) || V.summary[0])}</span>` : '';
    $('rmyHint').textContent = drawing ? 'Draw from the deck, or take the face-up card.' : dropping ? 'Tap a card to discard it. Grouped cards are already matched.' : hand.length ? (m.dead ? `${m.dead} points still unmatched.` : 'All matched.') : '';
    return '';
  },
};
Club.register({
  id: 'rummy', cat: 'card', name: 'Rummy', tag: 'Draw and discard until every card is in a set or a run.', min: 2, max: 4, soloBots: 2, roundWord: 'Round', levels: true,
  art: () => ['7♠', '8♠', '9♠'].map(c => `<div class="ltile">${c}</div>`).join(''),
  rules: `<p><b>Goal:</b> be the first to match all seven of your cards.</p>
    <ol><li>On your turn draw one card from the deck, or take the face-up discard.</li>
    <li>Then discard one card. You cannot throw back the card you just took.</li>
    <li>A <b>set</b> is three or four cards of the same number. A <b>run</b> is three or more in a row of the same suit (ace is low).</li>
    <li>Matched cards are grouped for you. When all seven are matched you win the pot.</li></ol>`,
  round, view, ui, priv: (G, i) => ({ h: G.rm && G.rm.hands[i] ? G.rm.hands[i] : [] }),
  _test: { best },
});
})();
