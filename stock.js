// Estoque: fios, agulhas e aviamentos. Fica só no aparelho (e no backup), não vai para a nuvem.
// Leitor de código de barras pela câmera (BarcodeDetector do Chrome no Android) ou digitando os números.
// Baixa: ao salvar um projeto com material do estoque, a diferença em relação ao que já estava no projeto
// sai do estoque (fios e aviamentos). Agulhas não se gastam: aparecem como "em uso".
//   item: { id, kind: 'fio'|'agulha'|'aviamento', name, brand, color, code, lot, weight, grams, meters,
//           size, material, qty, unit, barcode, place, notes, photo (Blob), img (URL de fora), createdAt }
//   projeto.stockUse: [{ sid, qty }]

export const KINDS = [['fio', 'Fios', 'Fio'], ['agulha', 'Agulhas', 'Agulha'], ['aviamento', 'Aviamentos', 'Aviamento']];
const UNITS = { fio: ['novelo', 'g', 'm'], agulha: ['un'], aviamento: ['un', 'par', 'pacote', 'g', 'm'] };
const UNIT_N = { novelo: ['novelo', 'novelos'], g: ['g', 'g'], m: ['m', 'm'], un: ['un', 'un'], par: ['par', 'pares'], pacote: ['pacote', 'pacotes'] };
const CODE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf'];

export function createStock(api) {
  const { S, save, removeRec, esc, toast, toastUndo, openDlg, ask, go, render, uid, shrink, imgUrl, colorOf, $, $$ } = api;
  const items = () => S.stock;
  const item = id => S.stock.find(i => i.id === id);
  const consumes = i => i.kind !== 'agulha';
  // o idioma da página é definido depois que o módulo carrega: lê na hora de usar
  const LOC = () => document.documentElement.lang || 'pt-BR', DEC = () => (1.5).toLocaleString(LOC()).charAt(1) === ',' ? ',' : '.';
  const fmtQ = (n, unit) => { const v = +(+n || 0).toFixed(2); const u = UNIT_N[unit] || [unit || '', unit || '']; return `${v.toLocaleString(LOC(), { maximumFractionDigits: 2 })} ${v === 1 ? u[0] : u[1]}`.trim(); };
  const qIn = v => String(v ?? '').replace('.', DEC());
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const title = i => i.kind === 'agulha' ? [i.name || 'Agulha', i.size].filter(Boolean).join(' ') : i.kind === 'fio' ? [i.brand, i.name, i.color].filter(Boolean).join(' · ') || 'Fio' : i.name || 'Aviamento';
  const sub = i => (i.kind === 'fio' ? [i.code && `cor ${i.code}`, i.lot && `lote ${i.lot}`, i.weight, i.grams && `${i.grams} g`, i.meters && `${i.meters} m`] : i.kind === 'agulha' ? [i.material] : [i.color]).filter(Boolean).concat(i.place ? [i.place] : []).join(' · ');
  const own = i => !!(i.name || i.brand || i.color);
  const tb = i => `<b${own(i) ? ' translate="no"' : ''}>${esc(title(i))}</b>`;
  const usedIn = id => S.projects.filter(p => (p.stockUse || []).some(u => u.sid === id));
  const thumb = (i, cls = 'sthumb') => i.photo ? `<img class="${cls}" src="${imgUrl(i, 'photo')}" alt="">` : i.img ? `<img class="${cls}" src="${esc(i.img)}" alt="" referrerpolicy="no-referrer">` : `<span class="${cls} sdot" style="--c:${i.kind === 'fio' ? colorOf(i) : 'var(--p' + (1 + KINDS.findIndex(k => k[0] === i.kind)) + ')'}">${i.kind === 'agulha' ? '╱' : i.kind === 'aviamento' ? '✦' : ''}</span>`;
  const qtyLabel = i => i.kind === 'agulha' ? (usedIn(i.id).some(p => p.status !== 'finalizado') ? `${fmtQ(i.qty, 'un')} · em uso` : fmtQ(i.qty, 'un')) : +i.qty > 0 ? fmtQ(i.qty, i.unit) : 'Acabou';

  /* ---------- telas ---------- */
  let filter = 'todos', query = '';
  function vList() {
    const q = query.trim().toLowerCase();
    const list = items().filter(i => (filter === 'todos' || i.kind === filter) && (!q || [title(i), sub(i), i.barcode, i.notes].join(' ').toLowerCase().includes(q)))
      .sort((a, b) => title(a).localeCompare(title(b), LOC()));
    const groups = KINDS.map(([k, n]) => [n, list.filter(i => i.kind === k)]).filter(([, l]) => l.length);
    return `<header class="sethead band"><div><h1>Estoque</h1><p class="ssub">Fios, agulhas e aviamentos que você tem em casa.</p></div>${api.mandala('spin')}</header>
    <section class="band stock">
      <div class="crow"><button class="btn primary" data-act="stadd">+ Adicionar</button><button class="btn" data-act="stscan">${ICON_SCAN} Escanear código</button></div>
      ${items().length ? `<div class="chips wrap sfilt">${[['todos', 'Todos'], ...KINDS.map(k => [k[0], k[1]])].map(([v, n]) => `<button class="chip" data-act="stfilter" data-v="${v}" aria-pressed="${filter === v}">${n}</button>`).join('')}</div>
      <input class="search" id="stsearch" type="search" placeholder="Buscar por nome, cor, lote ou código" value="${esc(query)}">` : ''}
      ${groups.length ? groups.map(([n, l]) => `<div class="card"><h2>${n} <small class="muted">${l.length}</small></h2><ul class="slist">${l.map(row).join('')}</ul></div>`).join('')
        : items().length ? '<p class="muted" style="margin-top:14px">Nada encontrado.</p>'
        : `<div class="card empty-cont"><h2>Seu estoque está vazio</h2><p>Escaneie o código de barras da etiqueta do fio ou cadastre à mão. Na próxima compra do mesmo fio, escanear já reconhece e soma.</p></div>`}
    </section>`;
  }
  const row = i => `<li><a href="#estoque-${i.id}">${thumb(i)}<span>${tb(i)}<small>${esc(sub(i))}</small></span><strong class="${+i.qty > 0 || i.kind === 'agulha' ? '' : 'out'}">${qtyLabel(i)}</strong></a></li>`;

  function vItem(id) {
    const i = item(id);
    if (!i) return `<section class="band empty"><h2>Item não encontrado</h2><a class="btn" href="#estoque">Estoque</a></section>`;
    const kind = KINDS.find(k => k[0] === i.kind);
    const used = usedIn(i.id);
    const dl = [['Marca', i.brand], ['Cor', i.color], ['Código da cor', i.code], ['Lote', i.lot], ['Espessura / tex', i.weight], ['Peso por novelo', i.grams && `${i.grams} g`], ['Metragem por novelo', i.meters && `${i.meters} m`], ['Tamanho', i.size], ['Material', i.material], ['Onde está guardado', i.place], ['Código de barras', i.barcode]].filter(([, v]) => v);
    return `<header class="sethead band"><div><a class="chip onink" href="#estoque">‹ Estoque</a><h1 style="margin-top:10px"${own(i) ? ' translate="no"' : ''}>${esc(title(i))}</h1></div>${thumb(i, 'shero')}</header>
    <section class="band stock">
      <div class="card sqty"><span class="lbl">${kind[2]}</span>
        <div class="sqrow"><button class="btn icon" data-act="stqty" data-id="${i.id}" data-d="-1" aria-label="Diminuir">−</button><strong>${i.kind === 'agulha' ? fmtQ(i.qty, 'un') : +i.qty > 0 ? fmtQ(i.qty, i.unit) : 'Acabou'}</strong><button class="btn icon" data-act="stqty" data-id="${i.id}" data-d="1" aria-label="Aumentar">+</button></div>
        ${i.kind === 'agulha' ? '<p class="hint">Agulhas não saem do estoque quando usadas num projeto: aparecem como “em uso”.</p>' : '<p class="hint">Sai do estoque sozinho quando você usa num projeto.</p>'}</div>
      ${dl.length ? `<div class="card"><dl class="kv">${dl.map(([k, v]) => `<dt>${k}</dt><dd translate="no">${esc(v)}</dd>`).join('')}</dl></div>` : ''}
      ${i.notes ? `<div class="card"><h2>Notas</h2><p class="notes">${esc(i.notes)}</p></div>` : ''}
      <div class="card"><h2>Usado em</h2>${used.length ? `<ul class="slist">${used.map(p => { const u = p.stockUse.find(x => x.sid === i.id); return `<li><a href="#p-${p.id}"><span><b>${esc(p.name)}</b><small>${esc(api.statusName(p.status))}</small></span><strong>${i.kind === 'agulha' ? '' : fmtQ(u.qty, i.unit)}</strong></a></li>`; }).join('')}</ul>` : '<p class="muted">Ainda não foi usado em nenhum projeto.</p>'}</div>
      <div class="actions"><button class="btn primary" data-act="stedit" data-id="${i.id}">✎ Editar</button><button class="btn" data-act="stcopy" data-id="${i.id}">Outro lote</button><span class="sp"></span><button class="btn ghost danger" data-act="stdel" data-id="${i.id}">Excluir</button></div>
    </section>`;
  }

  /* ---------- formulário ---------- */
  function form(kind, init = {}, id = null) {
    const i = { kind, unit: UNITS[kind][0], qty: kind === 'agulha' ? 1 : '', ...init };
    const f = (name, label, ph = '', type = 'text') => `<label class="f">${label}<input name="${name}" ${type === 'num' ? 'inputmode="decimal"' : ''} value="${esc(i[name] ?? '')}" placeholder="${ph}"></label>`;
    const qty = `<div class="row2"><label class="f">${id ? 'Quantidade em estoque' : 'Quantidade'}<input name="qty" inputmode="decimal" value="${esc(qIn(i.qty))}" placeholder="${kind === 'fio' ? '2' : '1'}"></label>
      ${UNITS[kind].length > 1 ? `<label class="f">Unidade<select name="unit">${UNITS[kind].map(u => `<option value="${u}" ${i.unit === u ? 'selected' : ''}>${UNIT_N[u][1]}</option>`).join('')}</select></label>` : ''}</div>`;
    const fields = kind === 'fio'
      ? `${f('brand', 'Marca', 'Ex.: Círculo')}${f('name', 'Linha', 'Ex.: Amigurumi')}<div class="row2">${f('color', 'Cor', 'Ex.: Rosa chá')}${f('code', 'Código da cor', 'Ex.: 3526')}</div>
         <div class="row2">${f('lot', 'Lote')}${f('weight', 'Espessura / tex', 'Ex.: 4 fios')}</div><div class="row2">${f('grams', 'Peso por novelo (g)', '125', 'num')}${f('meters', 'Metragem por novelo (m)', '254', 'num')}</div>${qty}`
      : kind === 'agulha'
      ? `<div class="row2">${f('size', 'Tamanho', 'Ex.: 3,5 mm')}${f('material', 'Material', 'Ex.: alumínio, bambu')}</div>${f('name', 'Nome ou marca', 'Ex.: Tulip Etimo')}${qty}`
      : `${f('name', 'O que é', 'Ex.: olhos de segurança 9 mm')}${f('color', 'Cor ou detalhe', 'Ex.: pretos')}${qty}`;
    openDlg(`<form class="dform"><h2>${id ? 'Editar' : 'Novo'}: ${KINDS.find(k => k[0] === kind)[2]}</h2>
      ${i.img && !i.photo ? `<img class="slookup" src="${esc(i.img)}" alt="" referrerpolicy="no-referrer">` : ''}
      ${fields}
      ${f('place', 'Onde está guardado', 'Ex.: caixa azul')}
      <div class="row2">${f('barcode', 'Código de barras', 'Escaneie ou digite', 'num')}<label class="f">Foto<input type="file" name="photo" accept="image/*" capture="environment"></label></div>
      <label class="f">Notas<textarea name="notes" rows="2">${esc(i.notes || '')}</textarea></label>
      <div class="actions"><span class="sp"></span><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
      async fd => {
        const g = k => String(fd.get(k) ?? '').trim();
        const old = id ? item(id) : null;
        const rec = { ...(old || { id: uid(), createdAt: Date.now() }), kind, name: g('name'), brand: g('brand'), color: g('color'), code: g('code'), lot: g('lot'), weight: g('weight'),
          grams: g('grams'), meters: g('meters'), size: g('size'), material: g('material'), place: g('place'), barcode: g('barcode').replace(/\s/g, ''), notes: g('notes'),
          qty: num(fd.get('qty')), unit: fd.get('unit') || UNITS[kind][0], img: old?.img || i.img || '' };
        const ph = fd.get('photo'); if (ph && ph.size) rec.photo = await shrink(ph, 900);
        await save('stock', rec, { remote: true });
        toast(id ? 'Item salvo' : 'Adicionado ao estoque');
        go(`#estoque-${rec.id}`);
      });
  }
  function chooseKind(init = {}) {
    openDlg(`<form class="dform"><h2>Adicionar ao estoque</h2><div class="srclist" style="display:grid;gap:8px;margin:8px 0">${KINDS.map(([k, , n]) => `<button type="button" class="src" data-kind="${k}"><b>${n}</b></button>`).join('')}</div>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button></div></form>`);
    for (const b of $$('[data-kind]', api.dlg)) b.onclick = () => form(b.dataset.kind, init);
  }

  /* ---------- código de barras ---------- */
  let stream = null, scanning = false;
  const stopCam = () => { scanning = false; stream?.getTracks().forEach(t => t.stop()); stream = null; };
  api.dlg.addEventListener('close', stopCam);
  async function scan() {
    const can = 'BarcodeDetector' in window && navigator.mediaDevices?.getUserMedia;
    openDlg(`<form class="dform scan"><h2>Escanear código</h2>
      ${can ? '<div class="scanbox"><video playsinline muted></video><i class="scanline"></i></div><p class="hint" id="scanmsg">Aponte a câmera para o código de barras da etiqueta.</p>'
        : '<p class="hint">Este navegador não lê códigos pela câmera. Digite os números que ficam embaixo das barras.</p>'}
      <label class="f">Ou digite o código<input name="code" inputmode="numeric" autocomplete="off" placeholder="7891234567890"></label>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Buscar</button></div></form>`,
      async fd => { const c = String(fd.get('code') || '').replace(/\D/g, ''); if (!c) return false; stopCam(); setTimeout(() => onCode(c)); });
    if (!can) return;
    const video = $('.scanbox video', api.dlg);
    try {
      const sup = await BarcodeDetector.getSupportedFormats().catch(() => CODE_FORMATS);
      const det = new BarcodeDetector({ formats: CODE_FORMATS.filter(f => sup.includes(f)) });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (!api.dlg.open) return stopCam();
      video.srcObject = stream; await video.play(); scanning = true;
      const loop = async () => {
        if (!scanning) return;
        try { const r = await det.detect(video); if (r[0]?.rawValue) { const c = r[0].rawValue; stopCam(); navigator.vibrate?.(60); api.dlg.close(); return onCode(c); } } catch {}
        setTimeout(loop, 200);
      };
      loop();
    } catch (e) {
      stopCam();
      const m = $('#scanmsg', api.dlg); if (m) m.textContent = /denied|NotAllowed/i.test(e.name + e.message) ? 'Sem permissão para usar a câmera. Digite o código abaixo.' : 'Não consegui abrir a câmera. Digite o código abaixo.';
      $('.scanbox', api.dlg)?.remove();
    }
  }
  async function onCode(code) {
    const have = items().filter(i => i.barcode === code);
    if (have.length) {
      const i = have.find(x => +x.qty > 0) || have[0];
      openDlg(`<form class="dform"><h2>Você já tem</h2><a class="srow" href="#estoque-${i.id}" data-close>${thumb(i)}<span>${tb(i)}<small>${esc(sub(i))}</small></span><strong>${qtyLabel(i)}</strong></a>
        ${have.length > 1 ? `<p class="hint">Há ${have.length} itens com este código (lotes diferentes).</p>` : ''}
        <label class="f">Somar ao estoque<input name="n" inputmode="decimal" value="1"></label>
        <div class="actions"><button type="button" class="btn ghost" id="stlot">Outro lote</button><span class="sp"></span><button type="button" class="btn ghost" data-close>Fechar</button><button class="btn primary">Somar</button></div></form>`,
        async fd => { const n = num(fd.get('n')); if (!n) return; await save('stock', { ...i, qty: +(num(i.qty) + n).toFixed(2) }, { remote: true }); toast(`Agora: ${fmtQ(num(i.qty) + n, i.unit)}`); render(); });
      $('#stlot', api.dlg).onclick = () => form(i.kind, copyOf(i));
      return;
    }
    toast('Buscando o código…');
    const found = await lookup(code);
    toast(found ? 'Achei informações deste código. Confira antes de salvar.' : 'Não achei este código. Preencha uma vez: na próxima, o app reconhece.');
    chooseKind({ barcode: code, ...(found || {}) });
  }
  const copyOf = i => { const c = { ...i, lot: '', qty: '' }; delete c.id; delete c.photo; delete c.createdAt; return c; };
  // bancos abertos de produtos; fios aparecem pouco, então é só uma ajuda
  async function lookup(code) {
    if (!/^\d{8,14}$/.test(code)) return null;
    const get = async (url, pick) => {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 7000);
      try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw 0; const v = pick(await r.json()); if (!v?.name) throw 0; return v; } finally { clearTimeout(t); }
    };
    try {
      return await Promise.any([
        get(`https://world.openproductsfacts.org/api/v2/product/${code}.json?fields=product_name,brands,image_front_small_url`, d => d.status === 1 && { name: d.product?.product_name, brand: (d.product?.brands || '').split(',')[0].trim(), img: d.product?.image_front_small_url || '' }),
        get(`https://api.upcitemdb.com/prod/trial/lookup?upc=${code}`, d => { const x = d.items?.[0]; return x && { name: x.title, brand: x.brand || '', img: x.images?.[0] || '' }; }),
      ]);
    } catch { return null; }
  }

  /* ---------- projetos: usar do estoque e dar baixa ---------- */
  const useRow = (u = {}) => `<div class="surow"><select name="su-id" aria-label="Item do estoque"><option value="">—</option>${KINDS.map(([k, n]) => { const l = items().filter(i => i.kind === k).sort((a, b) => title(a).localeCompare(title(b))); return l.length ? `<optgroup label="${n}">${l.map(i => `<option value="${i.id}" ${i.id === u.sid ? 'selected' : ''}>${esc(title(i))} (${qtyLabel(i)})</option>`).join('')}</optgroup>` : ''; }).join('')}</select>
    <input name="su-qty" inputmode="decimal" value="${esc(qIn(u.qty))}" placeholder="Qtd." aria-label="Quantidade usada"><button type="button" class="btn small ghost rm" data-act="rmUse">Remover</button></div>`;
  function projectFieldset(p) {
    if (!items().length) return `<fieldset><legend>Do estoque</legend><p class="hint">Cadastre fios, agulhas e aviamentos no Estoque para dar baixa aqui.</p><a class="btn small" href="#estoque">Abrir o estoque</a></fieldset>`;
    const use = p?.stockUse || [];
    return `<fieldset><legend>Do estoque</legend><p class="hint">O que você escolher aqui sai do estoque ao salvar (agulhas ficam “em uso”). A quantidade é na unidade do item (ex.: novelos).</p>
      <div id="suse" style="display:grid;gap:10px">${(use.length ? use : [{}]).map(useRow).join('')}</div>
      <button type="button" class="btn small" data-act="addUse">+ Outro item</button></fieldset>`;
  }
  const readUse = f => {
    const m = new Map();
    for (const r of $$('.surow', f)) { const sid = $('[name=su-id]', r).value; if (!sid) continue; const q = num($('[name=su-qty]', r).value) || (item(sid)?.kind === 'agulha' ? 1 : 0); m.set(sid, (m.get(sid) || 0) + q); }
    return [...m].map(([sid, qty]) => ({ sid, qty }));
  };
  // ajusta o estoque pela diferença entre o que o projeto usava e o que passa a usar
  async function applyUse(before = [], after = []) {
    const d = new Map();
    for (const u of before) d.set(u.sid, (d.get(u.sid) || 0) + u.qty);
    for (const u of after) d.set(u.sid, (d.get(u.sid) || 0) - u.qty);
    const out = [];
    for (const [sid, back] of d) {
      const i = item(sid); if (!i || !consumes(i) || !back) continue;
      const qty = +Math.max(0, num(i.qty) + back).toFixed(2);
      await save('stock', { ...i, qty }, { remote: true });
      if (back < 0) out.push(`${title(i)}: ${qty > 0 ? fmtQ(qty, i.unit) : 'acabou'}`);
    }
    return out;
  }
  // fios do estoque entram também na lista de linhas do projeto (e na nota do Obsidian, para quem usa)
  function mergeYarns(p) {
    for (const u of p.stockUse || []) {
      const i = item(u.sid); if (!i) continue;
      if (i.kind === 'fio') {
        const same = y => (y.brand || '').toLowerCase() === (i.brand || '').toLowerCase() && (y.color || '').toLowerCase() === (i.color || '').toLowerCase() && (y.lot || '') === (i.lot || '');
        const qty = fmtQ(u.qty, i.unit);
        const y = p.yarns.find(same);
        if (y) y.qty ||= qty; else p.yarns.push({ brand: [i.brand, i.name].filter(Boolean).join(' '), color: i.color || '', code: i.code || '', lot: i.lot || '', weight: i.weight || '', qty });
      } else if (i.kind === 'agulha' && i.size && !(p.hooks || '').includes(i.size)) p.hooks = [p.hooks, i.size].filter(Boolean).join(', ');
    }
  }
  function projectSummary(p) {
    const l = (p.stockUse || []).map(u => [u, item(u.sid)]).filter(([, i]) => i);
    if (!l.length) return '';
    return `<div class="card"><h2>Do estoque</h2><ul class="slist">${l.map(([u, i]) => `<li><a href="#estoque-${i.id}">${thumb(i)}<span>${tb(i)}<small>${esc(sub(i))}</small></span><strong>${i.kind === 'agulha' ? '' : fmtQ(u.qty, i.unit)}</strong></a></li>`).join('')}</ul></div>`;
  }

  /* ---------- início ---------- */
  function homeBlock() {
    const n = k => items().filter(i => i.kind === k).length;
    const out = items().filter(i => consumes(i) && !(+i.qty > 0));
    return `<div class="card shome"><div class="sechead"><h2>Estoque</h2><span class="shacts"><button class="btn small" data-act="stscan">${ICON_SCAN} Escanear</button><a href="#estoque">Ver tudo</a></span></div>
      ${items().length ? `<p>${KINDS.map(([k, pl]) => n(k) ? `${pl}: ${n(k)}` : '').filter(Boolean).join(' · ')}</p>${out.length ? `<p class="muted">Acabaram: ${esc(out.slice(0, 4).map(title).join(', '))}${out.length > 4 ? '…' : ''}</p>` : ''}` : '<p class="muted">Escaneie o código da etiqueta para cadastrar seus fios.</p>'}</div>`;
  }

  async function del(id) {
    const i = item(id); if (!i) return;
    if (!await ask(`Excluir “${title(i)}” do estoque?`)) return;
    await removeRec('stock', id, { remote: true }); go('#estoque');
    toastUndo('Item excluído', async () => { await save('stock', i, { remote: true, keepTime: true }); go(`#estoque-${i.id}`); });
  }

  return {
    view: sub => sub ? vItem(sub) : vList(),
    homeBlock, projectFieldset, projectSummary, readUse, applyUse, mergeYarns, scan,
    onSearch: v => { query = v; },
    acts: {
      stadd: () => chooseKind(),
      stscan: () => scan(),
      stfilter: el => { filter = el.dataset.v; render(); },
      stedit: el => { const i = item(el.dataset.id); form(i.kind, i, i.id); },
      stcopy: el => { const i = item(el.dataset.id); form(i.kind, copyOf(i)); },
      stdel: el => del(el.dataset.id),
      stqty: async el => { const i = item(el.dataset.id); const qty = +Math.max(0, num(i.qty) + +el.dataset.d).toFixed(2); await save('stock', { ...i, qty }, { remote: true }); render(); },
      addUse: () => $('#suse').insertAdjacentHTML('beforeend', useRow()),
      rmUse: el => { const r = el.closest('.surow'); if ($$('.surow').length > 1) r.remove(); else { $('[name=su-id]', r).value = ''; $('[name=su-qty]', r).value = ''; } },
    },
  };
}
export const ICON_SCAN = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M7 9v6M10 9v6M13 9v6M16.5 9v6"/></svg>';
