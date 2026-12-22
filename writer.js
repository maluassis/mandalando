/* Receita escrita: anotada de um vídeo ou aula, ou criação própria.
   Editor com barra de pontos (notação americana, britânica ou brasileira), carreiras numeradas sozinhas,
   marcas de tempo do vídeo que viram links e partes da peça. */
import { tr } from './i18n.js';
const NOTATIONS = {
  us: { name: 'US (sc, hdc, dc)', label: 'Rnd', st: ['ch', 'sl st', 'sc', 'hdc', 'dc', 'tr', 'MR', 'inc', 'dec', 'sc2tog', 'dc2tog', 'FLO', 'BLO', 'popcorn', 'puff', 'bobble', 'st', 'sts', 'sk', 'rep', 'turn'] },
  uk: { name: 'UK (dc, htr, tr)', label: 'Rnd', st: ['ch', 'ss', 'dc', 'htr', 'tr', 'dtr', 'MR', 'inc', 'dec', 'dc2tog', 'tr2tog', 'FLO', 'BLO', 'popcorn', 'puff', 'bobble', 'st', 'sts', 'sk', 'rep', 'turn'] },
  pt: { name: 'Português (pb, pa)', label: 'C', st: ['corr', 'pbx', 'pb', 'mpa', 'pa', 'pad', 'anel mágico', 'aum', 'dim', 'pipoca', 'puff', 'ponto fantasia', 'alça da frente', 'alça de trás', 'pt', 'pts', 'pular', 'repetir', 'virar'] },
};
const SITU = [['rascunho', 'Rascunho'], ['testando', 'Testando'], ['pronta', 'Pronta']];
// "Rnd 3:", "Row 12.", "R5:", "C4:", "Carreira 2 -", "Volta 7:" no começo da linha
const LABEL = /^(\s*)(rnds?|rounds?|rows?|r|c|carreira|volta|v)\s*(\d+)(\s*[-–:.)]\s*)/i;
const isYT = u => /(^|\.)(youtube\.com|youtu\.be)$/i.test((() => { try { return new URL(u).hostname; } catch { return ''; } })());

export function createWriter(api) {
  const { S, save, esc, toast, openDlg, go, render, uid, $, prefs, setPref, safeUrl, recipe, curCategory } = api;
  const notation = () => NOTATIONS[prefs().notation] ? prefs().notation : (document.documentElement.lang || 'pt').startsWith('pt') ? 'pt' : 'us';
  const custom = () => prefs().myStitches || [];
  const situName = v => SITU.find(s => s[0] === v)?.[1] || '';

  // segundos de "1:02:03" ou "03:25"
  const secs = t => t.split(':').reduce((a, n) => a * 60 + +n, 0);
  function timeHref(link, t) {
    if (!isYT(link)) return '';
    try { const u = new URL(link); u.searchParams.delete('t'); u.searchParams.set('t', secs(t) + 's'); return u.href; } catch { return ''; }
  }

  // texto escrito → HTML: partes (#), carreiras com o número em destaque, marcas de tempo clicáveis
  function textHtml(r) {
    const link = safeUrl(r.link) || '';
    const inline = s => esc(s).replace(/(^|[\s[(])(\d{1,2}:\d{2}(?::\d{2})?)(?=$|[\s\]),.;])/g, (m, pre, t) => {
      const h = timeHref(link, t);
      return h ? `${pre}<a class="wtime" href="${esc(h)}" target="_blank" rel="noopener">▶ ${t}</a>` : `${pre}<span class="wtime">${t}</span>`;
    });
    const out = [];
    for (const l of (r.text || '').split('\n')) {
      if (!l.trim()) { out.push('<div class="wgap"></div>'); continue; }
      const h = l.match(/^\s*#{1,3}\s*(.+)$/);
      if (h) { out.push(`<h3 class="wpart">${inline(h[1])}</h3>`); continue; }
      const m = l.match(LABEL);
      if (m) out.push(`<p class="wrow"><b>${esc(m[2])} ${m[3]}</b><span>${inline(l.slice(m[0].length))}</span></p>`);
      else out.push(`<p class="wline">${inline(l)}</p>`);
    }
    return `<div class="wtext" translate="no">${out.join('')}</div>`;
  }

  /* ---------- nova receita escrita ---------- */
  function create() {
    openDlg(`<form class="dform" id="wnew"><h2>Escrever receita</h2>
      <label class="f">Nome<input name="title" required placeholder="Ex.: Mandala Girassol"></label>
      <div class="f"><span>De onde vem</span><div class="chips wkind">
        <label class="ck"><input type="radio" name="kind" value="video" checked> Anotada de um vídeo ou aula</label>
        <label class="ck"><input type="radio" name="kind" value="mine"> Criação minha</label></div></div>
      <div id="w-video"><label class="f">Criadora ou professora<input name="author" placeholder="Quem ensinou"></label>
        <label class="f">Link do vídeo ou da aula<input type="url" name="link" placeholder="https://youtube.com/…"></label>
        <p class="hint">O crédito fica sempre junto da receita. Com link do YouTube, os minutos que você anotar (ex.: 03:25) abrem o vídeo naquele ponto.</p></div>
      <div id="w-mine" hidden><label class="f">Situação<select name="wstatus">${SITU.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label></div>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Começar a escrever</button></div></form>`,
      async fd => {
        const mine = fd.get('kind') === 'mine', link = mine ? '' : fd.get('link').trim();
        const r = { id: uid(), title: fd.get('title').trim(), written: true, mine, text: '', category: curCategory(), tags: [],
          author: mine ? (S.meta.user?.name || '') : fd.get('author').trim(), link, source: mine ? 'Autoral' : isYT(link) ? 'YouTube' : '',
          wstatus: mine ? fd.get('wstatus') : '', note: '', thumb: null, createdAt: Date.now() };
        await save('recipes', r);
        go(`#escrever-${r.id}`);
      });
    const f = $('#wnew');
    f.addEventListener('change', () => { const mine = f.kind.value === 'mine'; $('#w-video').hidden = mine; $('#w-mine').hidden = !mine; });
  }

  /* ---------- editor ---------- */
  function bar() {
    const n = notation(), N = NOTATIONS[n];
    const b = (v, cls = '') => `<button type="button" class="wb ${cls}" translate="no" data-ins="${esc(v)}">${esc(v)}</button>`;
    return `<div class="wbar">
      <div class="wrowb">
        <button type="button" class="wb lab" data-wact="rnd" translate="no">+ ${N.label}</button>
        <button type="button" class="wb lab" data-wact="part">+ Parte</button>
        <button type="button" class="wb lab" data-wact="time">⏱</button>
        ${b('[ ]', 'sym')}${b('( )', 'sym')}${b('×', 'sym')}${b(',', 'sym')}
      </div>
      <div class="wrowb wst">${N.st.map(s => b(s)).join('')}${custom().map(s => b(s, 'mine')).join('')}
        <button type="button" class="wb add" data-wact="mystitch" aria-label="Meus pontos" title="Meus pontos">＋</button></div>
    </div>`;
  }
  function view(id) {
    const r = recipe(id);
    if (!r) return `<section class="band empty"><h2>Receita não encontrada</h2><a class="btn" href="#receitas">Voltar</a></section>`;
    const credit = r.mine ? ['Criação sua', situName(r.wstatus)].filter(Boolean).join(' · ') : [r.author && `por ${r.author}`, r.source].filter(Boolean).join(' · ');
    return `<section class="band wedit">
      <div class="whead"><a class="chip small" href="#rec-${id}">‹ Pronto</a><div><b translate="no">${esc(r.title || 'Sem título')}</b>${credit ? `<small>${esc(credit)}</small>` : ''}</div>
        <select id="wnot" aria-label="Notação dos pontos">${Object.entries(NOTATIONS).map(([k, v]) => `<option value="${k}" ${k === notation() ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
      <div id="wbarbox">${bar()}</div>
      <textarea id="wtext" spellcheck="false" autocapitalize="off" placeholder="O primeiro botão da barra começa a carreira 1. Ao pular de linha, o número da próxima aparece sozinho.">${esc(r.text || '')}</textarea>
      <p class="hint" id="wsaved">Salva sozinho enquanto você escreve.</p>
    </section>`;
  }

  // salvar com atraso enquanto digita; ao sair da página, salva na hora
  let timer = null, pending = null;
  async function flush() {
    clearTimeout(timer); timer = null;
    if (!pending) return;
    const { id, text } = pending; pending = null;
    const cur = recipe(id); if (!cur || cur.text === text) return;
    await save('recipes', { ...cur, text });
    const s = $('#wsaved'); if (s) s.textContent = 'Salvo';
  }
  function queue(id, text) { pending = { id, text }; clearTimeout(timer); timer = setTimeout(flush, 1200); const s = $('#wsaved'); if (s) s.textContent = 'Salvando…'; }

  function insert(ta, text, selFrom, selTo) {
    const a = ta.selectionStart, z = ta.selectionEnd;
    ta.setRangeText(text, a, z, 'end');
    if (selFrom != null) ta.setSelectionRange(a + selFrom, a + selTo);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  // ponto com espaços certos: separa da palavra anterior e deixa um espaço depois
  function insertStitch(ta, s) {
    const before = ta.value.slice(0, ta.selectionStart), after = ta.value.slice(ta.selectionEnd);
    if (s === '[ ]' || s === '( )') {
      const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd);
      return insert(ta, s[0] + sel + s[2], 1 + sel.length, 1 + sel.length);
    }
    if (s === ',' && / $/.test(before)) ta.setSelectionRange(ta.selectionStart - 1, ta.selectionEnd); // "MR ," → "MR,"
    const b2 = ta.value.slice(0, ta.selectionStart);
    const pre = b2 && !/[\s([]$/.test(b2) && s !== ',' ? ' ' : '';
    const post = s === '×' || /^[\s\]),.]/.test(after) ? '' : ' ';
    insert(ta, pre + s + post);
  }
  // número da próxima carreira: continua a última numerada acima do cursor
  function nextLabel(ta) {
    const lines = ta.value.slice(0, ta.selectionStart).split('\n');
    for (let k = lines.length - 1; k >= 0; k--) {
      if (/^\s*#/.test(lines[k])) break; // parte nova: recomeça do 1
      const m = lines[k].match(LABEL);
      if (m) return `${m[2]} ${+m[3] + 1}: `;
    }
    return `${NOTATIONS[notation()].label} 1: `;
  }
  function newLine(ta) {
    const v = ta.value, a = ta.selectionStart;
    const ls = v.lastIndexOf('\n', a - 1) + 1, line = v.slice(ls, a);
    const m = line.match(LABEL);
    if (!m) return false;
    if (!line.slice(m[0].length).trim() && ta.selectionStart === ta.selectionEnd) {
      // carreira vazia + Enter: para de numerar (como numa lista)
      ta.setRangeText('', ls, a, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); return true;
    }
    insert(ta, '\n' + `${m[1]}${m[2]} ${+m[3] + 1}: `);
    return true;
  }

  function mount(id) {
    const ta = $('#wtext'); if (!ta) return;
    const box = $('#wbarbox');
    ta.addEventListener('input', e => {
      if (e.inputType === 'insertText' && /^[,.;)\]]$/.test(e.data || '')) {
        const a = ta.selectionStart, v = ta.value;
        if (v[a - 2] === ' ' && v[a - 3] && !/\s/.test(v[a - 3])) { ta.setRangeText('', a - 2, a - 1); ta.setSelectionRange(a - 1, a - 1); }
      }
      if (tmode) fixTime();
      queue(id, ta.value);
    });
    ta.addEventListener('pointerdown', () => { tmode = null; });
    // ⏱: os números digitados entram como num relógio de micro-ondas (0, 3, 2, 5 → 03:25)
    let tmode = null;
    function fixTime() {
      const v = ta.value, st = tmode.at, end = v.indexOf(']', st);
      if (end < 0 || ta.selectionStart < st || ta.selectionStart > end) { tmode = null; return; }
      const m = v.slice(st, end).match(/^([\d:]*)([\s\S]*)$/);
      let d = m[1].replace(/\D/g, '').replace(/^0+/, '').slice(-6);
      d = d.padStart(4, '0');
      const t = d.length > 4 ? `${+d.slice(0, -4)}:${d.slice(-4, -2)}:${d.slice(-2)}` : `${d.slice(0, 2)}:${d.slice(2)}`;
      if (m[2]) { // digitou outra coisa: fecha o minuto e segue depois do colchete
        ta.setRangeText(`${t}] ${m[2].trimStart()}`, st, end + 1 + (v[end + 1] === ' ' ? 1 : 0), 'end'); tmode = null; return;
      }
      ta.setRangeText(t, st, end, 'end');
    }
    ta.addEventListener('beforeinput', e => { if ((e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') && newLine(ta)) e.preventDefault(); });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229 && newLine(ta)) e.preventDefault(); });
    // tocar na barra não tira o foco do texto (o teclado continua aberto)
    box.addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });
    box.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
    box.addEventListener('click', e => {
      const btn = e.target.closest('button'); if (!btn) return;
      if (btn.dataset.ins) { insertStitch(ta, btn.dataset.ins); return ta.focus(); }
      const act = btn.dataset.wact, v = ta.value, a = ta.selectionStart;
      const atStart = !v.slice(0, a) || v[a - 1] === '\n';
      if (act === 'rnd') insert(ta, (atStart ? '' : '\n') + nextLabel(ta));
      else if (act === 'part') { const t = (atStart ? '' : '\n') + (v && !/\n\n$/.test(v.slice(0, a)) && v.slice(0, a).trim() ? '\n' : '') + '### '; const nm = tr('Nome da parte'); insert(ta, t + nm + '\n', t.length, t.length + nm.length); }
      else if (act === 'time') { insert(ta, '[00:00] ', 1, 6); tmode = { at: ta.selectionStart }; }
      else if (act === 'mystitch') return myStitches();
      ta.focus();
    });
    $('#wnot').onchange = async e => { await setPref('notation', e.target.value); box.innerHTML = bar(); };
    if (!ta.value) setTimeout(() => ta.focus(), 50);
  }

  function myStitches() {
    openDlg(`<form class="dform"><h2>Meus pontos</h2><p class="hint">Abreviações que você usa e não estão na barra, separadas por vírgula. Elas aparecem no fim da barra, em qualquer notação.</p>
      <label class="f">Pontos<textarea name="s" placeholder="Ex.: v-st, shell, cl, fpdc, bpdc">${esc(custom().join(', '))}</textarea></label>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
      async fd => {
        const list = [...new Set(fd.get('s').split(',').map(s => s.trim()).filter(Boolean))].slice(0, 40);
        await setPref('myStitches', list);
        const box = $('#wbarbox'); if (box) box.innerHTML = bar();
        toast('Pontos salvos');
      });
  }

  // campos da receita escrita no formulário de Editar
  const formFields = r => `<div class="f"><label class="ck"><input type="checkbox" name="mine" ${r.mine ? 'checked' : ''}> Criação minha</label></div>
    <label class="f">Situação<select name="wstatus"><option value="">—</option>${SITU.map(([v, n]) => `<option value="${v}" ${v === r.wstatus ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
  const readForm = fd => ({ mine: !!fd.get('mine'), wstatus: fd.get('wstatus') || '' });

  return {
    create, view, mount, flush, textHtml, formFields, readForm, situName,
    hasText: r => !!(r?.text || '').trim(),
    acts: { wnew: () => create() },
  };
}
