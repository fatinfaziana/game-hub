/* ---------- Werewolf ----------
   Everyone who is alive is asked at night, whatever their role, so waiting for
   a move never gives away who the wolves are. */
(function () {
const ICON = { wolf: '🐺', seer: '🔮', doctor: '🩺', villager: '🧑‍🌾' };
const TITLE = { wolf: 'Werewolf', seer: 'Seer', doctor: 'Doctor', villager: 'Villager' };
const rolesFor = n => { const w = n >= 12 ? 3 : n >= 7 ? 2 : 1, r = Array(w).fill('wolf').concat('seer'); if (n >= 6) r.push('doctor'); while (r.length < n) r.push('villager'); return r; };
const winnerOf = (roles, alive) => { const w = roles.filter((r, i) => r === 'wolf' && alive[i]).length, o = alive.filter(Boolean).length - w; return w === 0 ? 'village' : w >= o ? 'wolves' : ''; };
// Most picked seat; a tie gives -1 unless first = true.
function tally(picks, first) {
  const c = {}; for (const t of picks) if (t >= 0) c[t] = (c[t] || 0) + 1;
  const top = Math.max(0, ...Object.values(c)), best = Object.keys(c).filter(k => c[k] === top).map(Number);
  return !top ? -1 : best.length === 1 || first ? best[rnd(best.length)] : -1;
}
async function round(G, io) {
  const P = G.players, n = P.length;
  const W = G.ww = { roles: shuffle(rolesFor(n)), alive: P.map(() => true), phase: 'start', day: 0, turn: -1, news: 'Check your role. Keep it secret!', votes: {}, seen: P.map(() => ({})), over: false, side: '', lastSave: -1 };
  const living = () => W.alive.map((a, i) => (a ? i : -1)).filter(i => i >= 0);
  const pickOne = l => (l.length ? l[rnd(l.length)] : -1);
  const ask = async (i, targets, botPick, ms) => {
    W.turn = i; io.render();
    const a = await io.turn(P[i], { targets }, { auto: { t: 'pick', to: -1 }, timeout: ms, validate: x => (x && x.t === 'pick' && targets.includes(x.to) ? { t: 'pick', to: x.to } : null), bot: () => ({ t: 'pick', to: botPick() }), think: 500 });
    return a.to;
  };
  io.render(); await io.sleep(2500);
  while (!W.over) {
    W.day++; W.phase = 'night'; W.votes = {}; W.news = `Night ${W.day}. Everyone takes a secret turn.`; io.render(); await io.sleep(1200);
    const wolfPicks = []; let saved = -1;
    for (const i of living()) {
      const role = W.roles[i], others = living().filter(j => j !== i);
      const targets = role === 'doctor' ? living().filter(j => j !== W.lastSave) : role === 'wolf' ? others.filter(j => W.roles[j] !== 'wolf') : others;
      const to = await ask(i, targets, () => (role === 'seer' ? pickOne(targets.filter(j => !(j in W.seen[i]))) : pickOne(targets)), 60000);
      if (role === 'wolf') wolfPicks.push(to);
      else if (role === 'doctor') saved = to;
      else if (role === 'seer' && to >= 0) W.seen[i][to] = W.roles[to] === 'wolf';
    }
    W.lastSave = saved;
    const victim = tally(wolfPicks, true);
    if (victim >= 0 && victim !== saved) { W.alive[victim] = false; W.news = 'The wolves struck in the night.'; io.ev(P[victim], `was taken by the wolves. They were a ${TITLE[W.roles[victim]]}.`, `were taken by the wolves. You were a ${TITLE[W.roles[victim]]}.`); W.victim = victim; }
    else { W.news = 'Quiet night. Nobody was taken.'; io.line('Quiet night. Nobody was taken.'); W.victim = -1; }
    W.side = winnerOf(W.roles, W.alive);
    if (W.side) break;
    W.phase = 'day'; io.render();
    for (const i of living()) {
      const to = await ask(i, living().filter(j => j !== i), () => {
        const others = living().filter(j => j !== i), wolf = W.roles[i] === 'wolf';
        const found = others.filter(j => W.seen[i][j] === true);
        if (found.length) return found[0];
        const ok = wolf ? others.filter(j => W.roles[j] !== 'wolf') : others.filter(j => W.seen[i][j] !== false);
        const lead = tally(Object.values(W.votes), true);
        return ok.includes(lead) && Math.random() < 0.55 ? lead : pickOne(ok.length ? ok : others);
      }, 120000);
      W.votes[i] = to;
      if (to >= 0) io.line(`${P[i].human ? 'A player' : P[i].name} has voted.`);
    }
    const out = tally(Object.values(W.votes));
    W.phase = 'result'; W.turn = -1; W.victim = out;
    if (out >= 0) { W.alive[out] = false; W.news = 'The village has voted.'; io.ev(P[out], `is voted out. They were a ${TITLE[W.roles[out]]}.`, `are voted out. You were a ${TITLE[W.roles[out]]}.`); }
    else { W.news = 'The vote was tied. Nobody leaves.'; io.line(W.news); }
    io.render(); await io.sleep(4000);
    W.side = winnerOf(W.roles, W.alive);
    if (W.side || W.day >= 20) break;
  }
  W.over = true; W.phase = 'result'; W.turn = -1;
  const wolves = W.side === 'wolves';
  W.news = wolves ? 'The werewolves win!' : W.side ? 'The village wins!' : 'Nobody wins this time.';
  winRound(G, W.side ? W.roles.map((r, i) => ((r === 'wolf') === wolves ? i : -1)).filter(i => i >= 0) : []);
  G.summary = [{ p: -1, s: W.news }]; G.log.push({ p: -1, s: W.news, st: true });
  io.render();
}
function view(G) {
  const W = G.ww;
  if (!W || W.roles.length !== G.players.length) return { alive: G.players.map(() => true), phase: 'start', day: 0, turn: -1, news: '', votes: {}, over: false, roles: null, shown: {}, victim: -1 };
  const shown = {}; W.roles.forEach((r, i) => { if (!W.alive[i] || W.over) shown[i] = r; });
  return { alive: W.alive, phase: W.phase, day: W.day, turn: W.over ? -1 : W.turn, news: W.news, votes: W.phase === 'result' ? W.votes : {}, over: W.over, shown, victim: W.victim === undefined ? -1 : W.victim };
}
function priv(G, i) {
  const W = G.ww;
  if (!W || !W.roles[i]) return { role: '' };
  const role = W.roles[i];
  return { role, pack: role === 'wolf' ? W.roles.map((r, j) => (r === 'wolf' && j !== i ? j : -1)).filter(j => j >= 0) : [], seen: W.seen[i] };
}
let S0 = null, hide = false;
const ui = {
  mount(stage, ctl) {
    hide = false;
    stage.innerHTML = `<section class="table wf-wrap"><div class="wf-sky" id="wfSky"></div><button type="button" class="wf-role" id="wfRole"></button><div class="wf-seats" id="wfSeats"></div></section>`;
    ctl.innerHTML = '<div class="act"><p class="hint bt-hint" id="wfHint"></p></div>';
    $('wfRole').onclick = () => { hide = !hide; ui.update(S0); };
    $('wfSeats').onclick = e => { const b = e.target.closest('[data-to]'); if (b && S0.turn && !b.disabled) S0.send({ t: 'pick', to: +b.dataset.to }); };
  },
  update(S) {
    S0 = S;
    const V = S.V, g = V.g, my = S.my || {}, role = my.role || '', pick = S.turn ? (S.turn.data.targets || []) : [];
    const night = g.phase === 'night';
    $('wfSky').className = 'wf-sky' + (night ? ' night' : '');
    $('wfSky').innerHTML = `<span aria-hidden="true">${night ? '🌙' : g.over ? '🏆' : '☀️'}</span><b>${esc(g.news)}</b>`;
    $('wfRole').hidden = !role;
    $('wfRole').innerHTML = hide ? 'Role hidden. Tap to show.' : `${ICON[role] || ''} You are a <b>${TITLE[role] || ''}</b>${role === 'wolf' && my.pack && my.pack.length ? ' with ' + my.pack.map(j => esc(S.nameOf(j))).join(', ') : ''} <small>tap to hide</small>`;
    $('wfSeats').innerHTML = V.seats.map((s, i) => {
      const dead = !g.alive[i], r = g.shown[i], votes = Object.values(g.votes).filter(t => t === i).length;
      const note = r ? `${ICON[r]} ${TITLE[r]}` : !hide && my.seen && i in my.seen ? (my.seen[i] ? '🐺 Wolf!' : 'Not a wolf') : !hide && my.pack && my.pack.includes(i) ? '🐺 Pack' : g.turn === i ? (night ? 'Taking a turn' : 'Voting') : 'In the village';
      return `<button type="button" class="wf-p${dead ? ' dead' : ''}${pick.includes(i) ? ' can' : ''}${g.victim === i ? ' hit' : ''}" data-to="${i}"${pick.includes(i) ? '' : ' disabled'}><b>${esc(S.nameOf(i))}</b><span>${note}${votes ? ` · ${votes} vote${votes > 1 ? 's' : ''}` : ''}</span></button>`;
    }).join('');
    const doing = role === 'wolf' ? 'Choose who the pack takes.' : role === 'seer' ? 'Choose someone to check.' : role === 'doctor' ? 'Choose someone to protect.' : 'Tap the person you trust least.';
    $('wfHint').textContent = S.turn ? (night ? doing : 'Talk it over, then tap who to vote out.') : S.me >= 0 && !g.alive[S.me] && !g.over ? 'You are out. Watch quietly and do not give hints.' : night ? 'Night time. Wait for your secret turn.' : 'Discuss out loud, then vote.';
    return '';
  },
};
Club.register({
  id: 'werewolf', cat: 'group', cats: ['mind'], name: 'Werewolf', tag: 'Find the wolves hiding in your village before it is too late.', min: 5, max: 12, soloBots: 5, roundWord: 'Game', noChips: true,
  art: () => ['🐺', '🌙', '🔮'].map(c => `<div class="ltile">${c}</div>`).join(''),
  rules: `<p><b>Goal:</b> the village must vote out every werewolf. The wolves win when they equal the others.</p>
    <ol><li>Everyone gets a secret role: Werewolf, Seer, Doctor (6 or more players) or Villager. Keep your screen to yourself.</li>
    <li>At <b>night</b> everyone takes a turn. Wolves choose a victim, the seer checks one person, the doctor protects one. Villagers just pick who they suspect.</li>
    <li>By <b>day</b> talk it over out loud, then vote. The most votes leaves the game; a tie keeps everyone.</li>
    <li>Players who are out stay quiet.</li></ol>`,
  round, view, ui, priv,
  _test: { rolesFor, winnerOf, tally },
});
})();
