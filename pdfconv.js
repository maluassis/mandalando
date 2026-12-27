// Converte uma receita em PDF numa receita escrita do app.
// 1) extract: lê o texto (linha por linha, com posição) e recorta as fotos de cada página.
// 2) parse: tira cabeçalho e rodapé repetidos, junta as linhas quebradas, acha partes e carreiras
//    e prende cada foto na carreira mais perto dela (ou na legenda “Row 5”, se houver).
import { pdfjs } from './reader.js';
import { photoKey, lab } from './wrender.js';

/* ---------- leitura ---------- */
export async function extract(blob, onProg = () => {}) {
  const L = await pdfjs();
  const doc = await L.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), standardFontDataUrl: new URL('./vendor/pdfjs/standard_fonts/', import.meta.url).href, isEvalSupported: false }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    onProg(i, doc.numPages);
    const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 1 });
    const tc = await pg.getTextContent();
    const items = tc.items.filter(it => it.str && it.str.trim()).map(it => {
      const [x, y] = L.Util.applyTransform([it.transform[4], it.transform[5]], vp.transform);
      const h = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10;
      return { x, y, h, w: it.width, s: it.str };
    });
    // negrito “falso”: o mesmo texto impresso várias vezes quase no mesmo lugar (fica um, marcado como negrito)
    const near = (a, b) => Math.abs(a.x - b.x) < Math.max(2, b.w * 0.15) && Math.abs(a.y - b.y) < 2;
    items.forEach((it, i) => { it.b = items.slice(Math.max(0, i - 8), i + 9).some(o => o !== it && near(o, it) && (o.s.startsWith(it.s) || it.s.startsWith(o.s))); });
    const kept = items.filter((it, i, all) => !all.slice(Math.max(0, i - 8), i + 9).some((o, k) => o !== it && near(o, it) && o.s.startsWith(it.s) && (o.s.length > it.s.length || k + Math.max(0, i - 8) < i)));
    items.length = 0; items.push(...kept);
    const lines = toLines(items);
    pages.push({ w: vp.width, h: vp.height, lines, imgs: await images(L, pg, vp, lines) });
  }
  const meta = await doc.getMetadata().catch(() => null);
  doc.destroy();
  return { pages, title: meta?.info?.Title || '' };
}

// junta os pedaços de texto que estão na mesma altura
function toLines(items) {
  items.sort((a, b) => a.y - b.y || a.x - b.x);
  const hs = items.map(i => i.h).sort((a, b) => a - b), mh = hs[Math.floor(hs.length / 2)] || 10;
  const lines = [], small = [];
  // 1ª passada: texto de tamanho normal; 2ª: sobrescritos e letras miúdas entram na linha de que fazem parte
  for (const it of items) {
    if (it.h < mh * 0.8) { small.push(it); continue; }
    const ln = lines.find(l => Math.abs(l.y - it.y) < Math.min(l.h, it.h) * 0.5);
    if (ln) { ln.items.push(it); ln.h = Math.max(ln.h, it.h); } else lines.push({ y: it.y, h: it.h, items: [it] });
  }
  for (const it of small) {
    const ln = lines.find(l => it.y <= l.y + l.h * 0.3 && l.y - it.y < l.h * 0.8 && it.x >= l.items[0].x - 2);
    if (ln) ln.items.push(it); else lines.push({ y: it.y, h: it.h, items: [it] });
  }
  lines.sort((a, b) => a.y - b.y);
  // título grande na mesma altura de um texto, mas longe dele (“US terms used…      Part 2”): vira linha própria
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]; l.items.sort((a, b) => a.x - b.x);
    for (let k = 1; k < l.items.length; k++) {
      const a = l.items.slice(0, k), b = l.items.slice(k), gap = b[0].x - (a[a.length - 1].x + a[a.length - 1].w);
      const ha = Math.max(...a.map(x => x.h)), hb = Math.max(...b.map(x => x.h));
      if (gap > Math.max(ha, hb) * 3 && (ha > hb * 1.25 || hb > ha * 1.25)) {
        l.items = a; l.h = ha;
        lines.splice(i + 1, 0, { y: l.y + 0.01, h: hb, items: b });
        break;
      }
    }
  }
  for (const l of lines) {
    l.items.sort((a, b) => a.x - b.x);
    let s = '', end = null, prev = null;
    for (const it of l.items) {
      const one = prev && prev.s.trim().length === 1 && it.s.trim().length === 1 && !/[,.;:!?)\]]$/.test(prev.s); prev = it;
      const sup = it.h < l.h * 0.85 && /^(st|nd|rd|th|º|ª|o|a|er|e|ème)$/i.test(it.s.trim());
      if (end != null && !sup && it.x - end > l.h * (one ? 0.3 : 0.15) && !/\s$/.test(s) && !/^\s/.test(it.s)) s += ' ';
      if (sup) { s = s.replace(/\s+$/, ''); s += it.s.trim(); end = it.x + it.w; continue; }
      s += it.s; end = it.x + it.w;
    }
    l.x2 = end ?? l.items[0].x; l.b = l.items.every(x => x.b);
    l.s = s.replace(/(\p{L}[\p{L}\d ]{4,})\1+/gu, '$1').replace(/[\u00AD\u2010\u2011]/g, '-').replace(/\s+/g, ' ').trim(); l.x = l.items[0].x; delete l.items;
  }
  return lines.filter(l => l.s).sort((a, b) => a.y - b.y);
}

// acha onde cada imagem foi desenhada e recorta da página renderizada
async function images(L, pg, vp, lines = []) {
  const ops = await pg.getOperatorList(), O = L.OPS, rects = [];
  let ctm = [1, 0, 0, 1, 0, 0]; const stack = [];
  for (let k = 0; k < ops.fnArray.length; k++) {
    const fn = ops.fnArray[k], a = ops.argsArray[k];
    if (fn === O.save) stack.push(ctm);
    else if (fn === O.restore) ctm = stack.pop() || [1, 0, 0, 1, 0, 0];
    else if (fn === O.transform) ctm = L.Util.transform(ctm, a);
    else if (fn === O.paintImageXObject || fn === O.paintInlineImageXObject || fn === O.paintImageXObjectRepeat) {
      const m = L.Util.transform(vp.transform, ctm);
      const pts = [[0, 0], [1, 0], [0, 1], [1, 1]].map(p => L.Util.applyTransform(p, m));
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const r = { x: Math.max(0, Math.min(...xs)), y: Math.max(0, Math.min(...ys)) }; r.w = Math.min(vp.width, Math.max(...xs)) - r.x; r.h = Math.min(vp.height, Math.max(...ys)) - r.y;
      // fica de fora: enfeites finos, ícones pequenos e fundos de página inteira
      if (r.w < 50 || r.h < 50 || r.w * r.h < 5000 || r.w / r.h > 5 || r.h / r.w > 5) continue;
      if (r.w > vp.width * 0.92 && r.h > vp.height * 0.85) continue;
      if (rects.some(o => Math.abs(o.x - r.x) < 3 && Math.abs(o.y - r.y) < 3 && Math.abs(o.w - r.w) < 3)) continue;
      // fundo decorativo (pincelada atrás de título, papel de fundo): tem texto por cima
      const over = lines.filter(l => l.y > r.y + 2 && l.y - l.h * 0.4 < r.y + r.h - 2 && Math.min(l.x2, r.x + r.w) - Math.max(l.x, r.x) > Math.max(8, (l.x2 - l.x) * 0.3));
      if (over.length && !over.every(l => CAPTION.test(l.s))) continue;
      rects.push(r);
    }
  }
  if (!rects.length) return [];
  const sc = Math.min(2, 1800 / vp.width), v2 = pg.getViewport({ scale: sc });
  const cv = document.createElement('canvas'); cv.width = Math.ceil(v2.width); cv.height = Math.ceil(v2.height);
  await pg.render({ canvasContext: cv.getContext('2d'), viewport: v2 }).promise;
  const out = [];
  for (const r of rects) {
    const c = document.createElement('canvas'); c.width = Math.round(r.w * sc); c.height = Math.round(r.h * sc);
    c.getContext('2d').drawImage(cv, r.x * sc, r.y * sc, r.w * sc, r.h * sc, 0, 0, c.width, c.height);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85));
    if (blob) out.push({ ...r, blob });
  }
  cv.width = cv.height = 0;
  return out;
}

/* ---------- montagem do texto ---------- */
const W = 'rounds?|rnds?|rows?|r|carreiras?|carr\\.?|c|voltas?|vueltas?|vta\\.?|v|filas?|hileras?';
const ROW = new RegExp(`^(${W})\\s*\\.?\\s*(\\d+)(?:\\s*(?:[-–—]|a|al|ao|até|to|thru|through)\\s*(?:(?:${W})\\s*\\.?\\s*)?(\\d+))?\\s*(?:[:.)\\-–—]\\s*|\\s+(?=\\S))(.*)$`, 'i');
const NUM = /^(\d+)\s*[.)](?:\s+|(?=[\p{Lu}*(\[]))(.*)$/u;
const CAPTION = new RegExp(`^(?:(?:${W})\\s*\\.?\\s*\\d+\\s*[.:]?\\s*)+$`, 'i');
const PAGENUM = /^(?:page|página|pagina|pág\.?|pag\.?|p\.)?\s*\d+(?:\s*(?:of|de|\/)\s*\d+)?$/i;
const MEAS = /(?<!\p{L})(?:até|ate|until|till|hasta|bis)(?!\p{L})[^.;]{0,40}?\d+(?:[.,]\d+)?\s*cm(?!\p{L})/iu;
const GLOSS = /^(?:abbreviations?|special stitch(?:es)?|stitch(?:es)?(?: (?:and|&) (?:abbreviations|terms))?|terms|materials?|notes?|legend|key|abrevia(?:ções|turas)|pontos(?: especiais)?|materia(?:is|les)|notas|legenda|puntos(?: especiales)?)$/i;
const keyOf = s => s.toLowerCase().replace(/\d+/g, '#').replace(/[^\p{L}#]/gu, '');
const wordOf = w => { w = w.toLowerCase().replace(/\.$/, ''); return /^ro?u?nds?$|^rounds?$|^rnds?$/.test(w) ? 'Rnd' : /^rows?$/.test(w) ? 'Row' : w === 'r' ? 'R' : /^(c|carr|carreiras?)$/.test(w) ? 'C' : /^(v|vta|voltas?|vueltas?)$/.test(w) ? 'V' : /^(filas?|hileras?)$/.test(w) ? 'Row' : 'R'; };

export function langOf(text) {
  const t = ' ' + text.toLowerCase() + ' ', n = re => (t.match(re) || []).length;
  const pt = n(/\b(carreira|corrente|ponto|pontos|correntinha|agulha|linha|faça|repita|anel mágico)\b/g);
  const es = n(/\b(vuelta|cadeneta|punto|puntos|aguja|hilo|repetir|anillo mágico|hasta)\b/g);
  const en = n(/\b(the|chain|round|row|stitch|stitches|hook|yarn|repeat|into|each)\b/g);
  return pt >= es && pt >= en ? 'pt' : es >= en ? 'es' : 'en';
}

// autoria e site, tirados do rodapé / da marca registrada (“Original Design by …”, “© 2018 by …”, “Receita por …”)
const W1 = String.raw`(?:\p{Lu}\.|\p{Lu}[\p{Ll}'’\-]+|\p{Lu}{2,})`;
const NAME = String.raw`(${W1}(?:\s+(?:de |da |do |dos |van |von |la |le )?${W1}){0,3})`;
// palavra-chave sem diferença de maiúsculas, mas o nome precisa começar com maiúscula
const ci = t => t.replace(/\\.|\p{L}/gu, ch => ch.length > 1 || ch.toLowerCase() === ch.toUpperCase() ? ch : `[${ch.toLowerCase()}${ch.toUpperCase()}]`);
const BYS = [
  new RegExp(ci(String.raw`(?:original\s+)?(?:design(?:ed)?|pattern|written|created|receita|criação|criada|criado|autoria|autora?|designer|patrón|diseño|patron|схема|автор)\s*(?:by|por|de|von|par|:)\s*`) + String.raw`(?:©\s*)?` + NAME, 'u'),
  new RegExp(String.raw`©\s*(?:\d{4}\s*,?\s*)?(?:by|por|de)?\s*` + NAME, 'u'),
  new RegExp(ci(String.raw`copyright\s*:?\s*`) + String.raw`(?:©\s*)?(?:\d{4}\s*,?\s*)?(?:by|por|de)?\s*` + NAME, 'u'),
  new RegExp(ci(String.raw`(?:love|xoxo|beijos|bjs|com carinho|hugs)`) + String.raw`\s*[,–—-]?\s*` + NAME + String.raw`(?:\s*\((@[\w.]+)\))?`, 'u'),
];
const NOTNAME = /^(?:all|rights?|reserved|copyright|this|the|it|you|me|my|our|pattern|design|instagram|facebook|ravelry|todos|direitos)\b/i;
const URL_RE = /\b((?:https?:\/\/)?(?:www\.)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|net|org|co|de|nl|ru|it|es|fr|uk|br|blog|shop|store|me|io)(?:\.[a-z]{2})?(?:\/[^\s)»"]*)?)/i;
function credits(pages) {
  const names = new Map(), links = new Map(), add = (m, k, w) => m.set(k, (m.get(k) || 0) + w);
  for (const p of pages) for (const l of p.lines) {
    const s = l.s;
    BYS.forEach((re, i) => {
      const m = s.match(re); if (!m) return;
      let n = m[1].replace(/[.,]+$/, '').replace(/\s+(?:All|Copyright|Todos)\b.*$/, '').trim();
      if (n.length < 3 || NOTNAME.test(n)) return;
      if (m[2]) n += ` (${m[2]})`;
      add(names, n, 4 - i);
    });
    const u = !/@[\w-]+\.[a-z]/i.test(s) && s.match(URL_RE);
    if (u && !/youtu|bit\.ly|google|facebook\.com\/sharer/i.test(u[1])) add(links, u[1].replace(/[.,]+$/, ''), /www\.|https?:/.test(u[1]) ? 2 : 1);
    const ig = !u && s.match(/\(?@([a-z0-9_.]{3,30})\)?/i);
    if (ig && !/\.(com|net|org)/i.test(ig[1])) add(links, 'instagram.com/' + ig[1].replace(/\.$/, ''), 0.5);
  }
  const best = m => [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  // “Helen Shrimpton” e “Helen” juntos: fica o nome mais completo
  let author = best(names);
  for (const [n] of names) if (n !== author && n.startsWith(author + ' ')) author = n;
  let link = best(links);
  if (link && !/^https?:/.test(link)) link = 'https://' + link.replace(/^\/+/, '');
  return { author, link };
}

export function parse(src) {
  const pages = src.pages, np = pages.length;
  // cabeçalho e rodapé: linhas que se repetem em boa parte das páginas
  const cnt = new Map();
  for (const p of pages) for (const k of new Set(p.lines.map(l => keyOf(l.s)))) cnt.set(k, (cnt.get(k) || 0) + 1);
  const rep = k => np >= 3 && cnt.get(k) >= Math.max(2, np * 0.5);
  // na borda da página (10% de cima ou de baixo), basta repetir em algumas páginas
  const edge = (l, p) => np >= 3 && (l.y < p.h * 0.1 || l.y > p.h * 0.9) && !ROW.test(l.s) && !NUM.test(l.s) && cnt.get(keyOf(l.s)) >= Math.max(3, np * 0.05);
  // rodapé que aparece colado ou dobrado em outra linha (“© … © …”): tira o pedaço repetido
  const reps = [...new Set(pages.flatMap(p => p.lines.filter(l => l.s.length >= 15 && rep(keyOf(l.s))).map(l => l.s)))]
    .map(t => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\d+/g, '\\d+').replace(/\s+/g, '\\s*'), 'g'));
  if (reps.length) for (const p of pages) for (const l of p.lines) if (!rep(keyOf(l.s))) { let t = l.s; for (const r of reps) t = t.replace(r, ' '); t = t.replace(/\s+/g, ' ').trim(); if (t !== l.s) l.s = t || l.s; }
  const seq = [];
  pages.forEach((p, pi) => { for (const l of p.lines) if (!rep(keyOf(l.s)) && !edge(l, p) && !PAGENUM.test(l.s)) seq.push({ ...l, pg: pi }); });
  const hs = seq.map(l => l.h).sort((a, b) => a - b), med = hs[Math.floor(hs.length / 2)] || 10;
  const lang = langOf(seq.map(l => l.s).join(' '));
  const enRow = (seq.map(l => l.s).join(' ').match(/\brows?\b/gi) || []).length, enRnd = (seq.map(l => l.s).join(' ').match(/\b(rounds?|rnds?)\b/gi) || []).length;
  const defWord = lang === 'pt' ? 'C' : lang === 'es' ? 'V' : enRow > enRnd ? 'Row' : 'Rnd';

  const secs = [{ title: '', blocks: [] }]; let sec = secs[0], cur = null, last = null, lastN = 0, gN = 0, main = null;
  const caps = [];
  const push = (b) => { sec.blocks.push(b); cur = b; };
  for (const l0 of seq) {
    const bul = /^[\uE000-\uF8FF•▪●◦■□➢►✓✔-]\s*/u.exec(l0.s), l = bul ? { ...l0, s: '• ' + l0.s.slice(bul[0].length) } : l0;
    l.s = l.s.replace(/[\uE000-\uF8FF]/g, '•');
    const gap = last && last.pg === l.pg ? l.y - last.y : med * 1.4;
    if (CAPTION.test(l.s) && l.s.length < 40) { caps.push({ pg: l.pg, y: l.y, x: l.x, nums: [...l.s.matchAll(/(\d+)/g)].map(m => +m[1]) }); last = l; continue; }
    let m = l.s.match(ROW), num = null;
    if (m && /^[a-z]$/i.test(m[1]) && !/^[cvr]$/i.test(m[1])) m = null;
    // “Rounds 64-68 are continuous…” / “…in Round 65 when working…” são explicação, não carreira
    if (m && m[1].length > 3 && /^\p{Ll}/u.test(m[4]) && !/\d\s*[:.)\-–—]\s*$/.test(l.s.slice(0, l.s.length - m[4].length))) m = null;
    if (m && /^(?:are|is|will|were|should|have|has|use|uses|são|é|serão|vão|son|es|serán)\b/i.test(m[4])) m = null;
    if (!m) { const k = l.s.match(NUM); if (k && (+k[1] === 1 || +k[1] === lastN + 1 || +k[1] === gN + 1) && +k[1] < 400) num = k; }
    const heading = !m && !num && l.s.length <= 60 && !/[,;]$/.test(l.s) && !/^[\p{Ll})}\]]/u.test(l.s) && /\p{L}{3}/u.test(l.s) && (l.h > med * 1.25 || (l.s === l.s.toUpperCase() && /\p{Lu}/u.test(l.s)) || /^[\p{L}][\p{L} &'’/-]{2,28}:$/u.test(l.s) || (l.b && l.s.length <= 40 && /^[\p{Lu}\d«“"]/u.test(l.s) && !/[.,;—–-]$/.test(l.s) && !/[()}{]/.test(l.s)) || /^(?:part|parte|section|seção|sección|step|etapa|paso)\s*\d+$/i.test(l.s) || GLOSS.test(l.s.replace(/[:\s]+$/, '')));
    if (heading) {
      const t = l.s.replace(/[:\s]+$/, '');
      if (sec.blocks.some(b => b.t === 'row')) { sec = { title: t, blocks: [] }; secs.push(sec); lastN = 0; }
      else if (!sec.title && !sec.blocks.length) sec.title = t;
      else { sec = { title: t, blocks: [] }; secs.push(sec); lastN = 0; }
      if (!GLOSS.test(t)) main = sec;
      cur = null; last = l; continue;
    }
    if (m || num) {
      const n = +(m ? m[2] : num[1]), n2 = m && m[3] ? +m[3] : 0;
      if (n === 1 && lastN > 1 && sec.blocks.some(b => b.t === 'row')) { sec = { title: '', blocks: [] }; secs.push(sec); }
      // carreiras depois de “Abreviações” / “Pontos especiais” pertencem à parte anterior (“Part 4”)
      if (GLOSS.test(sec.title) && !sec.blocks.some(b => b.t === 'row') && main && main !== sec) {
        // a parte (com a introdução dela) passa para depois das abreviações, e as carreiras entram nela
        secs.splice(secs.indexOf(main), 1); secs.push(main); sec = main;
      }
      gN = n2 || n;
      push({ t: 'row', n, n2, word: m ? wordOf(m[1]) : defWord, text: (m ? m[4] : num[2]).trim(), pg: l.pg, y0: l.y, y1: l.y, sec });
      lastN = n2 || n; last = l; continue;
    }
    // continuação da carreira ou do parágrafo
    const tail = cur?.t === 'row' && !bul && /^(?:repeat|stitch count|total|join|fasten|turn|continue|repita|repetir|arremat|feche|vire|continue|une|cierra|repite)/i.test(l.s);
    const cont = cur && !bul && (tail || /[\p{L}\d,;(]$/u.test(cur.text) && /^\p{Ll}/u.test(l.s) && (last?.pg !== l.pg || gap < med * 4));
    if (cur && !bul && (cont || gap < Math.max(l.h, med) * 1.9)) {
      cur.text = /[-‐]$/.test(cur.text) && /^\p{Ll}/u.test(l.s) ? cur.text.replace(/[-‐]$/, '') + l.s : cur.text + ' ' + l.s;
      if (cur.t === 'row' && cur.pg === l.pg) cur.y1 = l.y;
    } else push({ t: 'p', text: l.s, pg: l.pg, y0: l.y, sec });
    last = l;
  }

  // texto final
  // frase solta repetida em toda parte (“US terms used throughout.”): fica só a primeira
  const pc = new Map(); for (const s of secs) for (const b of s.blocks) if (b.t === 'p' && b.text.length < 90) pc.set(b.text, (pc.get(b.text) || 0) + 1);
  const pSeen = new Set();
  for (const s of secs) s.blocks = s.blocks.filter(b => !(b.t === 'p' && pc.get(b.text) >= 3 && (pSeen.has(b.text) || !pSeen.add(b.text))));
  const out = [], seen = new Set();
  for (const s of secs) {
    if (!s.title && !s.blocks.length) continue;
    // a mesma lista de abreviações repetida em cada parte entra uma vez só
    if (!s.blocks.some(b => b.t === 'row') && s.blocks.length) { const k = s.title + '\n' + s.blocks.map(b => b.text).join('\n'); if (seen.has(k)) continue; seen.add(k); }
    if (out.length) out.push('');
    if (s.title) out.push(`### ${s.title}`);
    for (const b of s.blocks) {
      if (b.t !== 'row') { out.push(b.text); continue; }
      // dica no fim da carreira (“… Hint: …”) vai para a linha de baixo, a carreira fica curta
      const cut = b.text.slice(20).search(/\s(?:Hint|Tip|Note|Dica|Nota|Obs\.?|Consejo)\s*:/i);
      const main = cut < 0 ? b.text : b.text.slice(0, cut + 20), tip = cut < 0 ? '' : b.text.slice(cut + 21).trim();
      out.push(`${lab(b.word, b.n)}${b.n2 ? `-${b.n2}` : MEAS.test(main) ? '-?' : ''}: ${main}`);
      if (tip) out.push(tip.replace(/\s+(?=(?:Hint|Tip|Note|Dica|Nota)\s*:)/gi, '\n'));
    }
  }

  // fotos: legenda ("Row 5") perto da foto; senão, a carreira mais perto na mesma página
  const rows = secs.flatMap(s => s.blocks.filter(b => b.t === 'row'));
  const photos = [];
  pages.forEach((p, pi) => {
    const imgs = [...p.imgs].sort((a, b) => a.y - b.y || a.x - b.x);
    const used = new Set();
    for (const im of imgs) {
      let row = null;
      const cap = caps.find(c => c.pg === pi && c.y >= im.y + im.h - 4 && c.y <= im.y + im.h + med * 3);
      if (cap) {
        const band = imgs.filter(o => Math.abs((o.y + o.h) - (im.y + im.h)) < med * 2).sort((a, b) => a.x - b.x);
        const n = cap.nums[Math.min(band.indexOf(im), cap.nums.length - 1)];
        if (n != null) {
          const before = rows.filter(r => r.pg < pi || (r.pg === pi && r.y0 <= im.y + im.h + med * 3));
          const ctx = before[before.length - 1]?.sec;
          row = rows.find(r => r.sec === ctx && (r.n === n || (r.n2 && n >= r.n && n <= r.n2))) || rows.find(r => r.n === n);
        }
      }
      if (!row) {
        let best = null, bd = Infinity;
        for (const r of rows) {
          if (r.pg !== pi) continue;
          const d = im.y > r.y1 ? im.y - r.y1 : r.y0 > im.y + im.h ? r.y0 - (im.y + im.h) : 0;
          if (d < bd) { bd = d; best = r; }
        }
        row = best && bd < p.h * 0.35 ? best : null;
      }
      const k = `${pi}:${Math.round(im.x)}:${Math.round(im.y)}`; if (used.has(k)) continue; used.add(k);
      photos.push({ blob: im.blob, w: im.w, h: im.h, key: row ? photoKey(row.sec.title, row.n) : '', label: row ? lab(row.word, row.n) : '', part: row?.sec.title || '' });
    }
  });
  const opts = rows.map(r => ({ key: photoKey(r.sec.title, r.n), label: `${r.sec.title ? r.sec.title.slice(0, 24) + ' · ' : ''}${lab(r.word, r.n)}`, short: lab(r.word, r.n) }));
  return { text: out.join('\n').replace(/\n{3,}/g, '\n\n').trim(), photos, lang, rows: rows.length, opts, ...credits(pages) };
}
