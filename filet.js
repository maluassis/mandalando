/* Crochê filé: desenhar numa grade e o app escreve as carreiras ("3 abertos, 25 cheios, 3 abertos").
   O desenho fica guardado na receita (r.filets) e pode ser aberto de novo para mudar.
   Cada quadradinho: 0 aberto · 1 cheio · 2/3 laçada (início/fim, ocupa 2) · 4/5 barra (início/fim, ocupa 2).
   A grade é guardada de cima para baixo; a 1ª carreira trabalhada é a de baixo. */
import { tr } from './i18n.js';
import * as WR from './wrender.js';

const KIND = { 0: 'o', 1: 'f', 2: 'l', 3: 'l', 4: 'b', 5: 'b' };
const START = { l: '2', b: '4' }, END = { l: '3', b: '5' };
const WORDS = {
  pt: { o: ['aberto', 'abertos'], f: ['cheio', 'cheios'], l: ['laçada', 'laçadas'], b: ['barra', 'barras'], ch: 'corr' },
  us: { o: ['open', 'open'], f: ['filled', 'filled'], l: ['lacet', 'lacets'], b: ['bar', 'bars'], ch: 'ch' },
  uk: { o: ['open', 'open'], f: ['filled', 'filled'], l: ['lacet', 'lacets'], b: ['bar', 'bars'], ch: 'ch' },
};

// carreiras na ordem de trabalho: [{ label, text }]
export function filetRows(f, o = {}) {
  const nota = WORDS[o.nota] ? o.nota : 'pt', Wd = WORDS[nota], L = o.label || 'C';
  const w = f.w, h = f.h, c = f.c, start = Math.max(1, +f.start || 1), chain = f.chain !== false;
  const row = y => c.slice(y * w, y * w + w);
  const runs = (s) => {
    const out = [];
    for (let x = 0; x < s.length;) {
      const k = KIND[s[x]] || 'o'; let cells = 0;
      while (x < s.length && (KIND[s[x]] || 'o') === k) { cells++; x++; }
      const n = k === 'l' || k === 'b' ? Math.ceil(cells / 2) : cells;
      out.push(`${n} ${Wd[k][n === 1 ? 0 : 1]}`);
    }
    return out.join(', ');
  };
  const rows = [];
  let num = start;
  if (chain) {
    const first = row(h - 1), fromRight = f.dir !== 'l';
    const firstCell = fromRight ? first[w - 1] : first[0];
    const open = KIND[firstCell] !== 'f';
    const n = 3 * w + (open ? 5 : 3);
    rows.push({ a: num, b: num, text: nota === 'pt' ? `${n} corr (3 por quadrado + ${open ? 5 : 3})` : `ch ${n} (3 per square + ${open ? 5 : 3})` });
    num++;
  }
  for (let k = 0; k < h; k++) {
    const y = h - 1 - k, fromRight = (f.dir !== 'l') === (k % 2 === 0);
    const s = fromRight ? [...row(y)].reverse().map(ch => ch === '2' ? '3' : ch === '3' ? '2' : ch === '4' ? '5' : ch === '5' ? '4' : ch).join('') : row(y);
    let text = runs(s);
    if (k === 0 && chain) { const open = KIND[s[0]] !== 'f'; text += nota === 'pt' ? ` (1º pa na ${open ? 8 : 4}ª corr da agulha)` : ` (1st ${nota === 'uk' ? 'tr' : 'dc'} in ${open ? 8 : 4}th ch from hook)`; }
    const prev = rows[rows.length - 1];
    if (prev && k > 0 && prev.text === text && !(k === 1 && chain)) prev.b = num; else rows.push({ a: num, b: num, text });
    num++;
  }
  return rows.map(r => ({ label: r.a === r.b ? WR.lab(L, r.a) : `${WR.lab(L, r.a)}-${r.b}`, text: r.text }));
}
export function rowText(f, k, o = {}) {
  const Wd = WORDS[o.nota] || WORDS.pt, w = f.w, y = f.h - 1 - k, fromRight = (f.dir !== 'l') === (k % 2 === 0);
  let s = f.c.slice(y * w, y * w + w); if (fromRight) s = [...s].reverse().join('');
  const out = [];
  for (let x = 0; x < s.length;) {
    const kd = KIND[s[x]] || 'o'; let cells = 0;
    while (x < s.length && (KIND[s[x]] || 'o') === kd) { cells++; x++; }
    const n = kd === 'l' || kd === 'b' ? Math.ceil(cells / 2) : cells;
    out.push(`${n} ${Wd[kd][n === 1 ? 0 : 1]}`);
  }
  return out.join(', ');
}
// reescreve as carreiras originais da receita: troca só as contagens e guarda comentários e tempos do vídeo
export function rewriteSrc(text, f, o = {}) {
  const lines = String(text || '').split('\n'), src = f.src;
  const idx = []; let from = 0;
  for (const l of src.lines) { let i = from; while (i < lines.length && lines[i].trim() !== l) i++; if (i >= lines.length) return null; idx.push(i); from = i + 1; }
  const info = src.lines.map(l => {
    const m = l.match(WR.LABEL), body = l.slice(m[0].length);
    const cut = body.search(/\s*(\([^)]*[A-Za-zÀ-ú?][^)]*\)|\[|\{)/);
    return { word: m[2], sep: m[5] || ': ', a: +m[3], b: Math.max(+m[3], +(m[4] || m[3])), extra: cut < 0 ? '' : body.slice(cut).trim(), indent: m[1] || '' };
  });
  const off = +f.srcOff || 0, start = Math.max(1, +f.start || 1), word = info[0].word;
  // cada carreira da grade: número novo e a linha original de onde veio (ou nova)
  const rows = [];
  for (let k = 0; k < f.h; k++) {
    const orig = start + k - off, j = info.findIndex(x => orig >= x.a && orig <= x.b);
    rows.push({ num: start + k, j, text: rowText(f, k, o) });
  }
  const out = [];
  for (let i = 0; i < rows.length;) {
    let z = i; while (z + 1 < rows.length && rows[z + 1].j === rows[i].j && rows[z + 1].text === rows[i].text) z++;
    const x = info[rows[i].j], first = rows[i].j >= 0 && !out.some(o2 => o2.j === rows[i].j);
    const lab = rows[i].num === rows[z].num ? WR.lab(word, rows[i].num) : `${WR.lab(word, rows[i].num)}-${rows[z].num}`;
    out.push({ j: rows[i].j, line: `${x?.indent || ''}${lab}${x ? x.sep : ': '}${rows[i].text}${first && x.extra ? ' ' + x.extra : ''}` });
    i = z + 1;
  }
  // as linhas entre as carreiras (notas, cores…) ficam onde estavam
  const between = idx.slice(0, -1).map((i, q) => lines.slice(i + 1, idx[q + 1]));
  const firstOrig = out.findIndex(o2 => o2.j >= 0);
  const res = out.filter((o2, q) => o2.j < 0 && (firstOrig < 0 || q < firstOrig)).map(o2 => o2.line);
  for (let j = 0; j < info.length; j++) { res.push(...out.filter(o2 => o2.j === j).map(o2 => o2.line)); if (j < between.length) res.push(...between[j]); }
  res.push(...out.filter((o2, q) => o2.j < 0 && firstOrig >= 0 && q > firstOrig).map(o2 => o2.line));
  const newLines = out.map(o2 => o2.line.trim());
  return { text: [...lines.slice(0, idx[0]), ...res, ...lines.slice(idx[idx.length - 1] + 1)].join('\n'), lines: newLines };
}
export function filetText(f, o = {}) {
  const nota = WORDS[o.nota] ? o.nota : 'pt', used = new Set([...f.c].map(ch => KIND[ch]));
  const pt = nota === 'pt', dc = nota === 'uk' ? 'tr' : 'dc', sc = nota === 'uk' ? 'dc' : 'sc';
  const leg = pt
    ? ['aberto = 2 corr, pule 2, 1 pa', 'cheio = 3 pa', used.has('l') && 'laçada (2 quadrados) = 3 corr, 1 pb, 3 corr, 1 pa', used.has('b') && 'barra (2 quadrados) = 5 corr, 1 pa']
    : [`open = ch 2, skip 2, 1 ${dc}`, `filled = 3 ${dc}`, used.has('l') && `lacet (2 squares) = ch 3, 1 ${sc}, ch 3, 1 ${dc}`, used.has('b') && `bar (2 squares) = ch 5, 1 ${dc}`];
  const sym = Array.from({ length: f.h }, (_, y) => f.c.slice(y * f.w, y * f.w + f.w)).every(s => [...s].map(ch => KIND[ch]).join('') === [...s].reverse().map(ch => KIND[ch]).join(''));
  const lines = [`{${pt ? 'Filé' : 'Filet'}: ${leg.filter(Boolean).join(' · ')}. ${pt ? 'Cada carreira começa com 3 corr (vale o 1º pa) se o 1º quadrado for cheio, ou 5 corr se for aberto.' : `Each row starts with ch 3 (counts as 1st ${dc}) if the 1st square is filled, or ch 5 if it is open.`}${sym ? '' : pt ? ` Leia na ordem em que você trabalha: a 1ª carreira do desenho começa pela ${f.dir === 'l' ? 'esquerda' : 'direita'}.` : ` Read in working order: the 1st row of the chart starts at the ${f.dir === 'l' ? 'left' : 'right'}.`}}`];
  for (const r of filetRows(f, o)) lines.push(`${r.label}: ${r.text}`);
  return lines.join('\n');
}

/* ---------- ler carreiras já escritas ("3 abertos, 25 cheios") ---------- */
const RUNK = [[/^(abertos?|vazios?|open|spaces?|meshe?s?)$/i, 'o'], [/^(cheios?|fechados?|preenchidos?|filled|blocks?|solids?)$/i, 'f'], [/^(la[çc]adas?|lacets?)$/i, 'l'], [/^(barras?|bars?)$/i, 'b']];
const kindOf = w => RUNK.find(([re]) => re.test(w))?.[1];
export function runsOf(body) {
  // tira notas {…}, tempos [v1 02:03] e comentários entre parênteses (fica "(31)")
  let t = body.replace(/\{[^}]*\}/g, ' ').replace(/\[[^\]]*\]/g, ' ').replace(/\(([^)]*[A-Za-zÀ-ú?][^)]*)\)/g, ' ');
  const out = [];
  const re = /(\d+)\s*(?:quadrados?\s+|squares?\s+)?([A-Za-zÀ-ú]+)|(?:quadrados?\s+|squares?\s+)?([A-Za-zÀ-ú]+)\s*\((\d+)\)/g;
  let m, used = 0, end = 0;
  while ((m = re.exec(t))) {
    const w = m[2] || m[3], n = +(m[1] || m[4]), k = kindOf(w);
    if (!k) continue;
    used += m[0].length;
    // correntinhas no meio (ex.: a ponte da cava) separam blocos do mesmo tipo: são partes diferentes da carreira
    const gap = /\bcorr/i.test(t.slice(end, m.index)); end = m.index + m[0].length;
    if (out.length && out[out.length - 1][0] === k && !gap) out[out.length - 1][1] += n; else out.push([k, n]);
  }
  return out;
}
const cellsOf = runs => runs.reduce((s, [k, n]) => s + (k === 'l' || k === 'b' ? 2 * n : n), 0);
// blocos de carreiras de filé por parte da receita
export function parseFilet(text) {
  const blocks = []; let part = '', cur = null;
  for (const line of String(text || '').split('\n')) {
    const p = line.match(/^\s*#{1,3}\s*(.+)$/);
    if (p) { part = p[1].replace(/\(\s*(fazer|make)[^)]*\)/i, '').trim(); cur = null; continue; }
    const m = line.match(WR.LABEL); if (!m) continue;
    const runs = runsOf(line.slice(m[0].length));
    if (!runs.length) continue;
    const a = +m[3], b = Math.max(a, +(m[4] || m[3]));
    if (!cur) { cur = { part, rows: [] }; blocks.push(cur); }
    cur.rows.push({ a, b, runs, n: cellsOf(runs), line: line.trim() });
  }
  for (const B of blocks) {
    const cnt = {}; for (const r of B.rows) cnt[r.n] = (cnt[r.n] || 0) + (r.b - r.a + 1);
    B.w = +Object.entries(cnt).sort((x, y) => y[1] - x[1] || y[0] - x[0])[0][0];
  }
  return blocks.filter(B => B.rows.reduce((s, r) => s + r.b - r.a + 1, 0) >= 2 && B.w >= 2);
}
// grade (de cima para baixo) a partir de um bloco; dir: lado em que começa a 1ª carreira
export function blockGrid(B, dir = 'r') {
  const w = B.w, lines = [], info = [];
  let k = 0;
  for (const r of B.rows) for (let n = r.a; n <= r.b; n++, k++) {
    let s = '';
    for (const [kd, q] of r.runs) for (let i = 0; i < q; i++) s += kd === 'o' ? '0' : kd === 'f' ? '1' : kd === 'l' ? '23' : '45';
    const fromRight = (dir !== 'l') === (k % 2 === 0);
    if (fromRight) s = [...s].reverse().map(ch => ({ 2: '3', 3: '2', 4: '5', 5: '4' })[ch] || ch).join('');
    const fix = s.length > w ? s.slice(fromRight ? s.length - w : 0, fromRight ? s.length : w) : fromRight ? '0'.repeat(w - s.length) + s : s + '0'.repeat(w - s.length);
    lines.push(fix); info.push({ num: n, row: r, len: s.length });
  }
  return { w, h: lines.length, c: lines.reverse().join(''), info: info.reverse() };
}
// o que parece errado: número de quadrados diferente e carreira fora da simetria
export function filetIssues(B, G) {
  const out = [], KINDS = s => [...s].map(ch => KIND[ch]).join('');
  for (const r of B.rows) if (r.n !== B.w) out.push({ row: r, t: 'n' });
  const sym = G.info.map((x, y) => { const s = G.c.slice(y * G.w, y * G.w + G.w); return KINDS(s) === KINDS([...s].reverse().join('')); });
  const nsym = sym.filter(Boolean).length;
  if (nsym >= sym.length * 0.75 && nsym < sym.length) {
    const seen = new Set();
    G.info.forEach((x, y) => { if (!sym[y] && x.row.n === B.w && !seen.has(x.row)) { seen.add(x.row); out.push({ row: x.row, t: 's' }); } });
  }
  return out.sort((x, y) => x.row.a - y.row.a);
}

/* ---------- foto e letras ---------- */
// reduz uma imagem (ou canvas) para bw × bh tons de cinza (0 escuro … 255 claro), em passos para não serrilhar
export function grayOf(img, bw, bh) {
  let cw = img.width || img.naturalWidth, ch = img.height || img.naturalHeight, src = img;
  while (cw / 2 > bw * 2 && ch / 2 > bh * 2) {
    const c = document.createElement('canvas'); c.width = Math.ceil(cw / 2); c.height = Math.ceil(ch / 2);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); src = c; cw = c.width; ch = c.height;
  }
  const c = document.createElement('canvas'); c.width = bw; c.height = bh;
  const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, bw, bh); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, bw, bh);
  const d = g.getImageData(0, 0, bw, bh).data, out = new Uint8Array(bw * bh);
  for (let i = 0; i < out.length; i++) { const a = d[i * 4 + 3] / 255; out[i] = Math.round((0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) * a + 255 * (1 - a)); }
  return out;
}
// limiar automático (Otsu): separa claro e escuro
export function autoThr(gray) {
  const hist = new Array(256).fill(0); for (const v of gray) hist[v]++;
  const n = gray.length; let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, thr = 128;
  for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; thr = t; } }
  return thr;
}
export function toBits(gray, bw, bh, thr, inv, clean) {
  const b = new Uint8Array(bw * bh); for (let i = 0; i < b.length; i++) b[i] = (gray[i] < thr) !== !!inv ? 1 : 0;
  if (clean) { // quadradinho sozinho (sem vizinho igual) vira o que está em volta
    const o = b.slice();
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const v = o[y * bw + x]; let same = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < bw && Y < bh && o[Y * bw + X] === v) same++; } if (!same) b[y * bw + x] = 1 - v; }
  }
  return { w: bw, h: bh, b };
}
// texto → quadradinhos; altura = altura de uma letra maiúscula, em quadrados
export function textBits(text, { height = 9, font = 'sans-serif', weight = 'bold', gap = 1, lineGap = 2 } = {}) {
  const S = 10, lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean), bms = [];
  for (const line of lines) {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    const base = 100; g.font = `${weight} ${base}px ${font}`;
    const capH = g.measureText('H').actualBoundingBoxAscent || base * 0.7, size = base * height * S / capH;
    g.font = `${weight} ${size}px ${font}`;
    const chars = [...line], widths = chars.map(ch => g.measureText(ch).width);
    const W = Math.ceil(widths.reduce((a, b) => a + b, 0) + gap * S * chars.length + size), H = Math.ceil(size * 2);
    c.width = W; c.height = H; g.font = `${weight} ${size}px ${font}`; g.fillStyle = '#000'; g.textBaseline = 'alphabetic';
    let x = size * 0.2; const y = Math.round(size * 1.3);
    chars.forEach((ch, i) => { g.fillText(ch, x, y); x += widths[i] + gap * S; });
    const d = g.getImageData(0, 0, W, H).data;
    let x0 = W, x1 = -1, y0 = H, y1 = -1;
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (d[(yy * W + xx) * 4 + 3] > 100) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    if (x1 < 0) continue;
    // a grade começa na altura da linha de base, para as letras ficarem alinhadas
    const top = y - Math.ceil((y - y0) / S) * S, bw = Math.ceil((x1 - x0 + 1) / S), bh = Math.ceil((y1 + 1 - top) / S), b = new Uint8Array(bw * bh);
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
      let on = 0; for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) { const X = x0 + bx * S + xx, Y = top + by * S + yy; if (X < W && Y < H && d[(Y * W + X) * 4 + 3] > 100) on++; }
      b[by * bw + bx] = on >= S * S * 0.42 ? 1 : 0;
    }
    bms.push({ w: bw, h: bh, b });
  }
  if (!bms.length) return null;
  const w = Math.max(...bms.map(m => m.w)), h = bms.reduce((s, m) => s + m.h, 0) + lineGap * (bms.length - 1), b = new Uint8Array(w * h);
  let oy = 0;
  for (const m of bms) { const ox = Math.floor((w - m.w) / 2); for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) b[(oy + y) * w + ox + x] = m.b[y * m.w + x]; oy += m.h + lineGap; }
  return { w, h, b };
}

export function createFilet(api) {
  const { save, esc, toast, openDlg, go, uid, $, prefs, setPref, recipe, ask, notation, labelWord } = api;
  const designs = r => r?.filets || [];
  const linked = (r, f) => !!(f.src?.lines?.length && rewriteSrc(r?.text, f, { nota: notation() }));
  const find = (rid, fid) => designs(recipe(rid)).find(f => f.id === fid);
  const sw = () => +prefs().filSw || 0, sh = () => +prefs().filSh || 0;
  const cm = (n, per) => per ? Math.round(n / per * 100) / 10 : 0;
  const fmt = n => String(n).replace('.', ',');
  const sizeHint = f => { const a = cm(f.w, sw()), b = cm(f.h, sh()); return `${f.w} × ${f.h} ${tr('quadrados')}${a && b ? ` · ≈ ${fmt(a)} × ${fmt(b)} cm` : ''}`; };

  async function put(rid, f) {
    const r = recipe(rid); if (!r) return;
    const L = designs(r); const i = L.findIndex(x => x.id === f.id);
    await save('recipes', { ...r, filets: i < 0 ? [...L, f] : L.map(x => x.id === f.id ? f : x) });
  }
  // próxima carreira depois do ponto em que a pessoa estava escrevendo
  function nextNum(text, pos) {
    let n = 0;
    for (const l of String(text || '').slice(0, pos).split('\n')) { if (/^\s*#/.test(l)) n = 0; const m = l.match(WR.LABEL); if (m) n = +(m[4] || m[3]); }
    return n + 1;
  }
  const posOf = rid => { const v = sessionStorage.getItem('filpos:' + rid); return v == null ? null : +v; };

  /* ---------- tamanho: grade, amostra e calculadora ---------- */
  function sizeDlg(rid, f, onOk) {
    const isNew = !f;
    openDlg(`<form class="dform fsz"><h2>▦ ${esc(tr(isNew ? 'Novo desenho em filé' : 'Tamanho do desenho'))}</h2>
      ${isNew ? `<label class="f">${esc(tr('Nome'))}<input name="name" value="${esc(tr('Desenho') + ' ' + (designs(recipe(rid)).length + 1))}"></label>` : ''}
      <div class="frow2"><label class="f">${esc(tr('Largura (quadrados)'))}<input name="w" type="number" min="2" max="200" inputmode="numeric" value="${f?.w || 31}" required></label>
        <label class="f">${esc(tr('Altura (carreiras)'))}<input name="h" type="number" min="1" max="300" inputmode="numeric" value="${f?.h || 40}" required></label></div>
      <fieldset class="fcalc"><legend>📏 ${esc(tr('Amostra e medidas'))}</legend>
        <div class="frow2"><label class="f">${esc(tr('Quadrados em 10 cm'))}<input name="sw" type="number" step="0.5" min="0" inputmode="decimal" value="${sw() || ''}" placeholder="13"></label>
          <label class="f">${esc(tr('Carreiras em 10 cm'))}<input name="sh" type="number" step="0.5" min="0" inputmode="decimal" value="${sh() || ''}" placeholder="12"></label></div>
        <div class="frow2"><label class="f">${esc(tr('Largura que quero (cm)'))}<input name="cw" type="number" step="0.5" min="0" inputmode="decimal"></label>
          <label class="f">${esc(tr('Altura que quero (cm)'))}<input name="ch" type="number" step="0.5" min="0" inputmode="decimal"></label></div>
        <p class="hint" id="fcalcout"></p></fieldset>
      ${isNew ? '' : `<div class="frow2"><label class="f">${esc(tr('Mudar a largura'))}<select name="sx"><option value="c">${esc(tr('nos dois lados'))}</option><option value="r">${esc(tr('só à direita'))}</option><option value="l">${esc(tr('só à esquerda'))}</option></select></label>
        <label class="f">${esc(tr('Mudar a altura'))}<select name="sy"><option value="t">${esc(tr('no fim (em cima)'))}</option><option value="b">${esc(tr('no começo (embaixo)'))}</option></select></label></div>`}
      <div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button class="btn primary">${esc(tr(isNew ? 'Começar a desenhar' : 'Pronto'))}</button></div></form>`,
    async (fd) => {
      const w = Math.min(200, Math.max(2, +fd.get('w') || 0)), h = Math.min(300, Math.max(1, +fd.get('h') || 0));
      const a = +String(fd.get('sw')).replace(',', '.') || 0, b = +String(fd.get('sh')).replace(',', '.') || 0;
      if (a !== sw()) await setPref('filSw', a); if (b !== sh()) await setPref('filSh', b);
      await onOk({ w, h, name: String(fd.get('name') || '').trim(), sx: fd.get('sx') || 'c', sy: fd.get('sy') || 't' });
    });
    const F = $('.fsz'), out = $('#fcalcout');
    const calc = () => {
      const a = +F.sw.value || 0, b = +F.sh.value || 0, cw = +F.cw.value || 0, ch = +F.ch.value || 0, w = +F.w.value || 0, h = +F.h.value || 0;
      const bits = [];
      if (a && w) bits.push(`${tr('Largura')}: ${w} ${tr('quadrados')} ≈ ${fmt(cm(w, a))} cm`);
      if (b && h) bits.push(`${tr('Altura')}: ${h} ${tr('carreiras')} ≈ ${fmt(cm(h, b))} cm`);
      const nw = a && cw ? Math.round(cw * a / 10) : 0, nh = b && ch ? Math.round(ch * b / 10) : 0;
      out.innerHTML = esc(bits.join(' · ')) + (nw || nh ? `<br><button type="button" class="chip small" id="fuse">${esc(tr('Usar'))} ${nw ? `${nw} ${esc(tr('quadrados'))}` : ''}${nw && nh ? ' × ' : ''}${nh ? `${nh} ${esc(tr('carreiras'))}` : ''}</button>` : '') + (!a && !b ? esc(tr('Com a amostra, o app mostra o tamanho em cm e calcula quantos quadrados cabem na medida que você quer.')) : '');
      const u = $('#fuse'); if (u) u.onclick = () => { if (nw) F.w.value = nw; if (nh) F.h.value = nh; F.cw.value = ''; F.ch.value = ''; calc(); };
    };
    F.addEventListener('input', calc); calc();
  }

  /* ---------- conferir uma receita escrita ---------- */
  const hasFilet = r => r?.written && parseFilet(r.text).length > 0;
  function check(rid) {
    const r = recipe(rid), blocks = parseFilet(r?.text);
    if (!blocks.length) return toast(tr('Não achei carreiras de filé nesta receita (ex.: “3 abertos, 25 cheios”).'));
    let dir = prefs().filDir === 'l' ? 'l' : 'r', flip = !!prefs().filFlip;
    const L = labelWord();
    const paint = () => {
      const box = $('#fchk'); if (!box) return;
      box.innerHTML = blocks.map((B, i) => {
        const G = blockGrid(B, dir), iss = filetIssues(B, G);
        const lab = row => row.a === row.b ? WR.lab(L, row.a) : `${WR.lab(L, row.a)}-${row.b}`;
        return `<div class="fcblock" data-i="${i}"><h3>${esc(B.part || tr('Receita'))} <small>${G.w} × ${G.h} ${esc(tr('quadrados'))}</small></h3>
          <canvas class="fccv" data-i="${i}"></canvas><p class="hint fcline" data-i="${i}">${esc(tr('Toque numa carreira do desenho para ver o texto dela.'))}</p>
          ${iss.length ? `<ul class="fciss">${iss.map(x => `<li>⚠️ <b>${esc(lab(x.row))}</b>: ${x.t === 'n' ? esc(tr('tem {a} quadrados; as outras têm {b}.').replace('{a}', x.row.n).replace('{b}', B.w)) : esc(tr('não é simétrica, e quase todas as outras são. Confira se é de propósito.'))}<br><small translate="no">${esc(x.row.line)}</small></li>`).join('')}</ul>` : `<p class="fcok">✓ ${esc(tr('Todas as carreiras têm {b} quadrados.').replace('{b}', B.w))}</p>`}
          <button type="button" class="btn small" data-fopen="${i}" data-close>▦ ${esc(tr('Abrir como desenho'))}</button></div>`;
      }).join('');
      blocks.forEach((B, i) => {
        const G = blockGrid(B, dir), iss = filetIssues(B, G), bad = new Set(iss.map(x => x.row));
        const cv = box.querySelector(`.fccv[data-i="${i}"]`), cs = Math.max(4, Math.min(14, Math.floor((box.clientWidth - 8) / G.w))), dpr = devicePixelRatio || 1, col = colors();
        cv.width = (G.w * cs + 8) * dpr; cv.height = G.h * cs * dpr; cv.style.width = (G.w * cs + 8) + 'px'; cv.style.height = G.h * cs + 'px';
        const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const Y = y => flip ? G.h - 1 - y : y;
        for (let yy = 0; yy < G.h; yy++) {
          const y = Y(yy);
          if (bad.has(G.info[y].row)) { g.fillStyle = '#e0443e'; g.fillRect(0, yy * cs, 5, cs); }
          for (let x = 0; x < G.w; x++) { const ch = G.c[y * G.w + x]; g.fillStyle = ch === '1' ? col.fill : ch === '0' ? col.open : col.acc; g.fillRect(8 + x * cs, yy * cs, cs - (cs > 5 ? 1 : 0), cs - (cs > 5 ? 1 : 0)); }
        }
        g.strokeStyle = col.soft; g.strokeRect(8.5, .5, G.w * cs - 1, G.h * cs - 1);
        cv.onclick = e => { const b = cv.getBoundingClientRect(), y = Math.floor((e.clientY - b.top) / cs); const x = G.info[Y(y)]; if (!x) return; box.querySelector(`.fcline[data-i="${i}"]`).textContent = `${WR.lab(L, x.num)} · ${x.row.line}`; };
      });
    };
    openDlg(`<div class="dform fcheck"><h2>🔍 ${esc(tr('Conferir o filé'))}</h2>
      <p class="hint">${esc(tr('O app desenhou a grade a partir das carreiras escritas. Confira se o desenho ficou certo.'))}</p>
      <label class="fcdir">${esc(tr('A 1ª carreira do desenho começa pela'))} <select id="fcdir"><option value="r"${dir === 'r' ? ' selected' : ''}>${esc(tr('direita'))}</option><option value="l"${dir === 'l' ? ' selected' : ''}>${esc(tr('esquerda'))}</option></select></label>
      <label class="chk fcdir"><input type="checkbox" id="fcflip"${flip ? ' checked' : ''}> ${esc(tr('Ver de cabeça para baixo (peça feita de cima para baixo)'))}</label>
      <div id="fchk"></div><div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Fechar'))}</button></div></div>`);
    $('#fcdir').onchange = e => { dir = e.target.value; setPref('filDir', dir); paint(); };
    $('#fcflip').onchange = e => { flip = e.target.checked; setPref('filFlip', flip); paint(); };
    $('#fchk').addEventListener('click', async e => {
      const b = e.target.closest('[data-fopen]'); if (!b) return;
      const B = blocks[+b.dataset.fopen], G = blockGrid(B, dir);
      const f = { id: uid(), name: B.part || tr('Desenho'), w: G.w, h: G.h, c: G.c, dir, start: B.rows[0].a, chain: false, src: { lines: B.rows.map(r => r.line) }, srcOff: 0, createdAt: Date.now() };
      await put(rid, f); go(`#file-${rid}-${f.id}`);
    });
    requestAnimationFrame(paint);
  }

  // escolher o desenho (vem do editor da receita)
  function pick(rid) {
    const L = designs(recipe(rid));
    const create = () => sizeDlg(rid, null, async ({ w, h, name }) => {
      const r = recipe(rid), pos = posOf(rid) ?? (r.text || '').length;
      const start = nextNum(r.text, pos);
      const f = { id: uid(), name: name || tr('Desenho'), w, h, c: '0'.repeat(w * h), dir: 'r', start, chain: start === 1, createdAt: Date.now() };
      await put(rid, f); go(`#file-${rid}-${f.id}`);
    });
    if (!L.length && !hasFilet(recipe(rid))) return create();
    openDlg(`<div class="dform"><h2>▦ ${esc(tr('Desenhos em filé'))}</h2>${hasFilet(recipe(rid)) ? `<button type="button" class="btn fchkbtn" id="fchkb">🔍 ${esc(tr('Conferir o filé desta receita'))}</button>` : ''}<div class="flist">${L.map(f => `<a class="fitem" href="#file-${rid}-${f.id}" data-close><canvas class="fthumb" data-fid="${f.id}" width="${f.w}" height="${f.h}"></canvas><span><b>${esc(f.name)}</b><small>${esc(sizeHint(f))}</small></span></a>`).join('')}</div>
      <div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button type="button" class="btn primary" id="fnew">+ ${esc(tr('Novo desenho'))}</button></div></div>`);
    for (const cv of document.querySelectorAll('.fthumb')) thumb(cv, L.find(f => f.id === cv.dataset.fid));
    $('#fnew').onclick = create;
    const cb = $('#fchkb'); if (cb) cb.onclick = () => check(rid);
  }
  function thumb(cv, f) {
    const g = cv.getContext('2d'), col = colors(); g.fillStyle = col.open; g.fillRect(0, 0, f.w, f.h);
    for (let i = 0; i < f.c.length; i++) { const k = KIND[f.c[i]]; if (k === 'o') continue; g.fillStyle = k === 'f' ? col.fill : col.acc; g.fillRect(i % f.w, Math.floor(i / f.w), 1, 1); }
  }
  let colCache = null;
  function colors() {
    if (colCache && colCache.t === document.documentElement.className + matchMedia('(prefers-color-scheme: dark)').matches) return colCache;
    const d = document.createElement('div'); document.body.append(d);
    const get = v => { d.style.color = `var(${v})`; return getComputedStyle(d).color; };
    colCache = { t: document.documentElement.className + matchMedia('(prefers-color-scheme: dark)').matches, fill: get('--ink'), open: get('--card'), line: get('--muted'), acc: get('--acc'), soft: get('--line') };
    d.remove(); return colCache;
  }

  /* ---------- editor ---------- */
  const E = { tool: 'f', mirror: false, pan: false, zoom: 0, undo: [], redo: [] };
  function view(rid, fid) {
    const r = recipe(rid), f = find(rid, fid);
    if (!r || !f) return `<section class="band empty"><h2>${esc(tr('Desenho não encontrado'))}</h2><a class="btn" href="#escrever-${rid}">${esc(tr('Voltar'))}</a></section>`;
    const T = (k, ic, lab) => `<button type="button" class="chip small ftool" data-ft="${k}" aria-pressed="${E.tool === k && !E.pan}">${ic} ${esc(tr(lab))}</button>`;
    return `<section class="band fil">
      <div class="fhead"><a class="chip small" href="#escrever-${rid}">‹ ${esc(tr('Receita'))}</a><b translate="no">${esc(f.name)}</b><button type="button" class="chip small icon" data-fa="ren" aria-label="${esc(tr('Renomear'))}">✎</button><button type="button" class="chip small icon" data-fa="del" aria-label="${esc(tr('Apagar desenho'))}">🗑</button></div>
      <div class="ftools">${T('o', '▢', 'Aberto')}${T('f', '■', 'Cheio')}${T('l', '⋈', 'Laçada')}${T('b', '═', 'Barra')}</div>
      <div class="ftools"><button type="button" class="chip small" data-fa="mir" aria-pressed="${E.mirror}">⇋ ${esc(tr('Espelho'))}</button><button type="button" class="chip small" data-fa="pan" aria-pressed="${E.pan}">✋ ${esc(tr('Mover'))}</button>
        <button type="button" class="chip small icon" data-fa="undo" aria-label="${esc(tr('Desfazer'))}">↶</button><button type="button" class="chip small icon" data-fa="redo" aria-label="${esc(tr('Refazer'))}">↷</button>
        <button type="button" class="chip small icon" data-fa="zo" aria-label="${esc(tr('Diminuir'))}">−</button><button type="button" class="chip small icon" data-fa="zi" aria-label="${esc(tr('Aumentar'))}">+</button>
        <button type="button" class="chip small" data-fa="size">📐 ${esc(tr('Tamanho'))}</button>
        <button type="button" class="chip small" data-fa="img">🖼 ${esc(tr('Foto'))}</button><button type="button" class="chip small" data-fa="txt">🔤 ${esc(tr('Letras'))}</button></div>
      <div class="fwrap" id="fwrap"><canvas id="fcv"></canvas></div>
      <p class="hint fsize" id="fsize">${esc(sizeHint(f))}</p>
      <div class="card fout"><div class="sechead"><h2>📝 ${esc(tr('Receita escrita'))}</h2></div>
        <div class="fopts"><label>${esc(tr('Primeira carreira'))} <input type="number" min="1" id="fstart" value="${f.start || 1}" inputmode="numeric"></label>
          <label class="chk"><input type="checkbox" id="fchain"${f.chain !== false ? ' checked' : ''}> ${esc(tr('Com a corrente inicial'))}</label>
          <label>${esc(tr('A 1ª carreira do desenho começa pela'))} <select id="fdir"><option value="r"${f.dir !== 'l' ? ' selected' : ''}>${esc(tr('direita'))}</option><option value="l"${f.dir === 'l' ? ' selected' : ''}>${esc(tr('esquerda'))}</option></select></label></div>
        <pre class="ftxt" id="ftxt" translate="no"></pre>
        <div class="actions"><button type="button" class="btn primary" data-fa="ins">${esc(tr(linked(r, f) ? 'Atualizar a receita original' : f.out && (r.text || '').includes(f.out) ? 'Atualizar na receita' : 'Colocar na receita'))}</button><button type="button" class="btn" data-fa="copy">${esc(tr('Copiar'))}</button></div>
        <p class="hint">${esc(tr(linked(r, f) ? 'Este desenho veio das carreiras da receita. Atualizar troca só as contagens de cada carreira; comentários e tempos do vídeo ficam. Se mudar a largura, confira a corrente inicial.' : 'Entra onde você estava escrevendo. Depois de colocar, mudanças no desenho atualizam o mesmo trecho.'))}</p></div>
    </section>`;
  }

  function mount(rid, fid) {
    const cv = $('#fcv'), wrap = $('#fwrap'); if (!cv) return;
    let f = { ...find(rid, fid) };
    E.undo = []; E.redo = [];
    const txtOpts = () => ({ nota: notation(), label: labelWord() });
    let timer = null;
    const persist = () => { clearTimeout(timer); timer = setTimeout(() => put(rid, f), 500); };
    const showText = () => { $('#ftxt').textContent = filetText(f, txtOpts()); $('#fsize').textContent = sizeHint(f); };
    const LW = 30, BH = 20;
    let cs = 0;
    const fit = () => Math.max(10, Math.min(36, Math.floor((wrap.clientWidth - LW - 4) / f.w)));
    function draw() {
      if (!E.zoom) cs = fit(); else cs = E.zoom;
      const W = LW + f.w * cs + 1, H = f.h * cs + BH + 1, dpr = devicePixelRatio || 1;
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
      const g = cv.getContext('2d'), col = colors(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      g.fillStyle = col.open; g.fillRect(LW, 0, f.w * cs, f.h * cs);
      for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
        const ch = f.c[y * f.w + x], px = LW + x * cs, py = y * cs;
        if (ch === '1') { g.fillStyle = col.fill; g.fillRect(px, py, cs, cs); }
        else if (ch === '2' || ch === '4') {
          g.fillStyle = col.soft; g.fillRect(px, py, cs * 2, cs); g.strokeStyle = col.acc; g.lineWidth = Math.max(1.5, cs / 8); g.beginPath();
          if (ch === '2') { g.moveTo(px + 2, py + 3); g.lineTo(px + cs, py + cs - 3); g.lineTo(px + 2 * cs - 2, py + 3); }
          else { g.moveTo(px + 2, py + cs / 2); g.lineTo(px + 2 * cs - 2, py + cs / 2); }
          g.stroke();
        }
      }
      // linhas da grade (mais fortes a cada 5)
      g.lineWidth = 1;
      for (let x = 0; x <= f.w; x++) { g.strokeStyle = (f.w - x) % 5 === 0 ? col.line : col.soft; g.beginPath(); g.moveTo(LW + x * cs + .5, 0); g.lineTo(LW + x * cs + .5, f.h * cs); g.stroke(); }
      for (let y = 0; y <= f.h; y++) { g.strokeStyle = (f.h - y) % 5 === 0 ? col.line : col.soft; g.beginPath(); g.moveTo(LW, y * cs + .5); g.lineTo(LW + f.w * cs, y * cs + .5); g.stroke(); }
      // laçada e barra: sem a linha do meio
      for (let i = 0; i < f.c.length; i++) if (f.c[i] === '2' || f.c[i] === '4') { const x = i % f.w, y = Math.floor(i / f.w); g.fillStyle = col.soft; g.fillRect(LW + (x + 1) * cs - .5, y * cs + 1.5, 1.5, cs - 2); }
      if (E.mirror) { g.strokeStyle = col.acc; g.setLineDash([4, 4]); g.lineWidth = 2; g.beginPath(); g.moveTo(LW + f.w * cs / 2, 0); g.lineTo(LW + f.w * cs / 2, f.h * cs); g.stroke(); g.setLineDash([]); }
      // números: carreiras à esquerda (a de baixo é a 1ª do desenho), colunas embaixo
      const first = (+f.start || 1) + (f.chain !== false ? 1 : 0);
      g.fillStyle = col.line; g.font = `${Math.min(12, Math.max(9, cs * .6))}px system-ui, sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle';
      const every = cs >= 18 ? 1 : 5;
      for (let k = 0; k < f.h; k++) { if ((k + 1) % every && k) continue; g.fillText(String(first + k), LW - 4, (f.h - 1 - k) * cs + cs / 2); }
      g.textAlign = 'center'; g.textBaseline = 'top';
      for (let x = 0; x < f.w; x++) { const n = f.dir === 'l' ? x + 1 : f.w - x; if (n % 5 && n !== 1) continue; g.fillText(String(n), LW + x * cs + cs / 2, f.h * cs + 4); }
    }
    const cellAt = e => { const b = cv.getBoundingClientRect(); const x = Math.floor((e.clientX - b.left - LW) / cs), y = Math.floor((e.clientY - b.top) / cs); return x >= 0 && y >= 0 && x < f.w && y < f.h ? [x, y] : null; };
    const get = (x, y) => f.c[y * f.w + x];
    let arr = null;
    const setC = (x, y, v) => {
      if (x < 0 || x >= f.w) return; const i = y * f.w + x, old = arr[i];
      if (old === '2' || old === '4') { if (x + 1 < f.w) arr[i + 1] = '0'; }
      else if (old === '3' || old === '5') { if (x > 0) arr[i - 1] = '0'; }
      arr[i] = v;
    };
    const setPair = (x, y, k) => { if (x + 1 >= f.w) x = f.w - 2; if (x < 0) return; setC(x, y, START[k]); setC(x + 1, y, END[k]); };
    const apply = (x, y, mode) => {
      const one = xx => {
        if (mode === 'o' || mode === 'f') setC(xx, y, mode === 'o' ? '0' : '1');
        else if (mode === 'clear') { const v = arr[y * f.w + xx]; if (v === '3' || v === '5') setC(xx - 1, y, '0'); setC(xx, y, '0'); }
        else setPair(xx, y, mode);
      };
      one(x);
      if (E.mirror) {
        if (mode === 'l' || mode === 'b') { const px = Math.min(x, f.w - 2), mx = f.w - 2 - px; if (Math.abs(mx - px) >= 2) one(mx); }
        else if (f.w - 1 - x !== x) one(f.w - 1 - x);
      }
    };
    let drag = null;
    cv.addEventListener('pointerdown', e => {
      if (E.pan) return;
      const p = cellAt(e); if (!p) return;
      e.preventDefault(); cv.setPointerCapture(e.pointerId);
      const [x, y] = p, cur = KIND[get(x, y)], t = E.tool;
      const mode = t === 'f' ? (cur === 'f' ? 'o' : 'f') : t === 'o' ? 'o' : (cur === t ? 'clear' : t);
      const before = f.c; arr = [...f.c];
      apply(x, y, mode); f.c = arr.join(''); draw();
      drag = { mode, before, last: `${x},${y}`, lx: x };
    });
    cv.addEventListener('pointermove', e => {
      if (!drag) return; const p = cellAt(e); if (!p) return;
      const k = `${p[0]},${p[1]}`; if (k === drag.last) return;
      if ((drag.mode === 'l' || drag.mode === 'b') && p[1] === +drag.last.split(',')[1] && Math.abs(p[0] - drag.lx) < 2) return;
      drag.last = k; drag.lx = p[0]; arr = [...f.c]; apply(p[0], p[1], drag.mode); f.c = arr.join(''); draw();
    });
    const end = () => { if (!drag) return; if (drag.before !== f.c) { E.undo.push(drag.before); if (E.undo.length > 80) E.undo.shift(); E.redo = []; persist(); showText(); } drag = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    const setPan = () => { cv.style.touchAction = E.pan ? 'auto' : 'none'; };
    setPan();
    const sec = $('.fil');
    const refreshTools = () => { for (const b of sec.querySelectorAll('[data-ft]')) b.setAttribute('aria-pressed', b.dataset.ft === E.tool && !E.pan); sec.querySelector('[data-fa=pan]').setAttribute('aria-pressed', E.pan); sec.querySelector('[data-fa=mir]').setAttribute('aria-pressed', E.mirror); };
    const resize = (w, h, sx = 'c', sy = 't') => {
      const dx = sx === 'l' ? w - f.w : sx === 'r' ? 0 : Math.floor((w - f.w) / 2), dy = sy === 'b' ? 0 : h - f.h, out = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ox = x - dx, oy = y - dy; out.push(ox >= 0 && oy >= 0 && ox < f.w && oy < f.h ? f.c[oy * f.w + ox] : '0'); }
      // laçada ou barra cortada na borda vira aberto
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, v = out[i]; if ((v === '2' || v === '4') && (x === w - 1 || out[i + 1] !== String(+v + 1))) out[i] = '0'; if ((v === '3' || v === '5') && (x === 0 || out[i - 1] !== String(+v - 1))) out[i] = '0'; }
      E.undo.push({ w: f.w, h: f.h, c: f.c, srcOff: f.srcOff }); E.redo = [];
      f = { ...f, w, h, c: out.join(''), srcOff: (+f.srcOff || 0) + (sy === 'b' ? h - f.h : 0) }; put(rid, f); draw(); showText();
    };
    const pairsOk = (out, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, v = out[i]; if ((v === '2' || v === '4') && (x === w - 1 || out[i + 1] !== String(+v + 1))) out[i] = '0'; if ((v === '3' || v === '5') && (x === 0 || out[i - 1] !== String(+v - 1))) out[i] = '0'; } return out; };
    // mode 'new': o desenho vira só isso (com margem); 'over': cheios por cima, no meio (a grade cresce se precisar)
    const stamp = (bm, mode, m = 0) => {
      E.undo.push({ w: f.w, h: f.h, c: f.c, srcOff: f.srcOff }); E.redo = [];
      let w, h, out;
      if (mode === 'new') { w = bm.w + 2 * m; h = bm.h + 2 * m; out = new Array(w * h).fill('0'); }
      else {
        w = Math.max(f.w, bm.w + 2 * m); h = Math.max(f.h, bm.h + 2 * m); out = new Array(w * h).fill('0');
        const dx = Math.floor((w - f.w) / 2), dy = h - f.h;
        for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) out[(y + dy) * w + x + dx] = f.c[y * f.w + x];
      }
      const ox = Math.floor((w - bm.w) / 2), oy = Math.floor((h - bm.h) / 2);
      for (let y = 0; y < bm.h; y++) for (let x = 0; x < bm.w; x++) { const i = (oy + y) * w + ox + x; if (bm.b[y * bm.w + x]) out[i] = '1'; else if (mode === 'new') out[i] = '0'; }
      f = { ...f, w, h, c: pairsOk(out, w, h).join('') }; E.zoom = 0; put(rid, f); draw(); showText();
    };
    const preview = (cv, bm) => {
      if (!bm) { cv.width = 0; return; }
      const cs = Math.max(2, Math.min(12, Math.floor(280 / Math.max(bm.w, bm.h * 0.9)))), dpr = devicePixelRatio || 1, col = colors();
      cv.width = bm.w * cs * dpr; cv.height = bm.h * cs * dpr; cv.style.width = bm.w * cs + 'px'; cv.style.height = bm.h * cs + 'px';
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = col.open; g.fillRect(0, 0, bm.w * cs, bm.h * cs); g.fillStyle = col.fill;
      for (let i = 0; i < bm.b.length; i++) if (bm.b[i]) g.fillRect((i % bm.w) * cs, Math.floor(i / bm.w) * cs, cs - (cs > 3 ? .5 : 0), cs - (cs > 3 ? .5 : 0));
    };
    function imgDlg() {
      openDlg(`<form class="dform fimg"><h2>🖼 ${esc(tr('Foto ou desenho em filé'))}</h2>
        <p class="hint">${esc(tr('Funciona melhor com imagens de contraste forte: silhuetas, desenhos em preto e branco, logotipos. A imagem não sai do aparelho.'))}</p>
        <label class="btn fpick">📷 ${esc(tr('Escolher imagem'))}<input type="file" name="file" accept="image/*" hidden></label>
        <div class="fimgbox" hidden><canvas class="fprev"></canvas><p class="hint fdim"></p>
          <div class="frow2"><label class="f">${esc(tr('Largura (quadrados)'))}<input name="w" type="number" min="5" max="200" value="${Math.max(15, f.w)}" inputmode="numeric"></label>
            <label class="f">${esc(tr('Margem de abertos'))}<input name="m" type="number" min="0" max="20" value="2" inputmode="numeric"></label></div>
          <label class="f">${esc(tr('Claro ↔ escuro'))}<input name="t" type="range" min="1" max="254" value="128"></label>
          <label class="chk"><input type="checkbox" name="inv"> ${esc(tr('Inverter (claro vira cheio)'))}</label>
          <label class="chk"><input type="checkbox" name="clean" checked> ${esc(tr('Limpar quadradinhos soltos'))}</label>
          <label class="f">${esc(tr('Onde pôr'))}<select name="mode"><option value="new">${esc(tr('Trocar o desenho por esta imagem'))}</option><option value="over">${esc(tr('Pôr por cima do desenho, no meio'))}</option></select></label></div>
        <div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button class="btn primary" disabled>${esc(tr('Usar'))}</button></div></form>`,
      async fd => { if (!cur) return false; stamp(cur, fd.get('mode'), +fd.get('m') || 0); });
      const F = $('.fimg'), cv = F.querySelector('.fprev'); let img = null, gray = null, gw = 0, gh = 0, cur = null, auto = true;
      const calc = () => {
        if (!img) return;
        const w = Math.max(5, Math.min(200, +F.w.value || 30)), asp = (img.naturalHeight || img.height) / (img.naturalWidth || img.width);
        // quadrado de filé costuma ser mais largo que alto? usa a amostra se houver
        const ratio = sw() && sh() ? sh() / sw() : 1, h = Math.max(3, Math.min(300, Math.round(w * asp * ratio)));
        if (w !== gw || h !== gh) { gray = grayOf(img, w, h); gw = w; gh = h; if (auto) F.t.value = autoThr(gray); }
        cur = toBits(gray, w, h, +F.t.value, F.inv.checked, F.clean.checked); preview(cv, cur);
        F.querySelector('.fdim').textContent = `${w} × ${h} ${tr('quadrados')}` + (sw() && sh() ? ` · ≈ ${fmt(cm(w, sw()))} × ${fmt(cm(h, sh()))} cm` : '');
      };
      F.file.onchange = () => {
        const file = F.file.files[0]; if (!file) return;
        const im = new Image(); im.onload = () => { img = im; gw = 0; auto = true; F.querySelector('.fimgbox').hidden = false; F.querySelector('button.primary').disabled = false; calc(); }; im.onerror = () => toast(tr('Não consegui abrir esta imagem')); im.src = URL.createObjectURL(file);
      };
      F.addEventListener('input', e => { if (e.target.name === 't') auto = false; if (e.target.name !== 'file') calc(); });
    }
    function txtDlg() {
      const FONTS = [['sans-serif', 'bold', 'Simples'], ['serif', 'bold', 'Clássica'], ['monospace', 'bold', 'Máquina de escrever'], ['"Comfortaa", sans-serif', 'bold', 'Arredondada'], ['"Patrick Hand", cursive', 'normal', 'Manuscrita']];
      WR.loadFont('arredondada'); WR.loadFont('manuscrita');
      openDlg(`<form class="dform ftxtd"><h2>🔤 ${esc(tr('Letras em filé'))}</h2>
        <label class="f">${esc(tr('Texto'))}<textarea name="t" rows="2" placeholder="${esc(tr('Ex.: AMOR'))}"></textarea></label>
        <div class="frow2"><label class="f">${esc(tr('Altura das letras (quadrados)'))}<input name="h" type="number" min="5" max="40" value="9" inputmode="numeric"></label>
          <label class="f">${esc(tr('Espaço entre letras'))}<input name="g" type="number" min="0" max="4" value="1" inputmode="numeric"></label></div>
        <label class="f">${esc(tr('Fonte'))}<select name="font">${FONTS.map((x, i) => `<option value="${i}">${esc(tr(x[2]))}</option>`).join('')}</select></label>
        <canvas class="fprev"></canvas><p class="hint fdim"></p>
        <div class="frow2"><label class="f">${esc(tr('Onde pôr'))}<select name="mode"><option value="over">${esc(tr('Pôr por cima do desenho, no meio'))}</option><option value="new">${esc(tr('Trocar o desenho pelas letras'))}</option></select></label>
          <label class="f">${esc(tr('Margem de abertos'))}<input name="m" type="number" min="0" max="20" value="2" inputmode="numeric"></label></div>
        <div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button class="btn primary">${esc(tr('Usar'))}</button></div></form>`,
      async fd => { if (!cur) { toast(tr('Escreva o texto primeiro')); return false; } stamp(cur, fd.get('mode'), +fd.get('m') || 0); });
      const F = $('.ftxtd'), cv = F.querySelector('.fprev'); let cur = null;
      const calc = () => {
        const [font, weight] = FONTS[+F.font.value] || FONTS[0];
        cur = textBits(F.t.value, { height: Math.max(5, Math.min(40, +F.h.value || 9)), font, weight, gap: Math.max(0, +F.g.value || 0) });
        preview(cv, cur); F.querySelector('.fdim').textContent = cur ? `${cur.w} × ${cur.h} ${tr('quadrados')}` : '';
      };
      F.addEventListener('input', calc); document.fonts?.ready.then(calc);
      F.t.focus();
    }
    const restore = (s, to) => { to.push(typeof s === 'string' ? f.c : { w: f.w, h: f.h, c: f.c, srcOff: f.srcOff }); f = typeof s === 'string' ? { ...f, c: s } : { ...f, ...s }; persist(); draw(); showText(); };
    sec.addEventListener('click', async e => {
      const t = e.target.closest('[data-ft]'); if (t) { E.tool = t.dataset.ft; E.pan = false; setPan(); refreshTools(); return; }
      const b = e.target.closest('[data-fa]'); if (!b) return;
      const a = b.dataset.fa;
      if (a === 'mir') { E.mirror = !E.mirror; refreshTools(); draw(); }
      else if (a === 'pan') { E.pan = !E.pan; setPan(); refreshTools(); }
      else if (a === 'undo') { const s = E.undo.pop(); if (s != null) restore(s, E.redo); else toast(tr('Nada para desfazer')); }
      else if (a === 'redo') { const s = E.redo.pop(); if (s != null) restore(s, E.undo); }
      else if (a === 'zi' || a === 'zo') { E.zoom = Math.max(8, Math.min(48, (cs || fit()) + (a === 'zi' ? 4 : -4))); draw(); }
      else if (a === 'img') imgDlg();
      else if (a === 'txt') txtDlg();
      else if (a === 'size') sizeDlg(rid, f, ({ w, h, sx, sy }) => { if (w !== f.w || h !== f.h) resize(w, h, sx, sy); else { draw(); showText(); } });
      else if (a === 'ren') openDlg(`<form class="dform"><h2>${esc(tr('Renomear'))}</h2><label class="f">${esc(tr('Nome'))}<input name="n" value="${esc(f.name)}" required></label><div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button class="btn primary">${esc(tr('Pronto'))}</button></div></form>`,
        async fd => { f = { ...f, name: String(fd.get('n')).trim() || f.name }; await put(rid, f); sec.querySelector('.fhead b').textContent = f.name; });
      else if (a === 'del') { if (!await ask(tr('Apagar este desenho? O texto que já está na receita continua lá.'))) return; const r = recipe(rid); await save('recipes', { ...r, filets: designs(r).filter(x => x.id !== f.id) }); go(`#escrever-${rid}`); }
      else if (a === 'copy') { try { await navigator.clipboard.writeText(filetText(f, txtOpts())); toast(tr('Copiado')); } catch { toast(tr('Não deu para copiar')); } }
      else if (a === 'ins') {
        clearTimeout(timer);
        const r = recipe(rid), out = filetText(f, txtOpts()); let t = r.text || '';
        const rw = f.src?.lines?.length ? rewriteSrc(t, f, txtOpts()) : null;
        if (rw) { f = { ...f, src: { lines: rw.lines }, srcOff: 0, start: f.start }; const L = designs(r); await save('recipes', { ...r, text: rw.text, filets: L.map(x => x.id === f.id ? f : x) }); toast(tr('Receita original atualizada')); return go(`#escrever-${rid}`); }
        if (f.out && t.includes(f.out)) t = t.replace(f.out, out);
        else {
          let p = posOf(rid); if (p == null || p > t.length) p = t.length;
          const le = t.indexOf('\n', p); p = le < 0 ? t.length : le;
          const pre = t.slice(0, p), post = t.slice(p);
          t = pre + (pre && !pre.endsWith('\n') ? '\n' : '') + out + (post && !post.startsWith('\n') ? '\n' : '') + post;
        }
        f = { ...f, out };
        const L = designs(r); await save('recipes', { ...r, text: t, filets: L.map(x => x.id === f.id ? f : x) });
        sessionStorage.removeItem('filpos:' + rid);
        toast(tr('Carreiras colocadas na receita')); go(`#escrever-${rid}`);
      }
    });
    const opt = () => { f = { ...f, start: Math.max(1, +$('#fstart').value || 1), chain: $('#fchain').checked, dir: $('#fdir').value }; persist(); draw(); showText(); };
    for (const id of ['#fstart', '#fchain', '#fdir']) $(id).addEventListener('change', opt);
    addEventListener('resize', () => { if ($('#fcv') === cv && !E.zoom) draw(); });
    draw(); showText();
  }
  return { view, mount, pick, check, hasFilet };
}
