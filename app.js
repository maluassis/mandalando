// Mandalando: Crochê Track — diário de crochê (PWA pessoal). Dados ficam no próprio aparelho (IndexedDB).
import { createSync } from './sync.js';
const APP_VERSION = '0.8.0';

/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const daysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDate = s => s ? parseYmd(s).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const fmtMin = m => { m = Math.round(m || 0); const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? pad(r) : ''}` : `${r} min`; };
const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';

const STATUS = { andamento: 'Em andamento', pausado: 'Pausado', planejado: 'Planejado', finalizado: 'Finalizado' };
const SOURCES = ['Pinterest', 'YouTube', 'Instagram', 'Revista ou livro', 'Site ou blog', 'Ravelry', 'Autoral', 'Outro'];
const YARN_COLORS = ['#e8657e', '#f3b23a', '#3f9b92', '#8f6bc4', '#e98a4f', '#4d86c6', '#c45c9a', '#7aa65a'];
const NAMED = [[/vermelh|cereja|vinho|bord/, '#b8283c'], [/rosa|pink|chiclete|salm/, '#f08aa6'], [/lil[aá]s|roxo|uva|lavanda/, '#9a72c9'], [/azul|marinho|jeans|turquesa/, '#4d86c6'],
  [/verde|menta|oliva|musgo/, '#5e9e62'], [/mostarda|amarel|ouro|dourad/, '#e6b02e'], [/laranja|terracota|coral|ferrugem/, '#e3793f'], [/marrom|caf[eé]|chocolate|caramelo|tabaco/, '#8a5a3c'],
  [/bege|cru|nude|areia|natural|creme|off/, '#e8d8bf'], [/branc/, '#f7f4ef'], [/pret/, '#222'], [/cinza|grafite|chumbo|prata/, '#9a9aa0']];
const hashOf = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const palColor = id => `var(--p${1 + hashOf(id) % 4})`;
const PALETTES = [
  { id: 'mandala', n: 'Mandala', d: 'Turquesa clarinho com rosa e amarelo', c: ['#d4f0f4', '#f2709c', '#f7c531', '#2bb3c8'], top: ['#d4f0f4', '#163a42'] },
  { id: 'boho', n: 'Pêssego boho', d: 'Pêssego e coral com azul acinzentado', c: ['#ffdcc8', '#f07f65', '#8fa3b8', '#a9cdbf'], top: ['#ffdcc8', '#3a2822'] },
  { id: 'lavanda', n: 'Céu lavanda', d: 'Azul lavanda com rosa suave', c: ['#dbe4fa', '#5f78d6', '#f3b6c8', '#b39ddb'], top: ['#dbe4fa', '#252c4d'] },
  { id: 'rosa', n: 'Rosa e girassol', d: 'Rosa com amarelo e um toque de azul', c: ['#ffdbe5', '#ef6b93', '#f6c445', '#7fa7e0'], top: ['#ffdbe5', '#43242f'] },
  { id: 'azul', n: 'Azul e amarelo', d: 'Azul limpo com amarelo e rosa', c: ['#d7e6fa', '#3f74d1', '#f5c242', '#f29bb3'], top: ['#d7e6fa', '#1f3352'] },
];
let palId = 'mandala';
function applyPalette(id) {
  palId = PALETTES.some(x => x.id === id) ? id : 'mandala';
  if (palId === 'boho') document.documentElement.removeAttribute('data-pal'); else document.documentElement.dataset.pal = palId;
  try { localStorage.setItem('pal', palId); } catch {}
  updateThemeColor();
}
function updateThemeColor() {
  const pal = PALETTES.find(x => x.id === palId), t = document.documentElement.dataset.theme;
  const dark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  $('meta[name=theme-color]')?.setAttribute('content', pal.top[dark ? 1 : 0]);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', updateThemeColor);
try { applyPalette(localStorage.getItem('pal') || 'mandala'); } catch { applyPalette('mandala'); }
const yarnColor = y => NAMED.find(([r]) => r.test((y.color || '').toLowerCase()))?.[1] || colorFor((y.color || '') + (y.brand || ''));
const colorFor = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return YARN_COLORS[h % YARN_COLORS.length]; };

/* ---------- banco de dados local ---------- */
const STORES = { projects: 'projects', sessions: 'sessions', photos: 'photos', insp: 'inspirations', meta: 'meta' };
let idb = null;
const mem = {};
function openDB() {
  return new Promise((res, rej) => {
    try {
      const r = indexedDB.open('diario-croche', 1);
      r.onupgradeneeded = () => { for (const s of Object.values(STORES)) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
}
function tx(store, mode, fn) {
  return new Promise((res, rej) => {
    const t = idb.transaction(store, mode), r = fn(t.objectStore(store));
    t.oncomplete = () => res(r.result);
    t.onerror = () => rej(t.error);
  });
}
const db = {
  all: s => idb ? tx(s, 'readonly', st => st.getAll()) : Promise.resolve(Object.values(mem[s] || {})),
  put: (s, o) => idb ? tx(s, 'readwrite', st => st.put(o)) : Promise.resolve((mem[s] ??= {})[o.id] = o),
  del: (s, id) => idb ? tx(s, 'readwrite', st => st.delete(id)) : Promise.resolve(delete mem[s]?.[id]),
  clear: s => idb ? tx(s, 'readwrite', st => st.clear()) : Promise.resolve(mem[s] = {}),
};

const S = { projects: [], sessions: [], photos: [], insp: [], meta: {} };
let storageOk = true;

async function load() {
  try { idb = await openDB(); } catch { idb = null; storageOk = false; }
  for (const k of ['projects', 'sessions', 'photos', 'insp']) S[k] = await db.all(STORES[k]).catch(() => []);
  for (const m of await db.all('meta').catch(() => [])) S.meta[m.id] = m;
}
// opts.remote: mudança que veio do OneDrive (não precisa ser enviada de volta)
async function save(key, obj, opts = {}) {
  if (!opts.keepTime) obj.updatedAt = Date.now();
  const arr = S[key], i = arr.findIndex(x => x.id === obj.id);
  if (i < 0) arr.push(obj); else arr[i] = obj;
  try { await db.put(STORES[key], obj); } catch (e) { toast('Não consegui salvar: ' + e.message); }
  if (!opts.remote) localChange(key, obj);
}
async function removeRec(key, id, opts = {}) {
  const rec = S[key].find(x => x.id === id);
  S[key] = S[key].filter(x => x.id !== id);
  await db.del(STORES[key], id).catch(() => {});
  if (!opts.remote && rec) localChange(key, rec);
}
// sessões e fotos fazem parte da nota do projeto: marca o projeto como alterado
function localChange(key, rec) {
  if ((key === 'sessions' || key === 'photos') && rec.projectId) {
    const p = S.projects.find(x => x.id === rec.projectId);
    if (p) { p.updatedAt = Date.now(); db.put('projects', p).catch(() => {}); }
  }
  if (key === 'sessions' && S.sessions.includes(rec)) sync.onSession(rec.date);
  sync.schedule();
}
async function setMeta(id, val) { S.meta[id] = { id, ...val }; await db.put('meta', S.meta[id]).catch(() => {}); }
async function delMeta(id) { delete S.meta[id]; await db.del('meta', id).catch(() => {}); }

/* ---------- imagens ---------- */
const urls = new Map();
function imgUrl(rec, field = 'blob') {
  const b = rec?.[field];
  if (!b) return '';
  const key = rec.id + field;
  const hit = urls.get(key);
  if (hit && hit.b === b) return hit.u;
  if (hit) URL.revokeObjectURL(hit.u);
  const u = URL.createObjectURL(b);
  urls.set(key, { b, u });
  return u;
}
async function shrink(file, max = 1600) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement('canvas');
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
    return await new Promise(r => cv.toBlob(b => r(b || file), 'image/jpeg', 0.85));
  } catch { return file; }
}

/* ---------- consultas ---------- */
const proj = id => S.projects.find(p => p.id === id);
const sessionsOf = id => S.sessions.filter(s => s.projectId === id).sort((a, b) => (b.date + (b.start || '')).localeCompare(a.date + (a.start || '')));
const photosOf = id => S.photos.filter(f => f.projectId === id).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);
const minutesOf = id => S.sessions.filter(s => s.projectId === id).reduce((t, s) => t + (+s.minutes || 0), 0);
function coverOf(p) {
  const ph = photosOf(p.id);
  return ph.find(f => f.id === p.coverId) || ph.find(f => f.final) || ph[0] || null;
}
function coverHtml(p, cls = 'cover') {
  const c = coverOf(p);
  return c?.blob ? `<img class="${cls}" src="${imgUrl(c)}" alt="">` : `<div class="${cls} ph" style="--c:${palColor(p.id)}"></div>`;
}
const counters = p => (p.counters ??= { rows: 0, stitches: 0, rowGoal: 0, stitchGoal: 0, autoReset: true });

/* ---------- interface: diálogo, aviso ---------- */
const app = $('#app'), dlg = $('#dlg');
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }
function openDlg(html, onSubmit) {
  if (dlg.open) dlg.close();
  dlg.innerHTML = html;
  dlg.showModal();
  const f = dlg.querySelector('form');
  if (f && onSubmit) f.onsubmit = async ev => { ev.preventDefault(); if (await onSubmit(new FormData(f), f) !== false) dlg.close(); };
}
dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
function ask(msg, ok = 'Excluir') {
  return new Promise(res => {
    openDlg(`<div class="dform"><p>${esc(msg)}</p><div class="actions end"><button type="button" class="btn ghost" id="askNo">Cancelar</button><button type="button" class="btn danger" id="askYes">${esc(ok)}</button></div></div>`);
    $('#askNo').onclick = () => { dlg.close(); res(false); };
    $('#askYes').onclick = () => { dlg.close(); res(true); };
  });
}


/* ---------- roteamento ---------- */
let lastHash = null, homeFilter = null;
function render() {
  const h = location.hash.slice(1) || 'inicio';
  const changed = h !== lastHash; lastHash = h;
  let sec = 'inicio', html;
  let m;
  if (h === 'inicio') html = vToday();
  else if (h === 'projetos') { sec = 'projetos'; html = vHome(); }
  else if (h === 'novo') { sec = 'projetos'; html = vForm(null); }
  else if ((m = h.match(/^editar-([a-z0-9]+)$/))) { sec = 'projetos'; html = vForm(m[1]); }
  else if ((m = h.match(/^p-([a-z0-9]+)(?:-([a-z]+))?$/))) {
    const p = proj(m[1]);
    const tab = m[2] || (p?.status === 'finalizado' ? 'resumo' : 'contador');
    sec = tab === 'contador' ? 'contador' : 'projetos';
    html = vProject(m[1], tab);
  }
  else if (h === 'inspiracoes') { sec = 'inspiracoes'; html = vInsp(); }
  else if (h === 'ajustes') { sec = 'ajustes'; html = vSettings(); }
  else html = vToday();
  app.innerHTML = (storageOk ? '' : `<p class="warn">Este navegador não deixou salvar dados. O que você anotar agora some ao fechar a página. Instale o app para guardar tudo no aparelho.</p>`) + html;
  const last = S.meta.last?.projectId;
  $('#navCounter').href = last && proj(last) ? `#p-${last}-contador` : '#projetos';
  for (const a of $$('#nav a')) a.toggleAttribute('aria-current', a.dataset.sec === sec) && a.setAttribute('aria-current', 'page');
  if (changed) window.scrollTo(0, 0);
  afterRender();
}
addEventListener('hashchange', render);
const go = h => { if (location.hash === h) render(); else location.hash = h; };


/* ---------- mandala (ilustração e abertura) ---------- */
// Mandala do logo (icons/mandala.png) usada como máscara: as cores vêm da paleta.
function mandalaSvg(cls = '') { return `<span class="mlogo ${cls}" aria-hidden="true"></span>`; }
function showSplash() {
  const sp = $('#splash'); if (!sp) return;
  sp.insertAdjacentHTML('afterbegin', mandalaSvg('m-anim'));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hide = () => { sp.classList.add('out'); setTimeout(() => sp.remove(), 400); };
  sp.addEventListener('click', hide, { once: true });
  setTimeout(hide, reduce ? 500 : 1700);
}

/* ---------- tela: início (hoje) ---------- */
function greeting() { const h = new Date().getHours(); return h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
function currentProject() {
  const ok = p => p && p.status !== 'finalizado';
  const t = proj(S.meta.timer?.projectId), l = proj(S.meta.last?.projectId);
  if (ok(t)) return t;
  if (ok(l)) return l;
  return S.projects.filter(p => p.status === 'andamento').sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0] || null;
}
function vToday() {
  const name = S.meta.user?.name;
  const cur = currentProject();
  // últimos 7 dias
  const days = Array.from({ length: 7 }, (_, k) => daysAgo(6 - k));
  const mins = days.map(d => S.sessions.filter(s => s.date === d).reduce((t, s) => t + (+s.minutes || 0), 0));
  const max = Math.max(...mins, 1), weekMin = mins.reduce((a, b) => a + b, 0);
  const weekSess = S.sessions.filter(s => s.date >= days[0]).length;
  const active = S.projects.filter(p => p.status === 'andamento' || p.status === 'pausado');
  const others = active.filter(p => p !== cur).slice(0, 6);
  const insp = [...S.insp].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8);
  let curHtml;
  if (cur) {
    const c = counters(cur), pct = c.rowGoal ? Math.min(100, c.rows / c.rowGoal * 100) : 0;
    curHtml = `<a class="cont" href="#p-${cur.id}-contador">${coverHtml(cur, 'ccover')}
      <div class="cbody"><span class="lbl">Continuar</span><h2>${esc(cur.name)}</h2>
      <p class="cmeta">Carreira <b>${c.rows}</b>${c.rowGoal ? ` de ${c.rowGoal}` : ''}${minutesOf(cur.id) ? ` · ${fmtMin(minutesOf(cur.id))} no total` : ''}</p>
      ${c.rowGoal ? `<div class="pbar"><i style="width:${pct}%"></i></div>` : ''}
      <span class="btn primary">Abrir contador</span></div></a>`;
  } else {
    curHtml = `<div class="cont empty-cont"><div class="cbody"><h2>${S.projects.length ? 'Nenhum projeto em andamento' : 'Vamos começar?'}</h2><p class="cmeta">${S.projects.length ? 'Escolha um projeto ou comece um novo.' : 'Cadastre a peça que está nas suas agulhas agora.'}</p><a class="btn primary" href="#novo">Novo projeto</a></div></div>`;
  }
  return `<header class="today band">
    <div class="ttxt"><p class="brand">Mandalando <span>· Crochê Track</span></p><h1>${greeting()}${name ? `, ${esc(name)}` : ''}!</h1>
    <p class="tsub">${active.length ? `${active.length} ${active.length === 1 ? 'projeto' : 'projetos'} nas agulhas` : 'Que tal começar algo novo?'}</p></div>
    ${mandalaSvg('spin')}
  </header>
  ${timerBanner()}
  ${sync.banner(esc) ? `<section class="band">${sync.banner(esc)}</section>` : ''}
  <section class="band tgrid">
    ${name ? '' : `<form class="card namecard" id="nameform"><label class="f">Qual é o seu nome?<input id="u-name" name="name" placeholder="Para a saudação aqui em cima" autocomplete="given-name"></label><button class="btn primary">Salvar</button></form>`}
    ${curHtml}
    <div class="card week"><h2>Últimos 7 dias</h2>
      <p class="wk"><b>${fmtMin(weekMin)}</b> de crochê em ${weekSess} ${weekSess === 1 ? 'sessão' : 'sessões'}</p>
      <div class="bars">${days.map((d, k) => `<div class="bcol"><div class="btrack"><i style="height:${mins[k] ? Math.max(8, mins[k] / max * 100) : 0}%" title="${fmtMin(mins[k])}"></i></div><span>${parseYmd(d).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '').slice(0, 3)}</span></div>`).join('')}</div>
    </div>
    ${others.length ? `<div class="sec"><div class="sechead"><h2>Também nas agulhas</h2><a href="#projetos">Ver todos</a></div>
      <div class="hscroll">${others.map(p => `<a class="mini" href="#p-${p.id}">${coverHtml(p, 'mcover')}<b>${esc(p.name)}</b><span>Carreira ${counters(p).rows}</span></a>`).join('')}</div></div>` : ''}
    <div class="sec"><div class="sechead"><h2>Inspirações recentes</h2><a href="#inspiracoes">Ver todas</a></div>
      ${insp.length ? `<div class="hscroll">${insp.map(i => `<button class="mini" data-act="iview" data-id="${i.id}">${inspImg(i) ? `<img class="mcover" src="${esc(inspImg(i))}" alt="" referrerpolicy="no-referrer">` : `<div class="mcover ph" style="--c:${palColor(i.id)}"></div>`}<b>${esc(i.title || 'Sem título')}</b></button>`).join('')}</div>` : '<p class="muted">Salve pins e vídeos para os próximos projetos.</p>'}
    </div>
    <div class="quick"><a class="btn" href="#novo">+ Novo projeto</a><button class="btn" data-act="iadd">+ Nova inspiração</button></div>
  </section>`;
}

/* ---------- tela: projetos ---------- */
function timerBanner() {
  const t = S.meta.timer; if (!t) return '';
  const p = proj(t.projectId); if (!p) return '';
  return `<a class="tbanner" href="#p-${p.id}-contador"><span class="tbt"><small>Sessão em andamento</small><b>${esc(p.name)}</b></span><strong class="tclock">${clock(Date.now() - t.startedAt)}</strong></a>`;
}
function vHome() {
  const active = S.projects.filter(p => p.status === 'andamento' || p.status === 'pausado');
  homeFilter ??= active.length ? 'ativos' : 'todos';
  const F = { ativos: p => p.status === 'andamento' || p.status === 'pausado', planejado: p => p.status === 'planejado', finalizado: p => p.status === 'finalizado', todos: () => true };
  const labels = { ativos: 'Em andamento', planejado: 'Planejados', finalizado: 'Finalizados', todos: 'Todos' };
  const list = S.projects.filter(F[homeFilter]).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const month = today().slice(0, 7), year = today().slice(0, 4);
  const minMonth = S.sessions.filter(s => s.date?.startsWith(month)).reduce((t, s) => t + (+s.minutes || 0), 0);
  const doneYear = S.projects.filter(p => p.status === 'finalizado' && (p.endDate || '').startsWith(year)).length;
  const cards = list.map(p => {
    const c = counters(p), min = minutesOf(p.id);
    return `<a class="pcard" href="#p-${p.id}">${coverHtml(p)}<div class="body"><h3>${esc(p.name)}</h3><div class="meta"><span class="pill ${p.status}">${STATUS[p.status] || ''}</span>${c.rows ? `<span>Carreira ${c.rows}</span>` : ''}${min ? `<span>${fmtMin(min)}</span>` : ''}</div></div></a>`;
  }).join('');
  return `<header class="hero band"><h1>Meus projetos</h1>${mandalaSvg('spin')}
    <div class="stats"><div><b>${active.length}</b><span>em andamento</span></div><div><b>${fmtMin(minMonth)}</b><span>de crochê este mês</span></div><div><b>${doneYear}</b><span>finalizados em ${year}</span></div></div></header>
  ${timerBanner()}
  <section class="band">
    <div class="chips scroll" role="group" aria-label="Filtrar projetos">${Object.keys(F).map(k => `<button class="chip" data-act="filter" data-f="${k}" aria-pressed="${k === homeFilter}">${labels[k]}</button>`).join('')}</div>
    <div class="grid" id="list">${cards}</div>
    ${list.length ? '' : `<div class="empty"><h2>${S.projects.length ? 'Nada por aqui' : 'Seu primeiro projeto'}</h2><p>${S.projects.length ? 'Nenhum projeto com esse status.' : 'Cadastre a peça que está nas suas agulhas agora.'}</p><a class="btn primary" href="#novo">Novo projeto</a></div>`}
  </section>
  ${S.projects.length ? '<a class="btn primary fab" href="#novo">+ Novo projeto</a>' : ''}`;
}

/* ---------- tela: projeto ---------- */
function vProject(id, tab) {
  const p = proj(id);
  if (!p) return `<section class="band empty"><h2>Projeto não encontrado</h2><a class="btn" href="#projetos">Voltar</a></section>`;
  if (S.meta.last?.projectId !== id) setMeta('last', { projectId: id });
  const ss = sessionsOf(id), min = minutesOf(id);
  const metaLine = [p.startDate && `Início ${fmtDate(p.startDate)}`, p.endDate && `fim ${fmtDate(p.endDate)}`, min && fmtMin(min)].filter(Boolean).join(' · ');
  const tabs = { contador: 'Contador', diario: `Diário${ss.length ? ` (${ss.length})` : ''}`, fotos: `Fotos${photosOf(id).length ? ` (${photosOf(id).length})` : ''}`, resumo: 'Receita' };
  const body = { contador: tCounter, diario: tDiary, fotos: tPhotos, resumo: tSummary }[tab] || tSummary;
  const hasCover = !!coverOf(p);
  return `<header class="phead${hasCover ? '' : ' nophoto'}">${hasCover ? coverHtml(p) : ''}
    <div class="top"><a class="icon-btn" href="#projetos" aria-label="Voltar">‹</a>${mandalaSvg('spin tlogo')}<a class="icon-btn" href="#editar-${id}" aria-label="Editar projeto">✎</a></div>
    <div class="txt"><span class="pill ${p.status}">${STATUS[p.status] || ''}</span><h1>${esc(p.name)}</h1>${metaLine ? `<p class="meta">${metaLine}</p>` : ''}</div></header>
  <nav class="tabs scroll">${Object.entries(tabs).map(([k, l]) => `<a href="#p-${id}-${k}" ${k === tab ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
  ${body(p)}`;
}

function tCounter(p) {
  const c = counters(p), t = S.meta.timer;
  let timer;
  if (t && t.projectId === p.id) timer = `<div class="card timer on"><div><b>Sessão em andamento</b><br><strong class="tclock">${clock(Date.now() - t.startedAt)}</strong></div><button class="btn plum" data-act="tstop">Encerrar e salvar</button></div>`;
  else if (t) { const o = proj(t.projectId); timer = `<div class="card timer"><p>Há uma sessão aberta em <a href="#p-${t.projectId}-contador">${esc(o?.name || 'outro projeto')}</a>.</p></div>`; }
  else timer = `<div class="card timer"><p class="muted">Cronometre o tempo; as carreiras feitas entram no diário.</p><button class="btn plum" data-act="tstart">Iniciar sessão</button></div>`;
  const box = (k, label, goalK, cls) => {
    const goal = c[goalK], v = c[k];
    return `<div class="cbox ${cls}"><span class="lbl">${label}</span><output class="big" id="v-${k}">${v}</output>
      <span class="goal" id="g-${k}">${goal ? `de ${goal}` : ''}</span>
      ${goal ? `<div class="bar"><i id="b-${k}" style="width:${Math.min(100, v / goal * 100)}%"></i></div>` : ''}
      <div class="cbtns"><button class="minus" data-act="cnt" data-k="${k}" data-d="-1" aria-label="Diminuir ${label.toLowerCase()}">−</button><button class="plus" data-act="cnt" data-k="${k}" data-d="1" aria-label="Aumentar ${label.toLowerCase()}">+</button></div></div>`;
  };
  return `<section class="band counter">
    ${box('rows', 'Carreira', 'rowGoal', 'main')}
    ${box('stitches', 'Pontos', 'stitchGoal', 'sub')}
    <div class="crow">
      <label class="switch"><input type="checkbox" id="autoReset" ${c.autoReset ? 'checked' : ''}> Zerar pontos a cada carreira</label>
      <label class="switch"><input type="checkbox" id="wake" ${wakeLock ? 'checked' : ''}> Manter tela ligada</label>
    </div>
    <div class="crow"><button class="btn small" data-act="cgoal">Definir metas</button><button class="btn small ghost" data-act="creset">Zerar contadores</button></div>
    ${timer}
  </section>`;
}

function tDiary(p) {
  const ss = sessionsOf(p.id), min = minutesOf(p.id);
  const rows = ss.map(s => {
    const d = parseYmd(s.date);
    const rr = (s.rowsTo !== '' && s.rowsTo != null && s.rowsFrom !== '' && s.rowsFrom != null) ? `carreiras ${s.rowsFrom} → ${s.rowsTo}` : '';
    return `<div class="sess"><div class="day">${d.getDate()}<small>${d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small></div>
      <div class="info"><b>${fmtMin(s.minutes)}</b>${rr ? ` <span class="muted">· ${rr}</span>` : ''}${s.note ? `<p class="notes">${esc(s.note)}</p>` : ''}</div>
      <button class="btn small ghost" data-act="sedit" data-id="${s.id}">Editar</button></div>`;
  }).join('');
  const days = new Set(ss.map(s => s.date)).size;
  return `<section class="band">
    <div class="total"><div><b>${fmtMin(min)}</b><span>tempo total</span></div><div><b>${ss.length}</b><span>sessões</span></div><div><b>${days}</b><span>dias trabalhados</span></div></div>
    <button class="btn primary" data-act="sadd">+ Registrar sessão</button>
    <div class="card" style="margin-top:14px">${rows || '<p class="muted">Nenhuma sessão ainda. Use o cronômetro no Contador ou registre à mão.</p>'}</div>
  </section>`;
}

function tPhotos(p) {
  const ph = photosOf(p.id);
  return `<section class="band">
    <label class="btn primary upl">+ Adicionar fotos<input type="file" accept="image/*" multiple id="photoIn" data-pid="${p.id}"></label>
    <p class="hint" style="margin-top:8px">No celular dá para tirar a foto na hora ou escolher da galeria.</p>
    <div class="photos">${ph.map(f => `<button class="photo" data-act="pview" data-id="${f.id}">${f.blob ? `<img src="${imgUrl(f)}" alt="${esc(f.caption || 'Foto do projeto')}" loading="lazy">` : '<span class="phwait">Baixando do OneDrive…</span>'}<span>${fmtDate(f.date)}</span>${f.final ? '<span class="fin">Final</span>' : ''}</button>`).join('')}</div>
    ${ph.length ? '' : '<div class="empty"><p>Fotos do progresso e do resultado final aparecem aqui.</p></div>'}
  </section>`;
}

function tSummary(p) {
  const pt = p.pattern || {}, link = safeUrl(pt.link);
  const yarns = (p.yarns || []).filter(y => Object.values(y).some(Boolean));
  const ss = sessionsOf(p.id);
  return `<section class="band">
    <div class="card"><h2>Receita</h2>
      ${pt.title || pt.source || link || pt.author ? `<dl class="kv">
        ${pt.title ? `<dt>Nome</dt><dd>${esc(pt.title)}</dd>` : ''}
        ${pt.source ? `<dt>Origem</dt><dd>${esc(pt.source)}</dd>` : ''}
        ${pt.author ? `<dt>Autoria</dt><dd>${esc(pt.author)}</dd>` : ''}
        ${link ? `<dt>Link</dt><dd><a href="${esc(link)}" target="_blank" rel="noopener">${esc(link.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48))}</a></dd>` : ''}
      </dl>` : '<p class="muted">Sem receita anotada.</p>'}</div>
    <div class="card"><h2>Materiais</h2>
      ${yarns.map(y => `<div class="yarn"><i style="--c:${yarnColor(y)}"></i><div><b>${esc([y.brand, y.color].filter(Boolean).join(' · ') || 'Linha')}</b><div class="muted">${esc([y.code && `cor ${y.code}`, y.lot && `lote ${y.lot}`, y.weight, y.qty].filter(Boolean).join(' · '))}</div></div></div>`).join('') || '<p class="muted">Nenhuma linha anotada.</p>'}
      ${p.hooks ? `<dl class="kv" style="margin-top:12px"><dt>Agulha</dt><dd>${esc(p.hooks)}</dd></dl>` : ''}
    </div>
    <div class="card"><h2>Datas</h2><dl class="kv">
      <dt>Começou</dt><dd>${fmtDate(p.startDate)}</dd>
      <dt>Terminou</dt><dd>${fmtDate(p.endDate)}</dd>
      <dt>Tempo</dt><dd>${fmtMin(minutesOf(p.id))} em ${ss.length} ${ss.length === 1 ? 'sessão' : 'sessões'}</dd>
    </dl></div>
    ${p.notes ? `<div class="card"><h2>Notas</h2><p class="notes">${esc(p.notes)}</p></div>` : ''}
    <div class="actions">
      <a class="btn primary" href="#editar-${p.id}">Editar</a>
      ${p.status !== 'finalizado' ? `<button class="btn" data-act="finish" data-id="${p.id}">Marcar como finalizado</button>` : ''}
      <button class="btn danger" data-act="pdel" data-id="${p.id}">Excluir projeto</button>
    </div>
  </section>`;
}

/* ---------- formulário de projeto ---------- */
const yarnRow = (y = {}) => `<div class="yrow">
  <input name="y-brand" placeholder="Marca (ex.: Círculo Amigurumi)" value="${esc(y.brand)}" aria-label="Marca">
  <input name="y-color" placeholder="Cor (ex.: Rosa chá)" value="${esc(y.color)}" aria-label="Cor">
  <input name="y-code" placeholder="Código da cor" value="${esc(y.code)}" aria-label="Código da cor">
  <input name="y-lot" placeholder="Lote" value="${esc(y.lot)}" aria-label="Lote">
  <input name="y-weight" placeholder="Espessura / tex" value="${esc(y.weight)}" aria-label="Espessura">
  <input name="y-qty" placeholder="Quantidade (ex.: 2 novelos)" value="${esc(y.qty)}" aria-label="Quantidade">
  <button type="button" class="btn small ghost rm" data-act="rmYarn">Remover</button></div>`;

function vForm(id) {
  const p = id ? proj(id) : null;
  if (id && !p) return `<section class="band empty"><h2>Projeto não encontrado</h2></section>`;
  const v = p || { status: 'andamento', startDate: today(), pattern: {}, yarns: [{}] };
  const pt = v.pattern || {};
  const back = p ? `#p-${p.id}-resumo` : '#projetos';
  return `<form class="band form" id="pform" data-id="${p?.id || ''}">
    <div class="formhead"><a class="icon-btn" href="${back}" aria-label="Cancelar">‹</a><h1>${p ? 'Editar projeto' : 'Novo projeto'}</h1>${mandalaSvg('spin flogo')}</div>
    <label class="f">Nome do projeto<input name="name" id="f-name" required value="${esc(v.name)}" placeholder="Ex.: Cardigã granny square"></label>
    <div class="row2">
      <label class="f">Status<select name="status" id="f-status">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${k === v.status ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f">Começou em<input type="date" name="startDate" id="f-start" value="${esc(v.startDate)}"></label>
      <label class="f">Terminou em<input type="date" name="endDate" id="f-end" value="${esc(v.endDate)}"></label>
    </div>
    <fieldset><legend>Receita</legend>
      <div class="row2">
        <label class="f">Origem<select name="source" id="f-source"><option value="">—</option>${SOURCES.map(s => `<option ${s === pt.source ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <label class="f">Nome da receita<input name="ptitle" id="f-ptitle" value="${esc(pt.title)}"></label>
      </div>
      <label class="f">Autoria<input name="author" id="f-author" value="${esc(pt.author)}" placeholder="Quem criou a receita"></label>
      <label class="f">Link<input type="url" name="link" id="f-link" value="${esc(pt.link)}" placeholder="https://"></label>
    </fieldset>
    <fieldset><legend>Linhas</legend>
      <div id="yarns" style="display:grid;gap:10px">${(v.yarns?.length ? v.yarns : [{}]).map(yarnRow).join('')}</div>
      <button type="button" class="btn small" data-act="addYarn">+ Outra linha</button>
    </fieldset>
    <label class="f">Agulha<input name="hooks" id="f-hooks" value="${esc(v.hooks)}" placeholder="Ex.: 3,5 mm (corpo) e 2,5 mm (acabamento)"></label>
    <label class="f">Notas<textarea name="notes" id="f-notes" placeholder="Alterações na receita, medidas, para quem é…">${esc(v.notes)}</textarea></label>
    <div class="actions end"><a class="btn ghost" href="${back}">Cancelar</a><button class="btn primary">Salvar</button></div>
  </form>`;
}

async function submitProject(f) {
  const fd = new FormData(f), id = f.dataset.id || uid();
  const old = proj(id) || { id, createdAt: Date.now(), counters: { rows: 0, stitches: 0, rowGoal: 0, stitchGoal: 0, autoReset: true } };
  const yarns = $$('.yrow', f).map(r => {
    const g = n => $(`[name=y-${n}]`, r).value.trim();
    return { brand: g('brand'), color: g('color'), code: g('code'), lot: g('lot'), weight: g('weight'), qty: g('qty') };
  }).filter(y => Object.values(y).some(Boolean));
  const p = {
    ...old,
    name: fd.get('name').trim() || 'Projeto sem nome',
    status: fd.get('status'),
    startDate: fd.get('startDate'),
    endDate: fd.get('endDate'),
    pattern: { source: fd.get('source'), title: fd.get('ptitle').trim(), author: fd.get('author').trim(), link: fd.get('link').trim() },
    yarns, hooks: fd.get('hooks').trim(), notes: fd.get('notes').trim(),
  };
  if (p.status === 'finalizado' && !p.endDate) p.endDate = today();
  await save('projects', p);
  navigator.storage?.persist?.().catch(() => {});
  toast('Projeto salvo');
  go(`#p-${id}`);
}

/* ---------- inspirações ---------- */
let inspQuery = '', inspTag = '';
// categorias: cada ideia fica em uma só (ou em nenhuma); as etiquetas continuam livres
const DEFAULT_CATS = ['Casacos', 'Blusinhas', 'Saias', 'Vestidos', 'Amigurumis', 'Mandalas', 'Bolsas'];
let inspCat = null; // null = grade de categorias · '*' = todas · '' = sem categoria · nome
const catKey = c => (c || '').trim().toLocaleLowerCase('pt-BR');
function getCats() {
  const list = [...(S.meta.cats?.list || DEFAULT_CATS)];
  for (const i of S.insp) if (i.category && !list.some(c => catKey(c) === catKey(i.category))) list.push(i.category);
  return list;
}
const saveCats = list => setMeta('cats', { list });
const inCat = (i, c) => c === '*' || c === null ? true : c === '' ? !i.category || !getCats().some(x => catKey(x) === catKey(i.category)) : catKey(i.category) === catKey(c);
const catLabel = c => c === '*' ? 'Todas as ideias' : c === '' ? 'Sem categoria' : c;
let filling = false;
async function fillMissingImages() {
  if (filling || !navigator.onLine) return;
  const todo = S.insp.filter(i => safeUrl(i.url) && !i.image && !i.imageUrl && !i.previewTried);
  if (!todo.length) return;
  filling = true;
  try {
    for (const i of todo) {
      try {
        const pv = await linkPreview(i.url);
        if (pv.image) { const blob = await fetchImageBlob(pv.image); if (blob) i.image = blob; else i.imageUrl = pv.image; }
        i.previewTried = true; // só marca quando o serviço respondeu; sem internet, tenta de novo depois
      } catch { continue; }
      await save('insp', i);
      if (lastHash === 'inspiracoes') { const l = $('#ilist'); if (l) l.innerHTML = inspCards(); }
    }
  } finally { filling = false; }
}
function vInsp() {
  setTimeout(fillMissingImages, 300);
  if (inspCat !== null && inspCat !== '*' && inspCat !== '' && !getCats().some(c => catKey(c) === catKey(inspCat))) inspCat = null;
  const head = `<header class="ihead band"><div class="ih"><h1>Inspirações</h1><p>Pins, vídeos e ideias para os próximos projetos. No Pinterest, toque em Compartilhar e escolha este app.</p>
    <button class="btn plum" data-act="iadd">+ Nova inspiração</button></div>${mandalaSvg('spin')}</header>`;
  const search = `<input type="search" id="isearch" class="search" placeholder="Buscar por título, nota ou etiqueta" value="${esc(inspQuery)}" aria-label="Buscar inspirações">`;
  if (inspCat === null && !inspQuery) {
    const cover = list => { const w = list.filter(inspImg).sort((a, b) => b.createdAt - a.createdAt)[0]; return w ? `<img src="${esc(inspImg(w))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<div class="cph"></div>'; };
    const card = (c, list, cls = '') => `<button class="catcard ${cls}" data-act="icat" data-c="${esc(c)}">${cover(list)}<span><b>${esc(catLabel(c))}</b><small>${list.length} ${list.length === 1 ? 'ideia' : 'ideias'}</small></span></button>`;
    const none = S.insp.filter(i => inCat(i, ''));
    return `${head}<section class="band">${search}
      <div class="catgrid" id="ilist">${card('*', S.insp, 'all')}${getCats().map(c => card(c, S.insp.filter(i => inCat(i, c)))).join('')}${none.length ? card('', none) : ''}</div>
      <button class="btn small ghost" data-act="icats" style="margin-top:14px">Organizar categorias</button>
    </section>`;
  }
  const cat = inspQuery && inspCat === null ? '*' : (inspCat ?? '*');
  const tags = [...new Set(S.insp.filter(i => inCat(i, cat)).flatMap(i => i.tags || []))].sort();
  if (inspTag && !tags.includes(inspTag)) inspTag = '';
  return `${head}<section class="band">
    <div class="cathead"><button class="chip" data-act="icat" data-c="__grid">‹ Categorias</button><h2>${esc(inspCat === null ? 'Busca' : catLabel(cat))}</h2></div>
    ${search}
    ${tags.length ? `<div class="chips scroll" style="margin-top:12px"><button class="chip" data-act="itag" data-t="" aria-pressed="${!inspTag}">Todas</button>${tags.map(t => `<button class="chip" data-act="itag" data-t="${esc(t)}" aria-pressed="${t === inspTag}">${esc(t)}</button>`).join('')}</div>` : ''}
    <div class="masonry" id="ilist">${inspCards()}</div>
  </section>`;
}
function inspCards() {
  const q = inspQuery.toLowerCase();
  const list = S.insp.filter(i => inCat(i, inspQuery && inspCat === null ? '*' : (inspCat ?? '*')) && (!inspTag || (i.tags || []).includes(inspTag)) && (!q || [i.title, i.note, ...(i.tags || [])].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => b.createdAt - a.createdAt);
  if (!list.length) return `<div class="empty" style="column-span:all"><p>${q ? 'Nada encontrado.' : S.insp.length ? 'Nenhuma ideia nesta categoria ainda.' : 'Salve aqui os pins e vídeos que você quer fazer um dia.'}</p></div>`;
  return list.map(i => `<button class="icard" data-act="iview" data-id="${i.id}">
    ${inspImg(i) ? `<img src="${esc(inspImg(i))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<div class="ph" style="--c:${palColor(i.id)}">${esc(i.title || 'Inspiração')}</div>`}
    <div class="t">${esc(i.title || 'Sem título')}${i.tags?.length ? `<div class="tags">${i.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}</div></button>`).join('');
}
/* imagem automática a partir do link */
const ytId = u => (u || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/)?.[1];
const inspImg = i => i?.image ? imgUrl(i, 'image') : safeUrl(i?.imageUrl);
async function linkPreview(url) {
  const yt = ytId(url);
  if (yt) return { image: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, title: '' };
  // serviço gratuito de prévia de links (lê a imagem principal da página, como no WhatsApp)
  const r = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`);
  if (!r.ok) throw new Error(r.status === 429 ? 'limite diário do serviço de prévia' : `serviço de prévia respondeu ${r.status}`);
  const j = await r.json();
  return { image: safeUrl(j.data?.image?.url || ''), title: j.data?.title || '' };
}
async function fetchImageBlob(src) {
  try {
    const r = await fetch(src, { mode: 'cors', referrerPolicy: 'no-referrer' });
    if (!r.ok) return null;
    const b = await r.blob();
    return b.type.startsWith('image/') ? await shrink(b, 1200) : null;
  } catch { return null; }
}

function inspForm(i = {}) {
  let newImage = null, newImageUrl = '', busy = null;
  openDlg(`<form class="dform" id="iform"><h2>${i.id ? 'Editar inspiração' : 'Nova inspiração'}</h2>
    <label class="f">Link do pin ou vídeo<input type="url" name="url" id="i-url" value="${esc(i.url)}" placeholder="https://pin.it/…"></label>
    <div class="crow"><button type="button" class="btn small" id="i-fetch">Buscar imagem do link</button><span class="hint" id="i-status" aria-live="polite"></span></div>
    <label class="f">Título<input name="title" id="i-title" value="${esc(i.title)}" placeholder="Ex.: Bolsa de crochê com alça de bambu"></label>
    <img id="i-prev" class="preview ${inspImg(i) ? '' : 'hidden'}" src="${esc(inspImg(i))}" alt="" referrerpolicy="no-referrer">
    <label class="f">Ou anexe uma imagem<input type="file" accept="image/*" id="i-img"><span class="hint">Se o link não trouxer imagem, tire um print do pin e anexe aqui.</span></label>
    <label class="f">Categoria<select name="category" id="i-cat">${catOptions(i.id ? (i.category || '') : (inspCat && inspCat !== '*' ? inspCat : ''))}</select></label>
    <label class="f hidden" id="i-newcat-l">Nome da nova categoria<input id="i-newcat" placeholder="Ex.: Toucas"></label>
    <label class="f">Etiquetas<input name="tags" id="i-tags" value="${esc((i.tags || []).join(', '))}" placeholder="amigurumi, presente, verão"><span class="tagsug" id="i-tagsug"></span></label>
    <label class="f">Nota<textarea name="note" id="i-note" placeholder="O que chamou atenção, que linha usaria…">${esc(i.note)}</textarea></label>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
    async fd => {
      // se a busca da imagem ainda está rodando (ou nem começou), espera antes de salvar
      if (busy) await busy;
      else if (!newImage && !newImageUrl && !i.image && !i.imageUrl && safeUrl(fd.get('url').trim())) await fromLink(true);
      const rec = { ...i, id: i.id || uid(), createdAt: i.createdAt || Date.now(), url: fd.get('url').trim(), title: fd.get('title').trim(), note: fd.get('note').trim(),
        tags: fd.get('tags').split(',').map(t => t.trim().toLowerCase()).filter(Boolean), category: await pickedCategory(fd) };
      if (newImage) { rec.image = newImage; delete rec.imageUrl; }
      else if (newImageUrl) { rec.imageUrl = newImageUrl; delete rec.image; }
      await save('insp', rec);
      toast('Inspiração salva');
      if (location.hash !== '#inspiracoes') go('#inspiracoes'); else render();
    });
  const status = t => { const el = $('#i-status'); if (el) el.textContent = t; };
  const showPrev = src => { const pv = $('#i-prev'); if (!pv) return; pv.src = src; pv.classList.remove('hidden'); };
  function fromLink(auto) {
    const url = safeUrl($('#i-url')?.value.trim());
    if (!url) { if (!auto) status('Cole um link primeiro.'); return Promise.resolve(); }
    if (busy) return busy;
    status('Buscando imagem…');
    busy = (async () => {
      try {
        const pv = await linkPreview(url);
        const t = $('#i-title'); if (t && !t.value.trim() && pv.title) t.value = pv.title.slice(0, 120);
        if (!pv.image) { status('Não achei imagem nesse link. Você pode anexar um print.'); return; }
        const blob = await fetchImageBlob(pv.image);
        if (blob) { newImage = blob; newImageUrl = ''; showPrev(URL.createObjectURL(blob)); status('Imagem encontrada.'); }
        else { newImage = null; newImageUrl = pv.image; showPrev(pv.image); status('Imagem encontrada (aparece só com internet).'); }
      } catch (e) { status(`Não consegui buscar agora (${e.message}). Confira a internet ou anexe um print.`); }
      finally { busy = null; }
    })();
    return busy;
  }
  // etiquetas já usadas: toque para adicionar (as mais usadas primeiro)
  const tagIn = $('#i-tags'), sug = $('#i-tagsug');
  const freq = {}; for (const x of S.insp) for (const t of x.tags || []) freq[t] = (freq[t] || 0) + 1;
  const allTags = Object.keys(freq).sort((a, b) => freq[b] - freq[a] || a.localeCompare(b, 'pt-BR'));
  const cur = () => tagIn.value.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
  const drawSug = () => {
    const have = cur(), typing = (tagIn.value.split(',').pop() || '').trim().toLowerCase();
    const opts = allTags.filter(t => !have.includes(t) && (!typing || t.includes(typing))).slice(0, 14);
    sug.innerHTML = opts.map(t => `<button type="button" class="chip mini-chip" data-tag="${esc(t)}">+ ${esc(t)}</button>`).join('');
  };
  sug.onclick = e => {
    const b = e.target.closest('[data-tag]'); if (!b) return;
    const parts = tagIn.value.split(',').map(t => t.trim()).filter(Boolean);
    const last = (tagIn.value.split(',').pop() || '').trim().toLowerCase();
    if (last && !allTags.includes(last) && b.dataset.tag.includes(last)) parts.pop(); // completa o que estava digitando
    parts.push(b.dataset.tag); tagIn.value = parts.join(', ') + ', '; tagIn.setSelectionRange(tagIn.value.length, tagIn.value.length); drawSug();
  };
  tagIn.addEventListener('input', drawSug); drawSug();
  $('#i-cat').onchange = e => { const nw = e.target.value === '__new'; $('#i-newcat-l').classList.toggle('hidden', !nw); if (nw) $('#i-newcat').focus(); };
  $('#i-fetch').onclick = () => fromLink(false);
  $('#i-url').addEventListener('change', () => { if (!newImage && !newImageUrl && !i.image && !i.imageUrl) fromLink(true); });
  if (i.url && !i.image && !i.imageUrl) fromLink(true);
  $('#i-img').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    newImage = await shrink(f, 1200); newImageUrl = '';
    showPrev(URL.createObjectURL(newImage)); status('');
  };
}
function catOptions(sel) {
  const cats = getCats();
  if (sel && !cats.some(c => catKey(c) === catKey(sel))) cats.push(sel);
  return `<option value="">Sem categoria</option>${cats.map(c => `<option ${catKey(c) === catKey(sel) ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="__new">+ Nova categoria…</option>`;
}
async function pickedCategory(fd) {
  let c = fd.get('category') || '';
  if (c === '__new') {
    c = ($('#i-newcat')?.value || '').trim();
    const hit = getCats().find(x => catKey(x) === catKey(c));
    if (hit) c = hit; else if (c) await saveCats([...getCats(), c]);
  }
  return c;
}
function catsDialog() {
  const cats = getCats();
  openDlg(`<form class="dform" id="catform"><h2>Categorias</h2><p class="muted">Renomeie, apague ou crie categorias. Ideias de uma categoria apagada ficam em “Sem categoria”.</p>
    <div class="catrows">${cats.map((c, k) => `<div class="catrow"><input name="c${k}" data-old="${esc(c)}" value="${esc(c)}" aria-label="Nome da categoria ${esc(c)}"><small>${S.insp.filter(i => inCat(i, c)).length}</small><button type="button" class="btn small ghost" data-catoff aria-label="Apagar ${esc(c)}">Apagar</button></div>`).join('')}</div>
    <label class="f">Nova categoria<input id="cat-new" placeholder="Ex.: Toucas"></label>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
    async (fd, f) => {
      const next = [], moves = [];
      for (const inp of $$('.catrow input', f)) {
        const old = inp.dataset.old, nw = inp.value.trim(), gone = inp.closest('.catrow').classList.contains('gone');
        if (gone || !nw) { moves.push([old, '']); continue; }
        const dup = next.find(x => catKey(x) === catKey(nw));
        if (!dup) next.push(nw);
        if (old !== (dup || nw)) moves.push([old, dup || nw]);
      }
      const add = $('#cat-new', f).value.trim();
      if (add && !next.some(x => catKey(x) === catKey(add))) next.push(add);
      for (const [old, nw] of moves) for (const i of S.insp.filter(x => catKey(x.category) === catKey(old))) await save('insp', { ...i, category: nw });
      await saveCats(next);
      if (inspCat && moves.some(([o]) => catKey(o) === catKey(inspCat))) inspCat = null;
      toast('Categorias salvas'); render();
    });
  $$('[data-catoff]', dlg).forEach(b => b.onclick = () => { const r = b.closest('.catrow'); r.classList.toggle('gone'); b.textContent = r.classList.contains('gone') ? 'Desfazer' : 'Apagar'; });
}
function inspView(id) {
  const i = S.insp.find(x => x.id === id); if (!i) return;
  const link = safeUrl(i.url);
  openDlg(`<div>${inspImg(i) ? `<img class="dimg" src="${esc(inspImg(i))}" alt="" referrerpolicy="no-referrer">` : ''}
    <div class="dform">${i.category ? `<span class="pill planejado">${esc(i.category)}</span>` : ''}<h2>${esc(i.title || 'Sem título')}</h2>
    ${i.tags?.length ? `<div class="tags">${i.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
    ${i.note ? `<p class="notes">${esc(i.note)}</p>` : ''}
    ${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Abrir link original</a>` : ''}
    ${link && !inspImg(i) ? `<button class="btn small" data-act="ifetch" data-id="${i.id}">Buscar imagem do link</button>` : ''}
    <div class="actions"><button class="btn primary" data-act="ito-proj" data-id="${i.id}">Começar projeto com esta ideia</button>
      <button class="btn small" data-act="iedit" data-id="${i.id}">Editar</button>
      <button class="btn small danger" data-act="idel" data-id="${i.id}">Excluir</button>
      <button class="btn small ghost" data-close>Fechar</button></div></div></div>`);
}
const guessSource = u => /pin\.it|pinterest/i.test(u) ? 'Pinterest' : /youtu/i.test(u) ? 'YouTube' : /instagram/i.test(u) ? 'Instagram' : /ravelry/i.test(u) ? 'Ravelry' : u ? 'Site ou blog' : '';

/* ---------- ajustes ---------- */
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (lastHash === 'ajustes') render(); });
function vSettings() {
  const standalone = matchMedia('(display-mode: standalone)').matches;
  return `<header class="sethead band"><h1>Ajustes</h1>${mandalaSvg('spin')}</header>
  <section class="band set">
    <form class="card" id="nameform"><h2>Seu nome</h2><p>Aparece na saudação da página inicial.</p>
      <div class="crow"><input id="u-name" name="name" value="${esc(S.meta.user?.name)}" placeholder="Seu nome" aria-label="Seu nome" style="flex:1 1 180px"><button class="btn primary">Salvar</button></div></form>
    <div class="card"><h2>Cores do app</h2><p>O modo claro ou escuro segue a configuração do celular.</p>
      <div class="pals">${PALETTES.map(x => `<button class="palopt" data-act="pal" data-id="${x.id}" aria-pressed="${x.id === palId}"><span class="dots">${x.c.map(c => `<i style="background:${c}"></i>`).join('')}</span><span>${x.n}<small>${x.d}</small></span></button>`).join('')}</div>
    </div>
    <div class="card"><h2>Instalar no celular</h2>
      ${standalone ? '<p>O app já está instalado neste aparelho.</p>' : installEvt ? '<p>Instale para abrir pela tela inicial, funcionar sem internet e receber pins compartilhados.</p><button class="btn primary" data-act="install">Instalar app</button>' : '<p>No Chrome do Android: toque no menu ⋮ e depois em “Instalar app” ou “Adicionar à tela inicial”.</p>'}
    </div>
    ${sync.settingsCard(esc)}
    <div class="card"><h2>Backup</h2>
      <p>${sync.connected() ? 'Um arquivo com tudo, para guardar à parte. Seus dados também estão no OneDrive.' : 'Seus dados ficam só neste aparelho. Faça um backup de vez em quando e guarde no Google Drive.'}</p>
      <div class="actions" style="margin-top:0"><button class="btn primary" data-act="export">Salvar backup</button>
      <label class="btn upl">Restaurar backup<input type="file" accept="application/json,.json" id="importIn"></label></div>
      <p class="hint" id="usage" style="margin-top:12px">${S.projects.length} projetos · ${S.photos.length} fotos · ${S.insp.length} inspirações</p>
    </div>
    <div class="card"><h2>Apagar tudo</h2><p>Remove todos os projetos, fotos e inspirações deste aparelho.</p><button class="btn danger" data-act="wipe">Apagar todos os dados</button></div>
    <p class="hint" style="margin-top:16px">Mandalando: Crochê Track · versão ${APP_VERSION}</p>
  </section>`;
}
const blobToDataUrl = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
function dataUrlToBlob(u) {
  const [head, data] = u.split(','), mime = head.match(/:(.*?);/)?.[1] || 'image/jpeg';
  const bin = atob(data), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
async function exportBackup() {
  toast('Preparando backup…');
  const photos = await Promise.all(S.photos.map(async f => ({ ...f, blob: f.blob ? await blobToDataUrl(f.blob) : null })));
  const insp = await Promise.all(S.insp.map(async i => ({ ...i, image: i.image ? await blobToDataUrl(i.image) : null })));
  const data = { app: 'diario-croche', version: 1, exportedAt: new Date().toISOString(), projects: S.projects, sessions: S.sessions, photos, insp };
  const name = `mandalando-backup-${today()}.json`;
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Backup do Mandalando' }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove();
  toast('Backup salvo em Downloads');
}
async function importBackup(file) {
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'diario-croche') throw new Error('arquivo não é um backup deste app');
    if (!await ask(`Restaurar ${d.projects.length} projetos, ${d.photos.length} fotos e ${d.insp.length} inspirações? Itens com o mesmo registro serão substituídos.`, 'Restaurar')) return;
    for (const p of d.projects) await save('projects', p);
    for (const s of d.sessions) await save('sessions', s);
    for (const f of d.photos) await save('photos', { ...f, blob: f.blob ? dataUrlToBlob(f.blob) : null });
    for (const i of d.insp) await save('insp', { ...i, image: i.image ? dataUrlToBlob(i.image) : null });
    toast('Backup restaurado'); render();
  } catch (e) { toast('Não deu para restaurar: ' + e.message); }
}

/* ---------- tela ligada ---------- */
let wakeLock = null;
async function setWake(on) {
  try {
    if (on) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { if (!document.hidden) wakeLock = null; }); }
    else { await wakeLock?.release(); wakeLock = null; }
  } catch { wakeLock = null; toast('Este navegador não permite manter a tela ligada'); const w = $('#wake'); if (w) w.checked = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && wakeLock) setWake(true); });

/* ---------- cronômetro ---------- */
setInterval(() => { const t = S.meta.timer; if (t) for (const el of $$('.tclock')) el.textContent = clock(Date.now() - t.startedAt); }, 1000);

function sessionForm(p, s) {
  const isNew = !s;
  s ||= { date: today(), minutes: 30, rowsFrom: '', rowsTo: counters(p).rows, note: '' };
  openDlg(`<form class="dform" id="sform"><h2>${isNew ? 'Registrar sessão' : 'Editar sessão'}</h2>
    <div class="row2"><label class="f">Dia<input type="date" name="date" id="s-date" required value="${esc(s.date)}"></label>
    <label class="f">Horas<input type="number" min="0" name="h" id="s-h" value="${Math.floor((+s.minutes || 0) / 60)}" inputmode="numeric"></label>
    <label class="f">Minutos<input type="number" min="0" max="59" name="m" id="s-m" value="${Math.round(+s.minutes || 0) % 60}" inputmode="numeric"></label></div>
    <div class="row2"><label class="f">Da carreira<input type="number" min="0" name="rowsFrom" id="s-from" value="${esc(s.rowsFrom)}" inputmode="numeric"></label>
    <label class="f">Até a carreira<input type="number" min="0" name="rowsTo" id="s-to" value="${esc(s.rowsTo)}" inputmode="numeric"></label></div>
    <label class="f">Nota<textarea name="note" id="s-note" placeholder="O que fez, dificuldades, onde parou…">${esc(s.note)}</textarea></label>
    <div class="actions end">${isNew ? '' : `<button type="button" class="btn danger" id="sdel">Excluir</button>`}<button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
    async fd => {
      const minutes = (+fd.get('h') || 0) * 60 + (+fd.get('m') || 0);
      await save('sessions', { ...s, id: s.id || uid(), projectId: p.id, date: fd.get('date'), minutes, rowsFrom: fd.get('rowsFrom'), rowsTo: fd.get('rowsTo'), note: fd.get('note').trim() });
      await touchProject(p); toast('Sessão salva'); render();
    });
  if (!isNew) $('#sdel').onclick = async () => { if (await ask('Excluir esta sessão do diário?')) { await removeRec('sessions', s.id); render(); } };
}
async function touchProject(p) {
  if (p.status === 'planejado' || p.status === 'pausado') p.status = 'andamento';
  if (!p.startDate) p.startDate = today();
  await save('projects', p);
}

/* ---------- fotos ---------- */
function photoView(id) {
  const f = S.photos.find(x => x.id === id); if (!f) return;
  const p = proj(f.projectId);
  openDlg(`<form id="phform">${f.blob ? `<img class="dimg" src="${imgUrl(f)}" alt="">` : ''}<div class="dform">
    <div class="row2"><label class="f">Data<input type="date" name="date" id="ph-date" value="${esc(f.date)}"></label></div>
    <label class="f">Legenda<input name="caption" id="ph-cap" value="${esc(f.caption)}" placeholder="Ex.: terminei a frente"></label>
    <label class="switch"><input type="checkbox" name="final" id="ph-final" ${f.final ? 'checked' : ''}> Foto do resultado final</label>
    <label class="switch"><input type="checkbox" name="cover" id="ph-cover" ${p?.coverId === f.id ? 'checked' : ''}> Usar como capa do projeto</label>
    <div class="actions end"><button type="button" class="btn danger" id="phdel">Excluir</button><button type="button" class="btn ghost" data-close>Fechar</button><button class="btn primary">Salvar</button></div></div></form>`,
    async fd => {
      await save('photos', { ...f, date: fd.get('date'), caption: fd.get('caption').trim(), final: fd.get('final') === 'on' });
      if (p) { const want = fd.get('cover') === 'on'; if (want) p.coverId = f.id; else if (p.coverId === f.id) p.coverId = null; await save('projects', p); }
      render();
    });
  $('#phdel').onclick = async () => { if (await ask('Excluir esta foto?')) { await removeRec('photos', f.id); render(); } };
}

/* ---------- ações (cliques) ---------- */
const ACT = {
  filter: el => { homeFilter = el.dataset.f; render(); },
  pal: async el => { applyPalette(el.dataset.id); await setMeta('pal', { v: palId }); render(); },
  cnt: async el => {
    const id = lastHash.match(/^p-([a-z0-9]+)/)?.[1], p = proj(id); if (!p) return;
    const c = counters(p), k = el.dataset.k, d = +el.dataset.d;
    c[k] = Math.max(0, (c[k] || 0) + d);
    if (k === 'rows' && d > 0 && c.autoReset) c.stitches = 0;
    navigator.vibrate?.(d > 0 ? 18 : [8, 40, 8]);
    for (const key of ['rows', 'stitches']) {
      $(`#v-${key}`).textContent = c[key];
      const goal = c[key === 'rows' ? 'rowGoal' : 'stitchGoal'], b = $(`#b-${key}`);
      if (b && goal) b.style.width = Math.min(100, c[key] / goal * 100) + '%';
    }
    const wasPlanned = p.status !== 'andamento' || !p.startDate;
    if (wasPlanned) { await touchProject(p); render(); } else save('projects', p);
  },
  cgoal: () => {
    const p = proj(lastHash.match(/^p-([a-z0-9]+)/)?.[1]); if (!p) return;
    const c = counters(p);
    openDlg(`<form class="dform"><h2>Metas</h2><p class="muted">Deixe 0 para não usar meta.</p>
      <div class="row2"><label class="f">Total de carreiras<input type="number" min="0" name="rowGoal" id="g-rows" value="${c.rowGoal || 0}" inputmode="numeric"></label>
      <label class="f">Pontos por carreira<input type="number" min="0" name="stitchGoal" id="g-st" value="${c.stitchGoal || 0}" inputmode="numeric"></label></div>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
      async fd => { c.rowGoal = +fd.get('rowGoal') || 0; c.stitchGoal = +fd.get('stitchGoal') || 0; await save('projects', p); render(); });
  },
  creset: async () => {
    const p = proj(lastHash.match(/^p-([a-z0-9]+)/)?.[1]); if (!p) return;
    if (!await ask('Zerar carreira e pontos deste projeto?', 'Zerar')) return;
    const c = counters(p); c.rows = 0; c.stitches = 0; await save('projects', p); render();
  },
  tstart: async () => {
    const p = proj(lastHash.match(/^p-([a-z0-9]+)/)?.[1]); if (!p) return;
    await setMeta('timer', { projectId: p.id, startedAt: Date.now(), rowsAtStart: counters(p).rows });
    await touchProject(p); render();
  },
  tstop: async () => {
    const t = S.meta.timer, p = proj(t?.projectId); if (!t) return;
    const minutes = Math.round((Date.now() - t.startedAt) / 60000);
    await delMeta('timer');
    if (p && minutes >= 1) {
      await save('sessions', { id: uid(), projectId: p.id, date: ymd(new Date(t.startedAt)), start: new Date(t.startedAt).toTimeString().slice(0, 5), minutes, rowsFrom: t.rowsAtStart, rowsTo: counters(p).rows, note: '' });
      toast(`Sessão de ${fmtMin(minutes)} salva no diário`);
    } else toast('Sessão com menos de 1 minuto, não registrada');
    render();
  },
  sadd: () => { const p = proj(lastHash.match(/^p-([a-z0-9]+)/)?.[1]); if (p) sessionForm(p); },
  sedit: el => { const s = S.sessions.find(x => x.id === el.dataset.id); if (s) sessionForm(proj(s.projectId), s); },
  pview: el => photoView(el.dataset.id),
  finish: async el => { const p = proj(el.dataset.id); p.status = 'finalizado'; p.endDate ||= today(); await save('projects', p); toast('Parabéns pela peça pronta!'); render(); },
  pdel: async el => {
    const p = proj(el.dataset.id);
    if (!await ask(`Excluir “${p.name}” com todas as sessões e fotos?${sync.connected() ? ' A nota no Obsidian fica guardada como arquivada.' : ' Não dá para desfazer.'}`)) return;
    sync.onDelete('projects', p);
    for (const s of sessionsOf(p.id)) await removeRec('sessions', s.id, { remote: true });
    for (const f of photosOf(p.id)) await removeRec('photos', f.id, { remote: true });
    if (S.meta.timer?.projectId === p.id) await delMeta('timer');
    await removeRec('projects', p.id, { remote: true }); toast('Projeto excluído'); go('#projetos');
  },
  addYarn: () => $('#yarns').insertAdjacentHTML('beforeend', yarnRow()),
  rmYarn: el => el.closest('.yrow').remove(),
  iadd: () => inspForm(),
  iview: el => inspView(el.dataset.id),
  iedit: el => inspForm(S.insp.find(x => x.id === el.dataset.id)),
  ifetch: async el => {
    const i = S.insp.find(x => x.id === el.dataset.id); if (!i) return;
    el.disabled = true; el.textContent = 'Buscando…';
    try {
      const pv = await linkPreview(i.url);
      if (!pv.image) { toast('Não achei imagem nesse link'); el.textContent = 'Sem imagem nesse link'; return; }
      const blob = await fetchImageBlob(pv.image);
      if (blob) i.image = blob; else i.imageUrl = pv.image;
      await save('insp', i); toast('Imagem encontrada'); inspView(i.id); if (lastHash === 'inspiracoes') { const l = $('#ilist'); if (l) l.innerHTML = inspCards(); }
    } catch (e) { toast('Não consegui buscar: ' + e.message); el.disabled = false; el.textContent = 'Tentar de novo'; }
  },
  idel: async el => {
    const i = S.insp.find(x => x.id === el.dataset.id); if (!i) return;
    if (!await ask('Excluir esta inspiração?')) return;
    sync.onDelete('insp', i); await removeRec('insp', i.id, { remote: true }); render();
  },
  'sync-connect': () => sync.login(),
  'sync-now': () => { toast('Sincronizando…'); sync.run(); },
  'sync-off': async () => { if (!await ask('Desconectar do OneDrive? As notas continuam no cofre e os dados continuam neste aparelho.', 'Desconectar')) return; await sync.disconnect(); toast('Desconectado'); render(); },
  itag: el => { inspTag = el.dataset.t; render(); },
  icat: el => { const c = el.dataset.c; inspCat = c === '__grid' ? null : c; inspTag = ''; inspQuery = ''; render(); },
  icats: () => catsDialog(),
  'ito-proj': async el => {
    const i = S.insp.find(x => x.id === el.dataset.id); dlg.close();
    const id = uid();
    const p = { id, createdAt: Date.now(), name: i.title || 'Novo projeto', status: 'planejado', startDate: '', endDate: '', pattern: { source: guessSource(i.url), title: i.title, author: '', link: i.url }, yarns: [], hooks: '', notes: i.note || '', counters: { rows: 0, stitches: 0, rowGoal: 0, stitchGoal: 0, autoReset: true }, inspId: i.id };
    const img = i.image || (i.imageUrl ? await fetchImageBlob(i.imageUrl) : null);
    if (img) { const fid = uid(); await save('photos', { id: fid, projectId: id, blob: img, date: today(), caption: 'Inspiração', final: false, createdAt: Date.now() }); p.coverId = fid; }
    await save('projects', p); toast('Projeto criado como planejado'); go(`#editar-${id}`);
  },
  install: async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; render(); },
  export: exportBackup,
  wipe: async () => {
    if (!await ask('Apagar TODOS os projetos, fotos e inspirações deste aparelho?', 'Apagar tudo')) return;
    for (const s of Object.values(STORES)) await db.clear(s).catch(() => {});
    S.projects = []; S.sessions = []; S.photos = []; S.insp = []; S.meta = { examplesRemoved: { id: 'examplesRemoved' } };
    await db.put('meta', S.meta.examplesRemoved).catch(() => {});
    toast('Tudo apagado'); go('#inicio');
  },
};
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = ACT[el.dataset.act]; if (!fn) return;
  e.preventDefault();
  try { await fn(el, e); } catch (err) { console.error(err); toast('Algo deu errado: ' + err.message); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'photoIn') {
    const pid = t.dataset.pid, files = [...t.files]; if (!files.length) return;
    toast(files.length > 1 ? `Salvando ${files.length} fotos…` : 'Salvando foto…');
    for (const f of files) await save('photos', { id: uid(), projectId: pid, blob: await shrink(f), date: today(), caption: '', final: false, createdAt: Date.now() });
    const p = proj(pid); if (p) await save('projects', p);
    toast('Fotos adicionadas'); render();
  } else if (t.id === 'importIn' && t.files[0]) importBackup(t.files[0]);
  else if (t.id === 'autoReset') { const p = proj(lastHash.match(/^p-([a-z0-9]+)/)?.[1]); if (p) { counters(p).autoReset = t.checked; save('projects', p); } }
  else if (t.id === 'wake') setWake(t.checked);
});
document.addEventListener('submit', async e => {
  if (e.target.id === 'pform') { e.preventDefault(); submitProject(e.target); }
  else if (e.target.id === 'syncform') { e.preventDefault(); await sync.saveSettings(new FormData(e.target)); render(); }
  else if (e.target.id === 'nameform') { e.preventDefault(); const n = $('#u-name', e.target).value.trim(); await setMeta('user', { name: n }); toast(n ? `Prazer, ${n}!` : 'Nome removido'); render(); }
});
document.addEventListener('input', e => {
  if (e.target.id !== 'isearch') return;
  const was = inspQuery; inspQuery = e.target.value;
  if (inspCat === null && !!was !== !!inspQuery) { render(); const el = $('#isearch'); el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); return; }
  const list = $('#ilist'); if (list) list.innerHTML = inspCards();
});

function afterRender() {}

/* exportação da lista (visualizador do Claude) */
addEventListener('claude:export', e => e.detail?.setRows?.('#list', S.projects.map(p => ({ Projeto: p.name, Status: STATUS[p.status] || '', Início: fmtDate(p.startDate), Fim: fmtDate(p.endDate), Carreira: String(counters(p).rows), Tempo: fmtMin(minutesOf(p.id)) }))));

/* ---------- sincronização com o OneDrive / Obsidian ---------- */
let refreshPending = false;
function refresh() {
  // não redesenha no meio de um formulário ou diálogo aberto; espera fechar
  if (dlg.open || /^(novo|editar-)/.test(lastHash || '')) { refreshPending = true; return; }
  refreshPending = false; render();
}
dlg.addEventListener('close', () => { if (refreshPending) setTimeout(refresh, 50); });
addEventListener('hashchange', () => { refreshPending = false; });
const sync = createSync({ S, save, removeRec, setMeta, delMeta, toast, uid, today, refresh });

/* ---------- remove os exemplos das primeiras versões ---------- */
// Versões antigas criavam 1 projeto e 2 inspirações de exemplo. Apaga só esses itens, pelo nome exato.
async function removeExamples() {
  if (S.meta.examplesRemoved) return;
  for (const p of S.projects.filter(p => p.name === 'Bolsa de fio de malha (exemplo)')) {
    for (const x of S.sessions.filter(x => x.projectId === p.id)) await removeRec('sessions', x.id);
    for (const f of S.photos.filter(f => f.projectId === p.id)) await removeRec('photos', f.id);
    if (S.meta.timer?.projectId === p.id) await delMeta('timer');
    if (S.meta.last?.projectId === p.id) await delMeta('last');
    await removeRec('projects', p.id);
  }
  for (const i of S.insp.filter(i => i.title === 'Cesto organizador com alças (exemplo)' || i.title === 'Polvo de amigurumi (exemplo)')) await removeRec('insp', i.id);
  await setMeta('examplesRemoved', {});
}

/* ---------- compartilhar do Pinterest (share target) ---------- */
function handleShare() {
  const q = new URLSearchParams(location.search);
  if (!q.has('url') && !q.has('text') && !q.has('title')) return;
  const text = q.get('text') || '';
  const url = q.get('url') || text.match(/https?:\/\/\S+/)?.[0] || '';
  const title = (q.get('title') || text.replace(url, '').replace(/check out this pin!?/i, '').trim()).slice(0, 120);
  history.replaceState(null, '', location.pathname + '#inspiracoes');
  render();
  inspForm({ url, title });
}

/* ---------- início ---------- */
showSplash();
(async () => {
  await load();
  if (S.meta.pal?.v && S.meta.pal.v !== palId) applyPalette(S.meta.pal.v);
  await removeExamples();
  await sync.handleRedirect();
  render();
  handleShare();
  sync.start();
  if ('serviceWorker' in navigator) {
    // quando uma versão nova do app assume, recarrega uma vez para já usar o código novo
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded && !dlg.open) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
  }
})();
