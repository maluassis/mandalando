// Conversão entre os registros do app e as notas Markdown do Obsidian.
// As notas guardam tudo: o que está no topo (propriedades) e as seções Notas, Diário e Fotos.
// O que a Amanda escrever além disso (outras propriedades, outras seções) é preservado.

const STATUS_MD = { andamento: 'em andamento', pausado: 'pausado', planejado: 'planejado', finalizado: 'finalizado' };
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const statusFromMd = s => {
  const n = norm(s);
  if (!n) return 'andamento';
  if (n.startsWith('arquiv')) return 'arquivado';
  if (n.includes('andamento') || n === 'fazendo') return 'andamento';
  if (n.startsWith('paus')) return 'pausado';
  if (n.startsWith('planej') || n.startsWith('quero')) return 'planejado';
  if (n.startsWith('finaliz') || n.startsWith('pront') || n.startsWith('conclu')) return 'finalizado';
  return 'andamento';
};

/* ---------- nomes de arquivo ---------- */
export const fileName = s => (String(s ?? '').replace(/[\\/:*?"<>|#^[\]]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Sem título');

/* ---------- YAML simples (o que o Obsidian grava nas propriedades) ---------- */
const needsQuote = s => s === '' || /^\d{4}-\d\d-\d\d$/.test(s) ? false : /^[\s\-?:,[\]{}#&*!|>'"%@`]|: | #|^(true|false|null|yes|no|~)$|^[\d.+-]+$/i.test(s) || /\s$/.test(s) || s.includes('\n');
const yval = v => {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  const s = String(v);
  return needsQuote(s) ? JSON.stringify(s) : s;
};
const ydate = v => (/^\d{4}-\d\d-\d\d$/.test(v || '') ? v : '');
function unquote(s) {
  s = s.trim();
  if (s.startsWith('"') && s.endsWith('"') && s.length > 1) { try { return JSON.parse(s); } catch { return s.slice(1, -1); } }
  if (s.startsWith("'") && s.endsWith("'") && s.length > 1) return s.slice(1, -1).replace(/''/g, "'");
  return s.replace(/\s+#.*$/, '');
}
function scalar(s) {
  const t = s.trim();
  if (t === '' || t === '~' || t === 'null') return '';
  if (t.startsWith('[') && t.endsWith(']')) return t.slice(1, -1).split(',').map(unquote).map(x => x.trim()).filter(Boolean);
  return unquote(t);
}
// Lê o bloco de propriedades em uma lista ordenada de { key, value, raw }.
export const fmtEdited = ms => { if (!ms) return ''; const d = new Date(ms), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
const parseEdited = v => { const t = String(v ?? '').trim(); const ms = t ? Date.parse(t) : NaN; return { edited: Number.isFinite(ms) ? ms : 0, editedRaw: t }; };
export function parseFront(text) {
  const m = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!m) return { entries: [], body: text, had: false };
  const lines = m[1].split(/\r?\n/), entries = [];
  for (let i = 0; i < lines.length; i++) {
    const km = lines[i].match(/^([^\s#:][^:]*?):(?:\s+(.*)|\s*)$/);
    if (!km) { if (entries.length) entries[entries.length - 1].raw.push(lines[i]); continue; }
    const e = { key: km[1].trim(), raw: [lines[i]], value: scalar(km[2] ?? '') };
    while (i + 1 < lines.length && /^(\s+|-\s|-$)/.test(lines[i + 1])) {
      i++; e.raw.push(lines[i]);
      const li = lines[i].match(/^\s*-\s*(.*)$/);
      if (li) { if (!Array.isArray(e.value)) e.value = []; const v = scalar(li[1]); if (v !== '') e.value.push(v); }
    }
    entries.push(e);
  }
  return { entries, body: text.slice(m[0].length), had: true };
}
const getF = (entries, k) => entries.find(e => e.key === k)?.value;
const str = v => Array.isArray(v) ? v.join(', ') : String(v ?? '');
const num = v => { const n = parseInt(str(v), 10); return Number.isFinite(n) && n >= 0 ? n : 0; };
const list = v => (Array.isArray(v) ? v : v ? [v] : []).map(x => String(x).trim()).filter(Boolean);
function writeFront(known, entries, order) {
  // known: [key, value] na ordem desejada. Chaves desconhecidas das notas ficam como estavam.
  const out = ['---'];
  const knownKeys = new Set(order);
  for (const [k, v] of known) {
    if (Array.isArray(v)) { if (!v.length) { out.push(`${k}: []`); continue; } out.push(`${k}:`); for (const x of v) out.push(`  - ${yval(x)}`); }
    else out.push(`${k}: ${yval(v)}`.replace(/ $/, ''));
  }
  for (const e of entries) if (!knownKeys.has(e.key)) out.push(...e.raw);
  out.push('---');
  return out.join('\n');
}

/* ---------- seções do corpo ---------- */
const SEC = { notas: 'notas', diario: 'diario', fotos: 'fotos', 'anotacoes no pdf': 'marcas' };
function splitSections(body) {
  const lines = body.split(/\r?\n/);
  const out = { pre: [], notas: null, diario: null, fotos: null, marcas: null, extra: [] };
  let cur = out.pre, curKey = 'pre';
  for (const l of lines) {
    const h = l.match(/^##\s+(.+?)\s*#*\s*$/);
    if (h) {
      const k = SEC[norm(h[1])];
      if (k && out[k] === null) { out[k] = []; cur = out[k]; curKey = k; continue; }
      curKey = 'extra'; cur = out.extra;
    }
    cur.push(l);
  }
  // título "# Nome" no começo é gerado pelo app, não é conteúdo
  while (out.pre.length && !out.pre[0].trim()) out.pre.shift();
  if (out.pre[0] && /^#\s/.test(out.pre[0])) out.pre.shift();
  const trimBlock = a => (a || []).join('\n').replace(/^\s*\n/, '').replace(/\s+$/, '');
  return { pre: trimBlock(out.pre), notas: trimBlock(out.notas), diario: out.diario || [], fotos: out.fotos || [], marcas: out.marcas, extra: trimBlock(out.extra) };
}

/* ---------- duração ---------- */
export const fmtDur = m => { m = Math.round(+m || 0); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? String(r).padStart(2, '0') : ''}` : `${r} min`; };
export function parseDur(s) {
  const t = norm(s).replace(/\s+/g, '');
  let m = t.match(/^(\d+)h(?:(\d+)(?:min|m)?)?$/); if (m) return +m[1] * 60 + (+m[2] || 0);
  m = t.match(/^(\d+)(?:min|m|minutos?)$/); if (m) return +m[1];
  return null;
}

/* ---------- projeto ---------- */
// Linhas: "marca Círculo; cor Rosa chá; código 3526; lote 12; espessura 4 fios; quantidade 2 novelos"
const YK = [['brand', 'marca'], ['color', 'cor'], ['code', 'código'], ['lot', 'lote'], ['weight', 'espessura'], ['qty', 'quantidade']];
export const yarnToMd = y => YK.filter(([k]) => y[k]).map(([k, l]) => `${l} ${y[k]}`).join('; ');
export function yarnFromMd(s) {
  const y = { brand: '', color: '', code: '', lot: '', weight: '', qty: '' };
  const parts = String(s).split(';').map(x => x.trim()).filter(Boolean);
  parts.forEach((p, i) => {
    const hit = YK.find(([, l]) => norm(p).startsWith(norm(l) + ' ') || norm(p) === norm(l));
    if (hit) y[hit[0]] ||= p.slice(hit[1].length).trim();
    else if (i === 0 && !y.brand) y.brand = p;
    else y.qty = [y.qty, p].filter(Boolean).join('; ');
  });
  return y;
}

// photos: [{ id, date, caption, final, vpath }]  (vpath = caminho dentro do cofre)
export function projectToMd(p, sessions, photos, keep = {}, extra = {}) {
  const c = p.counters || {};
  const pt = p.pattern || {};
  const cover = photos.find(f => f.id === p.coverId) || null;
  const known = [
    ['mandalando', 'projeto'], ['mandalando_id', p.id], ['status', p.deleted ? 'arquivado' : (STATUS_MD[p.status] || 'em andamento')],
    ['inicio', ydate(p.startDate)], ['fim', ydate(p.endDate)],
    ['receita', pt.title || ''], ['receita_origem', pt.source || ''], ['receita_autoria', pt.author || ''], ['receita_link', pt.link || ''],
    ['linhas', (p.yarns || []).map(yarnToMd).filter(Boolean)], ['agulha', p.hooks || ''],
    ['carreira', c.rows || 0], ['pontos', c.stitches || 0], ['meta_carreiras', c.rowGoal || 0], ['meta_pontos', c.stitchGoal || 0],
    ['capa', cover?.vpath ? `[[${cover.vpath}]]` : ''],
    ['receita_salva', extra.recipeLink ? `[[${extra.recipeLink}]]` : ''],
    ['minutos', sessions.reduce((t, s) => t + (+s.minutes || 0), 0)],
    ['editado', fmtEdited(p.updatedAt)],
  ];
  const order = known.map(k => k[0]);
  const front = writeFront(known, keep.entries || [], order);
  const sess = [...sessions].sort((a, b) => (b.date + (b.start || '')).localeCompare(a.date + (a.start || '')));
  const diary = sess.map(s => {
    const rr = (s.rowsFrom !== '' && s.rowsFrom != null && s.rowsTo !== '' && s.rowsTo != null) ? `carreiras ${s.rowsFrom} → ${s.rowsTo}` : '';
    return `- ${[`${s.date}${s.start ? ' ' + s.start : ''}`, fmtDur(s.minutes), rr, (s.note || '').replace(/\s*\n\s*/g, ' ')].filter(Boolean).join(' · ')} %%s:${s.id}%%`;
  });
  const ph = [...photos].filter(f => f.vpath).sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.createdAt || 0) - (b.createdAt || 0)).map(f =>
    `- ![[${f.vpath}|260]] ${[f.date, (f.caption || '').replace(/\s*\n\s*/g, ' '), f.final ? 'final' : ''].filter(Boolean).join(' · ')} %%f:${f.id}%%`);
  const parts = [front];
  if (keep.pre) parts.push(keep.pre);
  parts.push('## Notas', p.notes || '', '## Diário', [...diary, ...(keep.diaryExtra || [])].join('\n'), '## Fotos', [...ph, ...(keep.photoExtra || [])].join('\n'));
  // marcações do PDF feitas pelo projeto (só existe quando o projeto tem as suas)
  if (p.marks && extra.partIds?.length) parts.push('## Anotações no PDF', marksToMd({ marks: p.marks, parts: extra.partIds.map(id => ({ id })) }).replace(/^## .*\n?/, ''));
  if (keep.extra) parts.push(keep.extra);
  return parts.join('\n\n').replace(/\n{3,}/g, '\n\n').replace(/\s*$/, '\n');
}

export function projectFromMd(text, name) {
  const { entries, body } = parseFront(text);
  const sec = splitSections(body);
  const f = k => getF(entries, k);
  const status = statusFromMd(f('status'));
  const sessions = [], diaryExtra = [];
  for (const l of sec.diario) {
    if (!l.trim()) continue;
    const m = l.match(/^\s*[-*]\s+(\d{4}-\d\d-\d\d)(?:\s+(\d{1,2}:\d\d))?\s*(.*?)\s*(?:%%s:([\w-]+)%%)?\s*$/);
    if (!m) { diaryExtra.push(l); continue; }
    const parts = m[3].replace(/^·\s*/, '').split(/\s+·\s+|^·\s*/).map(x => x.trim()).filter(Boolean);
    let minutes = 0, rowsFrom = '', rowsTo = '';
    if (parts.length && parseDur(parts[0]) !== null) minutes = parseDur(parts.shift());
    if (parts.length) { const r = parts[0].match(/^carreiras?\s+(\d+)\s*(?:→|->|a|até)\s*(\d+)$/i); if (r) { rowsFrom = r[1]; rowsTo = r[2]; parts.shift(); } }
    sessions.push({ id: m[4] || null, date: m[1], start: m[2] || '', minutes, rowsFrom, rowsTo, note: parts.join(' · ') });
  }
  const photos = [], photoExtra = [];
  for (const l of sec.fotos) {
    if (!l.trim()) continue;
    const m = l.match(/^\s*[-*]\s+!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]\s*(.*?)\s*%%f:([\w-]+)%%\s*$/);
    if (!m) { photoExtra.push(l); continue; }
    const parts = m[2].split(/\s+·\s+/).map(x => x.trim()).filter(Boolean);
    let date = '', fin = false;
    if (parts.length && /^\d{4}-\d\d-\d\d$/.test(parts[0])) date = parts.shift();
    if (parts.length && /^(final|⭐\s*final|⭐)$/i.test(parts[parts.length - 1])) { fin = true; parts.pop(); }
    photos.push({ id: m[3], vpath: m[1].trim(), date, caption: parts.join(' · '), final: fin });
  }
  const capa = str(f('capa')).match(/\[\[([^\]|]+)/)?.[1]?.trim() || '';
  return {
    id: str(f('mandalando_id')).trim() || null,
    archived: status === 'arquivado',
    project: {
      name, status: status === 'arquivado' ? 'andamento' : status,
      startDate: ydate(str(f('inicio')).trim()), endDate: ydate(str(f('fim')).trim()),
      pattern: { title: str(f('receita')), source: str(f('receita_origem')), author: str(f('receita_autoria')), link: str(f('receita_link')).trim() },
      yarns: list(f('linhas')).map(yarnFromMd), hooks: str(f('agulha')), notes: sec.notas,
      counters: { rows: num(f('carreira')), stitches: num(f('pontos')), rowGoal: num(f('meta_carreiras')), stitchGoal: num(f('meta_pontos')) },
    },
    coverPath: capa, recipeLink: str(f('receita_salva')).match(/\[\[([^\]|]+)/)?.[1]?.trim() || '', sessions, photos,
    keep: { entries, pre: sec.pre, extra: sec.extra, diaryExtra, photoExtra }, ...parseEdited(f('editado')),
    marksByPart: sec.marcas === null ? null : marksFromLines(sec.marcas).byPart,
  };
}

/* ---------- inspiração ---------- */
export function inspToMd(i, vpath, keep = {}) {
  const img = vpath ? `[[${vpath}]]` : (i.imageUrl || '');
  const known = [['mandalando', 'inspiração'], ['mandalando_id', i.id], ['link', i.url || ''], ['categoria', i.category || ''], ['imagem', img], ['etiquetas', i.tags || []],
    ['criada', i.createdAt ? new Date(i.createdAt).toISOString().slice(0, 10) : ''], ['editado', fmtEdited(i.updatedAt)]];
  if (i.videos?.length) known.splice(3, 0, ['videos', i.videos]);
  if (i.deleted) known.push(['status', 'arquivado']);
  const front = writeFront(known, (keep.entries || []).filter(e => e.key !== 'status' || i.deleted), known.map(k => k[0]).concat('status', 'videos'));
  const pic = vpath ? `![[${vpath}|400]]` : i.imageUrl ? `![](${i.imageUrl})` : '';
  return [front, pic, i.note || ''].filter(Boolean).join('\n\n').replace(/\s*$/, '\n');
}
export function inspFromMd(text, name) {
  const { entries, body } = parseFront(text);
  const f = k => getF(entries, k);
  const lines = body.replace(/^\s+/, '').split(/\r?\n/);
  if (lines[0] && /^!\[/.test(lines[0].trim())) lines.shift();
  const imgRaw = str(f('imagem')).trim();
  const vpath = imgRaw.match(/\[\[([^\]|]+)/)?.[1]?.trim() || '';
  return {
    id: str(f('mandalando_id')).trim() || null,
    archived: statusFromMd(f('status')) === 'arquivado',
    insp: { title: name, url: str(f('link')).trim(), videos: list(f('videos')), category: str(f('categoria')).trim(), tags: list(f('etiquetas')), note: lines.join('\n').trim(), imageUrl: vpath ? '' : (/^https?:\/\//.test(imgRaw) ? imgRaw : '') },
    vpath, keep: { entries }, ...parseEdited(f('editado')),
  };
}

/* ---------- nota do dia: marca croche: true ---------- */
export function markCroche(text) {
  const m = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return '---\ncroche: true\n---\n' + text;
  const fm = m[1];
  if (/^croche:\s*true\s*$/m.test(fm)) return null; // já marcado
  const nfm = /^croche:.*$/m.test(fm) ? fm.replace(/^croche:.*$/m, 'croche: true') : fm + '\ncroche: true';
  return text.replace(m[1], nfm);
}

/* ---------- receita (PDF) ---------- */
// Uma receita pode ter várias partes (vários PDFs, em ordem). Registros antigos guardavam um PDF só em r.pdf.
export function recipeParts(r) {
  if (Array.isArray(r?.parts) && r.parts.length) return r.parts;
  return r && (r.pdf || r.pdfName || r.size) ? [{ id: 'p0', name: r.pdfName || '', pdf: r.pdf || null, size: r.size || 0, pages: r.pages || 0 }] : [];
}
// chave da parte no mapa de sincronização (a 1ª parte dos registros antigos usa a chave antiga)
export const pdfKey = (rid, partId) => !partId || partId === 'p0' ? 'pdf:' + rid : `pdf:${rid}:${partId}`;
/* Marcações do leitor na nota da receita. Uma linha por marcação; o texto depois de ":" é a anotação (pode editar no Obsidian).
   O fim da linha, entre %% %%, guarda a posição: %%mk:id:cor:x,y,w,h%% (frações da página). */
const MK_HEAD = '## Anotações';
const TX_HEAD = '## Receita';
const f4 = n => String(Math.round(n * 10000) / 10000);
function marksToMd(r) {
  const parts = recipeParts(r), lines = [];
  parts.forEach((pt, k) => {
    const yOf = m => m.type === 'pen' ? (m.pts?.[0]?.[1] || 0) : m.y;
    const list = [...(r.marks?.[pt.id] || [])].sort((a, b) => a.page - b.page || yOf(a) - yOf(b));
    for (const m of list) {
      const where = `${parts.length > 1 ? `Parte ${k + 1} · ` : ''}página ${m.page + 1}`;
      if (m.type === 'pen') { lines.push(`- ${where} (desenho) %%pen:${m.id}:${m.color || 'preto'}:${(m.pts || []).map(([x, y]) => `${f4(x)},${f4(y)}`).join(';')}%%`); continue; }
      const note = (m.note || '').replace(/\s*\n\s*/g, ' ').replace(/%%/g, '%').trim();
      lines.push(`- ${where}${note ? `: ${note}` : ' (marcação)'} %%mk:${m.id}:${m.color || 'amarelo'}:${[m.x, m.y, m.w, m.h].map(f4).join(',')}%%`);
    }
  });
  return lines.length ? `${MK_HEAD}\n${lines.join('\n')}` : '';
}
function marksFromLines(lines) {
  const byPart = [], extra = [];
  for (const l of lines) {
    if (!l.trim()) continue;
    const pen = l.match(/^\s*[-*]\s+(?:Parte\s+(\d+)\s*·\s*)?p[áa]gina\s+(\d+).*?%%pen:([\w-]+):(\w+):([\d.,;]+)%%\s*$/i);
    if (pen) {
      const k = Math.max(0, (+pen[1] || 1) - 1), pts = pen[5].split(';').map(s => s.split(',').map(Number)).filter(a => a.length === 2 && a.every(Number.isFinite));
      if (pts.length) (byPart[k] ??= []).push({ id: pen[3], type: 'pen', page: Math.max(0, +pen[2] - 1), color: pen[4], pts });
      continue;
    }
    const m = l.match(/^\s*[-*]\s+(?:Parte\s+(\d+)\s*·\s*)?p[áa]gina\s+(\d+)\s*(?::\s*(.*?)|\(marca[çc][ãa]o\))?\s*%%mk:([\w-]+):(\w+):([\d.]+),([\d.]+),([\d.]+),([\d.]+)%%\s*$/i);
    if (!m) { extra.push(l); continue; }
    const k = Math.max(0, (+m[1] || 1) - 1);
    (byPart[k] ??= []).push({ id: m[4], page: Math.max(0, +m[2] - 1), x: +m[6], y: +m[7], w: +m[8], h: +m[9], color: m[5], note: (m[3] || '').trim() });
  }
  return { byPart, extra };
}
export function recipeToMd(r, pdfPaths, thumbPath, keep = {}) {
  const pdfs = (Array.isArray(pdfPaths) ? pdfPaths : [pdfPaths]).filter(Boolean);
  const known = [['mandalando', 'receita'], ['mandalando_id', r.id], ['categoria', r.category || ''], ['etiquetas', r.tags || []],
    ['autoria', r.author || ''], ['origem', r.source || ''], ['link', r.link || ''], ...(r.videos?.length ? [['videos', r.videos]] : []), ['paginas', r.pages || ''],
    ['pdf', pdfs.length > 1 ? pdfs.map(x => `[[${x}]]`) : pdfs.length ? `[[${pdfs[0]}]]` : ''], ['capa', thumbPath ? `[[${thumbPath}]]` : ''],
    ['criada', r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : ''], ['editado', fmtEdited(r.updatedAt)]];
  if (r.deleted) known.push(['status', 'arquivado']);
  // receita escrita no app: o texto vai numa seção "## Receita"
  if (r.written) known.push(['tipo', 'escrita']);
  if (r.mine) known.push(['autoral', true]);
  if (r.wstatus) known.push(['situacao', r.wstatus]);
  const W_KEYS = ['tipo', 'autoral', 'situacao'];
  const front = writeFront(known, (keep.entries || []).filter(e => (e.key !== 'status' || r.deleted) && (!W_KEYS.includes(e.key) || known.some(k => k[0] === e.key))), known.map(k => k[0]).concat('status', 'videos', ...W_KEYS));
  const mk = [marksToMd(r), ...(keep.mkExtra?.length ? [keep.mkExtra.join('\n')] : [])].filter(Boolean);
  if (mk.length && !mk[0].startsWith(MK_HEAD)) mk.unshift(MK_HEAD);
  const txt = (r.text || '').trim() ? `${TX_HEAD}\n${r.text.replace(/\s+$/, '')}` : '';
  return [front, ...pdfs.map(x => `![[${x}]]`), r.note || '', txt, mk.join('\n')].filter(Boolean).join('\n\n').replace(/\s*$/, '\n');
}
function writtenFrom(f, txLines) {
  const text = txLines.join('\n').replace(/^\n+|\s+$/g, '');
  const written = norm(str(f('tipo'))) === 'escrita' || !!text;
  if (!written) return {};
  const aut = f('autoral');
  return { written: true, text, mine: aut === true || /^(sim|true|yes)$/i.test(str(aut).trim()), wstatus: str(f('situacao')).trim().toLowerCase() };
}
export function recipeFromMd(text, name) {
  const { entries, body } = parseFront(text);
  const f = k => getF(entries, k);
  const link = v => str(v).match(/\[\[([^\]|]+)/)?.[1]?.trim() || '';
  const lines = body.split(/\r?\n/);
  const fromProp = (Array.isArray(f('pdf')) ? f('pdf') : [f('pdf')]).map(link).filter(Boolean);
  const fromBody = [];
  const rest = [];
  const mkLines = [], txLines = [];
  let inMk = false, inTx = false;
  for (const l of lines) {
    if (/^##\s+anota[çc][õo]es\s*$/i.test(l.trim())) { inMk = true; inTx = false; continue; }
    // texto da receita escrita: vai até "## Anotações" ou o fim (pode ter "## Parte" dentro)
    if (!inMk && !inTx && /^##\s+receita\s*$/i.test(l.trim())) { inTx = true; continue; }
    if (inTx) { txLines.push(l); continue; }
    if (inMk && /^#{1,2}\s/.test(l)) inMk = false;
    if (inMk) { mkLines.push(l); continue; }
    const m = l.trim().match(/^!\[\[([^\]|]+\.pdf)(?:[|#][^\]]*)?\]\]$/i);
    if (m) { fromBody.push(m[1].trim()); continue; }
    rest.push(l);
  }
  const mk = marksFromLines(mkLines);
  // a ordem das partes é a da propriedade; PDFs só embutidos no texto entram depois
  const pdfs = [...fromProp];
  for (const x of fromBody) if (!pdfs.some(y => y.toLowerCase() === x.toLowerCase())) pdfs.push(x);
  return {
    id: str(f('mandalando_id')).trim() || null,
    archived: statusFromMd(f('status')) === 'arquivado',
    recipe: { title: name, ...writtenFrom(f, txLines), category: str(f('categoria')).trim(), tags: list(f('etiquetas')), author: str(f('autoria')), source: str(f('origem')), link: str(f('link')).trim(), videos: list(f('videos')), note: rest.join('\n').trim(), ...(+str(f('paginas')) > 0 ? { pages: +str(f('paginas')) } : {}) },
    pdf: pdfs[0] || '', pdfs, thumb: link(f('capa')), keep: { entries, mkExtra: mk.extra }, marksByPart: mk.byPart, ...parseEdited(f('editado')),
  };
}
