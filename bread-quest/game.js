/* Bread Quest: screens, cooking mini-games and code challenges. */
{
const { SETUP, LEVELS, full, program } = BreadQuest;
const $ = s => document.querySelector(s);
const stage = $('#stage'), panel = $('#panel');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
const wait = ms => new Promise(r => setTimeout(r, ms));
const starry = n => '★'.repeat(n) + '☆'.repeat(3 - n);

/* ---------- saved progress ---------- */
const KEY = 'bread-quest-1';
const fresh = () => ({ stars: Array(8).fill(0), cuts: [], crust: 1, name: '', src: '', quests: [0, 0, 0], sound: true });
let S = fresh();
try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const xpNow = skip => LEVELS.reduce((n, l, i) => n + (S.stars[i] && i !== skip ? l.xp : 0), 0);
const nextLevel = () => { const i = S.stars.findIndex(x => !x); return i < 0 ? 8 : i; };

/* ---------- sound ---------- */
let ac;
function tone(f, d = .12, type = 'sine', at = 0, v = .13) {
  if (!S.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
  } catch (e) {}
}
const fx = { tap: () => tone(520, .07, 'triangle'), good: () => { tone(660); tone(880, .16, 'sine', .08); }, bad: () => tone(170, .18, 'triangle'), win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .24, 'triangle', i * .1)) };

/* ---------- shared bits ---------- */
let view = 'map', G = null, run = 0;   // G: the active mini-game. run: cancels stale async work.
function talk(t, mood) { $('#talk').textContent = t; $('#ada').innerHTML = Art.face(mood); }
function paint(extra = '') { stage.innerHTML = Art.room() + (G ? G.draw() : '') + extra; }
function top() {
  $('#xp').textContent = `${xpNow()} / 180 XP`; $('#fill').style.width = xpNow() / 1.8 + '%';
  $('#snd').textContent = S.sound ? 'Sound on' : 'Sound off'; $('#snd').setAttribute('aria-pressed', S.sound);
}
function show(v) {
  view = v; run++; G = null; stage.classList.remove('live');
  for (const id of ['map', 'play', 'kitchen', 'recipe']) $('#' + id).hidden = id !== v;
  top(); scrollTo(0, 0);
}
const shake = b => { b.classList.remove('shake'); void b.getBoundingClientRect(); b.classList.add('shake'); fx.bad(); };
const steps = n => `<ul class="steps">${['Cook', 'Code', 'Quiz'].map((s, i) => `<li class="${i < n ? 'ok' : i === n ? 'on' : ''}">${s}</li>`).join('')}</ul>`;
const head = (i, n) => `${steps(n)}<h2>${i + 1}. ${LEVELS[i].name}</h2><p class="idea">Python idea: ${LEVELS[i].idea}</p>`;
const crumbs = () => calm ? '' : Array.from({ length: 26 }, (_, i) => `<rect class="crumb" style="animation-delay:${(i * 37 % 60) / 100}s" x="${(i * 61) % 350}" y="-14" width="${7 + i % 4}" height="${7 + i % 3}" rx="2" fill="${['#ffcf6b', '#b02e55', '#fff6e6', '#578a62'][i % 4]}"/>`).join('');

/* ---------- map ---------- */
function map() {
  show('map'); const n = nextLevel();
  $('#start').textContent = n === 8 ? 'See your loaf' : n ? `Continue: level ${n + 1}` : 'Start baking';
  $('#levels').innerHTML = LEVELS.map((l, i) => `<li><button data-i="${i}" class="${S.stars[i] ? 'won' : i === n ? 'next' : ''}"><i class="n" style="font-style:normal">${i + 1}</i><strong>${l.name}</strong><span>${l.idea}</span><em aria-label="${S.stars[i]} of 3 stars">${S.stars[i] ? starry(S.stars[i]) : `<span>${l.xp} XP</span>`}</em></button></li>`).join('');
}

/* ================= cooking mini-games =================
   Each returns {draw, down, move, up, key, tick}. Call end(stars) when done. */
const prog = t => { const p = $('#prog'); if (p && p.textContent !== t) p.textContent = t; };
const grade = misses => Math.max(1, 3 - misses);
const COOK = [
/* 1. Pantry: tap the right things */
end => {
  const items = ['cornstarch', 'flour', 'garlic', 'sugar', 'oil', 'rosemary', 'salt', 'pot', 'yeast', 'cinnamon'], got = new Set(); let miss = 0, cur = -1;
  const at = i => [39 + (i % 5) * 70.5, i < 5 ? 82 : 180], p = () => prog(`${got.size} of 8 on the counter`); p();
  const pick = i => {
    const k = items[i]; if (!k || got.has(k)) return;
    if (k === 'cornstarch' || k === 'cinnamon') { miss++; fx.bad(); talk(k === 'cinnamon' ? 'Cinnamon is lovely, but not in this loaf.' : "No cornstarch in this recipe. Leave it on the shelf.", 'oh'); return; }
    got.add(k); fx.tap(); p(); if (got.size === 8) end(grade(miss));
  };
  return {
    draw: () => '<rect x="0" y="82" width="360" height="25" fill="#6d3c27"/><rect x="0" y="180" width="360" height="25" fill="#6d3c27"/>' + items.map((k, i) => { const [x, y] = at(i); return got.has(k) ? '' : (i === cur ? `<rect x="${x - 33}" y="${y - 62}" width="66" height="84" rx="10" fill="#ffcf6b" opacity=".45"/>` : '') + Art.item(k, x, y); }).join('')
      + [...got].map((k, i) => `<g transform="translate(${28 + i * 43} 274) scale(.78)">${Art.item(k, 0, 0).replace(/<text.*?<\/text>/, '')}</g>`).join(''),
    down: (x, y) => pick(y < 206 ? Math.floor(x / 72) + (y < 104 ? 0 : 5) : -1),
    arrow: d => { cur = (cur + d + 10) % 10; }, key: () => pick(cur)
  };
},
/* 2. Scale: hold to pour */
end => {
  let g = 0, on = false, miss = 0, t = 0; const p = () => prog(`${Math.round(g)} g of 360 g`); p();
  return {
    draw: () => {
      const h = Math.min(1, g / 400);
      return Art.shadow(180, 280, 110) + '<rect x="92" y="246" width="176" height="36" rx="10" fill="#fff6e6"/><rect x="138" y="252" width="84" height="25" rx="6" fill="#2a1924"/>' + Art.text(180, 270, Math.round(g) + ' g', 17, g > 370 ? '#ff9db8' : '#ffcf6b')
        + `<g transform="translate(0 -2)">${Art.bowl(180, 172, h ? `<ellipse cx="180" cy="${178 - h * 6}" rx="${40 + h * 46}" ry="${8 + h * 8}" fill="#fffaf0"/><path d="M${150 - h * 20} ${176 - h * 5}Q180 ${168 - h * 34} ${210 + h * 20} ${176 - h * 5}Z" fill="#fffaf0"/>` : '')}</g>`
        + (on ? `<path d="M178 82Q184 120 ${174 + Math.sin(t * 20) * 3} 166H${188 + Math.sin(t * 17) * 3}Q192 120 188 80Z" fill="#fffaf0"/>` : '')
        + `<g transform="translate(236 52) rotate(${on ? -58 : -12})"><path d="M-32 -44H32L36 48H-36Z" fill="#e6c79c"/><path d="M-32 -44l8 -9 8 9 8 -9 8 9 8 -9 8 9 8 -9 8 9V-34H-32Z" fill="#f3dcb8"/><rect x="-24" y="-16" width="48" height="36" rx="5" fill="#b02e55"/>${Art.text(0, 8, 'FLOUR', 13)}</g>`;
    },
    down: () => { on = true; }, up: () => {
      if (!on) return; on = false;
      if (g > 370) { miss++; fx.bad(); g = 290; talk('A bit too much! I scooped some out. Try again.', 'oh'); p(); }
      else if (g >= 350) { g = 360; p(); end(grade(miss)); } else fx.tap();
    }, tick: d => { t += d; if (on) { g = Math.min(430, g + d * (g > 300 ? 60 : 150)); p(); } }
  };
},
/* 3. Warm water, then stir */
end => {
  let f = 62, on = false, miss = 0, stir = 0, ph = 0, last = null, a = 0;
  const p = () => prog(ph ? `Stirring: ${Math.min(100, Math.round(stir))}%` : `${Math.round(f)}°F`); p();
  const add = n => { stir += n; a += n * .09; p(); if (stir >= 100) end(grade(miss)); };
  return {
    draw: () => {
      const k = Math.min(1, stir / 100), warm = (f - 60) / 80;
      const mixIn = ph ? (k < .5 ? `<ellipse cx="180" cy="170" rx="96" ry="20" fill="#f5ead6"/><ellipse cx="180" cy="171" rx="${70 - k * 40}" ry="12" fill="#bfe0e6"/>` : `<path d="M${98 + k * 10} 172Q110 ${168 - k * 26} 146 ${158 - k * 22}Q172 ${142 - k * 22} 204 ${156 - k * 22}Q250 ${150 - k * 16} 262 172Q180 196 98 172Z" fill="#f0d9ab"/><path d="M130 164l14 -7M190 152l16 5M222 168l13 -6M166 172l12 -4" stroke="#d9b877" stroke-width="4" stroke-linecap="round"/>`)
        : '<ellipse cx="180" cy="170" rx="96" ry="20" fill="#fffaf0"/>';
      let s = Art.bowl(180, 168, mixIn, 114);
      if (ph) s += `<g transform="translate(${180 + Math.cos(a) * 46} ${164 + Math.sin(a) * 9}) rotate(${14 + Math.cos(a) * 14})"><rect x="-6" y="-120" width="12" height="104" rx="6" fill="#b97b4a"/><ellipse cx="0" cy="-8" rx="15" ry="19" fill="#c98d5c"/></g>` + Art.pill(180, 34, 'Stir in circles');
      else s += `<path d="M42 0V54Q42 70 58 70H112" stroke="#e4e8ea" stroke-width="16" fill="none"/><path d="M104 66H122V88H104Z" fill="#c4cccf"/><circle cx="42" cy="40" r="15" fill="#b02e55"/>${Art.text(42, 45, 'HOT', 13, '#fff')}`
        + (on ? `<path d="M113 90V${156}" stroke="#bfe0e6" stroke-width="10" opacity=".9"/>` : '')
        + `<rect x="292" y="16" width="34" height="138" rx="17" fill="#fff6e6"/><rect x="292" y="${136 - 55 / 80 * 110 - 2}" width="34" height="${15 / 80 * 110 + 4}" fill="#7fb98a"/><rect x="303" y="${136 - Math.min(1, warm) * 110}" width="12" height="${Math.min(1, warm) * 110 + 8}" rx="6" fill="#b02e55"/><circle cx="309" cy="150" r="15" fill="#b02e55"/>` + Art.pill(236, 60, Math.round(f) + '°F');
      return s;
    },
    down: (x, y) => { if (ph) last = [x, y]; else on = true; },
    move: (x, y) => { if (ph && last) { const d = Math.hypot(x - last[0], y - last[1]); last = [x, y]; add(Math.min(6, d * .075)); } },
    up: () => {
      last = null; if (ph || !on) return; on = false;
      if (f > 115) { miss++; fx.bad(); talk(`${Math.round(f)}°F could hurt the yeast. I added cold water. Try again.`, 'oh'); f = 84; p(); }
      else if (f >= 100) { ph = 1; fx.good(); talk('Perfect! In it goes. Now drag in circles to stir the dough.'); p(); } else fx.tap();
    },
    key: () => { if (ph) add(9); }, tick: d => { if (on) { f = Math.min(140, f + d * (f > 92 ? 11 : 24)); p(); } }
  };
},
/* 4. Rise: tap when doubled */
end => {
  let m = 0, miss = 0, wob = 0, done = false; const vol = () => 1 + Math.min(1.5, m / 150), hm = () => `${Math.floor(m / 60)} h ${String(Math.floor(m % 60)).padStart(2, '0')} min`;
  return {
    draw: () => {
      const v = vol(), h = 26 + (v - 1) * 52, y = 262 - h * 1.42 - 6;
      let bub = ''; for (let i = 0; i < Math.min(9, (v - 1) * 9); i++) bub += `<circle cx="${128 + (i * 43) % 104}" cy="${246 - (i * 29) % Math.max(10, h)}" r="${3 + i % 3 * 1.5}" fill="#fff3d6"/>`;
      return `<rect x="238" y="22" width="98" height="98" rx="49" fill="#fff6e6"/><circle cx="287" cy="71" r="41" fill="#f8e3c4"/><path d="M287 71L${287 + Math.sin(m / 30 * Math.PI) * 32} ${71 - Math.cos(m / 30 * Math.PI) * 32}" stroke="#b02e55" stroke-width="4" stroke-linecap="round"/><path d="M287 71L${287 + Math.sin(m / 360 * Math.PI) * 21} ${71 - Math.cos(m / 360 * Math.PI) * 21}" stroke="#3d2433" stroke-width="6" stroke-linecap="round"/>`
        + Art.shadow(180, 280, 100) + `<path d="M98 ${y + 26 + wob}Q104 ${y - 8 + wob} 180 ${y - 12 + wob}Q256 ${y - 8 + wob} 262 ${y + 26 + wob}V262Q262 276 246 276H114Q98 276 98 262Z" fill="#f0d9ab"/>${bub}`
        + `<path d="M92 118V262Q92 280 112 280H248Q268 280 268 262V118" fill="#fff" fill-opacity=".16" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M92 148H268" stroke="#b02e55" stroke-width="4" stroke-dasharray="9 7"/>` + Art.pill(52, 153, 'Double', '#b02e55') + Art.pill(180, 34, hm());
    },
    down() {
      if (done) return; const v = vol();
      if (v < 1.86) { miss++; wob = 5; setTimeout(() => wob = 0, 160); fx.bad(); talk('Just peeking? Not doubled yet. Cover it back up.', 'oh'); return; }
      done = true; end(v < 2.2 ? grade(miss) : Math.min(2, grade(miss)));
    },
    key() { this.down(); },
    tick: d => { if (done) return; m += d * 21; prog(hm()); if (m >= 225) { done = true; talk('It rose a little too long, but it will still bake up fine.', 'oh'); end(1); } }
  };
},
/* 5. Garlic: slice, roast, squeeze */
end => {
  let ph = 0, from = null, trail = null, m = 0, miss = 0; const out = new Set(); prog('Slice the top off');
  const cl = i => [74 + (i % 3) * 106, 150 + Math.floor(i / 3) * 74];
  const slice = () => { ph = 1; fx.good(); talk('Clean cut! Oil, a rosemary sprig, foil, oven. Tap to take it out between 35 and 45 minutes.'); };
  const squeeze = i => { if (i < 0 || out.has(i)) return; out.add(i); fx.tap(); prog(`${out.size} of 6 cloves squeezed`); if (out.size === 6) end(grade(miss)); };
  const pull = () => {
    if (m < 35 || m > 45) { miss++; fx.bad(); talk(m < 35 ? `${Math.round(m)} minutes: still firm. Back in it goes.` : `${Math.round(m)} minutes: too dark. Here's a fresh bulb.`, 'oh'); if (m > 45) m = 0; return; }
    ph = 2; fx.good(); prog('0 of 6 cloves squeezed'); talk('Soft and golden. Tap each clove to squeeze it out.');
  };
  return {
    draw: () => {
      if (!ph) return '<rect x="70" y="246" width="220" height="26" rx="10" fill="#c98d5c"/>' + Art.garlic(180, 178, 2.05) + '<path d="M70 116H290" stroke="#fff6e6" stroke-width="4" stroke-dasharray="9 8"/>' + (trail ? `<path d="M${from}L${trail}" stroke="#fff" stroke-width="6" stroke-linecap="round"/>` : `<g transform="translate(48 116)"><path d="M-34 -8H8L20 0L8 9H-34Z" fill="#e4e8ea"/><rect x="-60" y="-9" width="28" height="17" rx="5" fill="#3d2433"/></g>`);
      if (ph === 1) {
        const x = 44 + Math.min(60, m) / 60 * 272;
        return `<rect x="50" y="20" width="260" height="176" rx="16" fill="#4a4650"/><rect x="72" y="42" width="216" height="126" rx="10" fill="#2a1418"/><rect x="72" y="42" width="216" height="126" rx="10" fill="#ff8a3c" opacity=".38"/><path d="M76 140H284" stroke="#8d8790" stroke-width="5"/><path d="M128 140Q120 100 156 92Q180 74 206 92Q240 102 232 140Z" fill="#c9ced2"/><path d="M146 134Q146 108 164 100M186 134Q190 106 180 92M212 136Q216 112 204 100" stroke="#9aa2a8" stroke-width="3" fill="none"/>` + Art.sprig(210, 92, 40, .7)
          + `<rect x="44" y="236" width="272" height="22" rx="11" fill="#fff6e6"/><rect x="${44 + 35 / 60 * 272}" y="236" width="${10 / 60 * 272}" height="22" fill="#7fb98a"/><path d="M${x} 262L${x - 10} 280H${x + 10}Z" fill="#ffcf6b"/><rect x="${x - 2}" y="230" width="4" height="34" fill="#3d2433"/>` + Art.pill(180, 224, Math.round(m) + ' min');
      }
      return Art.bowl(180, 56, `<ellipse cx="180" cy="58" rx="${20 + out.size * 8}" ry="${5 + out.size * 1.4}" fill="#e2b45f"/>`, 78) + '<rect x="24" y="112" width="312" height="172" rx="16" fill="#c98d5c"/>' + [0, 1, 2, 3, 4, 5].map(i => { const [x, y] = cl(i), o = out.has(i); return `<g transform="translate(${x} ${y + 14}) scale(${o ? 1.05 : 1.35} ${o ? .6 : 1.35})"><path d="M0 -26Q26 -4 18 14Q0 26 -18 14Q-26 -4 0 -26Z" fill="${o ? '#e9d6bd' : '#edc98a'}"/><path d="M-4 -14Q-14 0 -9 12" stroke="${o ? '#d3b995' : '#d6a552'}" stroke-width="3" fill="none"/></g>`; }).join('');
    },
    down: (x, y) => { if (!ph) from = [x, y]; else if (ph === 1) pull(); else squeeze([0, 1, 2, 3, 4, 5].findIndex(i => { const [a, b] = cl(i); return Math.abs(x - a) < 50 && Math.abs(y - b - 12) < 38; })); },
    move: (x, y) => { if (!ph && from) { trail = [x, y]; if (Math.abs(x - from[0]) > 130) slice(); } }, up: () => { from = trail = null; },
    key: () => { if (!ph) slice(); else if (ph === 1) pull(); else squeeze([0, 1, 2, 3, 4, 5].find(i => !out.has(i)) ?? -1); },
    tick: d => { if (ph === 1) { m += d * 8; prog(`${Math.round(m)} min at 400°F`); if (m > 60) { miss++; m = 0; fx.bad(); talk("Too dark! Here's a fresh bulb. Tap in the green.", 'oh'); } } }
  };
},
/* 6. Scatter and letter fold */
end => {
  let dots = [], ph = 0, from = null, miss = 0; prog('0% covered');
  const drop = (x, y) => { if (ph || Math.abs(x - 180) > 128 || Math.abs(y - 156) > 104) return; if (dots.some(d => Math.hypot(d[0] - x, d[1] - y) < 19)) return; dots.push([x, y]); fx.tap(); prog(`${Math.min(100, dots.length * 4)}% covered`); if (dots.length >= 25) { ph = 1; from = null; fx.good(); prog('Fold 1 of 2: swipe up'); talk('Now fold it like a letter. Swipe up to bring the bottom third up.'); } };
  const fold = up => { if (ph === 1) { if (!up) return no('up'); ph = 2; fx.good(); prog('Fold 2 of 2: swipe down'); talk('Lovely. Swipe down to bring the top third over.'); } else if (ph === 2) { if (up) return no('down'); ph = 3; prog('Shaped into a round'); end(grade(miss)); } };
  const no = w => { miss++; fx.bad(); talk(`Other way: swipe ${w}.`, 'oh'); };
  const bits = f => dots.filter(f).map(([x, y], i) => i % 2 ? `<path d="M${x - 5} ${y}l10 -5" stroke="#3f6a4b" stroke-width="4" stroke-linecap="round"/>` : `<circle cx="${x}" cy="${y}" r="5" fill="#d9a441"/>`).join('');
  return {
    draw: () => {
      let s = '<rect x="14" y="26" width="332" height="262" rx="18" fill="#c98d5c"/><ellipse cx="180" cy="158" rx="152" ry="116" fill="#fff" opacity=".28"/>';
      if (ph === 3) return s + Art.loaf(180, 160, .04, [], 1.1);
      const y0 = 54, y3 = ph ? 190 : 262;
      s += `<rect x="50" y="${y0}" width="260" height="${y3 - y0}" rx="34" fill="#f3dfb6" stroke="#dfc089" stroke-width="5"/>` + bits(d => d[1] < y3 - 8);
      if (ph === 2) s += '<path d="M52 122H308V170Q306 196 280 196H80Q54 196 52 170Z" fill="#ecd3a1" stroke="#dfc089" stroke-width="4"/>';
      if (ph) s += `<g transform="translate(180 ${ph === 1 ? 236 : 88}) rotate(${ph === 1 ? 0 : 180})"><path d="M0 -26L26 4H10V28H-10V4H-26Z" fill="#b02e55"/></g>`;
      if (ph === 1) s = s.replace('height="136"', 'height="208"');
      return s;
    },
    down: (x, y) => { from = [x, y]; drop(x, y); }, move: (x, y) => { if (!from) return; if (!ph) drop(x, y); else if (Math.abs(y - from[1]) > 55) { const u = y < from[1]; from = null; fold(u); } }, up: () => { from = null; },
    key: () => { if (!ph) { const i = dots.length; for (let k = 0; k < 5 && !ph; k++) drop(80 + (i + k) % 5 * 48, 80 + Math.floor((i + k) / 5) * 36); } else fold(ph === 1); }
  };
},
/* 7. Two gauges */
end => {
  const g = [{ v: 0, sp: 13, max: 60, a: 30, b: 45, t: 'Loaf rest', u: 'min' }, { v: 70, sp: 88, max: 520, a: 425, b: 475, t: 'Oven', u: '°F' }]; let miss = 0;
  const p = () => prog(`${g.filter(x => x.ok).length} of 2 ready`); p();
  const lock = i => {
    const q = g[i]; if (!q || q.ok) return;
    if (q.v >= q.a && q.v <= q.b) { q.ok = 1; fx.good(); p(); if (g.every(x => x.ok)) end(grade(miss)); else talk(i ? 'The castle is at 450. Now the loaf.' : 'The loaf is relaxed. Now the oven.'); }
    else { miss++; fx.bad(); talk(q.v < q.a ? 'Not yet! Wait for the green.' : 'Too far! It will come around again.', 'oh'); }
  };
  return {
    draw: () => g.map((q, i) => {
      const cx = 92 + i * 176, cy = 98, an = v => Math.PI * (1 - v / q.max), pt = (v, r) => `${cx + Math.cos(an(v)) * r} ${cy - Math.sin(an(v)) * r}`;
      return `<rect x="${cx - 80}" y="16" width="160" height="124" rx="20" fill="${q.ok ? '#cfe6d2' : '#fff6e6'}"/><path d="M${pt(0, 56)}A56 56 0 0 1 ${pt(q.max, 56)}" stroke="#ead8c0" stroke-width="16" fill="none"/><path d="M${pt(q.a, 56)}A56 56 0 0 1 ${pt(q.b, 56)}" stroke="#3f8a56" stroke-width="16" fill="none"/><path d="M${cx} ${cy}L${pt(q.v, 50)}" stroke="#b02e55" stroke-width="6" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="8" fill="#3d2433"/>` + Art.text(cx, 130, `${q.t} ${Math.round(q.v)} ${q.u}`.replace(' °', '°'), 15, '#33202b');
    }).join('') + '<path d="M20 268L36 250H156L172 268Z" fill="#fff6e6"/>' + Art.loaf(94, 226, .04, [], .62) + `<g transform="translate(270 208) scale(.52)">${Art.potBack(0, 20)}${Art.potFront(0, 20)}${Art.lid(0, 20)}</g>`,
    down: x => lock(x < 180 ? 0 : 1), key: () => lock(g.findIndex(q => !q.ok && q.v >= q.a && q.v <= q.b) + 1 ? g.findIndex(q => !q.ok && q.v >= q.a && q.v <= q.b) : g.findIndex(q => !q.ok)),
    tick: d => g.forEach(q => { if (!q.ok) { q.v += q.sp * d; if (q.v > q.max) q.v = q.max * .1; } })
  };
},
/* 8. Score, bake, lid off, golden */
end => {
  let ph = 0, cuts = [], from = null, now = null, m = 42, off = 0, un = 0, miss = 0, lift = 0; prog('0 of 3 cuts');
  const L = (x, y) => [Math.max(-88, Math.min(88, Math.round(x - 180))), Math.max(-48, Math.min(34, Math.round(y - 170)))];
  const add = c => { cuts.push(c); fx.tap(); prog(`${cuts.length} of 3 cuts`); if (cuts.length === 3) { ph = 1; talk('Oven mitts on. Lid on! Tap to take it off with 12 minutes left.'); } };
  const lidOff = () => { const e = Math.abs(m - 12); if (e > 8 && m > 12) { miss++; fx.bad(); talk('Not yet! The steam needs the lid for 30 minutes.', 'oh'); return; } if (e > 2.5) miss++; off = m; ph = 2; fx.good(); talk('Look at that rise! Tap when the crust is golden, 10 to 15 minutes from now.'); };
  const golden = () => { if (un < 9) { miss++; fx.bad(); talk('Still pale. Give it a few more minutes.', 'oh'); return; } if (un > 16) miss++; S.crust = +(un / 12).toFixed(2); S.cuts = cuts; ph = 3; prog(un > 16 ? 'Deep and dark' : 'Golden!'); end(grade(miss)); };
  return {
    draw: () => {
      if (!ph) return '<path d="M30 268L52 228H308L330 268Z" fill="#fff6e6"/>' + Art.loaf(180, 170, .04, cuts, 1) + (from && now ? `<path d="M${from}L${now}" stroke="#5a2a12" stroke-width="4" stroke-linecap="round"/>` : '') + Art.pill(180, 40, 'Swipe 3 cuts');
      let s = Art.potBack(180, 172) + (ph === 1 ? '' : Art.loaf(180, 150, un / 12, cuts, .94)) + Art.potFront(180, 172);
      s += Art.lid(180 + lift * 120, 170 - lift * 210, lift * 30);
      if (ph === 1) s += Art.steam(180, 78) + Art.pill(180, 34, `${Math.ceil(m)} min left`);
      if (ph === 2) s += Art.pill(180, 34, `Lid off: ${Math.floor(un)} min`);
      return s;
    },
    down: (x, y) => { if (!ph) from = [x, y]; else if (ph === 1) lidOff(); else if (ph === 2) golden(); },
    move: (x, y) => { if (from) now = [x, y]; },
    up: () => { if (from && now && Math.hypot(now[0] - from[0], now[1] - from[1]) > 45) add([...L(...from), ...L(...now)]); else if (from && !ph) talk('Longer strokes! Swipe right across the top.', 'oh'); from = now = null; },
    key: () => { if (!ph) add([[-60, 10, -30, -40], [-14, 20, 14, -44], [36, 14, 58, -30]][cuts.length]); else if (ph === 1) lidOff(); else if (ph === 2) golden(); },
    tick: d => {
      if (ph === 1) { m -= d * 3.6; prog(`${Math.max(0, Math.ceil(m))} minutes left`); if (m <= 3) { miss++; off = m; ph = 2; talk('I got the lid for you! Tap when the crust turns golden.', 'oh'); } }
      if (ph === 2) { un += d * 2.4; prog(`Lid off for ${Math.floor(un)} min`); if (un > 21) golden(); }
      if (ph >= 2) lift = Math.min(1.4, lift + d * 2);
    }
  };
}];

/* ---------- pointer, keyboard and clock ---------- */
const at = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 360, (e.clientY - r.top) / r.height * 300]; };
const act = (n, ...a) => { if (G && G.live && G[n]) { G[n](...a); if (G) paint(); } };
stage.addEventListener('pointerdown', e => { if (!G?.live) return; try { stage.setPointerCapture(e.pointerId); } catch (x) {} act('down', ...at(e)); });
stage.addEventListener('pointermove', e => { if (G?.live && e.buttons) act('move', ...at(e)); });
for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, () => act('up'));
stage.addEventListener('contextmenu', e => e.preventDefault());
stage.addEventListener('keydown', e => {
  if (!G?.live) return;
  if (e.key.startsWith('Arrow') && G.arrow) { e.preventDefault(); act('arrow', { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5 }[e.key]); return; }
  if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (e.repeat) return;
  if (G.key) act('key'); if (G.up && G.tick && G.hold) act('down', 180, 150);
});
stage.addEventListener('keyup', e => { if ((e.key === 'Enter' || e.key === ' ') && G?.hold) act('up'); });
let last = 0;
requestAnimationFrame(function clock(t) { const d = Math.min(.05, (t - last) / 1000); last = t; if (G && (G.live || G.settle > 0) && G.tick) { G.tick(d); if (!G.live) G.settle -= d; if (G) paint(); } requestAnimationFrame(clock); });

/* ================= level flow ================= */
function cook(i) {
  show('play'); const L = LEVELS[i], me = run; let over = false;
  panel.innerHTML = head(i, 0) + '<p class="prog" id="prog"></p><p class="tip">Play on the kitchen picture. On a keyboard, focus it and press Enter' + (i ? '.' : ', with the arrow keys to choose.') + '</p>';
  talk(L.cook); stage.classList.add('live');
  G = COOK[i](stars => {
    if (over || me !== run) return; over = true; fx.win(); save();
    setTimeout(() => {
      if (me !== run) return; G.live = false; G.settle = 1; stage.classList.remove('live'); paint();
      if (stars === 3) talk('Perfect technique! Now teach the computer to do it.', 'win'); else talk('Nicely done. Now teach the computer to do it.');
      panel.insertAdjacentHTML('beforeend', `<div class="row" style="margin-top:16px"><span class="stars" aria-label="${stars} of 3 stars">${starry(stars)}</span><button class="go" id="toCode">Write the code</button></div>`);
      $('#toCode').onclick = () => code(i, stars); $('#toCode').focus({ preventScroll: true });
    }, 60);
  });
  G.live = true; G.hold = i === 1 || i === 2; paint();
}

const KWS = /\b(def|return|if|elif|else|while|for|in|and|or|not|global|True|False|None)\b/;
function color(s) {
  return s.replace(/(#.*$)|(f?"(?:[^"\\\n]|\\.)*")|\b(\d+(?:\.\d+)?)\b|\b(def|return|if|elif|else|while|for|in|and|or|not|global|True|False|None)\b|[&<>]/gm, (m, c, q, n, k) => c ? `<span class="c">${esc(m)}</span>` : q ? `<span class="s">${esc(m)}</span>` : n ? `<span class="n">${m}</span>` : k ? `<span class="k">${m}</span>` : esc(m));
}
/* Run one level's code after quietly running every level before it. */
function bake(i, src) {
  const env = new Map(); MiniPy.run(SETUP + LEVELS.slice(0, i).map(full).join('\n'), { env }); env.set('xp', xpNow(i));
  let out = ''; const r = MiniPy.run(src, { env, print: s => { out += s; } }); return { out, error: r.error };
}
async function type(el, r) {
  const me = run; el.textContent = ''; el.hidden = false;
  const lines = r.out.replace(/\n+$/, '').split('\n').filter((l, n, a) => l || n < a.length - 1);
  const shown = lines.length > 16 ? [...lines.slice(0, 14), `... and ${lines.length - 14} more lines`] : lines;
  for (const l of shown) { if (me !== run) return false; if (l) el.append(l.replace(/^ {3}/, '') + '\n'); if (!calm) await wait(110); }
  if (r.error) { const e = document.createElement('span'); e.className = 'err'; e.textContent = `${r.error.type}: ${r.error.msg}${r.error.line ? ` (line ${r.error.line})` : ''}`; el.append(e); }
  else if (!lines.some(Boolean)) el.append('(nothing printed)');
  return me === run;
}
const outBox = '<pre class="out" id="out" aria-live="polite" hidden></pre>';
/* On a phone, bring Ada and the code into view together. */
const near = () => { if (innerWidth <= 820) scrollTo({ top: $('.say').getBoundingClientRect().top + scrollY - 10, behavior: calm ? 'auto' : 'smooth' }); };
const nice = () => talk('It runs! One quick question before we move on.', 'win');

function code(i, cs) {
  run++; const L = LEVELS[i]; let miss = 0;
  const intro = head(i, 1) + `<p class="teach">${md(L.teach)}</p>`;
  const pass = async r => { fx.good(); if (!await type($('#out'), r)) return; nice(); $('#after').innerHTML = '<button class="go" id="toQuiz">Quick question</button>'; $('#toQuiz').onclick = () => quiz(i, cs, grade(Math.ceil(miss / 2))); $('#toQuiz').focus({ preventScroll: true }); $('#toQuiz').scrollIntoView({ block: 'nearest' }); };
  const fail = async (r, hint) => { miss++; fx.bad(); await type($('#out'), r); talk(hint, 'oh'); $('#hint').textContent = hint; $('#hint').scrollIntoView({ block: 'nearest' }); };

  if (L.bug) {                                           // find and fix the bug
    const src = full(L), lines = src.split('\n'), B = L.bug, broken = lines.map((l, n) => n === B.line ? B.bad : l);
    let ph = 0;
    panel.innerHTML = intro + `<pre id="src">${broken.map((l, n) => `<button class="ln" data-n="${n}">${color(l) || ' '}</button>`).join('')}</pre><div id="act"><button class="go" id="go">Run it</button></div>${outBox}<p class="tip" id="hint"></p><div id="after"></div>`;
    near(); talk("Something in my castle code is broken. Run it and let's see.");
    $('#go').onclick = async () => { $('#go').disabled = true; fx.bad(); if (!await type($('#out'), bake(i, broken.join('\n')))) return; ph = 1; $('#act').innerHTML = '<p class="teach"><b>Tap the broken line.</b></p>'; talk('Errors are clues. It even tells you the line number.', 'oh'); };
    $('#src').onclick = e => {
      const b = e.target.closest('.ln'); if (!b || ph !== 1) return;
      if (+b.dataset.n !== B.line) { miss++; shake(b); $('#hint').textContent = 'That line is fine. Check the line number in the error, counting from the top.'; return; }
      ph = 2; b.classList.add('hit'); fx.tap(); $('#hint').textContent = '';
      $('#act').innerHTML = `<p class="teach"><b>Found it. Pick the fix.</b></p><div class="toks lines">${B.fixes.map((f, n) => `<button class="tok" data-f="${n}">${esc(f)}</button>`).join('')}</div>`;
    };
    $('#act').addEventListener('click', e => {
      const b = e.target.closest('[data-f]'); if (!b || ph !== 2) return; const n = +b.dataset.f, now = lines.slice(); now[B.line] = B.fixes[n];
      const r = bake(i, now.join('\n')); $(`.ln[data-n="${B.line}"]`).innerHTML = color(B.fixes[n]);
      if (n !== B.c) { shake(b); fail(r, B.why[n]); return; }
      ph = 3; $('#act').innerHTML = ''; $('#hint').textContent = ''; $('.ln.hit').style.background = 'var(--herb)'; pass(r);
    });
    return;
  }

  let filled = [], busy = false;
  if (L.order) {                                         // put the lines in order
    const all = full(L).split('\n').filter(Boolean), want = all.slice(0, 6), tail = all.slice(6);
    const draw = () => {
      $('#src').innerHTML = filled.map((n, k) => `<button class="ln" data-k="${k}" aria-label="Remove line: ${esc(want[n].trim())}">${color(want[n])}</button>`).join('') + (filled.length < 6 ? '<span class="ln c">  tap a line below</span>' : '') + tail.map(l => `<span class="ln">${color(l)}</span>`).join('');
      $('#toks').innerHTML = L.mix.filter(n => !filled.includes(n)).map(n => `<button class="tok" data-n="${n}">${esc(want[n])}</button>`).join(''); $('#go').disabled = filled.length < 6;
    };
    panel.innerHTML = intro + `<pre id="src"></pre><div class="toks lines" id="toks"></div><button class="go" id="go">Run it</button>${outBox}<p class="tip" id="hint"></p><div id="after"></div>`; draw();
    near(); talk('Tap the lines in the order you cooked. Tap a placed line to take it back.');
    $('#toks').onclick = e => { const b = e.target.closest('.tok'); if (b && !busy) { filled.push(+b.dataset.n); fx.tap(); draw(); } };
    $('#src').onclick = e => { const b = e.target.closest('button.ln'); if (b && !busy) { filled.splice(+b.dataset.k, 1); draw(); } };
    $('#go').onclick = async () => {
      busy = true; $('#go').disabled = true; const good = bake(i, all.join('\n')), r = bake(i, [...filled.map(n => want[n]), ...tail].join('\n'));
      if (!r.error && r.out === good.out) { $('#toks').hidden = $('#go').hidden = true; $('#hint').textContent = ''; $('#src').onclick = null; return pass(r); }
      const k = filled.findIndex((n, x) => n !== x); await fail(r, L.hints[k]); busy = false; $('#go').disabled = false;
    };
    return;
  }

  const parts = L.code.split(/«(.+?)»/), want = parts.filter((_, n) => n % 2); filled = want.map(() => null);   // fill the blanks
  const draw = bad => {
    const cur = filled.indexOf(null);
    $('#src').innerHTML = parts.map((p, n) => { if (n % 2 === 0) return color(p); const k = n >> 1, v = filled[k]; return `<button class="gap ${v === null ? (k === cur ? 'cur' : '') : 'full'} ${bad === k ? 'bad' : ''}" data-k="${k}" aria-label="Blank ${k + 1}${v === null ? '' : ': ' + esc(v)}">${v === null ? '&nbsp;' : esc(v)}</button>`; }).join('');
    $('#toks').innerHTML = L.tokens.map(t => `<button class="tok" data-t="${esc(t)}" ${filled.includes(t) ? 'disabled' : ''}>${esc(t)}</button>`).join(''); $('#go').disabled = cur >= 0;
  };
  panel.innerHTML = intro + `<pre id="src"></pre><div class="toks" id="toks"></div><button class="go" id="go">Run it</button>${outBox}<p class="tip" id="hint"></p><div id="after"></div>`; draw();
  near(); talk('Fill in the blanks, then run it. Mistakes are fine: Python will tell us what went wrong.');
  $('#toks').onclick = e => { const b = e.target.closest('.tok'), k = filled.indexOf(null); if (b && k >= 0 && !busy) { filled[k] = b.dataset.t; fx.tap(); draw(); } };
  $('#src').onclick = e => { const b = e.target.closest('.gap'); if (b && !busy) { filled[+b.dataset.k] = null; draw(); } };
  $('#go').onclick = async () => {
    busy = true; $('#go').disabled = true; const r = bake(i, parts.map((p, n) => n % 2 ? filled[n >> 1] : p).join('')), k = filled.findIndex((v, n) => v !== want[n]);
    if (k < 0) { $('#toks').hidden = $('#go').hidden = true; $('#hint').textContent = ''; $('#src').onclick = null; return pass(r); }
    draw(k); $('#go').disabled = true; await fail(r, L.hints[k]); busy = false; if ($('#go')) $('#go').disabled = false;
  };
}

function quiz(i, cs, ks) {
  run++; const Q = LEVELS[i].quiz; let miss = 0;
  panel.innerHTML = head(i, 2) + `<h3>${esc(Q.q)}</h3><div class="opts">${Q.a.map((a, n) => `<button data-n="${n}">${esc(a)}</button>`).join('')}</div><div id="after"></div>`;
  talk('Think it through. No rush.'); near();
  $('.opts').onclick = e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (+b.dataset.n !== Q.c) { miss++; b.disabled = true; b.classList.add('bad'); shake(b); talk('Not that one. Have another look.', 'oh'); return; }
    b.classList.add('good'); document.querySelectorAll('.opts button').forEach(x => x.disabled = true); fx.good(); talk('Yes!', 'win');
    $('#after').innerHTML = `<p class="why">${esc(Q.why)}</p><button class="go" id="fin">Finish level</button>`; $('#fin').onclick = () => won(i, Math.max(1, Math.floor((cs + ks + grade(miss)) / 3))); $('#fin').focus({ preventScroll: true }); $('#fin').scrollIntoView({ block: 'nearest' });
  };
}

function won(i, n) {
  run++; const L = LEVELS[i], first = !S.stars[i]; S.stars[i] = Math.max(S.stars[i], n); save(); top(); fx.win();
  if (G) G.settle = 0; paint(crumbs()); scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  const all = nextLevel() === 8;
  talk(all ? 'The recipe was the algorithm all along.' : `You earned the ${L.badge} badge!`, 'win');
  panel.innerHTML = `<div class="won"><span class="stars" aria-label="${n} of 3 stars">${starry(n)}</span><h2>${L.badge}</h2><p class="why">${first ? `+${L.xp} XP. ` : ''}You cooked it, then coded it: ${L.idea}.</p><div class="row"><button class="go" id="nx">${all ? 'See your loaf' : 'Next level'}</button><button id="ag">Play again</button><button id="mp">Level map</button></div></div>`;
  $('#nx').onclick = () => all ? finale() : cook(S.stars[i + 1] === 0 ? i + 1 : nextLevel()); $('#ag').onclick = () => cook(i); $('#mp').onclick = map;
}

function finale() {
  show('play'); const t = S.stars.reduce((a, b) => a + b, 0), look = S.crust > 1.35 ? 'deep and dark' : S.crust < .8 ? 'soft and pale' : 'golden';
  const cuts = S.cuts.length ? S.cuts : [[-60, 10, -30, -40], [-14, 20, 14, -44], [36, 14, 58, -30]];
  G = { draw: () => '<ellipse cx="180" cy="262" rx="156" ry="20" fill="#5f3420"/><ellipse cx="180" cy="254" rx="156" ry="20" fill="#c98d5c"/>' + Art.loaf(180, 192, S.crust, cuts, 1.22) + Art.steam(180, 96) + Art.sprig(38, 246, 70) + Art.garlic(322, 238, .7) };
  paint(crumbs()); fx.win(); talk('Look at that loaf! Those are your cuts and your crust. Let it cool before you slice it.', 'win');
  const rank = t === 24 ? 'Head Baker, Python Division' : t >= 18 ? 'Sous-Chef of Code' : 'Apprentice Baker';
  panel.innerHTML = `<div class="cert"><p>Bread Quest complete</p><p class="who" id="who"></p><p class="big">180 XP</p><p class="stars" style="font-size:20px" aria-label="${t} of 24 stars">★ ${t}/24</p><p><b>${rank}</b></p><p>One ${look} garlic and rosemary loaf, and eight Python ideas: variables, functions, if / elif / else, while loops, return, for loops, and, ==.</p></div>
    <label for="nm">Your name for the card</label><input id="nm" maxlength="40" autocomplete="off"><div class="row" style="margin-top:14px"><button class="go" id="cp">Copy my result</button><button id="tk">Side quests</button><button id="rc">Bake it for real</button></div><p class="tip" id="cpd" aria-live="polite">Screenshot the card and your loaf to share them.</p>`;
  const who = () => { $('#who').textContent = S.name || 'The Baker'; }; $('#nm').value = S.name; who();
  $('#nm').oninput = e => { S.name = e.target.value; save(); who(); };
  $('#cp').onclick = () => copy(`I finished Bread Quest! 🍞 180 XP, ${t}/24 stars, and one ${look} garlic and rosemary loaf. I learned eight Python ideas by baking. The recipe was the algorithm all along.`, $('#cpd'));
  $('#tk').onclick = kitchen; $('#rc').onclick = () => show('recipe');
}
async function copy(t, el) { try { await navigator.clipboard.writeText(t); el.textContent = 'Copied.'; } catch (e) { el.textContent = "Copying isn't allowed here. Select this instead: " + t; } }

/* ---------- test kitchen ---------- */
const QUESTS = [
  ['Make a bigger loaf: change flour_grams to 480. Watch the water, salt and yeast update.', e => e.get('flour_grams') === 480],
  ['Change water_temp_f to 130. What happens to the yeast?', e => e.get('water_temp_f') === 130],
  ['Add "olive oil" to the fillings list in Level 6.', e => Array.isArray(e.get('fillings')) && e.get('fillings').some(x => /olive oil/i.test(x))]
];
const drawQuests = () => { $('#quests').innerHTML = QUESTS.map(([q], i) => `<li class="${S.quests[i] ? 'ok' : ''}"><b>${S.quests[i] ? 'Done: ' : `Side quest ${i + 1}: `}</b>${esc(q)}</li>`).join(''); };
function kitchen() { show('kitchen'); drawQuests(); src.value = S.src || program(); }
const src = document.getElementById('editor');
src.oninput = () => { S.src = src.value; save(); };
src.onkeydown = e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('#runSrc').click(); } };
$('#runSrc').onclick = () => {
  let out = ''; const r = MiniPy.run(src.value, { print: s => { out += s; } }), o = $('#srcOut'); o.textContent = out.length > 20000 ? out.slice(0, 20000) + '\n...' : out;
  if (r.error) { const e = document.createElement('span'); e.className = 'err'; e.textContent = `${r.error.type}: ${r.error.msg}${r.error.line ? ` (line ${r.error.line})` : ''}`; o.append(e); fx.bad(); }
  else { if (!out) o.textContent = '(nothing printed)'; let hit = false; QUESTS.forEach(([, f], i) => { if (!S.quests[i] && f(r.env)) { S.quests[i] = 1; hit = true; } }); save(); drawQuests(); hit ? fx.win() : fx.good(); }
  o.scrollIntoView({ block: 'nearest' });
};
$('#copySrc').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(src.value); b.textContent = 'Copied'; } catch (x) { src.focus(); src.select(); b.textContent = 'Selected, now copy'; } setTimeout(() => b.textContent = 'Copy the code', 1800); };
$('#resetSrc').onclick = () => { S.src = ''; save(); src.value = program(); };

/* ---------- navigation ---------- */
$('#home').onclick = map; $('#toKitchen').onclick = kitchen; $('#toRecipe').onclick = () => show('recipe');
$('#start').onclick = () => nextLevel() === 8 ? finale() : cook(nextLevel());
$('#levels').onclick = e => { const b = e.target.closest('button'); if (b) cook(+b.dataset.i); };
$('#snd').onclick = () => { S.sound = !S.sound; save(); top(); fx.tap(); };
let sure = 0;
$('#reset').onclick = e => { const b = e.currentTarget; if (Date.now() - sure < 4000) { const s = S.sound; S = fresh(); S.sound = s; save(); sure = 0; b.textContent = 'Start over'; map(); } else { sure = Date.now(); b.textContent = 'Tap again to erase progress'; setTimeout(() => b.textContent = 'Start over', 4000); } };
$('#poster').innerHTML = Art.poster();
function boot(d) { map(); if (d?.v === 'kitchen') kitchen(); else if (d?.v === 'recipe') show('recipe'); }
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ v: view }));
hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
