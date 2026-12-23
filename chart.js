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

// texto da carreira → sequência de símbolos (com grupos repetidos já abertos) e se é "ao redor"
export function expand(text, nota) {
  const M = SYM[nota] || SYM.us, s = prep(text);
  const around = /\b(around|each|every|cada|todos|todas|redor|volta)\b/i.test(s);
  const toks = s.match(/×=?\s*\d+|\d+|[()[\]*,;]|[a-zà-ú][\w-]*/gi) || [];
  let i = 0;
  const sym = w => M[w.toLowerCase()];
  function seq(close) {
    const out = []; let loc = false, last = null;
    while (i < toks.length) {
      const t = toks[i];
      if (close && t === close) { i++; break; }
      if (t === ')' || t === ']' || t === ',' || t === ';') { i++; loc = false; continue; }
      if (t === '(' || t === '[' || t === '*') { i++; loc = false; const g = seq(t === '(' ? ')' : t === '[' ? ']' : '*'); last = { g, n: 1 }; out.push(last); continue; }
      const lw = t.toLowerCase();
      if (SKIP.has(lw)) { i++; if (/^\d+$/.test(toks[i] || '')) i++; if (toks[i] && (sym(toks[i]) || /^(st|sts|stitch|stitches|pt|pts|ponto|pontos)$/i.test(toks[i]))) i++; loc = false; continue; }
      if (LOCP.has(lw)) { loc = true; i++; continue; }
      if (loc && LOCK.has(lw)) { i++; continue; }
      if (/^×/.test(t)) { const n = +t.replace(/\D/g, ''); i++; if (last) last.n *= n; continue; }
      if (/^\d+$/.test(t)) {
        const n = +t, nx = toks[i + 1];
        if (nx && sym(nx)) {
          if (loc) { if (last && !last.g && !last.fixed) { last.n = n; last.fixed = true; } i += 2; loc = false; continue; }
          last = { s: sym(nx), n, fixed: true }; out.push(last); i += 2; continue;
        }
        if (last && !last.g && !last.fixed) { last.n = n; last.fixed = true; }
        i++; continue;
      }
      if (sym(t)) { if (!loc) { last = { s: sym(t), n: 1 }; out.push(last); } i++; loc = false; continue; }
      loc = false; i++;
    }
    return out;
  }
  const tree = seq(null);
  const flat = [];
  const walk = (list, rep) => { for (let r = 0; r < rep; r++) for (const x of list) { if (x.g) walk(x.g, x.n); else for (let k = 0; k < x.n; k++) { if (x.s === 'inc') flat.push('sc', 'sc'); else flat.push(x.s); } } };
  walk(tree, 1);
  return { flat: flat.filter(x => x !== 'mr'), mr: flat.includes('mr'), around, explicitRep: tree.some(x => x.n > 1 && x.g) };
}

const weight = f => f.reduce((t, s) => t + (INFO[s]?.[2] ?? 0), 0);

// carreiras da receita → anéis prontos para desenhar
export function rings(text, nota, partIdx = 0) {
  const items = WR.parse(text), parts = [];
  let cur = { title: '', rounds: [] }; parts.push(cur);
  for (const it of items) {
    if (it.t === 'part') { cur = { title: it.title, rounds: [] }; parts.push(cur); continue; }
    if (it.t === 'round') cur.rounds.push(it);
  }
  const usable = parts.filter(p => p.rounds.length);
  const P = usable[Math.min(partIdx, usable.length - 1)] || { title: '', rounds: [] };
  const out = []; let prev = 0, center = false;
  for (const it of P.rounds) {
    const txt = it.lines.join(' ');
    const ex = expand(txt, nota);
    if (ex.mr && !out.length) center = true;
    let f = ex.flat;
    const target = it.countN || WR.autoCount(txt, prev, nota) || 0;
    // "ao redor" sem repetição escrita: a sequência se repete até completar a carreira
    if (ex.around && !ex.explicitRep && f.length) {
      const w = weight(f) || 1, base = target || prev * w || w;
      const reps = Math.max(1, Math.round(base / w));
      if (reps > 1 && reps < 400) f = Array.from({ length: reps }, () => f).flat();
    }
    if (!f.length) { out.push({ it, flat: [], count: target, label: `${it.word || 'R'}${it.a}${it.b > it.a ? '-' + it.b : ''}`, text: txt }); prev = target || prev; continue; }
    const n = it.n || 1;
    for (let k = 0; k < n; k++) out.push({ it, flat: f, count: target || weight(f), label: `${it.word || 'R'}${it.a + k}`, text: txt, color: it.color?.hex });
    prev = target || weight(f) || prev;
  }
  return { rings: out, parts: usable.map(p => p.title), center };
}

/* ---------- desenho ---------- */
const PAL = ['#c2185b', '#00838f', '#6a1b9a', '#ef6c00', '#2e7d32', '#1565c0', '#ad1457', '#4e342e'];
// símbolo em coordenadas locais: base em y=0, crescendo para cima (y negativo); u = tamanho de uma "linha"
function glyph(s, u, w) {
  const h = (INFO[s]?.[1] || 1) * u, sw = Math.max(1, u * 0.09).toFixed(2), half = Math.min(w * 0.42, u * 0.32);
  const L = (x1, y1, x2, y2) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
  const stem = (hh, slashes) => {
    let g = L(0, 0, 0, -hh) + L(-half, -hh, half, -hh);
    for (let k = 0; k < slashes; k++) { const y = -hh * (0.55 - k * 0.18); g += L(-half * 0.7, y + u * 0.12, half * 0.7, y - u * 0.12); }
    return g;
  };
  switch (s) {
    case 'ch': return `<ellipse cx="0" cy="${(-h / 2).toFixed(1)}" rx="${(Math.min(w * 0.45, u * 0.34)).toFixed(1)}" ry="${(u * 0.15).toFixed(1)}" fill="none"/>`;
    case 'slst': return `<circle cx="0" cy="${(-u * 0.25).toFixed(1)}" r="${(u * 0.12).toFixed(1)}" class="fill"/>`;
    case 'sc': { const a = Math.min(half, u * 0.28), y = -u * 0.5; return L(-a, y - a, a, y + a) + L(-a, y + a, a, y - a); }
    case 'hdc': return stem(h, 0);
    case 'dc': return stem(h, 1);
    case 'tr': return stem(h, 2);
    case 'dtr': return stem(h, 3);
    case 'dec': { const a = Math.min(half * 1.2, u * 0.35); return L(-a, 0, 0, -h) + L(a, 0, 0, -h); }
    case 'v': { const a = Math.min(half * 1.3, u * 0.38); return L(0, 0, -a, -h) + L(0, 0, a, -h) + L(-a * 1.3, -h, -a * 0.6, -h) + L(a * 0.6, -h, a * 1.3, -h); }
    case 'cl': case 'bob': { const a = Math.min(half * 1.3, u * 0.38); return L(-a, 0, 0, -h) + L(0, 0, 0, -h) + L(a, 0, 0, -h) + (s === 'bob' ? `<ellipse cx="0" cy="${(-h * 0.5).toFixed(1)}" rx="${(a * 0.7).toFixed(1)}" ry="${(h * 0.32).toFixed(1)}" fill="none"/>` : L(-half, -h, half, -h)); }
    case 'pop': return L(0, 0, 0, -h) + `<ellipse cx="0" cy="${(-h * 0.55).toFixed(1)}" rx="${(Math.min(half, u * 0.3)).toFixed(1)}" ry="${(h * 0.33).toFixed(1)}" class="fill soft"/>`;
    case 'puff': return `<ellipse cx="0" cy="${(-h * 0.5).toFixed(1)}" rx="${(Math.min(half, u * 0.26)).toFixed(1)}" ry="${(h * 0.5).toFixed(1)}" fill="none"/>` + L(0, 0, 0, -h);
    case 'picot': return L(0, 0, 0, -h * 0.45) + `<circle cx="0" cy="${(-h * 0.72).toFixed(1)}" r="${(u * 0.22).toFixed(1)}" fill="none"/>`;
    default: return L(0, 0, 0, -u * 0.6);
  }
}

// devolve o SVG do gráfico e a legenda dos símbolos usados
export function svg(data, opts = {}) {
  const { rings: R, center } = data;
  const u = 14, r0 = center ? u * 1.1 : u * 0.6;
  let r = r0;
  const geo = R.map(g => {
    const hmax = Math.max(0.7, ...g.flat.map(s => INFO[s]?.[1] || 1));
    const ring = { g, r, h: hmax * u };
    r += hmax * u + u * 0.35;
    return ring;
  });
  const size = Math.ceil(r + u), used = new Set();
  let body = '';
  geo.forEach((ring, k) => {
    const { g, r: rr } = ring, col = g.color || PAL[k % PAL.length];
    // largura de cada ponto na volta: corrente ocupa menos
    const ws = g.flat.map(s => s === 'ch' || s === 'slst' ? 0.6 : s === 'v' || s === 'cl' || s === 'bob' || s === 'dec' ? 1.3 : 1);
    const tot = ws.reduce((a, b) => a + b, 0) || 1;
    const arc = 2 * Math.PI * Math.max(rr, u) / tot; // largura de 1 unidade, em px
    let acc = 0, inner = '';
    g.flat.forEach((s, j) => {
      used.add(s);
      const a = (acc + ws[j] / 2) / tot * 360 - 90; acc += ws[j];
      const sc = Math.min(1, arc / (u * 0.75));
      inner += `<g transform="rotate(${(a + 90).toFixed(2)}) translate(0 ${(-rr).toFixed(1)}) scale(${sc.toFixed(3)} 1)">${glyph(s, u, arc * ws[j] / Math.max(sc, 0.01))}</g>`;
    });
    if (!g.flat.length) inner = `<circle r="${(rr + ring.h / 2).toFixed(1)}" fill="none" stroke-dasharray="4 4"/>`;
    body += `<g class="ring" data-k="${k}" stroke="${col}" style="--c:${col}"><circle class="hit" r="${(rr + ring.h / 2).toFixed(1)}" fill="none" stroke-width="${ring.h.toFixed(1)}"/>${inner}</g>`;
  });
  const mr = center ? `<circle r="${(u * 0.7).toFixed(1)}" fill="none" stroke="var(--ink,#333)" stroke-width="1.6" stroke-dasharray="3 2"/>` : '';
  const out = `<svg class="wchart" viewBox="${-size} ${-size} ${size * 2} ${size * 2}" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" fill="none" stroke-width="${(u * 0.09).toFixed(2)}">${mr}${body}</svg>`;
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
