// Medidas: as medidas do corpo (suas e de quem mais você faz peças) e as medidas de cada projeto.
// Ficam no aparelho e na sincronização do OneDrive (dados.json); não vão para as notas, o catálogo nem o PDF.
//   meta 'medidas': { people: [{ id, name, me, hist: [{ d: 'aaaa-mm-dd', v: { chave: cm } }] }], custom: [{ k, n, dir }] }
//   projeto.medidas: { who, name, d, v: { chave: cm }, folga: { chave: cm }, sel: [chaves], amostra: { pts, carr } }  (amostra em 10 cm)

// [chave, nome, h = largura/volta (vira pontos) | v = comprimento (vira carreiras), volta?, como medir]
export const FIELDS = [
  ['tronco', 'Tronco', [
    ['busto', 'Busto', 'h', 1, 'Na parte mais cheia do busto, com a fita reta nas costas.'],
    ['subbusto', 'Abaixo do busto', 'h', 1, 'Logo abaixo do busto, onde fica o elástico do sutiã.'],
    ['cintura', 'Cintura', 'h', 1, 'Na parte mais fina do tronco, sem apertar.'],
    ['quadril', 'Quadril', 'h', 1, 'Na parte mais larga do quadril, com os pés juntos.'],
    ['ombros', 'Ombro a ombro', 'h', 0, 'Nas costas, da ponta de um ombro até a ponta do outro.'],
    ['ombrocint', 'Ombro à cintura', 'v', 0, 'Do alto do ombro, perto do pescoço, até a cintura, passando pelo busto.'],
    ['cava', 'Altura da cava', 'v', 0, 'Do alto do ombro até um pouco abaixo da axila.'],
  ]],
  ['bracos', 'Braços', [
    ['braco', 'Volta do braço', 'h', 1, 'Na parte mais grossa do braço, entre o ombro e o cotovelo.'],
    ['compbraco', 'Comprimento do braço', 'v', 0, 'Da ponta do ombro até o punho, com o braço um pouco dobrado.'],
    ['punho', 'Punho', 'h', 1, 'Em volta do punho, logo acima do osso.'],
  ]],
  ['outras', 'Cabeça, mãos e pés', [
    ['pescoco', 'Pescoço', 'h', 1, 'Em volta da base do pescoço.'],
    ['cabeca', 'Cabeça', 'h', 1, 'Em volta da testa, logo acima das orelhas e das sobrancelhas.'],
    ['mao', 'Mão', 'h', 1, 'Em volta da palma, sem o polegar.'],
    ['pe', 'Pé', 'v', 0, 'Do calcanhar até a ponta do dedo mais comprido.'],
  ]],
];
const FOLGAS = [['Ajustada', -2], ['Justa', 0], ['Confortável', 5], ['Solta', 10], ['Oversize', 20]];

export function createMeasures(api) {
  const { S, setMeta, save, esc, toast, toastUndo, openDlg, ask, render, uid, $, $$, dlg, proj, today } = api;
  const LOC = () => document.documentElement.lang || 'pt-BR';
  const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
  const fmt = n => n == null ? '' : (+(+n).toFixed(1)).toLocaleString(LOC(), { maximumFractionDigits: 1 });
  const cm = n => n == null || n === '' ? '—' : `${fmt(n)} cm`;
  const inp = n => n == null || n === '' ? '' : String(+(+n).toFixed(1)).replace('.', fmt(1.5).charAt(1));
  const fmtD = d => d ? new Date(d + 'T12:00').toLocaleDateString(LOC(), { day: 'numeric', month: 'short', year: 'numeric' }) : '';

  const data = () => {
    const m = S.meta.medidas || {};
    const people = (m.people || []).map(p => ({ ...p, hist: p.hist || [] }));
    if (!people.some(p => p.me)) people.unshift({ id: 'eu', name: '', me: true, hist: [] });
    return { people, custom: m.custom || [] };
  };
  const store = d => setMeta('medidas', { people: d.people, custom: d.custom });
  const allFields = () => { const c = data().custom; return [...FIELDS.flatMap(g => g[2]), ...c.map(x => [x.k, x.n, x.dir || 'h', x.dir === 'v' ? 0 : 1, ''])]; };
  const field = k => allFields().find(f => f[0] === k);
  const fname = k => field(k)?.[1] || k;
  // nome na tela: o nome fica como está, “(você)” é traduzido
  const pn = p => p.me ? (S.meta.user?.name ? `<span translate="no">${esc(S.meta.user.name)}</span> <span>(você)</span>` : '<span>Você</span>') : `<span translate="no">${esc(p.name || 'Sem nome')}</span>`;
  const pname = p => p.me ? (S.meta.user?.name ? `${S.meta.user.name} (você)` : 'Você') : p.name || 'Sem nome';
  // valor mais recente de cada medida, e quando foi medida
  const current = p => { const v = {}, d = {}; for (const h of [...p.hist].sort((a, b) => a.d.localeCompare(b.d))) for (const [k, x] of Object.entries(h.v || {})) if (x != null && x !== '') { v[k] = x; d[k] = h.d; } return { v, d }; };
  const lastDate = p => p.hist.length ? p.hist.map(h => h.d).sort().pop() : '';
  let who = null; // pessoa aberta na tela
  const person = id => data().people.find(p => p.id === id);

  /* ---------- tela: Medidas ---------- */
  function view() {
    const d = data(); if (!person(who)) who = d.people[0].id;
    const p = person(who), cur = current(p), groups = [...FIELDS, ...(d.custom.length ? [['minhas', 'Medidas que você criou', d.custom.map(x => [x.k, x.n, x.dir || 'h', 0, ''])]] : [])];
    const used = S.projects.filter(x => x.medidas?.who === p.id);
    return `<header class="hero band"><div><h1>Medidas</h1><p class="tsub">Para fazer peças do tamanho certo. Ficam só no aparelho e na sua sincronização.</p></div></header>
    <section class="band">
      <div class="chips scroll" role="group" aria-label="Pessoa">${d.people.map(x => `<button class="chip" data-act="mswho" data-id="${x.id}" aria-pressed="${x.id === p.id}">${pn(x)}</button>`).join('')}<button class="chip" data-act="msnew">+ Pessoa</button></div>
      <div class="card mscard">
        <div class="mshead"><div><h2>${pn(p)}</h2><p class="muted">${lastDate(p) ? `Medido em ${fmtD(lastDate(p))}` : 'Ainda sem medidas'}</p></div>
          <button class="btn primary" data-act="msedit">${p.hist.length ? '✎ Atualizar medidas' : '+ Anotar medidas'}</button></div>
        ${p.hist.length ? groups.map(([, gn, fs]) => { const rows = fs.filter(f => cur.v[f[0]] != null); return rows.length ? `<h3>${gn}</h3><dl class="kv msv">${rows.map(f => `<dt>${f[1]}</dt><dd>${cm(cur.v[f[0]])}</dd>`).join('')}</dl>` : ''; }).join('') : '<p class="muted">Toque em “Anotar medidas” e preencha só as que precisar. Cada campo tem uma dica de como medir.</p>'}
        <div class="actions">${p.hist.length > 1 ? '<button class="btn small ghost" data-act="mshist">🕓 Histórico</button>' : ''}<button class="btn small ghost" data-act="mscustom">+ Criar uma medida</button>${p.me ? '' : '<button class="btn small ghost" data-act="msren">Renomear</button><button class="btn small ghost danger" data-act="msdel">Excluir pessoa</button>'}</div>
      </div>
      ${used.length ? `<div class="card"><h2>Projetos com estas medidas</h2><div class="chips">${used.map(x => `<a class="chip" href="#p-${x.id}-resumo"><span translate="no">${esc(x.name)}</span></a>`).join('')}</div></div>` : ''}
    </section>`;
  }

  function editDlg() {
    const d = data(), p = person(who), cur = current(p);
    const groups = [...FIELDS, ...(d.custom.length ? [['minhas', 'Medidas que você criou', d.custom.map(x => [x.k, x.n, x.dir || 'h', 0, ''])]] : [])];
    openDlg(`<form class="dform msform"><h2>Medidas · ${pn(p)}</h2>
      <p class="hint">Em centímetros. Meça sobre a roupa que vai usar por baixo, com a fita firme mas sem apertar. Deixe em branco o que não precisar.</p>
      <label class="f">Data da medição<input type="date" name="_d" value="${today()}" max="${today()}"></label>
      ${groups.map(([, gn, fs]) => `<h3>${gn}</h3><div class="msgrid">${fs.map(f => `<label class="f">${f[1]}<input name="${f[0]}" inputmode="decimal" value="${esc(inp(cur.v[f[0]]))}" placeholder="cm">${f[4] ? `<small class="hint">${f[4]}</small>` : ''}</label>`).join('')}</div>`).join('')}
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
      async fd => {
        const dt = fd.get('_d') || today(), v = {};
        for (const [k, val] of fd) if (k !== '_d') { const n = num(val); if (n != null && n > 0 && n !== cur.v[k]) v[k] = n; }
        // apagou um valor: guarda como vazio para o histórico mostrar que saiu
        for (const k of Object.keys(cur.v)) if (!num(fd.get(k))) v[k] = '';
        if (!Object.keys(v).length) { toast('Nada mudou'); return; }
        const dd = data(), pp = dd.people.find(x => x.id === p.id), h = pp.hist.find(x => x.d === dt);
        if (h) Object.assign(h.v, v); else pp.hist.push({ d: dt, v });
        await store(dd); toast('Medidas salvas'); render();
      });
  }

  function histDlg() {
    const p = person(who), hs = [...p.hist].sort((a, b) => b.d.localeCompare(a.d));
    openDlg(`<div class="dform"><h2>Histórico · ${pn(p)}</h2>
      ${hs.map(h => `<div class="mshist"><b>${fmtD(h.d)}</b><dl class="kv">${Object.entries(h.v).map(([k, x]) => `<dt>${fname(k)}</dt><dd>${x === '' ? '<span class="muted">apagada</span>' : cm(x)}</dd>`).join('')}</dl></div>`).join('')}
      <div class="actions end"><button type="button" class="btn ghost" data-close>Fechar</button></div></div>`);
  }

  function nameDlg(title, val, done) {
    openDlg(`<form class="dform"><h2>${title}</h2><label class="f">Nome<input name="n" value="${esc(val || '')}" required placeholder="Ex.: Lia, cliente Joana"></label>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`, fd => done(String(fd.get('n') || '').trim()));
  }

  const acts = {
    mswho: el => { who = el.dataset.id; render(); },
    msedit: () => editDlg(),
    mshist: () => histDlg(),
    msnew: () => nameDlg('Nova pessoa', '', async n => { if (!n) return false; const d = data(), id = uid(); d.people.push({ id, name: n, hist: [] }); await store(d); who = id; render(); setTimeout(editDlg, 60); }),
    msren: () => { const p = person(who); nameDlg('Renomear', p.name, async n => { if (!n) return false; const d = data(); d.people.find(x => x.id === p.id).name = n; await store(d); render(); }); },
    msdel: async () => {
      const p = person(who); if (!await ask(`Excluir as medidas de ${p.name || 'esta pessoa'}? Os projetos guardam a cópia que já tinham.`)) return;
      const before = data(), d = data(); d.people = d.people.filter(x => x.id !== p.id); await store(d); who = null; render();
      toastUndo('Pessoa excluída', async () => { await store(before); who = p.id; render(); });
    },
    mscustom: () => openDlg(`<form class="dform"><h2>Criar uma medida</h2><label class="f">Nome<input name="n" required placeholder="Ex.: Volta da coxa, altura do joelho"></label>
      <div class="chips" role="radiogroup" aria-label="Tipo"><label class="chip"><input type="radio" name="dir" value="h" checked> ↔ Largura ou volta</label><label class="chip"><input type="radio" name="dir" value="v"> ↕ Comprimento</label></div>
      <p class="hint">Largura vira pontos e comprimento vira carreiras, quando o projeto tiver a amostra.</p>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Criar</button></div></form>`,
      async fd => { const n = String(fd.get('n') || '').trim(); if (!n) return false; const d = data(); d.custom.push({ k: 'c' + uid(), n, dir: fd.get('dir') === 'v' ? 'v' : 'h' }); await store(d); toast('Medida criada'); render(); }),
    mproj: el => projDlg(el.dataset.id),
    mprefresh: async el => {
      const p = proj(el.dataset.id), m = p.medidas, pe = person(m.who); if (!pe) return;
      const cur = current(pe), v = { ...m.v }; for (const k of m.sel) if (cur.v[k] != null) v[k] = cur.v[k];
      await save('projects', { ...p, medidas: { ...m, v, d: lastDate(pe), name: pname(pe) } }); toast('Medidas atualizadas'); render();
    },
  };

  /* ---------- no projeto ---------- */
  // conta da peça: corpo + folga; em pontos/carreiras se tiver a amostra
  const calcRow = (m, k) => {
    const f = field(k); if (!f) return null;
    const body = num(m.v?.[k]), folga = num(m.folga?.[k]) ?? 0;
    const piece = body == null ? null : Math.max(0, body + folga);
    const per = f[2] === 'v' ? num(m.amostra?.carr) : num(m.amostra?.pts);
    const count = piece != null && per ? Math.round(piece * per / 10) : null;
    return { k, name: f[1], dir: f[2], round: f[3], body, folga, piece, count };
  };
  const rows = m => (m.sel || []).map(k => calcRow(m, k)).filter(Boolean);
  const unit = r => r.dir === 'v' ? 'carreiras' : 'pontos';
  const countTxt = r => r.count == null ? '' : r.round ? `${r.count} ${unit(r)} <span class="muted">· metade ${Math.round(r.count / 2)}</span>` : `${r.count} ${unit(r)}`;
  const pieceTxt = r => r.piece == null ? '—' : r.round ? `${cm(r.piece)} <span class="muted">· metade ${cm(r.piece / 2)}</span>` : cm(r.piece);

  function projectCard(p) {
    const m = p.medidas;
    if (!m) return `<div class="card"><h2>Medidas</h2><p class="muted">Para quem é a peça? Traga as medidas da pessoa, some a folga e veja o tamanho da peça em centímetros, pontos e carreiras.</p><div class="actions"><button class="btn" data-act="mproj" data-id="${p.id}">📏 Adicionar medidas</button></div></div>`;
    const rs = rows(m), pe = person(m.who), newer = pe && lastDate(pe) > (m.d || '') && m.sel.some(k => current(pe).v[k] != null && current(pe).v[k] !== m.v[k]);
    const am = m.amostra || {};
    return `<div class="card mproj"><h2>Medidas</h2>
      <p class="muted">Para <b>${pe ? pn(pe) : `<span translate="no">${esc(m.name || '')}</span>`}</b>${m.d ? ` · medidas de ${fmtD(m.d)}` : ''}</p>
      ${newer ? `<p class="hint mnewer">Há medidas mais novas de ${pn(pe)}. <button class="btn small" data-act="mprefresh" data-id="${p.id}">Usar as novas</button></p>` : ''}
      ${rs.length ? `<div class="mtable" role="table"><div class="mrow mh" role="row"><span role="columnheader">Medida</span><span role="columnheader">Corpo</span><span role="columnheader">Folga</span><span role="columnheader">Peça</span></div>
        ${rs.map(r => `<div class="mrow" role="row"><span role="cell"><b>${r.name}</b>${r.count != null ? `<small>${countTxt(r)}</small>` : ''}</span><span role="cell">${cm(r.body)}</span><span role="cell">${r.folga ? (r.folga > 0 ? '+' : '') + fmt(r.folga) : '0'}</span><span role="cell"><b>${pieceTxt(r)}</b></span></div>`).join('')}</div>` : '<p class="muted">Nenhuma medida escolhida.</p>'}
      <p class="hint">${am.pts || am.carr ? `Amostra: ${[am.pts && `${fmt(am.pts)} pontos`, am.carr && `${fmt(am.carr)} carreiras`].filter(Boolean).join(' e ')} em 10 cm.` : 'Anote a amostra (pontos e carreiras em 10 cm) para ver a peça em pontos e carreiras.'}</p>
      <div class="actions"><button class="btn small" data-act="mproj" data-id="${p.id}">✎ Editar</button></div></div>`;
  }

  function projDlg(pid) {
    const p = proj(pid), d = data(), m = p.medidas || {};
    let pid2 = m.who && person(m.who) ? m.who : d.people[0].id;
    const fs = allFields();
    const sel0 = new Set(m.sel || []);
    const body = (who2) => {
      const cur = current(person(who2)), same = who2 === m.who;
      return FIELDS.map(([, gn, list]) => [gn, list]).concat(d.custom.length ? [['Medidas que você criou', d.custom.map(x => [x.k, x.n, x.dir || 'h', 0, ''])]] : []).map(([gn, list]) => `<h3>${gn}</h3>${list.map(f => {
        const k = f[0], val = same && m.v?.[k] != null ? m.v[k] : cur.v[k], on = sel0.size ? sel0.has(k) : cur.v[k] != null;
        return `<div class="mpick" data-k="${k}"><label class="mon"><input type="checkbox" name="on_${k}" ${on ? 'checked' : ''}> ${f[1]}</label>
          <input name="v_${k}" inputmode="decimal" value="${esc(inp(val))}" placeholder="corpo" aria-label="${f[1]}: corpo (cm)">
          <input name="f_${k}" inputmode="decimal" value="${esc(inp(m.folga?.[k] ?? ''))}" placeholder="folga" aria-label="${f[1]}: folga (cm)"></div>`;
      }).join('')}`).join('');
    };
    openDlg(`<form class="dform mpform"><h2>Medidas do projeto</h2>
      <p class="hint">Para quem é a peça?</p>
      <div class="chips scroll" id="mpwho" role="group" aria-label="Pessoa">${d.people.map(x => `<button type="button" class="chip" data-id="${x.id}" aria-pressed="${x.id === pid2}">${pn(x)}</button>`).join('')}</div>
      <p class="hint">Marque as medidas que a receita usa. A folga é quanto a peça fica maior (ou menor, com −) que o corpo, em cm.</p>
      <div class="chips" role="group" aria-label="Folga para as voltas">${FOLGAS.map(([n, v]) => `<button type="button" class="chip small" data-fol="${v}">${n} ${v > 0 ? '+' : ''}${v}</button>`).join('')}</div>
      <div class="mphead"><span>Medida</span><span>Corpo (cm)</span><span>Folga</span></div>
      <div id="mpbody">${body(pid2)}</div>
      <h3>Amostra</h3><p class="hint">Quantos pontos e carreiras cabem em 10 cm, com o fio e a agulha deste projeto.</p>
      <div class="row2"><label class="f">Pontos em 10 cm<input name="pts" inputmode="decimal" value="${esc(inp(m.amostra?.pts))}" placeholder="Ex.: 18"></label><label class="f">Carreiras em 10 cm<input name="carr" inputmode="decimal" value="${esc(inp(m.amostra?.carr))}" placeholder="Ex.: 9"></label></div>
      <div class="actions">${p.medidas ? '<button type="button" class="btn ghost danger" id="mpdel">Tirar as medidas</button>' : ''}<span class="sp"></span><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
      async fd => {
        const v = {}, folga = {}, sel = [];
        for (const f of fs) { const k = f[0]; if (!fd.get('on_' + k)) continue; sel.push(k); const b = num(fd.get('v_' + k)), fo = num(fd.get('f_' + k)); if (b != null) v[k] = b; if (fo) folga[k] = fo; }
        const pe = person(pid2);
        await save('projects', { ...proj(pid), medidas: { who: pid2, name: pname(pe), d: lastDate(pe) || today(), v, folga, sel, amostra: { pts: num(fd.get('pts')), carr: num(fd.get('carr')) } } });
        toast('Medidas do projeto salvas'); render();
      });
    const form = $('.mpform', dlg);
    // valor digitado marca a medida
    form.addEventListener('input', e => { const row = e.target.closest('.mpick'); if (row && e.target.name.startsWith('v_') && e.target.value) row.querySelector('[type=checkbox]').checked = true; });
    $('#mpwho', form).addEventListener('click', e => {
      const b = e.target.closest('[data-id]'); if (!b) return; pid2 = b.dataset.id;
      for (const x of $$('#mpwho .chip', form)) x.setAttribute('aria-pressed', x === b);
      sel0.clear(); $('#mpbody', form).innerHTML = body(pid2);
    });
    // folga rápida: vale para as voltas marcadas (busto, cintura…), não para comprimentos
    form.addEventListener('click', e => {
      const b = e.target.closest('[data-fol]'); if (!b) return;
      for (const row of $$('.mpick', form)) { const f = field(row.dataset.k); if (f?.[3] && row.querySelector('[type=checkbox]').checked) row.querySelector('[name^=f_]').value = b.dataset.fol === '0' ? '' : inp(+b.dataset.fol); }
    });
    $('#mpdel', form)?.addEventListener('click', async () => {
      const before = proj(pid).medidas; const { medidas, ...rest } = proj(pid); await save('projects', rest); dlg.close(); render();
      toastUndo('Medidas tiradas do projeto', async () => { await save('projects', { ...proj(pid), medidas: before }); render(); });
    });
  }

  // para a calculadora de tamanho: medidas da peça para usar como "medida desejada"
  const pieceSizes = p => p.medidas ? rows(p.medidas).filter(r => r.piece != null).map(r => [r.name, r.piece]) : [];

  return { view, acts, projectCard, pieceSizes };
}
