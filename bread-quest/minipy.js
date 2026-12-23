/* minipy: a tiny Python interpreter for Bread Quest.
   It tokenizes, parses and runs a friendly subset of Python 3 so the game's
   code really executes in the browser, right or wrong.
   Usage: MiniPy.run(source, {env, print, limit}) -> {env, error} */
(function (root) {
'use strict';
class PyErr extends Error { constructor(type, msg, line) { super(msg); this.type = type; this.line = line; } }
class Fl { constructor(v) { this.v = v; } }          // float (ints are plain JS numbers)
class Tup { constructor(a) { this.a = a; } }         // tuple
class Fn { constructor(name, params, body, env) { Object.assign(this, { name, params, body, env }); } }
class Native { constructor(name, f) { this.name = name; this.f = f; } }
class Flow { constructor(kind, value) { this.kind = kind; this.value = value; } }

/* ---------- tokenizer ---------- */
const KW = new Set('and or not if elif else while for in def return global pass break continue True False None is'.split(' '));
const OPS = ['**=', '//=', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '//', '**', '<', '>', '=', '+', '-', '*', '/', '%', '(', ')', '[', ']', '{', '}', ',', ':', '.'];
const ESC = { n: '\n', t: '\t', '\\': '\\', "'": "'", '"': '"', '\n': '' };
function tokenize(src) {
  src = src.replace(/\r/g, '').replace(/\t/g, '    ').replace(/\u00a0/g, ' ');
  const T = [], ind = [0]; let i = 0, line = 1, depth = 0, start = true;
  const bad = m => { throw new PyErr('SyntaxError', m, line); };
  while (i < src.length) {
    if (start && !depth) {
      let n = 0; while (src[i] === ' ') { n++; i++; }
      if (i >= src.length) break;
      if (src[i] === '\n') { i++; line++; continue; }
      if (src[i] === '#') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (n > ind[ind.length - 1]) { ind.push(n); T.push({ t: 'indent', line }); }
      while (n < ind[ind.length - 1]) { ind.pop(); T.push({ t: 'dedent', line }); }
      if (n !== ind[ind.length - 1]) throw new PyErr('IndentationError', 'unindent does not match any outer indentation level', line);
      start = false;
    }
    const c = src[i];
    if (c === '\n') { i++; if (!depth) { T.push({ t: 'nl', line }); start = true; } line++; continue; }
    if (c === ' ') { i++; continue; }
    if (c === '#') { while (i < src.length && src[i] !== '\n') i++; continue; }
    let m = /^(f|F)?("""|'''|"|')/.exec(src.slice(i, i + 4));
    if (m) {
      const q = m[2], f = !!m[1], l0 = line; i += m[0].length; let s = '';
      for (;;) {
        if (i >= src.length || (q.length === 1 && src[i] === '\n')) throw new PyErr('SyntaxError', 'unterminated string literal', l0);
        if (src.startsWith(q, i)) { i += q.length; break; }
        if (src[i] === '\\') { const e = src[i + 1]; s += e in ESC ? ESC[e] : '\\' + e; i += 2; continue; }
        if (src[i] === '\n') line++;
        s += src[i++];
      }
      T.push({ t: f ? 'fstr' : 'str', v: s, line: l0 }); continue;
    }
    m = /^(\d[\d_]*\.?\d*|\.\d+)/.exec(src.slice(i, i + 40));
    if (m && !(c === '.' && !/\d/.test(src[i + 1] || ''))) {
      i += m[0].length; const v = +m[0].replace(/_/g, '');
      if (/[A-Za-z_]/.test(src[i] || '')) bad('invalid decimal literal');
      T.push({ t: 'num', v: m[0].includes('.') ? new Fl(v) : v, line }); continue;
    }
    m = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(src.slice(i, i + 80));
    if (m) { i += m[0].length; T.push({ t: KW.has(m[0]) ? 'kw' : 'name', v: m[0], line }); continue; }
    const op = OPS.find(o => src.startsWith(o, i));
    if (!op) bad(`invalid character '${c}'`);
    if ('([{'.includes(op)) depth++; if (')]}'.includes(op)) { if (!depth) bad(`unmatched '${op}'`); depth--; }
    i += op.length; T.push({ t: 'op', v: op, line });
  }
  if (depth) bad('a bracket was never closed');
  if (T.length && T[T.length - 1].t !== 'nl') T.push({ t: 'nl', line });
  while (ind.length > 1) { ind.pop(); T.push({ t: 'dedent', line }); }
  T.push({ t: 'end', line }); return T;
}

/* ---------- parser ---------- */
function parse(src, exprOnly, baseLine) {
  const T = tokenize(src); let p = 0;
  if (baseLine) T.forEach(t => t.line = baseLine);
  const pk = () => T[p], is = v => (pk().t === 'op' || pk().t === 'kw') && pk().v === v;
  const eat = v => is(v) ? T[p++] : null;
  const err = (m, t = pk()) => { throw new PyErr('SyntaxError', m || 'invalid syntax', t.line); };
  const need = (v, m) => eat(v) || err(m || (v === ':' ? "expected ':'" : 'invalid syntax'));
  const node = (k, o) => Object.assign({ k, line: pk().line }, o);
  const name = () => pk().t === 'name' ? T[p++].v : err();

  function expr() {
    const a = or_();
    if (eat('if')) { const c = or_(); need('else', "expected 'else' after 'if' expression"); return node('tern', { a, c, b: expr() }); }
    return a;
  }
  function or_() { let a = and_(); while (eat('or')) a = node('or', { a, b: and_() }); return a; }
  function and_() { let a = not_(); while (eat('and')) a = node('and', { a, b: not_() }); return a; }
  function not_() { return eat('not') ? node('not', { a: not_() }) : cmp(); }
  function cmp() {
    const a = add(), ops = [];
    for (;;) {
      let o = null;
      for (const x of ['==', '!=', '<=', '>=', '<', '>', 'in']) if (eat(x)) { o = x; break; }
      if (!o && is('is')) { p++; o = eat('not') ? 'is not' : 'is'; }
      if (!o && is('not') && T[p + 1].v === 'in') { p += 2; o = 'not in'; }
      if (!o) break; ops.push([o, add()]);
    }
    return ops.length ? node('cmp', { a, ops }) : a;
  }
  function bin(next, ops) { return () => { let a = next(), o; while ((o = ops.find(x => is(x)))) { p++; a = node('bin', { o, a, b: next() }); } return a; }; }
  function unary() { if (eat('-')) return node('neg', { a: unary() }); if (eat('+')) return unary(); const a = post(); return eat('**') ? node('bin', { o: '**', a, b: unary() }) : a; }
  const mul = bin(unary, ['*', '//', '/', '%']), add = bin(mul, ['+', '-']);
  function post() {
    let a = atom();
    for (;;) {
      if (eat('(')) {
        const args = [], kw = {};
        while (!is(')')) {
          if (pk().t === 'name' && T[p + 1].v === '=' && T[p + 1].t === 'op') { const n = name(); p++; kw[n] = expr(); } else args.push(expr());
          if (!eat(',')) break;
        }
        need(')', "invalid syntax. Perhaps you forgot a comma?"); a = node('call', { f: a, args, kw });
      } else if (eat('[')) { const i = expr(); need(']'); a = node('idx', { a, i }); }
      else if (eat('.')) a = node('attr', { a, n: name() });
      else return a;
    }
  }
  function atom() {
    const t = pk();
    if (t.t === 'num') { p++; return node('lit', { v: t.v }); }
    if (t.t === 'str' || t.t === 'fstr') {
      const parts = [];
      while (pk().t === 'str' || pk().t === 'fstr') { const s = T[p++]; if (s.t === 'str') parts.push(s.v); else parts.push(...fparts(s)); }
      return node('fstr', { parts });
    }
    if (t.t === 'name') { p++; return { k: 'name', n: t.v, line: t.line }; }
    if (t.t === 'kw' && ['True', 'False', 'None'].includes(t.v)) { p++; return node('lit', { v: { True: true, False: false, None: null }[t.v] }); }
    if (eat('(')) {
      if (eat(')')) return node('tup', { a: [] });
      const e = expr(); if (!is(',')) { need(')'); return e; }
      const a = [e]; while (eat(',')) { if (is(')')) break; a.push(expr()); } need(')'); return node('tup', { a });
    }
    if (eat('[')) { const a = []; while (!is(']')) { a.push(expr()); if (!eat(',')) break; } need(']', 'invalid syntax. Perhaps you forgot a comma?'); return node('list', { a }); }
    if (eat('{')) { const a = []; while (!is('}')) { const k = expr(); need(':', "':' expected after dictionary key"); a.push([k, expr()]); if (!eat(',')) break; } need('}', 'invalid syntax. Perhaps you forgot a comma?'); return node('dict', { a }); }
    err();
  }
  function fparts(tok) {
    const s = tok.v, out = []; let i = 0, buf = '';
    while (i < s.length) {
      if (s[i] === '{' && s[i + 1] === '{') { buf += '{'; i += 2; continue; }
      if (s[i] === '}' && s[i + 1] === '}') { buf += '}'; i += 2; continue; }
      if (s[i] === '}') err("f-string: single '}' is not allowed", tok);
      if (s[i] === '{') {
        let d = 0, j = i + 1, q = null, col = -1;
        for (; j < s.length; j++) {
          const c = s[j];
          if (q) { if (c === q) q = null; continue; }
          if (c === '"' || c === "'") q = c; else if ('([{'.includes(c)) d++; else if (c === '}' && !d) break;
          else if (')]}'.includes(c)) d--; else if (c === ':' && !d && col < 0) col = j;
        }
        if (j >= s.length) err("f-string: expecting '}'", tok);
        const inner = s.slice(i + 1, col < 0 ? j : col); if (!inner.trim()) err('f-string: valid expression required before \'}\'', tok);
        if (buf) out.push(buf); buf = '';
        out.push({ e: parse(inner.trim(), true, tok.line), spec: col < 0 ? '' : s.slice(col + 1, j) }); i = j + 1; continue;
      }
      buf += s[i++];
    }
    if (buf) out.push(buf); return out;
  }
  function exprs() { const e = expr(); if (!is(',')) return e; const a = [e]; while (eat(',')) { if (pk().t === 'nl') break; a.push(expr()); } return node('tup', { a }); }
  function block(what) {
    const l = T[p - 1].line; need(':');
    if (is('=')) err();
    if (pk().t !== 'nl') return [simple()];
    p++;
    if (pk().t !== 'indent') throw new PyErr('IndentationError', `expected an indented block after ${what} on line ${l}`, pk().line);
    p++; const b = []; while (pk().t !== 'dedent' && pk().t !== 'end') b.push(stmt()); if (pk().t === 'dedent') p++; return b;
  }
  const noAssign = () => { if (is('=')) err("invalid syntax. Maybe you meant '==' instead of '='?"); };
  function ifRest(w) {
    const c = expr(); noAssign(); const a = block(`'${w}' statement`); let b = [];
    if (eat('elif')) b = [ifRest('elif')]; else if (eat('else')) b = block("'else' statement");
    return { k: 'if', c, a, b, line: c.line };
  }
  function stmt() {
    const l = pk().line;
    if (pk().t === 'indent') throw new PyErr('IndentationError', 'unexpected indent', l);
    if (eat('if')) return ifRest('if');
    if (is('elif') || is('else')) err();
    if (eat('while')) { const c = expr(); noAssign(); return { k: 'while', c, a: block("'while' statement"), line: l }; }
    if (eat('for')) { const v = [name()]; while (eat(',')) v.push(name()); need('in'); const it = expr(); return { k: 'for', v, it, a: block("'for' statement"), line: l }; }
    if (eat('def')) {
      const n = name(), ps = []; need('(', "expected '('");
      while (!is(')')) { const q = name(); ps.push([q, eat('=') ? expr() : null]); if (!eat(',')) break; }
      need(')'); return { k: 'def', n, ps, a: block('function definition'), line: l };
    }
    return simple();
  }
  function simple() {
    const l = pk().line, end = s => { if (pk().t !== 'nl') err(pk().t === 'str' || pk().t === 'fstr' ? 'invalid syntax. Perhaps you forgot a comma?' : 'invalid syntax'); p++; s.line = l; return s; };
    if (eat('return')) return end({ k: 'return', e: pk().t === 'nl' ? null : exprs() });
    if (eat('global')) { const a = [name()]; while (eat(',')) a.push(name()); return end({ k: 'global', a }); }
    for (const k of ['pass', 'break', 'continue']) if (eat(k)) return end({ k });
    const e = exprs();
    if (eat('=')) {
      const ok = x => ['name', 'idx'].includes(x.k) || (x.k === 'tup' && x.a.every(ok));
      if (!ok(e)) err('cannot assign to this. Names go on the left of \'=\'');
      return end({ k: 'assign', to: e, e: exprs() });
    }
    for (const o of ['+', '-', '*', '/', '//', '%', '**']) if (eat(o + '=')) return end({ k: 'assign', to: e, e: { k: 'bin', o, a: e, b: expr(), line: l } });
    return end({ k: 'expr', e });
  }
  if (exprOnly) { const e = expr(); if (pk().t !== 'nl') err(); return e; }
  const out = []; while (pk().t !== 'end') out.push(stmt()); return out;
}

/* ---------- values ---------- */
const num = x => x instanceof Fl ? x.v : x === true ? 1 : x === false ? 0 : x;
const isNum = x => typeof x === 'number' || x instanceof Fl || typeof x === 'boolean';
const tname = x => x === null || x === undefined ? 'NoneType' : x instanceof Fl ? 'float' : typeof x === 'number' ? 'int' : typeof x === 'string' ? 'str' : typeof x === 'boolean' ? 'bool' : Array.isArray(x) ? 'list' : x instanceof Tup ? 'tuple' : x instanceof Map ? 'dict' : 'function';
const truth = x => x instanceof Fl ? x.v !== 0 : Array.isArray(x) ? x.length > 0 : x instanceof Tup ? x.a.length > 0 : x instanceof Map ? x.size > 0 : !!x;
const fstr = v => !isFinite(v) ? (v > 0 ? 'inf' : v < 0 ? '-inf' : 'nan') : Number.isInteger(v) && Math.abs(v) < 1e16 ? v + '.0' : String(v);
const str = x => typeof x === 'string' ? x : repr(x);
function repr(x) {
  if (x === null || x === undefined) return 'None';
  if (x === true) return 'True'; if (x === false) return 'False';
  if (x instanceof Fl) return fstr(x.v);
  if (typeof x === 'string') return x.includes("'") && !x.includes('"') ? `"${x}"` : `'${x.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')}'`;
  if (Array.isArray(x)) return `[${x.map(repr).join(', ')}]`;
  if (x instanceof Tup) return `(${x.a.map(repr).join(', ')}${x.a.length === 1 ? ',' : ''})`;
  if (x instanceof Map) return `{${[...x].map(([k, v]) => repr(k) + ': ' + repr(v)).join(', ')}}`;
  return x instanceof Fn || x instanceof Native ? `<function ${x.name}>` : String(x);
}
function eq(a, b) {
  if (isNum(a) && isNum(b)) return num(a) === num(b);
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => eq(x, b[i]));
  if (a instanceof Tup && b instanceof Tup) return eq(a.a, b.a);
  return a === b;
}
function pyRound(v, n) {
  const m = 10 ** n, s = v * m, f = Math.floor(s);
  if (s - f === 0.5 && f + 0.5 === s && Number.isInteger(v * 2 ** 20)) return (f % 2 ? f + 1 : f) / m; // exact ties go to even
  return n > 0 ? +v.toFixed(n) : Math.round(s) / m;
}

/* ---------- runner ---------- */
function run(src, opt = {}) {
  const G = opt.env || new Map(), out = opt.print || (() => {}), limit = opt.limit || 60000;
  let steps = 0, depth = 0, line = 0;
  const raise = (t, m) => { throw new PyErr(t, m, line); };
  const iter = x => typeof x === 'string' ? [...x] : Array.isArray(x) ? x.slice() : x instanceof Tup ? x.a : x instanceof Map ? [...x.keys()] : raise('TypeError', `'${tname(x)}' object is not iterable`);
  const wantInt = x => typeof x === 'number' || typeof x === 'boolean' ? num(x) : raise('TypeError', `'${tname(x)}' object cannot be interpreted as an integer`);
  const lt = (a, b) => (isNum(a) && isNum(b)) ? num(a) < num(b) : typeof a === 'string' && typeof b === 'string' ? a < b : raise('TypeError', `'<' not supported between instances of '${tname(a)}' and '${tname(b)}'`);
  const spread = a => a.length === 1 ? iter(a[0]) : a;
  const B = {
    print: (a, k) => { out(a.map(str).join('sep' in k ? str(k.sep) : ' ') + ('end' in k ? str(k.end) : '\n')); return null; },
    len: ([x]) => isNum(x) || x === null ? raise('TypeError', `object of type '${tname(x)}' has no len()`) : iter(x).length,
    range: a => { a = a.map(wantInt); const [s, e, d] = a.length === 1 ? [0, a[0], 1] : [a[0], a[1], a[2] ?? 1]; if (!d) raise('ValueError', 'range() arg 3 must not be zero'); const r = []; for (let i = s; d > 0 ? i < e : i > e; i += d) { if (r.length > limit) raise('TimeoutError', 'that range is too big for this little kitchen'); r.push(i); } return r; },
    round: ([x, n]) => !isNum(x) ? raise('TypeError', `type ${tname(x)} doesn't define __round__ method`) : n === undefined || n === null ? pyRound(num(x), 0) : x instanceof Fl ? new Fl(pyRound(x.v, wantInt(n))) : x,
    str: ([x = '']) => str(x),
    int: ([x = 0]) => isNum(x) ? Math.trunc(num(x)) : /^\s*[-+]?\d+\s*$/.test(x) ? +x : raise('ValueError', `invalid literal for int() with base 10: ${repr(x)}`),
    float: ([x = 0]) => isNum(x) ? new Fl(num(x)) : x !== '' && !isNaN(+x) ? new Fl(+x) : raise('ValueError', `could not convert string to float: ${repr(x)}`),
    bool: ([x]) => truth(x), list: ([x]) => x === undefined ? [] : iter(x), abs: ([x]) => x instanceof Fl ? new Fl(Math.abs(x.v)) : Math.abs(num(x)),
    sum: ([x]) => iter(x).reduce((a, b) => bin('+', a, b), 0),
    min: a => spread(a).reduce((x, y) => lt(y, x) ? y : x), max: a => spread(a).reduce((x, y) => lt(x, y) ? y : x),
    sorted: ([x], k) => { const r = iter(x).sort((a, b) => lt(a, b) ? -1 : lt(b, a) ? 1 : 0); return truth(k.reverse ?? false) ? r.reverse() : r; },
    enumerate: ([x]) => iter(x).map((v, i) => new Tup([i, v])),
    input: () => raise('RuntimeError', "input() isn't available here. Set the variable to a value instead.")
  };
  const M = {
    list: { append: (l, [x]) => (l.push(x), null), insert: (l, [i, x]) => (l.splice(i, 0, x), null), pop: (l, [i = -1]) => l.length ? l.splice(i, 1)[0] : raise('IndexError', 'pop from empty list'), remove: (l, [x]) => { const i = l.findIndex(y => eq(x, y)); if (i < 0) raise('ValueError', 'list.remove(x): x not in list'); l.splice(i, 1); return null; }, reverse: l => (l.reverse(), null), sort: l => (l.splice(0, l.length, ...B.sorted([l], {})), null), extend: (l, [x]) => (l.push(...iter(x)), null), index: (l, [x]) => { const i = l.findIndex(y => eq(x, y)); return i < 0 ? raise('ValueError', `${repr(x)} is not in list`) : i; }, count: (l, [x]) => l.filter(y => eq(x, y)).length },
    dict: { items: d => [...d].map(e => new Tup(e)), keys: d => [...d.keys()], values: d => [...d.values()], get: (d, [k, v = null]) => d.has(k) ? d.get(k) : v, pop: (d, [k]) => { if (!d.has(k)) raise('KeyError', repr(k)); const v = d.get(k); d.delete(k); return v; } },
    str: { upper: s => s.toUpperCase(), lower: s => s.toLowerCase(), title: s => s.toLowerCase().replace(/\p{L}+/gu, w => w[0].toUpperCase() + w.slice(1)), capitalize: s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(), strip: s => s.trim(), replace: (s, [a, b]) => s.split(a).join(b), split: (s, [d]) => d === undefined ? s.trim().split(/\s+/).filter(Boolean) : s.split(d), join: (s, [l]) => iter(l).map(x => typeof x === 'string' ? x : raise('TypeError', `sequence item: expected str instance, ${tname(x)} found`)).join(s), startswith: (s, [a]) => s.startsWith(a), endswith: (s, [a]) => s.endsWith(a), count: (s, [a]) => s.split(a).length - 1 }
  };
  function bin(o, a, b) {
    if (isNum(a) && isNum(b)) {
      const x = num(a), y = num(b), fl = a instanceof Fl || b instanceof Fl, w = v => fl ? new Fl(v) : v;
      if ('/%//'.includes(o) && o !== '*' && y === 0) raise('ZeroDivisionError', 'division by zero');
      switch (o) { case '+': return w(x + y); case '-': return w(x - y); case '*': return w(x * y); case '/': return new Fl(x / y); case '//': return w(Math.floor(x / y)); case '%': return w(((x % y) + y) % y); case '**': return fl || y < 0 ? new Fl(x ** y) : x ** y; }
    }
    if (o === '+') {
      if (typeof a === 'string' && typeof b === 'string') return a + b;
      if (Array.isArray(a) && Array.isArray(b)) return a.concat(b);
      if (typeof a === 'string') raise('TypeError', `can only concatenate str (not "${tname(b)}") to str`);
    }
    if (o === '*' && typeof b === 'number' && b * (a?.length || 1) < 5000) { if (typeof a === 'string') return a.repeat(Math.max(0, b)); if (Array.isArray(a)) return [].concat(...Array(Math.max(0, b)).fill(a)); }
    if (o === '*' && typeof a === 'number' && typeof b === 'string') return bin('*', b, a);
    raise('TypeError', `unsupported operand type(s) for ${o}: '${tname(a)}' and '${tname(b)}'`);
  }
  function compare(o, a, b) {
    switch (o) {
      case '==': return eq(a, b); case '!=': return !eq(a, b); case 'is': return a === b; case 'is not': return a !== b;
      case 'in': return typeof b === 'string' && typeof a === 'string' ? b.includes(a) : iter(b).some(x => eq(x, a)); case 'not in': return !compare('in', a, b);
    }
    const ok = (isNum(a) && isNum(b)) || (typeof a === 'string' && typeof b === 'string');
    if (!ok) raise('TypeError', `'${o}' not supported between instances of '${tname(a)}' and '${tname(b)}'`);
    const x = num(a), y = num(b); return o === '<' ? x < y : o === '>' ? x > y : o === '<=' ? x <= y : x >= y;
  }
  function format(v, spec) {
    if (!spec) return str(v);
    const m = /^([<>^])?(\d+)?(,)?(?:\.(\d+))?([fd%])?$/.exec(spec); if (!m) raise('ValueError', `Invalid format specifier '${spec}'`);
    let s = isNum(v) && (m[4] || m[5] === 'f' || m[5] === '%') ? (num(v) * (m[5] === '%' ? 100 : 1)).toFixed(m[4] ?? 6) + (m[5] === '%' ? '%' : '') : str(v);
    if (m[3]) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const pad = Math.min(200, +(m[2] || 0)) - s.length; if (pad <= 0) return s;
    const al = m[1] || (isNum(v) ? '>' : '<'); return al === '>' ? ' '.repeat(pad) + s : al === '<' ? s + ' '.repeat(pad) : ' '.repeat(pad >> 1) + s + ' '.repeat(pad - (pad >> 1));
  }
  function index(a, i) {
    if (a instanceof Map) return a.has(i) ? a.get(i) : raise('KeyError', repr(i));
    const l = a instanceof Tup ? a.a : a; if (typeof l !== 'string' && !Array.isArray(l)) raise('TypeError', `'${tname(a)}' object is not subscriptable`);
    if (typeof i !== 'number') raise('TypeError', `${tname(a)} indices must be integers, not ${tname(i)}`);
    const j = i < 0 ? i + l.length : i; return j in Object(l) ? l[j] : raise('IndexError', `${tname(a)} index out of range`);
  }
  function call(f, args, kw) {
    if (f instanceof Native) return f.f(args, kw);
    if (!(f instanceof Fn)) raise('TypeError', `'${tname(f)}' object is not callable`);
    if (++depth > 120) raise('RecursionError', 'maximum recursion depth exceeded');
    if (args.length > f.params.length) raise('TypeError', `${f.name}() takes ${f.params.length} positional argument${f.params.length === 1 ? '' : 's'} but ${args.length} were given`);
    const L = new Map(); L.globals = new Set(); const miss = [];
    f.params.forEach(([n, d], i) => { if (i < args.length) L.set(n, args[i]); else if (n in kw) L.set(n, kw[n]); else if (d !== undefined) L.set(n, d); else miss.push(`'${n}'`); });
    for (const k in kw) if (!f.params.some(q => q[0] === k)) raise('TypeError', `${f.name}() got an unexpected keyword argument '${k}'`);
    if (miss.length) raise('TypeError', `${f.name}() missing ${miss.length} required positional argument${miss.length > 1 ? 's' : ''}: ${miss.join(' and ')}`);
    const r = exec(f.body, L), l0 = line; depth--; line = l0; return r && r.kind === 'return' ? r.value : null;
  }
  function ev(e, L) {
    line = e.line || line; if (++steps > limit) raise('TimeoutError', 'this program ran for too long, so the kitchen stopped it. Is a loop never ending?');
    switch (e.k) {
      case 'lit': return e.v;
      case 'fstr': return e.parts.map(q => typeof q === 'string' ? q : format(ev(q.e, L), q.spec)).join('');
      case 'name': if (L && L.has(e.n)) return L.get(e.n); if (G.has(e.n)) return G.get(e.n); if (Object.hasOwn(B, e.n)) return new Native(e.n, B[e.n]); return raise('NameError', `name '${e.n}' is not defined`);
      case 'or': { const a = ev(e.a, L); return truth(a) ? a : ev(e.b, L); }
      case 'and': { const a = ev(e.a, L); return truth(a) ? ev(e.b, L) : a; }
      case 'not': return !truth(ev(e.a, L));
      case 'tern': return truth(ev(e.c, L)) ? ev(e.a, L) : ev(e.b, L);
      case 'cmp': { let a = ev(e.a, L); for (const [o, x] of e.ops) { const b = ev(x, L); if (!compare(o, a, b)) return false; a = b; } return true; }
      case 'neg': { const a = ev(e.a, L); return !isNum(a) ? raise('TypeError', `bad operand type for unary -: '${tname(a)}'`) : a instanceof Fl ? new Fl(-a.v) : -num(a); }
      case 'bin': return bin(e.o, ev(e.a, L), ev(e.b, L));
      case 'list': return e.a.map(x => ev(x, L)); case 'tup': return new Tup(e.a.map(x => ev(x, L)));
      case 'dict': return new Map(e.a.map(([k, v]) => [ev(k, L), ev(v, L)]));
      case 'idx': return index(ev(e.a, L), ev(e.i, L));
      case 'attr': { const o = ev(e.a, L), t = tname(o), m = M[t] && Object.hasOwn(M[t], e.n) && M[t][e.n]; return m ? new Native(e.n, a => m(o, a)) : raise('AttributeError', `'${t}' object has no attribute '${e.n}'`); }
      case 'call': { const f = ev(e.f, L), a = e.args.map(x => ev(x, L)), kw = {}; for (const k in e.kw) kw[k] = ev(e.kw[k], L); line = e.line; return call(f, a, kw); }
    }
  }
  function assign(to, v, L) {
    if (to.k === 'name') { if (L && !L.globals.has(to.n)) L.set(to.n, v); else G.set(to.n, v); return; }
    if (to.k === 'tup') { const a = iter(v); if (a.length !== to.a.length) raise('ValueError', `expected ${to.a.length} values to unpack, got ${a.length}`); to.a.forEach((t, i) => assign(t, a[i], L)); return; }
    const o = ev(to.a, L), i = ev(to.i, L);
    if (o instanceof Map) o.set(i, v); else if (Array.isArray(o)) { index(o, i); o[i < 0 ? i + o.length : i] = v; } else raise('TypeError', `'${tname(o)}' object does not support item assignment`);
  }
  function loop(body, L) { const r = exec(body, L); if (r && r.kind === 'break') return 'stop'; if (r && r.kind === 'return') return r; }
  function exec(body, L) {
    for (const s of body) {
      line = s.line; if (++steps > limit) raise('TimeoutError', 'this program ran for too long, so the kitchen stopped it. Is a loop never ending?');
      let r;
      switch (s.k) {
        case 'expr': ev(s.e, L); break;
        case 'assign': assign(s.to, ev(s.e, L), L); break;
        case 'if': r = exec(truth(ev(s.c, L)) ? s.a : s.b, L); if (r) return r; break;
        case 'while': while (truth(ev(s.c, L))) { r = loop(s.a, L); if (r === 'stop') break; if (r) return r; } break;
        case 'for': for (const x of iter(ev(s.it, L))) { if (s.v.length === 1) assign({ k: 'name', n: s.v[0] }, x, L); else assign({ k: 'tup', a: s.v.map(n => ({ k: 'name', n })) }, x, L); r = loop(s.a, L); if (r === 'stop') break; if (r) return r; } break;
        case 'def': { const f = new Fn(s.n, s.ps.map(([n, d]) => [n, d ? ev(d, L) : undefined]), s.a, G); assign({ k: 'name', n: s.n }, f, L); break; }
        case 'global': if (L) s.a.forEach(n => L.globals.add(n)); break;
        case 'return': if (!L) raise('SyntaxError', "'return' outside function"); return new Flow('return', s.e ? ev(s.e, L) : null);
        case 'break': case 'continue': return new Flow(s.k);
      }
    }
  }
  try { exec(parse(src), null); return { env: G, error: null }; }
  catch (e) {
    if (e instanceof PyErr) return { env: G, error: { type: e.type, msg: e.message, line: e.line } };
    return { env: G, error: { type: 'RuntimeError', msg: "this little kitchen can't cook that code", line } };
  }
}
root.MiniPy = { run, num, str };
if (typeof module !== 'undefined') module.exports = root.MiniPy;
})(typeof window !== 'undefined' ? window : globalThis);
