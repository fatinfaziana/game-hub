/* ---------- Draw and Guess: one draws, the others pick what it is ---------- */
(function () {
const INK = ['#1d1d28', '#e0443c', '#2f7de0', '#2f9e55', '#f0a020', '#8a4ad8'];
const MAXPTS = 1800, TIME = 120000;
// Line drawings the computer players can make. [colour, x, y, x, y, ...] on a 100 x 100 sheet.
const ring = (col, x, y, rx, ry = rx, a = 0, b = 360) => { const s = [col]; for (let t = a; t <= b; t += 20) s.push(Math.round(x + Math.cos(t * Math.PI / 180) * rx), Math.round(y + Math.sin(t * Math.PI / 180) * ry)); return s; };
const l = (col, ...p) => [col, ...p];
const ART_LINES = {
  sun: [ring(4, 50, 50, 18), ...[0,45,90,135,180,225,270,315].map(a => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); return l(4, Math.round(50 + c * 25), Math.round(50 + s * 25), Math.round(50 + c * 38), Math.round(50 + s * 38)); })],
  house: [l(0,25,85,25,48,75,48,75,85,25,85), l(1,18,52,50,20,82,52), l(2,44,85,44,64,57,64,57,85), l(2,31,56,40,56,40,66,31,66,31,56)],
  tree: [l(0,45,90,45,60), l(0,56,90,56,60), ring(3,50,40,26), l(0,30,90,72,90)],
  fish: [ring(2,45,50,26,17), l(2,70,50,88,34,88,66,70,50), ring(0,32,45,2), l(2,50,38,56,50,50,62)],
  cat: [ring(0,50,55,26,23), l(0,28,42,30,18,44,34), l(0,56,34,70,18,72,42), ring(0,40,50,3), ring(0,60,50,3), l(1,47,60,53,60,50,64,47,60), l(0,30,60,10,56), l(0,30,66,12,70), l(0,70,60,90,56), l(0,70,66,88,70)],
  car: [l(1,10,70,10,55,28,52,38,36,66,36,78,52,92,56,92,70,10,70), ring(0,28,72,9), ring(0,72,72,9), l(2,42,40,42,52,66,52)],
  flower: [ring(4,50,35,8), ring(1,50,17,10), ring(1,68,35,10), ring(1,50,53,10), ring(1,32,35,10), l(3,50,63,50,92), l(3,50,80,66,70)],
  star: [l(4,50,12,60,38,88,40,66,58,74,86,50,70,26,86,34,58,12,40,40,38,50,12)],
  boat: [l(0,12,62,88,62,72,80,28,80,12,62), l(0,50,62,50,15), l(1,50,18,78,55,50,55), l(2,4,86,20,82,36,86,52,82,68,86,84,82,96,86)],
  apple: [ring(1,40,56,20,24), ring(1,60,56,20,24), l(0,50,34,54,18), ring(3,64,22,10,5)],
  snail: [ring(0,58,52,22), ring(0,60,54,12), ring(0,60,54,4), l(3,86,74,24,74,14,52,22,50,34,70,36,74), l(0,16,52,10,36), l(0,22,50,24,34)],
  umbrella: [ring(1,50,50,38,34,180,360), l(1,12,50,88,50), l(0,50,50,50,84), ring(0,43,84,7,7,0,180)],
  balloon: [ring(5,50,34,22,26), l(5,46,60,54,60,50,66), l(0,50,66,44,76,56,86,50,96)],
  ladder: [l(0,34,10,34,92), l(0,66,10,66,92), ...[22,36,50,64,78].map(y => l(0,34,y,66,y))],
  glasses: [ring(0,29,52,17), ring(0,71,52,17), l(0,46,50,54,50), l(0,12,50,4,34), l(0,88,50,96,34)],
  mountain: [l(0,5,82,36,28,55,60,68,40,95,82,5,82), l(2,28,42,36,48,44,42), ring(4,80,20,9)],
  heart: [l(1,50,84,16,50,14,32,26,22,40,24,50,38,60,24,74,22,86,32,84,50,50,84)],
  moon: [ring(4,52,50,34,34,60,300), ring(4,69,50,29,30,86,274)],
  spider: [ring(0,50,52,14), ring(0,50,34,8), ...[[-1,30],[-1,46],[-1,62],[-1,76],[1,30],[1,46],[1,62],[1,76]].map(([d, y]) => l(0,50 + d * 12, 52, 50 + d * 28, y, 50 + d * 40, y + 12))],
  kite: [l(5,50,8,74,36,50,70,26,36,50,8), l(5,50,8,50,70), l(5,26,36,74,36), l(0,50,70,58,80,44,86,56,96)],
};
const MORE = 'rabbit bridge castle dragon guitar island rocket violin wizard anchor basket candle engine hammer jacket kettle lemon mirror needle pepper saddle table whistle camera carpet cookie dolphin eagle finger helmet jigsaw lantern monkey penguin pillow pumpkin rainbow teapot trophy unicorn volcano zipper blanket compass diamond feather giraffe pancake squirrel turtle ticket'.split(' ');
const POOL = Object.keys(ART_LINES).concat(MORE);
function clean(a) {
  if (!a || a.t !== 'drawing' || !Array.isArray(a.s)) return null;
  let total = 0; const out = [];
  for (const s of a.s.slice(0, 200)) {
    if (!Array.isArray(s) || s.length < 3) continue;
    const n = [Math.max(0, Math.min(INK.length - 1, s[0] | 0))];
    for (let k = 1; k + 1 < s.length && total < MAXPTS; k += 2, total++) n.push(Math.max(0, Math.min(100, Math.round(+s[k] || 0))), Math.max(0, Math.min(100, Math.round(+s[k + 1] || 0))));
    if (n.length >= 3) out.push(n);
  }
  return { t: 'drawing', s: out, w: typeof a.w === 'string' ? a.w : '' };
}
async function round(G, io) {
  const P = G.players, n = P.length;
  const D = G.dr = { drawer: 0, phase: 'draw', word: '', strokes: [], opts: [], pts: P.map(() => 0), picks: {}, over: false, answer: '', turn: -1, num: 0 };
  const used = new Set(), drawable = Object.keys(ART_LINES);
  for (let k = 0; k < n; k++) {
    const i = (G.round - 1 + k) % n, p = P[i], bot = !p.human || G.demo;
    const pool = (bot ? drawable : POOL).filter(w => !used.has(w));
    D.word = pool[rnd(pool.length)]; used.add(D.word);
    Object.assign(D, { drawer: i, phase: 'draw', strokes: [], opts: [], picks: {}, answer: '', turn: i, num: D.num + 1 });
    io.render();
    const art = await io.turn(p, {}, { auto: { t: 'drawing', s: [] }, timeout: TIME, validate: clean, bot: () => ({ t: 'drawing', s: ART_LINES[D.word] }), think: 900 });
    D.strokes = art.s;
    if (!D.strokes.length) { io.ev(p, 'did not draw anything', 'did not draw anything'); continue; }
    const opts = shuffle([D.word, ...shuffle(POOL.filter(w => w !== D.word)).slice(0, 5)]);
    D.opts = opts; D.phase = 'guess'; D.turn = -1; io.render(); await io.sleep(bot ? 2600 : 600);
    let right = 0;
    for (let m = 1; m < n; m++) {
      const j = (i + m) % n, q = P[j];
      D.turn = j; io.render();
      const g = await io.turn(q, {}, { auto: { t: 'guess', w: '' }, timeout: 60000, validate: x => (x && x.t === 'guess' && D.opts.includes(x.w) ? { t: 'guess', w: x.w } : null),
        bot: () => ({ t: 'guess', w: Math.random() < [0.4, 0.6, 0.8][G.level] ? D.word : D.opts.filter(w => w !== D.word)[rnd(D.opts.length - 1)] }), think: 1200 });
      const ok = g.w === D.word; D.picks[j] = ok;
      if (ok) { D.pts[j] += right ? 2 : 3; D.pts[i] += 1; right++; }
      io.ev(q, ok ? 'guesses right' : 'guesses wrong', ok ? 'guess right' : 'guess wrong');
    }
    D.phase = 'reveal'; D.turn = -1; D.answer = D.word;
    io.line(`It was “${D.word}”.`); io.render(); await io.sleep(3200);
  }
  D.over = true; D.phase = 'reveal'; D.turn = -1;
  const top = Math.max(...D.pts);
  winRound(G, top > 0 ? D.pts.map((v, i) => (v === top ? i : -1)).filter(i => i >= 0) : []);
  io.render();
}
function view(G) {
  const D = G.dr;
  if (!D || D.pts.length !== G.players.length) return { drawer: -1, phase: 'draw', strokes: [], opts: [], pts: G.players.map(() => 0), picks: {}, over: false, answer: '', turn: -1, num: 0 };
  return { drawer: D.drawer, phase: D.phase, strokes: D.strokes, opts: D.opts, pts: D.pts, picks: D.picks, over: D.over, answer: D.answer, turn: D.turn, num: D.num };
}
const priv = (G, i) => ({ word: G.dr && G.dr.drawer === i ? G.dr.word : '' });
let S0 = null, mine = [], ink = 0, live = null, shown = '', anim = 0;
const cv = () => $('drCv');
function paintLines(strokes, upto = Infinity) {
  const c = cv(); if (!c) return;
  const x = c.getContext('2d'), k = c.width / 100;
  x.fillStyle = '#fffdf6'; x.fillRect(0, 0, c.width, c.height);
  x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = c.width / 80;
  let left = upto;
  for (const s of strokes) {
    if (left <= 0) break;
    x.strokeStyle = INK[s[0]]; x.beginPath(); x.moveTo(s[1] * k, s[2] * k);
    x.lineTo(s[1] * k + 0.1, s[2] * k);
    for (let i = 3; i + 1 < s.length && left > 0; i += 2, left--) x.lineTo(s[i] * k, s[i + 1] * k);
    x.stroke();
  }
}
function replay(strokes) {
  cancelAnimationFrame(anim);
  const total = strokes.reduce((a, s) => a + s.length / 2, 0), t0 = performance.now(), dur = Math.min(2200, total * 22);
  const f = t => { const q = (t - t0) / dur; if (q >= 1) { paintLines(strokes); return; } paintLines(strokes, Math.ceil(total * q)); anim = requestAnimationFrame(f); };
  anim = requestAnimationFrame(f);
}
const canDraw = () => S0 && S0.turn && S0.V.g.phase === 'draw' && S0.V.g.drawer === S0.me;
const at = e => { const r = cv().getBoundingClientRect(); return [Math.max(0, Math.min(100, Math.round((e.clientX - r.left) / r.width * 100))), Math.max(0, Math.min(100, Math.round((e.clientY - r.top) / r.height * 100)))]; };
const count = () => mine.reduce((a, s) => a + (s.length - 1) / 2, 0);
const ui = {
  mount(stage, ctl) {
    mine = []; ink = 0; live = null; shown = '';
    stage.innerHTML = `<section class="table dr-wrap"><div class="bn-players" id="drPlayers"></div><div class="dr-word" id="drWord" aria-live="polite"></div><canvas id="drCv" class="dr-cv" width="500" height="500" aria-label="Drawing sheet"></canvas><div class="banner" id="drBan" aria-live="polite"></div></section>`;
    ctl.innerHTML = `<div class="act" id="drAct" hidden><div class="dr-tools" id="drTools">${INK.map((c, i) => `<button type="button" class="dr-ink" data-ink="${i}" style="--ink:${c}" aria-label="Colour ${i + 1}"></button>`).join('')}<button type="button" class="pill" id="drUndo">Undo</button><button type="button" class="pill" id="drClear">Clear</button><button type="button" class="b gold" id="drDone">Done</button></div><div class="betrow" id="drOpts"></div><p class="hint bt-hint" id="drHint"></p></div>`;
    const c = cv();
    c.onpointerdown = e => { if (!canDraw() || count() >= MAXPTS) return; e.preventDefault(); c.setPointerCapture(e.pointerId); live = [ink, ...at(e)]; mine.push(live); paintLines(mine); };
    c.onpointermove = e => { if (!live || count() >= MAXPTS) return; const [x, y] = at(e), n = live.length; if (Math.abs(x - live[n - 2]) + Math.abs(y - live[n - 1]) < 2) return; live.push(x, y); paintLines(mine); };
    c.onpointerup = c.onpointercancel = () => { live = null; };
    $('drTools').onclick = e => {
      const k = e.target.closest('[data-ink]'); if (k) { ink = +k.dataset.ink; ui.update(S0); return; }
      if (e.target.id === 'drUndo') { mine.pop(); paintLines(mine); }
      if (e.target.id === 'drClear') { mine = []; paintLines(mine); }
      if (e.target.id === 'drDone') { if (!mine.length) { $('drHint').textContent = 'Draw something first.'; return; } S0.send({ t: 'drawing', s: mine }); }
    };
    $('drOpts').onclick = e => { const b = e.target.closest('[data-w]'); if (b && S0.turn) S0.send({ t: 'guess', w: b.dataset.w }); };
    paintLines([]);
  },
  update(S) {
    S0 = S;
    const V = S.V, g = V.g, me = S.me, iDraw = g.drawer === me;
    $('drPlayers').innerHTML = V.seats.map((s, i) => `<span class="${i === g.turn ? 'near' : ''}"><b>${i === g.drawer ? '✏️ ' : ''}${esc(S.nameOf(i))}</b>${g.pts[i]} pts${g.picks[i] === true ? ' ✓' : g.picks[i] === false ? ' ✗' : ''}</span>`).join('');
    const word = iDraw && S.my && S.my.word ? S.my.word : '';
    $('drWord').innerHTML = g.phase === 'reveal' && g.answer ? `It was <b>${esc(g.answer)}</b>` : iDraw ? (word ? `Draw: <b>${esc(word)}</b>` : 'Your drawing') : g.phase === 'draw' ? (g.drawer >= 0 ? `${esc(S.nameOf(g.drawer))} is drawing…` : '') : `What did ${esc(S.nameOf(g.drawer))} draw?`;
    const key = g.num + '|' + (g.strokes.length ? 'art' : 'blank');
    if (key !== shown) {
      const fresh = shown.split('|')[0] !== String(g.num);
      shown = key;
      if (fresh && !g.strokes.length) { mine = []; live = null; paintLines([]); }
      else if (g.strokes.length) { if (iDraw) paintLines(g.strokes); else replay(g.strokes); }
    }
    const drawing = canDraw(), guessing = !!S.turn && g.phase === 'guess';
    cv().classList.toggle('on', drawing);
    $('drAct').hidden = !drawing && !guessing;
    $('drTools').hidden = !drawing; $('drOpts').hidden = !guessing;
    $('drTools').querySelectorAll('[data-ink]').forEach(b => b.classList.toggle('on', +b.dataset.ink === ink));
    if (guessing) $('drOpts').innerHTML = g.opts.map(w => `<button type="button" class="pill" data-w="${w}">${w}</button>`).join('');
    $('drHint').textContent = drawing ? 'Draw with a finger or mouse, then press Done. No letters or numbers.' : guessing ? 'Pick the word.' : '';
    $('drBan').innerHTML = g.over && V.summary.length ? V.summary.map(e => `<span>${S.text(e)}</span>`).join('') : '';
    return '';
  },
};
Club.register({
  id: 'drawguess', cat: 'group', cats: ['word'], name: 'Draw and Guess', tag: 'One player draws the secret word. Everyone else guesses it.', min: 2, max: 8, soloBots: 2, roundWord: 'Round', noChips: true, levels: true,
  art: () => ['✏', '?', '!'].map(c => `<div class="ltile">${c}</div>`).join(''),
  rules: `<p><b>Goal:</b> score the most points by drawing clearly and guessing well.</p>
    <ol><li>Players take turns to draw. Only the artist sees the secret word.</li>
    <li>Draw it without letters or numbers, then press <b>Done</b> (you have two minutes).</li>
    <li>The others pick the word from six choices, one at a time.</li>
    <li>The first right guess scores 3, later ones 2. The artist gets 1 for each right guess.</li>
    <li>Computer players can draw simple pictures; their guesses of your drawing are partly luck.</li></ol>`,
  round, view, ui, priv,
  _test: { clean, ART_LINES },
});
})();
