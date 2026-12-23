// Gráfico de símbolos da mandala: cada carreira vira um anel e cada ponto, o seu símbolo, apontando para fora.
import * as WR from './wrender.js';

// nome no texto → símbolo, por notação
const SYM = {
  us: { ch: 'ch', slst: 'slst', sc: 'sc', hdc: 'hdc', dc: 'dc', tr: 'tr', dtr: 'dtr', inc: 'inc', dec: 'dec', invdec: 'dec', sc2tog: 'dec', sc3tog: 'dec', hdc2tog: 'dec', dc2tog: 'cl', dc3tog: 'cl', tr2tog: 'cl', tr3tog: 'cl',
    fpsc: 'sc', bpsc: 'sc', fphdc: 'hdc', bphdc: 'hdc', fpdc: 'dc', bpdc: 'dc', fptr: 'tr', bptr: 'tr', popcorn: 'pop', pc: 'pop', puff: 'puff', bobble: 'bob', cl: 'cl', cluster: 'cl', picot: 'picot', 'v-st': 'v', mr: 'mr', csdc: 'dc' },
  uk: { ch: 'ch', ss: 'slst', slst: 'slst', dc: 'sc', htr: 'hdc', tr: 'dc', dtr: 'tr', trtr: 'dtr', inc: 'inc', dec: 'dec', dc2tog: 'dec', htr2tog: 'dec', tr2tog: 'cl', tr3tog: 'cl',
    fpdc: 'sc', bpdc: 'sc', fptr: 'dc', bptr: 'dc', popcorn: 'pop', pc: 'pop', puff: 'puff', bobble: 'bob', cl: 'cl', picot: 'picot', mr: 'mr' },
  pt: { corr: 'ch', pbx: 'slst', pb: 'sc', mpa: 'hdc', pa: 'dc', pad: 'tr', pat: 'dtr', aum: 'inc', dim: 'dec', pipoca: 'pop', puff: 'puff', 'picô': 'picot', pico: 'picot', am: 'mr' },
};
// nome do símbolo na legenda, altura (em "linhas") e quantos pontos deixa na carreira
export const INFO = {
  ch: ['corrente', 0.7, 0], slst: ['ponto baixíssimo', 0.5, 0], sc: ['ponto baixo', 1, 1], hdc: ['meio ponto alto', 1.4, 1], dc: ['ponto alto', 1.9, 1], tr: ['ponto alto duplo', 2.4, 1], dtr: ['ponto alto triplo', 2.9, 1],
  dec: ['diminuição', 1, 1], pop: ['ponto pipoca', 1.9, 1], puff: ['ponto puff', 1.7, 1], bob: ['ponto bolha', 1.9, 1], cl: ['pontos fechados juntos (cluster)', 1.9, 1], picot: ['picô', 0.9, 0], v: ['ponto V', 1.9, 2], mr: ['anel mágico', 0, 0],
};

const prep = t => ' ' + t
  .replace(/\b(?:ch|corr)[\s-]*(\d*)\s*[(,]?\s*(?:counts?|conta|cuenta)\s+(?:as|como)\s+(?:a\s+|the\s+|o\s+|um\s+|first\s+|1st\s+|primeiro\s+|1º\s+|1o\s+)?([a-zà-ú\d-]+)(?:\s+here\s+and\s+throughout)?\s*\)?/gi, ' 1 $2 ')
  .replace(/\b(?:join|fechar|fechando|feche|une|unir|cerrar)\b[^,;.()[\]*]*(?:\([^()]*\))?[^,;.()[\]*]*/gi, ' ')
  .replace(/\bsl[\s-]?st\s+(?:in|into|to)\s+(?:the\s+)?(?:top|first|1st|beg|beginning)\b[^,;.()[\]*]*/gi, ' ')
  .replace(/\b(?:in|into)\s+each\s+of\s+(?:the\s+)?next\s+(\d+)(?:\s*(?:sts?|stitches))?/gi, ' ×=$1 ')
  .replace(/\bem\s+cada\s+um\s+dos\s+(?:pr[óo]ximos\s+)?(\d+)(?:\s*(?:pts?|pontos))?/gi, ' ×=$1 ')
  .replace(/\bover\s+(?:the\s+)?next\s+\d+(?:\s*(?:sts?|stitches))?/gi, ' ')
  .replace(/\{[^{}]*\}/g, ' ').replace(/\[\s*R\s*\d+\s*\]/gi, ' ').replace(/!([^!]*)!/g, ' ')
  .replace(/\bsl[\s-]st\b/gi, 'slst').replace(/\banel\s+m[aá]gico\b|\bmagic\s+(?:ring|circle|loop)\b/gi, 'mr').replace(/\b(ch|corr)-(\d+)/gi, '$1 $2')
  .replace(/repeat from \* to \*\s*(\d+)\s*more times?/gi, (m, n) => ` ×${+n + 1} `).replace(/repeat from \* to \*\s*(\d+)\s*times?/gi, ' ×$1 ')
  .replace(/(\d+)\s*(?:times|vezes|veces)\b/gi, '×$1').replace(/(^|[\s)\]*])x\s*(\d+)/gi, '$1×$2') + ' ';
const LOCP = new Set('in into between on over under through em no na nos nas entre sobre'.split(' '));
const SKIP = new Set('sk skip pular pule saltar'.split(' '));
const LOCK = new Set('next same the each every first 1st following last top of beg beginning previous a an both corner do da primeiro primeira próximo proximo seguinte mesmo mesma cada'.split(' '));

// pontos "juntos" consomem mais de um ponto da carreira anterior
const TOG = w => { const m = String(w).toLowerCase().match(/(\d)tog$/); return m ? +m[1] : /^(dec|invdec|dim)$/i.test(w) ? 2 : 1; };
const PLACE_SP = /^(sp|space|spaces|espaco|espaço|esp|arco|arcos|loop|lp)$/i;
const PLACE_RING = /^(ring|mr|anel|aro|circle|circulo|círculo)$/i;
const PLACE_EACH = /^(each|every|cada|todos|todas|all)$/i;
const STW = /^(st|sts|stitch|stitches|pt|pts|ponto|pontos)$/i;

// texto da carreira → instruções com "onde entra": cada instrução diz quais pontos faz e quantos pontos da carreira anterior consome
export function plan(text, nota) {
  const M = SYM[nota] || SYM.us, s = prep(text);
  const around = /\b(around|cada|todos|todas|redor|volta)\b/i.test(s) || /\beach\s+(?:st|stitch|sp|space)\b/i.test(s);
  const toks = s.match(/×=?\s*\d+|\d+|[()[\]*,;]|[a-zà-ú][\w-]*/gi) || [];
  const sym = w => M[String(w).toLowerCase()];
  let i = 0, mr = false;
  // lê o lugar depois de "in/em": next st, same st, ch-2 sp, ring, next 3, each st
  const readPlace = () => {
    const ws = [];
    while (i < toks.length) {
      const t = toks[i], lw = t.toLowerCase();
      if (/^[()[\]*,;]$/.test(t) || /^×/.test(t)) break;
      if (/^\d+$/.test(t) && toks[i + 1] && sym(toks[i + 1]) && !(ws.length && /^(ch|corr)$/i.test(ws[ws.length - 1]))) {
        // "in next 2 sc" é lugar; "…, 2 dc" seria ponto novo, mas sem vírgula fica como lugar
        if (ws.some(w => /^(next|proximo|próximo|seguinte|nos|nas)$/i.test(w))) { ws.push(t); i++; continue; }
        break;
      }
      if (sym(t) && !ws.length) { ws.push(lw); i++; continue; }
      if (sym(t) && ws.length && !/^(ch|corr)$/i.test(t) && !LOCK.has(ws[ws.length - 1]) && !/^\d+$/.test(ws[ws.length - 1])) break;
      ws.push(lw); i++;
    }
    if (ws.includes('same') || ws.includes('mesmo') || ws.includes('mesma')) return 'same';
    if (ws.some(w => PLACE_RING.test(w))) return 'ring';
    if (ws.some(w => PLACE_SP.test(w))) return 'sp';
    if (ws.some(w => PLACE_EACH.test(w))) return 'each';
    const num = ws.find((w, k) => /^\d+$/.test(w) && !/^(ch|corr)$/i.test(ws[k - 1] || ''));
    if (num && +num > 1) return { n: +num };
    return 'next';
  };
  function seq(close) {
    const out = []; let last = null;
    while (i < toks.length) {
      const t = toks[i];
      if (close && t === close) { i++; break; }
      if (t === ')' || t === ']' || t === ',' || t === ';') { i++; continue; }
      if (t === '(' || t === '[' || t === '*') { i++; const g = seq(t === '(' ? ')' : t === '[' ? ']' : '*'); last = { g, n: 1, star: t === '*' }; out.push(last); continue; }
      const lw = t.toLowerCase();
      if (SKIP.has(lw)) { i++; let n = 1; if (/^\d+$/.test(toks[i] || '')) { n = +toks[i]; i++; } if (toks[i] && (sym(toks[i]) || STW.test(toks[i]))) i++; last = { skip: n }; out.push(last); continue; }
      if (LOCP.has(lw)) { i++; const p = readPlace(); if (last && !last.skip) last.place = p; continue; }
      if (/^×=/.test(t)) { if (last) last.place = { n: +t.replace(/\D/g, '') }; i++; continue; }
      if (/^×/.test(t)) { const n = +t.replace(/\D/g, ''); i++; if (last) last.n *= n; continue; }
      if (/^\d+$/.test(t)) {
        const n = +t, nx = toks[i + 1];
        if (nx && sym(nx)) { last = { s: sym(nx), raw: nx, n, fixed: true }; out.push(last); i += 2; continue; }
        if (last && last.s && !last.fixed) { last.n = n; last.fixed = true; } // "ch 3", "sc 6"
        i++; continue;
      }
      if (sym(t)) { if (sym(t) === 'mr') { mr = true; i++; continue; } last = { s: sym(t), raw: t, n: 1 }; out.push(last); i++; continue; }
      i++;
    }
    return out;
  }
  const tree = seq(null);
  const stOf = (s, n) => { const a = []; for (let k = 0; k < n; k++) s === 'inc' ? a.push('sc', 'sc') : a.push(s); return a; };
  const allSt = list => list.flatMap(o => o.st);
  function ops(items) {
    const out = [];
    for (const x of items) {
      if (x.skip) { out.push({ st: [], c: x.skip, need: 'st' }); continue; }
      const p = x.place;
      if (x.g) {
        const sub = ops(x.g);
        if (p === 'next' || p === 'sp' || p === 'ring' || p === 'same') for (let r = 0; r < x.n; r++) out.push({ st: allSt(sub), c: p === 'same' || p === 'ring' ? 0 : 1, need: p === 'sp' ? 'sp' : 'st', same: p === 'same', ring: p === 'ring' });
        else if (p === 'each') out.push({ st: allSt(sub), c: 1, each: true });
        else if (p && p.n) for (let k = 0; k < p.n * x.n; k++) out.push({ st: allSt(sub), c: 1 });
        else for (let r = 0; r < x.n; r++) out.push(...sub.map(o => ({ ...o, star: o.star || x.star })));
        continue;
      }
      const s = x.s, n = x.n;
      if (p === 'same') out.push({ st: stOf(s, n), c: 0, same: true });
      else if (p === 'ring') out.push({ st: stOf(s, n), c: 0, ring: true });
      else if (p === 'next' || p === 'sp') out.push({ st: stOf(s, n), c: s === 'ch' ? 0 : TOG(x.raw), need: p === 'sp' ? 'sp' : 'st' });
      else if (p === 'each') out.push({ st: stOf(s, x.fixed ? n : 1), c: 1, each: true });
      else if (p && p.n) for (let k = 0; k < p.n; k++) out.push({ st: stOf(s, x.fixed && x.n > 1 && p.n !== x.n ? x.n : 1), c: 1 });
      else if (s === 'ch' || s === 'picot') out.push({ st: stOf(s, n), c: 0 });
      else for (let k = 0; k < n; k++) out.push({ st: stOf(s, 1), c: TOG(x.raw) });
    }
    return out;
  }
  return { ops: ops(tree), around, mr, explicitRep: tree.some(x => x.g && x.n > 1) };
}

const weight = f => f.reduce((t, s) => t + (INFO[s]?.[2] ?? 0), 0);
const opsW = os => os.reduce((t, o) => t + weight(o.st), 0);
const opsC = os => os.reduce((t, o) => t + o.c, 0);
const o_counts = o => o.st.some(s => (INFO[s]?.[2] ?? 0) > 0) || o.c > 0;

// carreiras da receita → anéis com cada ponto no seu lugar
export function rings(text, nota, partIdx = 0) {
  const items = WR.parse(text), parts = [];
  let cur = { title: '', rounds: [] }; parts.push(cur);
  for (const it of items) {
    if (it.t === 'part') { cur = { title: it.title, rounds: [] }; parts.push(cur); continue; }
    if (it.t === 'round') cur.rounds.push(it);
  }
  const usable = parts.filter(p => p.rounds.length);
  const P = usable[Math.min(partIdx, usable.length - 1)] || { title: '', rounds: [] };
  const out = []; let prevBases = null, prevCount = 0, center = false;
  const nOf = t => prevBases ? prevBases.filter(x => x === t).length : 0;
  const cOf = (os, t) => os.reduce((a, o) => a + ((o.need || 'st') === t ? o.c : 0), 0);
  for (const it of P.rounds) {
    const txt = it.lines.join(' ');
    const pl = plan(txt, nota);
    if (pl.mr && !out.length) center = true;
    let os = pl.ops;
    const target = it.countN || WR.autoCount(txt, prevCount, nota) || 0;
    // "each st": a instrução se repete por todos os pontos que sobram da carreira anterior
    // "(…) no mesmo espaço" antes de qualquer ponto: é o lugar onde a volta começou (pbx até ali), então consome esse lugar
    os = os.map(o => ({ ...o }));
    for (const o of os) { if (o.c > 0 && !o.same) break; if (o.same && o.st.some(s => (INFO[s]?.[2] ?? 0) > 0)) { o.same = false; o.c = 1; o.need = /\bsame\s+(?:sp|space)|mesmo\s+espa/i.test(txt) ? 'sp' : 'st'; break; } }
    const ei = os.findIndex(o => o.each);
    if (ei >= 0 && prevBases) {
      const t = os[ei].need || 'st', rest = Math.max(1, (nOf(t) || prevBases.length) - cOf(os.filter((o, k) => k !== ei), t));
      os = [...os.slice(0, ei), ...Array.from({ length: rest }, () => ({ ...os[ei], each: false })), ...os.slice(ei + 1)];
    } else if (pl.around && !pl.explicitRep && os.length) {
      // "*…* around": repete o trecho entre * * (ou tudo, menos as correntes do começo) até usar a carreira anterior
      let a = os.findIndex(o => o.star), b = a >= 0 ? os.length - [...os].reverse().findIndex(o => o.star) : os.length;
      if (a < 0) { a = 0; while (a < os.length - 1 && !o_counts(os[a])) a++; }
      const pre = os.slice(0, a), cyc = os.slice(a, b), post = os.slice(b);
      const cs = cOf(cyc, 'sp'), ct = cOf(cyc, 'st'), w = opsW(cyc);
      const avail = cs ? nOf('sp') : nOf('st') || (prevBases ? prevBases.length : 0);
      const used = cs ? cOf(pre, 'sp') + cOf(post, 'sp') : cOf(pre, 'st') + cOf(post, 'st');
      const reps = (cs || ct) && avail ? Math.round((avail - used) / (cs || ct)) : w && target ? Math.round((target - opsW(pre) - opsW(post)) / w) : 1;
      if (reps > 1 && reps < 400) os = [...pre, ...Array.from({ length: reps }, () => cyc.map(o => ({ ...o }))).flat(), ...post];
    }
    // "corr 3" no começo que vale um ponto alto (quando só assim a contagem escrita fecha)
    if (target && os[0] && os[0].st.length >= 2 && os[0].st.length <= 4 && os[0].st.every(x => x === 'ch') && weight(os.flatMap(o => o.st)) === target - 1)
      os[0] = { st: [['hdc', 'hdc', 'dc', 'tr'][os[0].st.length - 1]], c: 0, star: os[0].star, startCh: true };
    const label = k => `${it.word || 'R'}${it.a + k}`;
    for (let k = 0; k < (it.n || 1); k++) {
      const st = os.flatMap(o => o.st);
      const count = target || weight(st);
      out.push({ it, ops: os, label: label(k), text: txt, color: it.color?.hex, count, first: !out.length });
      prevCount = count || prevCount;
      // pontos-base para a próxima carreira: cada ponto que conta; correntes seguidas viram um espaço
      const nb = []; let inSp = false;
      for (const s of st) { if ((INFO[s]?.[2] ?? 0) > 0) { nb.push('st'); inSp = false; } else if (s === 'ch' || s === 'picot') { if (!inSp) { nb.push('sp'); inSp = true; } } }
      // corrente no começo e no fim da volta formam um espaço só
      if (nb.length > 1 && nb[0] === 'sp' && nb[nb.length - 1] === 'sp') nb.pop();
      prevBases = nb.length ? nb : prevBases;
    }
  }
  return { rings: out, parts: usable.map(p => p.title), center };
}

/* ---------- desenho ---------- */
const PAL = ['#c2185b', '#00838f', '#6a1b9a', '#ef6c00', '#2e7d32', '#1565c0', '#ad1457', '#4e342e'];
// símbolo em coordenadas locais: base em y=0, crescendo para cima (y negativo); u = tamanho de uma "linha"; hh = comprimento (opcional)
function glyph(s, u, w, hh) {
  const h = hh || (INFO[s]?.[1] || 1) * u, half = Math.min(w * 0.42, u * 0.32);
  const L = (x1, y1, x2, y2) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
  const stem = (hh2, slashes) => {
    let g = L(0, 0, 0, -hh2) + L(-half, -hh2, half, -hh2);
    for (let k = 0; k < slashes; k++) { const y = -hh2 * (0.55 - k * 0.16); g += L(-half * 0.7, y + u * 0.12, half * 0.7, y - u * 0.12); }
    return g;
  };
  switch (s) {
    case 'ch': return `<ellipse cx="0" cy="${(-u * 0.2).toFixed(1)}" rx="${(Math.min(w * 0.45, u * 0.34)).toFixed(1)}" ry="${(u * 0.15).toFixed(1)}" fill="none"/>`;
    case 'slst': return `<circle cx="0" cy="${(-u * 0.25).toFixed(1)}" r="${(u * 0.12).toFixed(1)}" class="fill"/>`;
    case 'sc': { const a = Math.min(half, u * 0.28), y = -h + a; return L(0, 0, 0, y + a * 0.2) + L(-a, y - a, a, y + a) + L(-a, y + a, a, y - a); }
    case 'hdc': return stem(h, 0);
    case 'dc': return stem(h, 1);
    case 'tr': return stem(h, 2);
    case 'dtr': return stem(h, 3);
    case 'dec': { const a = Math.min(half * 1.2, u * 0.35); return L(-a, 0, 0, -h) + L(a, 0, 0, -h); }
    case 'v': { const a = Math.min(half * 1.3, u * 0.38); return L(0, 0, -a, -h) + L(0, 0, a, -h); }
    case 'cl': case 'bob': { const a = Math.min(half * 1.3, u * 0.38); return L(-a, 0, 0, -h) + L(0, 0, 0, -h) + L(a, 0, 0, -h) + (s === 'bob' ? `<ellipse cx="0" cy="${(-h * 0.5).toFixed(1)}" rx="${(a * 0.7).toFixed(1)}" ry="${(h * 0.32).toFixed(1)}" fill="none"/>` : L(-half, -h, half, -h)); }
    case 'pop': return L(0, 0, 0, -h) + `<ellipse cx="0" cy="${(-h * 0.55).toFixed(1)}" rx="${(Math.min(half, u * 0.3)).toFixed(1)}" ry="${(h * 0.33).toFixed(1)}" class="fill soft"/>`;
    case 'puff': return `<ellipse cx="0" cy="${(-h * 0.5).toFixed(1)}" rx="${(Math.min(half, u * 0.26)).toFixed(1)}" ry="${(h * 0.5).toFixed(1)}" fill="none"/>` + L(0, 0, 0, -h);
    case 'picot': return `<circle cx="0" cy="${(-u * 0.3).toFixed(1)}" r="${(u * 0.22).toFixed(1)}" fill="none"/>`;
    default: return L(0, 0, 0, -u * 0.6);
  }
}
const rad = d => d * Math.PI / 180;
const cmean = arr => { let x = 0, y = 0; for (const a of arr) { x += Math.cos(rad(a)); y += Math.sin(rad(a)); } return Math.atan2(y, x) * 180 / Math.PI; };
const lerpA = (a, b, t) => { let d = ((b - a + 540) % 360) - 180; return a + d * t; };

// devolve o SVG do gráfico e a lista dos símbolos usados
export function svg(data) {
  const { rings: R, center } = data;
  const u = 14, used = new Set();
  let rb = center ? u * 0.9 : u * 0.5, prev = null, body = '', labels = '';
  R.forEach((g, k) => {
    const col = g.color || PAL[k % PAL.length];
    const st = g.ops.flatMap(o => o.st), N = Math.max(1, st.length);
    const hmax = Math.max(0.8, ...st.map(s => s === 'ch' || s === 'picot' ? 0.6 : INFO[s]?.[1] || 1)) * u;
    // onde cada instrução entra: no(s) ponto(s) da carreira anterior que ela consome
    const anchors = []; let bi = 0, lastA = -90;
    const take = t => { if (!prev.some(x => x.t === t)) t = prev[0].t; for (let q = 0; q < prev.length; q++) { const x = prev[(bi + q) % prev.length]; if (x.t === t) { bi += q + 1; return x.a; } } return prev[bi++ % prev.length].a; };
    g.ops.forEach((o, j) => {
      if (!prev) { anchors.push(null); return; }
      if (o.c > 0) { const as = []; for (let q = 0; q < o.c; q++) as.push(take(o.need || 'st')); lastA = cmean(as); anchors.push(o.st.length ? lastA : null); if (!o.st.length) anchors[anchors.length - 1] = null; }
      else if (o.same) anchors.push(lastA);
      else anchors.push(null);
    });
    // primeira carreira (no anel) e correntes soltas: distribuídas por igual / entre os vizinhos
    let pos = 0; const slot = 360 / N;
    const tipAng = [];
    if (!prev) { g.ops.forEach(o => { const a = []; o.st.forEach(() => { a.push(-90 + (pos + 0.5) * slot); pos++; }); tipAng.push(a); }); }
    else {
      for (let j = 0; j < anchors.length; j++) if (anchors[j] == null) {
        let a = j - 1; while (a >= 0 && anchors[a] == null) a--;
        let b = j + 1; while (b < anchors.length && anchors[b] == null) b++;
        const A = a >= 0 ? anchors[a] : (b < anchors.length ? anchors[b] - slot : -90), B2 = b < anchors.length ? anchors[b] : A + slot * 2;
        const run = b - a - 1, t = (j - a) / (run + 1);
        anchors[j] = { free: lerpA(A, B2, t) };
      }
      g.ops.forEach((o, j) => {
        const an = anchors[j], base = typeof an === 'object' ? an.free : an, m = o.st.length, w = slot * 0.92;
        tipAng.push(o.st.map((s, q) => base + (q - (m - 1) / 2) * w));
      });
    }
    // desenha: cada ponto sai do ponto-base (raio rb) e vai até o seu lugar na carreira
    let inner = '';
    const bases = [];
    let spRun = null;
    g.ops.forEach((o, j) => {
      const an = anchors[j], baseA = an == null ? null : typeof an === 'object' ? an.free : an, loose = an == null || typeof an === 'object';
      o.st.forEach((s, q) => {
        used.add(s);
        const ta = tipAng[j][q], hs = s === 'ch' || s === 'picot' ? 0 : (INFO[s]?.[1] || 1) * u;
        const arc = rad(slot) * (rb + hs);
        if (s === 'ch' || s === 'picot' || s === 'slst' || loose && !prev) {
          // corrente: oval deitado na volta, na altura do anel
          const rr = s === 'ch' || s === 'picot' ? rb + (o.st.length > 1 && o.st.some(x => x !== 'ch' && x !== 'picot') ? hmax * 0.85 : u * 0.45) : rb;
          if (s === 'ch' || s === 'picot' || s === 'slst') { inner += `<g transform="rotate(${(ta + 90).toFixed(2)}) translate(0 ${(-rr).toFixed(1)})">${glyph(s, u, arc)}</g>`; }
          else inner += `<g transform="rotate(${(ta + 90).toFixed(2)}) translate(0 ${(-rb).toFixed(1)})">${glyph(s, u, arc, hs)}</g>`;
        } else {
          const ba = prev && !loose ? baseA : ta;
          const bx = rb * Math.cos(rad(ba)), by = rb * Math.sin(rad(ba)), tr2 = rb + hs, tx = tr2 * Math.cos(rad(ta)), ty = tr2 * Math.sin(rad(ta));
          const len = Math.hypot(tx - bx, ty - by), ang = Math.atan2(ty - by, tx - bx) * 180 / Math.PI + 90;
          inner += `<g transform="translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${ang.toFixed(2)})">${glyph(s, u, Math.min(arc, u), len)}</g>`;
        }
        // base para a próxima carreira
        if ((INFO[s]?.[2] ?? 0) > 0) { if (spRun) { bases.push({ a: cmean(spRun), t: 'sp' }); spRun = null; } bases.push({ a: ta, t: 'st' }); }
        else if (s === 'ch' || s === 'picot') (spRun ||= []).push(ta);
      });
    });
    if (spRun) { if (bases.length && bases[0].t === 'sp') bases[0].a = cmean([bases[0].a, ...spRun]); else bases.push({ a: cmean(spRun), t: 'sp' }); }
    const top = rb + hmax;
    body += `<g class="ring" data-k="${k}" stroke="${col}" style="--c:${col}"><circle class="hit" r="${((rb + top) / 2).toFixed(1)}" fill="none" stroke-width="${(top - rb).toFixed(1)}"/>${inner}</g>`;
    // contagem do anel, no alto
    const ly = -(rb + hmax * 0.5);
    labels += `<g class="rlab" transform="translate(0 ${ly.toFixed(1)})"><rect x="${(-u * 1.5).toFixed(1)}" y="${(-u * 0.42).toFixed(1)}" width="${(u * 3).toFixed(1)}" height="${(u * 0.84).toFixed(1)}" rx="${(u * 0.42).toFixed(1)}" fill="#fffdf9" stroke="${col}" stroke-width="0.8"/><text y="${(u * 0.2).toFixed(1)}" text-anchor="middle" font-size="${(u * 0.56).toFixed(1)}" fill="${col}" stroke="none">${g.label.replace(/^\D+/, '')}·${g.count || ''}</text></g>`;
    prev = bases.length ? bases : prev;
    rb = top + u * 0.15;
  });
  const size = Math.ceil(rb + u);
  const mr = center ? `<circle r="${(u * 0.6).toFixed(1)}" fill="none" stroke="#555" stroke-width="1.4" stroke-dasharray="3 2"/>` : '';
  const out = `<svg class="wchart" viewBox="${-size} ${-size} ${size * 2} ${size * 2}" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" fill="none" stroke-width="${(u * 0.09).toFixed(2)}">${mr}${body}${labels}</svg>`;
  return { svg: out, used: [...used].filter(s => INFO[s]) };
}


// legenda: o desenho de cada símbolo usado
export function legend(used) {
  return used.map(s => `<span class="wclg"><svg viewBox="-12 -30 24 34" width="22" height="30" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round">${glyph(s, 12, 20)}</svg>${INFO[s][0]}</span>`).join('');
}

// notação pelo próprio texto (a receita pode estar em outra notação que a escolhida nos ajustes)
export function guessNota(text, fallback) {
  const t = ' ' + String(text || '').toLowerCase() + ' ';
  if (/\b(pb|pa|mpa|corr|pbx|aum|dim)\b/.test(t)) return 'pt';
  if (/\b(htr|ss|trtr)\b/.test(t) && !/\b(sc|hdc)\b/.test(t)) return 'uk';
  if (/\b(sc|hdc|ch)\b/.test(t)) return 'us';
  return fallback || 'us';
}

// tela cheia: gráfico com zoom, partes, toque no anel mostra a carreira
export function open(api, r, nota) {
  const { esc, toast, tr } = api;
  const N = guessNota(r.text, nota);
  let part = 0, zoom = 1;
  const first = rings(r.text, N, 0);
  if (!first.rings.length) return toast('Não encontrei carreiras nesta receita');
  document.getElementById('chprev')?.remove();
  const box = document.createElement('div'); box.id = 'chprev'; box.className = 'catprev chview';
  box.innerHTML = `<div class="cpbar"><button type="button" class="btn small ghost" data-x>✕ Fechar</button><b class="chtit" translate="no">${esc(r.title || '')}</b><span></span><button type="button" class="btn small" data-z="-1" aria-label="Diminuir">−</button><button type="button" class="btn small" data-z="1" aria-label="Aumentar">+</button></div>
    ${first.parts.length > 1 ? `<div class="chips wrap chparts">${first.parts.map((p, k) => `<button type="button" class="chip small" data-p="${k}" aria-pressed="${k === 0}" translate="no">${esc(p || tr('Início'))}</button>`).join('')}</div>` : ''}
    <div class="chwrap"><div class="chin"></div></div>
    <div class="chinfo"><p class="hint" id="chtxt">Toque num anel para ver a carreira.</p><div class="chleg"></div><p class="hint">Gráfico montado a partir do texto: confira com a receita. Pontos que o app não conhece não aparecem.</p></div>`;
  document.body.append(box);
  const inner = box.querySelector('.chin'), txt = box.querySelector('#chtxt');
  let data;
  const draw = () => {
    data = rings(r.text, N, part);
    const out = svg(data);
    inner.innerHTML = out.svg; inner.style.width = (zoom * 100) + '%';
    box.querySelector('.chleg').innerHTML = legend(out.used);
    txt.textContent = tr('Toque num anel para ver a carreira.');
  };
  inner.addEventListener('click', e => {
    const g = e.target.closest('.ring'); if (!g) return;
    for (const x of inner.querySelectorAll('.ring.on')) x.classList.remove('on');
    g.classList.add('on');
    const R = data.rings[+g.dataset.k];
    txt.innerHTML = `<b>${esc(R.label)}</b>${R.count ? ` · ${R.count} ${tr('pontos')}` : ''}<br><span translate="no">${esc(R.text)}</span>`;
  });
  box.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { zoom = Math.max(1, Math.min(4, zoom * (b.dataset.z > 0 ? 1.5 : 1 / 1.5))); inner.style.width = (zoom * 100) + '%'; });
  box.querySelector('.chparts')?.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; part = +b.dataset.p; for (const x of box.querySelectorAll('[data-p]')) x.setAttribute('aria-pressed', x === b); draw(); });
  const close = () => { box.remove(); removeEventListener('popstate', close); };
  history.pushState({ chprev: 1 }, ''); addEventListener('popstate', close);
  box.querySelector('[data-x]').onclick = () => history.back();
  draw();
}
