// Leitor de PDF do Mandalando (usa o pdf.js, guardado no próprio app para funcionar sem internet).
// Páginas em rolagem vertical, zoom de pinça, lembra a posição e tem uma régua de leitura
// (faixa transparente) que marca a linha da receita e desce a cada carreira contada.

let lib = null;
export async function pdfjs() {
  if (lib) return lib;
  lib = await import('./vendor/pdfjs/pdf.min.mjs');
  lib.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  return lib;
}
async function loadDoc(blob) {
  const L = await pdfjs();
  return L.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), standardFontDataUrl: new URL('./vendor/pdfjs/standard_fonts/', import.meta.url).href, isEvalSupported: false }).promise;
}

// Miniatura da 1ª página (capa da receita) e número de páginas.
export async function pdfInfo(blob, width = 480) {
  const doc = await loadDoc(blob);
  try {
    const page = await doc.getPage(1);
    const v1 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: width / v1.width });
    const cv = document.createElement('canvas');
    cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    const thumb = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.8));
    return { thumb, pages: doc.numPages, meta: await pdfMeta(doc) };
  } finally { doc.destroy(); }
}

// Dados que o PDF traz (quando o autor preencheu): título, autoria, assunto, palavras-chave e o 1º link.
const clean = v => String(v ?? '').replace(/\0/g, '').replace(/\s+/g, ' ').trim();
async function pdfMeta(doc) {
  const out = { title: '', author: '', subject: '', keywords: [], link: '' };
  try {
    const { info = {}, metadata } = await doc.getMetadata();
    const x = k => { try { const v = metadata?.get(k); return Array.isArray(v) ? v.join(', ') : v; } catch { return ''; } };
    let t = clean(info.Title || x('dc:title')).replace(/^microsoft (word|powerpoint) - /i, '').replace(/\.(docx?|pages|indd|odt|pdf|pptx?)$/i, '').trim();
    if (t.length > 2 && t.length <= 120 && !/^(untitled|sem t[ií]tulo|documento?\s*\d*|title|t[ií]tulo|pdf|layout \d+|apresentação\d*)$/i.test(t)) out.title = t;
    const a = clean(info.Author || x('dc:creator'));
    if (a.length > 1 && a.length <= 80 && !/^(user|admin|administrator|owner|usu[aá]rio|unknown|microsoft|pc|dell|hp|lenovo|samsung)$/i.test(a)) out.author = a;
    const sj = clean(info.Subject || x('dc:description'));
    if (sj && sj.length <= 500 && sj.toLowerCase() !== out.title.toLowerCase()) out.subject = sj;
    out.keywords = [...new Set(clean(info.Keywords || x('pdf:Keywords')).split(/[,;]+/).map(k => k.trim().toLowerCase()).filter(k => k && k.length <= 30))].slice(0, 8);
  } catch { /* PDF sem dados: tudo bem */ }
  try { // primeiro link clicável das 2 primeiras páginas (site da designer, Ravelry…)
    for (let i = 1; i <= Math.min(2, doc.numPages) && !out.link; i++) {
      const an = await (await doc.getPage(i)).getAnnotations();
      out.link = an.map(a => a.url || '').find(u => /^https?:\/\//i.test(u)) || '';
    }
  } catch { /* sem links */ }
  return out;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Abre o PDF dentro de `root` (um elemento com rolagem).
 * state: { page, frac, zoom, ruler: { on, page, y, h } }   (page começa em 0; y e h em fração da altura da página)
 * onState(state): chamado (com intervalo) quando a posição, o zoom ou a régua mudam.
 */
/* opts: { marks, onMarks(list, info), onMarkTap(id) }
   marcação: {id, page, x, y, w, h, color, note}   desenho do lápis: {id, type: 'pen', page, color, pts: [[x, y], …]}   (frações da página) */
export async function openReader(root, blob, state = {}, onState = () => {}, opts = {}) {
  const doc = await loadDoc(blob);
  const n = doc.numPages;
  const st = { page: 0, frac: 0, zoom: 1, ...state, ruler: { on: false, page: 0, y: 0.1, h: 0.04, ...(state.ruler || {}) } };
  // altura padrão dos Ajustes, a menos que a pessoa tenha mudado a altura nesta receita (alça)
  if (state.defH && !st.ruler.custom) st.ruler.h = state.defH;
  delete st.defH;
  st.zoom = clamp(+st.zoom || 1, 1, 5);
  const GAP = 10;
  const inner = document.createElement('div'); inner.className = 'rd-pages';
  root.replaceChildren(inner);
  // tamanhos das páginas (para a rolagem ficar certa antes de desenhar)
  const pages = [];
  for (let i = 1; i <= n; i++) {
    const pg = await doc.getPage(i);
    const v = pg.getViewport({ scale: 1 });
    const el = document.createElement('div'); el.className = 'rd-page'; el.dataset.i = i - 1;
    inner.append(el);
    pages.push({ pg, w: v.width, h: v.height, el, canvas: null, drawn: 0, task: null });
  }
  const ruler = document.createElement('div'); ruler.className = 'rd-ruler'; ruler.innerHTML = '<span class="rd-grip" aria-hidden="true"></span>';
  ruler.setAttribute('role', 'slider'); ruler.setAttribute('aria-label', 'Régua de leitura');
  inner.append(ruler);

  let baseW = 0, tops = [], heights = [];
  function layout() {
    baseW = Math.max(200, root.clientWidth - 16);
    let y = 8;
    tops = []; heights = [];
    for (const p of pages) {
      const w = baseW * st.zoom, h = w * p.h / p.w;
      p.el.style.cssText = `top:${y}px;width:${w}px;height:${h}px`;
      tops.push(y); heights.push(h); y += h + GAP;
    }
    inner.style.height = y + 'px';
    inner.style.width = baseW * st.zoom + 16 + 'px';
    placeRuler();
  }
  const posFromScroll = () => {
    const t = root.scrollTop;
    let i = 0; while (i < n - 1 && tops[i + 1] <= t + 1) i++;
    return { page: i, frac: clamp((t - tops[i]) / heights[i], 0, 1) };
  };
  const scrollToPos = (page, frac) => { root.scrollTop = tops[clamp(page, 0, n - 1)] + frac * heights[clamp(page, 0, n - 1)]; };

  /* ---------- desenho das páginas (só as visíveis) ---------- */
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  async function draw(p) {
    const want = st.zoom;
    if (p.drawn === want || p.task) return;
    const scale = (baseW * want / p.w) * dpr;
    const maxPx = 16e6, k = Math.min(1, Math.sqrt(maxPx / (p.w * p.h * scale * scale)));
    const vp = p.pg.getViewport({ scale: scale * k });
    const cv = document.createElement('canvas');
    cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    p.task = p.pg.render({ canvasContext: ctx, viewport: vp });
    try { await p.task.promise; } catch { p.task = null; return; }
    p.task = null;
    if (st.zoom !== want) return draw(p);
    p.canvas?.remove(); p.canvas = cv; p.el.append(cv); p.drawn = want;
  }
  function visible() {
    const a = root.scrollTop - root.clientHeight, b = root.scrollTop + root.clientHeight * 2;
    return pages.filter((p, i) => tops[i] + heights[i] >= a && tops[i] <= b);
  }
  function drawVisible() {
    const vis = new Set(visible());
    for (const p of pages) if (!vis.has(p) && p.canvas && Math.abs(pages.indexOf(p) - posFromScroll().page) > 4) { p.canvas.remove(); p.canvas = null; p.drawn = 0; }
    for (const p of vis) draw(p);
  }

  /* ---------- posição salva ---------- */
  let saveT = null;
  const emit = () => { clearTimeout(saveT); saveT = setTimeout(() => onState(JSON.parse(JSON.stringify(st))), 400); };
  let rafScroll = 0;
  root.addEventListener('scroll', () => {
    if (rafScroll) return;
    rafScroll = requestAnimationFrame(() => { rafScroll = 0; Object.assign(st, posFromScroll()); drawVisible(); emit(); });
  }, { passive: true });

  /* ---------- zoom (pinça, Ctrl+roda, botões) ---------- */
  function setZoom(z, cx = root.clientWidth / 2, cy = root.clientHeight / 2) {
    z = clamp(z, 1, 5); if (Math.abs(z - st.zoom) < 0.01) return;
    const k = z / st.zoom;
    const ax = root.scrollLeft + cx, ay = root.scrollTop + cy; // ponto que fica parado
    st.zoom = z; layout();
    root.scrollLeft = ax * k - cx; root.scrollTop = (ay - 8) * k + 8 - cy;
    for (const p of pages) p.drawn = p.drawn && -1;
    Object.assign(st, posFromScroll()); drawVisible(); emit();
  }
  const pts = new Map(); let pinch = null;
  root.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) startPinch(); });
  root.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) { const d = dist(); const s = clamp(pinch.z0 * d / pinch.d0, 1, 5) / st.zoom; inner.style.transformOrigin = `${pinch.ox}px ${pinch.oy}px`; inner.style.transform = `scale(${s})`; pinch.s = s; }
  });
  const endPt = e => {
    if (!pts.delete(e.pointerId) || !pinch) return;
    const { s, cx, cy } = pinch; pinch = null; inner.style.transform = '';
    setZoom(st.zoom * s, cx, cy);
  };
  root.addEventListener('pointerup', endPt); root.addEventListener('pointercancel', endPt);
  const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  function startPinch() {
    const [a, b] = [...pts.values()], r = root.getBoundingClientRect();
    const cx = (a.x + b.x) / 2 - r.left, cy = (a.y + b.y) / 2 - r.top;
    pinch = { d0: dist(), z0: st.zoom, s: 1, cx, cy, ox: root.scrollLeft + cx, oy: root.scrollTop + cy };
  }
  root.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); const r = root.getBoundingClientRect(); setZoom(st.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top); }, { passive: false });

  /* ---------- régua de leitura ---------- */
  function placeRuler() {
    const R = st.ruler;
    ruler.hidden = !R.on;
    if (!R.on || !tops.length) return;
    R.page = clamp(R.page, 0, n - 1); R.h = clamp(R.h, 0.008, 0.5); R.y = clamp(R.y, 0, 1 - R.h);
    const i = R.page, w = baseW * st.zoom;
    ruler.style.cssText = `top:${tops[i] + R.y * heights[i]}px;height:${R.h * heights[i]}px;width:${w}px`;
  }
  function rulerIntoView() {
    const top = parseFloat(ruler.style.top), h = parseFloat(ruler.style.height);
    const a = root.scrollTop, b = a + root.clientHeight;
    if (top < a + 40 || top + h > b - 120) root.scrollTo({ top: top - root.clientHeight * 0.35, behavior: 'smooth' });
  }
  // arrastar a régua (ou a alça, para mudar a altura)
  let drag = null;
  ruler.addEventListener('pointerdown', e => {
    e.stopPropagation(); ruler.setPointerCapture(e.pointerId);
    drag = { resize: e.target.classList.contains('rd-grip'), y0: e.clientY, top0: parseFloat(ruler.style.top), h0: parseFloat(ruler.style.height) };
  });
  ruler.addEventListener('pointermove', e => {
    if (!drag) return; e.preventDefault();
    const dy = e.clientY - drag.y0;
    const R = st.ruler;
    if (drag.resize) { R.h = clamp((drag.h0 + dy) / heights[R.page], 0.008, 0.5); R.custom = true; }
    else {
      const y = drag.top0 + dy;
      let i = 0; while (i < n - 1 && tops[i + 1] <= y + 1) i++;
      R.page = i; R.y = clamp((y - tops[i]) / heights[i], 0, 1 - R.h);
    }
    placeRuler();
  });
  const dragEnd = () => { if (drag) { drag = null; emit(); } };
  ruler.addEventListener('pointerup', dragEnd); ruler.addEventListener('pointercancel', dragEnd);
  // toque duplo numa página: leva a régua até ali
  inner.addEventListener('dblclick', e => {
    if (!st.ruler.on || e.target.closest('.rd-ruler')) return;
    const r = inner.getBoundingClientRect(), y = e.clientY - r.top;
    let i = 0; while (i < n - 1 && tops[i + 1] <= y) i++;
    st.ruler.page = i; st.ruler.y = clamp((y - tops[i]) / heights[i] - st.ruler.h / 2, 0, 1 - st.ruler.h); placeRuler(); emit();
  });
  function rulerStep(d) {
    const R = st.ruler; if (!R.on) return;
    R.y += d * R.h;
    if (R.y > 1 - R.h + 1e-6) { if (R.page < n - 1) { R.page++; R.y = 0.04; } else R.y = 1 - R.h; }
    else if (R.y < -1e-6) { if (R.page > 0) { R.page--; R.y = 1 - R.h - 0.04; } else R.y = 0; }
    placeRuler(); rulerIntoView(); emit();
  }
  function setRuler(on) {
    const R = st.ruler; R.on = on;
    if (on) { // aparece onde a pessoa está olhando
      const p = posFromScroll(); const mid = root.scrollTop + root.clientHeight * 0.35;
      let i = p.page; while (i < n - 1 && tops[i + 1] <= mid) i++;
      if (!(R.page === i && R.y >= 0)) { R.page = i; R.y = clamp((mid - tops[i]) / heights[i], 0, 1 - R.h); }
    }
    placeRuler(); emit();
  }

  /* ---------- marca-texto ---------- */
  let marks = (opts.marks || []).map(m => ({ ...m })), tool = null, markColor = 'amarelo', penColor = 'preto', drawing = null, erasing = null;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const VW = 1000; // desenhos: largura da página = 1000 unidades (o traço engrossa junto com o zoom)
  const vh = p => VW * p.h / p.w;
  const pathD = (p, pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${(x * VW).toFixed(1)} ${(y * vh(p)).toFixed(1)}`).join('') + (pts.length === 1 ? 'l0.1 0' : '');
  function inkLayer(p) {
    let svg = p.el.querySelector(':scope > svg.rd-ink');
    if (!svg) { svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('class', 'rd-ink'); svg.setAttribute('viewBox', `0 0 ${VW} ${vh(p)}`); svg.setAttribute('preserveAspectRatio', 'none'); p.el.append(svg); }
    return svg;
  }
  function penPath(p, m) { const el = document.createElementNS(SVGNS, 'path'); el.setAttribute('d', pathD(p, m.pts)); el.setAttribute('class', `pen-${m.color || 'preto'}`); el.dataset.id = m.id; return el; }
  function renderMarks() {
    for (const el of inner.querySelectorAll('.rd-mark')) el.remove();
    for (const svg of inner.querySelectorAll('svg.rd-ink')) svg.replaceChildren();
    for (const m of marks) {
      const p = pages[m.page]; if (!p) continue;
      if (m.type === 'pen') { inkLayer(p).append(penPath(p, m)); continue; }
      const el = document.createElement('div');
      el.className = `rd-mark mk-${m.color || 'amarelo'}${m.note ? ' hasnote' : ''}`; el.dataset.id = m.id;
      el.style.cssText = `left:${m.x * 100}%;top:${m.y * 100}%;width:${m.w * 100}%;height:${m.h * 100}%`;
      if (m.note) el.title = m.note;
      p.el.append(el);
    }
  }
  const pageAt = e => { const el = e.target.closest?.('.rd-page'); return el ? pages[+el.dataset.i] : null; };
  const fracIn = (p, e) => { const r = p.el.getBoundingClientRect(); return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1) }; };
  // borracha: o que está sob o dedo (marcação: dentro do retângulo; desenho: perto do traço)
  function hitAt(p, f) {
    const i = pages.indexOf(p), k = p.h / p.w, tol = 0.02;
    return marks.filter(m => {
      if (m.page !== i) return false;
      if (m.type !== 'pen') return f.x >= m.x - tol / 2 && f.x <= m.x + m.w + tol / 2 && f.y >= m.y - tol / k && f.y <= m.y + m.h + tol / k;
      for (let j = 0; j < m.pts.length; j++) {
        const [x1, y1] = m.pts[j], [x2, y2] = m.pts[j + 1] || m.pts[j];
        const ax = f.x - x1, ay = (f.y - y1) * k, bx = x2 - x1, by = (y2 - y1) * k, L = bx * bx + by * by;
        const t = L ? Math.max(0, Math.min(1, (ax * bx + ay * by) / L)) : 0;
        if (Math.hypot(ax - t * bx, ay - t * by) < tol) return true;
      }
      return false;
    });
  }
  function eraseAt(e) {
    const p = pageAt(e) || (document.elementFromPoint(e.clientX, e.clientY)?.closest('.rd-page') && pages[+document.elementFromPoint(e.clientX, e.clientY).closest('.rd-page').dataset.i]);
    if (!p) return;
    const hit = hitAt(p, fracIn(p, e)); if (!hit.length) return;
    const ids = new Set(hit.map(m => m.id)); marks = marks.filter(m => !ids.has(m.id)); erasing.n += ids.size; renderMarks();
  }
  inner.addEventListener('pointerdown', e => {
    if (!tool || e.button > 0 || e.target.closest('.rd-ruler')) return;
    if (tool === 'mark' && e.target.closest('.rd-mark')) return; // tocar numa marcação abre a anotação
    const p = pageAt(e); if (!p) return;
    e.preventDefault(); inner.setPointerCapture?.(e.pointerId);
    if (tool === 'erase') { erasing = { id: e.pointerId, before: marks.map(m => ({ ...m })), n: 0 }; eraseAt(e); return; }
    const a = fracIn(p, e);
    if (tool === 'pen') { const el = penPath(p, { pts: [[a.x, a.y]], color: penColor }); el.classList.add('live'); inkLayer(p).append(el); drawing = { pen: true, p, pts: [[a.x, a.y]], el, id: e.pointerId }; return; }
    const el = document.createElement('div'); el.className = `rd-mark drawing mk-${markColor}`; p.el.append(el);
    drawing = { p, a, b: a, el, id: e.pointerId };
  });
  inner.addEventListener('pointermove', e => {
    if (erasing && e.pointerId === erasing.id) { if (pts.size > 1) return; for (const ev of e.getCoalescedEvents?.() || [e]) eraseAt(ev); return; }
    if (!drawing || e.pointerId !== drawing.id) return;
    if (pts.size > 1) { drawing.el.remove(); drawing = null; return; } // dois dedos: é zoom
    if (drawing.pen) {
      for (const ev of e.getCoalescedEvents?.() || [e]) {
        const f = fracIn(drawing.p, ev), [lx, ly] = drawing.pts[drawing.pts.length - 1];
        if (Math.hypot(f.x - lx, (f.y - ly) * drawing.p.h / drawing.p.w) > 0.0035) drawing.pts.push([f.x, f.y]);
      }
      drawing.el.setAttribute('d', pathD(drawing.p, drawing.pts)); return;
    }
    drawing.b = fracIn(drawing.p, e); const r = markRect(drawing);
    drawing.el.style.cssText = `left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%`;
  });
  const markRect = d => {
    const x = Math.min(d.a.x, d.b.x), w = Math.abs(d.a.x - d.b.x);
    let y = Math.min(d.a.y, d.b.y), h = Math.abs(d.a.y - d.b.y);
    const lineH = 0.024 * (d.p.w / d.p.h) / 0.77; // passar o dedo na linha: altura de uma linha de texto
    if (h < lineH) { const mid = (d.a.y + d.b.y) / 2; h = lineH; y = clamp(mid - h / 2, 0, 1 - h); }
    return { x, y, w, h };
  };
  const r4 = v => Math.round(v * 1000) / 1000;
  const endDraw = e => {
    if (erasing && e.pointerId === erasing.id) { const er = erasing; erasing = null; if (er.n) opts.onMarks?.(marks.map(m => ({ ...m })), { erased: er.n, before: er.before }); return; }
    if (!drawing || e.pointerId !== drawing.id) return;
    const d = drawing; drawing = null; d.el.remove();
    if (d.pen) {
      marks.push({ id: Math.random().toString(36).slice(2, 10), type: 'pen', page: pages.indexOf(d.p), color: penColor, pts: d.pts.map(([x, y]) => [r4(x), r4(y)]) });
      renderMarks(); opts.onMarks?.(marks.map(m => ({ ...m }))); return;
    }
    const r = markRect(d);
    if (r.w < 0.03) return; // toque sem arrastar
    marks.push({ id: Math.random().toString(36).slice(2, 10), page: pages.indexOf(d.p), ...r, color: markColor, note: '' });
    renderMarks(); opts.onMarks?.(marks.map(m => ({ ...m })));
  };
  inner.addEventListener('pointerup', endDraw);
  inner.addEventListener('pointercancel', e => {
    if (drawing && e.pointerId === drawing.id) { drawing.el.remove(); drawing = null; }
    if (erasing && e.pointerId === erasing.id) endDraw(e);
  });
  inner.addEventListener('click', e => { if (tool === 'pen' || tool === 'erase') return; const m = e.target.closest('.rd-mark'); if (m && !m.classList.contains('drawing')) opts.onMarkTap?.(m.dataset.id); });
  // ferramenta: null (rolar), 'mark' (marca-texto), 'pen' (lápis) ou 'erase' (borracha)
  function setTool(t, color) {
    tool = t || null;
    if (color && t === 'pen') penColor = color; else if (color && t === 'mark') markColor = color;
    root.classList.toggle('marking', !!tool);
    root.dataset.tool = tool || '';
  }
  const setMarkMode = (on, color) => setTool(on ? 'mark' : null, color);
  function setMarks(list) { marks = list.map(m => ({ ...m })); renderMarks(); }
  function goTo(page, y) { scrollToPos(page, clamp(y - 0.08, 0, 1)); }

  const ro = new ResizeObserver(() => { const pos = posFromScroll(); const w = Math.max(200, root.clientWidth - 16); if (Math.abs(w - baseW) < 2) return; for (const p of pages) p.drawn = p.drawn && -1; layout(); scrollToPos(pos.page, pos.frac); drawVisible(); });
  layout();
  scrollToPos(st.page, st.frac);
  drawVisible();
  renderMarks();
  ro.observe(root);

  return {
    pages: n,
    get state() { return JSON.parse(JSON.stringify(st)); },
    zoomBy: f => setZoom(st.zoom * f),
    rulerStep, setRuler, setMarkMode, setTool, setMarks, goTo,
    destroy() { ro.disconnect(); clearTimeout(saveT); onState(JSON.parse(JSON.stringify(st))); for (const p of pages) p.task?.cancel(); doc.destroy(); root.replaceChildren(); },
  };
}
