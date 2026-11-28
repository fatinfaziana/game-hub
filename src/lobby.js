/* ---------- lobby dressing: drawn backgrounds and the rotating spotlight ---------- */
(() => {
  // A tile of little drawn game pieces, repeated behind the pages.
  const shapes = (c) => {
    const s = `fill="none" stroke="${c[0]}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"`;
    const at = (x, y, a, col, body) => `<g transform="translate(${x} ${y}) rotate(${a})" ${s.replace(c[0], col)}>${body}</g>`;
    return at(34, 34, -14, c[0], '<rect x="-15" y="-15" width="30" height="30" rx="7"/><path d="M-6-6h.1M6 6h.1M0 0h.1M6-6h.1M-6 6h.1" stroke-width="4.5"/>') +
      at(110, 26, 12, c[1], '<rect x="-12" y="-17" width="24" height="34" rx="4"/><path d="M0 7C-9 0-7-8 0-3C7-8 9 0 0 7Z"/>') +
      at(184, 42, 0, c[2], '<path d="M0-16l4.7 10 11 1.3-8 7.7 2 11-9.7-5.5-9.7 5.5 2-11-8-7.7 11-1.3Z"/>') +
      at(64, 100, 8, c[3], '<circle r="15"/><path d="M-15 0h30M0-15v30M-10-11q8 11 0 22M10-11q-8 11 0 22"/>') +
      at(146, 98, -8, c[0], '<path d="M-9 16h18l-3-6q-4-6-3-12a8 8 0 1 0-12 0q1 6-3 12Z"/>') +
      at(30, 170, 10, c[2], '<path d="M-18-6q18-10 36 0q4 18-4 20q-6 1-9-8h-10q-3 9-9 8q-8-2-4-20ZM-11 0h8M-7-4v8M8-2h.1M12 3h.1"/>') +
      at(112, 170, -12, c[1], '<circle r="15"/><circle r="8"/><circle r="1.5"/><path d="M0 0l17-17M12-18l-1 7 7-1"/>') +
      at(186, 126, 14, c[3], '<path d="M-8-14v22a6 6 0 1 1-4-6M-8-14l18-4v20a6 6 0 1 1-4-6"/>') +
      at(180, 190, 0, c[0], '<path d="M0-14C8-6 15-2 12 5q-3 7-10 2l3 9h-10l3-9q-7 5-10-2c-3-7 4-11 12-19Z"/>');
  };
  const url = c => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220">${shapes(c)}</svg>`)}")`;
  const r = document.documentElement.style;
  r.setProperty('--doodle-dark', url(['rgba(255,255,255,.09)', 'rgba(255,120,150,.18)', 'rgba(255,210,80,.18)', 'rgba(90,210,255,.16)']));
  r.setProperty('--doodle-light', url(['rgba(86,96,200,.17)', 'rgba(230,70,110,.19)', 'rgba(230,150,0,.24)', 'rgba(0,150,190,.2)']));
  r.setProperty('--doodle-felt', url(['rgba(255,255,255,.055)', 'rgba(255,255,255,.055)', 'rgba(255,255,255,.055)', 'rgba(255,255,255,.055)']));
})();

const SPOT = [['ludo', 'New'], ['bingo', 'Great for groups'], ['drawguess', 'Party favourite'], ['werewolf', 'Who is the wolf?'], ['match3', 'Quick play'], ['chess', 'Classic'], ['pool', 'Take your shot'], ['crazy8', 'Card night']];
let spotI = 0;
const spotList = () => SPOT.filter(([id]) => Club.games[id]);
// The big rotating picture at the top of the lobby. cls adds the landscape tile classes.
function spotHTML(cls) {
  const list = spotList(), [id, tag] = list[spotI % list.length], D = Club.games[id];
  return `<button type="button" class="spot ${cls || ''}" data-g="${id}">${coverHTML(id).replace('xMidYMid slice', 'xMidYMid meet')}
    <span class="sp-float" aria-hidden="true"><i>🎲</i><i>⭐</i><i>🃏</i><i>🎯</i><i>🎈</i></span>
    <span class="sp-text"><em>${esc(tag)}</em><b>${esc(D.name)}</b><small>${esc(D.tag)}</small><u>▶ Play</u></span>
    <span class="sp-dots" aria-hidden="true">${list.map((_, k) => `<i${k === spotI % list.length ? ' class="on"' : ''}></i>`).join('')}</span></button>`;
}
setInterval(() => {
  const el = document.querySelector('#home:not([hidden]) #browse:not([hidden]) .spot');
  if (!el || document.hidden || el.matches(':hover, :focus-visible')) return;
  spotI++;
  const t = document.createElement('template'); t.innerHTML = spotHTML([...el.classList].filter(c => c !== 'spot').join(' '));
  el.replaceWith(t.content.firstElementChild);
}, 5000);
