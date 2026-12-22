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
// id do vídeo: youtu.be/ID, watch?v=ID, /shorts/ID, /embed/ID, /live/ID
const ytId = u => { try { const x = new URL(u); if (!/(^|\.)(youtube\.com|youtu\.be)$/i.test(x.hostname)) return ''; const id = /youtu\.be$/i.test(x.hostname) ? x.pathname.slice(1) : x.searchParams.get('v') || x.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] || ''; return /^[\w-]{6,20}$/.test(id) ? id : ''; } catch { return ''; } };
const fmtT = n => { n = Math.max(0, Math.floor(n)); const h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60), ss = String(n % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`; };
const isYT = u => /(^|\.)(youtube\.com|youtu\.be)$/i.test((() => { try { return new URL(u).hostname; } catch { return ''; } })());

export function createWriter(api) {
  const { S, save, esc, toast, openDlg, go, render, uid, $, $$, prefs, setPref, setMeta, safeUrl, recipe, curCategory, ask, shrink, today, proj, counters, setRows, timerBtn, readerProject, wake, fmtDate } = api;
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
  // cur: carreira atual no modo "seguindo a receita" (as de antes ficam marcadas como feitas)
  function textHtml(r, cur = null) {
    const link = safeUrl(r.link) || '';
    const inline = s => esc(s).replace(/(^|[\s[(])(\d{1,2}:\d{2}(?::\d{2})?)(?=$|[\s\]),.;])/g, (m, pre, t) => {
      const h = timeHref(link, t);
      return h ? `${pre}<a class="wtime" href="${esc(h)}" data-t="${secs(t)}" target="_blank" rel="noopener">▶ ${t}</a>` : `${pre}<span class="wtime">${t}</span>`;
    });
    const inl = s => inline(s).replace(/\{([^{}]*)\}/g, '<em class="wnote">$1</em>');
    const out = [];
    let i = 0;
    for (const l of (r.text || '').split('\n')) {
      if (!l.trim()) { out.push('<div class="wgap"></div>'); continue; }
      const h = l.match(/^\s*#{1,3}\s*(.+)$/);
      if (h) { out.push(`<h3 class="wpart">${inline(h[1])}</h3>`); continue; }
      const m = l.match(LABEL);
      if (m && cur != null) { const k = i++; out.push(`<p class="wrow frow${k < cur ? ' done' : k === cur ? ' cur' : ''}" data-act="wgo" data-i="${k}"><b>${k < cur ? '✓ ' : ''}${esc(m[2])} ${m[3]}</b><span>${inl(l.slice(m[0].length))}</span></p>`); }
      else if (m) out.push(`<p class="wrow"><b>${esc(m[2])} ${m[3]}</b><span>${inl(l.slice(m[0].length))}</span></p>`);
      else out.push(`<p class="wline">${inl(l)}</p>`);
    }
    return `<div class="wtext" translate="no">${out.join('')}</div>`;
  }

  /* ---------- nova receita escrita ---------- */
  function create() {
    openDlg(`<form class="dform" id="wnew"><h2>Escrever receita</h2>
      <label class="f">Nome<input name="title" required placeholder="Ex.: Mandala Girassol"></label>
      <fieldset class="wkind"><legend>De onde vem</legend>
        <label><input type="radio" name="kind" value="video" checked><span>Anotada de um vídeo ou aula</span></label>
        <label><input type="radio" name="kind" value="mine"><span>Criação minha</span></label></fieldset>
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
        <button type="button" class="wb lab" data-wact="time" id="wtimeb">${YT.player ? '⏱ Anotar aqui' : '⏱'}</button>
        ${b('[ ]', 'sym')}${b('( )', 'sym')}${b('{ }', 'sym')}${b('×', 'sym')}${b(',', 'sym')}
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
        ${ytId(r.link) ? `<button type="button" class="chip small" data-act="wvideo" aria-pressed="false">▶ Vídeo</button>` : ''}
        <select id="wnot" aria-label="Notação dos pontos">${Object.entries(NOTATIONS).map(([k, v]) => `<option value="${k}" ${k === notation() ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
      <div id="ytbox" hidden></div>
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
    showCaret(ta);
  }
  // rola o texto até o cursor (uma cópia invisível do texto mede onde ele está)
  function showCaret(ta) {
    const cs = getComputedStyle(ta), m = document.createElement('div');
    for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderLeftWidth', 'borderRightWidth', 'boxSizing', 'tabSize']) m.style[k] = cs[k];
    Object.assign(m.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', width: ta.clientWidth + 'px', top: '0', left: '-9999px' });
    m.textContent = ta.value.slice(0, ta.selectionEnd);
    const mk = document.createElement('span'); mk.textContent = '\u200b'; m.append(mk);
    document.body.append(m);
    const y = mk.offsetTop, lh = parseFloat(cs.lineHeight) || 24; m.remove();
    if (y < ta.scrollTop) ta.scrollTop = Math.max(0, y - lh);
    else if (y + lh > ta.scrollTop + ta.clientHeight) ta.scrollTop = y + lh * 2 - ta.clientHeight;
  }
  // ponto com espaços certos: separa da palavra anterior e deixa um espaço depois
  function insertStitch(ta, s) {
    const before = ta.value.slice(0, ta.selectionStart), after = ta.value.slice(ta.selectionEnd);
    if (s === '[ ]' || s === '( )' || s === '{ }') {
      const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd);
      return insert(ta, s[0] + sel + s[2], 1 + sel.length, 1 + sel.length);
    }
    // cada ponto entra com ", " depois (sc, dc, …); vírgula que sobraria antes de ×, ) ou ] sai
    if (s === ',') { if (/, ?$/.test(before)) return; if (/ $/.test(before)) ta.setSelectionRange(ta.selectionStart - 1, ta.selectionEnd); return insert(ta, ', '); }
    if (s === '×' && /, $/.test(before)) ta.setSelectionRange(ta.selectionStart - 2, ta.selectionEnd);
    const b2 = ta.value.slice(0, ta.selectionStart);
    if (s === '×') return insert(ta, (b2 && !/\s$/.test(b2) ? ' ' : '') + '×');
    const pre = !b2 || /[\s([{]$/.test(b2) ? '' : /[A-Za-zÀ-ú)\]}]$/.test(b2) ? ', ' : ' ';
    const post = /^[\]),.}]/.test(after) ? '' : ', ';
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
    // vírgula que sobrou no fim da carreira sai ao pular de linha
    if (ta.selectionStart === ta.selectionEnd) { const a0 = ta.selectionStart, m0 = ta.value.slice(0, a0).match(/, ?$/); if (m0) { ta.setRangeText('', a0 - m0[0].length, a0); ta.setSelectionRange(a0 - m0[0].length, a0 - m0[0].length); } }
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

  // editor do tamanho da parte visível da tela: com o teclado aberto, a barra de pontos continua à vista
  let unfit = null;
  function fitEditor() {
    unfit?.();
    const el = $('.wedit'), vv = window.visualViewport; if (!el) return;
    const fit = () => { if (!el.isConnected) return unfit?.(); const h = vv ? vv.height : innerHeight, t = vv ? vv.offsetTop : 0; el.style.height = h + 'px'; el.style.top = t + 'px'; };
    fit(); document.body.classList.add('wedmode');
    vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit); addEventListener('resize', fit);
    unfit = () => { vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit); removeEventListener('resize', fit); document.body.classList.remove('wedmode'); unfit = null; };
  }
  function mount(id) {
    lastId = id;
    const ta = $('#wtext'); if (!ta) return;
    fitEditor();
    const box = $('#wbarbox');
    ta.addEventListener('input', e => {
      if (e.inputType === 'insertText' && /^[,.;)\]}]$/.test(e.data || '')) {
        const a = ta.selectionStart, v = ta.value;
        if (e.data !== ',' && v.slice(a - 3, a - 1) === ', ') { ta.setRangeText('', a - 3, a - 1); ta.setSelectionRange(a - 2, a - 2); }
        else if (v[a - 2] === ' ' && v[a - 3] && !/\s/.test(v[a - 3])) { ta.setRangeText('', a - 2, a - 1); ta.setSelectionRange(a - 1, a - 1); }
        else if (e.data === ',' && v[a - 2] === ',') { ta.setRangeText('', a - 1, a); }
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
      else if (act === 'time' && YT.player?.getCurrentTime) { insert(ta, `[${fmtT(YT.player.getCurrentTime())}] `); toast('Minuto anotado'); }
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

  /* ---------- vídeo dentro do app (player oficial do YouTube) ---------- */
  const YT = { player: null, loading: null };
  function ytApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    return YT.loading ??= new Promise((ok, no) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev?.(); ok(window.YT); };
      const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api';
      sc.onerror = () => { YT.loading = null; sc.remove(); no(new Error('offline')); };
      document.head.append(sc);
      setTimeout(() => no(new Error('timeout')), 15000);
    });
  }
  function closeVideo() {
    try { YT.player?.destroy(); } catch {}
    YT.player = null;
    const box = $('#ytbox'); if (box) { box.hidden = true; box.innerHTML = ''; }
    for (const b of $$('[data-act=wvideo]')) b.setAttribute('aria-pressed', 'false');
    const tb = $('#wtimeb'); if (tb) tb.textContent = '⏱';
  }
  async function toggleVideo(el) {
    if (YT.player || !$('#ytbox')?.hidden) return closeVideo();
    const r = recipe(lastId), id = ytId(r?.link || ''); if (!id) return;
    const box = $('#ytbox'); box.hidden = false; box.innerHTML = '<div class="ytin"><div id="ytp"></div></div>';
    el.setAttribute('aria-pressed', 'true');
    try {
      const Y = await ytApi();
      if (!$('#ytp')) return;
      YT.player = new Y.Player('ytp', { videoId: id, playerVars: { playsinline: 1, rel: 0, modestbranding: 1 } });
      const tb = $('#wtimeb'); if (tb) tb.textContent = '⏱ Anotar aqui';
    } catch { closeVideo(); toast('Não consegui abrir o vídeo aqui. Sem internet? Use o link da receita.'); }
  }
  // no modo seguir (e no editor), tocar num minuto leva o vídeo aberto até ele
  document.addEventListener('click', e => {
    const a = e.target.closest('a.wtime[data-t]'); if (!a || !YT.player?.seekTo) return;
    e.preventDefault(); e.stopPropagation();
    YT.player.seekTo(+a.dataset.t, true); YT.player.playVideo?.();
    $('#ytbox')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, true);

  /* ---------- seguindo a receita ---------- */
  // carreira atual: com projeto, é a do contador; sem projeto, fica guardada no aparelho
  let lastId = '', follow = null;
  const rowsOf = r => (r.text || '').split('\n').filter(l => !/^\s*#/.test(l) && LABEL.test(l)).map(l => { const m = l.match(LABEL); return `${m[2]} ${m[3]}`; });
  const posOf = (r, p) => p ? counters(p).rows : (S.meta.wfollow?.[r.id] || 0);
  function followView(rid, pid) {
    const r = recipe(rid);
    if (!r) return `<section class="band empty"><h2>Receita não encontrada</h2><a class="btn" href="#receitas">Voltar</a></section>`;
    lastId = rid;
    const p = readerProject(rid, pid), rows = rowsOf(r), n = rows.length, cur = Math.min(posOf(r, p), n);
    const others = S.projects.filter(x => x.recipeId === rid && (x.status !== 'finalizado' || x.id === p?.id));
    const who = p ? others.length > 1 ? `<select class="rcsel" id="wfproj" data-rid="${rid}" aria-label="Projeto">${others.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : `<small translate="no">${esc(p.name)}</small>` : '<small>Sem projeto</small>';
    return `<section class="band wfollow" style="--wfs:${prefs().wfs || 1}">
      <div class="whead"><a class="chip small" href="#rec-${rid}" aria-label="Fechar">‹</a><div><b translate="no">${esc(r.title || 'Sem título')}</b><small>${esc(r.mine ? 'Criação sua' : r.author ? `por ${r.author}` : '')}</small></div>
        ${ytId(r.link) ? `<button type="button" class="chip small" data-act="wvideo" aria-pressed="false">▶ Vídeo</button>` : ''}
        <button type="button" class="chip small icon" data-act="wfs" data-d="-1" aria-label="Letra menor">A−</button><button type="button" class="chip small icon" data-act="wfs" data-d="1" aria-label="Letra maior">A+</button></div>
      <div id="ytbox" hidden></div>
      ${n ? '' : '<p class="hint">Esta receita ainda não tem carreiras numeradas. Use “+ Rnd” no editor para que o app acompanhe onde você está.</p>'}
      <p class="hint">Toque numa carreira para dizer que você está nela.</p>
      ${textHtml(r, cur)}
      <div class="wfbar" id="wfbar">
        <div class="rcn">${who}<span id="wfnow">${n ? cur >= n ? '✓ Tudo feito' : `<b translate="no">${esc(rows[cur])}</b> · ${cur + 1}/${n}` : ''}</span></div>
        ${p ? timerBtn(p) : `<button class="btn small" data-act="rproj" data-id="${rid}">Começar projeto</button>`}
        <span class="sp"></span>
        <label class="rcbtn cam" aria-label="Foto desta etapa" title="Foto desta etapa">📷<input type="file" accept="image/*" capture="environment" id="wfphoto" hidden></label>
        <button class="rcbtn" data-act="wstep" data-d="-1" aria-label="Carreira anterior">−</button>
        <button class="rcbtn plus" data-act="wstep" data-d="1" aria-label="Próxima carreira">+</button>
      </div>
    </section>`;
  }
  function followMount(rid, pid) {
    const r = recipe(rid); if (!r) return;
    follow = { rid, pid: pid || '', wakeBefore: wake.on() };
    if (!follow.wakeBefore) wake.set(true);
    setTimeout(() => $('.frow.cur')?.scrollIntoView({ block: 'center' }), 60);
    const ph = $('#wfphoto');
    if (ph) ph.onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await stepPhoto(f); };
  }
  function leave() {
    flush(); unfit?.();
    if (follow && !follow.wakeBefore) wake.set(false);
    follow = null; closeVideo();
  }
  async function setPos(v) {
    const r = recipe(follow?.rid); if (!r) return;
    const p = readerProject(r.id, follow.pid), rows = rowsOf(r), n = rows.length;
    v = Math.max(0, Math.min(n, v));
    if (p) await setRows(p, v);
    else { const m = { ...(S.meta.wfollow || {}), [r.id]: v }; delete m.id; await setMeta('wfollow', m); }
    // atualiza só a lista e a barra: o vídeo aberto continua tocando
    for (const el of $$('.frow')) {
      const k = +el.dataset.i, b = el.querySelector('b');
      el.classList.toggle('done', k < v); el.classList.toggle('cur', k === v);
      b.textContent = (k < v ? '✓ ' : '') + b.textContent.replace(/^✓ /, '');
    }
    const now = $('#wfnow'); if (now) now.innerHTML = n ? v >= n ? esc(tr('✓ Tudo feito')) : `<b translate="no">${esc(rows[v])}</b> · ${v + 1}/${n}` : '';
    $('.frow.cur')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (v >= n && n) toast('Última carreira feita!');
  }
  const curPos = () => { const r = recipe(follow?.rid); return r ? posOf(r, readerProject(r.id, follow.pid)) : 0; };
  async function stepPhoto(file) {
    const r = recipe(follow?.rid); if (!r) return;
    const p = readerProject(r.id, follow.pid), rows = rowsOf(r), label = rows[Math.min(curPos(), rows.length - 1)] || '';
    const blob = await shrink(file, 1600);
    if (p) {
      await save('photos', { id: uid(), projectId: p.id, blob, date: today(), caption: [r.title, label].filter(Boolean).join(' · '), final: false, createdAt: Date.now() });
      toast(label ? `Foto salva no projeto (${label})` : 'Foto salva no projeto');
    } else {
      await addTest(r.id, { label, text: '', photo: blob });
      toast('Foto salva no diário da receita');
    }
  }

  /* ---------- diário de testes (receitas escritas) ---------- */
  const urls = new Map();
  const turl = t => { if (!t.photo) return ''; let u = urls.get(t.id); if (!u || u.b !== t.photo) { u = { b: t.photo, u: URL.createObjectURL(t.photo) }; urls.set(t.id, u); } return u.u; };
  async function addTest(rid, t) {
    const r = recipe(rid); if (!r) return;
    await save('recipes', { ...r, tests: [...(r.tests || []), { id: uid(), date: today(), createdAt: Date.now(), ...t }] });
  }
  function testsCard(r) {
    const list = [...(r.tests || [])].sort((a, b) => b.createdAt - a.createdAt);
    if (!r.mine && !list.length) return '';
    return `<div class="card wtests"><div class="sechead"><h2>Diário de testes</h2><button class="btn small" data-act="wtest" data-id="${r.id}">+ Anotar</button></div>
      ${list.length ? list.map(t => `<div class="wtest">${t.photo ? `<img src="${turl(t)}" alt="" loading="lazy">` : ''}<div><small>${esc(fmtDate(t.date))}${t.label ? ` · <b translate="no">${esc(t.label)}</b>` : ''}</small>${t.text ? `<p translate="no">${esc(t.text)}</p>` : ''}</div>
        <button class="icon-btn" data-act="wtestdel" data-id="${r.id}" data-t="${t.id}" aria-label="Apagar anotação">×</button></div>`).join('')
      : '<p class="hint">Anote cada teste: o que mudou, como ficou, o que ajustar. Fotos tiradas no modo “Seguir a receita” sem projeto também vêm para cá.</p>'}</div>`;
  }
  function testForm(rid) {
    const r = recipe(rid); if (!r) return;
    const rows = rowsOf(r);
    openDlg(`<form class="dform"><h2>Anotação de teste</h2>
      <label class="f">Carreira ou parte (opcional)<input name="label" list="wlabels" translate="no" placeholder="Ex.: Rnd 5"><datalist id="wlabels">${rows.map(x => `<option value="${esc(x)}">`).join('')}</datalist></label>
      <label class="f">O que aconteceu<textarea name="text" placeholder="Ex.: Teste 1: ficou largo, tirar 2 pontos na Rnd 5"></textarea></label>
      <label class="f">Foto (opcional)<input type="file" name="photo" accept="image/*"></label>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
      async fd => {
        const f = fd.get('photo'), text = fd.get('text').trim(), label = fd.get('label').trim();
        if (!text && !(f && f.size)) { toast('Escreva algo ou escolha uma foto'); return false; }
        await addTest(rid, { label, text, photo: f && f.size ? await shrink(f, 1600) : null });
        toast('Anotação salva'); render();
      });
  }

  return {
    followView, followMount, leave, testsCard, rowsOf, ytId,
    create, view, mount, flush, textHtml, formFields, readForm, situName,
    hasText: r => !!(r?.text || '').trim(),
    acts: {
      wnew: () => create(),
      wvideo: el => toggleVideo(el),
      wstep: el => { if (prefs().vibrate) navigator.vibrate?.(12); navigator.vibrate?.(+el.dataset.d > 0 ? 18 : [8, 40, 8]); setPos(curPos() + +el.dataset.d); },
      wgo: (el, e) => { const a = e?.target?.closest?.('a'); if (a) { window.open(a.href, '_blank', 'noopener'); return; } setPos(+el.dataset.i); },
      wfs: async el => { const v = Math.max(0.8, Math.min(2, Math.round(((prefs().wfs || 1) + 0.15 * el.dataset.d) * 100) / 100)); await setPref('wfs', v); $('.wfollow')?.style.setProperty('--wfs', v); },
      wtest: el => testForm(el.dataset.id),
      wtestdel: async el => {
        if (!await ask('Apagar esta anotação do diário?', 'Apagar')) return;
        const r = recipe(el.dataset.id); if (!r) return;
        await save('recipes', { ...r, tests: (r.tests || []).filter(t => t.id !== el.dataset.t) }); render();
      },
    },
  };
}
