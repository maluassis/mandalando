// Catálogo de vendas e portfólio: escolher projetos e gerar uma página (HTML, com as fotos dentro) para compartilhar,
// com botão para salvar como PDF. A pessoa escolhe o que entra; pode criar campos próprios (ex.: Tamanho, Lavagem).
//   meta 'catalog': { kind: 'portfolio'|'vendas', title, intro, show: {...}, nfotos, fields: [{ id, name }], contact: { name, whats, insta }, picked: [ids] }
//   projeto.cat: { desc, price, situ, photos: [ids], fields: { id: valor } }
import { tr } from './i18n.js';

const SHOW = [['fotos', 'Fotos'], ['desc', 'Nome e descrição'], ['mats', 'Materiais'], ['tempo', 'Tempo e datas'], ['credito', 'Crédito da receita'], ['contato', 'Seu contato'], ['preco', 'Preço', 'vendas'], ['situ', 'Situação da peça', 'vendas']];
const SITU = [['pronta', 'Pronta para entrega'], ['encomenda', 'Sob encomenda'], ['vendida', 'Vendida']];
const NFOTOS = [[1, '1 foto'], [3, 'Até 3 fotos'], [6, 'Até 6 fotos'], [99, 'Todas']];

export function createCatalog(api) {
  const { S, save, setMeta, esc, toast, openDlg, render, uid, imgUrl, $, $$, dlg, fmtMin, minutesOf, photosOf, coverOf, fmtDate, shrink, blobToDataUrl, priceOf, LOCALE } = api;
  const cfg = () => {
    const c = S.meta.catalog || {};
    return { kind: 'portfolio', title: '', intro: '', nfotos: 3, fields: [], contact: {}, picked: null, ...c,
      show: { fotos: true, desc: true, mats: true, tempo: false, credito: true, contato: true, preco: true, situ: true, ...(c.show || {}) } };
  };
  const put = v => setMeta('catalog', Object.fromEntries(Object.entries({ ...cfg(), ...v }).filter(([k]) => k !== 'id')));
  const projs = () => S.projects.filter(p => !p.deleted).sort((a, b) => (a.status === 'finalizado' ? 0 : 1) - (b.status === 'finalizado' ? 0 : 1) || (b.endDate || '').localeCompare(a.endDate || '') || (b.updatedAt || 0) - (a.updatedAt || 0));
  const picked = () => { const c = cfg(); return c.picked ? c.picked.filter(id => S.projects.some(p => p.id === id)) : projs().filter(p => p.status === 'finalizado').map(p => p.id); };
  const cat = p => ({ desc: p.notes || '', price: '', situ: p.status === 'finalizado' ? 'pronta' : 'encomenda', photos: null, fields: {}, ...(p.cat || {}) });
  const photosFor = (p, n) => { const c = cat(p), all = photosOf(p.id).filter(f => f.blob); const cov = coverOf(p);
    const list = c.photos ? c.photos.map(id => all.find(f => f.id === id)).filter(Boolean) : [cov, ...all.filter(f => f !== cov && f.final), ...all.filter(f => f !== cov && !f.final)].filter(Boolean);
    return list.slice(0, n); };
  const defTitle = k => k === 'vendas' ? 'Catálogo de peças' : 'Meu portfólio de crochê';
  const situName = k => SITU.find(x => x[0] === k)?.[1] || '';

  /* ---------- tela ---------- */
  function view() {
    const c = cfg(), sel = new Set(picked()), list = projs();
    const showRow = ([k, n, only]) => only && only !== c.kind ? '' : `<label class="ck"><input type="checkbox" data-catshow="${k}" ${c.show[k] ? 'checked' : ''}> ${n}</label>`;
    return `<header class="sethead band"><div><a class="chip onink" href="#projetos">‹ Projetos</a><h1 style="margin-top:10px">Catálogo e portfólio</h1><p class="ssub">Escolha as peças e o que entra. O app monta uma página para compartilhar ou salvar em PDF.</p></div>${api.mandala('spin')}</header>
    <section class="band catb">
      <div class="card"><h2>Tipo</h2><div class="chips wrap">${[['portfolio', 'Portfólio'], ['vendas', 'Catálogo de vendas']].map(([k, n]) => `<button class="chip" data-act="catkind" data-v="${k}" aria-pressed="${c.kind === k}">${n}</button>`).join('')}</div>
        <p class="hint">${c.kind === 'vendas' ? 'Com preço, situação de cada peça e como pedir.' : 'Para mostrar seu trabalho à família e amigas, sem preço.'}</p>
        <label class="f">Título<input data-catin="title" value="${esc(c.title)}" placeholder="${defTitle(c.kind)}"></label>
        <label class="f">Apresentação<textarea data-catin="intro" rows="2" placeholder="Ex.: Peças feitas à mão, uma a uma.">${esc(c.intro)}</textarea></label></div>
      <div class="card"><div class="sechead"><h2>Peças <small class="muted">${sel.size}/${list.length}</small></h2><span class="shacts"><button class="btn small ghost" data-act="catall">${sel.size === list.length ? 'Desmarcar todas' : 'Marcar todas'}</button></span></div>
        ${list.length ? `<ul class="catlist">${list.map(p => { const k = cat(p), ph = photosFor(p, 1)[0], pr = k.price || (c.kind === 'vendas' ? priceOf(p) : '');
          return `<li class="${sel.has(p.id) ? 'on' : ''}"><label class="catpick"><input type="checkbox" data-catpick="${p.id}" ${sel.has(p.id) ? 'checked' : ''}>${ph ? `<img src="${imgUrl(ph)}" alt="">` : '<span class="catph"></span>'}
            <span><b translate="no">${esc(p.name)}</b><small>${esc([api.statusName(p.status), c.kind === 'vendas' && situName(k.situ), c.kind === 'vendas' && pr].filter(Boolean).join(' · '))}</small></span></label>
            <button class="btn small ghost" data-act="catpiece" data-id="${p.id}">Editar</button></li>`; }).join('')}</ul>` : '<p class="muted">Cadastre projetos para montar o catálogo.</p>'}
      </div>
      <div class="card"><h2>O que entra</h2><div class="catshow">${SHOW.map(showRow).join('')}
        ${c.fields.map(f => `<span class="catfield"><label class="ck"><input type="checkbox" data-catshow="f:${f.id}" ${c.show['f:' + f.id] !== false ? 'checked' : ''}> <span translate="no">${esc(f.name)}</span></label><button type="button" class="btn icon small ghost" data-act="catfdel" data-id="${f.id}" aria-label="Apagar campo">×</button></span>`).join('')}</div>
        <button class="btn small" data-act="catfadd">+ Criar campo</button><p class="hint">Campos seus aparecem em todas as peças (ex.: Tamanho, Lavagem, Cores disponíveis). O valor de cada peça você preenche em Editar.</p>
        ${c.show.fotos ? `<label class="f">Fotos por peça<select data-catin="nfotos">${NFOTOS.map(([n, l]) => `<option value="${n}" ${+c.nfotos === n ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}</div>
      ${c.show.contato ? `<div class="card"><h2>Seu contato</h2><label class="f">Nome<input data-catin="contact.name" value="${esc(c.contact.name || S.meta.user?.name || '')}" placeholder="Como quer aparecer"></label>
        <div class="row2"><label class="f">WhatsApp<input data-catin="contact.whats" inputmode="tel" value="${esc(c.contact.whats || '')}" placeholder="+55 11 91234-5678"></label>
        <label class="f">Instagram<input data-catin="contact.insta" value="${esc(c.contact.insta || '')}" placeholder="@seuperfil"></label></div></div>` : ''}
      <div class="actions catgo"><button class="btn" data-act="catview" ${sel.size ? '' : 'disabled'}>Ver como fica</button><button class="btn" data-act="catpdf" ${sel.size ? '' : 'disabled'}>Salvar PDF</button><button class="btn primary" data-act="catshare" ${sel.size ? '' : 'disabled'}>Compartilhar</button></div>
    </section>`;
  }

  // campos de texto: grava ao sair do campo (sem redesenhar a tela)
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset?.catin) {
      const k = t.dataset.catin, c = cfg();
      if (k.startsWith('contact.')) put({ contact: { ...c.contact, [k.slice(8)]: t.value.trim() } });
      else { put({ [k]: k === 'nfotos' ? +t.value : t.value.trim() }); }
    } else if (t.dataset?.catshow) { const c = cfg(); put({ show: { ...c.show, [t.dataset.catshow]: t.checked } }).then(render); }
    else if (t.dataset?.catpick) { const s = new Set(picked()); t.checked ? s.add(t.dataset.catpick) : s.delete(t.dataset.catpick); put({ picked: projs().map(p => p.id).filter(id => s.has(id)) }).then(render); }
  });

  /* ---------- editar a peça para o catálogo ---------- */
  function piece(id) {
    const p = S.projects.find(x => x.id === id); if (!p) return;
    const c = cfg(), k = cat(p), all = photosOf(p.id).filter(f => f.blob), chosen = new Set(photosFor(p, 99).map(f => f.id));
    const bizPrice = priceOf(p);
    openDlg(`<form class="dform"><h2 translate="no">${esc(p.name)}</h2><p class="hint">Só muda o que aparece no catálogo; o projeto continua igual.</p>
      <label class="f">Descrição<textarea name="desc" rows="3" placeholder="Conte sobre a peça: para quem, tamanho, cuidados…">${esc(k.desc)}</textarea></label>
      ${c.kind === 'vendas' ? `<div class="row2"><label class="f">Preço<input name="price" value="${esc(k.price)}" placeholder="${esc(bizPrice || 'Ex.: R$ 120,00')}"></label>
        <label class="f">Situação<select name="situ">${SITU.map(([v, n]) => `<option value="${v}" ${k.situ === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
        ${bizPrice ? `<p class="hint">Vazio usa o preço do Negócios: ${esc(bizPrice)}.</p>` : ''}` : ''}
      ${c.fields.map(f => `<label class="f"><span translate="no">${esc(f.name)}</span><input name="f-${f.id}" value="${esc(k.fields[f.id] || '')}"></label>`).join('')}
      ${all.length ? `<div class="f"><span>Fotos <small class="muted">(a primeira marcada vira a capa)</small></span><div class="catphotos">${all.map(f => `<label><input type="checkbox" name="ph" value="${f.id}" ${chosen.has(f.id) ? 'checked' : ''}><img src="${imgUrl(f)}" alt=""></label>`).join('')}</div></div>` : '<p class="muted">Este projeto ainda não tem fotos.</p>'}
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
      async fd => {
        const ph = fd.getAll('ph');
        const fields = Object.fromEntries(c.fields.map(f => [f.id, String(fd.get('f-' + f.id) || '').trim()]));
        const next = { ...k, desc: String(fd.get('desc') || '').trim(), fields, photos: all.length ? ph : null };
        if (c.kind === 'vendas') { next.price = String(fd.get('price') || '').trim(); next.situ = fd.get('situ'); }
        await save('projects', { ...p, cat: next }, { remote: true, keepTime: true });
        toast('Peça salva no catálogo'); render();
      });
  }

  /* ---------- gerar a página ---------- */
  const resolve = v => { const d = document.createElement('i'); d.style.color = `var(${v})`; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; };
  async function build() {
    const c = cfg(), kind = c.kind, sh = k => !!c.show[k] && (!SHOW.find(x => x[0] === k)?.[2] || SHOW.find(x => x[0] === k)[2] === kind);
    const T = tr, list = picked().map(id => S.projects.find(p => p.id === id)).filter(Boolean);
    const col = Object.fromEntries(['--top', '--top-ink', '--acc', '--ink', '--bg', '--card', '--line', '--muted', '--link'].map(v => [v, resolve(v)]));
    const mandala = await fetch('icons/mandala.png').then(r => r.blob()).then(blobToDataUrl).catch(() => '');
    // fotos menores quando há muitas peças: o arquivo precisa caber no WhatsApp (menos de 10 MB)
    const nPieces = Math.max(1, list.length || 1);
    let px = Math.round(Math.max(360, Math.min(1000, 1000 * Math.sqrt(40 / nPieces))));
    const small = async (blob, max, q) => {
      try {
        const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
        const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), cv = document.createElement('canvas');
        cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
        cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
        return await new Promise(r => cv.toBlob(b => r(b || blob), 'image/jpeg', q));
      } catch { return blob; }
    };
    const img = async (f, i) => blobToDataUrl(await small(f.blob, i ? Math.round(px * 0.45) : px, 0.72));
    // mede o total e, se passar do limite, encolhe as fotos e tenta de novo
    const BUDGET = 7 * 1048576, picsOf = new Map();
    if (sh('fotos')) for (let pass = 0; pass < 3; pass++) {
      picsOf.clear(); let total = 0;
      for (const p of list) { const u = await Promise.all(photosFor(p, +c.nfotos || 3).map(img)); picsOf.set(p.id, u); total += u.reduce((t, x) => t + x.length, 0); }
      if (total <= BUDGET || px <= 200) break;
      px = Math.max(200, Math.floor(px * Math.sqrt(BUDGET / total) * 0.95));
    }
    const pieces = [];
    for (const p of list) {
      const k = cat(p), pics = picsOf.get(p.id) || [];
      const pt = p.pattern || {}, min = minutesOf(p.id);
      const rows = [];
      if (sh('mats')) {
        const ys = (p.yarns || []).map(y => [y.brand, y.color].filter(Boolean).join(' · ')).filter(Boolean);
        if (ys.length) rows.push([T('Linhas'), ys.join('; ')]);
        if (p.hooks) rows.push([T('Agulha'), p.hooks]);
      }
      if (sh('tempo')) { if (min) rows.push([T('Tempo de trabalho'), fmtMin(min)]); if (p.endDate) rows.push([T('Pronta em'), fmtDate(p.endDate)]); }
      for (const f of c.fields) if (c.show['f:' + f.id] !== false && k.fields[f.id]) rows.push([f.name, k.fields[f.id]]);
      const credit = sh('credito') && (pt.title || pt.author) ? [[pt.title && `“${pt.title}”`, pt.author].filter(Boolean).join(', '), pt.source && `(${T(pt.source)})`].filter(Boolean).join(' ') : '';
      const price = sh('preco') ? (k.price || priceOf(p)) : '';
      pieces.push(`<article class="pc">${pics.length ? `<div class="ph"><img src="${pics[0]}" alt="">${pics.length > 1 ? `<div class="more">${pics.slice(1).map(u => `<img src="${u}" alt="">`).join('')}</div>` : ''}</div>` : ''}
        <div class="tx"><h2>${esc(p.name)}</h2>${sh('situ') && k.situ ? `<span class="st ${k.situ}">${esc(T(situName(k.situ)))}</span>` : ''}${price ? `<p class="pr">${esc(price)}</p>` : ''}
        ${sh('desc') && k.desc ? `<p class="ds">${esc(k.desc).replace(/\n/g, '<br>')}</p>` : ''}
        ${rows.length ? `<dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>` : ''}
        ${credit ? `<p class="cr">${esc(T('Receita'))}: ${esc(credit)}</p>` : ''}</div></article>`);
    }
    const ct = c.contact || {}, wa = (ct.whats || '').replace(/\D/g, ''), ig = (ct.insta || '').replace(/^@/, '').trim();
    const contact = sh('contato') && (ct.name || wa || ig) ? `<footer class="ct"><h2>${esc(T(kind === 'vendas' ? 'Como pedir' : 'Contato'))}</h2>${ct.name ? `<p><b>${esc(ct.name)}</b></p>` : ''}
      <p class="ln">${wa ? `<a href="https://wa.me/${wa}">WhatsApp ${esc(ct.whats)}</a>` : ''}${ig ? `<a href="https://instagram.com/${encodeURIComponent(ig)}">Instagram @${esc(ig)}</a>` : ''}</p></footer>` : '';
    const title = c.title || T(defTitle(kind));
    return `<!DOCTYPE html><html lang="${LOCALE}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>
:root{--top:${col['--top']};--topink:${col['--top-ink']};--acc:${col['--acc']};--ink:${col['--ink']};--bg:${col['--bg']};--card:${col['--card']};--line:${col['--line']};--muted:${col['--muted']};--link:${col['--link']};color-scheme:light}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Nunito,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
h1,h2{font-family:Comfortaa,Nunito,system-ui,sans-serif;font-weight:700;line-height:1.2;margin:0}
header{background:var(--top);color:var(--topink);padding:32px 20px 28px;display:grid;grid-template-columns:1fr 110px;gap:16px;align-items:center}
header>div{max-width:780px}header h1{font-size:clamp(26px,6vw,40px)}header p{margin:10px 0 0;font-weight:700;white-space:pre-line}
.mand{width:110px;aspect-ratio:1;background:var(--acc);-webkit-mask:url(${mandala}) center/contain no-repeat;mask:url(${mandala}) center/contain no-repeat}
main{max-width:980px;margin:0 auto;padding:20px 16px 8px;display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:18px}
.pc{background:var(--card);border:1px solid var(--line);border-radius:22px;overflow:hidden;break-inside:avoid;page-break-inside:avoid;display:flex;flex-direction:column}
.ph img{display:block;width:100%;aspect-ratio:4/5;object-fit:cover}.more{display:grid;grid-template-columns:repeat(auto-fill,minmax(70px,1fr));gap:4px;padding:4px}.more img{aspect-ratio:1;border-radius:10px}
.tx{padding:14px 16px 18px}.tx h2{font-size:20px}.st{display:inline-block;margin-top:8px;padding:2px 10px;border-radius:999px;font-size:13px;font-weight:800;background:color-mix(in srgb,var(--acc) 22%,var(--card));color:var(--link)}
.st.vendida{background:var(--line);color:var(--muted)}.pr{font:700 22px Comfortaa,Nunito,sans-serif;color:var(--link);margin:8px 0 0}
.ds{margin:10px 0 0}dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:12px 0 0;font-size:14px}dt{color:var(--muted);font-weight:800}dd{margin:0}
.cr{margin:12px 0 0;font-size:13px;color:var(--muted)}
.ct{max-width:980px;margin:12px auto 0;padding:20px;text-align:center}.ct .ln{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.ct a{color:var(--link);font-weight:800;text-decoration:none;border:1.5px solid var(--line);border-radius:999px;padding:8px 16px;background:var(--card)}
.made{text-align:center;color:var(--muted);font-size:12px;padding:10px 0 28px}
.pdf{position:fixed;right:14px;bottom:14px;border:0;border-radius:999px;padding:12px 18px;font:800 15px Nunito,system-ui,sans-serif;background:var(--ink);color:var(--bg);box-shadow:0 6px 18px rgb(0 0 0/.25);cursor:pointer}
@media print{.pdf{display:none}body{background:#fff}main{grid-template-columns:repeat(2,1fr)}header,.pc,.st,.mand{-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{margin:12mm}}
</style></head><body>
<header><div><h1>${esc(title)}</h1>${c.intro ? `<p>${esc(c.intro)}</p>` : ''}</div>${mandala ? '<span class="mand"></span>' : ''}</header>
<main>${pieces.join('\n')}</main>
${contact}
<p class="made">${esc(T('Feito à mão'))} · Mandalando</p>
<button class="pdf" onclick="print()">${esc(T('Salvar como PDF'))}</button>
<script>if(location.hash==='#pdf')addEventListener('load',()=>setTimeout(print,400));if(window!==top)document.querySelector('.pdf')?.remove()</script>
</body></html>`;
  }
  const fileName = () => { const c = cfg(); return `${(c.title || tr(defTitle(c.kind))).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'catalogo'}.html`; };
  // prévia dentro do app: no app instalado (Android) uma aba nova não abre a página montada aqui e fica em branco
  async function preview() {
    toast('Montando o catálogo…');
    const html = await build();
    document.getElementById('catprev')?.remove();
    const box = document.createElement('div'); box.id = 'catprev'; box.className = 'catprev';
    box.innerHTML = `<div class="cpbar"><button type="button" class="btn small ghost" data-x>✕ Fechar</button><span></span><button type="button" class="btn small" data-p>Salvar PDF</button><button type="button" class="btn small primary" data-s>Enviar…</button></div><iframe title="Prévia"></iframe>`;
    document.body.append(box);
    const fr = box.querySelector('iframe'); fr.srcdoc = html;
    const close = () => { box.remove(); removeEventListener('popstate', onPop); };
    const onPop = () => close();
    history.pushState({ catprev: 1 }, ''); addEventListener('popstate', onPop);
    box.querySelector('[data-x]').onclick = () => history.back();
    box.querySelector('[data-p]').onclick = () => makePdf();
    box.querySelector('[data-s]').onclick = () => share();
  }
  // PDF de verdade, montado no aparelho (a impressão por aba nova fica em branco no app instalado)
  const loadScript = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = no; document.head.append(el); });
  async function makePdf() {
    toast('Montando o PDF…');
    let frame;
    try {
      await Promise.all([loadScript('vendor/pdfmake/jspdf.umd.min.js'), loadScript('vendor/pdfmake/html2canvas-pro.min.js')]);
      const html = (await build()).replace(/<button class="pdf"[^>]*>.*?<\/button>/, '');
      const W = 794;
      frame = document.createElement('iframe');
      frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${W}px;height:1200px;border:0;visibility:hidden`;
      document.body.append(frame);
      await new Promise(ok => { frame.onload = ok; frame.srcdoc = html; });
      const doc = frame.contentDocument;
      await Promise.race([doc.fonts?.ready, new Promise(ok => setTimeout(ok, 4000))]);
      await Promise.race([Promise.all([...doc.images].map(im => { im.loading = 'eager'; return im.complete ? 0 : new Promise(ok => { im.onload = im.onerror = ok; }); })), new Promise(ok => setTimeout(ok, 8000))]);
      const body = doc.body, fullH = Math.ceil(doc.documentElement.scrollHeight);
      frame.style.height = fullH + 'px';
      const scale = 1.5, M = 24, pageH = Math.floor(W * 297 / 210) - M * 2, bg = getComputedStyle(body).backgroundColor || '#fff';
      // corta entre as peças, nunca no meio de uma
      const blocks = [...doc.querySelectorAll('header,.pc,.made,h2')].map(el => { const b = el.getBoundingClientRect(); return [b.top, b.bottom]; });
      const lastH = Math.min(fullH, Math.max(0, ...blocks.map(([, b]) => b)) + 24);
      const cuts = []; let y = 0;
      while (y < lastH - 4) {
        let end = Math.min(y + pageH, lastH);
        if (end < lastH) { const cross = blocks.filter(([t, b]) => t < end && b > end && t > y + 80); if (cross.length) end = Math.min(...cross.map(([t]) => t)) - 4; }
        cuts.push([y, end]); y = end;
      }
      const { jsPDF } = window.jspdf, pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
      const PW = pdf.internal.pageSize.getWidth(), PH = pdf.internal.pageSize.getHeight(), k = PW / W;
      // uma folha por vez: com muitas peças, a página inteira numa imagem só passa do limite do celular
      for (const [n, [a, b]] of cuts.entries()) {
        if (n) pdf.addPage();
        toast(`Montando o PDF… ${n + 1}/${cuts.length}`);
        const pc = await window.html2canvas(body, { scale, x: 0, y: a, width: W, height: b - a, windowWidth: W, windowHeight: fullH, backgroundColor: bg, useCORS: true, logging: false });
        pdf.setFillColor(bg); pdf.rect(0, 0, PW, PH, 'F');
        pdf.addImage(pc.toDataURL('image/jpeg', 0.72), 'JPEG', 0, M * k, PW, (b - a) * k);
      }
      api.pdfReady(new File([pdf.output('blob')], fileName().replace(/\.html$/, '.pdf'), { type: 'application/pdf' }));
    } catch (e) { console.error(e); toast('Não consegui montar o PDF.'); }
    finally { frame?.remove(); }
  }
  async function open(pdf) {
    const w = window.open('', '_blank'); // abre já, no toque, para o navegador não bloquear
    toast('Montando o catálogo…');
    const html = await build();
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' })) + (pdf ? '#pdf' : '');
    if (w) w.location.href = url; else location.href = url;
    if (pdf) toast('No menu da impressão, escolha “Salvar como PDF”.');
  }
  async function share() {
    toast('Montando o catálogo…');
    const html = await build(), file = new File([html], fileName(), { type: 'text/html' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: cfg().title || tr(defTitle(cfg().kind)) }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove();
    toast('Catálogo salvo nos downloads. Envie o arquivo pelo WhatsApp ou e-mail.');
  }

  return {
    view, build,
    acts: {
      catkind: el => put({ kind: el.dataset.v }).then(render),
      catall: () => { const all = projs().map(p => p.id); put({ picked: picked().length === all.length ? [] : all }).then(render); },
      catpiece: el => piece(el.dataset.id),
      catfadd: () => openDlg(`<form class="dform"><h2>Criar campo</h2><label class="f">Nome do campo<input name="n" required placeholder="Ex.: Tamanho, Lavagem, Cores disponíveis"></label>
        <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Criar</button></div></form>`,
        async fd => { const n = String(fd.get('n') || '').trim(); if (!n) return false; const c = cfg(); await put({ fields: [...c.fields, { id: uid(), name: n }] }); render(); }),
      catfdel: el => { const c = cfg(), f = c.fields.find(x => x.id === el.dataset.id); api.ask(`Apagar o campo “${f?.name}”? Os valores preenchidos nas peças deixam de aparecer.`, 'Apagar').then(ok => ok && put({ fields: c.fields.filter(x => x.id !== el.dataset.id) }).then(render)); },
      catview: () => preview(),
      catpdf: () => makePdf(),
      catshare: () => share(),
    },
  };
}
