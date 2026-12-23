/* All the drawings in Bread Quest. Each function returns an SVG string. */
const Art = (() => {
const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const STOPS = [[0, '#f6e3bd'], [.45, '#edc27a'], [1, '#c9812f'], [1.5, '#6e3a1a'], [2, '#33190f']];
function crust(d) { d = Math.max(0, Math.min(2, d)); for (let i = 1; i < STOPS.length; i++) if (d <= STOPS[i][0]) { const [a, x] = STOPS[i - 1], [b, y] = STOPS[i]; return mixHex(x, y, (d - a) / (b - a)); } }

function room() {
  let s = '<rect width="360" height="300" fill="#c98f8a"/>';
  for (let y = 0; y < 5; y++) for (let x = -1; x < 8; x++) s += `<rect x="${x * 52 + (y % 2) * 26 + 1.5}" y="${y * 40 + 1.5}" width="49" height="37" rx="4" fill="${(x + y) % 3 ? '#d6a09a' : '#dcaaa2'}"/>`;
  return s + '<rect y="196" width="360" height="104" fill="#8a5237"/><rect y="196" width="360" height="9" fill="#a8694a"/><path d="M0 232H360M0 268H360" stroke="#7a452d" stroke-width="2"/><rect y="205" width="360" height="5" fill="#6d3c27" opacity=".45"/>';
}
const shadow = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .1 + 3}" fill="#3d1c14" opacity=".3"/>`;
const text = (x, y, t, size = 15, fill = '#fff', extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" ${extra}>${t}</text>`;
const pill = (x, y, t, fill = '#3d2433') => `<rect x="${x - t.length * 4.6 - 12}" y="${y - 17}" width="${t.length * 9.2 + 24}" height="26" rx="13" fill="${fill}"/>` + text(x, y + 1, t, 15);
const sprig = (x, y, r = 0, k = 1) => { let s = `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})"><path d="M0 22Q2 0 0 -22" stroke="#5c4a2c" stroke-width="2.4" fill="none"/>`; for (let i = -20; i < 20; i += 5) s += `<path d="M0 ${i}l-9 -7M0 ${i}l9 -7" stroke="${i % 2 ? '#3f6a4b' : '#578a62'}" stroke-width="3.2" stroke-linecap="round"/>`; return s + '</g>'; };

function bowl(cx, cy, inner = '', w = 100) {
  return shadow(cx, cy + 72, w * .75) + `<path d="M${cx - w} ${cy}Q${cx - w * .85} ${cy + 74} ${cx - 34} ${cy + 74}H${cx + 34}Q${cx + w * .85} ${cy + 74} ${cx + w} ${cy}Z" fill="#fdf3e4"/><path d="M${cx - w * .95} ${cy + 22}Q${cx} ${cy + 46} ${cx + w * .95} ${cy + 22}L${cx + w * .9} ${cy + 34}Q${cx} ${cy + 60} ${cx - w * .9} ${cy + 34}Z" fill="#b02e55"/><ellipse cx="${cx}" cy="${cy}" rx="${w}" ry="${w * .22}" fill="#e2cdb4"/>${inner}<ellipse cx="${cx}" cy="${cy}" rx="${w}" ry="${w * .22}" fill="none" stroke="#fffaf0" stroke-width="5"/>`;
}
function garlic(x, y, k = 1, cut = 0) {
  return `<g transform="translate(${x} ${y}) scale(${k})">${cut ? '' : '<path d="M-4 -46Q-1 -30 -10 -22H10Q2 -32 5 -47Z" fill="#e9d6bd"/>'}<path d="M0 -26C-14 -22 -40 -10 -36 14C-33 32 -14 32 0 32C14 32 33 32 36 14C40 -10 14 -22 0 -26Z" fill="#fbf1e2"/><path d="M0 -26C-10 -8 -12 14 -8 32M0 -26C10 -8 12 14 8 32M-7 -24C-24 -8 -28 12 -22 29M7 -24C24 -8 28 12 22 29" stroke="#d9b9b4" stroke-width="2.2" fill="none"/>${cut ? '<ellipse cx="0" cy="-20" rx="19" ry="6.5" fill="#f3dca0"/><path d="M-10 -20h5M-2 -22h5M6 -19h5M-3 -17h5" stroke="#d1a95d" stroke-width="3" stroke-linecap="round"/>' : ''}</g>`;
}
function loaf(cx, cy, d = 0, cuts = [], k = 1) {
  const c = crust(d), e = mixHex(c, '#5a2a12', .35), hi = mixHex(c, '#fff2d0', .4), inn = crust(Math.max(0, d - .55));
  let s = `<g transform="translate(${cx} ${cy}) scale(${k})"><path d="M-108 26C-112 -30 -62 -62 0 -62C62 -62 112 -30 108 26C106 50 62 56 0 56C-62 56 -106 50 -108 26Z" fill="${e}"/><path d="M-104 20C-106 -30 -60 -60 0 -60C60 -60 106 -30 104 20C100 42 60 46 0 46C-60 46 -100 42 -104 20Z" fill="${c}"/><path d="M-82 -8C-70 -36 -40 -48 -8 -50" stroke="${hi}" stroke-width="9" stroke-linecap="round" fill="none" opacity=".7"/>`;
  for (const [x, y, r] of [[-62, 14, 20], [-20, 32, 70], [38, 28, -30], [72, -4, 40], [14, -44, 80], [-46, -32, 10], [54, -34, 100]]) s += `<path d="M-6 0H6" transform="translate(${x} ${y}) rotate(${r})" stroke="#3f6a4b" stroke-width="3.4" stroke-linecap="round"/>`;
  for (const [a, b, x, y] of cuts) { const mx = (a + x) / 2 + (y - b) * .14, my = (b + y) / 2 - (x - a) * .14; s += `<path d="M${a} ${b}Q${mx} ${my} ${x} ${y}" stroke="${e}" stroke-width="${d > .3 ? 14 : 7}" stroke-linecap="round" fill="none"/><path d="M${a} ${b}Q${mx} ${my} ${x} ${y}" stroke="${inn}" stroke-width="${d > .3 ? 9 : 3}" stroke-linecap="round" fill="none"/>`; }
  return s + '</g>';
}
const steam = (x, y) => [-26, 0, 26].map((o, i) => `<path d="M${x + o} ${y}q-9 -13 0 -26t0 -26" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity="${.35 + i * .1}"/>`).join('');
const potBack = (x, y) => shadow(x, y + 92, 130) + `<ellipse cx="${x}" cy="${y}" rx="132" ry="30" fill="#6d1832"/><ellipse cx="${x}" cy="${y + 4}" rx="120" ry="24" fill="#2b1520"/>`;
const potFront = (x, y) => `<path d="M${x - 132} ${y}Q${x} ${y + 60} ${x + 132} ${y}L${x + 120} ${y + 74}Q${x + 116} ${y + 92} ${x + 92} ${y + 92}H${x - 92}Q${x - 116} ${y + 92} ${x - 120} ${y + 74}Z" fill="#b02e55"/><path d="M${x - 118} ${y + 30}Q${x - 112} ${y + 70} ${x - 96} ${y + 82}" stroke="#d9628a" stroke-width="7" stroke-linecap="round" fill="none"/><rect x="${x - 152}" y="${y + 16}" width="28" height="16" rx="8" fill="#7f1d3b"/><rect x="${x + 124}" y="${y + 16}" width="28" height="16" rx="8" fill="#7f1d3b"/>`;
const lid = (x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-136 2C-130 -40 -60 -56 0 -56C60 -56 130 -40 136 2Q0 34 -136 2Z" fill="#b02e55"/><path d="M-136 2Q0 34 136 2L134 -8Q0 22 -134 -8Z" fill="#7f1d3b"/><path d="M-96 -24Q-66 -42 -26 -45" stroke="#d9628a" stroke-width="7" stroke-linecap="round" fill="none"/><rect x="-10" y="-68" width="20" height="14" fill="#d69b32"/><ellipse cx="0" cy="-70" rx="21" ry="9" fill="#ffcf6b"/></g>`;

const JAR = { flour: ['#fffaf0', 'Flour'], sugar: ['#ffe3ea', 'Sugar'], salt: ['#d6e4ef', 'Salt'], yeast: ['#d8b48a', 'Yeast'], cornstarch: ['#f3f0c9', 'Cornstarch'], cinnamon: ['#a75d32', 'Cinnamon'] };
function item(k, x, y) {
  if (k === 'garlic') return garlic(x, y - 22, .62) + text(x, y + 17, 'Garlic', 13);
  if (k === 'rosemary') return sprig(x - 8, y - 22, -14, .95) + sprig(x + 8, y - 22, 14, .95) + text(x, y + 17, 'Rosemary', 13);
  if (k === 'oil') return `<path d="M${x - 13} ${y}V${y - 28}Q${x - 13} ${y - 36} ${x - 5} ${y - 40}V${y - 54}H${x + 5}V${y - 40}Q${x + 13} ${y - 36} ${x + 13} ${y - 28}V${y}Z" fill="#8a9a3c"/><rect x="${x - 6}" y="${y - 60}" width="12" height="8" rx="2" fill="#5c3a26"/><rect x="${x - 13}" y="${y - 24}" width="26" height="15" fill="#f8edc8"/>` + text(x, y + 17, 'Olive oil', 13);
  if (k === 'pot') return `<path d="M${x - 29} ${y - 30}H${x + 29}V${y - 8}Q${x + 29} ${y} ${x + 20} ${y}H${x - 20}Q${x - 29} ${y} ${x - 29} ${y - 8}Z" fill="#b02e55"/><path d="M${x - 32} ${y - 31}Q${x} ${y - 54} ${x + 32} ${y - 31}Z" fill="#7f1d3b"/><circle cx="${x}" cy="${y - 45}" r="5" fill="#ffcf6b"/>` + text(x, y + 17, 'Dutch oven', 13);
  const [c, n] = JAR[k];
  return `<rect x="${x - 21}" y="${y - 44}" width="42" height="44" rx="8" fill="${c}"/><rect x="${x - 21}" y="${y - 44}" width="12" height="44" rx="6" fill="#fff" opacity=".4"/><rect x="${x - 18}" y="${y - 53}" width="36" height="12" rx="4" fill="#7f1d3b"/>` + text(x, y + 17, n, 13);
}

function ada(mood = '', o = {}) {
  const mouth = mood === 'oh' ? '<ellipse cx="50" cy="67" rx="4.5" ry="5.5" fill="#5a1a2c"/>' : mood === 'win' ? '<path d="M39 62Q50 78 61 62Z" fill="#5a1a2c"/><path d="M42 63H58L56 66H44Z" fill="#fff"/>' : '<path d="M41 63Q50 72 59 63" stroke="#5a1a2c" stroke-width="3" fill="none" stroke-linecap="round"/>';
  const eye = x => mood === 'win' ? `<path d="M${x - 5} 53q5 -6 10 0" stroke="#24120f" stroke-width="3" fill="none" stroke-linecap="round"/>` : `<ellipse cx="${x}" cy="52" rx="3.4" ry="4.2" fill="#24120f"/><circle cx="${x + 1.2}" cy="50.4" r="1.2" fill="#fff"/><path d="M${x < 50 ? x - 4 : x + 4} 49l${x < 50 ? -3 : 3} -2.5" stroke="#24120f" stroke-width="2" stroke-linecap="round"/>`;
  let curls = ''; for (const [x, y, r] of [[22, 40, 13], [16, 53, 12], [19, 67, 11], [78, 40, 13], [84, 53, 12], [81, 67, 11], [32, 30, 12], [68, 30, 12], [27, 77, 8], [73, 77, 8]]) curls += `<circle cx="${x}" cy="${y}" r="${r}" fill="#2a1512"/>`;
  return `<g>${curls}<path d="M${o.body ? '6 150Q10 96 36 88H64Q90 96 94 150' : '12 104Q22 86 50 84Q78 86 88 104'}Z" fill="#fff6e6"/><rect x="43" y="74" width="14" height="16" fill="#7a4a30"/>${o.body ? '<path d="M30 150V104Q50 112 70 104V150Z" fill="#b02e55"/><path d="M30 106L38 87M70 106L62 87" stroke="#b02e55" stroke-width="6"/><path d="M41 126h18v14H41z" fill="#8e2143"/>' : '<path d="M32 104V94Q50 100 68 94V104Z" fill="#b02e55"/>'}
  <path d="M26 52C26 32 38 27 50 27C62 27 74 32 74 52C74 70 62 80 50 80C38 80 26 70 26 52Z" fill="#8f5a3c"/><path d="M27 46Q36 40 45 32Q60 40 73 46Q72 27 50 26Q28 27 27 46Z" fill="#2a1512"/>
  <path d="M27 30Q22 8 38 11Q44 0 54 6Q66 0 68 13Q80 14 73 30Q50 22 27 30Z" fill="#fff"/><path d="M27 30Q50 22 73 30L72 36Q50 28 28 36Z" fill="#ffcf6b"/>
  ${eye(41)}${eye(59)}<path d="M36 44q5 -3 9 -1M55 43q5 -2 9 1" stroke="#2a1512" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M48 59q2 2 4 0" stroke="#6d3f28" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="34" cy="61" r="4.5" fill="#d9628a" opacity=".45"/><circle cx="66" cy="61" r="4.5" fill="#d9628a" opacity=".45"/><circle cx="25" cy="66" r="4.5" fill="none" stroke="#ffcf6b" stroke-width="2.4"/><circle cx="75" cy="66" r="4.5" fill="none" stroke="#ffcf6b" stroke-width="2.4"/>${mouth}</g>`;
}
const face = m => `<svg viewBox="0 0 100 104" aria-hidden="true">${ada(m)}</svg>`;

function poster() {
  let s = '<rect width="480" height="360" fill="#c98f8a"/>';
  for (let y = 0; y < 6; y++) for (let x = -1; x < 9; x++) s += `<rect x="${x * 58 + (y % 2) * 29 + 2}" y="${y * 42 + 2}" width="54" height="38" rx="5" fill="${(x + y) % 3 ? '#d6a09a' : '#dcaaa2'}"/>`;
  s += '<rect x="26" y="26" width="164" height="150" rx="10" fill="#fff6e6"/><rect x="36" y="36" width="144" height="130" fill="#5b3a63"/><path d="M36 118H180V166H36Z" fill="#d9735f"/><path d="M36 96H180V122H36Z" fill="#97506b"/><circle cx="138" cy="122" r="17" fill="#ffcf6b"/><path d="M36 146Q64 112 92 140Q122 118 180 150V166H36Z" fill="#3d2433"/><path d="M60 148v-26q0 -5 5 -5t5 5v26M52 136q0 -8 0 -4v-3q0 10 10 9" stroke="#3d2433" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M108 36V166M36 96H180" stroke="#fff6e6" stroke-width="7"/><rect x="18" y="172" width="180" height="12" rx="4" fill="#fff6e6"/>';
  s += '<rect x="316" y="112" width="148" height="10" rx="3" fill="#8a5237"/>' + `<g transform="translate(0 -1)">${['flour', 'sugar', 'yeast'].map((k, i) => { const x = 342 + i * 48; return `<rect x="${x - 19}" y="70" width="38" height="42" rx="8" fill="${JAR[k][0]}"/><rect x="${x - 16}" y="61" width="32" height="12" rx="4" fill="#7f1d3b"/>`; }).join('')}</g>`;
  s += sprig(346, 152, 180, 1.1) + sprig(370, 154, 172, 1.1) + sprig(394, 152, 186, 1.1) + '<path d="M334 128H406" stroke="#5c3a26" stroke-width="3"/>';
  s += '<path d="M232 0V20" stroke="#3d2433" stroke-width="4"/><path d="M204 48Q206 18 232 18Q258 18 260 48Z" fill="#ffcf6b"/><path d="M204 48L130 262H334L260 48Z" fill="#ffe9b0" opacity=".16"/>';
  s += `<g transform="translate(150 76) scale(1.72)">${ada('win', { body: 1 })}</g>`;
  s += '<rect y="284" width="480" height="76" fill="#8a5237"/><rect y="278" width="480" height="13" fill="#a8694a"/><path d="M0 324H480" stroke="#7a452d" stroke-width="2.5"/>';
  s += '<ellipse cx="236" cy="326" rx="142" ry="17" fill="#5f3420"/><ellipse cx="236" cy="319" rx="142" ry="17" fill="#c98d5c"/>' + loaf(236, 277, 1, [[-60, 8, -28, -40], [-14, 18, 14, -44], [36, 12, 58, -30]], 1.05);
  s += garlic(66, 300, .85) + garlic(102, 312, .6) + `<g transform="translate(414 236) scale(.44)">${potBack(0, 60)}${potFront(0, 60)}${lid(0, 60)}</g>`;
  return s;
}
return { crust, room, shadow, text, pill, sprig, bowl, garlic, loaf, steam, potBack, potFront, lid, item, face, poster };
})();
