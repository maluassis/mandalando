// Mandalando: Crochê Track — diário de crochê (PWA pessoal). Dados ficam no próprio aparelho (IndexedDB).
import { createSync } from './sync.js';
import { pdfInfo, openReader } from './reader.js';
import { recipeParts, pdfKey } from './md.js';
import { illusSvg, ILLUS_KEYS } from './illus.js';
import { NEWS, newer } from './news.js';
import { LANG, LANGS, LOCALE, setLang, langChosen, suggestLang, startTranslating, tr } from './i18n.js';
import { createStock, ICON_SCAN } from './stock.js';
import { createMeasures } from './measures.js';
import { createCatalog } from './catalog.js';
import { createWriter } from './writer.js';
import { createFilet } from './filet.js';
const APP_VERSION = '0.62.3';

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
const fmtDate = s => s ? parseYmd(s).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const DUR = { ru: [' ч', ' мин', ' '], zh: ['小时', '分钟', ''], ja: ['時間', '分', ''] }[LANG];
const fmtMin = m => { m = Math.round(m || 0); const h = Math.floor(m / 60), r = m % 60; if (DUR) return h ? `${h}${DUR[0]}${r ? DUR[2] + r + DUR[1] : ''}` : `${r}${DUR[1]}`; return h ? `${h}h${r ? pad(r) : ''}` : `${r} min`; };
const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
// "mais vídeos": um link por linha (ou separados por espaço/vírgula), na ordem
const vidLines = t => String(t || '').split(/[\s,]+/).map(x => safeUrl(x.trim())).filter(Boolean);
const vidsField = (list, id) => `<label class="f">Mais vídeos (partes 2, 3…)<textarea name="videos" id="${id}" rows="2" placeholder="Um link por linha, na ordem" enterkeyhint="enter" autocapitalize="off" autocorrect="off" spellcheck="false">${esc((list || []).join('\n'))}</textarea><span class="hint">Para tutoriais em vários vídeos.</span></label>`;

const STATUS = { andamento: 'Em andamento', pausado: 'Pausado', planejado: 'Planejado', finalizado: 'Finalizado' };
const SOURCES = ['Pinterest', 'YouTube', 'Instagram', 'Revista ou livro', 'Site ou blog', 'Ravelry', 'Autoral', 'Outro'];
const YARN_COLORS = ['#e8657e', '#f3b23a', '#3f9b92', '#8f6bc4', '#e98a4f', '#4d86c6', '#c45c9a', '#7aa65a'];
const NAMED = [[/vermelh|cereja|vinho|bord/, '#b8283c'], [/rosa|pink|chiclete|salm/, '#f08aa6'], [/lil[aá]s|roxo|uva|lavanda/, '#9a72c9'], [/azul|marinho|jeans|turquesa/, '#4d86c6'],
  [/verde|menta|oliva|musgo/, '#5e9e62'], [/mostarda|amarel|ouro|dourad/, '#e6b02e'], [/laranja|terracota|coral|ferrugem/, '#e3793f'], [/marrom|caf[eé]|chocolate|caramelo|tabaco/, '#8a5a3c'],
  [/bege|cru|nude|areia|natural|creme|off/, '#e8d8bf'], [/branc/, '#f7f4ef'], [/pret/, '#222'], [/cinza|grafite|chumbo|prata/, '#9a9aa0']];
const hashOf = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const palColor = id => `var(--p${1 + hashOf(id) % 4})`;
/* ---------- preferências, tema e paletas criadas ---------- */
const prefs = () => S.meta.prefs || {};
const RULER_COLORS = [['app', 'Cor do app', 'var(--acc)'], ['amarelo', 'Amarelo', '#f2c200'], ['verde', 'Verde', '#2e9e4f'], ['azul', 'Azul', '#2f7fe0'], ['rosa', 'Rosa', '#e0507f'], ['laranja', 'Laranja', '#f07a1a'], ['roxo', 'Roxo', '#8a55d6']];
const RULER_H = [['fina', 'Fina', 0.025], ['media', 'Média', 0.04], ['grossa', 'Grossa', 0.06], ['bem', 'Bem grossa', 0.09]];
const rulerColor = () => (RULER_COLORS.find(x => x[0] === prefs().rulerColor) || RULER_COLORS[0]);
const rulerH = () => (RULER_H.find(x => x[0] === prefs().rulerH) || RULER_H[1]);
const rulerDim = () => prefs().rulerDim !== false;
const readerStyle = () => `--rule:${rulerColor()[2]}`;
const setPref = (k, v) => setMeta('prefs', { ...prefs(), [k]: v });
let themeId = 'auto';
const FS = [['0.9', 'Pequena'], ['1', 'Normal'], ['1.15', 'Grande'], ['1.3', 'Maior']];
let fsId = '1';
function applyFontSize(v) {
  fsId = FS.some(x => x[0] === v) ? v : '1';
  if (fsId === '1') document.documentElement.style.removeProperty('--fs'); else document.documentElement.style.setProperty('--fs', fsId);
  try { localStorage.setItem('fontsize', fsId); } catch {}
}
try { applyFontSize(localStorage.getItem('fontsize') || '1'); } catch {}
function applyTheme(t) {
  themeId = ['light', 'dark'].includes(t) ? t : 'auto';
  if (themeId === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = themeId;
  try { localStorage.setItem('theme', themeId); } catch {}
  updateThemeColor();
}
// cores: conversões e contraste
const hex2rgb = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const rgb2hex = rgb => '#' + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
function rgb2hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return { h, s: s * 100, l: l * 100 };
}
function hsl(h, s, l) {
  s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  return rgb2hex([0, 8, 4].map(n => 255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))));
}
const lum = hex => { const [r, g, b] = hex2rgb(hex).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const bestInk = (bg, dark, light = '#ffffff') => contrast(bg, dark) >= contrast(bg, light) ? dark : light;
function readable(c, bg, dir) { const H = rgb2hsl(hex2rgb(c)); let l = H.l, out = c; for (let i = 0; i < 40 && contrast(out, bg) < 4.5; i++) { l = clamp(l + dir * 2, 0, 100); out = hsl(H.h, H.s, l); } return out; }
// a partir de 4 cores, calcula todas as variáveis da paleta (claro e escuro)
function derivePalette(c) {
  const [top, acc, sup, p4] = c, T = rgb2hsl(hex2rgb(top)), A = rgb2hsl(hex2rgb(acc)), U = rgb2hsl(hex2rgb(sup));
  const L = {}, D = {};
  L.bg = hsl(T.h, Math.min(T.s, 40), 98); D.bg = hsl(T.h, Math.min(T.s, 25), 9);
  L.card = '#ffffff'; D.card = hsl(T.h, Math.min(T.s, 20), 13);
  L.ink = hsl(T.h, Math.min(T.s, 30), 15); D.ink = hsl(T.h, Math.min(T.s, 30), 94);
  L.muted = hsl(T.h, Math.min(T.s, 12), 42); D.muted = hsl(T.h, Math.min(T.s, 14), 68);
  L.line = hsl(T.h, Math.min(T.s, 35), 91); D.line = hsl(T.h, Math.min(T.s, 18), 22);
  L.top = top; D.top = hsl(T.h, Math.min(T.s, 45), 18);
  L['top-ink'] = bestInk(top, hsl(T.h, Math.min(T.s, 60), 14)); D['top-ink'] = hsl(T.h, Math.min(T.s, 60), 90);
  L.acc = acc; D.acc = hsl(A.h, A.s, clamp(A.l + 10, 55, 78));
  L['acc-ink'] = bestInk(acc, hsl(A.h, 60, 12)); D['acc-ink'] = bestInk(D.acc, hsl(A.h, 60, 12));
  L.link = readable(acc, L.bg, -1); D.link = readable(D.acc, D.bg, 1);
  L.sup = sup; D.sup = hsl(U.h, U.s, clamp(U.l + 8, 50, 80));
  L['sup-ink'] = bestInk(sup, hsl(U.h, 60, 12)); D['sup-ink'] = bestInk(D.sup, hsl(U.h, 60, 12));
  const vars = {};
  for (const k in L) vars[k] = L[k] === D[k] ? L[k] : `light-dark(${L[k]},${D[k]})`;
  Object.assign(vars, { p1: acc, p2: sup, p3: hsl(T.h, Math.max(T.s, 45), 55), p4 });
  const checks = [['o texto do topo pode ficar difícil de ler', contrast(L.top, L['top-ink']), 4.5], ['o texto dos botões pode ficar difícil de ler', contrast(L.acc, L['acc-ink']), 3], ['no modo escuro, o texto dos botões pode ficar difícil de ler', contrast(D.acc, D['acc-ink']), 3], ['os botões quase somem no fundo claro', contrast(L.acc, L.bg), 1.6]];
  return { vars, top: [L.top, D.top], checks };
}
const PAL_VARS = ['bg', 'card', 'ink', 'muted', 'line', 'top', 'top-ink', 'acc', 'acc-ink', 'link', 'sup', 'sup-ink', 'p1', 'p2', 'p3', 'p4'];
function setCustomVars(c) {
  const st = document.documentElement.style;
  if (!c) { for (const k of PAL_VARS) st.removeProperty('--' + k); return null; }
  const d = derivePalette(c); for (const k of PAL_VARS) st.setProperty('--' + k, d.vars[k]); return d;
}
function myPals() { try { return JSON.parse(localStorage.getItem('mypals') || 'null') || S.meta?.mypals?.list || []; } catch { return []; } }
async function saveMyPals(list) { try { localStorage.setItem('mypals', JSON.stringify(list)); } catch {} await setMeta('mypals', { list }); }
// pega as cores principais de uma foto (fio, peça, inspiração)
async function colorsFromImage(file) {
  const bmp = await createImageBitmap(file); const cv = document.createElement('canvas'); const k = 64 / Math.max(bmp.width, bmp.height);
  cv.width = Math.max(1, Math.round(bmp.width * k)); cv.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = cv.getContext('2d'); ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
  const px = ctx.getImageData(0, 0, cv.width, cv.height).data, bins = new Map();
  for (let i = 0; i < px.length; i += 4) { if (px[i + 3] < 128) continue; const key = (px[i] >> 4) << 8 | (px[i + 1] >> 4) << 4 | (px[i + 2] >> 4); const b = bins.get(key) || { n: 0, r: 0, g: 0, b: 0 }; b.n++; b.r += px[i]; b.g += px[i + 1]; b.b += px[i + 2]; bins.set(key, b); }
  const cols = [...bins.values()].sort((a, b) => b.n - a.n).map(b => rgb2hex([b.r / b.n, b.g / b.n, b.b / b.n]));
  const dist = (a, b) => { const x = hex2rgb(a), y = hex2rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  const pick = []; for (const c of cols) { if (pick.every(p => dist(p, c) > 60)) pick.push(c); if (pick.length >= 8) break; }
  if (!pick.length) return null;
  const sat = c => { const h = rgb2hsl(hex2rgb(c)); return h.s * (1 - Math.abs(h.l - 55) / 55); };
  const bySat = [...pick].sort((a, b) => sat(b) - sat(a));
  const acc = bySat[0], sup = bySat.find(c => c !== acc && Math.abs(rgb2hsl(hex2rgb(c)).h - rgb2hsl(hex2rgb(acc)).h) > 25) || bySat[1] || acc;
  const rest = pick.filter(c => c !== acc && c !== sup), p4 = rest[0] || sup;
  const T = rgb2hsl(hex2rgb(rest[1] || acc)); // topo: um tom clarinho de uma das cores da foto
  return [hsl(T.h, clamp(T.s, 30, 70), 88), acc, sup, p4];
}
function paletteEditor(existing) {
  const base = existing?.c || (PALETTES.find(x => x.id === palId)?.c) || myPals().find(x => x.id === palId)?.c || PALETTES[0].c;
  const c = [...base], before = palId; let saved = false;
  const LABELS = ['Topo das páginas', 'Botões e destaques', 'Cor de apoio', 'Quarto tom (capas)'];
  openDlg(`<form class="dform" id="palform"><h2>${existing ? 'Editar paleta' : 'Criar minha paleta'}</h2>
    <p class="muted">Escolha 4 cores. O app calcula o resto, inclusive o modo escuro. Você já vê o resultado no app.</p>
    <label class="f">Nome da paleta<input name="n" value="${esc(existing?.n || 'Minha paleta')}" required></label>
    <div class="pcols">${LABELS.map((l, k) => `<label class="pcol"><input type="color" data-pc="${k}" value="${c[k]}"><span>${l}</span></label>`).join('')}</div>
    <label class="btn small upl">Pegar as cores de uma foto<input type="file" accept="image/*" id="palphoto"></label>
    <p class="pcheck" id="pcheck"></p>
    <div class="actions end">${existing ? '<button type="button" class="btn small danger" id="paldel">Apagar</button>' : ''}<button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
    async fd => {
      const list = myPals(), id = existing?.id || 'my-' + uid(), rec = { id, n: String(fd.get('n')).trim() || 'Minha paleta', c: [...c] };
      const i = list.findIndex(x => x.id === id); if (i < 0) list.push(rec); else list[i] = rec;
      await saveMyPals(list); saved = true; applyPalette(id); await setMeta('pal', { v: id }); toast('Paleta salva'); render();
    });
  const show = () => {
    const d = setCustomVars(c); document.documentElement.dataset.pal = 'custom';
    const bad = d.checks.filter(([, v, min]) => v < min).map(([n]) => n);
    $('#pcheck').innerHTML = bad.length ? `⚠ Atenção: ${bad.join('; ')}. Tente uma cor mais clara ou mais escura.` : '✓ Boa leitura em todas as partes.';
    $('#pcheck').classList.toggle('warn', !!bad.length);
  };
  $$('[data-pc]', dlg).forEach(inp => inp.oninput = () => { c[+inp.dataset.pc] = inp.value; show(); });
  $('#palphoto').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const got = await colorsFromImage(f); if (!got) return toast('Não achei cores nessa foto'); got.forEach((v, k) => { c[k] = v; $(`[data-pc="${k}"]`, dlg).value = v; }); show(); } catch { toast('Não consegui ler essa foto'); } };
  const del = $('#paldel'); if (del) del.onclick = async () => { await saveMyPals(myPals().filter(x => x.id !== existing.id)); saved = true; dlg.close(); applyPalette('mandala'); await setMeta('pal', { v: 'mandala' }); toast('Paleta apagada'); render(); };
  dlg.addEventListener('close', () => { if (!saved) applyPalette(before); }, { once: true });
  show();
}

/* ---------- tela: ajustes (por categorias) ---------- */
const SET_CATS = [
  ['voce', 'Você', () => S.meta.user?.name || 'Seu nome'],
  ['aparencia', 'Aparência', () => `${(PALETTES.find(x => x.id === palId) || myPals().find(x => x.id === palId))?.n || ''} · ${({ auto: 'tema automático', light: 'tema claro', dark: 'tema escuro' })[themeId]}${fsId !== '1' ? ' · letra ' + FS.find(x => x[0] === fsId)[1].toLowerCase() : ''}`],
  ['contador', 'Contador e leitor', () => [prefs().vibrate ? 'vibra ao contar' : 'sem vibração', brk().on ? `pausa a cada ${brk().every} min` : 'sem aviso de pausa', prefs().rdDark ? 'leitor no escuro' : 'leitor claro'].join(' · ')],
  ['negocios', 'Negócios', () => !bizPrefs().on ? 'desligado' : BIZ ? 'ligado' : BIZ_ERR ? 'não carregou' : 'ligado · sem módulo'],
  ['dados', 'Dados, backup e nuvem', () => `${tr(sync.connected() ? 'OneDrive conectado' : 'só neste aparelho')} · ${S.projects.length} projetos · ${S.recipes.length} receitas`],
  ['sobre', 'Sobre e instalação', () => `versão ${APP_VERSION}`],
];
// OneDrive/Obsidian: sempre visível em Ajustes (antes ficava escondido atrás de 5 toques na versão)
const obsidianOn = () => true;
const setCats = () => SET_CATS;
let verTaps = 0, verTimer = 0;
async function verTap() {
  clearTimeout(verTimer); verTimer = setTimeout(() => { verTaps = 0; }, 2000);
  if (++verTaps < 5) return;
  verTaps = 0;
  if (sync.connected() || S.meta.synccfg) { toast('A sincronização com o OneDrive e o Obsidian já está ligada neste aparelho'); return; }
  const on = !prefs().obsidian;
  await setPref('obsidian', on);
  toast(on ? 'Sincronização com o OneDrive e o Obsidian liberada em Ajustes' : 'Sincronização com o OneDrive e o Obsidian escondida');
  render();
}
function vSettings(sub) {
  if (sub === 'nuvem') sub = 'dados'; // endereço antigo (e volta do login do OneDrive)
  const cat = setCats().find(x => x[0] === sub);
  if (!cat) return `<header class="sethead band"><h1>Ajustes</h1>${mandalaSvg('spin')}</header>
    <section class="band set"><div class="setlist">${setCats().map(([id, n, d]) => `<a class="setrow" href="#ajustes-${id}"><span><b>${n}</b><small>${esc(d())}</small></span><span class="chev" aria-hidden="true">›</span></a>`).join('')}</div>
    <p class="hint" style="margin-top:16px">Mandalando: Crochê Track · versão ${APP_VERSION}</p></section>`;
  return `<header class="sethead band"><div><a class="chip onink" href="#ajustes">‹ Ajustes</a><h1 style="margin-top:10px">${cat[1]}</h1></div>${mandalaSvg('spin')}</header>
    <section class="band set">${SET_PAGES[sub]()}</section>`;
}
const fmtNewsDate = d => new Date(d + 'T12:00').toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
const newsHtml = list => list.map(n => `<div class="news"><h3>Versão ${n.v} <small>${fmtNewsDate(n.d)}</small></h3><ul>${n.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('');
// depois de uma atualização, mostra uma vez o que mudou desde a última versão vista neste aparelho
async function showNews() {
  const seen = S.meta.seen?.v;
  await setMeta('seen', { v: APP_VERSION });
  let list;
  if (seen) list = NEWS.filter(n => newer(n.v, seen) && !newer(n.v, APP_VERSION));
  else if (S.projects.length || S.recipes.length || S.insp.length) list = NEWS.filter(n => n.v === APP_VERSION); // já usava o app antes das novidades existirem
  else return; // instalação nova: nada a anunciar
  if (!list?.length || dlg.open) return;
  openDlg(`<form class="dform"><h2>O que há de novo</h2>${newsHtml(list.slice(0, 4))}
    ${list.length > 4 ? `<p class="hint">E mais ${list.length - 4} ${list.length - 4 === 1 ? 'versão' : 'versões'} em Ajustes → Sobre.</p>` : '<p class="hint">Esta lista fica em Ajustes → Sobre.</p>'}
    <div class="actions end"><button class="btn primary">Legal!</button></div></form>`, () => {});
}
/* ---------- módulo Negócios (opcional, carregado de fora) ----------
   O código da função Negócios fica num repositório privado e é publicado num endereço próprio.
   Este app só guarda o endereço e, com a função ligada, carrega o módulo e mostra as telas dele. */
let BIZ = null, BIZ_ERR = '';
const bizPrefs = () => ({ on: false, url: '', ...(S.meta.biz_cfg || {}) });
function bizApi() {
  return { S, save, setMeta, delMeta, esc, toast, toastUndo, openDlg, ask, go, render, uid, today, fmtMin, minutesOf, proj, counters, $, $$, get dlg() { return dlg; }, version: APP_VERSION };
}
async function loadBiz() {
  const c = bizPrefs(); BIZ = null; BIZ_ERR = '';
  if (!c.on || !c.url) return;
  try {
    const mod = await import(/* @vite-ignore */ c.url);
    const b = await mod.default(bizApi());
    if (!b || typeof b.render !== 'function') throw new Error('o arquivo não parece ser o módulo Negócios');
    for (const [k, fn] of Object.entries(b.acts || {})) ACT[k] = fn;
    BIZ = b;
  } catch (e) { BIZ_ERR = e.message || String(e); }
}
const bizCall = (fn, ...a) => { try { return BIZ?.[fn]?.(...a) || ''; } catch (e) { return ''; } };
function vBiz(sub) {
  const c = bizPrefs();
  if (BIZ) { try { return BIZ.render(sub); } catch (e) { return `<section class="band"><p class="warn">O módulo Negócios deu erro: ${esc(e.message)}</p></section>`; } }
  return `<header class="sethead band"><h1>Negócios</h1>${mandalaSvg('spin')}</header><section class="band"><div class="card">
    <p>${!c.on ? 'A função Negócios está desligada.' : !c.url ? 'Falta o endereço do módulo Negócios.' : `Não consegui carregar o módulo: ${esc(BIZ_ERR)}`}</p>
    <a class="btn primary" href="#ajustes-negocios">Ajustes de Negócios</a></div></section>`;
}
const SET_PAGES = {
  voce: () => `<form class="card" id="nameform"><h2>Seu nome</h2><p>Aparece na saudação da página inicial.</p>
      <div class="crow"><input id="u-name" name="name" value="${esc(S.meta.user?.name)}" placeholder="Seu nome" aria-label="Seu nome" style="flex:1 1 180px"><button class="btn primary">Salvar</button></div></form>
    <div class="card"><h2>Sua marca</h2><p>Vai no topo e no rodapé das suas receitas autorais exportadas (PDF ou página).</p><button class="btn" data-act="wbrand">${prefs().brand?.name || prefs().brand?.logo ? '✎ Editar marca' : '+ Criar marca'}</button></div>
    <div class="card"><h2>Idioma</h2>${langChips()}${obsidianOn() ? `<p class="hint" translate="no">${{ pt: 'As notas do Obsidian continuam em português.', en: 'Obsidian notes stay in Portuguese.', es: 'Las notas de Obsidian siguen en portugués.', zh: 'Obsidian 笔记仍为葡萄牙语。', ru: 'Заметки Obsidian остаются на португальском.', ja: 'Obsidian のノートはポルトガル語のままです。' }[LANG]}</p>` : ''}</div>`,
  aparencia: () => `<div class="card"><h2>Página inicial</h2><p>Escolha os blocos e atalhos da página inicial.</p><button class="btn" data-act="homeedit">✎ Personalizar o início</button></div>
    <div class="card"><h2>Tema</h2><p>Automático segue a configuração do celular.</p>
      <div class="chips wrap">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([v, n]) => `<button class="chip" data-act="theme" data-v="${v}" aria-pressed="${themeId === v}">${n}</button>`).join('')}</div></div>
    <div class="card"><h2>Tamanho das letras</h2><p class="fsdemo">Assim fica o texto do app: “Carreira 12 de 40”.</p>
      <div class="chips wrap">${FS.map(([v, n]) => `<button class="chip" data-act="fontsize" data-v="${v}" aria-pressed="${fsId === v}">${n}</button>`).join('')}</div></div>
    <div class="card"><h2>Cores do app</h2>
      <div class="pals">${PALETTES.map(x => `<button class="palopt" data-act="pal" data-id="${x.id}" aria-pressed="${x.id === palId}"><span class="dots">${x.c.map(c => `<i style="background:${c}"></i>`).join('')}</span><span>${x.n}<small>${x.d}</small></span></button>`).join('')}
      ${myPals().map(x => `<div class="palmine"><button class="palopt" data-act="pal" data-id="${x.id}" aria-pressed="${x.id === palId}"><span class="dots">${x.c.map(c => `<i style="background:${c}"></i>`).join('')}</span><span>${esc(x.n)}<small>Criada por você</small></span></button><button class="icon-btn" data-act="paledit" data-id="${x.id}" aria-label="Editar ${esc(x.n)}">✎</button></div>`).join('')}</div>
      <button class="btn" data-act="palnew" style="margin-top:12px">+ Criar minha paleta</button></div>`,
  contador: () => `<div class="card"><h2>Contador</h2>
      <label class="switch"><input type="checkbox" data-pref="vibrate" ${prefs().vibrate ? 'checked' : ''}> Vibrar a cada toque no contador</label>
      <label class="switch"><input type="checkbox" data-pref="autoTimer" ${prefs().autoTimer !== false ? 'checked' : ''}> Iniciar o cronômetro sozinho ao contar no Trabalhar</label>
      <label class="switch"><input type="checkbox" data-pref="cntTabOff" ${prefs().cntTabOff ? 'checked' : ''}> Esconder a aba Contador nos projetos com receita escrita</label>
      <p class="hint" style="margin-top:4px">Nesses projetos a contagem já acontece na aba Trabalhar, marcando as carreiras.</p>
      <p class="hint" style="margin-top:8px">“Manter tela ligada” e “zerar pontos ao passar de carreira” ficam no próprio contador, em cada projeto.</p></div>
    <div class="card"><h2>Aviso de pausa</h2>
      <label class="switch"><input type="checkbox" data-pref="brkOn" ${brk().on ? 'checked' : ''}> Avisar durante a sessão para fazer uma pausa</label>
      <h3 style="margin:14px 0 6px">Avisar a cada</h3>
      <div class="chips wrap">${BRK_EVERY.map(v => `<button class="chip" data-act="rpref" data-k="brkEvery" data-v="${v}" aria-pressed="${brk().every === v}">${v} min</button>`).join('')}</div>
      <h3 style="margin:14px 0 6px">Pausa sugerida</h3>
      <div class="chips wrap">${BRK_LEN.map(v => `<button class="chip" data-act="rpref" data-k="brkLen" data-v="${v}" aria-pressed="${brk().len === v}">${v} min</button>`).join('')}</div>
      <h3 style="margin:14px 0 6px">Como avisar</h3>
      <div class="chips wrap">${BRK_SOUND.map(([v, l]) => `<button class="chip" data-act="rpref" data-k="brkSound" data-v="${v}" aria-pressed="${brk().sound === v}">${l}</button>`).join('')}</div>
      <p class="hint" style="margin-top:8px">Com o app aberto, o aviso vem na hora. Com a tela apagada, vem por notificação, às vezes com até 1 minuto de atraso; se o Android fechar o app para poupar bateria, não toca. Durante a pausa, o tempo não conta na sessão.</p></div>
    <div class="card"><h2>Projetos parados</h2>
      <label class="switch"><input type="checkbox" data-pref="stallOn" ${prefs().stallOn ? 'checked' : ''}> Lembrar, no início, dos projetos em andamento sem crochê há um tempo</label>
      <label class="f" style="margin-top:10px">Depois de<select data-act-change="stalldays">${[14, 21, 30, 60, 90].map(d => `<option value="${d}" ${(prefs().stallDays || 30) === d ? 'selected' : ''}>${d} dias</option>`).join('')}</select></label>
      <p class="hint">Vem desligado. É só um cartão discreto, que some ao tocar em “Agora não”.</p></div>
    <div class="card"><h2>Leitor de receitas</h2>
      <label class="switch"><input type="checkbox" data-pref="rdDark" ${prefs().rdDark ? 'checked' : ''}> Abrir as receitas no modo escuro</label>
      <p class="hint" style="margin-top:8px">Dentro do leitor, o botão ◐ troca na hora.</p></div>
    <div class="card"><h2>Régua de leitura</h2>
      <div class="rprev${rulerDim() ? '' : ' nodim'}" style="${readerStyle()}" aria-hidden="true"><p>Carreira 11: 1 corr, *3 pa no próximo ponto*</p><p>Carreira 12: 3 corr, 2 pa em cada ponto até o fim</p><p>Carreira 13: 1 corr, pb em todos os pontos</p><p>Carreira 14: arremate e esconda o fio</p>
        ${(() => { const lh = 23.8, h = Math.max(6, rulerH()[2] / 0.04 * lh); return `<div class="rd-ruler" style="top:${10 + lh + (lh - h) / 2}px;height:${h}px"></div>`; })()}</div>
      <h3 style="margin:14px 0 6px">Cor</h3>
      <div class="chips wrap">${RULER_COLORS.map(([v, n, c]) => `<button class="chip rcol" data-act="rpref" data-k="rulerColor" data-v="${v}" aria-pressed="${rulerColor()[0] === v}" style="--c:${c}"><i></i>${n}</button>`).join('')}</div>
      <h3 style="margin:14px 0 6px">Altura</h3>
      <div class="chips wrap">${RULER_H.map(([v, n]) => `<button class="chip" data-act="rpref" data-k="rulerH" data-v="${v}" aria-pressed="${rulerH()[0] === v}">${n}</button>`).join('')}</div>
      <label class="switch" style="margin-top:12px"><input type="checkbox" data-pref="rulerDim" ${rulerDim() ? 'checked' : ''}> Escurecer o resto da página</label>
      <p class="hint" style="margin-top:8px">A altura vale para todas as receitas. Se você puxar a alça da régua dentro de uma receita, aquela receita guarda a altura dela.</p></div>`,
  nuvem: () => sync.settingsCard(esc),
  dados: () => `${sync.settingsCard(esc)}<div class="card"><h2>Backup</h2>
      <p>${sync.connected() ? 'Um arquivo com tudo, para guardar à parte. Seus dados também estão no OneDrive.' : 'Seus dados ficam só neste aparelho. Faça um backup de vez em quando e guarde no Google Drive.'}</p>
      <div class="actions" style="margin-top:0"><button class="btn primary" data-act="export">Salvar backup</button>
      <label class="btn upl">Restaurar backup<input type="file" accept="application/json,.json" id="importIn"></label></div>
      <p class="hint" id="usage" style="margin-top:12px">${S.projects.length} projetos · ${S.photos.length} fotos · ${S.insp.length} inspirações · ${S.recipes.length} receitas</p></div>
    <div class="card"><h2>Importar do Instagram</h2><p>Traga as fotos dos projetos que você já postou: cada post vira um projeto finalizado, com fotos, data e legenda.</p><button class="btn" data-act="igimp">📷 Importar do Instagram</button></div>
    <div class="card"><h2>Apagar tudo</h2><p>Remove todos os projetos, fotos e inspirações deste aparelho.</p><button class="btn danger" data-act="wipe">Apagar todos os dados</button></div>`,
  negocios: () => {
    const c = bizPrefs();
    return `<div class="card"><h2>Função Negócios</h2>
      <p>Para quem vende ou quer vender: preço das peças, valor da sua hora e encomendas. Desligada, nada disso aparece.</p>
      <label class="switch"><input type="checkbox" id="bizOn" ${c.on ? 'checked' : ''}> Usar o Mandalando para vender</label></div>
    ${c.on ? `<form class="card" id="bizform"><h2>Endereço do módulo</h2>
      <p class="muted">O módulo Negócios fica num endereço à parte. Cole aqui o endereço do arquivo <b>negocios.js</b>.</p>
      <label class="f">Endereço<input name="url" type="url" value="${esc(c.url)}" placeholder="https://…/negocios.js" autocomplete="off" inputmode="url"></label>
      <p class="${BIZ ? 'ok' : 'hint'}">${BIZ ? `✓ Módulo carregado${BIZ.version ? ` (versão ${esc(BIZ.version)})` : ''}. <a href="#negocios">Abrir Negócios</a>` : BIZ_ERR ? `⚠ Não carregou: ${esc(BIZ_ERR)}` : c.url ? 'Ainda não carregado.' : ''}</p>
      <div class="actions end"><button class="btn primary">Salvar e carregar</button></div></form>` : ''}`;
  },
  sobre: () => {
    const standalone = matchMedia('(display-mode: standalone)').matches;
    return `<div class="card"><h2>Instalar no celular</h2>
      ${standalone ? '<p>O app já está instalado neste aparelho.</p>' : installEvt ? '<p>Instale para abrir pela tela inicial, funcionar sem internet e receber pins compartilhados.</p><button class="btn primary" data-act="install">Instalar app</button>' : '<p>No Chrome do Android: toque no menu ⋮ e depois em “Instalar app” ou “Adicionar à tela inicial”.</p>'}</div>
      <div class="card"><h2>Novidades</h2>${newsHtml(NEWS.slice(0, 3))}
        ${NEWS.length > 3 ? `<details class="newsmore"><summary>Ver as versões anteriores</summary>${newsHtml(NEWS.slice(3))}</details>` : ''}</div>
      <div class="card"><h2>Mandalando: Crochê Track</h2><p>Versão ${APP_VERSION}</p></div>`;
  },
};
document.addEventListener('change', e => { if (e.target.dataset?.actChange === 'stalldays') { setPref('stallDays', +e.target.value); toast('Salvo'); return; } });
document.addEventListener('change', e => { const k = e.target.dataset?.pref; if (k) { setPref(k, e.target.checked).then(() => { if (k === 'rulerDim') render(); }); toast('Salvo'); } });

const PALETTES = [
  { id: 'mandala', n: 'Mandala', d: 'Turquesa clarinho com rosa e amarelo', c: ['#d4f0f4', '#f2709c', '#f7c531', '#2bb3c8'], top: ['#d4f0f4', '#163a42'] },
  { id: 'boho', n: 'Pêssego boho', d: 'Pêssego e coral com azul acinzentado', c: ['#ffdcc8', '#f07f65', '#8fa3b8', '#a9cdbf'], top: ['#ffdcc8', '#3a2822'] },
  { id: 'lavanda', n: 'Céu lavanda', d: 'Azul lavanda com rosa suave', c: ['#dbe4fa', '#5f78d6', '#f3b6c8', '#b39ddb'], top: ['#dbe4fa', '#252c4d'] },
  { id: 'rosa', n: 'Rosa e girassol', d: 'Rosa com amarelo e um toque de azul', c: ['#ffdbe5', '#ef6b93', '#f6c445', '#7fa7e0'], top: ['#ffdbe5', '#43242f'] },
  { id: 'azul', n: 'Azul e amarelo', d: 'Azul limpo com amarelo e rosa', c: ['#d7e6fa', '#3f74d1', '#f5c242', '#f29bb3'], top: ['#d7e6fa', '#1f3352'] },
];
let palId = 'mandala';
function applyPalette(id) {
  const mine = myPals().find(x => x.id === id);
  palId = mine || PALETTES.some(x => x.id === id) ? id : 'mandala';
  setCustomVars(mine ? mine.c : null);
  if (mine) document.documentElement.dataset.pal = 'custom';
  else if (palId === 'boho') document.documentElement.removeAttribute('data-pal'); else document.documentElement.dataset.pal = palId;
  try { localStorage.setItem('pal', palId); } catch {}
  updateThemeColor();
}
function updateThemeColor() {
  const mine = myPals().find(x => x.id === palId), top = mine ? derivePalette(mine.c).top : (PALETTES.find(x => x.id === palId) || PALETTES[0]).top, t = document.documentElement.dataset.theme;
  const dark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  $('meta[name=theme-color]')?.setAttribute('content', top[dark ? 1 : 0]);
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', updateThemeColor);
try { applyPalette(localStorage.getItem('pal') || 'mandala'); } catch { applyPalette('mandala'); }
try { applyTheme(localStorage.getItem('theme') || 'auto'); } catch {}
const yarnColor = y => NAMED.find(([r]) => r.test((y.color || '').toLowerCase()))?.[1] || colorFor((y.color || '') + (y.brand || ''));
const colorFor = id => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return YARN_COLORS[h % YARN_COLORS.length]; };

/* ---------- banco de dados local ---------- */
const STORES = { projects: 'projects', sessions: 'sessions', photos: 'photos', insp: 'inspirations', recipes: 'recipes', stock: 'stock', meta: 'meta' };
let idb = null;
const mem = {};
function openDB() {
  return new Promise((res, rej) => {
    try {
      const r = indexedDB.open('diario-croche', 3);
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

const S = { projects: [], sessions: [], photos: [], insp: [], recipes: [], stock: [], meta: {} };
let storageOk = true;

async function load() {
  try { idb = await openDB(); } catch { idb = null; storageOk = false; }
  for (const k of ['projects', 'sessions', 'photos', 'insp', 'recipes', 'stock']) S[k] = await db.all(STORES[k]).catch(() => []);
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
async function setMeta(id, val) {
  S.meta[id] = { id, ...val }; await db.put('meta', S.meta[id]).catch(() => {});
  // ajustes e afins também vão para o OneDrive (sync.js, dados.json)
  if (/^(prefs|user|pal|mypals|home|cats|catalog|catcover|freecnt|wfollow|stall|biz_cfg|medidas|rd:)/.test(id)) { try { sync.schedule(); } catch { /* ainda carregando */ } }
}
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
async function rotateBlob(blob, deg) {
  const img = await createImageBitmap(blob), c = document.createElement('canvas');
  c.width = img.height; c.height = img.width;
  const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(deg * Math.PI / 180); g.drawImage(img, -img.width / 2, -img.height / 2);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', .9));
}
const isImg = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i.test(f.name || '');
// imagem pronta para guardar, ou null quando o navegador não consegue abrir o formato
async function toImage(file, max = 1600) {
  const out = await shrink(file, max);
  return out !== file || /^image\/(jpeg|png|webp|gif|avif|bmp)$/.test(file.type) ? out : null;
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
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('act'); t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }
function openDlg(html, onSubmit) {
  if (dlg.open) dlg.close();
  dlg.innerHTML = html;
  dlg.showModal();
  const f = dlg.querySelector('form');
  if (f && onSubmit) f.onsubmit = async ev => { ev.preventDefault(); if (await onSubmit(new FormData(f), f) !== false) dlg.close(); };
}
dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
function ask(msg, ok = 'Excluir', no = 'Cancelar') {
  const cls = no === 'Cancelar' ? 'danger' : 'primary';
  return new Promise(res => {
    openDlg(`<div class="dform"><p>${esc(msg)}</p><div class="actions end"><button type="button" class="btn ghost" id="askNo">${esc(no)}</button><button type="button" class="btn ${cls}" id="askYes">${esc(ok)}</button></div></div>`);
    $('#askNo').onclick = () => { dlg.close(); res(false); };
    $('#askYes').onclick = () => { dlg.close(); res(true); };
  });
}


/* ---------- roteamento ---------- */
let lastHash = null, homeFilter = null;
function render() {
  const h = location.hash.slice(1) || 'inicio';
  const rm = h.match(/^ler-([a-z0-9]+)(?:-([a-z0-9]+))?$/);
  if (RD && (!rm || rm[1] !== RD.rid || (rm[2] || '') !== RD.pidArg)) closeReader();
  if (rm && RD && $('#rcount')) { lastHash = h; $('#rcount').innerHTML = readerBar(recipe(rm[1]), readerProject(rm[1], rm[2])); return; }
  const changed = h !== lastHash; lastHash = h;
  if (changed) writer.leave();
  if (changed && REORD && h !== 'rec-' + REORD.rid) REORD = null;
  let sec = 'inicio', html;
  let m;
  if (h === 'inicio') html = vToday();
  else if (h === 'projetos') { sec = 'projetos'; html = vHome(); }
  else if (h === 'novo') { sec = 'projetos'; html = vForm(null); }
  else if ((m = h.match(/^editar-([a-z0-9]+)$/))) { sec = 'projetos'; html = vForm(m[1]); }
  else if ((m = h.match(/^p-([a-z0-9]+)(?:-([a-z]+))?$/))) {
    const p = proj(m[1]);
    const tab = m[2] || (p?.status === 'finalizado' ? 'resumo' : workRec(p) ? 'trabalhar' : 'contador');
    sec = tab === 'contador' || tab === 'trabalhar' ? 'contador' : 'projetos';
    html = vProject(m[1], tab);
  }
  else if (h === 'contador') { sec = 'contador'; html = vFreeCounter(); }
  else if ((m = h.match(/^negocios(?:-(.+))?$/))) { sec = 'negocios'; html = vBiz(m[1]); }
  else if ((m = h.match(/^estoque(?:-([a-z0-9]+))?$/))) { sec = 'estoque'; html = stock.view(m[1]); }
  else if (h === 'medidas') { sec = 'medidas'; html = measures.view(); }
  else if (h === 'catalogo') { sec = 'projetos'; html = catalog.view(); }
  else if (h === 'inspiracoes') { sec = 'inspiracoes'; html = vCollection('insp'); }
  else if (h === 'receitas') { sec = 'receitas'; html = vCollection('recipes'); }
  else if ((m = h.match(/^rec-([a-z0-9]+)$/))) { sec = 'receitas'; html = vRecipe(m[1]); }
  else if ((m = h.match(/^ler-([a-z0-9]+)(?:-([a-z0-9]+))?$/))) { sec = 'receitas'; html = vReader(m[1], m[2]); }
  else if ((m = h.match(/^escrever-([a-z0-9]+)$/))) { sec = 'receitas'; html = writer.view(m[1]); }
  else if ((m = h.match(/^file-([a-z0-9]+)-([a-z0-9]+)$/))) { sec = 'receitas'; html = filet.view(m[1], m[2]); }
  else if ((m = h.match(/^seguir-([a-z0-9]+)(?:-([a-z0-9]+))?$/))) { sec = 'receitas'; html = writer.followView(m[1], m[2]); sec = 'projetos'; }
  else if (h === 'etiquetas') { sec = tagFrom === 'recipes' ? 'receitas' : 'inspiracoes'; html = vTags(); }
  else if (h === 'categorias') { sec = catFrom === 'recipes' ? 'receitas' : 'inspiracoes'; html = vCats(); }
  else if ((m = h.match(/^ajustes(?:-([a-z]+))?$/))) { sec = 'ajustes'; html = vSettings(m[1]); }
  else html = vToday();
  app.innerHTML = (storageOk ? '' : `<p class="warn">Este navegador não deixou salvar dados. O que você anotar agora some ao fechar a página. Instale o app para guardar tudo no aparelho.</p>`) + html;
  const last = S.meta.last?.projectId;
  const ct = counterTarget();
  navSec = sec; buildNav(); closeMenu(); $('#homeBtn').hidden = sec === 'inicio';
  document.body.classList.toggle('wmode', /^(escrever|seguir|file)-/.test(h));
  if (changed) window.scrollTo(0, 0);
  if (rm) mountReader(rm[1], rm[2]);
  if (m && h.startsWith('escrever-')) writer.mount(m[1]);
  if (m && h.startsWith('file-')) filet.mount(m[1], m[2]);
  if (m && h.startsWith('seguir-')) writer.followMount(m[1], m[2]);
  if ($('.wfollow.wemb')) { const pr = proj(h.match(/^p-([a-z0-9]+)/)?.[1]); if (pr) writer.followMount(pr.recipeId, pr.id); }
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
  const recs = [...S.recipes].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8);
  let curHtml;
  if (cur) {
    const c = counters(cur), pct = c.rowGoal ? Math.min(100, c.rows / c.rowGoal * 100) : 0;
    curHtml = `<a class="cont" href="#p-${cur.id}">${coverHtml(cur, 'ccover')}
      <div class="cbody"><span class="lbl">Continuar</span><h2>${esc(cur.name)}</h2>
      <p class="cmeta">Carreira <b>${c.rows}</b>${c.rowGoal ? ` de ${c.rowGoal}` : ''}${minutesOf(cur.id) ? ` · ${fmtMin(minutesOf(cur.id))} no total` : ''}</p>
      ${c.rowGoal ? `<div class="pbar"><i style="width:${pct}%"></i></div>` : ''}
      <span class="btn primary">Abrir projeto</span></div></a>`;
  } else {
    curHtml = prefs().homeEmptyOff ? '' : `<div class="cont empty-cont"><button type="button" class="icon-btn hx" data-act="hideempty" aria-label="Tirar este cartão do início" title="Tirar este cartão do início">×</button><div class="cbody"><h2>${S.projects.length ? 'Nenhum projeto em andamento' : 'Vamos começar?'}</h2><p class="cmeta">${S.projects.length ? 'Escolha um projeto ou comece um novo.' : 'Cadastre a peça que está nas suas agulhas agora.'}</p><a class="btn primary" href="#novo">Novo projeto</a></div></div>`;
  }
  const B = {
    continuar: () => curHtml,
    atalhos: () => { const l = homeCfg().short.map(k => SHORTS.find(x => x[0] === k)).filter(x => x && (!x[3] || x[3]())); return l.length ? `<div class="shorts">${l.map(([k, n]) => shortcut(k, n)).join('')}</div>` : ''; },
    negocios: () => BIZ ? bizCall('homeCard') : '',
    semana: () => `<div class="card week"><h2>Últimos 7 dias</h2>
      <p class="wk"><b>${fmtMin(weekMin)}</b> de crochê em ${weekSess} ${weekSess === 1 ? 'sessão' : 'sessões'}</p>
      <div class="bars">${days.map((d, k) => `<div class="bcol"><div class="btrack"><i style="height:${mins[k] ? Math.max(8, mins[k] / max * 100) : 0}%" title="${fmtMin(mins[k])}"></i></div><span>${parseYmd(d).toLocaleDateString(LOCALE, { weekday: 'short' }).replace('.', '').slice(0, 3)}</span></div>`).join('')}</div>
    </div>`,
    recentes: () => { const l = S.projects.filter(p => !p.deleted).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 8);
      return l.length ? `<div class="sec"><div class="sechead"><h2>Últimos projetos</h2><a href="#projetos">Ver todos</a></div>
      <div class="hscroll">${l.map(p => `<a class="mini" href="#p-${p.id}">${coverHtml(p, 'mcover')}<b>${esc(p.name)}</b><span>${STATUS[p.status] || ''}</span></a>`).join('')}</div></div>` : ''; },
    agulhas: () => others.length ? `<div class="sec"><div class="sechead"><h2>Também nas agulhas</h2><a href="#projetos">Ver todos</a></div>
      <div class="hscroll">${others.map(p => `<a class="mini" href="#p-${p.id}">${coverHtml(p, 'mcover')}<b>${esc(p.name)}</b><span>Carreira ${counters(p).rows}</span></a>`).join('')}</div></div>` : '',
    ideias: () => `<div class="sec"><div class="sechead"><h2>Inspirações recentes</h2><span class="shacts"><button class="btn small" data-act="iadd">+ Nova</button><a href="#inspiracoes">Ver todas</a></span></div>
      ${insp.length ? `<div class="hscroll">${insp.map(i => `<button class="mini" data-act="iview" data-id="${i.id}">${inspImg(i) ? `<img class="mcover" src="${esc(inspImg(i))}" alt="" referrerpolicy="no-referrer">` : `<div class="mcover ph" style="--c:${palColor(i.id)}"></div>`}<b>${esc(i.title || 'Sem título')}</b></button>`).join('')}</div>` : '<p class="muted">Salve pins e vídeos para os próximos projetos.</p>'}
    </div>`,
    receitas: () => `<div class="sec"><div class="sechead"><h2>Receitas recentes</h2><span class="shacts"><label class="btn small upl">+ Nova<input type="file" accept="application/pdf,.pdf" multiple id="pdfIn"></label><a href="#receitas">Ver todas</a></span></div>
      ${recs.length ? `<div class="hscroll">${recs.map(r => `<a class="mini" href="#rec-${r.id}">${r.thumb ? `<img class="mcover rthumb" src="${imgUrl(r, 'thumb')}" alt="">` : `<span class="mcover illus">${catCoverHtml(r.category, 'recipes')}</span>`}<b>${esc(r.title || 'Sem título')}</b>${r.category ? `<span>${esc(r.category)}</span>` : ''}</a>`).join('')}</div>` : '<p class="muted">Guarde aqui os PDFs das suas receitas.</p>'}
    </div>`,
    estoque: () => stock.homeBlock(),
    numeros: () => statsCard(),
  };
  const cfg = homeCfg();
  return `<header class="today band">
    <div class="ttxt"><p class="brand">Mandalando <span>· Crochê Track</span></p><h1>${greeting()}${name ? `, ${esc(name)}` : ''}!</h1>
    <p class="tsub">${active.length ? `${active.length} ${active.length === 1 ? 'projeto' : 'projetos'} nas agulhas` : 'Que tal começar algo novo?'}</p>${sync.pill()}</div>
    ${mandalaSvg('spin')}
  </header>
  ${timerBanner()}
  ${sync.banner(esc) ? `<section class="band">${sync.banner(esc)}</section>` : ''}
  <section class="band tgrid">
    ${name ? '' : `<form class="card namecard" id="nameform">${langChips()}<label class="f">Qual é o seu nome?<input id="u-name" name="name" placeholder="Para a saudação aqui em cima" autocomplete="given-name"></label><button class="btn primary">Salvar</button></form>`}
    ${stallCard()}
    ${hgridHtml(cfg.order.filter(k => !cfg.off.includes(k) && B[k]).map(k => [k, B[k]()]).filter(x => x[1]))}
    <button class="btn ghost small homeedit" data-act="homeedit">✎ Personalizar o início</button>
  </section>
  <div class="hebar" role="toolbar" aria-label="Editando o início"><span class="hetx">Segure e arraste para mover · toque num bloco e puxe as alças para mudar o tamanho · <b>×</b> tira</span>
    <button type="button" class="btn small ghost" data-act="headd">+ Bloco</button><button type="button" class="btn small ghost" data-act="hemore" aria-label="Atalhos e mais opções">⋯</button><button type="button" class="btn small primary" data-act="hedone">Pronto</button></div>`;
}

/* ---------- menu e início personalizável ---------- */
const ICONS = {
  inicio: '<path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"/>',
  projetos: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
  contador: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v9M7.5 12h9"/>',
  inspiracoes: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',
  receitas: '<path d="M5 4.5h9.5L19 9v10.5H5z"/><path d="M14.5 4.5V9H19M8.5 13h7M8.5 16.5h5"/>',
  estoque: '<path d="M3.5 8 12 4l8.5 4v8L12 20l-8.5-4z"/><path d="M3.5 8 12 12l8.5-4M12 12v8"/>',
  medidas: '<rect x="2.5" y="8" width="19" height="8" rx="1.5"/><path d="M6.5 8v3M10 8v4.5M13.5 8v3M17 8v4.5"/>',
  negocios: '<path d="M3.5 12.5 12 4h8v8l-8.5 8.5z"/><circle cx="16" cy="8" r="1.6"/>',
  ajustes: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2.2"/><circle cx="10" cy="17" r="2.2"/>',
  novo: '<path d="M12 5v14M5 12h14"/>',
  escanear: '<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M7 9v6M10 9v6M13 9v6M16.5 9v6"/>',
  fotos: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m20.5 16-5-5-8 8"/>',
  nuvem: '<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 9.6 4.5 4.5 0 0 0 7 18.5z"/>',
  ordem: '<path d="M8 4v16M4.5 7.5 8 4l3.5 3.5M16 20V4M12.5 16.5 16 20l3.5-3.5"/>',
  etiqueta: '<path d="M3.5 12.5 12 4h8v8l-8.5 8.5z"/><circle cx="16" cy="8" r="1.6"/>',
  catalogo: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/><path d="M10 8h5"/>',
  escrever: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>',
};
const icon = k => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] || ''}</svg>`;
const counterHref = () => { const ct = counterTarget(); return ct ? `#p-${ct.id}-contador` : '#contador'; };
const NAV = () => [['inicio', 'Início', '#inicio'], ['projetos', 'Projetos', '#projetos'], ['contador', 'Contador', counterHref()], ['inspiracoes', 'Ideias', '#inspiracoes'],
  ['receitas', 'Receitas', '#receitas'], ['estoque', 'Estoque', '#estoque'], ['medidas', 'Medidas', '#medidas'], ...(BIZ ? [['negocios', 'Negócios', '#negocios']] : []), ['ajustes', 'Ajustes', '#ajustes']];
let navSec = 'inicio';
function buildNav() {
  const n = $('#nav'); if (!n) return;
  n.innerHTML = NAV().map(([k, l, h]) => `<a href="${h}" data-sec="${k}"${k === navSec ? ' aria-current="page"' : ''}${k === 'contador' ? ' id="navCounter"' : ''}>${icon(k)}<span>${l}</span></a>`).join('');
}
function openMenu() { buildNav(); $('#nav').hidden = false; $('#menuShade').hidden = false; $('#menuBtn').setAttribute('aria-expanded', 'true'); $('#nav a[aria-current]')?.focus({ preventScroll: true }); }
function closeMenu() { const n = $('#nav'); if (!n || n.hidden) return; n.hidden = true; $('#menuShade').hidden = true; $('#menuBtn').setAttribute('aria-expanded', 'false'); }
$('#menuBtn')?.addEventListener('click', () => $('#nav').hidden ? openMenu() : closeMenu());
$('#menuShade')?.addEventListener('click', closeMenu);
$('#nav')?.addEventListener('click', e => { if (e.target.closest('a')) closeMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
addEventListener('hashchange', closeMenu);
let lastScroll = 0;
addEventListener('scroll', () => {
  const y = scrollY, d = y - lastScroll; lastScroll = y;
  if (Math.abs(d) < 6) return;
  document.body.classList.toggle('navhide', d > 0 && y > 140 && $('#nav').hidden);
}, { passive: true });
addEventListener('hashchange', () => document.body.classList.remove('navhide'));
document.addEventListener('click', e => {
  for (const d of $$('details.pop[open]')) if (!d.contains(e.target) || e.target.closest('.popm button, .popm label')) d.open = false;
}, true);
document.addEventListener('toggle', e => { if (e.target.matches?.('details.pop') && e.target.open) for (const d of $$('details.pop[open]')) if (d !== e.target) d.open = false; }, true);

// projetos em andamento sem sessão há N dias (só com a opção ligada nos ajustes)
/* ---------- cartão "Seu crochê em números" (com calendário das últimas 12 semanas) ---------- */
const STAT_PER = [['mes', 'Mês'], ['ano', 'Ano'], ['tudo', 'Sempre']];
// tipo de um projeto: categoria da receita ligada; sem receita, pelo nome
function projKind(p) {
  const c = (p.recipeId && recipe(p.recipeId)?.category) || '';
  if (c && c !== MINE_CAT) return c;
  const n = (p.name || '').toLowerCase();
  return /mandala/.test(n) ? 'Mandalas' : /amigurumi/.test(n) ? 'Amigurumis' : '';
}
function statsCard() {
  const per = STAT_PER.some(x => x[0] === prefs().statsPer) ? prefs().statsPer : 'mes';
  const t = today(), pre = per === 'mes' ? t.slice(0, 7) : per === 'ano' ? t.slice(0, 4) : '';
  const ss = S.sessions.filter(x => x.date && x.date.startsWith(pre));
  const min = ss.reduce((a, x) => a + (+x.minutes || 0), 0);
  const done = S.projects.filter(p => !p.deleted && p.status === 'finalizado' && (p.endDate || '').startsWith(pre) && (pre || p.endDate));
  // minutos por dia (todas as sessões)
  const byDay = {}; for (const x of S.sessions) if (x.date) byDay[x.date] = (byDay[x.date] || 0) + (+x.minutes || 0) + 0.001;
  // sequência de dias seguidos (vale ontem, para não zerar antes de crochetar hoje) e recorde
  let streak = 0; for (let k = byDay[t] ? 0 : 1; byDay[daysAgo(k)]; k++) streak++;
  let best = 0, run = 0, prev = null;
  for (const d of Object.keys(byDay).sort()) { const nx = prev && (() => { const x = parseYmd(prev); x.setDate(x.getDate() + 1); return ymd(x); })(); run = prev && nx === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  // curiosidades do período
  const wd = Array(7).fill(0); for (const x of ss) wd[parseYmd(x.date).getDay()] += +x.minutes || 0;
  const wBest = wd.indexOf(Math.max(...wd));
  const byP = {}; for (const x of ss) if (x.projectId) byP[x.projectId] = (byP[x.projectId] || 0) + (+x.minutes || 0);
  const topP = Object.entries(byP).sort((a, b) => b[1] - a[1])[0], topProj = topP && proj(topP[0]);
  const durs = done.filter(p => p.startDate && p.endDate && p.endDate >= p.startDate).map(p => (parseYmd(p.endDate) - parseYmd(p.startDate)) / 864e5 + 1);
  const avgD = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 0;
  const kinds = {}; for (const p of done) { const k = projKind(p); if (k) kinds[k] = (kinds[k] || 0) + 1; }
  const kindTxt = Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${n} ${esc(n === 1 ? k.toLowerCase().replace(/s$/, '') : k.toLowerCase())}`).join(' · ');
  const curio = [
    min && Math.max(...wd) > 0 ? `${tr('Dia favorito')}: <b>${esc(new Date(2023, 0, 1 + wBest).toLocaleDateString(LOCALE || 'pt-BR', { weekday: 'long' }))}</b>` : '',
    topProj ? `${tr('Mais tempo em')} <a href="#p-${topProj.id}"><b>${esc(topProj.name)}</b></a> (${fmtMin(topP[1])})` : '',
    avgD ? `${tr('Cada projeto levou em média')} <b>${avgD} ${avgD === 1 ? tr('dia') : tr('dias')}</b>` : '',
    kindTxt && Object.keys(kinds).length > 1 ? `${tr('Finalizados')}: ${kindTxt}` : '',
  ].filter(Boolean);
  // calendário: 12 semanas, colunas = semanas (domingo em cima), cor pela quantidade de crochê
  const start = parseYmd(daysAgo(83)); start.setDate(start.getDate() - start.getDay());
  const cells = [], lv = m => !m ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4;
  for (const d = new Date(start); ymd(d) <= t; d.setDate(d.getDate() + 1)) { const k = ymd(d), m = Math.floor(byDay[k] || 0); cells.push(`<i class="l${byDay[k] ? Math.max(1, lv(m)) : 0}" title="${parseYmd(k).toLocaleDateString(LOCALE || 'pt-BR', { day: 'numeric', month: 'short' })}${byDay[k] ? ` · ${fmtMin(m)}` : ''}"></i>`); }
  const N = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  return `<div class="card stcard"><div class="sthead"><h2>Seu crochê em números</h2>
    <div class="chips" role="group" aria-label="Período">${STAT_PER.map(([k, l]) => `<button type="button" class="chip small" data-act="statsper" data-v="${k}" aria-pressed="${k === per}">${tr(l)}</button>`).join('')}</div></div>
    <div class="stnums">${N(fmtMin(min), tr('de crochê'))}${N(ss.length, `${ss.length === 1 ? tr('sessão') : tr('sessões')}${ss.length ? ` · ${tr('média')} ${fmtMin(min / ss.length)}` : ''}`)}${N(done.length, done.length === 1 ? tr('finalizado') : tr('finalizados'))}${N(`${streak} 🔥`, `${streak === 1 ? tr('dia seguido') : tr('dias seguidos')} · ${tr('recorde')} ${best}`)}</div>
    ${curio.length ? `<ul class="stcur">${curio.map(c => `<li>${c}</li>`).join('')}</ul>` : ''}
    <div class="stcal" aria-label="${tr('Últimas 12 semanas')}">${cells.join('')}</div>
    <div class="stlegend"><span>${tr('Últimas 12 semanas')}</span><span class="stkey">${tr('menos')} <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> ${tr('mais')}</span></div>
    ${S.projects.length ? '<button type="button" class="btn small ghost" data-act="retro">✨ Ver a retrospectiva</button>' : ''}</div>`;
}
function stallCard() {
  const pf = prefs(); if (!pf.stallOn) return '';
  const days = pf.stallDays || 30, lim = Date.now() - days * 864e5, snooze = S.meta.stall?.until || 0;
  if (snooze > Date.now()) return '';
  const last = p => { const ss = sessionsOf(p.id)[0]; return Math.max(ss ? parseYmd(ss.date).getTime() : 0, p.startDate ? parseYmd(p.startDate).getTime() : 0, p.createdAt || 0); };
  const l = S.projects.filter(p => !p.deleted && p.status === 'andamento' && last(p) < lim).sort((a, b) => last(a) - last(b)).slice(0, 6);
  if (!l.length) return '';
  return `<div class="sec stall"><div class="sechead"><h2>Esperando por você</h2><button class="btn small ghost" data-act="stallsnooze">Agora não</button></div>
    <div class="hscroll">${l.map(p => `<a class="mini" href="#p-${p.id}">${coverHtml(p, 'mcover')}<b>${esc(p.name)}</b><span>${Math.floor((Date.now() - last(p)) / 864e5)} dias</span></a>`).join('')}</div></div>`;
}
const HOME_BLOCKS = [['continuar', 'Continuar o projeto'], ['atalhos', 'Atalhos'], ['negocios', 'Negócios'], ['semana', 'Últimos 7 dias'], ['numeros', 'Seu crochê em números'], ['agulhas', 'Também nas agulhas'], ['recentes', 'Últimos projetos'],
  ['ideias', 'Inspirações recentes'], ['receitas', 'Receitas recentes'], ['estoque', 'Estoque']];
// [id, nome, destino (#rota ou ação), mostrar só se]
const SHORTS = [['novo', 'Novo projeto', '#novo'], ['contador', 'Contador', () => counterHref()], ['escanear', 'Escanear código', 'act:stscan'], ['estoque', 'Estoque', '#estoque'],
  ['projetos', 'Projetos', '#projetos'], ['ideia', 'Nova ideia', 'act:iadd'], ['inspiracoes', 'Ideias', '#inspiracoes'], ['receitas', 'Receitas', '#receitas'],
  ['catalogo', 'Catálogo', '#catalogo'], ['medidas', 'Medidas', '#medidas'], ['negocios', 'Negócios', '#negocios', () => !!BIZ], ['ajustes', 'Ajustes', '#ajustes']];
const SHORT_ICON = { ideia: 'inspiracoes' };
function shortcut(k, n) {
  const x = SHORTS.find(s => s[0] === k), to = typeof x[2] === 'function' ? x[2]() : x[2], ic = icon(SHORT_ICON[k] || k);
  return to.startsWith('act:') ? `<button class="short" data-act="${to.slice(4)}">${ic}<span>${n}</span></button>` : `<a class="short" href="${to}">${ic}<span>${n}</span></a>`;
}
function homeCfg() {
  const c = S.meta.home || {};
  const order = (c.order || []).filter(k => HOME_BLOCKS.some(b => b[0] === k));
  for (const [k] of HOME_BLOCKS) if (!order.includes(k)) order.splice(k === 'atalhos' && !c.order ? 1 : order.length, 0, k);
  return { order, off: c.off || [], short: c.short || ['novo', 'contador', 'escanear', 'estoque'], size: c.size || {} };
}
/* ---------- início em grade (como no Android) ----------
   Os blocos ficam em casas de uma grade (4 colunas no celular, 6 ou 8 no tablet). Segurar um bloco entra no modo de edição
   e já o leva junto; no modo, segurar e arrastar move, tocar seleciona e mostra as alças para esticar ou encolher.
   Quem fica embaixo de outro é empurrado para baixo. Cada largura de tela guarda a sua arrumação: home.grid[colunas][bloco] = { x, y, w, h } */
let HEDIT = false, HSEL = null;
const hcols = () => { const w = Math.min(innerWidth, 1180) - 32; return w >= 960 ? 8 : w >= 560 ? 6 : 4; };
const HMIN = { atalhos: [2, 1] };
const HDEF_H = { continuar: 2, atalhos: 1, negocios: 2, semana: 3, numeros: 3, agulhas: 3, recentes: 3, ideias: 3, receitas: 3, estoque: 2 };
const hmin = k => HMIN[k] || [2, 2];
const hhit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// empurra para baixo quem ficou em cima de outro (o bloco "fixed" fica onde está)
function hfit(L, fixed) {
  const ks = Object.keys(L).filter(k => k !== fixed).sort((a, b) => L[a].y - L[b].y || L[a].x - L[b].x);
  const placed = fixed && L[fixed] ? [L[fixed]] : [];
  for (const k of ks) { const r = L[k]; let t; while ((t = placed.filter(o => hhit(o, r))).length) r.y = Math.max(...t.map(o => o.y + o.h)); placed.push(r); }
  return L;
}
function hfree(L, w, h, C) { for (let y = 0; y < 400; y++) for (let x = 0; x + w <= C; x++) { const r = { x, y, w, h }; if (!Object.values(L).some(o => hhit(o, r))) return r; } return { x: 0, y: 400, w, h }; }
function hlayout(keys, C) {
  const saved = S.meta.home?.grid?.[C] || {}, legacy = homeCfg().size, L = {};
  for (const k of keys) if (saved[k]) { const [mw, mh] = hmin(k), r = { ...saved[k] }; r.w = Math.min(C, Math.max(mw, r.w | 0)); r.x = Math.max(0, Math.min(r.x | 0, C - r.w)); r.h = Math.max(mh, r.h | 0); r.y = Math.max(0, r.y | 0); L[k] = r; }
  hfit(L);
  for (const k of keys) if (!L[k]) { const w = k === 'atalhos' || legacy[k] === 'full' ? C : legacy[k] === 'half' || C > 4 ? C / 2 : C; L[k] = hfree(L, w, HDEF_H[k] || 2, C); }
  return L;
}
// fora do modo de edição, linhas inteiras vazias somem (ficam só os espaços ao lado dos blocos)
function hcompact(L) {
  const used = new Set(); for (const r of Object.values(L)) for (let y = r.y; y < r.y + r.h; y++) used.add(y);
  const map = {}; let n = 0; for (let y = 0; y <= Math.max(0, ...used); y++) { map[y] = n; if (used.has(y)) n++; }
  return Object.fromEntries(Object.entries(L).map(([k, r]) => [k, { ...r, y: map[r.y] }]));
}
const hrows = L => Math.max(0, ...Object.values(L).map(r => r.y + r.h));
const harea = r => `${r.y + 1} / ${r.x + 1} / span ${r.h} / span ${r.w}`;
function hgridHtml(shown) {
  const C = hcols(), L = hlayout(shown.map(x => x[0]), C), V = HEDIT ? L : hcompact(L), rows = hrows(V) + (HEDIT ? 3 : 0);
  let cells = ''; if (HEDIT) for (let y = 0; y < rows; y++) for (let x = 0; x < C; x++) cells += `<i class="hcell" style="grid-area:${y + 1}/${x + 1}"></i>`;
  return `<div class="hgrid" data-c="${C}" style="--hc:${C};--hr:${rows}">${cells}${shown.map(([k, h]) => `<div class="hblk${HSEL === k ? ' hsel' : ''}" data-hk="${k}" style="grid-area:${harea(V[k])}">${h}<button type="button" class="hbx" data-hx aria-label="Tirar do início">×</button>${['l', 'r', 't', 'b'].map(s => `<span class="hh" data-hh="${s}" aria-hidden="true"></span>`).join('')}</div>`).join('')}</div>`;
}
const hcurLayout = () => { const g = $('.hgrid'); if (!g) return null; const L = {}; for (const b of $$('.hgrid > .hblk', g)) { const [y, x, h, w] = b.style.gridArea.match(/\d+/g).map(Number); L[b.dataset.hk] = { x: x - 1, y: y - 1, w, h }; } return L; };
async function hedSave(L) {
  const C = +$('.hgrid')?.dataset.c || hcols(), home = S.meta.home || {}, c = homeCfg();
  await setMeta('home', { ...home, order: c.order, off: c.off, short: c.short, size: c.size, grid: { ...(home.grid || {}), [C]: { ...(home.grid?.[C] || {}), ...L } } });
}
function hedStart(k) {
  if (lastHash !== 'inicio') { go('#inicio'); setTimeout(() => hedStart(k), 200); return; }
  HEDIT = true; HSEL = k || null; document.body.classList.add('hedit'); navigator.vibrate?.(25); render();
}
function hedStop() { HEDIT = false; HSEL = null; document.body.classList.remove('hedit'); render(); toast('Início salvo'); }
function hedAdd() {
  const c = homeCfg(), offs = c.order.filter(k => c.off.includes(k));
  if (!offs.length) { toast('Todos os blocos já estão no início'); return; }
  openDlg(`<div class="dform"><h2>Adicionar bloco</h2><div class="hlist">${offs.map(k => `<button type="button" class="btn ghost hadd1" data-k="${k}">+ ${HOME_BLOCKS.find(b => b[0] === k)?.[1] || k}</button>`).join('')}</div>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Fechar</button></div></div>`);
  for (const b of $$('.hadd1', dlg)) b.addEventListener('click', async () => {
    const k = b.dataset.k, cur = homeCfg(), home = S.meta.home || {}, C = hcols(), g = { ...(home.grid?.[C] || {}) }; delete g[k]; // volta numa casa livre, embaixo
    await setMeta('home', { ...home, order: cur.order, off: cur.off.filter(x => x !== k), short: cur.short, size: cur.size, grid: { ...(home.grid || {}), [C]: g } });
    dlg.close(); HSEL = k; render();
    setTimeout(() => $(`.hblk[data-hk="${k}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
    if (!$(`.hblk[data-hk="${k}"]`)) toast('Esse bloco aparece quando tiver algo para mostrar');
  });
}
(() => {
  let press = null, op = null, eatClick = false, raf = 0;
  const grid = () => $('.hgrid');
  const cancelPress = () => { if (press) { clearTimeout(press.t); press = null; } };
  // medidas da grade na tela: começo de cada coluna e de cada linha
  function tracks() {
    const g = grid(), cs = getComputedStyle(g), R = g.getBoundingClientRect(), gap = parseFloat(cs.columnGap) || 0, rgap = parseFloat(cs.rowGap) || 0;
    const cols = cs.gridTemplateColumns.split(' ').map(parseFloat), rows = cs.gridTemplateRows.split(' ').map(parseFloat);
    const cx = [], ry = []; let a = R.left; for (const w of cols) { cx.push(a); a += w + gap; } let b = R.top; for (const h of rows) { ry.push(b); b += h + rgap; }
    return { cx, ry, cw: cols[0] || 1, gap, rgap, rh: rows, R };
  }
  const nearest = (arr, v) => { let best = 0; for (let i = 1; i < arr.length; i++) if (Math.abs(arr[i] - v) < Math.abs(arr[best] - v)) best = i; return best; };
  // aplica uma arrumação na tela (sem salvar); garante linhas sobrando embaixo para soltar
  function show(L, skip) {
    const g = grid(); if (!g) return;
    const need = hrows(L) + 3, C = +g.dataset.c;
    if (+g.style.getPropertyValue('--hr') !== need) {
      g.style.setProperty('--hr', need);
      for (const c of $$('.hcell', g)) c.remove();
      let cells = ''; for (let y = 0; y < need; y++) for (let x = 0; x < C; x++) cells += `<i class="hcell" style="grid-area:${y + 1}/${x + 1}"></i>`;
      g.insertAdjacentHTML('afterbegin', cells);
    }
    for (const b of $$('.hgrid > .hblk', g)) if (b.dataset.hk !== skip && L[b.dataset.hk]) b.style.gridArea = harea(L[b.dataset.hk]);
  }
  function ghost(r) { let el = $('.hghost'); if (!el) { el = document.createElement('div'); el.className = 'hghost'; grid().append(el); } el.style.gridArea = harea(r); }
  function select(k) { HSEL = k; for (const b of $$('.hgrid > .hblk')) b.classList.toggle('hsel', b.dataset.hk === k); }
  function startMove(blk, x, y) {
    const r = blk.getBoundingClientRect(), L0 = hcurLayout();
    op = { kind: 'move', blk, k: blk.dataset.hk, gx: x - r.left, gy: y - r.top, x, y, L0, L: L0, tgt: { ...L0[blk.dataset.hk] } };
    blk.classList.add('hdrag'); select(blk.dataset.hk); navigator.vibrate?.(20); eatClick = true; ghost(op.tgt);
    const tick = () => { if (!op) return; const e = 80; if (op.y < e) scrollBy(0, -12); else if (op.y > innerHeight - e) scrollBy(0, 12); moveTo(op.x, op.y); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  }
  function moveTo(x, y) {
    op.x = x; op.y = y;
    const b = op.blk; b.style.transform = ''; const base = b.getBoundingClientRect();
    b.style.transform = `translate(${x - op.gx - base.left}px,${y - op.gy - base.top}px) scale(1.03)`;
    const T = tracks(), C = T.cx.length, me = op.L0[op.k];
    const nx = Math.max(0, Math.min(C - me.w, nearest(T.cx, x - op.gx))), ny = Math.max(0, nearest(T.ry, y - op.gy));
    if (nx === op.tgt.x && ny === op.tgt.y) return;
    op.tgt = { ...me, x: nx, y: ny };
    const L = JSON.parse(JSON.stringify(op.L0)); L[op.k] = op.tgt; hfit(L, op.k); op.L = L;
    ghost(op.tgt); show(L, op.k); navigator.vibrate?.(6);
  }
  function startResize(blk, side, x, y) {
    const L0 = hcurLayout(); op = { kind: 'size', blk, k: blk.dataset.hk, side, L0, L: L0, r: { ...L0[blk.dataset.hk] } };
    blk.classList.add('hsizing'); eatClick = true; ghost(op.r);
  }
  function resizeTo(x, y) {
    const T = tracks(), C = T.cx.length, r0 = op.L0[op.k], [mw, mh] = hmin(op.k), r = { ...r0 };
    const colEnd = i => T.cx[i] + T.cw, rowEnd = i => T.ry[i] + (T.rh[i] || 0);
    if (op.side === 'r') { let e = r0.x; for (let i = r0.x; i < C; i++) if (Math.abs(colEnd(i) - x) < Math.abs(colEnd(e) - x)) e = i; r.w = Math.max(mw, e - r0.x + 1); r.w = Math.min(r.w, C - r0.x); }
    if (op.side === 'l') { const end = r0.x + r0.w; let s = nearest(T.cx, x); s = Math.min(s, end - mw); r.x = Math.max(0, s); r.w = end - r.x; }
    if (op.side === 'b') { let e = r0.y; for (let i = r0.y; i < T.ry.length; i++) if (Math.abs(rowEnd(i) - y) < Math.abs(rowEnd(e) - y)) e = i; r.h = Math.max(mh, e - r0.y + 1); }
    if (op.side === 't') { const end = r0.y + r0.h; let s = nearest(T.ry, y); s = Math.min(s, end - mh); r.y = Math.max(0, s); r.h = end - r.y; }
    if (r.x === op.r.x && r.y === op.r.y && r.w === op.r.w && r.h === op.r.h) return;
    op.r = r; const L = JSON.parse(JSON.stringify(op.L0)); L[op.k] = r; hfit(L, op.k); op.L = L;
    ghost(r); show(L, op.k); op.blk.style.gridArea = harea(r); navigator.vibrate?.(6);
  }
  async function finish() {
    cancelAnimationFrame(raf);
    const o = op; op = null; $('.hghost')?.remove();
    o.blk.classList.remove('hdrag', 'hsizing'); o.blk.style.transform = '';
    o.L[o.k] = o.kind === 'move' ? o.tgt : o.r;
    show(o.L); await hedSave(o.L);
  }
  document.addEventListener('pointerdown', e => {
    if (lastHash !== 'inicio' || e.button > 0 || op) return;
    const hh = e.target.closest('.hgrid > .hblk [data-hh]');
    if (HEDIT && hh) { e.preventDefault(); startResize(hh.closest('.hblk'), hh.dataset.hh, e.clientX, e.clientY); return; }
    if (e.target.closest('[data-hx]')) return;
    const blk = e.target.closest('.hgrid > .hblk'); if (!blk) return;
    // fora do modo: segurar meio segundo entra no modo e já pega o bloco; no modo: segurar um instante pega
    press = { k: blk.dataset.hk, x: e.clientX, y: e.clientY, t: setTimeout(() => {
      const p = press; press = null; if (!p) return;
      if (!HEDIT) hedStart(p.k);
      const b = $(`.hgrid > .hblk[data-hk="${p.k}"]`); if (b) startMove(b, p.x, p.y);
    }, HEDIT ? 220 : 500) };
  }, true);
  document.addEventListener('pointermove', e => {
    if (op) { if (op.kind === 'move') moveTo(e.clientX, e.clientY); else resizeTo(e.clientX, e.clientY); return; }
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancelPress();
  }, true);
  const up = e => {
    if (op) { finish(); return; }
    if (press && HEDIT && e?.type === 'pointerup') { const k = press.k; cancelPress(); select(HSEL === k ? null : k); eatClick = true; return; }
    cancelPress();
  };
  document.addEventListener('pointerup', up, true);
  document.addEventListener('pointercancel', up, true);
  // enquanto arrasta ou estica, a página não rola com o dedo
  document.addEventListener('touchmove', e => { if (op) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (e.target.closest?.('.hgrid > .hblk')) e.preventDefault(); });
  document.addEventListener('click', e => {
    if (!HEDIT && !eatClick) return;
    const blk = e.target.closest?.('.hgrid > .hblk');
    if (HEDIT && !blk && !e.target.closest?.('.hebar, dialog, .toast') && e.target.closest?.('.hgrid')) { select(null); return; }
    if (!blk) { eatClick = false; return; }
    if (HEDIT && e.target.closest('[data-hx]')) {
      e.preventDefault(); e.stopPropagation(); eatClick = false;
      const k = blk.dataset.hk, c = homeCfg(), home = S.meta.home || {};
      setMeta('home', { ...home, order: c.order, off: [...c.off, k], short: c.short, size: c.size }).then(() => { HSEL = null; render(); });
      toastUndo('Bloco tirado do início', async () => { const c2 = homeCfg(); await setMeta('home', { ...(S.meta.home || {}), order: c2.order, off: c2.off.filter(x => x !== k), short: c2.short, size: c2.size }); render(); });
      return;
    }
    e.preventDefault(); e.stopPropagation(); eatClick = false; // no modo de edição, tocar não abre nada
  }, true);
  addEventListener('hashchange', () => { if (HEDIT && location.hash !== '#inicio') { HEDIT = false; HSEL = null; document.body.classList.remove('hedit'); } });
  // girou a tela ou mudou o tamanho: troca para a arrumação daquela largura
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const g = grid(); if (g && lastHash === 'inicio' && !op && +g.dataset.c !== hcols()) render(); }, 200); });
})();

// Personalizar o início: arrastar pela alça para mudar a ordem, − para tirar, + para pôr de volta
function homeEdit() {
  const c = homeCfg(), shorts = SHORTS.filter(x => !x[3] || x[3]());
  const name = (list, k) => list.find(x => x[0] === k)?.[1] || k;
  const on = (k, n, ic = '') => `<li class="hrow" data-k="${k}"><span class="hgrip" aria-label="Arrastar para mudar a ordem" title="Arrastar para mudar a ordem">⠿</span>${ic}<span class="hname">${n}</span><button type="button" class="hbtn rm" data-hrm aria-label="Tirar">−</button></li>`;
  const off = (k, n, ic = '') => `<li class="hrow off" data-k="${k}">${ic}<span class="hname">${n}</span><button type="button" class="hbtn add" data-hadd aria-label="Pôr de volta">+</button></li>`;
  const sic = k => icon(SHORT_ICON[k] || k);
  openDlg(`<form class="dform hedit"><h2>Personalizar o início</h2><p class="hint">Arraste pela alça ⠿ para mudar a ordem. Toque em − para tirar e em + para pôr de volta.</p>
    <h3>Blocos</h3><ul class="hlist" data-g="b">${c.order.filter(k => !c.off.includes(k)).map(k => on(k, name(HOME_BLOCKS, k))).join('')}</ul>
    ${prefs().homeEmptyOff ? '<p class="hint hempty">O cartão “Vamos começar?” está escondido. <button type="button" class="btn small ghost" id="hempty">Mostrar de novo</button></p>' : ''}
    <p class="hofft">Adicionar</p><ul class="hlist hoff" data-g="b">${c.order.filter(k => c.off.includes(k)).map(k => off(k, name(HOME_BLOCKS, k))).join('')}</ul>
    <h3>Atalhos</h3><ul class="hlist" data-g="s">${c.short.filter(k => shorts.some(x => x[0] === k)).map(k => on(k, name(shorts, k), sic(k))).join('')}</ul>
    <p class="hofft">Adicionar</p><ul class="hlist hoff" data-g="s">${shorts.filter(x => !c.short.includes(x[0])).map(([k, n]) => off(k, n, sic(k))).join('')}</ul>
    <div class="actions"><button type="button" class="btn ghost" id="homereset">Voltar ao padrão</button><span class="sp"></span><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
    async (fd, f) => {
      const ks = sel => $$(sel + ' .hrow', f).map(li => li.dataset.k);
      const shown = ks('.hlist[data-g=b]:not(.hoff)'), hidden = ks('.hlist.hoff[data-g=b]');
      await setMeta('home', { order: [...shown, ...hidden], off: hidden, short: ks('.hlist[data-g=s]:not(.hoff)'), size: homeCfg().size, grid: S.meta.home?.grid });
      toast('Início salvo'); go('#inicio');
    });
  const form = $('.hedit', dlg);
  $('#hempty', form)?.addEventListener('click', async e => { await setPref('homeEmptyOff', false); e.target.closest('p').remove(); toast('O cartão volta quando não houver projeto em andamento'); });
  const offTitle = () => { for (const u of $$('.hoff', form)) u.previousElementSibling.hidden = !u.children.length; };
  offTitle();
  form.addEventListener('click', e => {
    const rm = e.target.closest('[data-hrm]'), add = e.target.closest('[data-hadd]');
    if (!rm && !add) return;
    const li = e.target.closest('.hrow'), g = li.parentNode.dataset.g, k = li.dataset.k;
    const ic = li.querySelector('.ico')?.outerHTML || '', n = li.querySelector('.hname').innerHTML;
    const html = rm ? off(k, n, ic) : on(k, n, ic);
    $(`.hlist${rm ? '.hoff' : ':not(.hoff)'}[data-g=${g}]`, form).insertAdjacentHTML(rm ? 'afterbegin' : 'beforeend', html);
    li.remove(); offTitle();
  });
  // arrastar: segue o dedo e troca de lugar ao passar do meio da linha vizinha
  form.addEventListener('pointerdown', e => {
    const grip = e.target.closest('.hgrip'); if (!grip) return;
    e.preventDefault();
    const li = grip.closest('.hrow'), list = li.parentNode;
    li.classList.add('drag'); grip.setPointerCapture(e.pointerId);
    let lastY = e.clientY, dy = 0;
    const move = ev => {
      dy += ev.clientY - lastY; lastY = ev.clientY;
      li.style.transform = `translateY(${dy}px)`;
      const prev = li.previousElementSibling, next = li.nextElementSibling, r = li.getBoundingClientRect();
      if (prev && r.top + r.height / 2 < prev.getBoundingClientRect().top + prev.offsetHeight / 2) { const h = prev.offsetHeight + 6; list.insertBefore(li, prev); dy += h; li.style.transform = `translateY(${dy}px)`; }
      else if (next && r.top + r.height / 2 > next.getBoundingClientRect().top + next.offsetHeight / 2) { const h = next.offsetHeight + 6; list.insertBefore(next, li); dy -= h; li.style.transform = `translateY(${dy}px)`; }
    };
    const up = () => { li.classList.remove('drag'); li.style.transform = ''; grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up); navigator.vibrate?.(10); };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  });
  $('#homereset').onclick = async () => { await delMeta('home'); dlg.close(); toast('Início no padrão'); go('#inicio'); };
}

/* ---------- tela: projetos ---------- */
function timerBanner() {
  const t = S.meta.timer; if (!t) return '';
  const p = proj(t.projectId); if (!p) return '';
  return `<a class="tbanner" href="#p-${p.id}-contador"><span class="tbt"><small>Sessão em andamento</small><b>${esc(p.name)}</b></span><strong class="tclock">${tclock(t)}</strong></a>`;
}
// junta o projeto oid no pid: fotos, sessões, notas e datas vêm para pid; oid some
async function mergeProj(pid, oid, name) {
  const p = proj(pid), o = proj(oid); if (!p || !o) return;
  for (const f of photosOf(o.id)) await save('photos', { ...f, projectId: p.id, final: false });
  for (const ss of sessionsOf(o.id)) await save('sessions', { ...ss, projectId: p.id });
  const ds = [p.startDate, o.startDate, p.endDate, o.endDate].filter(Boolean).sort();
  const notes = [p.notes, o.notes && (p.notes ? `${o.name}:\n${o.notes}` : o.notes)].filter(Boolean).join('\n\n');
  const ig = [...new Set([p.ig, ...(p.igAll || []), o.ig, ...(o.igAll || [])].filter(Boolean))];
  await save('projects', { ...p, name: name || p.name, startDate: ds[0] || p.startDate, endDate: p.status === 'finalizado' ? ds[ds.length - 1] || p.endDate : p.endDate, notes, ...(ig.length ? { igAll: ig } : {}) });
  sync.onDelete('projects', o);
  if (S.meta.timer?.projectId === o.id) await delMeta('timer');
  await removeRec('projects', o.id, { remote: true });
}
// seleção de vários projetos na lista (para juntar)
let PSEL = null;
const pselBar = () => {
  const n = PSEL.size, vis = $$('.pcard.pick[data-id]').map(c => c.dataset.id), all = vis.length && vis.every(id => PSEL.has(id));
  const ig = S.projects.some(p => p.ig || p.igAll);
  return `<div class="selbar" id="pselbar"><b>${n} ${n === 1 ? 'selecionado' : 'selecionados'}</b>
    <button class="btn small" data-act="pall">${all ? 'Desmarcar todos' : 'Selecionar todos'}</button>${ig ? '<button class="btn small" data-act="pallig">Os do Instagram</button>' : ''}
    <button class="btn small primary" data-act="pjoin" ${n > 1 ? '' : 'disabled'}>Juntar…</button><button class="btn small danger" data-act="pdelsel" ${n ? '' : 'disabled'}>Excluir</button><button class="btn small ghost" data-act="psel">Cancelar</button></div>`;
};
const pselSync = () => { for (const c of $$('.pcard.pick[data-id]')) c.setAttribute('aria-pressed', PSEL.has(c.dataset.id)); $('#pselbar').outerHTML = pselBar(); };
// lista de receitas com busca; onPick(receita)
function pickRecipe(curId, onPick) {
  const list = [...S.recipes].filter(r => !r.deleted).sort((a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR'));
  openDlg(`<div class="dform"><h2>Escolher receita</h2>
    <input type="search" id="prq" placeholder="Buscar pelo nome" aria-label="Buscar receita">
    <div class="pmlist" id="prlist">${list.map(r => `<button type="button" class="pmit" data-id="${r.id}" ${r.id === curId ? 'aria-pressed="true"' : ''}>${r.thumb ? `<img src="${imgUrl(r, 'thumb')}" alt="" loading="lazy">` : '<span></span>'}<span><b translate="no">${esc(r.title || 'Sem título')}</b><small>${r.written ? 'Escrita' : 'PDF'}${r.author ? ` · <span translate="no">${esc(r.author)}</span>` : ''}${r.category ? ` · ${esc(r.category)}` : ''}</small></span></button>`).join('')}</div>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button></div></div>`);
  const q = $('#prq');
  q.oninput = () => { const t = q.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); for (const b of $$('#prlist .pmit')) b.hidden = !!t && !b.textContent.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(t); };
  for (const b of $$('#prlist .pmit')) b.onclick = () => { dlg.close(); onPick(recipe(b.dataset.id)); };
  $('#prlist .pmit[aria-pressed=true]')?.scrollIntoView({ block: 'center' });
}
function vHome() {
  const active = S.projects.filter(p => p.status === 'andamento');
  const F = { andamento: p => p.status === 'andamento', pausado: p => p.status === 'pausado', planejado: p => p.status === 'planejado', finalizado: p => p.status === 'finalizado', todos: () => true };
  if (!F[homeFilter]) homeFilter = active.length ? 'andamento' : 'todos';
  const labels = { andamento: 'Em andamento', pausado: 'Pausados', planejado: 'Planejados', finalizado: 'Finalizados', todos: 'Todos' };
  const list = S.projects.filter(F[homeFilter]).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const month = today().slice(0, 7), year = today().slice(0, 4);
  const minMonth = S.sessions.filter(s => s.date?.startsWith(month)).reduce((t, s) => t + (+s.minutes || 0), 0);
  const doneYear = S.projects.filter(p => p.status === 'finalizado' && (p.endDate || '').startsWith(year)).length;
  const cards = list.map(p => {
    const c = counters(p), min = minutesOf(p.id);
    return `<a class="pcard${PSEL ? ' pick' : ''}" ${PSEL ? `role="button" data-act="ppick" data-id="${p.id}" aria-pressed="${PSEL.has(p.id)}"` : `href="#p-${p.id}"`}>${coverHtml(p)}<div class="body"><h3>${esc(p.name)}</h3><div class="meta"><span class="pill ${p.status}">${STATUS[p.status] || ''}</span>${c.rows ? `<span>Carreira ${c.rows}</span>` : ''}${min ? `<span>${fmtMin(min)}</span>` : ''}</div></div></a>`;
  }).join('');
  return `<header class="hero band"><h1>Meus projetos</h1>${mandalaSvg('spin')}
    ${S.projects.length ? `<a class="chip onink small catbtn" href="#catalogo">${icon('catalogo')}<span>Catálogo e portfólio</span></a><button class="chip onink small catbtn" data-act="retro">✨ <span>Retrospectiva</span></button>` : ''}
    <div class="stats"><div><b>${active.length}</b><span>em andamento</span></div><div><b>${fmtMin(minMonth)}</b><span>de crochê este mês</span></div><div><b>${doneYear}</b><span>finalizados em ${year}</span></div></div></header>
  ${timerBanner()}
  <section class="band">
    <div class="chips scroll" role="group" aria-label="Filtrar projetos">${Object.keys(F).map(k => `<button class="chip" data-act="filter" data-f="${k}" aria-pressed="${k === homeFilter}">${labels[k]} <small class="fcount">${S.projects.filter(F[k]).length}</small></button>`).join('')}</div>
    ${list.length ? `<div class="chips plview" role="group" aria-label="Visualização"><span class="hint">Ver:</span>${[['cards', '▤ Cartões'], ['g3', '▦ 3'], ['g4', '▦ 4']].map(([v, n]) => `<button class="chip small" data-act="plview" data-v="${v}" aria-pressed="${(prefs().plview || 'cards') === v}">${n}</button>`).join('')}${list.length > 1 ? `<button class="chip small${PSEL ? ' on' : ''}" data-act="psel" style="margin-left:auto">${PSEL ? 'Concluir' : 'Selecionar'}</button>` : ''}</div>` : ''}
    <div class="grid${prefs().plview && prefs().plview !== 'cards' ? ' gview ' + prefs().plview : ''}" id="list">${cards}</div>
    ${list.length ? '' : `<div class="empty"><h2>${S.projects.length ? 'Nada por aqui' : 'Seu primeiro projeto'}</h2><p>${S.projects.length ? 'Nenhum projeto com esse status.' : 'Cadastre a peça que está nas suas agulhas agora.'}</p><a class="btn primary" href="#novo">Novo projeto</a></div>`}
  </section>
  ${PSEL ? pselBar() : S.projects.length ? '<a class="btn primary fab" href="#novo">+ Novo projeto</a>' : ''}`;
}

/* ---------- tela: projeto ---------- */
// projeto que segue uma receita escrita: ganha a aba "Trabalhar" (a receita inteira com cronômetro e contador)
const workRec = p => { const r = p && recipe(p.recipeId); return r && r.written && !recipeParts(r).length && writer.hasText(r) ? r : null; };
function vProject(id, tab) {
  const p = proj(id);
  if (!p) return `<section class="band empty"><h2>Projeto não encontrado</h2><a class="btn" href="#projetos">Voltar</a></section>`;
  if (S.meta.last?.projectId !== id) setMeta('last', { projectId: id });
  const ss = sessionsOf(id), min = minutesOf(id);
  const metaLine = [p.startDate && `Início ${fmtDate(p.startDate)}`, p.endDate && `fim ${fmtDate(p.endDate)}`, min && fmtMin(min)].filter(Boolean).join(' · ');
  const wr = workRec(p); if (tab === 'trabalhar' && !wr) tab = 'contador';
  const allTabs = { ...(wr ? { trabalhar: 'Trabalhar' } : {}), contador: 'Contador', notas: `Notas${p.notes || recipe(p.recipeId)?.note ? ' •' : ''}`, diario: `Diário${ss.length ? ` (${ss.length})` : ''}`, fotos: `Fotos${photosOf(id).length ? ` (${photosOf(id).length})` : ''}`, resumo: 'Receita' };
  const { keys, off } = tabSet(allTabs, !!wr);
  const vis = keys.filter(k => !off.has(k) || (k === tab && !tabEdit));
  const tabs = Object.fromEntries(vis.map(k => [k, allTabs[k]]));
  const hidden = keys.filter(k => off.has(k));
  const body = { trabalhar: () => writer.followView(wr.id, p.id, true), contador: tCounter, notas: tNotes, diario: tDiary, fotos: tPhotos, resumo: tSummary }[tab] || tSummary;
  const hasCover = !!coverOf(p);
  return `<header class="phead${hasCover ? '' : ' nophoto'}">${hasCover ? coverHtml(p) : ''}
    <div class="top"><a class="icon-btn" href="#projetos" aria-label="Voltar"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><a class="icon-btn" href="#editar-${id}" aria-label="Editar projeto">✎</a></div>
    <div class="txt"><span class="pill ${p.status}">${STATUS[p.status] || ''}</span><h1>${esc(p.name)}</h1>${metaLine ? `<p class="meta">${metaLine}</p>` : ''}${BIZ ? bizCall('projectChip', p) : ''}</div></header>
  <nav class="tabs scroll${tabEdit ? ' tedit' : ''}" data-pid="${id}">${Object.entries(tabs).map(([k, l]) => `<a href="#p-${id}-${k}" data-tab="${k}" draggable="false" ${k === tab ? 'aria-current="page"' : ''}>${l}${tabEdit && vis.length > 1 ? `<button type="button" class="tabx" data-act="tabx" data-k="${k}" aria-label="${esc(tr('Tirar a aba'))}">×</button>` : ''}</a>`).join('')}${tabEdit ? `${hidden.length ? `<button type="button" class="tabadd" data-act="tabadd" aria-label="${esc(tr('Adicionar aba'))}">+</button>` : ''}<button type="button" class="tabdone" data-act="tabdone">${esc(tr('Pronto'))}</button>` : ''}</nav>
  ${tabEdit ? `<p class="hint tabhint">${esc(tr('Arraste as abas para mudar a ordem. × tira, + devolve.'))}</p>` : ''}
  ${body(p)}`;
}

// abas do projeto: ordem e quais aparecem (segure uma aba para editar)
let tabEdit = false;
const TAB_DEF = ['trabalhar', 'contador', 'notas', 'diario', 'fotos', 'resumo'];
function tabSet(allTabs, wr) {
  const T = prefs().ptabs || {}, order = T.order || [], off = new Set(T.off || []);
  if (wr && prefs().cntTabOff) off.add('contador');
  const pos = k => { const i = order.indexOf(k); return i >= 0 ? i : 50 + TAB_DEF.indexOf(k); };
  const keys = Object.keys(allTabs).sort((a, b) => pos(a) - pos(b));
  if (keys.every(k => off.has(k))) off.delete(keys[0]);
  return { keys, off };
}
async function tabSave(fn) { const T = prefs().ptabs || {}; const nx = fn({ order: [...(T.order || [])], off: [...(T.off || [])] }); await setPref('ptabs', nx); }
addEventListener('hashchange', () => { if (tabEdit && !/^#p-/.test(location.hash)) tabEdit = false; });
(() => { // segurar uma aba entra no modo de edição; no modo de edição, arrastar muda a ordem
  let lt = 0, sx = 0, sy = 0, drag = null, fired = false;
  document.addEventListener('pointerdown', e => {
    const a = e.target.closest?.('nav.tabs[data-pid] a[data-tab]'); if (!a) return;
    fired = false; if (e.target.closest('.tabx')) return;
    sx = e.clientX; sy = e.clientY;
    if (tabEdit) { drag = { a, moved: false, id: e.pointerId }; return; }
    clearTimeout(lt); lt = setTimeout(() => { fired = true; navigator.vibrate?.(20); tabEdit = true; render(); }, 500);
  });
  document.addEventListener('pointermove', e => {
    if (lt && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) { clearTimeout(lt); lt = 0; }
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - sx, e.clientY - sy) < 6) return;
    if (!drag.moved) { drag.moved = true; drag.a.classList.add('tdrag'); }
    const nav = drag.a.parentElement, over = document.elementFromPoint(e.clientX, e.clientY)?.closest('a[data-tab]');
    if (over && over !== drag.a && over.parentElement === nav) {
      const r = over.getBoundingClientRect(), after = e.clientX > r.left + r.width / 2;
      nav.insertBefore(drag.a, after ? over.nextSibling : over);
    }
  });
  const end = async () => {
    clearTimeout(lt); lt = 0;
    if (!drag) return; const d = drag; drag = null;
    if (!d.moved) return; d.a.classList.remove('tdrag'); fired = true;
    const vis = [...d.a.parentElement.querySelectorAll('a[data-tab]')].map(x => x.dataset.tab);
    await tabSave(T => { const rest = T.order.filter(k => !vis.includes(k)); return { ...T, order: [...vis, ...rest, ...TAB_DEF.filter(k => !vis.includes(k) && !rest.includes(k))] }; });
    render();
  };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  document.addEventListener('contextmenu', e => { if (e.target.closest?.('nav.tabs[data-pid] a')) e.preventDefault(); });
  document.addEventListener('dragstart', e => { if (e.target.closest?.('nav.tabs[data-pid]')) e.preventDefault(); });
  document.addEventListener('click', e => {
    const a = e.target.closest?.('nav.tabs[data-pid] a[data-tab]'); if (!a) return;
    if (fired || (tabEdit && !e.target.closest('.tabx'))) { e.preventDefault(); e.stopPropagation(); fired = false; }
  }, true);
})();

// conferência da conversão de PDF em receita escrita
function pdfConvDlg(r, res) {
  const urls = res.photos.map(ph => URL.createObjectURL(ph.blob));
  const opts = sel => `<option value="">${esc(tr('Fotos gerais da receita'))}</option>${res.opts.map((o, i) => `<option value="${i}"${o.key === sel ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}`;
  openDlg(`<form class="dform pconv"><h2>✨ ${esc(tr('Converter em receita escrita'))}</h2>
    <p class="hint">${esc(tr('Confira antes de salvar. O PDF continua guardado: a versão escrita é uma receita nova.'))}</p>
    <label class="f">${esc(tr('Nome'))}<input name="title" value="${esc(r.title || '')}" required></label>
    <div class="pcvcred"><label class="f">${esc(tr('Autoria'))}<input name="author" value="${esc(r.author || res.author || '')}" placeholder="${esc(tr('Quem criou a receita'))}"></label>
    <label class="f">${esc(tr('Link'))}<input name="link" type="url" value="${esc(r.link || res.link || '')}" placeholder="https://"></label></div>
    ${(res.author && !r.author) || (res.link && !r.link) ? `<p class="hint">✨ ${esc(tr('Autoria e link encontrados no rodapé / na marca registrada do PDF. Confira.'))}</p>` : ''}
    <p class="pcvstat">${res.rows} ${esc(tr(res.rows === 1 ? 'carreira encontrada' : 'carreiras encontradas'))} · ${res.photos.length} ${esc(tr(res.photos.length === 1 ? 'foto' : 'fotos'))}</p>
    <label class="f">${esc(tr('Texto da receita'))}<textarea name="text" class="pcvtext" rows="14" spellcheck="false">${esc(res.text)}</textarea></label>
    <p class="hint">${esc(tr('Cada carreira começa com o número (ex.: “C1:”, “Rnd 1:”); partes começam com ###; “C6-?:” é uma carreira até a medida.'))}</p>
    <details class="pcvai"><summary>🤖 ${esc(tr('Ficou bagunçado? Pedir para uma IA arrumar'))}</summary>
      <p class="hint">${esc(tr('O app copia um pedido com o texto lido. Mande para o Claude ou o Gemini (pode anexar o PDF também) e cole a resposta no campo de texto acima.'))}</p>
      <button type="button" class="btn small" data-act="pcvai">${esc(tr('Copiar pedido para IA'))}</button></details>
    ${res.photos.length ? `<h3>📷 ${esc(tr('Fotos'))}</h3><p class="hint">${esc(tr('Cada foto vai para a carreira escolhida. Desmarque as que não quiser.'))}</p>
      <div class="pcvph">${res.photos.map((ph, i) => `<label class="pcvp"><img src="${urls[i]}" alt=""><span><input type="checkbox" name="ph${i}" checked> ${esc(tr('Levar'))}</span><select name="pk${i}">${opts(ph.key)}</select></label>`).join('')}</div>` : ''}
    <div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button class="btn primary">${esc(tr('Criar receita escrita'))}</button></div></form>`,
    async fd => {
      const text = String(fd.get('text') || '').trim(); if (!text) { toast(tr('O texto está vazio')); return false; }
      const photos = res.photos.map((ph, i) => fd.get('ph' + i) ? (() => { const o = res.opts[fd.get('pk' + i)]; return { id: uid(), key: o?.key || '', label: o?.short || '', blob: ph.blob, createdAt: Date.now() }; })() : null).filter(Boolean);
      const n = { id: uid(), title: String(fd.get('title') || r.title || '').trim() || r.title, written: true, mine: false, text, category: r.category || '', tags: [...(r.tags || [])],
        author: String(fd.get('author') || '').trim(), link: safeUrl(String(fd.get('link') || '').trim()) || '', source: r.source || '', wstatus: '', note: r.note || '', thumb: r.thumb || null, photos, srcPdf: r.id, createdAt: Date.now() };
      await save('recipes', n);
      // a receita em PDF também ganha a autoria, se estava sem
      if ((!r.author && n.author) || (!r.link && n.link)) await save('recipes', { ...recipe(r.id), author: r.author || n.author, link: r.link || n.link });
      urls.forEach(u => URL.revokeObjectURL(u));
      const projs = S.projects.filter(p => p.recipeId === r.id && !p.deleted && p.status !== 'finalizado');
      if (projs.length && await ask(projs.length === 1 ? tr('Usar a versão escrita no projeto') + ` “${projs[0].name}”?` : tr('Usar a versão escrita nos projetos que usam este PDF?') + ` (${projs.length})`, tr('Usar'), tr('Agora não'))) {
        for (const p of projs) await save('projects', { ...proj(p.id), recipeId: n.id });
      }
      toast(tr('Receita escrita criada. O PDF continua guardado.'));
      go(`#rec-${n.id}`);
    });
  dlg.addEventListener('close', () => urls.forEach(u => URL.revokeObjectURL(u)), { once: true });
  dlg.querySelector('[data-act=pcvai]')?.addEventListener('click', async e => {
    e.preventDefault(); e.stopPropagation();
    const txt = dlg.querySelector('.pcvtext').value;
    const pt = LANG === 'pt';
    const prompt = (pt ? `Converta esta receita de crochê (texto extraído de um PDF, pode estar bagunçado) para o formato abaixo. Responda só com a receita convertida, sem comentários.
Regras:
- Mantenha o idioma e a notação originais e todo o conteúdo (materiais, pontos, notas, contagens).
- Cada parte começa numa linha com "### Nome da parte".
- Cada carreira fica numa linha só, começando com o rótulo e o número: "C1:", "C2:"… (ou "Rnd 1:", "Row 1:" se a receita for em inglês). Faixas: "C3-6:".
- Carreira que se repete até uma medida: "C6-?: texto da carreira" (o ? marca que o número de carreiras depende da medida).
- A corrente do começo (correntinha de base) É a carreira 1: "C1: 145 corr …", e a primeira carreira de pontos é a C2. Nunca use "carreira de base", "C0" nem linha de correntes sem número.
- Peça feita mais de uma vez (ex.: 2 faixas iguais): diga no título da parte, "### Faixa superior (fazer 2)".
- Junte as linhas quebradas no meio de uma frase e tire cabeçalhos, rodapés e números de página.
` : `Convert this crochet pattern (text extracted from a PDF, it may be messy) to the format below. Reply only with the converted pattern, no comments.
Rules:
- Keep the original language, terms and all content (materials, stitches, notes, stitch counts).
- Each part starts on a line with "### Part name".
- Each row/round stays on a single line starting with its label and number: "Rnd 1:", "Row 1:" (or "C1:" in Portuguese). Ranges: "Rnd 3-6:".
- A row repeated until a measurement: "Row 6-?: row text" (the ? means the number of rows depends on the measurement).
- The starting chain (foundation chain) IS row 1: "Row 1: ch 145 …", and the first row of stitches is Row 2. Never write "foundation row", "Row 0" or an unnumbered chain line.
- A piece made more than once (e.g. 2 identical bands): say it in the part title, "### Top band (make 2)".
- Join lines broken mid-sentence and remove headers, footers and page numbers.
`) + '\n---\n' + txt;
    try { await navigator.clipboard.writeText(prompt); toast(tr('Pedido copiado. Cole a resposta da IA no campo de texto.')); } catch { toast(tr('Não consegui copiar')); }
  });
}

// botão Contador: último projeto aberto (se não terminou); senão o projeto em andamento mais recente; senão o contador livre
function counterTarget() {
  const l = proj(S.meta.last?.projectId);
  if (l && !l.deleted && l.status !== 'finalizado') return l;
  return S.projects.filter(p => !p.deleted && p.status === 'andamento').sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))[0] || null;
}
const freeCnt = () => ({ rows: 0, stitches: 0, autoReset: true, ...(S.meta.freecnt || {}) });
function vFreeCounter() {
  const c = freeCnt();
  const box = (k, label, cls) => `<div class="cbox ${cls}"><span class="lbl">${label}</span><output class="big tapnum" id="v-${k}" data-act="cset" data-k="${k}" data-free="1" role="button" tabindex="0" title="Toque para digitar">${c[k]}</output>
      <div class="cbtns"><button class="minus" data-act="fcnt" data-k="${k}" data-d="-1" aria-label="Diminuir ${label.toLowerCase()}">−</button><button class="plus" data-act="fcnt" data-k="${k}" data-d="1" aria-label="Aumentar ${label.toLowerCase()}">+</button>${k === 'stitches' ? `<div class="cquick">${[5, 10, 20].map(n => `<button type="button" class="chip" data-act="fcnt" data-k="${k}" data-d="${n}">+${n}</button>`).join('')}</div>` : ''}</div></div>`;
  const open = S.projects.filter(p => !p.deleted && p.status !== 'finalizado').sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  return `<header class="sethead band"><div><h1>Contador livre</h1><p class="muted" style="margin:6px 0 0">Para contar rápido, sem projeto.</p></div>${mandalaSvg('spin')}</header>
  <section class="band counter">
    ${box('rows', 'Carreira', 'main')}
    ${box('stitches', 'Pontos', 'sub')}
    <div class="crow">
      <label class="switch"><input type="checkbox" id="fAutoReset" ${c.autoReset ? 'checked' : ''}> Zerar pontos a cada carreira</label>
      <label class="switch"><input type="checkbox" id="wake" ${wakeLock ? 'checked' : ''}> Manter tela ligada</label>
    </div>
    <div class="crow"><button class="btn small" data-act="fsave">Guardar num projeto novo</button><button class="btn small ghost" data-act="freset">Zerar</button></div>
    ${open.length ? `<div class="card"><h2>Contar num projeto</h2><p class="muted">Abre o contador do projeto, com cronômetro e diário.</p>
      <div class="chips wrap">${open.slice(0, 8).map(p => `<a class="chip" href="#p-${p.id}-contador">${esc(p.name)}</a>`).join('')}</div></div>` : ''}
  </section>`;
}

function tCounter(p) {
  const c = counters(p), t = S.meta.timer;
  const rec = recipe(p.recipeId);
  let timer;
  if (t && t.projectId === p.id) timer = `<div class="card timer on"><div><b>Sessão em andamento</b><br><strong class="tclock">${tclock(t)}</strong></div><button class="btn plum" data-act="tstop">Encerrar e salvar</button></div>`;
  else if (t) { const o = proj(t.projectId); timer = `<div class="card timer"><p>Há uma sessão aberta em <a href="#p-${t.projectId}-contador">${esc(o?.name || 'outro projeto')}</a>.</p></div>`; }
  else timer = `<div class="card timer"><p class="muted">Cronometre o tempo; as carreiras feitas entram no diário.</p><button class="btn plum" data-act="tstart">Iniciar sessão</button></div>`;
  const box = (k, label, goalK, cls) => {
    const goal = c[goalK], v = c[k];
    return `<div class="cbox ${cls}"><span class="lbl">${label}</span><output class="big tapnum" id="v-${k}" data-act="cset" data-k="${k}" role="button" tabindex="0" title="Toque para digitar">${v}</output>
      <span class="goal" id="g-${k}">${goal ? `de ${goal}` : ''}</span>
      ${goal ? `<div class="bar"><i id="b-${k}" style="width:${Math.min(100, v / goal * 100)}%"></i></div>` : ''}
      <div class="cbtns"><button class="minus" data-act="cnt" data-k="${k}" data-d="-1" aria-label="Diminuir ${label.toLowerCase()}">−</button><button class="plus" data-act="cnt" data-k="${k}" data-d="1" aria-label="Aumentar ${label.toLowerCase()}">+</button></div>${k === 'stitches' ? `<div class="cquick">${[5, 10, 20].map(n => `<button type="button" class="chip" data-act="cnt" data-k="${k}" data-d="${n}">+${n}</button>`).join('')}</div>` : ''}</div>`;
  };
  return `<section class="band counter">
    ${rec ? rec.written && !recipeParts(rec).length ? `<a class="btn primary readbtn" href="#seguir-${rec.id}-${p.id}">Seguir a receita com o contador</a>` : `<a class="btn primary readbtn" href="#ler-${rec.id}-${p.id}">Abrir a receita com o contador</a>` : ''}
    ${box('rows', 'Carreira', 'rowGoal', 'main')}
    ${box('stitches', 'Pontos', 'stitchGoal', 'sub')}
    <div class="crow">
      <label class="switch"><input type="checkbox" id="autoReset" ${c.autoReset ? 'checked' : ''}> Zerar pontos a cada carreira</label>
      <label class="switch"><input type="checkbox" id="wake" ${wakeLock ? 'checked' : ''}> Manter tela ligada</label>
    </div>
    <div class="crow"><button class="btn small" data-act="cgoal">Definir metas</button><button class="btn small" data-act="ccalc" data-id="${p.id}">📏 Calcular tamanho</button><button class="btn small ghost" data-act="creset">Zerar contadores</button></div>
    ${timer}
  </section>`;
}

// aba Notas: as do projeto e as da receita (estas aparecem sempre que a receita for usada); salvam sozinhas
function tNotes(p) {
  const r = recipe(p.recipeId);
  return `<section class="band pnotes">
    <div class="card"><h2>${esc(tr('Notas deste projeto'))}</h2>
      <textarea class="notearea" data-note="p" data-id="${p.id}" rows="8" placeholder="${esc(tr('Ex.: fiz 70 cm de correntinha, mas depois dos primeiros pontos mediu 64 cm. Com a linha Anne e a agulha 3,5 mm preciso de uns 78 cm.'))}">${esc(p.notes || '')}</textarea>
      <p class="hint nsaved" aria-live="polite">${esc(tr('Salva sozinha enquanto você escreve.'))}</p>
      ${rcLines(p).length ? `<h3>🔢 ${esc(tr('Contagens'))}</h3><ul class="rclist">${rcLines(p).map(x => `<li translate="no">${esc(x)}</li>`).join('')}</ul>` : ''}
      ${r ? `<button type="button" class="btn small" data-act="note2rec" data-id="${p.id}">↓ ${esc(tr('Levar para as notas da receita'))}</button>` : ''}</div>
    ${r ? `<div class="card"><h2>${esc(tr('Notas da receita'))} <small class="muted" translate="no">${esc(r.title || '')}</small></h2>
      <p class="muted">${esc(tr('Ficam na receita: aparecem no alto dela toda vez que você usar, em qualquer projeto. Bom para “da próxima vez…”.'))}</p>
      <textarea class="notearea" data-note="r" data-id="${r.id}" rows="6" placeholder="${esc(tr('Ex.: a correntinha encolhe uns 8%: faça mais do que a medida pede.'))}">${esc(r.note || '')}</textarea>
      <p class="hint nsaved" aria-live="polite"></p></div>` : ''}
  </section>`;
}
const RCW = { r: ['repetição', 'repetições'], a: ['aberto', 'abertos'], f: ['fechado', 'fechados'] };
const rcLines = p => Object.values(p.rowCnt || {}).filter(x => x.s && (x.n || x.x?.some(o => o.n))).map(x => `${x.lab || '?'}: ${[{ n: x.n || 0, u: x.u }, ...(x.x || [])].filter((o, i) => o.n || !i).map(o => `${o.n || 0}${RCW[o.u] ? ' ' + tr(RCW[o.u][o.n === 1 ? 0 : 1]) : ''}`).join(' · ')}${x.t ? ` (${x.t.length > 40 ? x.t.slice(0, 40) + '…' : x.t})` : ''}`);
let noteT = 0;
async function saveNote(t) {
  const v = t.value, id = t.dataset.id;
  if (t.dataset.note === 'p') { const p = proj(id); if (!p || (p.notes || '') === v) return; await save('projects', { ...p, notes: v }); }
  else { const r = recipe(id); if (!r || (r.note || '') === v) return; await save('recipes', { ...r, note: v }); }
  const h = t.parentElement.querySelector('.nsaved'); if (h) h.textContent = '✓ ' + tr('Salvo');
}
document.addEventListener('input', e => { const t = e.target.closest?.('textarea[data-note]'); if (!t) return; clearTimeout(noteT); noteT = setTimeout(() => saveNote(t), 700); });
document.addEventListener('focusout', e => { const t = e.target.closest?.('textarea[data-note]'); if (t) { clearTimeout(noteT); saveNote(t); } });
function tDiary(p) {
  const ss = sessionsOf(p.id), min = minutesOf(p.id);
  const rows = ss.map(s => {
    const d = parseYmd(s.date);
    const rr = (s.rowsTo !== '' && s.rowsTo != null && s.rowsFrom !== '' && s.rowsFrom != null) ? `carreiras ${s.rowsFrom} → ${s.rowsTo}` : '';
    return `<div class="sess"><div class="day">${d.getDate()}<small>${d.toLocaleDateString(LOCALE, { month: 'short' }).replace('.', '')}</small></div>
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
    <label class="btn primary upl">+ Adicionar fotos<input type="file" accept="image/*" multiple id="photoIn" data-pid="${p.id}"></label><label class="btn upl">📷 Tirar foto<input type="file" accept="image/*" capture="environment" id="photoCam" data-pid="${p.id}"></label><label class="btn upl" title="OneDrive, Google Drive e outros apps de arquivos">☁️ Nuvem e arquivos<input type="file" accept="*/*" multiple id="photoCloud" data-pid="${p.id}"></label>
    <div class="photos">${ph.map(f => `<button class="photo" data-act="pview" data-id="${f.id}">${f.blob ? `<img src="${imgUrl(f)}" alt="${esc(f.caption || 'Foto do projeto')}" loading="lazy">` : '<span class="phwait">Baixando do OneDrive…</span>'}<span>${fmtDate(f.date)}</span>${f.final ? '<span class="fin">Final</span>' : ''}</button>`).join('')}</div>
    ${ph.some(f => f.blob) ? `<div class="actions" style="margin-top:4px"><button class="btn" data-act="postimg" data-id="${p.id}">✨ Imagem para postar</button></div>` : ''}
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
        ${link ? `<dt>Link</dt><dd><a class="extlink" href="${esc(link)}" target="_blank" rel="noopener" title="${esc(link)}">${esc(linkLabel(link))} ↗</a></dd>` : ''}
      </dl>` : '<p class="muted">Sem receita anotada.</p>'}
      ${S.recipes.length ? `<div class="actions" style="margin-top:10px"><button class="btn${recipe(p.recipeId) ? '' : ' primary'}" data-act="precpick" data-id="${p.id}">📖 ${recipe(p.recipeId) ? 'Trocar a receita' : 'Escolher das minhas receitas'}</button>${recipe(p.recipeId) ? `<button class="btn ghost" data-act="precdrop" data-id="${p.id}">Tirar a receita</button>` : ''}</div>` : ''}</div>
    <div class="card"><h2>Materiais</h2>
      ${yarns.map(y => `<div class="yarn"><i style="--c:${yarnColor(y)}"></i><div><b>${esc([y.brand, y.color].filter(Boolean).join(' · ') || 'Linha')}</b><div class="muted">${esc([y.code && `cor ${y.code}`, y.lot && `lote ${y.lot}`, y.weight, y.qty].filter(Boolean).join(' · '))}</div></div></div>`).join('') || '<p class="muted">Nenhuma linha anotada.</p>'}
      ${p.hooks ? `<dl class="kv" style="margin-top:12px"><dt>Agulha</dt><dd>${esc(p.hooks)}</dd></dl>` : ''}
    </div>
    ${stock.projectSummary(p)}
    ${measures.projectCard(p)}
    <div class="card"><h2>Datas</h2><dl class="kv">
      <dt>Começou</dt><dd>${fmtDate(p.startDate)}</dd>
      <dt>Terminou</dt><dd>${fmtDate(p.endDate)}</dd>
      <dt>Tempo</dt><dd>${fmtMin(minutesOf(p.id))} em ${ss.length} ${ss.length === 1 ? 'sessão' : 'sessões'}</dd>
    </dl></div>
    ${recipe(p.recipeId) ? `<div class="card rlink"><h2>${recipe(p.recipeId).written ? 'Receita escrita' : 'Receita em PDF'}</h2>${recipeChip(recipe(p.recipeId), p)}<button class="btn small" data-act="rdup" data-id="${p.recipeId}" data-p="${p.id}">⧉ Duplicar a receita para este projeto</button></div>${recipeParts(recipe(p.recipeId)).length ? marksCard(recipe(p.recipeId), p) : ''}${recipe(p.recipeId).written && p.status !== 'finalizado' ? stock.recipeCard(recipe(p.recipeId)) : ''}` : ''}
    ${p.notes ? `<div class="card"><h2>Notas</h2><p class="notes">${esc(p.notes)}</p></div>` : ''}
    <div class="actions">
      <a class="btn primary" href="#editar-${p.id}">Editar</a>
      ${p.status !== 'finalizado' ? `<button class="btn" data-act="finish" data-id="${p.id}">Marcar como finalizado</button>` : ''}
      <button class="btn" data-act="pmerge" data-id="${p.id}">Juntar com outro projeto</button>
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
    ${stock.projectFieldset(p)}
    ${S.recipes.length ? `<div class="f"><b>Receita salva</b><input type="hidden" name="recipeId" id="f-recipe" value="${esc(v.recipeId || '')}"><div class="crow"><button type="button" class="btn" data-act="frecpick" style="flex:1 1 auto;justify-content:flex-start" id="f-recbtn">📖 <span translate="no">${esc(recipe(v.recipeId)?.title || '')}</span>${recipe(v.recipeId) ? '' : '<span>Escolher das minhas receitas</span>'}</button>${recipe(v.recipeId) ? '<button type="button" class="btn ghost" data-act="frecdrop">Tirar</button>' : ''}</div></div>` : ''}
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
    yarns, hooks: fd.get('hooks').trim(), notes: fd.get('notes').trim(), recipeId: fd.has('recipeId') ? fd.get('recipeId') : (old.recipeId || ''),
  };
  if (p.status === 'finalizado' && !p.endDate) p.endDate = today();
  let low = [];
  if ($('#suse', f) || old.stockUse) {
    p.stockUse = $('#suse', f) ? stock.readUse(f) : old.stockUse;
    stock.mergeYarns(p);
    low = await stock.applyUse(old.stockUse, p.stockUse);
  }
  await save('projects', p);
  navigator.storage?.persist?.().catch(() => {});
  toast(low.length ? `Projeto salvo. Estoque: ${low.join('; ')}` : 'Projeto salvo');
  go(`#p-${id}`);
}

/* ---------- inspirações ---------- */
let inspQuery = '', inspTag = '';
// categorias: cada ideia fica em uma só (ou em nenhuma); as etiquetas continuam livres
// até a 0.18 o app vinha com estas categorias; agora começa sem nenhuma e cada pessoa cria as suas
const OLD_DEFAULT_CATS = ['Casacos', 'Blusinhas', 'Saias', 'Vestidos', 'Amigurumis', 'Mandalas', 'Bolsas'];
let inspCat = null; // null = grade de categorias · '*' = todas · '' = sem categoria · nome
const catKey = c => (c || '').trim().toLocaleLowerCase('pt-BR');
// categoria das receitas criadas por quem usa o app: só aparece quando tem alguma receita nela
const MINE_CAT = 'Minhas receitas';
function getCats() {
  const list = [...(S.meta.cats?.list || [])];
  for (const i of [...S.insp, ...S.recipes]) if (i.category && !list.some(c => catKey(c) === catKey(i.category))) list.push(i.category);
  const mk = catKey(MINE_CAT);
  return list.sort((a, b) => (catKey(b) === mk) - (catKey(a) === mk) || a.localeCompare(b, 'pt-BR', { sensitivity: 'base', numeric: true }));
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
      refreshList('insp');
    }
  } finally { filling = false; }
}
// Ideias e Receitas usam a mesma tela: grade de categorias → lista, busca, etiquetas e modo de seleção.
const VS = { insp: { cat: null, q: '', tag: '', sel: null }, recipes: { cat: null, q: '', tag: '', sel: null } };
const COL = {
  insp: {
    route: 'inspiracoes', one: 'ideia', many: 'ideias', items: () => S.insp, img: i => inspImg(i),
    title: 'Inspirações', desc: 'Pins, vídeos e ideias para os próximos projetos. No Pinterest, toque em Compartilhar e escolha este app.',
    add: () => `<button type="button" data-act="iadd">${icon('inspiracoes')}<span>Nova inspiração</span></button><label class="upl">${icon('fotos')}<span>Várias fotos</span><input type="file" accept="image/*" multiple id="imgsIn"></label><label class="upl">${icon('fotos')}<span>Da nuvem e arquivos</span><input type="file" accept="*/*" multiple id="imgsCloud"></label>`,
    text: i => [i.title, i.note, ...(i.tags || [])].join(' '),
    empty: 'Salve aqui os pins e vídeos que você quer fazer um dia.', listCls: 'masonry',
    card: (i, attrs) => `<button class="icard" ${attrs}>
      ${inspImg(i) ? `<img src="${esc(inspImg(i))}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<div class="ph" style="--c:${palColor(i.id)}">${esc(i.title || 'Inspiração')}</div>`}
      <div class="t"><b>${esc(i.title || 'Sem título')}</b>${i.tags?.length ? `<div class="tags">${i.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}</div></button>`,
    open: 'iview',
  },
  recipes: {
    route: 'receitas', one: 'receita', many: 'receitas', items: () => S.recipes, img: r => r.thumb ? imgUrl(r, 'thumb') : '',
    title: 'Receitas', desc: 'Seus PDFs de receitas num lugar só, com leitor, régua e contador.',
    add: () => `<button type="button" data-act="wnew">${icon('escrever')}<span>Escrever receita</span></button><label class="upl">${icon('receitas')}<span>Adicionar PDF</span><input type="file" accept="application/pdf,.pdf" multiple id="pdfIn"></label>${sync.connected() ? `<button type="button" data-act="odimport">${icon('nuvem')}<span>Importar do OneDrive</span></button>` : ''}`,
    text: r => [r.title, r.author, r.note, r.text, ...(r.tags || [])].join(' '),
    empty: 'Adicione os PDFs das suas receitas. No Samsung Notes, use Compartilhar → Arquivo PDF e escolha o Mandalando.', listCls: 'rgrid',
    card: (r, attrs) => `<button class="rcard" ${attrs}>${r.thumb ? `<img src="${imgUrl(r, 'thumb')}" alt="" loading="lazy">` : r.written ? `<div class="ph wcov" style="--c:${palColor(r.id)}">${icon('escrever')}</div>` : `<div class="ph" style="--c:${palColor(r.id)}">${esc(r.title || 'Receita')}</div>`}
      <div class="t"><b>${esc(r.title || 'Sem título')}</b><small>${esc([r.mine ? 'Criação sua' : r.author, r.written && !recipeParts(r).length && (r.wstatus ? writer.situName(r.wstatus) : 'Escrita'), recipeParts(r).length > 1 ? `${recipeParts(r).length} partes` : r.pages && `${r.pages} ${r.pages === 1 ? 'página' : 'páginas'}`].filter(Boolean).join(' · '))}</small></div></button>`,
    open: 'ropen',
  },
};
const colKind = () => lastHash === 'receitas' ? 'recipes' : 'insp';
function vCollection(k) {
  const C = COL[k], V = VS[k], items = C.items();
  if (k === 'insp') setTimeout(fillMissingImages, 300);
  if (V.cat !== null && V.cat !== '*' && V.cat !== '' && !getCats().some(c => catKey(c) === catKey(V.cat))) V.cat = null;
  const search = `<input type="search" id="csearch" data-k="${k}" class="search" placeholder="Buscar por título, nota ou etiqueta" value="${esc(V.q)}" aria-label="Buscar ${C.many}">`;
  const head = (title, sub, back) => `<header class="ihead band${back ? ' inlist' : ''}"><div class="ih">${back ? `<button class="chip onink small" data-act="ccat" data-k="${k}" data-c="__grid">‹ Categorias</button>` : ''}
    <h1>${title}</h1>${sub}
    <details class="pop addpop"><summary class="addbtn" aria-label="Adicionar">${icon('novo')}</summary><div class="popm">${C.add()}</div></details></div>${mandalaSvg('spin')}</header>`;
  if (V.cat === null && !V.q) {
    V.sel = null;
    const card = (c, list, cls = '') => `<button class="catcard ${cls}" data-act="ccat" data-k="${k}" data-c="${esc(c)}">${catCoverHtml(c === '*' || c === '' ? null : c, k, list)}<span><b>${esc(c === '*' ? `Todas as ${C.many}` : catLabel(c))}</b><small>${list.length} ${list.length === 1 ? C.one : C.many}</small></span></button>`;
    const none = items.filter(i => inCat(i, ''));
    return `${head(C.title, `<p>${C.desc}</p>`)}<section class="band">${search}
      <div class="catgrid">${card('*', items, 'all')}${getCats().map(c => [c, items.filter(i => inCat(i, c))]).filter(([, l]) => l.length).map(([c, l]) => card(c, l)).join('')}${none.length ? card('', none) : ''}</div>
      <div class="tools" style="margin-top:14px"><button class="chip small" data-act="icats" data-k="${k}">Organizar categorias</button><button class="chip small" data-act="itags" data-k="${k}">Organizar etiquetas</button></div>
    </section>`;
  }
  const cat = V.q && V.cat === null ? '*' : (V.cat ?? '*');
  const tags = [...new Set(items.filter(i => inCat(i, cat)).flatMap(i => i.tags || []))].sort();
  const mineN = k === 'recipes' ? items.filter(i => inCat(i, cat) && i.mine).length : 0;
  if (V.tag && !(V.tag === '__mine' ? mineN : tags.includes(V.tag))) V.tag = '';
  const mini = viewOf(k) === 'lista';
  return `${head(esc(V.cat === null ? 'Busca' : cat === '*' ? `Todas as ${C.many}` : catLabel(cat)), `<p class="ccount" id="ccount">${collCount(k)}</p>`, true)}<section class="band">
    ${search}
    <div class="tools">
      ${sortBar(k)}
      ${tags.length || mineN ? `<details class="pop"><summary class="chip small${V.tag ? ' on' : ''}">${icon('etiqueta')}<span>${V.tag === '__mine' ? 'Minhas criações' : V.tag ? esc(V.tag) : 'Etiquetas'}</span> ▾</summary><div class="popm">
        <button type="button" data-act="ctag" data-k="${k}" data-t="" aria-pressed="${!V.tag}">Todas</button>${mineN ? `<button type="button" data-act="ctag" data-k="${k}" data-t="__mine" aria-pressed="${V.tag === '__mine'}">✎ Minhas criações</button><hr>` : ''}${tags.map(t => `<button type="button" data-act="ctag" data-k="${k}" data-t="${esc(t)}" aria-pressed="${t === V.tag}">${esc(t)}</button>`).join('')}
        <hr><button type="button" data-act="itags" data-k="${k}">✎ Organizar etiquetas</button></div></details>` : ''}
      <span class="sp"></span>
      <button class="chip small icon" data-act="cview" data-k="${k}" aria-label="${mini ? 'Ver em grade' : 'Ver em lista'}" title="${mini ? 'Ver em grade' : 'Ver em lista'}">${icon(mini ? 'projetos' : 'lista')}</button>
      <button class="chip small${V.sel ? ' on' : ''}" data-act="csel" data-k="${k}">${V.sel ? 'Concluir' : 'Selecionar'}</button>
    </div>
    ${sortOf(k) === 'rep' ? `<p class="hint">Mesmo título${k === 'recipes' ? ' ou PDF do mesmo tamanho' : ' ou mesmo link'}, lado a lado. Toque em Selecionar para excluir as que sobram.</p>` : ''}
    <div class="${C.listCls}${mini ? ' minil' : ''}${V.sel ? ' selecting' : ''}" id="clist">${collCards(k)}</div>
    ${V.sel ? selBar(k) : ''}
  </section>`;
}
// ordem das receitas e ideias dentro das categorias (escolha guardada para cada tipo)
const SORTS = [['az', 'A–Z'], ['za', 'Z–A'], ['novas', 'Mais novas'], ['antigas', 'Mais antigas'], ['rep', 'Repetidas']];
const sortOf = k => SORTS.some(x => x[0] === prefs()['sort_' + k]) ? prefs()['sort_' + k] : 'az';
const cmpTitle = (a, b) => (a.title || '').localeCompare(b.title || '', 'pt-BR', { sensitivity: 'base', numeric: true });
// chave para achar repetidas: título sem acentos, maiúsculas, pontuação, "(1)", "cópia", extensão
const dupKey = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/\.(pdf|jpe?g|png)$/, '').replace(/\((\d+)\)|\bcopia\b|\bcopy\b/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function dupGroups(k, list) {
  // une as que têm o mesmo título (ou, nas receitas, o mesmo tamanho de PDF; nas ideias, o mesmo link)
  const parent = new Map(list.map(i => [i.id, i.id]));
  const find = x => parent.get(x) === x ? x : (parent.set(x, find(parent.get(x))), parent.get(x));
  const join = (a, b) => parent.set(find(a), find(b));
  const by = new Map();
  for (const i of list) {
    const keys = [dupKey(i.title) && 't:' + dupKey(i.title)];
    if (k === 'recipes' && partsSize(i) > 0) keys.push('s:' + partsSize(i));
    if (k === 'insp' && i.url) keys.push('u:' + i.url.replace(/[?#].*$/, '').replace(/\/$/, ''));
    for (const key of keys.filter(Boolean)) { if (by.has(key)) join(i.id, by.get(key)); else by.set(key, i.id); }
  }
  const groups = new Map();
  for (const i of list) { const r = find(i.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
  return [...groups.values()].filter(g => g.length > 1).map(g => g.sort((a, b) => cmpTitle(a, b) || a.createdAt - b.createdAt)).sort((a, b) => cmpTitle(a[0], b[0]));
}
function collList(k) {
  const C = COL[k], V = VS[k], q = V.q.toLowerCase();
  const list = C.items().filter(i => inCat(i, V.q && V.cat === null ? '*' : (V.cat ?? '*')) && (!V.tag || (V.tag === '__mine' ? i.mine : (i.tags || []).includes(V.tag))) && (!q || C.text(i).toLowerCase().includes(q)));
  const s = sortOf(k);
  if (s === 'rep') return dupGroups(k, list).flat();
  return list.sort(s === 'novas' ? (a, b) => b.createdAt - a.createdAt : s === 'antigas' ? (a, b) => a.createdAt - b.createdAt
    : s === 'za' ? (a, b) => cmpTitle(b, a) || b.createdAt - a.createdAt : (a, b) => cmpTitle(a, b) || b.createdAt - a.createdAt);
}
const sortBar = k => `<details class="pop"><summary class="chip small" aria-label="Ordem">${icon('ordem')}<span>${SORTS.find(x => x[0] === sortOf(k))[1]}</span> ▾</summary><div class="popm" role="group" aria-label="Ordem">${SORTS.map(([v, n]) => `<button type="button" data-act="csort" data-k="${k}" data-v="${v}" aria-pressed="${sortOf(k) === v}">${n}</button>`).join('')}</div></details>`;
// grade (padrão) ou lista compacta, guardado para cada tipo
const viewOf = k => prefs()['view_' + k] === 'lista' ? 'lista' : 'grade';
// "12 receitas" ou, com busca/etiqueta, "3 de 12 receitas"
function collCount(k) {
  const C = COL[k], V = VS[k], cat = V.q && V.cat === null ? '*' : (V.cat ?? '*');
  const total = C.items().filter(i => inCat(i, cat)).length, shown = collList(k).length;
  const word = n => `${n === 1 ? C.one : C.many}`;
  return shown === total ? `${total} ${word(total)}` : `${shown} de ${total} ${word(total)}`;
}
function collCards(k) {
  const C = COL[k], V = VS[k], list = collList(k);
  if (!list.length) return `<div class="empty" style="column-span:all;grid-column:1/-1"><p>${sortOf(k) === 'rep' && C.items().length ? `Nenhuma ${C.one} repetida aqui. 🎉` : V.q ? 'Nada encontrado.' : C.items().length ? `Nenhuma ${C.one} nesta categoria ainda.` : C.empty}</p></div>`;
  return list.map(i => V.sel
    ? C.card(i, `data-act="cpick" data-k="${k}" data-id="${i.id}" aria-pressed="${V.sel.has(i.id)}"`)
    : C.card(i, `data-act="${C.open}" data-id="${i.id}"`)).join('');
}
const selBar = k => { const n = VS[k].sel.size; return `<div class="selbar" id="selbar"><b>${n} ${n === 1 ? 'selecionada' : 'selecionadas'}</b>
  <button class="btn small" data-act="cselall" data-k="${k}">Todas</button><button class="btn small primary" data-act="cmove" data-k="${k}" ${n ? '' : 'disabled'}>Mover…</button><button class="btn small" data-act="cbtags" data-k="${k}" ${n ? '' : 'disabled'}>Etiquetas…</button>
  ${k === 'recipes' ? `<button class="btn small" data-act="cjoin" ${n > 1 ? '' : 'disabled'}>Juntar</button>` : ''}<button class="btn small danger" data-act="cdelsel" data-k="${k}" ${n ? '' : 'disabled'}>Excluir</button></div>`; };
function refreshList(k) {
  if (lastHash !== COL[k].route) return;
  const l = $('#clist'); if (l) l.innerHTML = collCards(k); else render();
  const cc = $('#ccount'); if (cc) cc.textContent = collCount(k);
  const sb = $('#selbar'); if (sb && VS[k].sel) sb.outerHTML = selBar(k);
}
// etiquetas já usadas: toque para adicionar (as mais usadas primeiro)
function tagSuggest(tagIn, sug, items) {
  const freq = {}; for (const x of items) for (const t of x.tags || []) freq[t] = (freq[t] || 0) + 1;
  const allTags = Object.keys(freq).sort((a, b) => freq[b] - freq[a] || a.localeCompare(b, 'pt-BR'));
  const cur = () => tagIn.value.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
  const draw = () => {
    const have = cur(), typing = (tagIn.value.split(',').pop() || '').trim().toLowerCase();
    sug.innerHTML = allTags.filter(t => !have.includes(t) && (!typing || t.includes(typing))).slice(0, 14).map(t => `<button type="button" class="chip mini-chip" data-tag="${esc(t)}">+ ${esc(t)}</button>`).join('');
  };
  sug.onclick = e => {
    const b = e.target.closest('[data-tag]'); if (!b) return;
    const parts = tagIn.value.split(',').map(t => t.trim()).filter(Boolean);
    const last = (tagIn.value.split(',').pop() || '').trim().toLowerCase();
    if (last && !allTags.includes(last) && b.dataset.tag.includes(last)) parts.pop(); // completa o que estava digitando
    parts.push(b.dataset.tag); tagIn.value = parts.join(', ') + ', '; tagIn.setSelectionRange(tagIn.value.length, tagIn.value.length); draw();
  };
  tagIn.addEventListener('input', draw); draw();
}
// escolher categoria (com opção de criar uma nova) — usado em "Mover para…"
function pickCategoryDialog(title, onPick) {
  openDlg(`<form class="dform" id="pickcat"><h2>${esc(title)}</h2>
    <label class="f">Categoria<select name="category" id="pc-cat">${catOptions('')}</select></label>
    <label class="f hidden" id="pc-new-l">Nome da nova categoria<input id="i-newcat" placeholder="Ex.: Toucas"></label>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Mover</button></div></form>`,
    async fd => { if (newCatMissing(fd)) return false; await onPick(await pickedCategory(fd)); });
  wireNewCat($('#pc-cat'), $('#pc-new-l'));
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

function inspForm(i = {}, preImage = null) {
  let newImage = preImage, newImageUrl = '', busy = null;
  openDlg(`<form class="dform" id="iform"><h2>${i.id ? 'Editar inspiração' : 'Nova inspiração'}</h2>
    <label class="f">Link do pin ou vídeo<input type="url" name="url" id="i-url" value="${esc(i.url)}" placeholder="https://pin.it/…"></label>
    <div class="crow"><button type="button" class="btn small" id="i-fetch">Buscar imagem do link</button><span class="hint" id="i-status" aria-live="polite"></span></div>
    ${vidsField(i.videos, 'i-videos')}
    <label class="f">Título<input name="title" id="i-title" value="${esc(i.title)}" placeholder="Ex.: Bolsa de crochê com alça de bambu"></label>
    <img id="i-prev" class="preview ${inspImg(i) ? '' : 'hidden'}" src="${esc(inspImg(i))}" alt="" referrerpolicy="no-referrer">
    <label class="f">Ou anexe uma imagem<input type="file" accept="image/*" id="i-img"><span class="hint">Se o link não trouxer imagem, tire um print do pin e anexe aqui.</span></label>
    <label class="f">Categoria<select name="category" id="i-cat">${catOptions(i.id ? (i.category || '') : (VS.insp.cat && VS.insp.cat !== '*' ? VS.insp.cat : ''))}</select></label>
    <label class="f hidden" id="i-newcat-l">Nome da nova categoria<input id="i-newcat" placeholder="Ex.: Toucas"></label>
    <label class="f">Etiquetas<input name="tags" id="i-tags" value="${esc((i.tags || []).join(', '))}" placeholder="amigurumi, presente, verão"><span class="tagsug" id="i-tagsug"></span></label>
    <label class="f">Nota<textarea name="note" id="i-note" placeholder="O que chamou atenção, que linha usaria…">${esc(i.note)}</textarea></label>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
    async fd => {
      if (newCatMissing(fd)) return false;
      // se a busca da imagem ainda está rodando (ou nem começou), espera antes de salvar
      if (busy) await busy;
      else if (!newImage && !newImageUrl && !i.image && !i.imageUrl && safeUrl(fd.get('url').trim())) await fromLink(true);
      const rec = { ...i, id: i.id || uid(), createdAt: i.createdAt || Date.now(), url: fd.get('url').trim(), title: fd.get('title').trim(), note: fd.get('note').trim(),
        tags: fd.get('tags').split(',').map(t => t.trim().toLowerCase()).filter(Boolean), category: await pickedCategory(fd) };
      const vids = vidLines(fd.get('videos')); if (vids.length) rec.videos = vids; else delete rec.videos;
      if (newImage) { rec.image = newImage; delete rec.imageUrl; }
      else if (newImageUrl) { rec.imageUrl = newImageUrl; delete rec.image; }
      await save('insp', rec);
      await inspVidsToRecipes(rec);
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
  tagSuggest($('#i-tags'), $('#i-tagsug'), S.insp);
  wireNewCat($('#i-cat'), $('#i-newcat-l'));
  $('#i-fetch').onclick = () => fromLink(false);
  $('#i-url').addEventListener('change', () => { if (!newImage && !newImageUrl && !i.image && !i.imageUrl) fromLink(true); });
  if (i.url && !i.image && !i.imageUrl && !preImage) fromLink(true);
  if (preImage) showPrev(URL.createObjectURL(preImage));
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
// "+ Nova categoria…": mostra o campo do nome (e não deixa salvar sem ele)
function wireNewCat(sel, label) {
  const upd = () => {
    const nw = sel.value === '__new', was = !label.classList.contains('hidden');
    label.classList.toggle('hidden', !nw);
    if (nw && !was) { const inp = label.querySelector('input'); setTimeout(() => { inp.focus(); inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60); }
  };
  sel.addEventListener('change', upd); sel.addEventListener('input', upd);
}
function newCatMissing(fd) {
  if (fd.get('category') !== '__new') return false;
  const inp = $('#i-newcat'); if (inp?.value.trim()) return false;
  inp?.closest('label')?.classList.remove('hidden'); inp?.focus(); inp?.scrollIntoView({ block: 'center' });
  toast('Escreva o nome da nova categoria'); return true;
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
/* ---------- categorias: capas e página de organizar ---------- */
let catFrom = 'insp'; // de onde a página foi aberta (para o botão Voltar)
// capa escolhida, vale para ideias e receitas: {kind:'img', blob} · {kind:'insp', id} · {kind:'illus', key}
const coverMap = () => S.meta.catcover?.map || {};
const saveCovers = map => setMeta('catcover', { map });
const ILLUS_NAMES = { casaco: 'Casaco', blusa: 'Blusinha', saia: 'Saia', vestido: 'Vestido', amigurumi: 'Amigurumi', mandala: 'Mandala', bolsa: 'Bolsa', touca: 'Touca', cachecol: 'Cachecol', manta: 'Manta', quadrado: 'Quadradinho', tapete: 'Tapete', sapatinho: 'Sapatinho', flor: 'Flor', novelo: 'Novelo' };
// sem capa escolhida: nas ideias, a imagem mais nova; nas receitas (PDF), um desenho pelo nome da categoria
function catCoverHtml(c, k, list) {
  const ch = c ? coverMap()[catKey(c)] : null;
  if (ch?.kind === 'img' && ch.blob) return `<img src="${imgUrl({ id: 'cc:' + catKey(c), blob: ch.blob })}" alt="" loading="lazy">`;
  if (ch?.kind === 'insp') { const i = S.insp.find(x => x.id === ch.id); if (i && inspImg(i)) return `<img src="${esc(inspImg(i))}" alt="" loading="lazy" referrerpolicy="no-referrer">`; }
  if (ch?.kind === 'illus') return `<div class="cph">${illusSvg(ch.key)}</div>`;
  if (k === 'insp' && list) { const w = list.filter(inspImg).sort((a, b) => b.createdAt - a.createdAt)[0]; if (w) return `<img src="${esc(inspImg(w))}" alt="" loading="lazy" referrerpolicy="no-referrer">`; }
  return `<div class="cph">${illusSvg(c || '')}</div>`;
}
function catCounts(c) {
  const n = S.insp.filter(i => inCat(i, c)).length, r = S.recipes.filter(i => inCat(i, c)).length;
  return [n && `${n} ${n === 1 ? 'ideia' : 'ideias'}`, r && `${r} ${r === 1 ? 'receita' : 'receitas'}`].filter(Boolean).join(' · ') || 'Vazia';
}
const catRowCover = c => catCoverHtml(c, catFrom, COL[catFrom].items().filter(i => inCat(i, c)));
function vCats() {
  const cats = getCats();
  return `<header class="ihead band"><div class="ih"><h1>Categorias</h1><p>Valem para ideias e receitas. Toque numa categoria para renomear, trocar a capa, juntar ou apagar. Elas aparecem em ordem alfabética.</p>
    <button class="btn plum" data-act="catnew">+ Nova categoria</button></div>${mandalaSvg('spin')}</header>
  <section class="band"><div class="cathead"><button class="chip" data-act="catback">‹ ${catFrom === 'recipes' ? 'Receitas' : 'Ideias'}</button></div>
    ${cats.length ? `<div class="clist" id="catlist">${cats.map(c => `<div class="crow2" data-c="${esc(c)}"><button class="crbody" data-act="catmenu" data-c="${esc(c)}"><span class="crcov">${catRowCover(c)}</span><span class="crt"><b>${esc(c)}</b><small>${catCounts(c)}</small></span></button></div>`).join('')}</div>` : '<p class="muted">Nenhuma categoria ainda. Crie a primeira no botão acima.</p>'}
  </section>`;
}
// mudanças valem na hora; o aviso traz "Desfazer"
function toastAct(msg, label, fn, ms = 6000) {
  const t = $('#toast'); clearTimeout(toastT);
  t.innerHTML = `<span>${esc(msg)}</span><button type="button">${esc(label)}</button>`; t.classList.add('show', 'act');
  t.querySelector('button').onclick = () => { clearTimeout(toastT); t.classList.remove('show', 'act'); fn(); };
  toastT = setTimeout(() => t.classList.remove('show', 'act'), ms);
}
const toastUndo = (msg, undo) => toastAct(msg, 'Desfazer', undo);
function catSnap() { return { list: S.meta.cats?.list ? [...S.meta.cats.list] : null, covers: { ...coverMap() }, items: ['insp', 'recipes'].flatMap(k => S[k].map(i => [k, i.id, i.category || ''])) }; }
async function catUndo(sn) {
  if (sn.list) await saveCats(sn.list); else await delMeta('cats');
  await saveCovers(sn.covers);
  for (const [k, id, c] of sn.items) { const i = S[k].find(x => x.id === id); if (i && (i.category || '') !== c) await save(k, { ...i, category: c }); }
  toast('Desfeito'); render();
}
async function catDo(msg, fn) { const sn = catSnap(); await fn(); render(); toastUndo(msg, () => catUndo(sn)); }
async function moveCat(from, to) { for (const k of ['insp', 'recipes']) for (const i of S[k].filter(x => catKey(x.category) === catKey(from))) await save(k, { ...i, category: to }); }
function moveCover(from, to) {
  const m = { ...coverMap() }, v = m[catKey(from)]; delete m[catKey(from)];
  if (to && v && !m[catKey(to)]) m[catKey(to)] = v;
  return saveCovers(m);
}
const forgetView = old => { for (const V of Object.values(VS)) if (V.cat && catKey(V.cat) === catKey(old)) V.cat = null; };
function catMenu(c) {
  if (!getCats().includes(c)) return;
  openDlg(`<div class="dform"><div class="cmhead"><span class="crcov">${catRowCover(c)}</span><div><h2>${esc(c)}</h2><p class="muted">${catCounts(c)}</p></div></div>
    <div class="srcs" id="catm">
      <button type="button" class="src" data-m="ren"><b>Renomear</b></button>
      <button type="button" class="src" data-m="cov"><b>Trocar capa</b><small>Foto do celular, imagem das ideias ou outro desenho</small></button>
      <button type="button" class="src" data-m="mrg"><b>Juntar com…</b><small>Leva tudo para outra categoria</small></button>
      <button type="button" class="src del" data-m="del"><b>Apagar</b><small>O que estiver nela fica em Sem categoria</small></button>
    </div><div class="actions end"><button type="button" class="btn ghost" data-close>Fechar</button></div></div>`);
  $('#catm').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; dlg.close(); ({ ren: catRename, cov: catCoverDialog, mrg: catMergeDialog, del: catDelete })[b.dataset.m](c); };
}
function nameDialog(title, val, ok, done) {
  openDlg(`<form class="dform"><h2>${title}</h2><label class="f">Nome<input name="n" value="${esc(val)}" required autocomplete="off" placeholder="Ex.: Toucas"></label>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">${ok}</button></div></form>`, fd => done(String(fd.get('n') || '').trim()));
  const i = $('input', dlg); i.focus(); i.select();
}
function catNewDialog() {
  nameDialog('Nova categoria', '', 'Criar', async n => {
    if (!n) return false;
    if (getCats().some(x => catKey(x) === catKey(n))) { toast('Essa categoria já existe'); return false; }
    await catDo(`Categoria “${n}” criada`, () => saveCats([...getCats(), n]));
  });
}
function catRename(c) {
  nameDialog('Renomear', c, 'Renomear', async n => {
    if (!n || n === c) return;
    const hit = getCats().find(x => x !== c && catKey(x) === catKey(n));
    if (hit) return catMerge(c, hit);
    await catDo(`Agora se chama “${n}”`, async () => { const list = getCats().map(x => x === c ? n : x); await moveCat(c, n); await moveCover(c, n); await saveCats(list); forgetView(c); });
  });
}
const catMerge = (from, to) => catDo(`“${from}” foi juntada com “${to}”`, async () => { await moveCat(from, to); await moveCover(from, to); await saveCats(getCats().filter(x => x !== from)); forgetView(from); });
function catMergeDialog(c) {
  const others = getCats().filter(x => x !== c);
  if (!others.length) return toast('Não há outra categoria para juntar');
  openDlg(`<div class="dform"><h2>Juntar “${esc(c)}” com…</h2><p class="muted">Tudo o que está em “${esc(c)}” vai para a categoria escolhida, e “${esc(c)}” deixa de existir.</p>
    <div class="clist pick" id="catmto">${others.map(x => `<button type="button" class="crbody" data-to="${esc(x)}"><span class="crcov">${catRowCover(x)}</span><span class="crt"><b>${esc(x)}</b><small>${catCounts(x)}</small></span></button>`).join('')}</div>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button></div></div>`);
  $('#catmto').onclick = e => { const b = e.target.closest('[data-to]'); if (!b) return; dlg.close(); catMerge(c, b.dataset.to); };
}
const catDelete = c => catDo(`“${c}” apagada`, async () => { await moveCat(c, ''); await moveCover(c, null); await saveCats(getCats().filter(x => x !== c)); forgetView(c); });
function catCoverDialog(c) {
  const cur = coverMap()[catKey(c)], auto = illusSvg(c).match(/data-illus="(\w+)"/)[1];
  const ideas = S.insp.filter(inspImg).sort((a, b) => (inCat(b, c) - inCat(a, c)) || b.createdAt - a.createdAt).slice(0, 60);
  openDlg(`<div class="dform"><h2>Capa de “${esc(c)}”</h2>
    <label class="btn upl">Foto do celular<input type="file" accept="image/*" id="ccfile"></label>
    <h3>Desenhos</h3><div class="ccgrid">${ILLUS_KEYS.map(key => `<button type="button" class="ccopt" data-ill="${key}" aria-pressed="${cur ? cur.kind === 'illus' && cur.key === key : key === auto}" title="${ILLUS_NAMES[key]}" aria-label="Desenho: ${ILLUS_NAMES[key]}">${illusSvg(key)}</button>`).join('')}</div>
    ${ideas.length ? `<h3>Das minhas ideias</h3><div class="ccgrid">${ideas.map(i => `<button type="button" class="ccopt" data-insp="${i.id}" aria-pressed="${cur?.kind === 'insp' && cur.id === i.id}" aria-label="${esc(i.title || 'Ideia')}"><img src="${esc(inspImg(i))}" alt="" loading="lazy" referrerpolicy="no-referrer"></button>`).join('')}</div>` : ''}
    <div class="actions end">${cur ? '<button type="button" class="btn small ghost" id="ccauto">Voltar à capa automática</button>' : ''}<button type="button" class="btn ghost" data-close>Fechar</button></div></div>`);
  const set = v => { dlg.close(); return catDo('Capa trocada', () => { const m = { ...coverMap() }; if (v) m[catKey(c)] = v; else delete m[catKey(c)]; return saveCovers(m); }); };
  $('#ccfile', dlg).onchange = async e => { const f = e.target.files[0]; if (f) set({ kind: 'img', blob: await shrink(f, 800) }); };
  $$('[data-ill]', dlg).forEach(b => b.onclick = () => set({ kind: 'illus', key: b.dataset.ill }));
  $$('[data-insp]', dlg).forEach(b => b.onclick = () => set({ kind: 'insp', id: b.dataset.insp }));
  const ra = $('#ccauto', dlg); if (ra) ra.onclick = () => set(null);
}
/* ---------- etiquetas: organizar (renomear, juntar, apagar) e mudar em massa ---------- */
let tagFrom = 'insp';
const normTag = t => String(t || '').trim().toLowerCase();
function allTags() {
  const m = new Map();
  for (const k of ['insp', 'recipes']) for (const i of S[k]) for (const t of i.tags || []) { const e = m.get(t) || { insp: 0, recipes: 0 }; e[k]++; m.set(t, e); }
  return [...m].sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
}
const tagCounts = e => [e.insp && `${e.insp} ${e.insp === 1 ? 'ideia' : 'ideias'}`, e.recipes && `${e.recipes} ${e.recipes === 1 ? 'receita' : 'receitas'}`].filter(Boolean).join(' · ');
function vTags() {
  const tags = allTags();
  return `<header class="ihead band"><div class="ih"><h1>Etiquetas</h1><p>Valem para ideias e receitas. Toque numa etiqueta para corrigir o nome, juntar com outra ou apagar.</p>
    <p>Para mudar as etiquetas de várias de uma vez, use <b>Selecionar</b> na lista e depois <b>Etiquetas…</b></p></div>${mandalaSvg('spin')}</header>
  <section class="band"><div class="cathead"><button class="chip" data-act="tagback">‹ ${tagFrom === 'recipes' ? 'Receitas' : 'Ideias'}</button></div>
    ${tags.length ? `<input type="search" class="search" id="tagq" placeholder="Buscar etiqueta" aria-label="Buscar etiqueta" style="margin-top:12px">
    <div class="clist" id="taglist">${tags.map(([t, e]) => `<button class="crbody trow" data-act="tagmenu" data-t="${esc(t)}"><span class="tag">${esc(t)}</span><small>${tagCounts(e)}</small></button>`).join('')}</div>`
    : '<p class="muted">Nenhuma etiqueta ainda. Elas aparecem aqui quando você coloca etiquetas nas ideias ou receitas.</p>'}
  </section>`;
}
function tagSnap() { return ['insp', 'recipes'].flatMap(k => S[k].map(i => [k, i.id, [...(i.tags || [])]])); }
async function tagUndo(sn) {
  for (const [k, id, tags] of sn) { const i = S[k].find(x => x.id === id); if (i && (i.tags || []).join('\n') !== tags.join('\n')) await save(k, { ...i, tags }); }
  toast('Desfeito'); render();
}
async function tagDo(msg, fn) { const sn = tagSnap(); await fn(); render(); toastUndo(msg, () => tagUndo(sn)); }
// troca a etiqueta "from" por "to" (vazio = apaga) em tudo
async function replaceTag(from, to) {
  for (const k of ['insp', 'recipes']) for (const i of S[k].filter(x => (x.tags || []).includes(from))) {
    const tags = [];
    for (const t of i.tags) { const n = t === from ? to : t; if (n && !tags.includes(n)) tags.push(n); }
    await save(k, { ...i, tags });
  }
  for (const V of Object.values(VS)) if (V.tag === from) V.tag = to || '';
}
function tagMenu(t) {
  const e = allTags().find(([x]) => x === t)?.[1]; if (!e) return;
  openDlg(`<div class="dform"><h2><span class="tag big">${esc(t)}</span></h2><p class="muted">${tagCounts(e)}</p>
    <div class="srcs" id="tagm">
      <button type="button" class="src" data-m="ren"><b>Corrigir o nome</b><small>Muda em todas as ideias e receitas</small></button>
      <button type="button" class="src" data-m="mrg"><b>Juntar com…</b><small>Troca por outra etiqueta que já existe</small></button>
      <button type="button" class="src del" data-m="del"><b>Apagar</b><small>Tira a etiqueta de tudo (as ideias e receitas continuam)</small></button>
    </div><div class="actions end"><button type="button" class="btn ghost" data-close>Fechar</button></div></div>`);
  $('#tagm').onclick = ev => { const b = ev.target.closest('[data-m]'); if (!b) return; dlg.close(); ({ ren: tagRename, mrg: tagMergeDialog, del: tagDelete })[b.dataset.m](t); };
}
function tagRename(t) {
  openDlg(`<form class="dform"><h2>Corrigir etiqueta</h2><label class="f">Nome<input name="n" value="${esc(t)}" required autocomplete="off"></label>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`, async fd => {
    const n = normTag(fd.get('n')).replace(/,/g, ' ').trim(); if (!n || n === t) return;
    const exists = allTags().some(([x]) => x === n);
    await tagDo(exists ? `“${t}” foi juntada com “${n}”` : `Agora é “${n}”`, () => replaceTag(t, n));
  });
  const i = $('input', dlg); i.focus(); i.select();
}
function tagMergeDialog(t) {
  const others = allTags().filter(([x]) => x !== t);
  if (!others.length) return toast('Não há outra etiqueta para juntar');
  openDlg(`<div class="dform"><h2>Juntar <span class="tag big">${esc(t)}</span> com…</h2><p class="muted">Onde estiver “${esc(t)}”, fica a etiqueta escolhida.</p>
    <div class="clist pick" id="tagmto">${others.map(([x, e]) => `<button type="button" class="crbody trow" data-to="${esc(x)}"><span class="tag">${esc(x)}</span><small>${tagCounts(e)}</small></button>`).join('')}</div>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button></div></div>`);
  $('#tagmto').onclick = ev => { const b = ev.target.closest('[data-to]'); if (!b) return; dlg.close(); tagDo(`“${t}” foi juntada com “${b.dataset.to}”`, () => replaceTag(t, b.dataset.to)); };
}
const tagDelete = t => tagDo(`Etiqueta “${t}” apagada`, () => replaceTag(t, ''));
// em massa: para as selecionadas, cada etiqueta fica ligada (todas têm), parcial (algumas têm) ou desligada
function bulkTagsDialog(k) {
  const V = VS[k], items = [...V.sel].map(id => S[k].find(x => x.id === id)).filter(Boolean); if (!items.length) return;
  const st = new Map();
  for (const [t] of allTags()) { const n = items.filter(i => (i.tags || []).includes(t)).length; st.set(t, n === items.length ? 'on' : n ? 'some' : 'off'); }
  const orig = new Map(st);
  const chips = () => [...st].map(([t, s]) => `<button type="button" class="chip btag ${s}" data-bt="${esc(t)}" aria-pressed="${s === 'on' ? 'true' : s === 'some' ? 'mixed' : 'false'}">${s === 'on' ? '✓ ' : s === 'some' ? '– ' : '+ '}${esc(t)}</button>`).join('');
  openDlg(`<form class="dform" id="btform"><h2>Etiquetas de ${items.length} ${items.length === 1 ? COL[k].one : COL[k].many}</h2>
    <p class="muted">Toque para pôr ou tirar. <b>✓</b> todas têm · <b>–</b> só algumas têm.</p>
    <div class="chips wrap" id="btchips">${chips() || '<span class="muted">Nenhuma etiqueta ainda.</span>'}</div>
    <label class="f">Nova etiqueta<span class="crow"><input id="btnew" placeholder="Ex.: presente" autocomplete="off" style="flex:1"><button type="button" class="btn small" id="btadd">Adicionar</button></span></label>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Aplicar</button></div></form>`, async () => {
    const add = [...st].filter(([t, s]) => s === 'on' && orig.get(t) !== 'on').map(([t]) => t);
    const del = [...st].filter(([t, s]) => s === 'off' && orig.get(t) !== 'off').map(([t]) => t);
    if (!add.length && !del.length) return;
    await tagDo(`Etiquetas atualizadas em ${items.length} ${items.length === 1 ? COL[k].one : COL[k].many}`, async () => {
      for (const i0 of items) {
        const i = S[k].find(x => x.id === i0.id); if (!i) continue;
        const tags = (i.tags || []).filter(t => !del.includes(t)); for (const t of add) if (!tags.includes(t)) tags.push(t);
        if (tags.join('\n') !== (i.tags || []).join('\n')) await save(k, { ...i, tags });
      }
      V.sel = null;
    });
  });
  const box = $('#btchips');
  // tocar: ligada → desligada; desligada ou parcial → ligada
  box.onclick = ev => { const b = ev.target.closest('[data-bt]'); if (!b) return; const t = b.dataset.bt;
    st.set(t, st.get(t) === 'on' ? 'off' : 'on');
    box.innerHTML = chips(); };
  const addNew = () => { const n = normTag($('#btnew').value).replace(/,/g, ' ').trim(); if (!n) return; st.set(n, 'on'); if (!orig.has(n)) orig.set(n, 'off'); $('#btnew').value = ''; box.innerHTML = chips(); };
  $('#btadd').onclick = addNew;
  $('#btnew').onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); addNew(); } };
}
document.addEventListener('input', e => {
  if (e.target.id !== 'tagq') return;
  const q = normTag(e.target.value);
  $$('#taglist .trow').forEach(b => b.classList.toggle('hidden', !!q && !b.dataset.t.includes(q)));
});
// várias fotos de uma vez: cada uma vira uma ideia em "Sem categoria"
async function addImages(files) {
  const imgs = files.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic)$/i.test(f.name || ''));
  if (!imgs.length) return toast('Nenhuma imagem');
  let n = 0;
  for (const f of imgs) {
    toast(`Guardando ${++n} de ${imgs.length}…`);
    const name = (f.name || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    const title = /^(img|image|imagem|screenshot|captura|photo|foto|pxl|dsc|wa)[\s\d]*|^\d[\d\s]*$/i.test(name) ? '' : name;
    await save('insp', { id: uid(), createdAt: Date.now() + n, url: '', title, note: '', tags: [], category: '', image: await shrink(f) });
  }
  const V = VS.insp; V.cat = ''; V.q = ''; V.tag = ''; V.sel = null;
  if (location.hash === '#inspiracoes') render(); else go('#inspiracoes');
  toast(imgs.length === 1 ? 'Ideia adicionada em Sem categoria' : `${imgs.length} ideias adicionadas em Sem categoria`);
}
// vídeos acrescentados na ideia depois: passam para as receitas escritas a partir dela (e cópias), sem tirar nada
async function inspVidsToRecipes(i) {
  if (!i?.videos?.length) return;
  for (const r of S.recipes.filter(r => r.fromInsp === i.id && !r.deleted)) {
    const have = new Set([r.link, ...(r.videos || [])].filter(Boolean));
    const add = [i.url, ...i.videos].filter(u => safeUrl(u) && !have.has(u));
    if (!add.length) continue;
    // o link principal da ideia é o vídeo 1: se a receita não tem link, ele entra como link
    const next = { ...r, videos: [...(r.videos || [])] };
    for (const u of add) { if (!next.link && u === i.url) next.link = u; else next.videos.push(u); }
    await save('recipes', next);
  }
}
function inspView(id) {
  const i = S.insp.find(x => x.id === id); if (!i) return;
  inspVidsToRecipes(i);
  const link = safeUrl(i.url);
  openDlg(`<div>${inspImg(i) ? `<img class="dimg" src="${esc(inspImg(i))}" alt="" referrerpolicy="no-referrer">` : ''}
    <div class="dform">${i.category ? `<span class="pill planejado">${esc(i.category)}</span>` : ''}<h2>${esc(i.title || 'Sem título')}</h2>
    ${i.tags?.length ? `<div class="tags">${i.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
    ${i.note ? `<p class="notes">${esc(i.note)}</p>` : ''}
    ${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Abrir link original</a>` : ''}
    ${i.videos?.length ? `<div class="actions">${i.videos.map((u, k) => safeUrl(u) ? `<a class="btn small" href="${esc(u)}" target="_blank" rel="noopener">▶ ${tr('Vídeo')} ${k + 2}</a>` : '').join('')}</div>` : ''}
    ${link && !inspImg(i) ? `<button class="btn small" data-act="ifetch" data-id="${i.id}">Buscar imagem do link</button>` : ''}
    <div class="actions"><button class="btn primary" data-act="ito-proj" data-id="${i.id}">Começar projeto com esta ideia</button>
      ${(() => { const had = S.recipes.find(r => r.fromInsp === i.id && !r.deleted), yt = writer.ytId(i.url || ''); return had ? `<a class="btn" href="#escrever-${had.id}" data-close data-fromidea>📝 Abrir a receita escrita</a>` : `<button class="btn" data-act="ito-rec" data-id="${i.id}">📝 ${yt ? 'Escrever receita do vídeo' : 'Escrever receita desta ideia'}</button>`; })()}
      <button class="btn small" data-act="iedit" data-id="${i.id}">Editar</button>
      <button class="btn small danger" data-act="idel" data-id="${i.id}">Excluir</button>
      <button class="btn small ghost" data-close>Fechar</button></div></div></div>`);
}
const guessSource = u => /pin\.it|pinterest/i.test(u) ? 'Pinterest' : /youtu/i.test(u) ? 'YouTube' : /instagram/i.test(u) ? 'Instagram' : /ravelry/i.test(u) ? 'Ravelry' : u ? 'Site ou blog' : '';

/* ---------- receitas (PDF) ---------- */
// link curto para mostrar: só o site (o link inteiro continua no toque)
const linkLabel = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]; } };
const recipe = id => id ? S.recipes.find(r => r.id === id) : null;
const pdfTitle = n => (n || 'Receita').replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Receita';
const fmtSize = b => b > 1e6 ? `${(b / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`;
const recipeChip = (r, p) => `<a class="rchip" href="${r.written && !recipeParts(r).length ? (p ? `#seguir-${r.id}-${p.id}` : `#rec-${r.id}`) : `#ler-${r.id}${p ? '-' + p.id : ''}`}">${r.thumb ? `<img src="${imgUrl(r, 'thumb')}" alt="">` : '<span class="rph"></span>'}<span><b>${esc(r.title || 'Receita')}</b><small>${p ? 'Ler com o contador' : 'Ler receita'}</small></span></a>`;
// nomes de arquivo que não dizem nada (aí vale mais o título gravado dentro do PDF)
const genericName = n => /^(document|documento|download|arquivo|file|scan|scanned|digitaliza\S*|untitled|sem t[ií]tulo|img|image|screenshot|captura\S*|pdf|receita|pattern|samsung notes?|notes?|nota)?[\s_\-.()\d]*$/i.test(n) || /^[a-f0-9\-]{12,}$/i.test(n);
// o que o PDF traz e ainda não está na receita
function pdfFill(r, m) {
  const d = {};
  if (m.title && m.title !== r.title) d.title = m.title;
  if (m.author && !r.author) d.author = m.author;
  if (m.link && !r.link) { d.link = m.link; if (!r.source) d.source = guessSource(m.link); }
  const tags = (m.keywords || []).filter(t => !(r.tags || []).includes(t)); if (tags.length) d.tags = tags;
  if (m.subject && !(r.note || '').includes(m.subject)) d.note = m.subject;
  return d;
}
async function addPdfs(files, opts = {}) {
  const added = [];
  for (const f of files) {
    if (!(f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''))) { toast(`${f.name || 'Arquivo'} não é PDF`); continue; }
    toast(`Lendo ${f.name || 'PDF'}…`);
    let info;
    try { info = await pdfInfo(f); } catch (e) { toast(`Não consegui abrir ${f.name || 'o PDF'}: ${/password/i.test(e.name + e.message) ? 'ele tem senha' : 'arquivo com problema'}`); continue; }
    const V = VS.recipes;
    const m = info.meta || {}, fileT = pdfTitle(f.name), link = opts.link || m.link || '';
    const r = { id: uid(), createdAt: Date.now(), title: opts.title || (genericName(fileT) && m.title ? m.title : fileT), author: m.author || '', source: opts.source || (link ? guessSource(link) : ''), link,
      category: opts.category ?? '', tags: m.keywords || [], note: m.subject || '', pdfMeta: m, parts: [{ id: 'p0', name: f.name || 'receita.pdf', pdf: new Blob([f], { type: 'application/pdf' }), size: f.size, pages: info.pages }], pages: info.pages, thumb: info.thumb };
    await save('recipes', r); added.push(r);
  }
  navigator.storage?.persist?.().catch(() => {});
  return added;
}
// partes: helpers
const partLabel = (pt, k) => pdfTitle(pt.name || `Parte ${k + 1}`);
const partsSize = r => recipeParts(r).reduce((a, pt) => a + (pt.size || 0), 0);
function withParts(r, parts) {
  const n = { ...r, parts }; delete n.pdf; delete n.pdfName; delete n.size;
  if (parts.every(pt => pt.pages)) n.pages = parts.reduce((a, pt) => a + pt.pages, 0);
  return n;
}
async function addParts(rid, files) {
  let r = recipe(rid); if (!r) return;
  const parts = [...recipeParts(r)]; let n = 0;
  for (const f of files) {
    if (!(f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''))) { toast(`${f.name || 'Arquivo'} não é PDF`); continue; }
    let info; try { info = await pdfInfo(f); } catch { toast(`Não consegui abrir ${f.name || 'o PDF'}`); continue; }
    parts.push({ id: 'p' + uid(), name: f.name || 'parte.pdf', pdf: new Blob([f], { type: 'application/pdf' }), size: f.size, pages: info.pages }); n++;
    if (!r.thumb) r = { ...r, thumb: info.thumb };
  }
  if (!n) return;
  await save('recipes', withParts(recipe(rid) ? { ...recipe(rid), thumb: recipe(rid).thumb || r.thumb } : r, parts));
  toast(n === 1 ? 'Parte adicionada' : `${n} partes adicionadas`); render();
}
// ordem "natural": Parte 2 antes de Parte 10
const natCmp = (a, b) => a.localeCompare(b, 'pt-BR', { numeric: true, sensitivity: 'base' });
function joinDialog(ids) {
  let order = ids.map(recipe).filter(Boolean).sort((a, b) => natCmp(a.title || '', b.title || ''));
  const prefix = (() => { const t = order.map(r => r.title || ''); let p = t[0] || ''; for (const x of t) while (p && !x.startsWith(p)) p = p.slice(0, -1); return p.replace(/[\s\-–—:·,(]*(parte|part|pt\.?|cap[ií]tulo|semana|week|dia|day)?\s*\d*\s*$/i, '').trim(); })();
  const list = () => order.map((r, k) => `<div class="rpart"><span class="rpn">${k + 1}</span><b>${esc(r.title || 'Receita')}</b>
    <button type="button" class="icon-btn mini" data-jm="${k}" data-d="-1" aria-label="Subir" ${k ? '' : 'disabled'}>↑</button><button type="button" class="icon-btn mini" data-jm="${k}" data-d="1" aria-label="Descer" ${k < order.length - 1 ? '' : 'disabled'}>↓</button></div>`).join('');
  openDlg(`<form class="dform" id="joinform"><h2>Juntar numa receita</h2><p class="muted">Os ${order.length} PDFs viram as partes de uma receita só, nesta ordem. Os projetos ligados a eles passam para a receita nova.</p>
    <label class="f">Nome da receita<input name="title" id="j-title" value="${esc(prefix || order[0]?.title || '')}" required></label>
    <div class="rparts" id="j-list">${list()}</div>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Juntar</button></div></form>`,
    async fd => { await mergeRecipes(order, fd.get('title').trim()); VS.recipes.sel = null; toast('Receitas juntadas'); go(`#rec-${order[0].id}`); });
  $('#j-list').onclick = e => {
    const b = e.target.closest('[data-jm]'); if (!b) return;
    const k = +b.dataset.jm, j = k + +b.dataset.d; [order[k], order[j]] = [order[j], order[k]]; $('#j-list').innerHTML = list();
  };
}
// junta receitas numa só (a 1ª da lista fica, as outras viram partes dela)
async function mergeRecipes(order, title) {
      const keep = order[0], parts = [], tags = new Set(), notes = [];
      for (const r of order) {
        for (const pt of recipeParts(r)) {
          if (r === keep) { parts.push(pt); continue; }
          const nid = 'p' + uid(); parts.push({ ...pt, id: nid });
          sync.movePart(r.id, pt.id, keep.id, nid);
        }
        (r.tags || []).forEach(t => tags.add(t)); if (r.note && r !== keep) notes.push(r.note);
      }
      const merged = withParts({ ...keep, title: title || keep.title, tags: [...tags], category: keep.category || order.find(r => r.category)?.category || '',
        author: keep.author || order.find(r => r.author)?.author || '', link: keep.link || order.find(r => r.link)?.link || '', note: [keep.note, ...notes].filter(Boolean).join('\n\n') }, parts);
      await save('recipes', merged);
      for (const r of order.slice(1)) {
        for (const pj of S.projects.filter(x => x.recipeId === r.id)) await save('projects', { ...pj, recipeId: keep.id });
        sync.onDelete('recipes', { ...r, parts: [] }); await removeRec('recipes', r.id, { remote: true });
      }
}
// "+ Adicionar parte": de onde vem o PDF
function addPartDialog(rid) {
  const others = S.recipes.filter(r => r.id !== rid);
  openDlg(`<div class="dform"><h2>Adicionar parte</h2><p class="muted">De onde vem o PDF?</p>
    <div class="srcs">
      <label class="src upl"><input type="file" accept="application/pdf,.pdf" multiple data-addpart="${rid}"><span class="srci">📱</span><span><b>Do celular</b><small>Arquivos, Downloads, Google Drive e outros apps</small></span></label>
      ${sync.connected() ? `<button type="button" class="src" data-src="od"><span class="srci">☁️</span><span><b>Do OneDrive</b><small>Navegar pelas pastas do OneDrive</small></span></button>` : ''}
      ${others.length ? `<button type="button" class="src" data-src="app"><span class="srci">📚</span><span><b>Das minhas receitas</b><small>Uma receita que já está no app vira parte desta</small></span></button>` : ''}
    </div>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button></div></div>`);
  $$('.src input', dlg).forEach(i => i.addEventListener('change', () => setTimeout(() => dlg.close(), 0)));
  $('[data-src=od]', dlg)?.addEventListener('click', () => odImportDialog({ into: rid }));
  $('[data-src=app]', dlg)?.addEventListener('click', () => pickRecipesDialog(rid));
}
function pickRecipesDialog(rid) {
  const base = recipe(rid); if (!base) return;
  const list = S.recipes.filter(r => r.id !== rid).sort((a, b) => natCmp(a.title || '', b.title || ''));
  const picked = new Set();
  openDlg(`<div class="dform odimp"><h2>Das minhas receitas</h2><p class="muted">As receitas marcadas viram partes de <b>${esc(base.title || 'Receita')}</b>, depois das que já existem. Os projetos delas passam para esta receita.</p>
    <input type="search" class="search" id="pr-q" placeholder="Buscar receita" aria-label="Buscar receita">
    <div class="odlist" id="pr-list">${list.map(r => `<label class="odrow" data-t="${esc((r.title || '').toLowerCase())}"><input type="checkbox" data-rid="${r.id}"><span>📄</span><b>${esc(r.title || 'Receita')}</b><small>${recipeParts(r).length > 1 ? `${recipeParts(r).length} partes` : r.category ? esc(r.category) : ''}</small></label>`).join('')}</div>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button type="button" class="btn primary" id="pr-go" disabled>Adicionar</button></div></div>`);
  const go1 = $('#pr-go');
  $('#pr-list').onchange = e => { const c = e.target; if (c.checked) picked.add(c.dataset.rid); else picked.delete(c.dataset.rid); go1.disabled = !picked.size; go1.textContent = `Adicionar${picked.size ? ` (${picked.size})` : ''}`; };
  $('#pr-q').oninput = e => { const q = e.target.value.trim().toLowerCase(); $$('#pr-list .odrow').forEach(l => l.classList.toggle('hidden', !!q && !l.dataset.t.includes(q))); };
  go1.onclick = async () => {
    const order = [recipe(rid), ...list.filter(r => picked.has(r.id))]; dlg.close();
    await mergeRecipes(order, recipe(rid).title); toast(picked.size === 1 ? 'Parte adicionada' : `${picked.size} receitas viraram partes`); render();
  };
}
// lista de partes na página da receita; segurar uma parte (ou tocar em Reordenar) entra no modo de arrastar
let REORD = null; // { rid, order: [ids das partes] }
function partsCard(r) {
  const id = r.id, parts = recipeParts(r), np = parts.length;
  if (REORD?.rid === id) {
    const byId = new Map(parts.map(pt => [pt.id, pt])), order = REORD.order.filter(x => byId.has(x)).concat(parts.filter(pt => !REORD.order.includes(pt.id)).map(pt => pt.id));
    return `<div class="card reord"><div class="cardhead"><h2>Reordenar partes</h2></div><p class="hint">Arraste pela alça ☰ até a posição certa.</p>
      <div class="rparts" id="rplist">${order.map((pid, k) => `<div class="rpart drag" data-pid="${pid}"><span class="rpn">${k + 1}</span><b>${esc(partLabel(byId.get(pid), parts.indexOf(byId.get(pid))))}</b><span class="grip" aria-label="Arrastar">☰</span></div>`).join('')}</div>
      <div class="actions end"><button class="btn small ghost" data-act="rpreord-x">Cancelar</button><button class="btn small primary" data-act="rpreord-ok" data-id="${id}">Concluir</button></div></div>`;
  }
  return `<div class="card"><div class="cardhead"><h2>Partes · ${np}</h2><button class="btn small ghost" data-act="rpreord" data-id="${id}">Reordenar</button></div>
    <p class="hint">Dica: segure uma parte para reordenar arrastando.</p><div class="rparts" data-rid="${id}">${parts.map((pt, k) => `<div class="rpart" data-pid="${pt.id}"><span class="rpn">${k + 1}</span><button class="rplink" data-act="rpart" data-id="${id}" data-part="${pt.id}"><b>${esc(partLabel(pt, k))}</b>${pt.pages ? `<small>${pt.pages} ${pt.pages === 1 ? 'página' : 'páginas'} · ler</small>` : '<small>ler</small>'}</button>
      <button class="icon-btn mini" data-act="rpmove" data-id="${id}" data-k="${k}" data-d="-1" aria-label="Subir" ${k ? '' : 'disabled'}>↑</button><button class="icon-btn mini" data-act="rpmove" data-id="${id}" data-k="${k}" data-d="1" aria-label="Descer" ${k < np - 1 ? '' : 'disabled'}>↓</button>
      <button class="icon-btn mini" data-act="rpdel" data-id="${id}" data-part="${pt.id}" aria-label="Tirar esta parte">✕</button></div>`).join('')}</div></div>`;
}
// conserta partes duplicadas criadas pela versão 0.10.0/0.10.1 (mesma parte, uma cópia sem o PDF baixado)
async function fixDupParts() {
  const key = n => pdfTitle(n || '').normalize('NFC').toLowerCase().trim();
  let fixed = 0;
  for (const r of [...S.recipes]) {
    const ps = recipeParts(r); if (ps.length < 2) continue;
    const out = [];
    for (const pt of ps) {
      const twin = out.find(o => key(o.name) === key(pt.name) && (!o.pdf !== !pt.pdf));
      if (!twin) { out.push(pt); continue; }
      const keep = twin.pdf ? twin : pt, drop = keep === twin ? pt : twin;
      sync.adoptPart?.(r.id, drop.id, keep.id);
      out[out.indexOf(twin)] = keep; fixed++;
    }
    if (out.length !== ps.length) await save('recipes', withParts(r, out));
  }
  return fixed;
}
const startReorder = rid => { const r = recipe(rid); if (!r) return; REORD = { rid, order: recipeParts(r).map(pt => pt.id) }; render(); };
// segurar = modo reordenar
let lpT = null, lpXY = null, lpFired = false;
document.addEventListener('pointerdown', e => {
  const row = e.target.closest('.rparts[data-rid] .rpart'); if (!row || e.target.closest('.icon-btn')) return;
  lpFired = false; lpXY = [e.clientX, e.clientY]; clearTimeout(lpT);
  const rid = row.parentElement.dataset.rid;
  lpT = setTimeout(() => { lpFired = true; navigator.vibrate?.(25); startReorder(rid); }, 550);
});
document.addEventListener('pointermove', e => { if (lpT && lpXY && Math.hypot(e.clientX - lpXY[0], e.clientY - lpXY[1]) > 10) { clearTimeout(lpT); lpT = null; } });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, () => { clearTimeout(lpT); lpT = null; }));
document.addEventListener('click', e => { if (lpFired) { lpFired = false; e.stopPropagation(); e.preventDefault(); } }, true); // o toque longo não abre a parte
document.addEventListener('contextmenu', e => { if (e.target.closest('.rparts')) e.preventDefault(); });
// arrastar no modo reordenar
let drag = null;
document.addEventListener('pointerdown', e => {
  const grip = e.target.closest('#rplist .rpart'); if (!grip || !REORD) return;
  e.preventDefault();
  const list = $('#rplist'), row = grip;
  drag = { row, list, y0: e.clientY, id: e.pointerId };
  row.classList.add('lift'); row.setPointerCapture?.(e.pointerId);
});
document.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  e.preventDefault();
  const { row, list } = drag;
  row.style.transform = `translateY(${e.clientY - drag.y0}px)`;
  const mid = row.getBoundingClientRect().top + row.offsetHeight / 2;
  const prev = row.previousElementSibling, next = row.nextElementSibling;
  if (next && mid > next.getBoundingClientRect().top + next.offsetHeight / 2) { const h = next.offsetHeight + 6; list.insertBefore(next, row); drag.y0 += h; row.style.transform = `translateY(${e.clientY - drag.y0}px)`; }
  else if (prev && mid < prev.getBoundingClientRect().top + prev.offsetHeight / 2) { const h = prev.offsetHeight + 6; list.insertBefore(row, prev); drag.y0 -= h; row.style.transform = `translateY(${e.clientY - drag.y0}px)`; }
  $$('.rpn', list).forEach((n, k) => n.textContent = k + 1);
}, { passive: false });
['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, e => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.row.classList.remove('lift'); drag.row.style.transform = '';
  if (REORD) REORD.order = $$('#rplist .rpart').map(x => x.dataset.pid);
  drag = null;
}));
// depois de importar: sem janela; mostra a lista "Sem categoria" com as novas. Com vários PDFs, o aviso oferece juntar.
async function afterAdd(added, opts = {}) {
  if (!added.length) return;
  const V = VS.recipes; V.cat = ''; V.q = ''; V.tag = ''; V.sel = null;
  if (location.hash === '#receitas') render(); else go('#receitas');
  const msg = added.length === 1 ? `“${added[0].title || 'Receita'}” adicionada em Sem categoria` : `${added.length} receitas adicionadas em Sem categoria`;
  if (opts.ask && added.length > 1) toastAct(msg, 'Juntar como partes', () => joinDialog(added.map(r => r.id)), 10000);
  else toast(msg);
}
function vRecipe(id) {
  const r = recipe(id);
  if (!r) return `<section class="band empty"><h2>Receita não encontrada</h2><a class="btn" href="#receitas">Voltar</a></section>`;
  const projs = S.projects.filter(p => p.recipeId === id);
  const link = safeUrl(r.link);
  const parts = recipeParts(r), np = parts.length;
  const W = r.written && !np;
  if (W) setTimeout(() => $$('.wtext .wtime').forEach(a => a.addEventListener('click', e => e.stopPropagation())));
  const meta = [r.mine ? 'Criação sua' : r.author && `por ${r.author}`, r.mine && r.wstatus ? writer.situName(r.wstatus) : r.mine ? '' : r.source, np > 1 && `${np} partes`, r.pages && `${r.pages} ${r.pages === 1 ? 'página' : 'páginas'}`, partsSize(r) && fmtSize(partsSize(r))].filter(Boolean);
  return `<header class="sethead band"><h1>Receita</h1>${mandalaSvg('spin')}</header>
  <section class="band rdetail">
    <a class="chip" href="#receitas">‹ Receitas</a>
    <div class="rtop">${r.thumb ? `<a href="#ler-${id}"><img class="rthumb" src="${imgUrl(r, 'thumb')}" alt="Primeira página da receita"></a>` : W ? `<a class="rthumb ph wph" href="#escrever-${id}" style="--c:${palColor(id)}" aria-label="Escrever">${icon('escrever')}</a>` : `<div class="rthumb ph" style="--c:${palColor(id)}"></div>`}
      <div>${r.category ? `<span class="pill planejado">${esc(r.category)}</span>` : ''}<h2>${esc(r.title || 'Sem título')}</h2>
        ${meta.length ? `<p class="muted">${esc(meta.join(' · '))}</p>` : ''}
        ${r.tags?.length ? `<div class="tags">${r.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>` : ''}
        ${link ? `<p><a class="extlink" href="${esc(link)}" target="_blank" rel="noopener" title="${esc(link)}">${esc(linkLabel(link))} ↗</a></p>` : ''}
        ${parts.some(pt => !pt.pdf) ? `<p class="hint">${np > 1 ? 'Algumas partes estão' : 'O PDF está'} no OneDrive. ${np > 1 ? 'Cada parte é baixada' : 'Ele é baixado'} quando você abrir.</p>` : ''}
      </div></div>
    <div class="actions ractions">${W ? `<a class="btn${writer.hasText(r) ? '' : ' primary'}" href="#escrever-${id}">${icon('escrever')}<span>${writer.hasText(r) ? 'Editar o texto' : 'Começar a escrever'}</span></a>` : `<a class="btn primary" href="#ler-${id}">Ler receita</a>`}<button class="btn${W && writer.hasText(r) ? ' primary' : ''}" data-act="rproj" data-id="${id}">Começar projeto com esta receita</button>${W ? '' : `<button class="btn" data-act="pdfconv" data-id="${id}">✨ ${esc(tr('Converter em receita escrita'))}</button>`}</div>
    ${!W && S.recipes.some(x => x.srcPdf === id && !x.deleted) ? `<p class="hint">${esc(tr('Já existe uma versão escrita desta receita:'))} ${S.recipes.filter(x => x.srcPdf === id && !x.deleted).map(x => `<a href="#rec-${x.id}">${esc(x.title)}</a>`).join(', ')}</p>` : ''}
    ${W && writer.hasText(r) ? '<p class="hint">Para seguir a receita carreira por carreira, com o contador, comece um projeto com ela.</p>' : ''}
    ${np > 1 ? partsCard(r) : ''}
    ${W ? stock.recipeCard(r) : ''}
    ${projs.length ? `<div class="card"><h2>Projetos com esta receita</h2>${projs.map(p => `<div class="rprow"><a href="#p-${p.id}">${esc(p.name)}</a><span class="pill ${p.status}">${STATUS[p.status] || ''}</span>${W ? `<a class="btn small" href="#seguir-${id}-${p.id}">Seguir no projeto</a>` : `<a class="btn small" href="#ler-${id}-${p.id}">Ler com o contador</a>`}</div>`).join('')}</div>` : ''}
    ${W && writer.hasText(r) ? `<div class="card wcard" data-id="${id}"><div class="sechead"><h2>Visualização</h2><span class="wctools">${filet.hasFilet(r) ? `<button class="chip small" data-act="filcheck" data-id="${id}">🔍 ${esc(tr('Conferir filé'))}</button>` : ''}<button class="chip small" data-act="wchart" data-id="${id}">◎ Gráfico</button><button class="chip small" data-act="wlook">Aparência</button><button class="chip small" data-act="wexport" data-id="${id}">Exportar</button><a class="chip small" href="#escrever-${id}">✎ Editar</a></span></div>${writer.textHtml(r)}<p class="hint wtap">Toque no texto para editar.</p></div>` : ''}
    ${W ? writer.photosCard(r) : ''}
    ${W ? writer.testsCard(r) : ''}
    ${r.note ? `<div class="card"><h2>Notas</h2><p class="notes">${esc(r.note)}</p></div>` : ''}
    ${marksCard(r)}
    <div class="actions"><button class="btn small" data-act="redit" data-id="${id}">${W ? 'Editar nome e crédito' : 'Editar'}</button>${W ? '' : `<button class="btn small" data-act="raddpart" data-id="${id}">+ Adicionar parte</button>`}<button class="btn small" data-act="rdup" data-id="${id}">⧉ Duplicar</button><button class="btn small danger" data-act="rdel" data-id="${id}">Excluir</button></div>
  </section>`;
}
// capa: a primeira página do PDF é o padrão; a pessoa pode pôr uma imagem e depois voltar ao PDF
async function coverFrom(fd, cur) {
  const f = fd.get('cover');
  if (f && f.size) return { thumb: await shrink(f, 700), coverCustom: true, coverPhoto: null, pdfThumb: cur.coverCustom ? cur.pdfThumb : cur.thumb || null };
  if (fd.get('pdfcover') && cur.coverCustom) {
    let thumb = cur.pdfThumb || null;
    const pdf = recipeParts(cur)[0]?.pdf;
    if (!thumb && pdf) thumb = (await pdfInfo(pdf).catch(() => ({}))).thumb || null;
    return { thumb, coverCustom: false, coverPhoto: null, pdfThumb: null };
  }
  return {};
}
function recipeForm(r, fresh = false) {
  openDlg(`<form class="dform" id="rform"><h2>${fresh ? 'Receita adicionada' : 'Editar receita'}</h2>${fresh ? '<p class="muted">Complete o que quiser agora ou depois.</p>' : ''}
    <label class="f">Nome<input name="title" id="r-title" value="${esc(r.title)}" required></label><div id="r-titlesug"></div>
    <label class="f">Categoria<select name="category" id="r-cat">${catOptions(r.category || '')}</select></label>
    <label class="f hidden" id="r-newcat-l">Nome da nova categoria<input id="i-newcat" placeholder="Ex.: Toucas"></label>
    <label class="f">Etiquetas<input name="tags" id="r-tags" value="${esc((r.tags || []).join(', '))}" placeholder="iniciante, gráfico, presente"><span class="tagsug" id="r-tagsug"></span></label>
    <div class="row2"><label class="f">Autoria<input name="author" id="r-author" value="${esc(r.author)}" placeholder="Quem criou a receita"></label>
    <label class="f">Origem<select name="source" id="r-source"><option value="">—</option>${SOURCES.map(x => `<option ${x === r.source ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
    <label class="f">Link<input type="url" name="link" id="r-link" value="${esc(r.link)}" placeholder="https://"></label>
    ${r.written || r.videos?.length ? vidsField(r.videos, 'r-videos') : ''}
    ${r.written ? writer.formFields(r) : ''}
    <label class="f">Notas<textarea name="note" id="r-note" placeholder="Tamanho, alterações, onde comprou…">${esc(r.note)}</textarea></label>
    <div class="f rcover"><span>Capa</span><div class="rcrow"><span class="rcprev" id="r-cprev">${r.thumb ? `<img src="${imgUrl(r, 'thumb')}" alt="">` : ''}</span>
      <div class="rcbtns"><label class="btn small upl">${r.coverCustom ? 'Trocar imagem' : 'Usar uma imagem'}<input type="file" accept="image/*" name="cover" id="r-cover"></label>
      ${r.coverCustom ? '<label class="ck"><input type="checkbox" name="pdfcover"> Voltar para a primeira página do PDF</label>' : r.written && !recipeParts(r).length ? '<small class="muted">Sem imagem, a capa usa uma cor.</small>' : '<small class="muted">Padrão: a primeira página do PDF.</small>'}</div></div></div>
    <div class="pdfmeta" id="r-pdfmeta">${!fresh && (recipeParts(r).length || r.pdfMeta) ? '<button type="button" class="btn small ghost" id="r-readmeta">Buscar dados no PDF</button>' : ''}</div>
    <div class="actions end"><button type="button" class="btn ghost" data-close>${fresh ? 'Depois' : 'Cancelar'}</button><button class="btn primary">Salvar</button></div></form>`,
    async fd => {
      if (newCatMissing(fd)) return false;
      const cur = recipe(r.id) || r, wr = cur.written ? writer.readForm(fd) : {};
      let category = await pickedCategory(fd);
      if (!category && wr.mine && !cur.mine) category = MINE_CAT; // virou criação sua e não tinha categoria
      await save('recipes', { ...cur, title: fd.get('title').trim() || cur.title, category, tags: fd.get('tags').split(',').map(t => t.trim().toLowerCase()).filter(Boolean),
        author: fd.get('author').trim(), source: fd.get('source'), link: fd.get('link').trim(), note: fd.get('note').trim(), ...(fd.has('videos') ? { videos: vidLines(fd.get('videos')) } : {}), ...wr, ...await coverFrom(fd, cur) });
      toast('Receita salva'); render();
    });
  tagSuggest($('#r-tags'), $('#r-tagsug'), S.recipes);
  $('#r-cover').onchange = e => { const f = e.target.files[0]; if (f) $('#r-cprev').innerHTML = `<img src="${URL.createObjectURL(f)}" alt="">`; };
  // dados gravados dentro do PDF: completa o que está vazio e sugere o título
  const box = $('#r-pdfmeta');
  const offer = (m, fill) => {
    const cur = { title: $('#r-title').value.trim(), author: $('#r-author').value.trim(), link: $('#r-link').value.trim(), source: $('#r-source').value,
      tags: $('#r-tags').value.split(',').map(t => t.trim().toLowerCase()).filter(Boolean), note: $('#r-note').value.trim() };
    const d = pdfFill(cur, m), got = [];
    if (fill) {
      if (d.author) { $('#r-author').value = d.author; got.push('autoria'); }
      if (d.link) { $('#r-link').value = d.link; got.push('link'); if (d.source) $('#r-source').value = d.source; }
      if (d.tags) { $('#r-tags').value = [...cur.tags, ...d.tags].join(', '); $('#r-tags').dispatchEvent(new Event('input')); got.push('etiquetas'); }
      if (d.note) { $('#r-note').value = [cur.note, d.note].filter(Boolean).join('\n\n'); got.push('notas'); }
    }
    $('#r-titlesug').innerHTML = d.title ? `<p class="hint">Título gravado no PDF: <b>${esc(d.title)}</b> <button type="button" class="chip mini-chip" id="r-usetitle">Usar este</button></p>` : '';
    box.innerHTML = (fill ? `<p class="hint">${got.length ? 'Preenchido com os dados do PDF: ' + got.join(', ') + '.' : d.title ? '' : 'O PDF não traz outros dados além dos que já estão aqui.'}</p>` : '');
    $('#r-usetitle')?.addEventListener('click', () => { $('#r-title').value = d.title; $('#r-titlesug').innerHTML = ''; });
  };
  if (fresh && r.pdfMeta) offer(r.pdfMeta, false);
  $('#r-readmeta')?.addEventListener('click', async e => {
    e.target.disabled = true; e.target.textContent = 'Lendo o PDF…';
    let m = (recipe(r.id) || r).pdfMeta;
    try {
      if (!m) {
        const first = recipeParts(recipe(r.id) || r)[0];
        const blob = first?.pdf || (first && sync.connected() ? await sync.fetchRecipePdf(r.id, first.id) : null);
        if (!blob) throw new Error('o PDF ainda não foi baixado');
        m = (await pdfInfo(blob)).meta;
        const cur = recipe(r.id); if (cur) save('recipes', { ...cur, pdfMeta: m }, { keepTime: true, remote: true });
      }
      offer(m, true);
    } catch (err) { box.innerHTML = `<p class="hint">Não consegui ler o PDF: ${esc(err.message)}</p>`; }
  });
  wireNewCat($('#r-cat'), $('#r-newcat-l'));
}

/* ---------- leitor ---------- */
let RD = null; // leitor aberto: { rid, pid, key, part, inst, wakeBefore }
let RD_PART = null; // parte pedida na página da receita ("Ler")
let RD_GOTO = null; // abrir numa marcação: { part, page, y }
let TOOL = null, MK_COLOR = 'amarelo', PEN_COLOR = 'preto'; // ferramenta do leitor: null, 'mark', 'pen' ou 'erase'
const MK_COLORS = [['amarelo', 'Amarelo'], ['verde', 'Verde'], ['rosa', 'Rosa'], ['azul', 'Azul'], ['laranja', 'Laranja']];
const PEN_COLORS = [['preto', 'Preto', '#222'], ['azul', 'Azul', '#1f5fd0'], ['vermelho', 'Vermelho', '#d62828'], ['verde', 'Verde', '#1d8a3a'], ['rosa', 'Rosa', '#d6336c']];
const ICO = {
  mark: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>',
  pen: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',
  erase: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>',
};
// marcações e anotações ficam guardadas por receita (e por parte), iguais para todos os projetos
// ficam dentro da receita (r.marks, por parte), então vão junto para o OneDrive/Obsidian e para o backup
const mkKey = rid => 'mk:' + rid; // formato antigo (0.14), guardado à parte neste aparelho
// aberta pelo projeto, a receita usa as marcações do projeto (p.marks): começam como cópia das da receita e não mexem nela
const marksOwner = (rid, pid) => { const p = pid ? proj(pid) : null; return p && p.recipeId === rid ? p : null; };
const marksOf = (rid, partId, pid) => { const p = marksOwner(rid, pid); return (p?.marks ? p.marks[partId] : recipe(rid)?.marks?.[partId]) || []; };
async function saveMarks(rid, partId, list, pid) {
  const p = marksOwner(rid, pid);
  if (p) {
    const marks = { ...(p.marks || recipe(rid)?.marks || {}), [partId]: list };
    if (!list.length) delete marks[partId];
    return save('projects', { ...proj(p.id), marks });
  }
  const r = recipe(rid); if (!r) return;
  const marks = { ...(r.marks || {}), [partId]: list };
  if (!list.length) delete marks[partId];
  await save('recipes', { ...r, marks });
}
async function migrateMarks() {
  for (const m of Object.values(S.meta)) {
    if (!m?.id?.startsWith?.('mk:')) continue;
    const r = recipe(m.id.slice(3));
    if (r) await save('recipes', { ...r, marks: { ...(m.parts || {}), ...(r.marks || {}) } });
    await delMeta(m.id);
  }
}
const mkBar = () => {
  const tl = (t, n) => `<button class="tl" data-act="mktool" data-v="${t}" aria-pressed="${TOOL === t}">${ICO[t]}${n}</button>`;
  const cols = TOOL === 'mark' ? MK_COLORS.map(([v, n]) => `<button class="sw mk-${v}" data-act="mkcolor" data-v="${v}" aria-pressed="${MK_COLOR === v}" aria-label="${n}"></button>`).join('')
    : TOOL === 'pen' ? PEN_COLORS.map(([v, n, c]) => `<button class="sw pen-dot" style="--pc:${c}" data-act="mkcolor" data-v="${v}" aria-pressed="${PEN_COLOR === v}" aria-label="${n}"></button>`).join('') : '';
  const hint = ({ mark: 'Passe o dedo sobre a linha para marcar. Toque numa marcação para escrever uma anotação.', pen: 'Escreva ou desenhe com o dedo. Dois dedos: zoom.', erase: 'Toque ou passe o dedo sobre uma marcação ou desenho para apagar.' }[TOOL] || '') + (TOOL ? ' ' + (RD && marksOwner(RD.rid, RD.pidArg) ? tr('Fica só neste projeto; a receita original não muda.') : tr('Fica na receita original.')) : '');
  return `<div class="mkbar" id="mkbar"><span class="tools">${tl('mark', 'Marcar')}${tl('pen', 'Lápis')}${tl('erase', 'Borracha')}</span>${cols}<small class="bhint">${hint} Para rolar a página, feche no botão do topo.</small></div>`;
};
// a posição, o zoom e a régua ficam guardados por projeto (e por parte): dois projetos com a mesma receita não se misturam
const readerProject = (rid, pid) => proj(pid) || S.projects.filter(p => p.recipeId === rid && p.status !== 'finalizado').sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0] || null;
const rdKey = (rid, p) => p ? `rd:${rid}:${p.id}` : `rd:${rid}`;
function rdState(rid, p) {
  let st = S.meta[rdKey(rid, p)]?.st;
  if (!st && p && S.meta['rd:' + rid]?.st && !S.meta['rd:' + rid].st.pos) st = S.meta['rd:' + rid].st; // posição salva antes da 0.10
  if (st && !st.pos) return { part: recipeParts(recipe(rid))[0]?.id, pos: { [recipeParts(recipe(rid))[0]?.id]: st } }; // formato antigo
  return st || { part: null, pos: {} };
}
function vReader(rid, pid) {
  const r = recipe(rid);
  if (r && r.written && !recipeParts(r).length) { setTimeout(() => location.replace(pid ? `#seguir-${rid}-${pid}` : `#rec-${rid}`)); return ''; }
  if (!r) return `<section class="band empty"><h2>Receita não encontrada</h2><a class="btn" href="#receitas">Voltar</a></section>`;
  const p = readerProject(rid, pid), parts = recipeParts(r), st = rdState(rid, p);
  const cur = parts.find(pt => pt.id === (RD_PART || st.part)) || parts[0];
  return `<div class="reader${prefs().rdDark ? ' rddark' : ''}${rulerDim() ? '' : ' nodim'}" style="${readerStyle()}">
    <div class="rbar"><a class="icon-btn" href="${p && pid ? `#p-${p.id}-contador` : `#rec-${rid}`}" aria-label="Fechar a receita">‹</a><b class="rtitle">${esc(r.title || 'Receita')}</b>
      <button class="icon-btn" data-act="rzoom" data-f="0.8" aria-label="Diminuir">−</button><button class="icon-btn" data-act="rzoom" data-f="1.25" aria-label="Aumentar">+</button>
      <button class="icon-btn" data-act="rdark" aria-pressed="${!!prefs().rdDark}" aria-label="Leitura no escuro">◐</button>
      <button class="icon-btn" data-act="rmark" aria-pressed="${!!TOOL}" aria-label="Marcar, lápis e borracha"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg></button>
      <button class="btn small rtog" data-act="rruler" aria-pressed="${!!st.pos?.[cur?.id]?.ruler?.on}">Régua</button></div>
    ${TOOL ? mkBar() : ''}
    ${parts.length > 1 ? `<div class="rpbar"><select id="rdpart" aria-label="Parte da receita">${parts.map((pt, k) => `<option value="${pt.id}" ${pt === cur ? 'selected' : ''}>Parte ${k + 1} de ${parts.length} · ${esc(partLabel(pt, k))}</option>`).join('')}</select></div>` : ''}
    <div class="rdroot" id="rdroot"><p class="rdmsg">${cur?.pdf ? 'Abrindo a receita…' : 'Baixando a receita do OneDrive…'}</p></div>
    <button class="btn primary rdnext hidden" id="rdnext" data-act="rnext">Próxima parte ›</button>
    <div class="rcount" id="rcount">${readerBar(r, p)}</div></div>`;
}
function setReaderTool(t) {
  TOOL = t || null;
  $('[data-act=rmark]')?.setAttribute('aria-pressed', !!TOOL);
  const bar = $('#mkbar');
  if (TOOL) { if (bar) bar.outerHTML = mkBar(); else $('.rbar')?.insertAdjacentHTML('afterend', mkBar()); } else bar?.remove();
  RD?.inst?.setTool(TOOL, TOOL === 'pen' ? PEN_COLOR : MK_COLOR);
}
function marksCard(r, p) {
  if (p && !p.marks) return ''; // projeto que ainda não marcou nada usa as da receita
  const parts = recipeParts(r), all = [], dp = p ? ` data-p="${p.id}"` : '';
  parts.forEach((pt, k) => { for (const m of marksOf(r.id, pt.id, p?.id)) all.push({ ...m, part: pt.id, k }); });
  if (!all.length) return '';
  const pens = all.filter(m => m.type === 'pen').length, hl = all.length - pens;
  all.sort((a, b) => a.k - b.k || a.page - b.page || (a.y || 0) - (b.y || 0));
  const notes = all.filter(m => m.note);
  const where = m => `${parts.length > 1 ? `Parte ${m.k + 1}, ` : ''}página ${m.page + 1}`;
  return `<div class="card"><h2>${p ? 'Marcações deste projeto' : 'Marcações e anotações'}</h2>
    <p class="muted">${[hl && `${hl} ${hl === 1 ? 'trecho marcado' : 'trechos marcados'}${notes.length ? ` (${notes.length} com anotação)` : ''}`, pens && `${pens} ${pens === 1 ? 'desenho' : 'desenhos'} a lápis`].filter(Boolean).join(' · ')}.</p>
    ${notes.length ? `<ul class="mklist">${notes.map(m => `<li><span class="dot mk-${m.color || 'amarelo'}"></span><span class="tx">${esc(m.note)}<small>${where(m)}</small></span><button class="btn small" data-act="mkgo" data-id="${r.id}"${dp} data-part="${m.part}" data-page="${m.page}" data-y="${m.y}">Ver</button></li>`).join('')}</ul>` : '<p class="hint">Toque num trecho marcado, dentro do leitor, para escrever uma anotação.</p>'}
    <div class="actions"><button class="btn small ghost danger" data-act="mkclear" data-id="${r.id}"${dp}>Apagar todas</button></div></div>`;
}
function markDialog(rid, partId, id, pid) {
  const list = marksOf(rid, partId, pid), m = list.find(x => x.id === id); if (!m) return;
  let color = m.color || 'amarelo';
  openDlg(`<form class="dform"><h2>Marcação</h2><p class="muted">Página ${m.page + 1}</p>
    <label class="f">Anotação<textarea name="note" rows="4" placeholder="Ex.: aqui troquei para a agulha 4 mm">${esc(m.note || '')}</textarea></label>
    <div class="mkcols">${MK_COLORS.map(([v, n]) => `<button type="button" class="sw mk-${v}" data-c="${v}" aria-pressed="${color === v}" aria-label="${n}"></button>`).join('')}</div>
    <div class="actions"><button type="button" class="btn ghost danger" id="mkdel">Apagar marcação</button><span class="sp"></span><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
    async fd => {
      const next = marksOf(rid, partId, pid).map(x => x.id === id ? { ...x, note: String(fd.get('note') || '').trim(), color } : x);
      await saveMarks(rid, partId, next, pid); RD?.inst && RD.part === partId && RD.inst.setMarks(next);
    });
  for (const b of $$('.mkcols .sw', dlg)) b.onclick = () => { color = b.dataset.c; for (const x of $$('.mkcols .sw', dlg)) x.setAttribute('aria-pressed', x === b); };
  $('#mkdel', dlg).onclick = async () => {
    const before = marksOf(rid, partId, pid), next = before.filter(x => x.id !== id);
    dlg.close(); await saveMarks(rid, partId, next, pid); RD?.inst && RD.part === partId && RD.inst.setMarks(next);
    toastUndo('Marcação apagada', async () => { await saveMarks(rid, partId, before, pid); RD?.inst && RD.part === partId && RD.inst.setMarks(before); });
  };
}
function timerBtn(p) {
  const t = S.meta.timer;
  return t && t.projectId === p.id ? `<button class="btn small plum" data-act="tstop" aria-label="Encerrar a sessão">■ <span class="tclock">${tclock(t)}</span></button>`
    : t ? '' : `<button class="btn small" data-act="tstart" data-pid="${p.id}">▶ Sessão</button>`;
}
function readerBar(r, p) {
  const steps = `<button class="icon-btn" data-act="rstep" data-d="-1" aria-label="Régua uma linha para cima">▲</button><button class="icon-btn" data-act="rstep" data-d="1" aria-label="Régua uma linha para baixo">▼</button>`;
  if (!p) return `<div class="rcb"><span class="muted">Nenhum projeto com esta receita.</span><span class="sp"></span>${steps}<button class="btn small" data-act="rproj" data-id="${r.id}">Começar projeto</button></div>`;
  const c = counters(p), timer = timerBtn(p);
  const others = S.projects.filter(x => x.recipeId === r.id && (x.status !== 'finalizado' || x.id === p.id));
  const name = others.length > 1 ? `<select class="rcsel" id="rdproj" data-rid="${r.id}" aria-label="Projeto">${others.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : `<small>${esc(p.name)}</small>`;
  return `<div class="rcb"><div class="rcn">${name}<span>Carreira <b id="v-rows">${c.rows}</b>${c.rowGoal ? ` de ${c.rowGoal}` : ''}</span></div>${timer}<span class="sp"></span>
    <button class="rcbtn" data-act="cnt" data-k="rows" data-d="-1" data-pid="${p.id}" aria-label="Diminuir carreira">−</button>
    <button class="rcbtn plus" data-act="cnt" data-k="rows" data-d="1" data-pid="${p.id}" aria-label="Aumentar carreira">+</button></div>`;
}
// cópia da receita (texto, PDF, fotos e marcações); com projeto, ele passa a usar a cópia
async function dupRecipe(rid, pid) {
  const r = recipe(rid); if (!r) return;
  if (recipeParts(r).some(pt => !pt.pdf)) return toast('O PDF ainda não foi baixado do OneDrive: abra a receita uma vez e tente de novo');
  const p = pid ? proj(pid) : null;
  const projs = S.projects.filter(x => x.recipeId === rid && x.status !== 'finalizado');
  openDlg(`<form class="dform"><h2>⧉ Duplicar receita</h2>
    <p class="muted">A cópia é uma receita nova, separada: mudar uma não muda a outra.</p>
    <label class="f">Nome da cópia<input name="title" required value="${esc((r.title || 'Receita') + ' (cópia)')}"></label>
    ${projs.length ? `<label class="f">Usar a cópia no projeto<select name="pid"><option value="">Nenhum (só duplicar)</option>${projs.map(x => `<option value="${x.id}" ${x.id === p?.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <p class="hint">O projeto escolhido passa a usar a cópia, levando as marcações que já tem; a original fica como está.</p>` : ''}
    <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Duplicar</button></div></form>`,
    async fd => {
      const cur = recipe(rid), np = fd.get('pid') ? proj(fd.get('pid')) : null;
      const copy = { ...cur, id: uid(), title: fd.get('title').trim(), createdAt: Date.now(), dupOf: rid };
      delete copy.updatedAt; delete copy.deleted;
      if (np?.marks) copy.marks = np.marks;
      await save('recipes', copy);
      if (np) {
        const q = { ...proj(np.id), recipeId: copy.id }; delete q.marks; await save('projects', q);
        const st = S.meta[rdKey(rid, np)]?.st; if (st) await setMeta(rdKey(copy.id, np), { st }); // onde parou de ler
      }
      toast(np ? `Cópia criada e ligada a “${np.name}”` : 'Cópia criada');
      go(`#rec-${copy.id}`);
    });
}
async function mountReader(rid, pid) {
  const r = recipe(rid); if (!r || (RD?.rid === rid && RD.pidArg === (pid || ''))) return;
  closeReader();
  const p = readerProject(rid, pid), parts = recipeParts(r), st = rdState(rid, p);
  const part = parts.find(pt => pt.id === (RD_PART || st.part)) || parts[0];
  RD_PART = null;
  const me = RD = { rid, p, pidArg: pid || '', key: rdKey(rid, p), part: part?.id, inst: null, wakeBefore: !!wakeLock };
  document.body.classList.add('reading');
  if (!wakeLock) setWake(true, true);
  if (!part) return readerMsg(me, 'Esta receita não tem PDF.');
  await openPart(me, part.id);
}
const readerMsg = (me, t) => { const el = $('#rdroot'); if (el && RD === me) el.innerHTML = `<p class="rdmsg">${t}</p>`; };
async function openPart(me, partId) {
  const r = recipe(me.rid), parts = recipeParts(r), k = parts.findIndex(pt => pt.id === partId), part = parts[k];
  if (!part) return;
  me.inst?.destroy(); me.inst = null; me.part = partId;
  $('#rdnext')?.classList.add('hidden');
  const sel = $('#rdpart'); if (sel) sel.value = partId;
  readerMsg(me, part.pdf ? 'Abrindo a receita…' : 'Baixando a receita do OneDrive…');
  let blob = part.pdf;
  if (!blob) {
    if (!sync.connected()) return readerMsg(me, 'O PDF desta receita está no OneDrive. Conecte o OneDrive em Ajustes para baixar.');
    try { blob = await sync.fetchRecipePdf(me.rid, partId); } catch (e) { return readerMsg(me, 'Não consegui baixar o PDF agora: ' + esc(e.message)); }
  }
  if (RD !== me || me.part !== partId) return;
  const save1 = s => { const cur = rdState(me.rid, me.p); setMeta(me.key, { st: { ...cur, part: partId, pos: { ...cur.pos, [partId]: s } } }); };
  const nextBtn = s => { const b = $('#rdnext'); if (b && me.inst) b.classList.toggle('hidden', !(k < parts.length - 1 && s.page >= me.inst.pages - 1 && (me.inst.pages === 1 || s.frac > 0.2))); };
  let inst;
  const go = RD_GOTO && RD_GOTO.part === partId ? RD_GOTO : null; RD_GOTO = null;
  const pos0 = { ...(rdState(me.rid, me.p).pos?.[partId] || {}), defH: rulerH()[2] };
  if (go) { pos0.page = go.page; pos0.frac = Math.max(0, go.y - 0.08); }
  try {
    inst = await openReader($('#rdroot'), blob, pos0, s => { save1(s); nextBtn(s); }, {
      marks: marksOf(me.rid, partId, me.pidArg),
      onMarks: (list, info) => {
        saveMarks(me.rid, partId, list, me.pidArg);
        if (info?.erased) toastUndo(info.erased === 1 ? 'Apagado' : `${info.erased} apagados`, async () => { await saveMarks(me.rid, partId, info.before, me.pidArg); RD?.inst && RD.part === partId && RD.inst.setMarks(info.before); });
      },
      onMarkTap: id => markDialog(me.rid, partId, id, me.pidArg),
    });
  }
  catch (e) { return readerMsg(me, 'Não consegui abrir este PDF: ' + esc(e.message)); }
  if (RD !== me || me.part !== partId) { inst.destroy(); return; }
  me.inst = inst;
  if (TOOL) inst.setTool(TOOL, TOOL === 'pen' ? PEN_COLOR : MK_COLOR);
  setMeta(me.key, { st: { ...rdState(me.rid, me.p), part: partId } });
  $('[data-act=rruler]')?.setAttribute('aria-pressed', inst.state.ruler.on);
  nextBtn(inst.state);
  if (!part.pages || (k === 0 && !r.thumb)) pdfInfo(blob).then(info => {
    const cur = recipe(me.rid); if (!cur) return;
    const ps = recipeParts(cur).map(pt => pt.id === partId ? { ...pt, pages: info.pages } : pt);
    save('recipes', { ...withParts(cur, ps), thumb: cur.thumb || (k === 0 ? info.thumb : null) }, { keepTime: true, remote: true });
  }).catch(() => {});
}
function closeReader() {
  if (!RD) return;
  RD.inst?.destroy();
  if (!RD.wakeBefore) setWake(false, true);
  RD = null; document.body.classList.remove('reading');
}

/* ---------- importar PDFs do OneDrive ---------- */
async function odImportDialog(opts = {}) {
  const trail = [{ id: null, name: 'OneDrive' }], picked = new Map(); let joinOn = false;
  const show = async () => {
    const at = trail[trail.length - 1];
    openDlg(`<div class="dform odimp"><h2>${opts.into ? 'Adicionar parte do OneDrive' : 'Importar do OneDrive'}</h2>
      <div class="crumbs">${trail.map((t, k) => `<button type="button" class="chip mini-chip" data-crumb="${k}">${esc(t.name)}</button>`).join('<span>›</span>')}</div>
      <div class="odlist" id="odlist"><p class="muted">Carregando…</p></div>
      ${opts.into ? '' : `<label class="odjoin" id="odjoinl" ${picked.size > 1 ? '' : 'hidden'}><input type="checkbox" id="odjoin" ${joinOn ? 'checked' : ''}><span><b>Juntar numa receita só</b><small>Cada PDF marcado vira uma parte da mesma receita</small></span></label>`}
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button type="button" class="btn primary" id="odgo" ${picked.size ? '' : 'disabled'}>Importar${picked.size ? ` (${picked.size})` : ''}</button></div></div>`);
    $$('[data-crumb]', dlg).forEach(b => b.onclick = () => { trail.length = +b.dataset.crumb + 1; show(); });
    const jb = $('#odjoin', dlg); if (jb) jb.onchange = () => { joinOn = jb.checked; };
    $('#odgo').onclick = async () => {
      const items = [...picked.values()]; dlg.close();
      const files = [];
      for (const it of items) { toast(`Baixando ${it.name}…`); try { files.push(new File([await sync.downloadItem(it.id)], it.name, { type: 'application/pdf' })); } catch (e) { toast(`Não consegui baixar ${it.name}: ${e.message}`); } }
      if (opts.into) return addParts(opts.into, files);
      const added = await addPdfs(files);
      if (joinOn && added.length > 1) { go('#receitas'); joinDialog(added.map(r => r.id)); } else afterAdd(added);
    };
    let list;
    try { list = await sync.browse(at.id); } catch (e) { $('#odlist').innerHTML = `<p class="muted">Não consegui abrir: ${esc(e.message)}</p>`; return; }
    const box = $('#odlist'); if (!box) return;
    box.innerHTML = (list.folders.map(f => `<button type="button" class="odrow folder" data-fid="${f.id}" data-name="${esc(f.name)}"><span>📁</span><b>${esc(f.name)}</b></button>`).join('')
      + (list.files.length > 1 ? `<button type="button" class="btn small ghost odall" id="odall"></button>` : '')
      + list.files.map(f => `<label class="odrow"><input type="checkbox" data-pid="${f.id}" data-name="${esc(f.name)}" ${picked.has(f.id) ? 'checked' : ''}><span>📄</span><b>${esc(f.name)}</b><small>${fmtSize(f.size || 0)}</small></label>`).join(''))
      || '<p class="muted">Nenhuma pasta ou PDF aqui.</p>';
    $$('[data-fid]', box).forEach(b => b.onclick = () => { trail.push({ id: b.dataset.fid, name: b.dataset.name }); show(); });
    const boxes = $$('[data-pid]', box), all = $('#odall');
    const upd = () => {
      const g = $('#odgo'); g.disabled = !picked.size; g.textContent = `Importar${picked.size ? ` (${picked.size})` : ''}`;
      const jl = $('#odjoinl'); if (jl) jl.hidden = picked.size < 2;
      if (all) all.textContent = boxes.every(c => c.checked) ? 'Desmarcar todos' : `Selecionar todos (${boxes.length})`;
    };
    const pick = c => { if (c.checked) picked.set(c.dataset.pid, { id: c.dataset.pid, name: c.dataset.name }); else picked.delete(c.dataset.pid); };
    boxes.forEach(c => c.onchange = () => { pick(c); upd(); });
    if (all) all.onclick = () => { const on = !boxes.every(c => c.checked); boxes.forEach(c => { c.checked = on; pick(c); }); upd(); };
    upd();
  };
  show();
}

/* ---------- escolher a pasta do cofre no OneDrive ---------- */
function vaultDialog() {
  const trail = [{ id: null, name: 'OneDrive' }];
  const path = () => trail.slice(1).map(t => t.name).join('/');
  const show = async () => {
    const at = trail[trail.length - 1];
    openDlg(`<div class="dform odimp"><h2>Pasta do cofre</h2><p class="muted">Entre na pasta do seu cofre do Obsidian (a que guarda as suas notas) e toque em <b>Usar esta pasta</b>. Se você não usa o Obsidian, escolha qualquer pasta: o app guarda lá os projetos como notas de texto.</p>
      <div class="crumbs">${trail.map((t, k) => `<button type="button" class="chip mini-chip" data-crumb="${k}">${esc(t.name)}</button>`).join('<span>›</span>')}</div>
      <div class="odlist" id="odlist"><p class="muted">Carregando…</p></div>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button type="button" class="btn primary" id="vgo" ${trail.length > 1 ? '' : 'disabled'}>Usar esta pasta</button></div></div>`);
    $$('[data-crumb]', dlg).forEach(b => b.onclick = () => { trail.length = +b.dataset.crumb + 1; show(); });
    $('#vgo').onclick = async () => {
      const v = path(); dlg.close();
      if (sync.vault() && sync.vault() !== v && !await ask(`Trocar o cofre para “${v.split('/').pop()}”? O app passa a sincronizar com a pasta do Mandalando dentro dele.`, 'Trocar')) return;
      await sync.setVault(v); toast('Cofre escolhido. Sincronizando…'); render();
    };
    let list;
    try { list = await sync.browse(at.id); } catch (e) { const b = $('#odlist'); if (b) b.innerHTML = `<p class="muted">Não consegui abrir: ${esc(e.message)}</p>`; return; }
    const box = $('#odlist'); if (!box) return;
    box.innerHTML = list.folders.map(f => `<button type="button" class="odrow folder" data-fid="${f.id}" data-name="${esc(f.name)}"><span>📁</span><b>${esc(f.name)}</b></button>`).join('') || '<p class="muted">Nenhuma pasta aqui dentro.</p>';
    $$('[data-fid]', box).forEach(b => b.onclick = () => { trail.push({ id: b.dataset.fid, name: b.dataset.name }); show(); });
  };
  show();
}

/* ---------- ajustes ---------- */
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (/^ajustes/.test(lastHash || '')) render(); });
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
  const recipes = await Promise.all(S.recipes.map(async r => { const n = withParts(r, await Promise.all(recipeParts(r).map(async pt => ({ ...pt, pdf: pt.pdf ? await blobToDataUrl(pt.pdf) : null })))); return { ...n, thumb: r.thumb ? await blobToDataUrl(r.thumb) : null, ...(r.tests?.length ? { tests: await Promise.all(r.tests.map(async t => ({ ...t, photo: t.photo ? await blobToDataUrl(t.photo) : null }))) } : {}), ...(r.photos?.length ? { photos: await Promise.all(r.photos.map(async ph => ({ ...ph, blob: ph.blob ? await blobToDataUrl(ph.blob) : null }))) } : {}) }; }));
  const biz = Object.values(S.meta).filter(m => /^biz/.test(m?.id || ''));
  const stockItems = await Promise.all(S.stock.map(async i => ({ ...i, photo: i.photo ? await blobToDataUrl(i.photo) : null })));
  const data = { app: 'diario-croche', version: 2, exportedAt: new Date().toISOString(), projects: S.projects, sessions: S.sessions, photos, insp, recipes, biz, stock: stockItems };
  const name = `mandalando-backup-${today()}.json`;
  const file = new File([JSON.stringify(data)], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: tr('Backup do Mandalando') }); return; }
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
    for (const r of d.recipes || []) await save('recipes', { ...withParts(r, recipeParts(r).map(pt => ({ ...pt, pdf: typeof pt.pdf === 'string' ? dataUrlToBlob(pt.pdf) : null }))), thumb: r.thumb ? dataUrlToBlob(r.thumb) : null, ...(r.tests ? { tests: r.tests.map(t => ({ ...t, photo: typeof t.photo === 'string' ? dataUrlToBlob(t.photo) : null })) } : {}), ...(r.photos ? { photos: r.photos.map(ph => ({ ...ph, blob: typeof ph.blob === 'string' ? dataUrlToBlob(ph.blob) : null })) } : {}) });
    for (const m of d.marks || []) if (m?.id?.startsWith?.('mk:')) await setMeta(m.id, { parts: m.parts || {} }); // backup da 0.14
    await migrateMarks();
    for (const i of d.stock || []) await save('stock', { ...i, photo: typeof i.photo === 'string' ? dataUrlToBlob(i.photo) : null }, { remote: true, keepTime: true });
    for (const m of d.biz || []) if (/^biz/.test(m?.id || '')) await setMeta(m.id, Object.fromEntries(Object.entries(m).filter(([k]) => k !== 'id')));
    toast('Backup restaurado'); render();
  } catch (e) { toast('Não deu para restaurar: ' + e.message); }
}

/* ---------- tela ligada ---------- */
let wakeLock = null;
async function setWake(on, quiet = false) {
  try {
    if (on) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { if (!document.hidden) wakeLock = null; }); }
    else { await wakeLock?.release(); wakeLock = null; }
  } catch { wakeLock = null; if (!quiet) toast('Este navegador não permite manter a tela ligada'); const w = $('#wake'); if (w) w.checked = false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && wakeLock) setWake(true); });

/* ---------- cronômetro ---------- */
/* tempo da sessão sem as pausas; aviso de pausa a cada N minutos (Ajustes → Contador e leitor) */
const worked = t => Date.now() - t.startedAt - (t.pausedMs || 0) - (t.pausedAt ? Date.now() - t.pausedAt : 0);
const tclock = t => t.pausedAt ? `⏸ ${clock(Math.max(0, (t.pauseUntil || Date.now()) - Date.now())).replace(/^00:/, '')}` : clock(worked(t));
const BRK_EVERY = [30, 40, 45, 60, 90], BRK_LEN = [10, 15, 20, 30], BRK_SOUND = [['som', 'Som e vibração'], ['vib', 'Só vibração'], ['mudo', 'Silencioso']];
const brk = () => { const x = prefs(); return { on: x.brkOn !== false, every: x.brkEvery || 40, len: Math.max(10, x.brkLen || 10), sound: x.brkSound || 'som' }; };
let actx = null;
const audioReady = () => { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch { /* sem som */ } };
function chime() {
  const b = brk(); if (b.sound === 'mudo') return;
  navigator.vibrate?.([200, 120, 200, 120, 400]);
  if (b.sound !== 'som' || !actx) return;
  // "plim" suave: duas notas
  [[784, 0], [1047, 0.18]].forEach(([f, d]) => { const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + d; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t0 + 1.2); o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 1.3); });
}
// com o app escondido ou a tela apagada, avisa também por notificação
async function brkNotify(title, body) {
  if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
  try { const r = await navigator.serviceWorker?.ready; await r?.showNotification(title, { body, tag: 'mandalando-pausa', renotify: true, vibrate: [200, 120, 200], icon: 'icons/icon-192.png', badge: 'icons/favicon-64.png' }); } catch { /* sem notificação */ }
}
async function brkPause(min) {
  const t = S.meta.timer; if (!t) return;
  if (t.pausedAt) t.pauseUntil = Date.now() + min * 60000; else Object.assign(t, { pausedAt: Date.now(), pauseUntil: Date.now() + min * 60000 });
  await setMeta('timer', t); render(); toast(`Pausa de ${min} min. Eu aviso quando acabar.`);
}
async function brkResume() {
  const t = S.meta.timer; if (!t?.pausedAt) return;
  t.pausedMs = (t.pausedMs || 0) + (Date.now() - t.pausedAt); delete t.pausedAt; delete t.pauseUntil; delete t.pauseRang;
  t.nextBrk = worked(t) + brk().every * 60000; // depois da pausa, conta de novo do zero
  await setMeta('timer', t); render();
}
function brkDialog(kind) {
  const t = S.meta.timer, p = proj(t?.projectId); if (!t) return;
  const b = brk(), rows = p ? Math.max(0, counters(p).rows - (t.rowsAtStart || 0)) : 0, mins = Math.round(worked(t) / 60000);
  const lens = BRK_LEN.filter(x => x >= b.len).slice(0, 2); if (!lens.includes(b.len)) lens.unshift(b.len);
  openDlg(kind === 'end'
    ? `<div class="dform brkdlg">${t.pauseUntil > Date.now() ? `<h2>⏸ Em pausa</h2><p>Faltam ${Math.ceil((t.pauseUntil - Date.now()) / 60000)} min. Quer voltar agora${p ? ` para <b translate="no">${esc(p.name)}</b>` : ''}?</p>` : `<h2>⏰ A pausa acabou</h2><p>Hora de voltar ao crochê${p ? ` em <b translate="no">${esc(p.name)}</b>` : ''}?</p>`}
      <div class="actions end"><button type="button" class="btn ghost" data-brk="stop">Encerrar sessão</button><button type="button" class="btn ghost" data-brk="more" data-v="${b.len}">Mais ${b.len} min</button><button type="button" class="btn primary" data-brk="back">Voltar ao crochê</button></div></div>`
    : `<div class="dform brkdlg"><h2>⏰ ${fmtMin(mins)} de crochê!</h2><p>${rows ? `Você fez ${rows === 1 ? '1 carreira' : `${rows} carreiras`} nesta sessão. ` : ''}Que tal alongar as mãos e os punhos e beber uma água?</p>
      <div class="actions end"><button type="button" class="btn ghost" data-brk="stop">Encerrar sessão</button>${lens.map(m => `<button type="button" class="btn ghost" data-brk="pause" data-v="${m}">Pausar ${m} min</button>`).join('')}<button type="button" class="btn primary" data-brk="go">Continuar</button></div></div>`);
  dlg.querySelector('.btn.primary')?.focus();
  dlg.querySelectorAll('[data-brk]').forEach(el => el.addEventListener('click', async () => {
    const k = el.dataset.brk; dlg.close();
    if (k === 'pause' || k === 'more') await brkPause(+el.dataset.v);
    else if (k === 'back') await brkResume();
    else if (k === 'stop') { if (S.meta.timer?.pausedAt) await brkResume(); await ACT.tstop(); }
  }));
}
async function brkTick() {
  const t = S.meta.timer; if (!t) return;
  const b = brk();
  if (t.pausedAt) {
    if (t.pauseUntil && Date.now() >= t.pauseUntil && !t.pauseRang) {
      t.pauseRang = true; await setMeta('timer', t);
      chime(); brkNotify('A pausa acabou', 'Hora de voltar ao crochê?'); brkDialog('end');
    }
    return;
  }
  if (!b.on) return;
  const w = worked(t), next = t.nextBrk || b.every * 60000;
  if (w < next) return;
  t.nextBrk = next + b.every * 60000; while (t.nextBrk <= w) t.nextBrk += b.every * 60000;
  await setMeta('timer', t);
  chime(); brkNotify(`${fmtMin(Math.round(w / 60000))} de crochê!`, 'Que tal uma pausa para alongar as mãos?'); brkDialog('brk');
}
setInterval(() => { const t = S.meta.timer; if (t) { for (const el of $$('.tclock')) el.textContent = tclock(t); brkTick(); } }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) brkTick(); });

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
  openDlg(`<form id="phform">${f.blob ? `<img class="dimg" id="ph-img" src="${imgUrl(f)}" alt=""><div class="phrot"><button type="button" class="btn small" id="ph-rl" aria-label="Girar para a esquerda">↺ Girar</button><button type="button" class="btn small" id="ph-rr" aria-label="Girar para a direita">Girar ↻</button></div>` : ''}<div class="dform">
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
  // gira 90° e salva na hora (a foto em paisagem vira retrato e vice-versa)
  const rot = async deg => { const cur = S.photos.find(x => x.id === id); if (!cur?.blob) return; const blob = await rotateBlob(cur.blob, deg); await save('photos', { ...cur, blob }); Object.assign(f, { blob }); $('#ph-img').src = imgUrl(S.photos.find(x => x.id === id) || f); };
  if ($('#ph-rl')) { $('#ph-rl').onclick = () => rot(-90); $('#ph-rr').onclick = () => rot(90); }
  $('#phdel').onclick = async () => { if (await ask('Excluir esta foto?')) { await removeRec('photos', f.id); render(); } };
}

/* ---------- ações (cliques) ---------- */
const ACT = {
  pdfconv: async el => {
    const r = recipe(el.dataset.id); if (!r) return;
    const parts = recipeParts(r); if (!parts.length) return;
    const pc = await import('./pdfconv.js');
    toast(tr('Lendo o PDF…'));
    const pages = []; let title = '';
    try {
      for (const pt of parts) {
        const blob = pt.pdf || (sync.connected() ? await sync.fetchRecipePdf(r.id, pt.id) : null);
        if (!blob) { toast(tr('O PDF ainda não foi baixado do OneDrive: abra a receita uma vez e tente de novo')); return; }
        const x = await pc.extract(blob); pages.push(...x.pages); title = title || x.title;
      }
    } catch (e) { console.error(e); toast(tr('Não consegui ler este PDF') + ': ' + e.message); return; }
    const res = pc.parse({ pages });
    if (!res.text.trim()) { toast(tr('Este PDF não tem texto para ler (parece ser foto ou desenho). Use o pedido para IA.')); }
    pdfConvDlg(r, res);
  },
  tabx: async (el, e) => {
    e?.preventDefault?.(); const k = el.dataset.k, id = el.closest('nav')?.dataset.pid;
    await tabSave(T => ({ ...T, off: [...new Set([...T.off, k])] }));
    if (location.hash === `#p-${id}-${k}` || (el.closest('a')?.getAttribute('aria-current'))) { const first = el.closest('nav').querySelector(`a[data-tab]:not([data-tab="${k}"])`); if (first) { location.hash = `p-${id}-${first.dataset.tab}`; return; } }
    render();
  },
  tabadd: el => {
    const id = el.closest('nav')?.dataset.pid, p = proj(id); if (!p) return;
    const names = { trabalhar: 'Trabalhar', contador: 'Contador', notas: 'Notas', diario: 'Diário', fotos: 'Fotos', resumo: 'Receita' };
    const { keys, off } = tabSet(Object.fromEntries(TAB_DEF.filter(k => k !== 'trabalhar' || workRec(p)).map(k => [k, 1])), !!workRec(p));
    const hid = keys.filter(k => off.has(k)); if (!hid.length) return;
    openDlg(`<div class="dform"><h2>${esc(tr('Adicionar aba'))}</h2><div class="chips wrap">${hid.map(k => `<button type="button" class="chip" data-act="tabput" data-k="${k}">+ ${esc(tr(names[k]))}</button>`).join('')}</div>
      <div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Fechar'))}</button></div></div>`);
  },
  tabput: async el => {
    const k = el.dataset.k;
    if (k === 'contador' && prefs().cntTabOff) await setPref('cntTabOff', false);
    await tabSave(T => ({ ...T, off: T.off.filter(x => x !== k), order: [...T.order.filter(x => x !== k), k] }));
    document.querySelector('#dlg')?.close(); render();
  },
  tabdone: () => { tabEdit = false; render(); },
  cset: el => {
    const k = el.dataset.k, free = !!el.dataset.free, cur = +el.textContent || 0, lbl = k === 'rows' ? tr('Carreira') : tr('Pontos');
    openDlg(`<form class="dform"><h2>${esc(lbl)}</h2><label class="f">${esc(tr('Digite o número'))}<input name="v" type="number" inputmode="numeric" min="0" step="1" value="${cur}" autofocus></label>
      <div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button class="btn primary">${esc(tr('Salvar'))}</button></div></form>`,
      async fd => { const v = Math.max(0, Math.round(+fd.get('v') || 0)), d = v - cur; if (!d) return; const fake = { dataset: { k, d: String(d) } }; await (free ? ACT.fcnt(fake) : ACT.cnt(fake)); });
    setTimeout(() => { const i = document.querySelector('#dlg [name=v]'); i?.focus(); i?.select(); }, 60);
  },
  note2rec: async el => {
    const p = proj(el.dataset.id), r = p && recipe(p.recipeId); if (!r) return;
    const ta = document.querySelector('textarea[data-note="p"]'), rl = rcLines(p), txt = [(ta?.value ?? p.notes ?? '').trim(), rl.length ? `${tr('Contagens')}:\n${rl.join('\n')}` : ''].filter(Boolean).join('\n'); if (!txt) { toast(tr('Escreva alguma nota primeiro')); return; }
    const head = `${p.name} (${new Date().toLocaleDateString(LOCALE, { month: 'short', year: 'numeric' })}):`;
    const note = [(r.note || '').trim(), `${head}\n${txt}`].filter(Boolean).join('\n\n');
    await save('recipes', { ...r, note }); const rt = document.querySelector('textarea[data-note="r"]'); if (rt) rt.value = note;
    toast(tr('Levei para as notas da receita'));
  },
  homeedit: () => hedStart(),
  hedone: () => hedStop(),
  hemore: () => homeEdit(),
  headd: () => hedAdd(),
  vertap: () => verTap(),
  filter: el => { homeFilter = el.dataset.f; render(); },
  statsper: async el => { await setPref('statsPer', el.dataset.v); render(); },
  theme: el => { applyTheme(el.dataset.v); render(); },
  fontsize: el => { applyFontSize(el.dataset.v); render(); },
  rpref: async el => { const k = el.dataset.k; await setPref(k, /^brk(Every|Len)$/.test(k) ? +el.dataset.v : el.dataset.v); if (k === 'brkSound') { audioReady(); chime(); } render(); },
  palnew: () => paletteEditor(null),
  paledit: el => paletteEditor(myPals().find(x => x.id === el.dataset.id)),
  rdark: el => { const on = !$('.reader')?.classList.contains('rddark'); $('.reader')?.classList.toggle('rddark', on); el.setAttribute('aria-pressed', on); setPref('rdDark', on); },
  pal: async el => { applyPalette(el.dataset.id); await setMeta('pal', { v: palId }); render(); },
  cnt: async el => {
    if (prefs().vibrate) navigator.vibrate?.(12);
    const id = el.dataset.pid || lastHash.match(/^p-([a-z0-9]+)/)?.[1], p = proj(id); if (!p) return;
    const c = counters(p), k = el.dataset.k, d = +el.dataset.d;
    if (k === 'rows' && RD?.inst && !(d < 0 && !c.rows)) RD.inst.rulerStep(d); // régua acompanha a carreira
    c[k] = Math.max(0, (c[k] || 0) + d);
    if (k === 'rows') writer.syncParts(p); // receita com partes: cada parte guarda o seu progresso
    if (k === 'rows' && d > 0 && c.autoReset) c.stitches = 0;
    navigator.vibrate?.(d > 0 ? 18 : [8, 40, 8]);
    for (const key of ['rows', 'stitches']) {
      const v = $(`#v-${key}`); if (v) v.textContent = c[key];
      const goal = c[key === 'rows' ? 'rowGoal' : 'stitchGoal'], b = $(`#b-${key}`);
      if (b && goal) b.style.width = Math.min(100, c[key] / goal * 100) + '%';
    }
    const wasPlanned = p.status !== 'andamento' || !p.startDate;
    if (wasPlanned) { await touchProject(p); render(); } else save('projects', p);
  },
  fcnt: async el => {
    if (prefs().vibrate) navigator.vibrate?.(12);
    const c = freeCnt(), k = el.dataset.k, d = +el.dataset.d;
    c[k] = Math.max(0, (c[k] || 0) + d);
    if (k === 'rows' && d > 0 && c.autoReset) c.stitches = 0;
    for (const key of ['rows', 'stitches']) { const v = $(`#v-${key}`); if (v) v.textContent = c[key]; }
    S.meta.freecnt = c; await setMeta('freecnt', c);
  },
  freset: async () => {
    const c = freeCnt(); if (!c.rows && !c.stitches) return;
    const before = { ...c }; c.rows = 0; c.stitches = 0; S.meta.freecnt = c; await setMeta('freecnt', c); render();
    toastUndo('Contador zerado', async () => { S.meta.freecnt = before; await setMeta('freecnt', before); render(); });
  },
  fsave: () => {
    const c = freeCnt();
    nameDialog('Guardar num projeto novo', '', 'Criar projeto', async n => {
      if (!n) return false;
      const id = uid();
      await save('projects', { id, createdAt: Date.now(), name: n, status: 'andamento', startDate: today(), endDate: '', pattern: { source: '', title: '', author: '', link: '' }, yarns: [], hooks: '', notes: '', counters: { rows: c.rows, stitches: c.stitches, rowGoal: 0, stitchGoal: 0, autoReset: c.autoReset } });
      const z = { ...c, rows: 0, stitches: 0 }; S.meta.freecnt = z; await setMeta('freecnt', z);
      toast(`Projeto “${n}” criado com a contagem`); go(`#p-${id}-contador`);
    });
    const i = $('input', dlg); if (i) i.placeholder = 'Ex.: Touca azul';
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
  tstart: async el => {
    const p = proj(el?.dataset.pid || lastHash.match(/^p-([a-z0-9]+)/)?.[1]); if (!p) return;
    await setMeta('timer', { projectId: p.id, startedAt: Date.now(), rowsAtStart: counters(p).rows });
    if (brk().on) { audioReady(); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); }
    await touchProject(p); render();
  },
  tstop: async () => {
    const t = S.meta.timer, p = proj(t?.projectId); if (!t) return;
    if (t.pausedAt && !dlg.open) return brkDialog('end'); // em pausa: pergunta se volta ou encerra
    const minutes = Math.round(worked(t) / 60000);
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
  // junta outro projeto neste: fotos, sessões e notas vêm para cá e o outro some
  // ligar o projeto a uma receita salva
  precpick: el => {
    const p = proj(el.dataset.id);
    pickRecipe(p.recipeId, async r => {
      const pt = p.pattern || {};
      await save('projects', { ...p, recipeId: r.id, pattern: { ...pt, title: pt.title || r.title || '', author: pt.author || r.author || '', source: pt.source || r.source || '', link: pt.link || r.link || '' } });
      toast('Receita ligada ao projeto'); render();
    });
  },
  // no formulário do projeto: lista com busca no lugar do menu
  frecpick: () => pickRecipe($('#f-recipe').value, r => {
    $('#f-recipe').value = r.id;
    $('#f-recbtn').innerHTML = `📖 <span translate="no">${esc(r.title || 'Sem título')}</span>`;
    const pf = $('#pform'); for (const [k, val] of [['ptitle', r.title], ['author', r.author], ['link', r.link]]) { const i = pf?.querySelector(`[name=${k}]`); if (i && !i.value && val) i.value = val; }
  }),
  frecdrop: el => { $('#f-recipe').value = ''; $('#f-recbtn').innerHTML = '📖 <span>Escolher das minhas receitas</span>'; el.remove(); },
  precdrop: async el => { const p = proj(el.dataset.id); await save('projects', { ...p, recipeId: '' }); toast('Receita desligada do projeto'); render(); },
  retro: async () => (await import('./retro.js')).open({ S, esc, openDlg, toast, prefs, $, $$, tr, LOCALE }),
  filcheck: el => filet.check(el.dataset.id),
  wchart: async el => (await import('./chart.js')).open({ esc, toast, tr }, recipe(el.dataset.id), prefs().notation),
  psel: () => { PSEL = PSEL ? null : new Set(); render(); },
  // calculadora: carreiras e fio para chegar a um tamanho (redonda: o diâmetro cresce com as carreiras e o fio com a área)
  ccalc: el => {
    const p = proj(el.dataset.id), c = counters(p), z = p.sizeCalc || {};
    const n = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(x) && x > 0 ? x : 0; };
    const f = (k, label, v, ph) => `<label class="f">${label}<input name="${k}" inputmode="decimal" value="${esc(String(v ?? '').replace('.', ','))}" placeholder="${ph || ''}"></label>`;
    openDlg(`<form class="dform calc"><h2>Calcular tamanho</h2>
      <div class="chips" id="ccshape" role="group" aria-label="Forma"><button type="button" class="chip" data-v="redonda" aria-pressed="${z.shape !== 'reta'}">◯ Redonda</button><button type="button" class="chip" data-v="reta" aria-pressed="${z.shape === 'reta'}">▭ Reta</button></div>
      <p class="hint" id="cchint"></p>
      <div class="row2">${f('rows', 'Carreiras feitas', z.rows || c.rows || '')}${f('now', 'Medida agora (cm)', z.now, 'Ex.: 30')}</div>
      <div class="row2">${f('want', 'Medida desejada (cm)', z.want, 'Ex.: 80')}${f('used', 'Fio usado até agora (g)', z.used, 'Opcional')}</div>
      ${measures.pieceSizes(p).length ? `<div class="chips" id="ccwant" role="group" aria-label="Medidas da peça"><span class="hint">Medidas da peça:</span>${measures.pieceSizes(p).map(([n, v]) => `<button type="button" class="chip small" data-v="${v}"><span>${n}</span> <b>${String(+v.toFixed(1)).replace('.', ',')}</b></button>`).join('')}</div>` : ''}
      ${f('have', 'Fio que você tem, ao todo (g)', z.have, 'Opcional: inclui o já usado')}
      <div class="card calcout" id="ccout"></div>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Fechar</button><button class="btn primary" id="ccgoal">Usar como meta de carreiras</button></div></form>`,
      async fd => {
        const r = calc(fd); if (!r.total) { toast('Preencha carreiras e medidas'); return false; }
        c.rowGoal = r.total; await save('projects', { ...p, counters: c, sizeCalc: r.z }); toast(`Meta: ${r.total} carreiras`); render();
      });
    let shape = z.shape === 'reta' ? 'reta' : 'redonda';
    const form = $('#dlg form');
    $('#ccwant', form)?.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; const i = form.querySelector('[name=want]'); i.value = String(+(+b.dataset.v).toFixed(1)).replace('.', ','); i.dispatchEvent(new Event('input', { bubbles: true })); });
    const calc = fd => {
      const zz = { shape, rows: n(fd.get('rows')), now: n(fd.get('now')), want: n(fd.get('want')), used: n(fd.get('used')), have: n(fd.get('have')) };
      const k = zz.now && zz.want ? zz.want / zz.now : 0, pow = shape === 'reta' ? 1 : 2;
      const total = zz.rows && k ? Math.max(zz.rows, Math.round(zz.rows * k)) : 0;
      return { z: zz, k, pow, total };
    };
    const show = () => {
      const r = calc(new FormData(form)), z2 = r.z, out = [];
      $('#cchint').textContent = shape === 'reta' ? 'Peça reta (cachecol, manta): conta o comprimento; o fio cresce junto.' : 'Peça redonda (mandala, tapete, toalhinha): conta o diâmetro; o fio cresce com a área, bem mais rápido.';
      if (r.total) out.push(`<p><b>Faltam ~${r.total - z2.rows} carreiras</b> (total ~${r.total}) para ${fmtN(z2.want)} cm.</p>`);
      if (r.k && z2.used) { const tot = z2.used * r.k ** r.pow; out.push(`<p>Fio: <b>~${Math.round(tot)} g no total</b>, faltam ~${Math.round(Math.max(0, tot - z2.used))} g.</p>`); }
      if (z2.have && z2.used && z2.now) {
        const maxM = z2.now * (z2.have / z2.used) ** (1 / r.pow), maxR = z2.rows ? Math.floor(z2.rows * maxM / z2.now) : 0;
        out.push(`<p>Com ${fmtN(z2.have)} g dá para chegar a <b>~${fmtN(Math.round(maxM))} cm</b>${maxR ? ` (~${maxR} carreiras)` : ''}.${z2.want && maxM < z2.want ? ' <b class="wwarn">Não chega à medida desejada.</b>' : ''}</p>`);
      }
      $('#ccout').innerHTML = out.join('') || '<p class="hint">Preencha carreiras feitas e as duas medidas. Com o peso do fio usado, a conta do fio aparece também.</p>';
    };
    const fmtN = v => (+v).toLocaleString(LOCALE, { maximumFractionDigits: 1 });
    form.addEventListener('input', show);
    $('#ccshape').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; shape = b.dataset.v; for (const x of $$('#ccshape .chip')) x.setAttribute('aria-pressed', x === b); show(); };
    show();
  },
  // marca/desmarca todos os que estão na tela (respeita o filtro)
  pall: () => { const vis = $$('.pcard.pick[data-id]').map(c => c.dataset.id), all = vis.every(id => PSEL.has(id)); for (const id of vis) all ? PSEL.delete(id) : PSEL.add(id); pselSync(); },
  pallig: () => { for (const p of S.projects) if (p.ig || p.igAll) PSEL.add(p.id); pselSync(); },
  pdelsel: async () => {
    const list = [...(PSEL || [])].map(proj).filter(Boolean); if (!list.length) return;
    const nf = list.reduce((t, p) => t + photosOf(p.id).length, 0);
    if (!await ask(`Excluir ${list.length} ${list.length === 1 ? 'projeto' : 'projetos'}, com ${nf} ${nf === 1 ? 'foto' : 'fotos'} e todas as sessões?${sync.connected() ? ' As notas no Obsidian ficam guardadas como arquivadas.' : ' Não dá para desfazer.'}`)) return;
    let n = 0;
    for (const p of list) {
      sync.onDelete('projects', p);
      for (const x of sessionsOf(p.id)) await removeRec('sessions', x.id, { remote: true });
      for (const f of photosOf(p.id)) await removeRec('photos', f.id, { remote: true });
      if (S.meta.timer?.projectId === p.id) await delMeta('timer');
      await removeRec('projects', p.id, { remote: true }); n++;
    }
    PSEL = null; toast(`${n} ${n === 1 ? 'projeto excluído' : 'projetos excluídos'}`); render();
  },
  ppick: el => { if (!PSEL) return; const id = el.dataset.id; PSEL.has(id) ? PSEL.delete(id) : PSEL.add(id); pselSync(); },
  pjoin: () => {
    const ids = [...(PSEL || [])].filter(proj); if (ids.length < 2) return;
    // fica o nome do que tem mais fotos (dá para trocar)
    const ps = ids.map(proj).sort((a, b) => photosOf(b.id).length - photosOf(a.id).length);
    openDlg(`<form class="dform"><h2>Juntar ${ps.length} projetos</h2><p class="hint">As fotos, os diários e as notas ficam todos num projeto só.</p>
      <div class="f"><b>Qual projeto fica?</b>${ps.map((x, i) => `<label class="ck"><input type="radio" name="keep" value="${x.id}" ${i ? '' : 'checked'}> <span translate="no">${esc(x.name)}</span> <small>· ${photosOf(x.id).length} foto(s)</small></label>`).join('')}</div>
      <label class="f">Nome do projeto<input name="name" value="${esc(ps[0].name)}" translate="no" required></label>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Juntar</button></div></form>`,
      async fd => {
        const keep = fd.get('keep'), name = fd.get('name').trim();
        for (const x of ps) if (x.id !== keep) await mergeProj(keep, x.id);
        if (name && proj(keep)) await save('projects', { ...proj(keep), name });
        PSEL = null; toast('Projetos juntados'); go(`#p-${keep}`);
      });
    for (const r of document.querySelectorAll('#dlg [name=keep]')) r.onchange = () => { document.querySelector('#dlg [name=name]').value = proj(r.value)?.name || ''; };
  },
  plview: async el => { await setPref('plview', el.dataset.v); render(); },
  pmerge: el => {
    const p = proj(el.dataset.id), others = S.projects.filter(x => x.id !== p.id && !x.deleted).sort((a, b) => (b.endDate || b.startDate || '').localeCompare(a.endDate || a.startDate || ''));
    if (!others.length) return toast('Não há outro projeto para juntar');
    const thumb = x => { const f = photosOf(x.id).find(f => f.final && f.blob) || photosOf(x.id).find(f => f.blob); return f ? `<img src="${imgUrl(f)}" alt="">` : '<span></span>'; };
    openDlg(`<div class="dform"><h2>Juntar com outro projeto</h2><p class="hint">As fotos, o diário e as notas do projeto escolhido vêm para “${esc(p.name)}”, e ele deixa de existir separado.</p>
      <div class="pmlist">${others.map(x => `<button type="button" class="pmit" data-id="${x.id}">${thumb(x)}<span><b translate="no">${esc(x.name)}</b><small>${STATUS[x.status] || ''}${x.endDate || x.startDate ? ' · ' + fmtDate(x.endDate || x.startDate) : ''} · ${photosOf(x.id).length} foto(s)</small></span></button>`).join('')}</div>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button></div></div>`);
    for (const b of $$('.pmit')) b.onclick = async () => {
      const o = proj(b.dataset.id);
      if (!await ask(`Juntar “${o.name}” em “${p.name}”?`, 'Juntar')) return;
      await mergeProj(p.id, o.id);
      dlg.close(); toast('Projetos juntados'); render();
    };
  },
  addYarn: () => $('#yarns').insertAdjacentHTML('beforeend', yarnRow()),
  rmYarn: el => el.closest('.yrow').remove(),
  iadd: () => inspForm(),
  ropen: el => go(`#rec-${el.dataset.id}`),
  stallsnooze: async () => { await setMeta('stall', { until: Date.now() + 14 * 864e5 }); render(); },
  redit: el => { const r = recipe(el.dataset.id); if (r) recipeForm(r); },
  rdup: el => dupRecipe(el.dataset.id, el.dataset.p || ''),
  rdel: async el => {
    const r = recipe(el.dataset.id); if (!r) return;
    if (!await ask(`Excluir a receita “${r.title}”?${sync.connected() ? ' A nota e o PDF continuam no cofre do Obsidian, marcados como arquivados.' : ''}`)) return;
    sync.onDelete('recipes', r); await removeRec('recipes', r.id, { remote: true }); delMeta('rd:' + r.id); toast('Receita excluída'); go('#receitas');
  },
  rproj: async el => {
    const r = recipe(el.dataset.id); if (!r) return;
    const id = uid();
    const p = { id, createdAt: Date.now(), name: r.title || 'Novo projeto', status: 'planejado', startDate: '', endDate: '', pattern: { source: r.source || '', title: r.title, author: r.author || '', link: r.link || '' }, yarns: [], hooks: '', notes: '', counters: { rows: 0, stitches: 0, rowGoal: 0, stitchGoal: 0, autoReset: true }, recipeId: r.id };
    if (r.thumb) { const fid = uid(); await save('photos', { id: fid, projectId: id, blob: r.thumb, date: today(), caption: 'Receita', final: false, createdAt: Date.now() }); p.coverId = fid; }
    await save('projects', p); toast('Projeto criado com a receita'); go(`#editar-${id}`);
  },
  rzoom: el => RD?.inst?.zoomBy(+el.dataset.f),
  rmark: el => { setReaderTool(TOOL ? null : 'mark'); },
  mktool: el => setReaderTool(el.dataset.v),
  setlang: el => { if (el.dataset.v === LANG) return; setLang(el.dataset.v); location.reload(); },
  mkclear: async el => {
    if (el.dataset.p) {
      const p = proj(el.dataset.p); if (!p?.marks) return;
      const n = Object.values(p.marks).reduce((t, l) => t + l.length, 0);
      if (!await ask(`Apagar ${n === 1 ? 'a marcação' : `as ${n} marcações e desenhos`} deste projeto? A receita original não muda.`, 'Apagar todas')) return;
      const before = p.marks;
      await save('projects', { ...p, marks: {} }); render();
      return toastUndo(n === 1 ? 'Marcação apagada' : `${n} apagadas`, async () => { await save('projects', { ...proj(p.id), marks: before }); render(); });
    }
    const r = recipe(el.dataset.id); if (!r?.marks) return;
    const n = Object.values(r.marks).reduce((t, l) => t + l.length, 0);
    if (!await ask(`Apagar ${n === 1 ? 'a marcação' : `as ${n} marcações e desenhos`} desta receita? As anotações escritas também somem.`, 'Apagar todas')) return;
    const before = r.marks;
    await save('recipes', { ...r, marks: {} }); render();
    toastUndo(n === 1 ? 'Marcação apagada' : `${n} apagadas`, async () => { await save('recipes', { ...recipe(r.id), marks: before }); render(); });
  },
  mkcolor: el => {
    if (TOOL === 'pen') PEN_COLOR = el.dataset.v; else MK_COLOR = el.dataset.v;
    for (const b of $$('#mkbar .sw')) b.setAttribute('aria-pressed', b === el);
    RD?.inst?.setTool(TOOL, TOOL === 'pen' ? PEN_COLOR : MK_COLOR);
  },
  mkgo: el => { RD_GOTO = { part: el.dataset.part, page: +el.dataset.page, y: +el.dataset.y }; RD_PART = el.dataset.part; go(`#ler-${el.dataset.id}${el.dataset.p ? '-' + el.dataset.p : ''}`); },
  rpart: el => { RD_PART = el.dataset.part; go(`#ler-${el.dataset.id}`); },
  rnext: () => { if (!RD) return; const ps = recipeParts(recipe(RD.rid)), k = ps.findIndex(pt => pt.id === RD.part); if (ps[k + 1]) openPart(RD, ps[k + 1].id); },
  rpmove: async el => { const r = recipe(el.dataset.id); if (!r) return; const ps = [...recipeParts(r)], k = +el.dataset.k, j = k + +el.dataset.d; if (!ps[j]) return; [ps[k], ps[j]] = [ps[j], ps[k]]; await save('recipes', withParts(r, ps)); render(); },
  rpdel: async el => {
    const r = recipe(el.dataset.id); if (!r) return; const ps = recipeParts(r), pt = ps.find(x => x.id === el.dataset.part);
    if (!pt || ps.length < 2) return;
    if (!await ask(`Tirar a parte “${partLabel(pt, ps.indexOf(pt))}” desta receita?${sync.connected() ? ' O arquivo continua no OneDrive.' : ''}`, 'Tirar')) return;
    await save('recipes', withParts(r, ps.filter(x => x !== pt))); toast('Parte tirada'); render();
  },
  raddpart: el => addPartDialog(el.dataset.id),
  rpreord: el => startReorder(el.dataset.id),
  'rpreord-x': () => { REORD = null; render(); },
  'rpreord-ok': async el => {
    const r = recipe(el.dataset.id); const ord = REORD?.order || []; REORD = null; if (!r) return render();
    const ps = recipeParts(r), next = ord.map(x => ps.find(pt => pt.id === x)).filter(Boolean).concat(ps.filter(pt => !ord.includes(pt.id)));
    if (next.some((pt, k) => pt !== ps[k])) { await save('recipes', withParts(r, next)); toast('Ordem salva'); }
    render();
  },
  cjoin: () => { const ids = [...(VS.recipes.sel || [])]; if (ids.length > 1) joinDialog(ids); },
  rruler: el => { if (!RD?.inst) return; const on = !RD.inst.state.ruler.on; RD.inst.setRuler(on); el.setAttribute('aria-pressed', on); if (on) toast('Arraste a régua até a linha. A alça embaixo muda a altura.'); },
  rstep: el => { if (!RD?.inst) return; if (!RD.inst.state.ruler.on) { RD.inst.setRuler(true); $('[data-act=rruler]')?.setAttribute('aria-pressed', true); } RD.inst.rulerStep(+el.dataset.d); },
  odimport: () => odImportDialog(),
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
      await save('insp', i); toast('Imagem encontrada'); inspView(i.id); refreshList('insp');
    } catch (e) { toast('Não consegui buscar: ' + e.message); el.disabled = false; el.textContent = 'Tentar de novo'; }
  },
  idel: async el => {
    const i = S.insp.find(x => x.id === el.dataset.id); if (!i) return;
    if (!await ask('Excluir esta inspiração?')) return;
    sync.onDelete('insp', i); await removeRec('insp', i.id, { remote: true }); render();
  },
  'sync-connect': () => sync.login(),
  'sync-now': el => { if (!el?.classList?.contains('syncpill')) toast('Sincronizando…'); sync.run(); },
  'sync-vault': () => vaultDialog(),
  'sync-off': async () => { if (!await ask('Desconectar do OneDrive? As notas continuam no cofre e os dados continuam neste aparelho.', 'Desconectar')) return; await sync.disconnect(); toast('Desconectado'); render(); },
  ctag: el => { VS[el.dataset.k].tag = el.dataset.t; render(); },
  ccat: el => { const V = VS[el.dataset.k], c = el.dataset.c; V.cat = c === '__grid' ? null : c; V.tag = ''; V.q = ''; V.sel = null; render(); },
  csel: el => { const V = VS[el.dataset.k]; V.sel = V.sel ? null : new Set(); render(); },
  cpick: el => { const V = VS[el.dataset.k]; if (!V.sel) return; const id = el.dataset.id; if (V.sel.has(id)) V.sel.delete(id); else V.sel.add(id); el.setAttribute('aria-pressed', V.sel.has(id)); $('#selbar').outerHTML = selBar(el.dataset.k); },
  hideempty: async () => { await setPref('homeEmptyOff', true); render(); toast('Cartão tirado. O “Continuar” volta sozinho quando houver um projeto em andamento.'); },
  csort: async el => { await setPref('sort_' + el.dataset.k, el.dataset.v); render(); },
  cview: async el => { await setPref('view_' + el.dataset.k, viewOf(el.dataset.k) === 'lista' ? 'grade' : 'lista'); render(); },
  cselall: el => { const k = el.dataset.k, V = VS[k], all = collList(k).map(i => i.id); V.sel = all.every(id => V.sel.has(id)) ? new Set() : new Set(all); refreshList(k); },
  cmove: el => {
    const k = el.dataset.k, V = VS[k], ids = [...V.sel]; if (!ids.length) return;
    pickCategoryDialog(`Mover ${ids.length} ${ids.length === 1 ? COL[k].one : COL[k].many} para…`, async c => {
      for (const id of ids) { const i = S[k].find(x => x.id === id); if (i && catKey(i.category) !== catKey(c)) await save(k, { ...i, category: c }); }
      V.sel = null; toast(`${ids.length} ${ids.length === 1 ? 'movida' : 'movidas'} para ${c || 'Sem categoria'}`); render();
    });
  },
  cdelsel: async el => {
    const k = el.dataset.k, V = VS[k], ids = [...V.sel]; if (!ids.length) return;
    if (!await ask(`Excluir ${ids.length} ${ids.length === 1 ? COL[k].one : COL[k].many}?`)) return;
    for (const id of ids) { const i = S[k].find(x => x.id === id); if (!i) continue; sync.onDelete(k, i); await removeRec(k, id, { remote: true }); }
    V.sel = null; toast('Excluídas'); render();
  },
  itags: el => { tagFrom = el.dataset.k || colKind(); go('#etiquetas'); },
  tagmenu: el => tagMenu(el.dataset.t),
  tagback: () => go('#' + COL[tagFrom].route),
  cbtags: el => bulkTagsDialog(el.dataset.k),
  icats: el => { catFrom = el.dataset.k || colKind(); go('#categorias'); },
  catnew: () => catNewDialog(),
  catmenu: el => catMenu(el.dataset.c),
  catback: () => go('#' + COL[catFrom].route),
  // receita escrita a partir da ideia: nome, link (o vídeo abre junto no editor), foto e etiquetas vêm da ideia
  'ito-rec': async el => {
    const i = S.insp.find(x => x.id === el.dataset.id); dlg.close();
    const link = safeUrl(i.url) || '', yt = writer.ytId(link);
    const img = i.image || (i.imageUrl ? await fetchImageBlob(i.imageUrl).catch(() => null) : null);
    const r = { id: uid(), title: i.title || 'Receita do vídeo', written: true, mine: false, text: '', category: i.category || '', tags: [...(i.tags || [])],
      author: '', link, ...(i.videos?.length ? { videos: [...i.videos] } : {}), source: yt ? 'YouTube' : guessSource(link), wstatus: '', note: i.note || '', thumb: img ? await shrink(img, 600) : null, fromInsp: i.id, createdAt: Date.now() };
    await save('recipes', r);
    toast(yt ? 'Receita criada. O vídeo abre em cima do texto: use “⏱ Anotar aqui” para marcar os minutos.' : 'Receita criada');
    writer.fromIdea(r.id); go(`#escrever-${r.id}`);
    if (yt) setTimeout(() => { const b = $('[data-act=wvideo]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); }, 700);
  },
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
  postimg: async el => (await import('./postimg.js')).open({ S, esc, openDlg, toast, prefs, $, $$, tr }, el.dataset.id),
  igimp: async () => (await import('./igimport.js')).open({ S, save, removeRec, uid, toast, openDlg, esc, toImage, render, $ }),
  wipe: async () => {
    if (!await ask('Apagar TODOS os projetos, fotos e inspirações deste aparelho?', 'Apagar tudo')) return;
    for (const s of Object.values(STORES)) await db.clear(s).catch(() => {});
    S.projects = []; S.sessions = []; S.photos = []; S.insp = []; S.recipes = []; S.meta = { examplesRemoved: { id: 'examplesRemoved' } };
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
  if (t.id === 'photoIn' || t.id === 'photoCam' || t.id === 'photoCloud') {
    const pid = t.dataset.pid, all = [...t.files]; t.value = ''; if (!all.length) return;
    // pela nuvem e arquivos dá para escolher qualquer arquivo: fica só o que é imagem
    const files = all.filter(isImg); if (!files.length) return toast('Nenhuma imagem');
    toast(files.length > 1 ? `Salvando ${files.length} fotos…` : 'Salvando foto…');
    let last = '';
    let bad = 0;
    for (const f of files) { const blob = await toImage(f); if (!blob) { bad++; continue; } last = uid(); await save('photos', { id: last, projectId: pid, blob, date: today(), caption: '', final: false, createdAt: Date.now() }); }
    const badMsg = bad ? `${bad} foto(s) num formato que o celular não abre (ex.: HEIC). Salve como JPG e tente de novo.` : '';
    if (!last) return toast(badMsg);
    if (badMsg) setTimeout(() => toast(badMsg), 2600);
    const p = proj(pid); if (p) await save('projects', p);
    const skip = all.length - files.length;
    toast((files.length - bad > 1 ? 'Fotos adicionadas' : 'Foto adicionada') + (skip ? ` · ${skip} arquivo(s) sem ser imagem ficaram de fora` : '')); render();
    // uma foto só: já abre para girar, pôr legenda ou marcar como final
    if (files.length - bad === 1) photoView(last);
  } else if (t.id === 'importIn' && t.files[0]) importBackup(t.files[0]);
  else if (t.id === 'rdpart' && RD) openPart(RD, t.value);
  else if (t.id === 'rdproj') go(`#ler-${t.dataset.rid}-${t.value}`);
  else if (t.id === 'wfproj') go(`#seguir-${t.dataset.rid}-${t.value}`);
  else if (t.dataset.addpart && t.files.length) { const files = [...t.files]; t.value = ''; await addParts(t.dataset.addpart, files); }
  else if ((t.id === 'imgsIn' || t.id === 'imgsCloud') && t.files.length) { const files = [...t.files]; t.value = ''; addImages(files); }
  else if (t.id === 'pdfIn' && t.files.length) { const files = [...t.files]; t.value = ''; afterAdd(await addPdfs(files), { ask: true }); }
  else if (t.id === 'autoReset') { const p = proj(lastHash.match(/^p-([a-z0-9]+)/)?.[1]); if (p) { counters(p).autoReset = t.checked; save('projects', p); } }
  else if (t.id === 'fAutoReset') setMeta('freecnt', { ...freeCnt(), autoReset: t.checked });
  else if (t.id === 'wake') setWake(t.checked);
  else if (t.id === 'bizOn') { await setMeta('biz_cfg', { ...bizPrefs(), on: t.checked }); await loadBiz(); render(); }
});
document.addEventListener('submit', async e => {
  if (e.target.id === 'pform') { e.preventDefault(); submitProject(e.target); }
  else if (e.target.id === 'bizform') { e.preventDefault(); const url = String(new FormData(e.target).get('url') || '').trim(); await setMeta('biz_cfg', { ...bizPrefs(), url }); toast('Carregando o módulo…'); await loadBiz(); toast(BIZ ? 'Módulo Negócios carregado' : 'Não carregou: ' + BIZ_ERR); render(); }
  else if (e.target.id === 'syncform') { e.preventDefault(); await sync.saveSettings(new FormData(e.target)); render(); }
  else if (e.target.id === 'nameform') { e.preventDefault(); const n = $('#u-name', e.target).value.trim(); await setMeta('user', { name: n }); toast(n ? `Prazer, ${n}!` : 'Nome removido'); render(); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'stsearch') { stock.onSearch(e.target.value); render(); const el = $('#stsearch'); el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); return; }
  if (e.target.id !== 'csearch') return;
  const k = e.target.dataset.k, V = VS[k], was = V.q; V.q = e.target.value;
  if (V.cat === null && !!was !== !!V.q) { render(); const el = $('#csearch'); el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); return; }
  refreshList(k);
});

function afterRender() {}

/* exportação da lista (visualizador do Claude) */
addEventListener('claude:export', e => e.detail?.setRows?.('#list', S.projects.map(p => ({ Projeto: p.name, Status: STATUS[p.status] || '', Início: fmtDate(p.startDate), Fim: fmtDate(p.endDate), Carreira: String(counters(p).rows), Tempo: fmtMin(minutesOf(p.id)) }))));

/* ---------- sincronização com o OneDrive / Obsidian ---------- */
let refreshPending = false;
function refresh() {
  fixDupParts().catch(() => {});
  // não redesenha no meio de um formulário ou diálogo aberto; espera fechar
  if (dlg.open || HEDIT || /^(novo|editar-|escrever-|seguir-|file-)/.test(lastHash || '') || $('.wfollow.wemb') || VS.insp.sel || VS.recipes.sel || PSEL || REORD) { refreshPending = true; return; }
  refreshPending = false; render();
}
dlg.addEventListener('close', () => { if (refreshPending) setTimeout(refresh, 50); });
addEventListener('hashchange', () => { refreshPending = false; });
const sync = createSync({ S, save, removeRec, setMeta, delMeta, toast, uid, today, refresh,
  // ajustes que vieram do outro aparelho: aplica tema, letra e paleta na hora
  onExtras: keys => {
    try { if (keys.includes('ls:theme')) applyTheme(localStorage.getItem('theme') || 'auto'); if (keys.includes('ls:fontsize')) applyFontSize(localStorage.getItem('fontsize') || '1'); } catch { /* */ }
    if (keys.includes('meta:mypals') && Array.isArray(S.meta.mypals?.list)) { try { localStorage.setItem('mypals', JSON.stringify(S.meta.mypals.list)); } catch { /* */ } }
    if ((keys.includes('meta:pal') || keys.includes('meta:mypals')) && S.meta.pal?.v) applyPalette(S.meta.pal.v);
  } });
const stock = createStock({ S, save, removeRec, esc, toast, toastUndo, openDlg, ask, go, render, uid, shrink, imgUrl, $, $$, dlg,
  colorOf: i => yarnColor({ color: i.color, brand: i.brand }), mandala: mandalaSvg, statusName: s => STATUS[s] || '' });
Object.assign(ACT, stock.acts);
const measures = createMeasures({ S, setMeta, save, esc, toast, toastUndo, openDlg, ask, render, uid, $, $$, dlg, proj, today });
Object.assign(ACT, measures.acts);
const catalog = createCatalog({ pdfReady: f => writer.pdfReady(f), S, save, setMeta, esc, toast, openDlg, ask, render, uid, imgUrl, $, $$, dlg, fmtMin, minutesOf, photosOf, coverOf, fmtDate, shrink, blobToDataUrl, LOCALE,
  priceOf: p => bizPrefs().on ? bizCall('priceText', p) : '', mandala: mandalaSvg, statusName: s => STATUS[s] || '' });
Object.assign(ACT, catalog.acts);
const notationNow = () => ['us', 'uk', 'pt'].includes(prefs().notation) ? prefs().notation : (document.documentElement.lang || 'pt').startsWith('pt') ? 'pt' : 'us';
const filet = createFilet({ save, esc, toast, openDlg, go, uid, $, prefs, setPref, recipe, ask, notation: notationNow, labelWord: () => notationNow() === 'pt' ? 'C' : 'R' });
const writer = createWriter({ startTimer: async pid => { const p = proj(pid); if (!p || S.meta.timer) return; await setMeta('timer', { projectId: p.id, startedAt: Date.now(), rowsAtStart: counters(p).rows }); for (const b of $$('[data-act=tstart]')) b.outerHTML = timerBtn(p); setTimeout(() => { const q = proj(pid); if (q && (q.status === 'planejado' || q.status === 'pausado' || !q.startDate)) touchProject(q); }, 800); }, openFilet: rid => filet.pick(rid), hasFilet: r => filet.hasFilet(r), S, save, esc, toast, toastUndo, readerStyle, rulerDim, openDlg, go, render, uid, $, $$, prefs, setPref, setMeta, safeUrl, recipe, ask, shrink, today, proj, counters, readerProject, fmtDate,
  timerBtn, wake: { on: () => !!wakeLock, set: on => setWake(on, true) },
  setRows: async (p, v) => { const c = counters(p); if (v > c.rows && c.autoReset) c.stitches = 0; c.rows = v; if (p.status !== 'andamento' || !p.startDate) await touchProject(p); else await save('projects', p); },
  toImage, isImg,
  curCategory: () => { const c = VS.recipes.cat; return c && c !== '*' ? c : ''; }, MINE_CAT });
Object.assign(ACT, writer.acts);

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
// O "Compartilhar" do Android manda arquivos por POST: o service worker guarda numa caixa de entrada e abre o app.
function readInbox() {
  return new Promise(res => {
    try {
      const r = indexedDB.open('mandalando-inbox', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('inbox', { keyPath: 'id' });
      r.onsuccess = () => { const t = r.result.transaction('inbox', 'readwrite'), st = t.objectStore('inbox'), g = st.get('inbox'); g.onsuccess = () => { st.delete('inbox'); res(g.result || null); }; t.onerror = () => res(null); };
      r.onerror = () => res(null);
    } catch { res(null); }
  });
}
async function handleShare() {
  const q = new URLSearchParams(location.search);
  if (q.has('compartilhado')) {
    history.replaceState(null, '', location.pathname + '#inspiracoes');
    const box = await readInbox();
    if (!box) { render(); return; }
    // o tipo e o nome que chegam nem sempre ajudam (alguns apps mandam sem tipo ou sem ".pdf"): confere o começo do arquivo
    const sniff = async f => { const b = new Uint8Array(await f.slice(0, 8).arrayBuffer()), h = String.fromCharCode(...b);
      if (h.startsWith('%PDF')) return 'pdf'; if (h.startsWith('PK')) return 'zip';
      if (b[0] === 0xFF && b[1] === 0xD8 || h.startsWith('\x89PNG') || h.startsWith('GIF8') || h.startsWith('RIFF')) return 'img';
      return f.type === 'application/pdf' || /\.pdf$/i.test(f.name) ? 'pdf' : /^image\//.test(f.type) ? 'img' : 'other'; };
    const files = [];
    for (const f of box.files || []) { const file = new File([f.blob], f.name || 'arquivo', { type: f.type || f.blob.type }); files.push({ file, kind: await sniff(file) }); }
    const pick = k => files.filter(x => x.kind === k).map(x => x.file);
    const fixName = f => /\.pdf$/i.test(f.name) ? f : new File([f], (f.name || 'Receita').replace(/\.[a-z0-9]{1,5}$/i, '') + '.pdf', { type: 'application/pdf' });
    const pdfs = pick('pdf').map(fixName), imgs = pick('img').map(f => /^image\//.test(f.type) ? f : new File([f], f.name, { type: 'image/jpeg' })), skipped = files.length - pdfs.length - imgs.length;
    const skipMsg = skipped ? (pick('zip').length ? ' Um dos arquivos veio compactado (.zip): o app não abre .zip. No Samsung Notes, compartilhe como PDF.' : ` ${skipped === 1 ? '1 arquivo não era PDF nem imagem e ficou de fora' : skipped + ' arquivos não eram PDF nem imagem e ficaram de fora'}.`) : '';
    if (pdfs.length) {
      history.replaceState(null, '', location.pathname + '#receitas'); render();
      afterAdd(await addPdfs(pdfs, { category: '' }), { ask: true });
      if (skipMsg) setTimeout(() => toast(skipMsg.trim()), 4500);
      return;
    }
    if (imgs.length > 1) { history.replaceState(null, '', location.pathname + '#inspiracoes'); render(); await addImages(imgs); return; }
    if (files.length && !imgs.length) { render(); toast(skipMsg.trim() || 'Não reconheci o que foi compartilhado.'); return; }
    const text = box.text || '', url = box.url || text.match(/https?:\/\/\S+/)?.[0] || '';
    const title = (box.title || text.replace(url, '').replace(/check out this pin!?/i, '').trim()).slice(0, 120);
    render();
    if (imgs.length) { inspForm({ url, title }, await shrink(imgs[0], 1200)); return; }
    if (url || title) inspForm({ url, title });
    return;
  }
  if (!q.has('url') && !q.has('text') && !q.has('title')) return;
  const text = q.get('text') || '';
  const url = q.get('url') || text.match(/https?:\/\/\S+/)?.[0] || '';
  const title = (q.get('title') || text.replace(url, '').replace(/check out this pin!?/i, '').trim()).slice(0, 120);
  history.replaceState(null, '', location.pathname + '#inspiracoes');
  render();
  inspForm({ url, title });
}

/* ---------- início ---------- */
// idioma: chips com o nome de cada idioma escrito nele mesmo
function langChips() { return `<div class="chips langs" role="group" aria-label="Idioma" translate="no">${LANGS.map(([v, n]) => `<button type="button" class="chip" data-act="setlang" data-v="${v}" aria-pressed="${LANG === v}">${n}</button>`).join('')}</div>`; }
startTranslating();
showSplash();
(async () => {
  await load();
  // primeira abertura (sem nada salvo): usa o idioma do celular
  // quem já usava o app com as categorias antigas fica com elas gravadas como suas
  if (!S.meta.cats && (S.projects.length || S.recipes.length || S.insp.length)) await saveCats([...OLD_DEFAULT_CATS]);
  if (!langChosen()) {
    const fresh = !S.projects.length && !S.recipes.length && !S.insp.length;
    const l = fresh ? suggestLang() : 'pt';
    setLang(l);
    if (l !== LANG) { location.reload(); return; }
  }
  if (S.meta.pal?.v && S.meta.pal.v !== palId) applyPalette(S.meta.pal.v);
  await removeExamples();
  await fixDupParts().catch(() => {});
  await migrateMarks().catch(() => {});
  // uma vez: criações suas que estavam sem categoria vão para “Minhas receitas”
  if (!prefs().mineCatDone) { for (const r of S.recipes.filter(x => x.mine && !x.category)) await save('recipes', { ...r, category: MINE_CAT }, { keepTime: true }); await setPref('mineCatDone', true); }
  await loadBiz();
  await sync.handleRedirect();
  render();
  const sharing = new URLSearchParams(location.search).has('compartilhado');
  handleShare();
  sync.start();
  if (!sharing) setTimeout(() => showNews().catch(() => {}), 900);
  if ('serviceWorker' in navigator) {
    // quando uma versão nova do app assume, recarrega uma vez para já usar o código novo
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded && !dlg.open) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
  }
})();
