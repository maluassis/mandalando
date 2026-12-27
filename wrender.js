/* Apresentação da receita escrita.
   Lê o texto (carreiras, partes, cores do fio, dicas, repetições, contagem) e desenha em três estilos:
   blocos (inspirado nas receitas de mandala em blocos), tabela (contagem numa coluna) e lista (enxuta, boa para amigurumi).
   Também conta os pontos sozinho quando a carreira é simples e monta a página para exportar (HTML ou PDF). */
import { tr } from './i18n.js';

// "Rnd 3:", "Row 12.", "R5:", "C4:", "Carreira 2 -", "Volta 7:", e faixas "Rnd 7-12:"
// faixas aceitas: C6-8, C6–8, C6-C8, C6,8, C6 a 8, C6 até 8, C6 ao C10, R5 to 8
const LW = 'rnds?|rounds?|rows?|r|c|carreira|volta|v';
export const LABEL = new RegExp(`^(\\s*)(${LW})\\s*(\\d+)(?:\\s*(?:[-–—~]|,|\\ba\\b|at[ée](?=\\s)|\\bto\\b|\\bao\\b)\\s*(?:(?:${LW})\\s*)?(\\d+)(?=\\s*[-–—:.)]))?(\\s*[-–—:.)]\\s*)`, 'i');
const COLOR_LINE = /^\s*🎨\s*(.*?)\s*(?:\((#[0-9a-f]{3,8})\))?\s*$/i;
const PART = /^\s*#{1,3}\s*(.+)$/;
const CYC = /\b(?:rnds?|rounds?|rows?|r|c|v)\s*(\d+)\s*(?:a|à|ao|até|to|[-–—])\s*(?:(?:rnds?|rounds?|rows?|r|c|v)\s*)?(\d+)\b|carreiras?\s+(\d+)\s*(?:a|até|[-–—])\s*(\d+)/i;
const OPEN = /^(?:(\d+)\s*)?\(?\s*\?\s*\)?\s*[:.)\-–—]\s*/;
// meta em cm escrita na carreira ("até 40 cm")
export const goalCm = t => { const m = String(t || '').match(/(\d+(?:[.,]\d+)?)\s*cm\b/i); return m ? +m[1].replace(',', '.') : 0; };
export const lab = (w, n) => w.length === 1 ? `${w}${n}` : `${w} ${n}`;
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/* ---------- pontos: significado e quanto valem na contagem ---------- */
// w: pontos que o ponto deixa na carreira (0 = não conta, como correntes e pbx)
const G = {
  us: [['ch', 'corrente', 0], ['sl st', 'ponto baixíssimo', 0], ['slst', 'ponto baixíssimo', 0], ['sc', 'ponto baixo', 1], ['hdc', 'meio ponto alto', 1], ['dc', 'ponto alto', 1], ['tr', 'ponto alto duplo', 1], ['dtr', 'ponto alto triplo', 1],
    ['MR', 'anel mágico', 0], ['inc', 'aumento', 2], ['dec', 'diminuição', 1], ['invdec', 'diminuição invisível', 1], ['sc2tog', '2 pontos baixos juntos', 1], ['sc3tog', '3 pontos baixos juntos', 1], ['hdc2tog', '2 meios pontos altos juntos', 1], ['dc2tog', '2 pontos altos juntos', 1], ['dc3tog', '3 pontos altos juntos', 1],
    ['FLO', 'só na alça da frente', null], ['BLO', 'só na alça de trás', null], ['fpsc', 'ponto baixo em relevo pela frente', 1], ['bpsc', 'ponto baixo em relevo por trás', 1], ['fphdc', 'meio ponto alto em relevo pela frente', 1], ['bphdc', 'meio ponto alto em relevo por trás', 1],
    ['fpdc', 'ponto alto em relevo pela frente', 1], ['bpdc', 'ponto alto em relevo por trás', 1], ['fptr', 'ponto alto duplo em relevo pela frente', 1], ['bptr', 'ponto alto duplo em relevo por trás', 1],
    ['popcorn', 'ponto pipoca', 1], ['pc', 'ponto pipoca', 1], ['puff', 'ponto puff', 1], ['bobble', 'ponto bolha', 1], ['cl', 'ponto cluster (grupo)', 1], ['cluster', 'ponto cluster (grupo)', 1], ['picot', 'picô', 0], ['v-st', 'ponto V', 2], ['csdc', 'ponto alto inicial sem correntes', 1],
    ['st', 'ponto', null], ['sts', 'pontos', null], ['sk', 'pular', null], ['sp', 'espaço', null], ['rep', 'repetir', null], ['RS', 'lado direito', null], ['WS', 'avesso', null], ['FO', 'arrematar', null]],
  uk: [['ch', 'corrente', 0], ['ss', 'ponto baixíssimo', 0], ['sl st', 'ponto baixíssimo', 0], ['dc', 'ponto baixo', 1], ['htr', 'meio ponto alto', 1], ['tr', 'ponto alto', 1], ['dtr', 'ponto alto duplo', 1], ['trtr', 'ponto alto triplo', 1],
    ['MR', 'anel mágico', 0], ['inc', 'aumento', 2], ['dec', 'diminuição', 1], ['dc2tog', '2 pontos baixos juntos', 1], ['htr2tog', '2 meios pontos altos juntos', 1], ['tr2tog', '2 pontos altos juntos', 1], ['tr3tog', '3 pontos altos juntos', 1],
    ['FLO', 'só na alça da frente', null], ['BLO', 'só na alça de trás', null], ['fpdc', 'ponto baixo em relevo pela frente', 1], ['bpdc', 'ponto baixo em relevo por trás', 1], ['fptr', 'ponto alto em relevo pela frente', 1], ['bptr', 'ponto alto em relevo por trás', 1],
    ['popcorn', 'ponto pipoca', 1], ['pc', 'ponto pipoca', 1], ['puff', 'ponto puff', 1], ['bobble', 'ponto bolha', 1], ['cl', 'ponto cluster (grupo)', 1], ['picot', 'picô', 0],
    ['st', 'ponto', null], ['sts', 'pontos', null], ['sk', 'pular', null], ['sp', 'espaço', null], ['rep', 'repetir', null], ['RS', 'lado direito', null], ['WS', 'avesso', null], ['FO', 'arrematar', null]],
  pt: [['corr', 'corrente', 0], ['pbx', 'ponto baixíssimo', 0], ['pb', 'ponto baixo', 1], ['mpa', 'meio ponto alto', 1], ['pa', 'ponto alto', 1], ['pad', 'ponto alto duplo', 1], ['pat', 'ponto alto triplo', 1],
    ['am', 'anel mágico', 0], ['anel mágico', 'anel mágico', 0], ['aum', 'aumento', 2], ['dim', 'diminuição', 1], ['pipoca', 'ponto pipoca', 1], ['puff', 'ponto puff', 1], ['picô', 'picô', 0],
    ['pt', 'ponto', null], ['pts', 'pontos', null], ['rep', 'repetir', null]],
};
const WEIGHT = { us: new Map(), uk: new Map(), pt: new Map() };
for (const k of Object.keys(G)) for (const [a, , w] of G[k]) if (w != null) WEIGHT[k].set(a.toLowerCase(), w);
// palavras de ligação que não atrapalham a contagem
const GLUE = new Set(('in into the a an of next same st sts stitch stitches each every around all join with to first 1st top ring and times time more repeat rep from on ' +
  'turn back front loop loops only space sp chain beginning starting standing last over total ' +
  'em no na nos nas o a os as de do da dos das ao cada ponto pontos pt pts seguinte próximo proximo anel mágico magico vezes vez repetir até ate redor volta toda todo todos todas e com fechar fechando ' +
  'começar comecar inicial alça alca frente trás tras make work beg made between corner corners counts count as conta como cuenta como faça faca fazer ' +
  'sk skip skipped pular pule saltar entre primeiro primeira mesmo mesma anterior').split(/\s+/));
// depois destas palavras, o nome do ponto é o LUGAR ("dc in next sc" = 1 dc, não 2)
const LOCP = new Set('in into between on over under through em no na nos nas entre sobre'.split(' '));
const LOCK = new Set('next same the each every first 1st following last top of beg beginning previous a an both corner do da primeiro primeira próximo proximo seguinte mesmo mesma cada'.split(' '));
const SKIP = new Set('sk skip pular pule saltar'.split(' '));

const WS = /(\d+)\s*(?:x|×|times|vezes|veces)\b|(?:x|×)\s*(\d+)/i;
// quantas vezes fazer a parte, no fim do título: (x6), (6x), (6 vezes), (fazer 6), (faça 6), (make 6), (hacer 6)
const MULT = /\s*\(\s*(?:(?:×|x)\s*(\d+)|(\d+)\s*(?:×|x|vezes|veces|times)|(?:fazer|faça|faca|fa[çc]a|make|hacer|haz|tejer)\s+(\d+)(?:\s+[\p{L}]+)?)\s*\)\s*$/iu;
// bolinhas da parte repetida: feitas, a atual e as que faltam
export function partDots(v, ps, L, m, act = true) {
  const done = v >= ps + L * m ? m : v >= ps ? Math.floor((v - ps) / L) : 0, at = act && v >= ps && v < ps + L * m ? done : -1;
  return Array.from({ length: m }, (_, k) => `<button type="button" class="${k < done ? 'on' : k === at ? 'at' : ''}" data-act="wdot" data-k="${k}" aria-label="${k + 1}">${k + 1}</button>`).join('');
}

/* ---------- contagem automática ---------- */
// devolve o número de pontos ou null quando a carreira tem algo que o app não sabe contar
export function autoCount(text, prev, nota) {
  const W = WEIGHT[nota] || WEIGHT.us;
  const tot = text.match(/\btotal\s*(?:de\s*)?[=:]?\s*(\d+)/i); if (tot) return +tot[1] || null; // "(total = 92 hdc)"
  text = text
    // "ch 3 (counts as first dc)", "3 corr (conta como 1º pa)": as correntes valem 1 ponto
    .replace(/\b(?:ch|corr)[\s-]*\d*\s*[(,]?\s*(?:counts?|conta|cuenta)\s+(?:as|como)\s+(?:a\s+|the\s+|o\s+|um\s+|first\s+|1st\s+|primeiro\s+|1º\s+|1o\s+)?[a-zà-ú\d-]+(?:\s+here\s+and\s+throughout)?\s*\)?/gi, ' §1 ')
    .replace(/\b\d+\s*corr\s*\(?\s*conta\s+como[^),;]*\)?/gi, ' §1 ')
    // fechar a carreira não é ponto novo: "join with sl st to top of beg ch-3", "fechar com pbx no 1º pa"
    .replace(/\b(?:join|fechar|fechando|feche|feche a volta|une|unir|cerrar)\b[^,;.()[\]*]*(?:\([^()]*\))?[^,;.()[\]*]*/gi, ' ')
    .replace(/\bsl[\s-]?st\s+(?:in|into|to)\s+(?:the\s+)?(?:top|first|1st|beg|beginning)\b[^,;.()[\]*]*/gi, ' ')
    // "3 dc in each of next 2 sts" = (3 dc) ×2
    .replace(/\b(?:in|into)\s+each\s+of\s+(?:the\s+)?next\s+(\d+)(?:\s*(?:sts?|stitches))?/gi, ' ×=$1 ')
    .replace(/\bem\s+cada\s+um\s+dos\s+(?:pr[óo]ximos\s+)?(\d+)(?:\s*(?:pts?|pontos))?/gi, ' ×=$1 ')
    // "sc2tog over next 2 sts": os 2 pontos viram 1
    .replace(/\bover\s+(?:the\s+)?next\s+\d+(?:\s*(?:sts?|stitches))?/gi, ' ');
  const s = ' ' + text.replace(/\{[^{}]*\}/g, ' ').replace(/\[\s*R\s*\d+\s*\]/gi, ' ').replace(/\[\d{1,2}:\d{2}(?::\d{2})?\]/g, ' ').replace(/!([^!]*)!/g, ' ')
    .replace(/\bsl[\s-]st\b/gi, 'slst').replace(/\banel\s+m[aá]gico\b/gi, 'am').replace(/\b(ch|corr)-(\d+)/gi, '$1 $2')
    .replace(/repeat from \* to \*\s*(\d+)\s*more times?/gi, (m, n) => ` ×${+n + 1} `).replace(/repeat from \* to \*\s*(\d+)\s*times?/gi, ' ×$1 ')
    .replace(/(\d+)\s*(?:times|vezes|veces)\b/gi, '×$1').replace(/(^|[\s)\]*])x\s*(\d+)/gi, '$1×$2') + ' ';
  const around = /\b(around|each|every|cada|todos|todas|redor|volta)\b/i.test(s);
  const toks = s.match(/×=?\s*\d+|§1|\d+|[()[\]*,;]|[a-zà-ú][\w-]*/gi) || [];
  let i = 0, unknown = false, anyMult = false, anyNum = false, amb = false;
  function seq(close) {
    const items = []; let loc = false;
    while (i < toks.length) {
      const t = toks[i];
      if (close && t === close) { i++; break; }
      if (t === ')' || t === ']' || t === ',' || t === ';') { i++; loc = false; continue; }
      if (t === '§1') { items.push({ v: 1, st: true, n: true, w: 1 }); anyNum = true; i++; loc = false; continue; }
      if (t === '(' || t === '[') { i++; loc = false; items.push({ v: seq(t === '(' ? ')' : ']'), group: true }); continue; }
      if (t === '*') { i++; loc = false; items.push({ v: seq('*'), group: true }); continue; }
      const lw = t.toLowerCase();
      if (SKIP.has(lw)) { i++; if (/^\d+$/.test(toks[i] || '')) i++; if (toks[i] && !W.has(toks[i].toLowerCase()) && /^(st|sts|stitch|stitches|pt|pts|ponto|pontos)$/i.test(toks[i])) i++; else if (toks[i] && W.has(toks[i].toLowerCase())) i++; loc = false; continue; }
      if (LOCP.has(lw)) { loc = true; i++; continue; }
      if (loc && LOCK.has(lw)) { i++; continue; }
      if (/^×/.test(t)) { const n = +t.replace(/\D/g, ''); i++; const last = items[items.length - 1]; if (last) { if (!t.includes('=') && !last.group && items.length > 1 && !close && i >= toks.length) amb = true; last.v *= n; anyMult = true; } continue; }
      if (/^\d+$/.test(t)) {
        const n = +t, nx = toks[i + 1]?.toLowerCase();
        if (loc && nx && W.has(nx)) { const last = items[items.length - 1]; if (last && last.st && !last.n) { last.v = n * last.w; last.n = true; if (last.w) anyNum = true; } i += 2; loc = false; continue; }
        if (nx && W.has(nx)) { const w = W.get(nx); items.push({ v: n * w, st: true, n: true, w }); if (w) anyNum = true; i += 2; continue; }
        const last = items[items.length - 1]; // "sc in next 3", "sc 6"
        if (last && last.st && !last.n) { last.v = n * last.w; last.n = true; if (last.w) anyNum = true; }
        i++; continue;
      }
      const w = lw;
      if (W.has(w)) { if (!loc) items.push({ v: W.get(w), st: true, w: W.get(w) }); i++; loc = false; continue; }
      if (!GLUE.has(w)) unknown = true;
      loc = false; i++;
    }
    if (!close) top = items;
    return items.reduce((a, x) => a + x.v, 0);
  }
  let top = [];
  let total = seq(null);
  if (unknown || amb) return null;
  // "sc in each st around", "(dc, ch 1) all around": vezes os pontos da carreira anterior
  if (around && !anyMult) {
    // "sc in each st around" ou "(2 popcorn in ch-1 sp) all around": vezes a carreira anterior; "sc in next 2, inc around" o app não sabe contar
    const oneGroup = top.filter(x => x.v).length === 1 && top.find(x => x.v).group;
    if (anyNum && !oneGroup) return null;
    if (!prev) return null;
    total *= prev;
  } // "all around" sem saber a carreira anterior: não chuta
  return total > 0 ? total : null;
}

/* ---------- leitura do texto ---------- */
// itens: parte, cor, carreira (com linhas de continuação), texto, espaço
export function parse(text) {
  const items = [];
  let part = '', color = null, cur = null, idx = 0, ln = -1;
  for (const raw of (text || '').split('\n')) {
    ln++;
    const l = raw.replace(/\s+$/, '');
    if (!l.trim()) { cur = null; items.push({ t: 'gap' }); continue; }
    const c = l.match(COLOR_LINE);
    if (c && l.trim().startsWith('🎨')) { color = { name: c[1].trim(), hex: c[2] || guessHex(c[1]) }; cur = null; items.push({ t: 'color', l0: ln, l1: ln, ...color }); continue; }
    const p = l.match(PART);
    if (p) { const mm = p[1].match(MULT), mult = mm ? +(mm[1] || mm[2] || mm[3]) : 0; part = mm ? p[1].slice(0, mm.index) : p[1]; cur = null; items.push({ t: 'part', l0: ln, l1: ln, title: part, mult }); continue; }
    const asm = l.match(/^\s*🪡\s*(.*)$/u);
    if (asm || ASM.test(norm(part)) && !LABEL.test(l)) { cur = null; items.push({ t: 'asm', l0: ln, l1: ln, text: (asm ? asm[1] : l.replace(/^\s*[-•*]\s+/, '')).trim(), part }); continue; }
    const m = l.match(LABEL);
    if (m && !l.slice(m[0].length).trim() && !m[4]) { cur = null; continue; } // "R4:" vazio que sobrou da numeração automática
    if (m) {
      const a = +m[3], b = m[4] ? Math.max(a, +m[4]) : a;
      cur = { t: 'round', word: m[2], a, b, n: b - a + 1, lines: [l.slice(m[0].length)], part, color, i0: idx, l0: ln, l1: ln };
      // carreira "até a medida": C6-?: … ou C6-40 (?): … → no modo seguir, você marca quantas fizer
      const op = !m[4] && cur.lines[0].match(OPEN);
      if (op) {
        cur.open = true; cur.est = +op[1] > a ? +op[1] : 0; cur.lines[0] = cur.lines[0].slice(op[0].length);
        // "repita C2 a C5": o trecho é um ciclo dessas carreiras (cada carreira nova é feita como uma delas)
        const cy = cur.lines[0].match(CYC);
        if (cy) { const f = +(cy[1] || cy[3]), t = +(cy[2] || cy[4]); if (t > f && t < a) cur.cyc = [f, t]; }
      }
      idx += cur.n; items.push(cur); continue;
    }
    if (cur) { cur.lines.push(l.trim()); cur.l1 = ln; continue; }
    items.push({ t: 'text', line: l, l0: ln, l1: ln });
  }
  // contagem escrita "(18)" no fim, e a automática para conferir ou completar
  let prev = 0, lastPart = null;
  for (const it of items) {
    if (it.t === 'part') { prev = 0; lastPart = it; continue; }
    if (it.t !== 'round') continue;
    const all = it.lines.join(' ');
    const END = /\s*(?:\(\s*(?:total\s*[=:]?\s*)?(\d+)([^()]*)\)|\[\s*(?:total\s*[=:]?\s*)?(\d+)(\s*(?:sts?|stitches|pts?|pontos|puntos|[a-z]{1,6})?)\s*\]|[=–—]\s*(\d+)(\s*(?:sts?|stitches|pts?|pontos|puntos))?)\s*\.?\s*$/i;
    const em = all.match(END);
    if (em) { const n = em[1] || em[3] || em[5], rest = em[2] ?? em[4] ?? em[6] ?? ''; it.count = (n + rest).trim(); it.countN = +n; const k = it.lines.length - 1; it.lines[k] = it.lines[k].replace(END, ''); }
    it.auto = null;
    it.prev = prev;
    const nums = it.countN ?? null;
    prev = nums || prev;
    it._all = all;
  }
  // posições do modo seguir: uma parte "(x2)" é percorrida 2 vezes (Braço 1 de 2, Braço 2 de 2)
  let pos = 0, P = null, rel = 0;
  const close = () => { if (P) { P.L = rel; pos = P.ps + rel * P.m; P = null; } };
  for (const it of items) {
    if (it.t === 'part') { close(); P = it; it.ps = pos; it.m = Math.max(1, it.mult || 1); rel = 0; continue; }
    if (it.t === 'asm') { if (P) { it.P = P; it.ps = P.ps; it.rel = rel; it.m = P.m; } else { it.ps = pos; it.rel = 0; it.m = 1; it.L = 0; } continue; }
    if (it.t !== 'round') continue;
    if (P) { it.P = P; it.ps = P.ps; it.rel = rel; it.m = P.m; rel += it.n; }
    else { it.ps = pos; it.rel = 0; it.m = 1; it.L = it.n; pos += it.n; }
  }
  close();
  for (const it of items) if (it.P) { it.L = it.P.L; it.i0 = it.ps + it.rel; delete it.P; } else if (it.t === 'round' || it.t === 'asm') it.i0 = it.ps;
  // grupos independentes do modo seguir: cada parte (###) guarda o próprio progresso; carreiras antes da 1ª parte formam um grupo
  let G = null; const seen = {}; let runs = 0;
  const key = t => { const k = norm(t || '') || '·'; seen[k] = (seen[k] || 0) + 1; return seen[k] > 1 ? `${k} ${seen[k]}` : k; };
  for (const it of items) {
    if (it.t === 'part') { G = { gs: it.ps, ge: it.ps + (it.L || 0) * it.m, key: key(it.title), title: it.title }; it.gs = G.gs; it.G = G; continue; }
    if (it.t !== 'round' && it.t !== 'asm') continue;
    if (!G) { G = { gs: it.ps, ge: it.ps, key: `#${++runs}`, title: '', run: true }; }
    if (G.run && it.t === 'round') G.ge = Math.max(G.ge, it.ps + it.n);
    it.gs = G.gs; it.G = G;
  }
  return items;
}
// grupos com carreiras, na ordem da receita: [{ key, gs, ge, title }]
export function groups(text) {
  const out = []; for (const it of parse(text)) if (it.G && !out.includes(it.G)) out.push(it.G);
  return out.filter(g => g.ge > g.gs).map(({ key, gs, ge, title }) => ({ key, gs, ge, title }));
}
// onde a carreira está em relação à posição atual: feita, atual ou por fazer (na volta atual da parte)
export function rstate(cur, d) {
  if (cur == null) return { s: '' };
  const L = d.L || d.n, end = d.ps + L * d.m;
  if (cur >= end) return { s: 'done', c: d.m - 1 };
  if (cur < d.ps) return { s: '', c: 0 };
  const c = Math.floor((cur - d.ps) / L), r = (cur - d.ps) % L;
  if (r >= d.rel + d.n) return { s: 'done', c };
  if (r >= d.rel) return { s: 'cur', c, prog: d.n > 1 ? `${r - d.rel + 1}/${d.n}` : '' };
  return { s: '', c };
}
// bolinhas de uma faixa de carreiras (C6-10): uma por carreira, na volta atual da parte
export function rowDots(cur, d, act = true) {
  const st = rstate(cur, d), L = d.L || d.n;
  const done = st.s === 'done' ? d.n : st.s === 'cur' ? (cur - d.ps) % L - d.rel : 0, at = act && st.s === 'cur' ? done : -1;
  return Array.from({ length: d.n }, (_, k) => `<button type="button" class="${k < done ? 'on' : k === at ? 'at' : ''}" data-act="wrdot" data-k="${k}" aria-label="${d.a + k}">${d.a + k}</button>`).join('');
}
// passo de montagem: fica "na vez" quando a carreira de antes acabou (em cada volta de uma parte repetida)
export function astate(cur, d) {
  if (cur == null) return '';
  const at = []; for (let c = 0; c < d.m; c++) at.push(d.ps + d.rel + c * (d.L || 0));
  if (at.includes(cur)) return 'due';
  if (cur > at[at.length - 1]) return 'done';
  if (cur < at[0] || !d.L) return '';
  const c = Math.min(d.m - 1, Math.floor((cur - d.ps) / d.L));
  return cur - d.ps - c * d.L > d.rel ? 'done' : '';
}
export const asmAt = (d, v) => { for (let c = 0; c < d.m; c++) if (d.ps + d.rel + c * (d.L || 0) === v) return true; return false; };
// tabela de cores: carreiras seguidas da mesma cor viram uma linha (R1–R3 · Amarelo)
export function colorTable(items) {
  const rows = [];
  for (const it of items) {
    if (it.t === 'part') { rows.push({ part: it.title }); continue; }
    if (it.t !== 'round' || !it.color) continue;
    const last = rows[rows.length - 1];
    if (last && !last.part && last.name === it.color.name && last.word === it.word && last.b + 1 === it.a) last.b = it.b;
    else rows.push({ name: it.color.name, hex: it.color.hex, word: it.word, a: it.a, b: it.b });
  }
  // partes sem nenhuma cor não entram
  return rows.filter((r, k) => !r.part || (rows[k + 1] && !rows[k + 1].part));
}
export function guessHex(name) {
  const n = norm(name);
  const T = [['amarel|yellow|mostarda|mustard', '#f2c14e'], ['laranj|orange|tangerin', '#f08a3c'], ['vermelh|red|carmim', '#d64545'], ['rosa|pink|chiclete', '#e9799d'], ['lilas|lilac|lavand|roxo|purple|violet|uva', '#9b6dc6'],
    ['azul|blue|turquesa|turquoise|celeste', '#4f8fd6'], ['verde|green|menta|mint|oliva', '#5aa469'], ['marrom|brown|cafe|caramel|terra', '#8a5a3b'], ['bege|beige|cru|creme|cream|natural|off', '#e8dcc4'],
    ['branc|white', '#f7f5f2'], ['pret|black', '#2b2b2b'], ['cinza|grey|gray|prata|silver', '#9aa0a6'], ['dourad|gold|ouro', '#d4a72c']];
  for (const [re, hex] of T) if (new RegExp(re).test(n)) return hex;
  return '';
}

/* ---------- desenho ---------- */
export const STYLES = [['blocos', 'Blocos'], ['tabela', 'Tabela'], ['lista', 'Lista']];
export const SCHEMES = [['app', 'Paleta do app'], ['vitral', 'Vitral']];
export const FONTS = [['app', 'Padrão do app', ''], ['manuscrita', 'Manuscrita', 'Patrick Hand'], ['arredondada', 'Arredondada', 'Comfortaa'], ['legivel', 'Bem legível', 'Atkinson Hyperlegible'], ['classica', 'Clássica', 'Lora'], ['maquina', 'Máquina de escrever', '']];
const GF = { titulo: 'Playfair+Display:wght@700', manuscrita: 'Patrick+Hand', legivel: 'Atkinson+Hyperlegible:wght@400;700', classica: 'Lora:ital,wght@0,400;0,700;1,400' };
export function loadFont(f) {
  if (!GF[f] || document.getElementById('wf-' + f)) return;
  const l = document.createElement('link'); l.id = 'wf-' + f; l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${GF[f]}&display=swap`;
  document.head.append(l);
}
// fonte embutida na página exportada (funciona sem internet); se não der, usa as do aparelho
export async function fontCss(f) {
  if (!GF[f]) return '';
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${GF[f]}&display=swap`)).text();
    const blocks = css.split('@font-face').slice(1).filter(b => /U\+0000-00FF/.test(b));
    let out = '';
    for (const b of blocks) {
      const url = b.match(/url\((https:[^)]+)\)/)?.[1]; if (!url) continue;
      const buf = await (await fetch(url)).arrayBuffer();
      let bin = ''; const u8 = new Uint8Array(buf); for (let k = 0; k < u8.length; k += 0x8000) bin += String.fromCharCode(...u8.subarray(k, k + 0x8000));
      out += '@font-face' + b.replace(/url\([^)]+\)/, `url(data:font/woff2;base64,${btoa(bin)})`);
    }
    return out;
  } catch { return ''; }
}

// etiquetas do título (agulha, fio, tamanho, nível) tiradas das linhas "- …" da seção Materiais
const SPEC = [
  ['level', '⭐', /(n[ií]vel|dificuldade|level|difficulty|nivel|уровень|レベル|难度)/i],
  ['size', '📏', /(tamanho|medida|size|tama[ñn]o|размер|サイズ|尺寸|\d+\s*[x×]\s*\d+\s*cm)/i],
  ['hook', '🪝', /(agulha|hook|aguja|крючок|かぎ針|钩针|\d+([.,]\d+)?\s*mm\b)/i],
  ['yarn', '🧶', /(fio|linha|barbante|yarn|thread|hilo|lana|пряжа|糸|线)/i],
];
export function specs(text) {
  const out = {}; let inMat = false;
  for (const raw of String(text || '').split('\n')) {
    const l = raw.trim();
    if (l.startsWith('###')) { inMat = MAT.test(l.replace(/^#+\s*/, '').toLowerCase()); continue; }
    if (!inMat || !/^[-•]\s+/.test(l)) continue;
    const t = l.replace(/^[-•]\s+/, '').replace(/[.;]$/, '').trim(); if (!t) continue;
    const k = SPEC.find(([id, , re]) => !out[id] && re.test(t)); if (k) out[k[0]] = { ic: k[1], t: t.length > 42 ? t.slice(0, 40) + '…' : t };
  }
  return ['hook', 'yarn', 'size', 'level'].map(id => out[id]).filter(Boolean);
}

// todas as linhas "- " da seção Materiais, inteiras (para conferir com o estoque)
export function materials(text) {
  const out = []; let inMat = false;
  for (const raw of String(text || '').split('\n')) {
    const l = raw.trim();
    if (l.startsWith('###')) { inMat = MAT.test(l.replace(/^#+\s*/, '').toLowerCase()); continue; }
    if (inMat && /^[-•]\s+/.test(l)) { const t = l.replace(/^[-•]\s+/, '').replace(/[.;]$/, '').trim(); if (t) out.push(t); }
  }
  return out;
}

const ASM = /^(montagem|montaje|assembly|assemblage|сборка|組み立て|组装)/;
const MAT = /^(materiais|material|materials|materiales|materiaux|材料|материалы|材料・道具)\b/;
export const photoKey = (part, a) => `${norm(part)}|${a}`;

/* opts: { esc, link, style, scheme, font, cur (modo seguir), photos: key→[url], nota, glossary, timeHref } */
export function render(r, o) {
  const { esc } = o;
  const items = parse(r.text);
  const inline = s => esc(s)
    .replace(/(^|[\s[(])(?:v(\d{1,2})\s+)?(\d{1,2}:\d{2}(?::\d{2})?)(?=$|[\s\]),.;])/gi, (m, pre, v, t) => { const h = o.timeHref?.(t, +v || 1), tag = v ? `V${+v} ` : ''; return h ? `${pre}<a class="wtime" href="${esc(h)}" data-t="${t.split(':').reduce((a, n) => a * 60 + +n, 0)}"${v ? ` data-v="${+v}"` : ''} target="_blank" rel="noopener">▶ ${tag}${t}</a>` : `${pre}<span class="wtime">${tag}${t}</span>`; })
    .replace(/\[\s*R\s*(\d+)\s*\]/gi, (m, n) => `<a class="wref" data-r="${n}">R${n}</a>`)
    .replace(/\{([^{}]*)\}/g, '<em class="wnote">$1</em>')
    .replace(/!([^!\n]+)!/g, '<strong class="wwarn">$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<span class="wrep">*$1*</span>');
  let prev = 0, inMat = false, matOpen = false;
  const out = [], used = new Set();
  const closeMat = () => { if (!matOpen) return ''; matOpen = false; return '</ul></div>'; };
  const cur = o.cur;
  const ed = it => o.edit && it.l0 != null ? ` data-ed="${it.l0}:${it.l1}"` : '';
  const phImg = (u, id) => `<img class="wph" src="${u}"${id ? ` data-ph="${id}"` : ''} alt="" loading="lazy">`;
  // posição de cada grupo (partes independentes); sem isso, uma posição só para a receita toda
  const gv = it => cur == null ? { v: null, act: false } : o.gcur ? o.gcur(it.gs) : { v: cur, act: true };
  for (const it of items) {
    if (it.t === 'gap') { if (!inMat) out.push('<div class="wgap"></div>'); continue; }
    if (it.t !== 'text' && it.t !== 'gap' && inMat) { out.push(closeMat()); inMat = false; }
    if (it.t === 'color') { out.push(`<p class="wcolor"${ed(it)}><i style="background:${esc(it.hex || 'transparent')}"></i>${esc(it.name)}</p>`); continue; }
    if (it.t === 'part') {
      prev = 0; inMat = MAT.test(norm(it.title));
      if (inMat) { out.push(`<div class="wmat"><h3 class="wpart"${ed(it)}>${inline(it.title)}</h3><ul>`); matOpen = true; continue; }
      const g = gv(it), gc = g.v;
      const st = cur != null && it.m > 1 ? rstate(gc, { ps: it.ps, L: it.L, m: it.m, rel: 0, n: it.L }) : null;
      const copy = st && gc >= it.ps && gc < it.ps + it.L * it.m ? st.c + 1 : 0;
      out.push(`${closeMat()}<h3 class="wpart${cur != null && o.gcur && it.L ? (g.act ? ' gact' : ' gidle') : ''}"${ed(it)}${cur != null && it.m > 1 ? ` data-ps="${it.ps}" data-l="${it.L}" data-m="${it.m}"` : ''}${cur != null ? ` data-g="${it.gs}"` : ''}>${inline(it.title)}${it.mult > 1 ? ` <span class="wmult">${esc(tr('fazer'))} ${it.mult}</span>` : ''}${cur != null && it.m > 1 ? `<span class="fcopy">${copy ? `${copy}/${it.m}` : ''}</span>${it.m <= 20 ? `<span class="fdots">${partDots(gc, it.ps, it.L, it.m, g.act)}</span>` : ''}` : ''}</h3>`); continue;
    }
    if (it.t === 'asm') {
      const g = gv(it); let st = astate(g.v, it); if (!g.act && st === 'due') st = '';
      out.push(`${closeMat()}<div class="wasm${st ? ' ' + st : ''}"${ed(it)}${cur != null ? ` data-ps="${it.ps}" data-l="${it.L}" data-m="${it.m}" data-rel="${it.rel}" data-g="${it.gs}"` : ''}><span class="wasmi">🪡</span><p>${inline(it.text)}</p></div>`); continue;
    }
    if (it.t === 'text') {
      const li = it.line.match(/^\s*[-•*]\s+(.*)$/);
      if (inMat) { out.push(`<li${ed(it)}>${inline(li ? li[1] : it.line)}</li>`); continue; }
      out.push(li ? `<p class="wline wli"${ed(it)}>${inline(li[1])}</p>` : `<p class="wline"${ed(it)}>${inline(it.line)}</p>`); continue;
    }
    const auto = it.countN == null ? autoCount(it._all, prev, o.nota) : null;
    const count = it.count ? esc(it.count) : auto ? String(auto) : '';
    prev = it.countN ?? auto ?? 0;
    const range = it.n > 1 ? `${it.a}–${it.b}` : it.open ? `${it.a}…` : String(it.a);
    const g = gv(it), rs = rstate(g.v, it); if (!g.act && rs.s === 'cur') { rs.s = ''; rs.prog = ''; }
    const state = rs.s ? ' ' + rs.s : '';
    const prog = ` <span class="fprog">${rs.prog || ''}</span>`;
    used.add(photoKey(it.part, it.a));
    const pk = photoKey(it.part, it.a), ph = (o.photos?.[pk] || []).map((u, i) => phImg(u, o.phIds?.[pk]?.[i])).join('');
    out.push(`<div class="rd${cur != null ? ' frow' : ''}${state}"${ed(it)}${cur != null ? `${o.edit ? '' : ' data-act="wgo"'} data-g="${it.gs}" data-i="${it.i0}" data-a="${it.a}" data-n="${it.n}" data-ps="${it.ps}" data-l="${it.L}" data-m="${it.m}" data-rel="${it.rel}" data-w="${esc(it.word)}"` : ''}${cur != null && it.open ? ` data-open="${esc(photoKey(it.part, it.a))}" data-word="${esc(it.word)}" data-goal="${goalCm(it._all)}" data-est="${it.est || ''}"${it.cyc ? ` data-cyc="${it.cyc.join('-')}"` : ''}` : ''}${it.color?.hex ? ` style="--y:${esc(it.color.hex)}"` : ''} data-r="${it.a}" data-range="${range}">
      <div class="rh"><span class="rnum${range.length > 3 ? ' rng' : ''}">${range}</span><span class="rlab"><span class="rlt">${esc(lab(it.word, range))}</span>${it.open ? ` <span class="wopentag">${esc(tr('até a medida'))}</span>` : ''}${prog}</span></div>
      <div class="rb">${ph ? `<div class="wphs">${ph}</div>` : ''}${it.lines.map(x => `<p class="ln">${inline(x)}</p>`).join('')}${cur != null && it.n > 1 && it.n <= 40 ? `<div class="fdots rdots">${rowDots(g.v, it, g.act)}</div>` : ''}</div>
      <div class="rc">${count ? `<span class="cnt${it.count ? '' : ' auto'}"${it.count ? '' : ` title="${esc(tr('Contagem automática, confira'))}"`}>${it.count ? '' : '≈ '}${count}</span>` : ''}</div>${cur != null && it.open ? '<div class="wopen"></div>' : ''}
    </div>`);
  }
  out.push(closeMat());
  // fotos sem carreira (ou de carreira que saiu do texto) vão juntas no fim
  const rest = Object.entries(o.photos || {}).filter(([k]) => !used.has(k)).flatMap(([k, l]) => l.map((u, i) => [u, o.phIds?.[k]?.[i]]));
  if (rest.length) out.push(`<div class="wphgal"><h4>${esc(tr('Fotos'))}</h4><div>${rest.map(([u, id]) => phImg(u, id)).join('')}</div></div>`);
  // pontos usados nesta receita, com o significado
  let gl = '';
  if (o.glossary !== false) {
    const txt = ' ' + (r.text || '').replace(/\{[^{}]*\}/g, ' ') + ' ';
    const used = (G[o.nota] || G.us).filter(([a]) => new RegExp(`(^|[^\\wÀ-ú-])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s-]')}(?=$|[^\\wÀ-ú])`, 'i').test(txt));
    const seen = new Set(), list = used.filter(([a, m]) => !seen.has(m) && seen.add(m));
    if (list.length) gl = `<div class="wgl"><h4>${esc(tr('Pontos desta receita'))} (${o.nota === 'pt' ? 'PT' : o.nota.toUpperCase()})</h4>${list.map(([a, m]) => `<b>${esc(a)}</b><span>${esc(tr(m))}</span>`).join('')}</div>`;
  }
  let ct = '';
  if (o.colors !== false) {
    const rows = colorTable(items);
    if (rows.some(r => !r.part)) ct = `<div class="wct"><h4>${esc(tr('Cores'))}</h4>${rows.map(r => r.part ? `<p class="wctp">${esc(r.part)}</p>` : `<p><b>${esc(lab(r.word, r.a === r.b ? r.a : `${r.a}–${r.b}`))}</b><i style="background:${esc(r.hex || 'transparent')}"></i><span>${esc(r.name)}</span></p>`).join('')}</div>`;
  }
  return `<div class="wr s-${o.style} c-${o.scheme} f-${o.font}"><div translate="no">${gl}${ct}</div><div class="wbody" translate="no">${out.join('')}</div></div>`;
}

// linhas que o modo seguir percorre (faixas "Rnd 7-12" viram 6 carreiras)
export function steps(text) {
  const items = parse(text), out = [];
  const add = (it, c) => { const suf = it.m > 1 ? ` · ${it.part} ${c + 1}/${it.m}` : ''; for (let k = it.a; k <= it.b; k++) out.push({ label: lab(it.word, k) + suf, part: it.part, a: it.a, range: it.n > 1 ? `${it.a}–${it.b}` : '', word: it.word, k, c, suf, ...(it.open ? { open: photoKey(it.part, it.a) + (it.m > 1 ? `#${c}` : ''), cyc: it.cyc } : {}) }); };
  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    if (it.t === 'part') {
      const rounds = []; let j = k + 1; for (; j < items.length && items[j].t !== 'part'; j++) if (items[j].t === 'round') rounds.push(items[j]);
      for (let c = 0; c < it.m; c++) for (const r of rounds) add(r, c);
      k = j - 1; continue;
    }
    if (it.t === 'round') add(it, 0);
  }
  return out;
}

/* ---------- CSS (o mesmo no app e na página exportada) ---------- */
export const CSS = `
.wopentag{font-size:.75em;font-weight:800;padding:1px 8px;border-radius:99px;background:color-mix(in srgb,var(--acc,#f06e9c) 22%,transparent);margin-left:4px;white-space:nowrap}
.wr{--wh:var(--link,#b03a6a);--wn:var(--muted,#7a6a70);--ww:var(--link,#b03a6a);--wr1:color-mix(in srgb,var(--acc,#f4a6c2) 18%,transparent);--wf:color-mix(in srgb,var(--acc,#f4a6c2) 25%,transparent);--wbar:color-mix(in srgb,var(--ink,#333) 9%,transparent);--wpart:var(--ink,#333);--wpartbg:transparent;--wcard:var(--card,#fff);--wline:var(--line,#eee)}
.wr.c-vitral{--wh:light-dark(#c2417a,#f08bb4);--wn:light-dark(#7d45b5,#c9a4f0);--ww:light-dark(#c2417a,#f08bb4);--wr1:light-dark(#fff1e6,#3a2a1f);--wrc:light-dark(#c4560f,#ffad73);--wref:light-dark(#3b5bb5,#a9bdf5);--wrefbg:light-dark(#eef3ff,#25304d);--wbar:light-dark(#dcdcdc,#3a3a3a);--wpart:#fff;--wpartbg:light-dark(#c8551a,#a8460f)}
.wr.f-manuscrita .wbody{font-family:"Patrick Hand",cursive;font-size:1.12em}
.wr.f-arredondada .wbody{font-family:Comfortaa,system-ui,sans-serif;font-size:.95em}
.wr.f-legivel .wbody{font-family:"Atkinson Hyperlegible",system-ui,sans-serif}
.wr.f-classica .wbody{font-family:Lora,Georgia,serif}
.wr.f-maquina .wbody{font-family:ui-monospace,"SFMono-Regular",Menlo,Consolas,monospace;font-size:.93em}
.wr .wbody{line-height:1.55}
.wr p{margin:0}
.wr .wgap{height:6px}
.wr .wline{margin:2px 0 6px}
.wr .wnote{font-style:italic;color:var(--wn)}
.wr .wwarn{font-weight:800;color:var(--ww);text-transform:uppercase;letter-spacing:.02em}
.wr .wrep{color:var(--wrc,inherit);background:var(--wr1);border-radius:6px;padding:0 3px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.wr .wref{display:inline-block;font-size:.78em;font-weight:800;padding:0 6px;border-radius:999px;background:var(--wrefbg,var(--wf));color:var(--wref,var(--ink,#333));text-decoration:none;cursor:pointer}
.wr .wtime{display:inline-block;padding:0 7px;border-radius:999px;background:var(--wf);color:var(--wh);font-weight:700;font-size:.88em;text-decoration:none}
.wr .wcolor{display:flex;align-items:center;gap:6px;font-size:.88em;color:var(--wn);margin:8px 0 4px;font-weight:700}
.wr .wcolor i{width:13px;height:13px;border-radius:50%;border:1px solid rgb(0 0 0/.2)}
.wr .wpart{font-size:1.02em;margin:16px 0 8px;display:flex;align-items:center;gap:8px;color:var(--wpart);background:var(--wpartbg);border-radius:8px}
.wr.c-vitral .wpart{padding:6px 12px;justify-content:center;text-transform:uppercase;letter-spacing:.06em}
.wr.c-vitral .wpart .wmult{background:rgb(255 255 255/.92);color:#a8460f}
.wr.c-vitral .wpart .fcopy{background:rgb(255 255 255/.92);color:#a8460f}
.wr.c-vitral .wpart .fdots{justify-content:center}
.wr.c-vitral .wpart .fdots button{border-color:#fff;color:#fff}
.wr.c-vitral .wpart .fdots button.on{background:#fff;color:#a8460f}
.wr.c-vitral .wpart .fdots button.at{box-shadow:0 0 0 3px rgb(255 255 255/.45)}
.wr.c-app .wpart::after{content:"";flex:1;height:2px;background:var(--wline)}
.wr .wmult{font-size:.78em;font-weight:800;padding:1px 8px;border-radius:999px;background:var(--wf);color:var(--wh);text-transform:none;letter-spacing:0}
.wr .wgl{display:grid;grid-template-columns:auto 1fr auto 1fr;gap:2px 8px;background:var(--wcard);border-radius:14px;padding:10px 12px;margin:0 0 12px;font-size:.86em}
.wr .wgl h4{grid-column:1/-1;margin:0 0 4px;font-size:.8em;letter-spacing:.05em;text-transform:uppercase;color:var(--wn)}
.wr .wgl b{color:var(--wh)}
.wr .cnt{display:inline-block;font-size:.86em;font-weight:800;color:var(--wn);background:var(--wbar);border-radius:999px;padding:1px 9px;white-space:nowrap}
.wr .cnt.auto{background:transparent;border:1.5px dashed var(--wbar)}
.wr .wchk{font-size:.8em;font-weight:800;color:#c0392b;margin-left:4px}
.wr .wphs{float:right;display:flex;gap:4px;margin:0 0 4px 8px}
.wr .wph{width:58px;height:58px;object-fit:cover;border-radius:10px;cursor:zoom-in}
.wr .wphgal{margin-top:14px}
.wr .wphgal h4{margin:0 0 6px;font-size:.8em;letter-spacing:.05em;text-transform:uppercase;color:var(--wn)}
.wr .wphgal div{display:flex;flex-wrap:wrap;gap:6px}
.wr .wct{background:var(--wcard);border-radius:14px;padding:10px 12px;margin:0 0 12px;font-size:.86em;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:3px 12px}
.wr .wct h4{grid-column:1/-1;margin:0 0 4px;font-size:.8em;letter-spacing:.05em;text-transform:uppercase;color:var(--wn)}
.wr .wct p{display:flex;align-items:center;gap:6px;margin:0}
.wr .wct b{min-width:3.6em;color:var(--wh)}
.wr .wct i{width:13px;height:13px;border-radius:50%;border:1px solid rgb(0 0 0/.2);flex:none}
.wr .wct .wctp{grid-column:1/-1;font-weight:800;margin-top:4px;color:var(--wn)}
.wr .wmat{background:var(--wcard);border-radius:14px;padding:4px 12px 8px;margin:0 0 12px}
.wr .wmat .wpart{margin:8px 0 4px}
.wr .wmat ul{margin:0;padding-left:20px}
.wr .wmat li{margin:2px 0}
.wr .wli{padding-left:16px;position:relative}
.wr .wli::before{content:"•";position:absolute;left:4px;color:var(--wh)}
.wr .fcopy{margin-left:auto;font-size:.8em;font-weight:800;padding:1px 9px;border-radius:999px;background:var(--wf);color:var(--wh);text-transform:none;letter-spacing:0}
.wr .fcopy:empty{display:none}
.wr .wpart{flex-wrap:wrap}
.wr .fdots{flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 2px}
.wr .fdots button{font:inherit;font-style:normal;display:grid;place-items:center;width:34px;height:34px;padding:0;border-radius:50%;border:2px solid var(--wh);color:var(--wh);font-size:.8em;font-weight:800;background:transparent;cursor:pointer}
.wr .fdots button.on{background:var(--wh);color:#fff}
.wr .fdots button.at{box-shadow:0 0 0 3px var(--wf)}
.wr .rdots{margin-top:8px}
.wr .wpart.gidle .fcopy:not(:empty){opacity:.75}
.wr .rnum.rng{font-size:.6em;letter-spacing:-.03em}
.wr .rdots button{width:32px;height:32px;font-size:.72em}
.wr .wasm{display:flex;gap:8px;align-items:flex-start;margin:4px 0 10px;padding:8px 12px;border-radius:14px;border:2px dashed var(--wh);background:color-mix(in srgb,var(--wh) 7%,var(--wcard))}
.wr .wasm p{margin:0;font-weight:700}
.wr .wasmi{font-size:1.1em;line-height:1.4}
.wr .wasm.done{opacity:.45;border-style:solid;border-color:var(--wline)}
.wr .wasm.due{border-style:solid;box-shadow:0 0 0 3px color-mix(in srgb,var(--wh) 30%,transparent);animation:wasmp 1.6s ease-in-out 3}
@keyframes wasmp{50%{box-shadow:0 0 0 7px color-mix(in srgb,var(--wh) 15%,transparent)}}
.wr .fprog{font-size:.8em;font-weight:800;color:var(--wh)}
/* blocos */
.wr.s-blocos .rd{display:grid;grid-template-columns:36px 1fr;gap:2px 10px;background:var(--wcard);border-radius:14px;padding:10px 12px 10px 8px;margin-bottom:8px;border-left:6px solid var(--y,var(--wline))}
.wr.s-blocos .rh{grid-row:span 2}
.wr.s-blocos .rnum{width:32px;height:32px;border-radius:50%;background:var(--ink,#333);color:var(--bg,#fff);display:grid;place-items:center;font-weight:800;font-size:.8em;line-height:1;text-align:center}
.wr.s-blocos .rlab{display:none}
.wr.s-blocos .rd .fprog{display:block;font-size:.7em;text-align:center;margin-top:2px}
.wr.s-blocos .rc{grid-column:2}
.wr.s-blocos .rc:empty{display:none}
/* tabela */
.wr.s-tabela .wbody{border:1px solid var(--wbar);border-radius:10px;overflow:hidden;background:var(--wcard)}
.wr.s-tabela .wpart{margin:0;border-radius:0}
.wr.s-tabela .wgap,.wr.s-tabela .wcolor{margin:0;padding:4px 10px}
.wr.s-tabela .wline{padding:6px 10px;margin:0;font-style:italic}
.wr.s-tabela .rd{display:grid;grid-template-columns:1fr auto;border-top:1px solid var(--wbar);box-shadow:inset 5px 0 0 var(--y,transparent)}
.wr.s-tabela .rh{box-shadow:inset 5px 0 0 var(--y,transparent)}
.wr.s-tabela .rh{grid-column:1/-1;background:var(--wbar);padding:3px 10px;font-weight:800;font-size:.85em;text-transform:uppercase;letter-spacing:.04em}
.wr.s-tabela .rnum{display:none}
.wr.s-tabela .rb{padding:7px 10px}
.wr.s-tabela .rc{padding:7px 10px;border-left:1px solid var(--wbar);text-align:right;min-width:4.5em;display:flex;flex-direction:column;align-items:flex-end;justify-content:center}
.wr.s-tabela .cnt{background:none;padding:0;border:0;white-space:normal;color:inherit;font-weight:700}
.wr.s-tabela .cnt.auto{color:var(--wn)}
/* lista */
.wr.s-lista .rd{display:grid;grid-template-columns:auto 1fr auto;gap:8px;padding:5px 8px;border-bottom:1px solid var(--wline);border-left:4px solid var(--y,transparent);align-items:baseline}
.wr.s-lista .rnum{display:none}
.wr.s-lista .rlab{font-weight:800;color:var(--wh);white-space:nowrap}
.wr.s-lista .cnt{background:none;border:0;padding:0}
/* modo seguir */
.wr .frow{cursor:pointer;transition:opacity .2s,box-shadow .2s}
.wr .frow.done{opacity:.45}
.wr .frow.done .rnum{position:relative;overflow:visible}
.wr .frow.done .rnum::after{content:'✓';position:absolute;right:-5px;bottom:-5px;width:17px;height:17px;border-radius:50%;background:var(--wh,#c2185b);color:#fff;font-size:10px;font-weight:900;display:grid;place-items:center;letter-spacing:0;box-shadow:0 0 0 2px var(--bg,#fff)}
.wr .frow.cur{box-shadow:0 0 0 3px var(--wh) inset;opacity:1}
.wr.s-blocos .frow.cur{background:color-mix(in srgb,var(--wh) 10%,var(--wcard))}
.wr.s-lista .frow.cur,.wr.s-tabela .frow.cur{background:color-mix(in srgb,var(--wh) 12%,transparent)}
`;
