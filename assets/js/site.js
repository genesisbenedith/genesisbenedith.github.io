/* Small page runtime: fills the page template with state, then updates only what changed. */
(() => {
  const root = document.getElementById('site');
  const tpl = document.createElement('template');
  const get = (s, p) => { p = p.trim(); return p === 'true' ? true : p === 'false' ? false : p.split('.').reduce((a, k) => (a == null ? a : a[k]), s); };
  const text = (t, s) => t.replace(/{{(.*?)}}/g, (_, p) => { const v = get(s, p); return v == null ? '' : v; });
  const only = (v) => { const m = v && v.match(/^{{([^}]*)}}$/); return m && m[1]; };
  const SVG = 'http://www.w3.org/2000/svg';
  /* Turn template nodes into a plain list of {tag, attrs, on, ref, kids} */
  function read(nodes, s, out = []) {
    for (const n of nodes) {
      if (n.nodeType === 3) { out.push(text(n.data, s)); continue; }
      if (n.nodeType !== 1) continue;
      const tag = n.localName;
      if (tag === 'sc-for') {
        const list = get(s, only(n.getAttribute('list'))) || [], as = n.getAttribute('as'), kids = [];
        list.forEach((v) => read(n.childNodes, { ...s, [as]: v }, kids));
        out.push({ tag, attrs: { style: 'display:contents' }, on: {}, kids }); continue;
      }
      if (tag === 'sc-if') {
        const yes = get(s, only(n.getAttribute('value')));
        out.push({ tag, attrs: { style: 'display:contents' }, on: {}, kids: yes ? read(n.childNodes, s) : [] }); continue;
      }
      const v = { tag, ns: n.namespaceURI, attrs: {}, on: {}, kids: null };
      for (const a of n.attributes) {
        const h = only(a.value);
        if (a.name === 'ref' && h) v.ref = get(s, h);
        else if (/^on/.test(a.name) && h) v.on[a.name === 'onchange' ? 'oninput' : a.name] = get(s, h);
        else v.attrs[a.name] = text(a.value, s);
      }
      v.kids = read(n.childNodes, s); out.push(v);
    }
    return out;
  }
  const make = (v) => typeof v === 'string' ? document.createTextNode(v) : document.createElementNS(v.ns || root.namespaceURI, v.tag);
  const refs = [];
  function patch(el, kids) {
    kids.forEach((v, i) => {
      let n = el.childNodes[i];
      const same = n && (typeof v === 'string' ? n.nodeType === 3 : n.nodeType === 1 && n.localName === v.tag);
      if (!same) { const f = make(v); n ? el.replaceChild(f, n) : el.appendChild(f); n = f; }
      if (typeof v === 'string') { if (n.data !== v) n.data = v; return; }
      for (const a of [...n.attributes]) if (!(a.name in v.attrs)) n.removeAttribute(a.name);
      for (const k in v.attrs) if (n.getAttribute(k) !== v.attrs[k]) n.setAttribute(k, v.attrs[k]);
      if (v.tag === 'input' && 'value' in v.attrs && n.value !== v.attrs.value) n.value = v.attrs.value;
      for (const k of ['onclick', 'oninput', 'onsubmit', 'onkeydown']) if (n[k] || v.on[k]) n[k] = v.on[k] || null;
      patch(n, v.kids);
      if (v.ref && n.__ref !== v.ref) { n.__ref = v.ref; refs.push([v.ref, n]); }
    });
    while (el.childNodes.length > kids.length) el.lastChild.remove();
  }
  let app, queued = [];
  function draw() {
    const vals = app.renderVals();
    patch(root, read(tpl.content.childNodes, vals));
    document.documentElement.style.background = vals.dark ? '#000' : '#fff';
    document.documentElement.style.colorScheme = vals.dark ? 'dark' : 'light';
    while (refs.length) { const [f, n] = refs.shift(); f(n); }
  }
  window.DCLogic = class { constructor(p) { this.props = p; this.state = {}; } setState(s, f) { Object.assign(this.state, typeof s === 'function' ? s(this.state) : s); draw(); if (f) f(); } };
  window.start = (C) => { tpl.innerHTML = PAGE; app = new C({}); draw(); if (app.componentDidMount) app.componentDidMount(); };
})();
