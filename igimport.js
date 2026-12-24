import { tr, LOCALE } from './i18n.js';
// Importar fotos de projetos a partir do arquivo de dados do Instagram ("Baixar suas informações", formato JSON).
// Tudo acontece no aparelho: o ZIP é lido aos pedaços (pode ter centenas de MB) e só as fotos escolhidas são extraídas.

/* ---------- leitor de ZIP (central directory + deflate-raw) ---------- */
const u16 = (v, o) => v.getUint16(o, true), u32 = (v, o) => v.getUint32(o, true);
const u64 = (v, o) => u32(v, o) + u32(v, o + 4) * 2 ** 32;
const bytes = async (file, a, b) => new DataView(await file.slice(a, b).arrayBuffer());
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', heic: 'image/heic', mp4: 'video/mp4', json: 'application/json' };

async function readZip(file) {
  const tailLen = Math.min(file.size, 65557), tailAt = file.size - tailLen, tail = await bytes(file, tailAt, file.size);
  let e = -1;
  for (let i = tailLen - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('nozip');
  let count = u16(tail, e + 10), cdSize = u32(tail, e + 12), cdAt = u32(tail, e + 16);
  if (cdAt === 0xffffffff || count === 0xffff) { // zip64
    const loc = e - 20;
    if (loc >= 0 && u32(tail, loc) === 0x07064b50) {
      const z = await bytes(file, u64(tail, loc + 8), u64(tail, loc + 8) + 56);
      count = u64(z, 32); cdSize = u64(z, 40); cdAt = u64(z, 48);
    }
  }
  const cd = await bytes(file, cdAt, cdAt + cdSize), dec = new TextDecoder(), out = new Map();
  for (let p = 0, n = 0; n < count && p + 46 <= cd.byteLength; n++) {
    if (u32(cd, p) !== 0x02014b50) break;
    const method = u16(cd, p + 10), nl = u16(cd, p + 28), xl = u16(cd, p + 30), cl = u16(cd, p + 32);
    let comp = u32(cd, p + 20), size = u32(cd, p + 24), off = u32(cd, p + 42);
    const name = dec.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nl));
    for (let x = p + 46 + nl; x < p + 46 + nl + xl;) { // campo extra zip64
      const id = u16(cd, x), len = u16(cd, x + 2); let q = x + 4;
      if (id === 1) { if (size === 0xffffffff) { size = u64(cd, q); q += 8; } if (comp === 0xffffffff) { comp = u64(cd, q); q += 8; } if (off === 0xffffffff) off = u64(cd, q); }
      x += 4 + len;
    }
    if (!name.endsWith('/')) out.set(name, { name, method, comp, size, off, file });
    p += 46 + nl + xl + cl;
  }
  return out;
}
async function entryBlob(en) {
  const h = await bytes(en.file, en.off, en.off + 30);
  const start = en.off + 30 + u16(h, 26) + u16(h, 28), raw = en.file.slice(start, start + en.comp);
  const type = MIME[(en.name.split('.').pop() || '').toLowerCase()] || '';
  if (en.method === 0) return new Blob([raw], { type });
  if (en.method !== 8) throw new Error('method');
  const b = await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
  return new Blob([b], { type });
}

/* ---------- posts do Instagram ---------- */
// o Instagram grava os textos como bytes UTF-8 escapados um por um ("croch\u00c3\u00aa")
const fixText = s => { if (!s || /[^\x00-\xff]/.test(s)) return s || ''; try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, c => c.charCodeAt(0))); } catch { return s; } };
const isImgName = n => /\.(jpe?g|png|webp|gif|heic)$/i.test(n);
const dstr = ts => { const d = new Date(ts * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function collectPosts(entries) {
  const byName = new Map(), bySuffix = new Map();
  for (const [n, en] of entries) { byName.set(n, en); const i = n.indexOf('media/'); if (i >= 0) bySuffix.set(n.slice(i), en); }
  const find = uri => byName.get(uri) || bySuffix.get(uri.slice(Math.max(0, uri.indexOf('media/')))) || null;
  return { find, byName, bySuffix };
}
async function parsePosts(files) {
  const entries = new Map();
  for (const f of files) for (const [n, en] of await readZip(f)) entries.set(n, en);
  const { find, byName } = collectPosts(entries);
  const jsons = [...entries.keys()].filter(n => /(^|\/)(posts(_\d+)?|archived_posts)\.json$/.test(n));
  const posts = [], used = new Set();
  for (const jn of jsons) {
    let data; try { data = JSON.parse(await (await entryBlob(entries.get(jn))).text()); } catch { continue; }
    const list = Array.isArray(data) ? data : Object.values(data).find(Array.isArray) || [];
    for (const it of list) {
      const media = (it.media || []).filter(m => m.uri);
      const imgs = media.filter(m => isImgName(m.uri)).map(m => find(m.uri)).filter(Boolean);
      if (!imgs.length) continue;
      imgs.forEach(en => used.add(en.name));
      const ts = it.creation_timestamp || media[0].creation_timestamp || 0;
      posts.push({ key: media[0].uri, date: ts ? dstr(ts) : '', ts, caption: fixText(it.title || media[0].title || ''), imgs, archived: /archived/.test(jn) });
    }
  }
  // formato HTML (o padrão quando o Instagram não oferece escolha): legenda e data vêm das páginas posts_N.html
  if (!jsons.length) {
    const htmls = [...entries.keys()].filter(n => /(^|\/)(posts(_\d+)?|archived_posts)\.html?$/.test(n));
    const byBase = new Map(); for (const [n, en] of entries) byBase.set(n.split('/').pop(), en);
    for (const hn of htmls) {
      let doc; try { doc = new DOMParser().parseFromString(await (await entryBlob(entries.get(hn))).text(), 'text/html'); } catch { continue; }
      const dir = hn.includes('/') ? hn.slice(0, hn.lastIndexOf('/') + 1) : '';
      const resolve = src => {
        src = decodeURIComponent(src.split(/[?#]/)[0]);
        const parts = (dir + src).split('/'), out = [];
        for (const x of parts) { if (x === '..') out.pop(); else if (x && x !== '.') out.push(x); }
        const full = out.join('/');
        return byName.get(full) || byName.get(src) || find(src) || byBase.get(src.split('/').pop()) || null;
      };
      const mediaEls = [...doc.querySelectorAll('img[src],a[href],video[src],source[src]')].filter(el => isImgName((el.getAttribute('src') || el.getAttribute('href') || '').split(/[?#]/)[0]));
      if (!mediaEls.length) continue;
      // o contêiner dos posts: o elemento com mais filhos que têm foto
      const has = new Map();
      for (const el of mediaEls) for (let a = el.parentElement; a; a = a.parentElement) { if (!a.parentElement) break; const ch = [...a.parentElement.children].indexOf(a); has.set(a.parentElement, (has.get(a.parentElement) || new Set()).add(ch)); }
      let box = null, best = 0;
      for (const [el, set] of has) if (set.size > best || (set.size === best && box && box.contains(el))) { box = el; best = set.size; }
      const blocks = best >= 2 ? [...box.children].filter(c => mediaEls.some(m => c.contains(m))) : [doc.body];
      for (const b of blocks) {
        const imgs = []; for (const m of mediaEls) if (b.contains(m)) { const en = resolve(m.getAttribute('src') || m.getAttribute('href')); if (en && !imgs.includes(en) && !used.has(en.name)) imgs.push(en); }
        if (!imgs.length) continue;
        imgs.forEach(en => used.add(en.name));
        const texts = [...b.querySelectorAll('*')].filter(e => !e.children.length || [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').trim()).filter(Boolean);
        let ts = 0, caption = '';
        for (const t of texts) { const d = !ts && parseDate(t); if (d) ts = d; else if (!caption && t.length > 1) caption = t; }
        let monthOnly = false;
        if (!ts) { monthOnly = true; const m = imgs[0].name.match(/\/(20\d{2})[-_]?(0[1-9]|1[0-2])(?:[-_]?\d{2})?\//); if (m) ts = Date.UTC(+m[1], +m[2] - 1) / 1000; }
        posts.push({ key: imgs[0].name.slice(Math.max(0, imgs[0].name.indexOf('media/'))), date: ts ? dstr(ts) : '', ts, monthOnly: monthOnly && !!ts, caption: fixText(caption), imgs, archived: /archived/.test(hn) });
      }
    }
  }
  // sem JSON nem HTML: cada foto em media/posts vira um post, com o mês da pasta
  for (const [n, en] of entries) {
    if (used.has(n) || !isImgName(n) || !/media\/(posts|archived_posts)\//.test(n)) continue;
    const m = n.match(/\/(20\d{2})[-_]?(0[1-9]|1[0-2])(?:[-_]?\d{2})?\//) || n.match(/(?:^|[^\d])(20\d{2})[-_]?(0[1-9]|1[0-2])[-_]?\d{2}(?:[^\d]|$)/);
    posts.push({ key: n.slice(n.indexOf('media/')), date: m ? `${m[1]}-${m[2]}-01` : '', ts: m ? Date.UTC(+m[1], +m[2] - 1) / 1000 : 0, monthOnly: !!m, caption: '', imgs: [en], archived: false });
  }
  posts.sort((a, b) => b.ts - a.ts);
  posts.html = false;
  posts.noDate = posts.filter(p => !p.date).length;
  return posts;
}
// datas das páginas HTML do Instagram, em inglês ou português ("Jan 06, 2023 3:45 pm", "6 de jan. de 2023 15:45", "06/01/2023")
const MON = { jan: 1, feb: 2, fev: 2, mar: 3, apr: 4, abr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, ago: 8, sep: 9, set: 9, oct: 10, out: 10, nov: 11, dec: 12, dez: 12 };
function parseDate(t) {
  t = t.toLowerCase();
  let m, y, mo, d;
  if ((m = t.match(/\b([a-zç]{3})[a-zç]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/)) && MON[m[1]]) [mo, d, y] = [MON[m[1]], +m[2], +m[3]];
  else if ((m = t.match(/\b(\d{1,2})\s+(?:de\s+)?([a-zç]{3})[a-zç]*\.?\s+(?:de\s+)?(\d{4})\b/)) && MON[m[2]]) [d, mo, y] = [+m[1], MON[m[2]], +m[3]];
  else if ((m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = t.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/))) [d, mo, y] = [+m[1], +m[2], +m[3]];
  else return 0;
  if (y < 2010 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return 0;
  return Date.UTC(y, mo - 1, d, 12) / 1000;
}
const nameFrom = (cap, date, monthOnly) => {
  const first = (cap.split('\n').find(l => l.replace(/[#@]\S+/g, '').trim()) || '').replace(/[#@]\S+/g, '').replace(/\s+/g, ' ').trim();
  if (first) return first.length > 48 ? first.slice(0, 46).replace(/\s+\S*$/, '') + '…' : first;
  // sem barra no nome (a nota do Obsidian não aceita "/"); só o mês quando o dia não é conhecido
  if (!date) return tr('Projeto do Instagram');
  const [y, m, d] = date.split('-').map(Number), dt = new Date(y, m - 1, d || 1);
  // no idioma do app (ex.: "Project from Jan 6, 2023"); a vírgula é trocada porque nomes viram arquivos no Obsidian
  return `${tr('Projeto de')} ${(monthOnly ? dt.toLocaleDateString(LOCALE || 'pt-BR', { month: 'long', year: 'numeric' }) : dt.toLocaleDateString(LOCALE || 'pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })).replace(/\//g, '-')}`;
};

/* ---------- tela ---------- */
export function open(api) {
  const { S, save, removeRec, uid, toast, openDlg, esc, toImage, render, $ } = api;
  const dlg = document.getElementById('dlg');
  openDlg(`<div class="dform igimp"><h2>Importar do Instagram</h2>
    <p>Traga as fotos dos seus projetos já postados: cada post escolhido vira um <b>projeto finalizado</b>, com as fotos, a data do post e a legenda nas anotações.</p>
    <details class="ighelp"><summary>Como baixar seus dados do Instagram</summary>
      <p><a class="btn small" href="https://accountscenter.instagram.com/info_and_permissions/dyi/" target="_blank" rel="noopener">Abrir “Baixar suas informações”</a></p>
      <p class="hint">Ou pelo app:</p><ol>
      <li>No Instagram, abra seu perfil → ☰ → <b>Central de Contas</b> (o quadro da Meta no topo; ou busque “baixar” na lupa).</li>
      <li><b>Suas informações e permissões</b> → <b>Baixar suas informações</b>.</li>
      <li>Escolha <b>Algumas das suas informações</b> → marque <b>Conteúdo</b> (publicações).</li>
      <li><b>Baixar no dispositivo</b>, formato <b>JSON</b>, qualidade da mídia <b>Alta</b>.</li>
      <li>O Instagram avisa por e-mail ou notificação quando o arquivo ZIP estiver pronto (pode levar horas). Baixe e escolha aqui.</li></ol>
      <p class="hint">Os nomes no Instagram mudam de vez em quando; se não achar, procure por “Baixar suas informações”.</p></details>
    <label class="btn primary upl">Escolher o arquivo ZIP<input type="file" accept="*/*" multiple id="igzip"></label>
    <p class="hint">Se o Instagram dividiu em vários ZIPs, escolha todos de uma vez. Dá para pegar do OneDrive ou do Google Drive.</p>
    <div class="actions end"><button type="button" class="btn ghost" data-close>Fechar</button></div></div>`);
  $('#igzip').onchange = async e => {
    const files = [...e.target.files]; if (!files.length) return;
    if (!('DecompressionStream' in window)) return toast('Este navegador não abre arquivos ZIP. Atualize o Chrome e tente de novo.');
    toast('Lendo o arquivo…');
    let posts;
    try { posts = await parsePosts(files); } catch (err) { console.error(err); return toast(err.message === 'nozip' ? 'Esse arquivo não é um ZIP do Instagram' : 'Não consegui ler esse arquivo'); }
    if (!posts.length) return toast('Nenhuma foto de publicação encontrada nesse arquivo');
    pick(posts);
  };

  function pick(posts) {
    const doneKeys = new Set(S.projects.flatMap(p => [p.ig, ...(p.igAll || [])]).filter(Boolean));
    // cada foto do post conta: versões antigas criavam um projeto por foto
    const ikey = en => en.name.slice(Math.max(0, en.name.indexOf('media/')));
    const keysOf = x => [x.key, ...x.imgs.map(ikey)];
    const done = { has: k => { const x = posts.find(y => y.key === k); return x ? keysOf(x).some(q => doneKeys.has(q)) : doneKeys.has(k); } };
    // projetos importados antes sem nome/data (ex.: arquivo HTML lido por uma versão antiga): dá para completar
    const generic = n => /^Projeto do Instagram|^Projeto de \d{1,2}[-/]\d{1,2}[-/]\d{4}|^Instagram project$/.test(n || '');
    const noPhoto = p => !S.photos.some(f => f.projectId === p.id && f.blob);
    const blank = p => !p.startDate || generic(p.name) || noPhoto(p);
    const byKey = new Map(); for (const p of S.projects) for (const k of [p.ig, ...(p.igAll || [])]) if (k) byKey.set(k, p);
    // projeto antigo → post do arquivo (e, se era um projeto por foto, qual foto)
    const link = new Map();
    for (const x of posts) for (const k of keysOf(x)) { const pj = byKey.get(k); if (pj && blank(pj) && !link.has(pj)) link.set(pj, { post: x, only: k === x.key && pj.ig === k ? null : x.imgs.find(en => ikey(en) === k) || null }); }
    // vários projetos antigos do mesmo post (um por foto): fica um só; os outros, vazios, saem
    const extra = new Map();
    for (const [pj, L] of link) {
      const keep = [...link].find(([q, M]) => M.post === L.post)[0];
      if (keep !== pj) { (extra.get(keep) || extra.set(keep, []).get(keep)).push(pj); link.delete(pj); }
    }
    for (const L of link.values()) L.only = null;
    const fixable = [...link.keys()];
    const fixCount = fixable.length + [...extra.values()].reduce((t, a) => t + a.length, 0);
    const nFix = { photo: fixable.filter(noPhoto).length + [...extra.values()].flat().filter(noPhoto).length };

    const sel = new Set(), urls = [];
    openDlg(`<div class="dform igimp igpick"><h2>Escolha os projetos</h2>
      <p class="hint">${posts.length} publicações. Toque nas que são projetos de crochê; o nome pode ser ajustado.</p>
      ${fixable.length ? `<div class="warnbox"><p style="margin:0 0 6px">${fixCount} projeto(s) já importado(s) estão incompletos${nFix.photo ? ` (${nFix.photo} sem foto)` : ''}. Este arquivo tem o que falta.</p><button type="button" class="btn small primary" id="igfix">Completar nomes, datas e fotos</button></div>` : ''}
      ${posts.html ? '<p class="warnbox">Esse arquivo veio no formato HTML, por isso sem legendas e sem datas. Para trazer nomes e datas, peça o arquivo de novo ao Instagram escolhendo o formato JSON.</p>' : ''}
      <div class="crow"><input id="igq" type="search" placeholder="Filtrar pela legenda (ex.: crochê, mandala)" style="flex:1 1 160px"><button type="button" class="btn small" id="igall">Marcar todas</button><button type="button" class="btn small ghost" id="ignone">Desmarcar</button></div>
      <div class="chips wrap igview" role="group" aria-label="Visualização"><span class="hint">Ver:</span><button type="button" class="chip" data-v="nomes">▤ Com nomes</button><button type="button" class="chip" data-v="3">▦ 3</button><button type="button" class="chip" data-v="4">▦ 4</button></div>
      <div class="iggrid">${posts.map((p, i) => `<div class="igit${done.has(p.key) ? ' done' : ''}" data-i="${i}">
        <button type="button" class="igph" data-i="${i}" aria-pressed="false" ${done.has(p.key) ? 'disabled' : ''}><span class="igimg"></span>${p.imgs.length > 1 ? `<span class="ign">${p.imgs.length}</span>` : ''}<span class="igck">✓</span></button>
        <small>${p.date ? p.date.split('-').reverse().join('/') : ''}${done.has(p.key) ? ' · <b>já importado</b>' : ''}</small>
        <input class="igname" data-i="${i}" value="${esc(nameFrom(p.caption, p.date, p.monthOnly))}" aria-label="Nome do projeto" translate="no" ${done.has(p.key) ? 'disabled' : ''}>
        ${p.caption ? `<p class="igcap" translate="no">${esc(p.caption.slice(0, 120))}</p>` : ''}</div>`).join('')}</div>
      <div class="igbar"><label class="ck"><input type="checkbox" id="igmerge"> Juntar as marcadas num projeto só</label>
      <label class="f" id="igmrow" hidden>Nome do projeto<input id="igmname" translate="no"></label>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button type="button" class="btn primary" id="iggo" disabled>Importar</button></div></div></div>`);
    const grid = $('.iggrid'), go = $('#iggo');
    const fx = $('#igfix'); if (fx) fx.onclick = async () => {
      fx.disabled = true; let n = 0;
      for (const pj of fixable) {
        const L = link.get(pj), mine = [...new Set([L.post, ...posts.filter(x => byKey.get(x.key) === pj)])].sort((a, b) => a.ts - b.ts), dates = mine.map(x => x.date).filter(Boolean).sort();
        const cap = mine.find(x => x.caption)?.caption || '';
        const named = generic(pj.name);
        const last = mine[mine.length - 1] || {};
        const notes = pj.notes || mine.filter(x => x.caption).map(x => (mine.length > 1 && x.date ? x.date.split('-').reverse().join('/') + ': ' : '') + x.caption).join('\n\n');
        await save('projects', { ...pj, name: named ? nameFrom(cap, last.date || '', last.monthOnly) : pj.name, startDate: (named ? dates[0] : pj.startDate || dates[0]) || pj.startDate || '', endDate: (named ? dates[dates.length - 1] : pj.endDate || dates[dates.length - 1]) || pj.endDate || '', notes });
        // os projetos repetidos do mesmo post: sem diário próprio, saem (com os registros de foto vazios)
        for (const q of extra.get(pj) || []) {
          const hasOwn = S.sessions.some(x => x.projectId === q.id) || S.photos.some(f => f.projectId === q.id && f.blob);
          if (hasOwn) continue;
          for (const f of S.photos.filter(f => f.projectId === q.id)) await removeRec('photos', f.id);
          await removeRec('projects', q.id);
        }
        const d = pj.endDate || dates[dates.length - 1]; if (d) for (const f of S.photos.filter(f => f.projectId === pj.id && !f.date)) await save('photos', { ...f, date: d });
        // fotos que faltam: o registro sem imagem recebe a foto do arquivo (mantém o mesmo id); as demais entram como novas
        if (noPhoto(pj)) {
          const empty = S.photos.filter(f => f.projectId === pj.id && !f.blob);
          let k = 0;
          for (const x of mine) for (const en of (L.only && x === L.post ? [L.only] : x.imgs)) {
            let b = null; try { b = await toImage(await entryBlob(en)); } catch { }
            if (!b) continue;
            const old = empty[k];
            if (old) await save('photos', { ...old, blob: b, date: old.date || x.date });
            else await save('photos', { id: uid(), projectId: pj.id, blob: b, date: x.date, caption: '', final: k === 0, createdAt: Date.now() + k });
            k++; fx.textContent = `Completando ${n + 1}/${fixable.length}…`;
          }
        }
        n++;
      }
      fx.closest('.warnbox').innerHTML = `<p style="margin:0">${n} projeto(s) completado(s).</p>`; render();
    };
    // visualização da grade (fica lembrada): com nomes ou só fotos, 3 ou 4 por linha
    const setView = v => { grid.dataset.view = v; for (const c of document.querySelectorAll('.igview .chip')) c.setAttribute('aria-pressed', c.dataset.v === v); try { localStorage.setItem('igview', v); } catch { } };
    setView(localStorage.getItem('igview') || 'nomes');
    $('.igview').onclick = e => { const c = e.target.closest('.chip'); if (c) setView(c.dataset.v); };
    const merge = () => $('#igmerge').checked && sel.size > 1;
    const upd = () => {
      go.disabled = !sel.size; go.textContent = merge() ? `Juntar ${sel.size} em 1 projeto` : sel.size ? `Importar (${sel.size})` : 'Importar';
      $('#igmrow').hidden = !merge();
      // nome sugerido: o da publicação mais recente entre as marcadas
      const nm = $('#igmname'); if (merge() && !nm.dataset.typed) { const i = Math.min(...sel); nm.value = grid.querySelector(`.igname[data-i="${i}"]`).value; }
    };
    $('#igmerge').onchange = upd;
    $('#igmname').oninput = e => { e.target.dataset.typed = '1'; };
    const toggle = (i, on) => { const b = grid.querySelector(`.igph[data-i="${i}"]`); if (!b || b.disabled) return; on ? sel.add(i) : sel.delete(i); b.setAttribute('aria-pressed', on); b.closest('.igit').classList.toggle('on', on); };
    grid.onclick = ev => { const b = ev.target.closest('.igph'); if (!b) return; const i = +b.dataset.i; toggle(i, !sel.has(i)); upd(); };
    const visible = () => [...grid.children].filter(el => !el.hidden).map(el => +el.dataset.i);
    $('#igall').onclick = () => { visible().forEach(i => toggle(i, true)); upd(); };
    $('#ignone').onclick = () => { [...sel].forEach(i => toggle(i, false)); upd(); };
    $('#igq').oninput = ev => { const q = ev.target.value.trim().toLowerCase(); for (const el of grid.children) el.hidden = !!q && !posts[+el.dataset.i].caption.toLowerCase().includes(q); };
    // miniaturas só quando aparecem na tela
    const io = new IntersectionObserver(async es => { for (const en of es) if (en.isIntersecting) {
      io.unobserve(en.target); const p = posts[+en.target.dataset.i];
      try { const u = URL.createObjectURL(await entryBlob(p.imgs[0])); urls.push(u); en.target.querySelector('.igimg').style.backgroundImage = `url("${u}")`; } catch { }
    } }, { root: grid, rootMargin: '300px' });
    for (const el of grid.children) io.observe(el);
    const cleanup = () => { io.disconnect(); urls.forEach(u => URL.revokeObjectURL(u)); dlg.removeEventListener('close', cleanup); };
    // o 'close' da tela anterior chega atrasado: só liga depois dele
    setTimeout(() => dlg.addEventListener('close', cleanup), 0);
    go.onclick = async () => {
      const list = [...sel].sort((a, b) => a - b); go.disabled = true;
      let n = 0, imp = 0, ph = 0, bad = 0;
      if (merge()) {
        // um projeto com as fotos de todas: começa na mais antiga, termina na mais recente
        const ps = list.map(i => posts[i]), id = uid(), old = [...ps].reverse();
        const name = $('#igmname').value.trim() || grid.querySelector(`.igname[data-i="${list[0]}"]`).value.trim() || nameFrom(ps[0].caption, ps[0].date, ps[0].monthOnly);
        const dates = ps.map(p => p.date).filter(Boolean).sort();
        const notes = old.filter(p => p.caption).map(p => `${p.date ? p.date.split('-').reverse().join('/') + ': ' : ''}${p.caption}`).join('\n\n');
        const shots = [];
        for (const p of ps) {
          go.textContent = `Importando ${++n}/${list.length}…`;
          for (const en of p.imgs) { try { const b = await toImage(await entryBlob(en)); b ? shots.push([b, p.date]) : bad++; } catch { bad++; } }
        }
        if (shots.length) {
          await save('projects', { id, createdAt: Date.now(), name, status: 'finalizado', startDate: dates[0] || '', endDate: dates[dates.length - 1] || '', pattern: { source: '', title: '', author: '', link: '' }, yarns: [], hooks: '', notes, counters: { rows: 0, stitches: 0, rowGoal: 0, stitchGoal: 0, autoReset: false }, ig: ps[0].key, igAll: ps.map(p => p.key) });
          for (const [k, [blob, date]] of shots.entries()) { await save('photos', { id: uid(), projectId: id, blob, date, caption: '', final: k === 0, createdAt: Date.now() + k }); ph++; }
          imp = 1;
        }
        dlg.close();
        toast(`${imp} projeto(s) importado(s) · ${ph} foto(s)` + (bad ? ` · ${bad} sem abrir` : ''));
        location.hash = '#projetos'; render(); return;
      }
      for (const i of list) {
        const p = posts[i], name = grid.querySelector(`.igname[data-i="${i}"]`).value.trim() || nameFrom(p.caption, p.date, p.monthOnly);
        go.textContent = `Importando ${++n}/${list.length}…`;
        const id = uid(), photos = [];
        for (const en of p.imgs) { try { const b = await toImage(await entryBlob(en)); b ? photos.push(b) : bad++; } catch { bad++; } }
        if (!photos.length) continue;
        imp++;
        await save('projects', { id, createdAt: Date.now(), name, status: 'finalizado', startDate: p.date, endDate: p.date, pattern: { source: '', title: '', author: '', link: '' }, yarns: [], hooks: '', notes: p.caption, counters: { rows: 0, stitches: 0, rowGoal: 0, stitchGoal: 0, autoReset: false }, ig: p.key });
        for (const [k, blob] of photos.entries()) { await save('photos', { id: uid(), projectId: id, blob, date: p.date, caption: '', final: k === 0, createdAt: Date.now() + k }); ph++; }
      }
      dlg.close();
      toast(`${imp} projeto(s) importado(s) · ${ph} foto(s)` + (bad ? ` · ${bad} sem abrir` : ''));
      location.hash = '#projetos'; render();
    };
  }
}
