// Idioma do app.
// O app é escrito em português; este módulo troca os textos da tela pelo idioma escolhido.
// Cada idioma é um arquivo (en.js…) com { textos: { 'português': 'tradução' }, padroes: [[regex, troca]] }.
// O que vai para o Obsidian (notas, propriedades) continua sempre em português.
import EN from './en.js';
import ES from './es.js';
import ZH from './zh.js';
import RU from './ru.js';
import JA from './ja.js';

export const LANGS = [['pt', 'Português'], ['en', 'English'], ['es', 'Español'], ['zh', '中文'], ['ru', 'Русский'], ['ja', '日本語']];
const LOCALES = { pt: 'pt-BR', en: 'en-US', es: 'es-ES', zh: 'zh-CN', ru: 'ru-RU', ja: 'ja-JP' };
const PACKS = { en: EN, es: ES, zh: ZH, ru: RU, ja: JA };

const saved = (() => { try { return localStorage.getItem('lang'); } catch { return null; } })();
export let LANG = LOCALES[saved] && (saved === 'pt' || PACKS[saved]) ? saved : 'pt';
export let LOCALE = LOCALES[LANG];
export const langChosen = () => !!saved;
// primeira abertura: sugere o idioma do celular
export function suggestLang() { const n = (navigator.language || '').slice(0, 2); return PACKS[n] ? n : 'pt'; }
export function setLang(l) { try { localStorage.setItem('lang', l); } catch {} }

const PACK = PACKS[LANG];
const DICT = new Map(PACK ? Object.entries(PACK.textos).map(([k, v]) => [norm(k), v]) : []);
const PATS = PACK?.padroes || [];
function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }

// traduz um texto inteiro; devolve null se não souber
function look(k) {
  if (DICT.has(k)) return DICT.get(k);
  for (const [re, rep] of PATS) {
    const m = k.match(re);
    if (m) return typeof rep === 'function' ? rep(m, tr) : k.replace(re, rep);
  }
  // "Não consegui salvar: motivo" → traduz a parte antes dos dois pontos e o motivo, se souber
  const c = k.match(/^(.+?:)\s+(.+)$/);
  if (c && DICT.has(c[1])) return DICT.get(c[1]) + ' ' + (look(c[2]) ?? c[2]);
  // "Mandala · tema automático": traduz cada pedaço
  if (k.includes(' · ')) { const ps = k.split(' · '), r = ps.map(x => look(x) ?? x); if (r.some((x, i) => x !== ps[i])) return r.join(' · '); }
  return null;
}
export function tr(s) {
  if (!PACK || s == null || s === '') return s;
  const k = norm(s); if (!k) return s;
  const r = look(k);
  return r == null ? s : r;
}

/* ---------- tela ---------- */
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
const SKIP = 'textarea,script,style,[translate=no],[contenteditable=true],.rd-page';
function doText(n) {
  const v = n.nodeValue; if (!v || !/[A-Za-zÀ-ú]/.test(v)) return;
  const p = n.parentElement; if (!p || p.closest(SKIP)) return;
  const k = norm(v), r = look(k); if (r == null || r === k) return;
  // <option> sem value usa o texto como valor: guarda o original para o formulário salvar em português
  if (p.tagName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', k);
  n.nodeValue = v.match(/^\s*/)[0] + r + v.match(/\s*$/)[0];
}
function doAttrs(el) {
  if (el.closest('[translate=no],.rd-page')) return;
  for (const a of ATTRS) { const v = el.getAttribute(a); if (v && /[A-Za-zÀ-ú]/.test(v)) { const r = look(norm(v)); if (r != null && r !== v) el.setAttribute(a, r); } }
  if (el.tagName === 'INPUT' && /^(button|submit)$/.test(el.type) && el.value) { const r = look(norm(el.value)); if (r != null) el.value = r; }
}
export function translateTree(root) {
  if (!PACK || !root) return;
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1) return;
  doAttrs(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? doText(n) : doAttrs(n);
}
export function startTranslating() {
  document.documentElement.lang = LOCALE;
  if (!PACK) return;
  translateTree(document.body);
  document.title = tr(document.title);
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(translateTree);
      else if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttrs(m.target);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
