/* Receita escrita: anotada de um vídeo ou aula, ou criação própria.
   Editor com barra de pontos (notação americana, britânica ou brasileira), carreiras numeradas sozinhas,
   marcas de tempo do vídeo que viram links e partes da peça. */
import { tr, LANG } from './i18n.js';
import * as WR from './wrender.js';
import * as FL from './filet.js';
const NOTATIONS = {
  us: { name: 'US (sc, hdc, dc)', label: 'R', st: ['all around', 'ch', 'sl st', 'sc', 'hdc', 'dc', 'tr', 'MR', 'inc', 'dec', 'sc2tog', 'dc2tog', 'FLO', 'BLO', 'popcorn', 'puff', 'bobble', 'st', 'sts', 'sk', 'rep', 'turn'] },
  uk: { name: 'UK (dc, htr, tr)', label: 'R', st: ['all around', 'ch', 'ss', 'dc', 'htr', 'tr', 'dtr', 'MR', 'inc', 'dec', 'dc2tog', 'tr2tog', 'FLO', 'BLO', 'popcorn', 'puff', 'bobble', 'st', 'sts', 'sk', 'rep', 'turn'] },
  pt: { name: 'Português (pb, pa)', label: 'C', st: ['em toda a volta', 'corr', 'pbx', 'pb', 'mpa', 'pa', 'pad', 'anel mágico', 'aum', 'dim', 'pipoca', 'puff', 'ponto fantasia', 'alça da frente', 'alça de trás', 'pt', 'pts', 'pular', 'repetir', 'virar'] },
};
const SITU = [['rascunho', 'Rascunho'], ['testando', 'Testando'], ['pronta', 'Pronta']];
// "Rnd 3:", "Row 12.", "R5:", "C4:", "Carreira 2 -", "Volta 7:" no começo da linha
const LABEL = WR.LABEL; // m[2] palavra, m[3] número, m[4] fim da faixa (Rnd 7-12)
// id do vídeo: youtu.be/ID, watch?v=ID, /shorts/ID, /embed/ID, /live/ID
const ytId = u => { try { const x = new URL(u); if (!/(^|\.)(youtube\.com|youtu\.be)$/i.test(x.hostname)) return ''; const id = /youtu\.be$/i.test(x.hostname) ? x.pathname.slice(1) : x.searchParams.get('v') || x.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] || ''; return /^[\w-]{6,20}$/.test(id) ? id : ''; } catch { return ''; } };
const fmtT = n => { n = Math.max(0, Math.floor(n)); const h = Math.floor(n / 3600), m = Math.floor(n % 3600 / 60), ss = String(n % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`; };
// vídeos da receita: o link principal é o 1º; os outros (tutorial em partes) vêm em r.videos
const vidsOf = r => [r?.link || '', ...(r?.videos || [])].map(u => /^https?:\/\//i.test(u || '') ? u : '');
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
  // aparência escolhida (vale para todas as receitas escritas e para a página exportada)
  const look = () => ({ style: WR.STYLES.some(x => x[0] === prefs().wstyle) ? prefs().wstyle : 'blocos', scheme: prefs().wscheme === 'vitral' ? 'vitral' : 'app', font: WR.FONTS.some(x => x[0] === prefs().wfont) ? prefs().wfont : 'app' });
  if (!document.getElementById('wrcss')) { const st = document.createElement('style'); st.id = 'wrcss'; st.textContent = WR.CSS; document.head.append(st); }
  WR.loadFont(look().font);
  // fotos guardadas na própria receita, por carreira
  const purl = new Map();
  const photoUrl = ph => { let u = purl.get(ph.id); if (!u || u.b !== ph.blob) { u = { b: ph.blob, u: URL.createObjectURL(ph.blob) }; purl.set(ph.id, u); } return u.u; };
  const phIdMap = r => { const m = {}; for (const ph of r.photos || []) if (ph.blob) (m[ph.key] ??= []).push(ph.id); return m; };
  const photoMap = (r, urlOf = photoUrl) => { const m = {}; for (const ph of r.photos || []) if (ph.blob) (m[ph.key] ??= []).push(urlOf(ph)); return m; };
  function textHtml(r, cur = null, extra = {}) {
    const vs = vidsOf(r);
    return WR.render(r, { esc, ...look(), cur, nota: notation(), photos: photoMap(r), phIds: phIdMap(r), timeHref: (t, v = 1) => timeHref(vs[v - 1] || '', t), ...extra });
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
        const r = { id: uid(), title: fd.get('title').trim(), written: true, mine, text: '', category: mine ? api.MINE_CAT : curCategory(), tags: [],
          author: mine ? (S.meta.user?.name || '') : fd.get('author').trim(), link, source: mine ? 'Autoral' : isYT(link) ? 'YouTube' : '',
          wstatus: mine ? fd.get('wstatus') : '', note: '', thumb: null, createdAt: Date.now() };
        await save('recipes', r);
        go(`#escrever-${r.id}`);
      });
    const f = $('#wnew');
    f.addEventListener('change', () => { const mine = f.kind.value === 'mine'; $('#w-video').hidden = mine; $('#w-mine').hidden = !mine; });
  }

  /* ---------- conversão de notação (pt ⇄ US ⇄ UK) ---------- */
  // [us, uk, pt]: abreviações e expressões comuns; o resto fica como está
  const CONV = [
    ['magic ring', 'magic ring', 'anel mágico'], ['MR', 'MR', 'anel mágico'],
    ['sc2tog', 'dc2tog', '2 pb juntos'], ['hdc2tog', 'htr2tog', '2 mpa juntos'], ['dc2tog', 'tr2tog', '2 pa juntos'], ['dc3tog', 'tr3tog', '3 pa juntos'],
    ['sl st', 'ss', 'pbx'], ['ch', 'ch', 'corr'], ['sc', 'dc', 'pb'], ['hdc', 'htr', 'mpa'], ['dc', 'tr', 'pa'], ['tr', 'dtr', 'pad'], ['dtr', 'trtr', 'pat'],
    ['inc', 'inc', 'aum'], ['dec', 'dec', 'dim'], ['sts', 'sts', 'pts'], ['st', 'st', 'pt'], ['sk', 'miss', 'pular'], ['sp', 'sp', 'esp'],
    ['FLO', 'FLO', 'alça da frente'], ['BLO', 'BLO', 'alça de trás'], ['popcorn', 'popcorn', 'pipoca'], ['bobble', 'bobble', 'ponto bolha'], ['picot', 'picot', 'picô'],
    ['in the same st', 'in the same st', 'no mesmo ponto'], ['in same st', 'in same st', 'no mesmo ponto'], ['in next st', 'in next st', 'no próximo ponto'], ['in each st', 'in each st', 'em cada ponto'],
    ['in same sp', 'in same sp', 'no mesmo esp'], ['in the same sp', 'in the same sp', 'no mesmo esp'],     ['in next', 'in next', 'no próximo'], ['in each', 'in each', 'em cada'], ['in ring', 'in ring', 'no anel'], ['around', 'around', 'ao redor'],
    ['counts as', 'counts as', 'conta como'], ['times', 'times', 'vezes'], ['repeat', 'repeat', 'repetir'], ['rep', 'rep', 'repetir'], ['join with', 'join with', 'fechar com'], ['join', 'join', 'fechar'], ['in', 'in', 'em'], ['into', 'into', 'em'],
  ];
  const IDX = { us: 0, uk: 1, pt: 2 };
  function convertNota(text, from, to) {
    const a = IDX[from], b = IDX[to];
    // mais longos primeiro; uma passada só, para "dc" (UK) virar "sc" sem depois virar outra coisa
    const pairs = new Map();
    for (const row of CONV) { const k = row[a].toLowerCase(); if (!pairs.has(k)) pairs.set(k, row[b]); }
    if (from === 'pt') { pairs.set('am', to === 'pt' ? 'am' : 'MR'); pairs.set('correntes', 'ch'); pairs.set('corrente', 'ch'); pairs.set('pontos', 'sts'); pairs.set('ponto', 'st'); }
    const keys = [...pairs.keys()].sort((x, y) => y.length - x.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'));
    const re = new RegExp(`(^|[^\\p{L}\\d])(${keys.join('|')})(?=$|[^\\p{L}])`, 'giu');
    const out = text.split('\n').map(line => {
      // rótulos das carreiras: R3 ⇄ C3, Rnd 3 ⇄ C3
      let l = line.replace(/^(\s*(?:\[[^\]]*\]\s*)?)(?:(Rnd|Round|Row|R|Carreira|Volta|C)\s*(\d+))/i, (m, pre, w, n) => pre + (to === 'pt' ? 'C' : 'R') + n);
      if (to === 'pt') l = l.replace(/\b(?:in|into) (?:the )?next (\d+)/gi, 'nos próximos $1');
      else if (from === 'pt') l = l.replace(/\bnos pr[óo]ximos (\d+)/gi, 'in next $1');
      // correntes: em inglês o número vem depois (ch 3, ch-3, ch-2 sp); em português, antes (3 corr, esp de 2 corr)
      if (to === 'pt' && from !== 'pt') l = l
        .replace(/\bch[-\s]?(\d+)[-\s]?(?:sp|space|loop|lp)s?\b/gi, 'esp de $1 corr').replace(/\bch[-\s]?(?:sp|space)s?\b/gi, 'esp de corr')
        .replace(/\bch[-\s]?(\d+)\b/gi, '$1 corr');
      else if (from === 'pt' && to !== 'pt') l = l
        .replace(/\besp(?:a[çc]o)?s?\s+de\s+(\d+)\s+corr(?:entes?)?\b/gi, 'ch-$1 sp').replace(/\besp(?:a[çc]o)?s?\s+de\s+corr(?:entes?)?\b/gi, 'ch-sp')
        .replace(/\b(\d+)\s+corr(?:entes?)?\b/gi, 'ch $1').replace(/\bcorr(?:entes?)?\s+(\d+)\b/gi, 'ch $1');
      return l.replace(re, (m, pre, w) => { const v = pairs.get(w.toLowerCase().replace(/\s+/g, ' ')); return v == null ? m : pre + v; });
    });
    return out.join('\n');
  }
  // em que notação o texto parece estar
  function guessNota(text) {
    const t = ' ' + text.toLowerCase() + ' ';
    const c = re => (t.match(re) || []).length;
    const pt = c(/[^\p{L}](pb|pa|mpa|corr|pbx|aum|dim|pts?)[^\p{L}]/gu), en = c(/[^\p{L}](sc|hdc|dc|ch|sl st|inc|dec|sts?|htr|ss|tr)[^\p{L}]/gu);
    if (pt > en) return 'pt';
    if (!en) return '';
    return c(/[^\p{L}](htr|ss|miss)[^\p{L}]/gu) > c(/[^\p{L}](hdc|sl st|sc|sk)[^\p{L}]/gu) ? 'uk' : 'us';
  }

  /* ---------- pedido para uma IA: transcrição do vídeo → receita no formato do app ---------- */
  const NOTE_AI = {
    pt: 'Use a notação brasileira (corr, pbx, pb, mpa, pa, pad, aum, dim, anel mágico) e numere as carreiras como C1:, C2:, C3:…',
    us: 'Use US crochet terms (ch, sl st, sc, hdc, dc, tr, inc, dec, MR) and number the rounds as R1:, R2:, R3:…',
    uk: 'Use UK crochet terms (ch, ss, dc, htr, tr, dtr, inc, dec, MR) and number the rounds as R1:, R2:, R3:…',
  };
  // o pedido sai em português com o app em português; em qualquer outro idioma, em inglês (as IAs entendem bem)
  const promptEN = () => LANG !== 'pt';
  // exemplos do formato, na notação da receita
  const EX = {
    pt: { lab: 'C', range: 'C5-8', rep: '"*1 pb, 2 pa no próximo ponto* ao redor"', grp: '"(2 pa, 2 corr, 2 pa) no espaço"', color: 'Rosa', part: 'Nome da parte', mat: 'Materiais' },
    us: { lab: 'R', range: 'R5-8', rep: '"*1 sc, 2 dc in next st* around"', grp: '"(2 dc, ch 2, 2 dc) in the sp"', color: 'Pink', part: 'Part name', mat: 'Materials' },
    uk: { lab: 'R', range: 'R5-8', rep: '"*1 dc, 2 tr in next st* around"', grp: '"(2 tr, ch 2, 2 tr) in the sp"', color: 'Pink', part: 'Part name', mat: 'Materials' },
  };
  function aiPrompt(r, trans, nota, v = 0) {
    const vs = vidsOf(r), nv = vs.filter(Boolean).length, many = nv > 1, link = vs[v] || '';
    const sofar = v > 0 ? (($('#wtext')?.value ?? r.text) || '').split('\n').filter(x => x.trim()).slice(-12).join('\n') : '';
    const X = EX[nota] || EX.pt, en = nota === 'us' || nota === 'uk', vt = v > 0 ? `v${v + 1} ` : '';
    const L = promptEN() ? [
      'Turn the transcript below, from a crochet video, into a written pattern, round by round.',
      '',
      `Pattern: ${r.title || ''}`,
      r.author ? `Video by: ${r.author}` : '',
      link ? `Video: ${link}` : '',
      ...(many ? ['', `This tutorial has ${nv} videos; this request is only for video ${v + 1}.`] : []),
      ...(sofar ? ['The pattern written so far, from the previous videos, ends like this:', sofar, `Continue from there: don't repeat what is already written; keep the round numbering, or start a new part (### ${X.part}) if this video starts another piece.`] : []),
      '',
      'Format rules (the text will be pasted into an app that reads this format):',
      `- ${{ pt: 'Use Brazilian Portuguese crochet notation (corr, pbx, pb, mpa, pa, pad, aum, dim, anel mágico) and number the rounds as C1:, C2:, C3:…', us: 'Use US crochet terms (ch, sl st, sc, hdc, dc, tr, inc, dec, MR) and number the rounds as R1:, R2:, R3:…', uk: 'Use UK crochet terms (ch, ss, dc, htr, tr, dtr, inc, dec, MR) and number the rounds as R1:, R2:, R3:…' }[nota] || ''}`,
      en ? `- Write the WHOLE pattern in English, like a ${nota === 'us' ? 'US' : 'UK'} crochet pattern: instructions, tips, part names, ${nota === 'uk' ? 'colours' : 'colors'} and materials. Write chains as "ch 3" / "ch-3 sp".` : '- Write the WHOLE pattern in Brazilian Portuguese: instructions, tips, part names, colors and materials (the materials section is called "Materiais"). Chains go number first: "3 corr", "esp de 2 corr".',
      `- One round per line, starting with the label. Identical consecutive rounds can go together: "${X.range}: …".`,
      `- The starting chain (foundation chain) IS round 1: write "${X.lab}1: ch 145 …" and the first round of stitches is ${X.lab}2. Never write "foundation row", "base", "${X.lab}0" or an unnumbered chain line: the app only counts numbered rounds.`,
      '- If a piece must be made more than once (e.g. 2 identical bands), say it in the part title: "### Top band (make 2)".',
      '- At the end of each round, the stitch count in parentheses, e.g. (24). If it can\'t be known, leave it out.',
      `- Repeats with asterisks: ${X.rep}. Groups worked in the same stitch in parentheses: ${X.grp}.`,
      `- ${nota === 'uk' ? 'Colour' : 'Color'} changes on their own line before the round, starting with 🎨, e.g. 🎨 ${X.color}.`,
      `- Pieces with separate parts: part title on its own line "### ${X.part}".`,
      `- Start with a "${X.mat}" section (lines starting with "- ": yarn, hook size in mm, other supplies) if the video mentions it.`,
      `- When the transcript has the time, put it at the end of the round in square brackets${vt ? `, with "v${v + 1}" before it (it is video ${v + 1})` : ''}, e.g. ${X.lab}4: … (24) [${vt}03:25]`,
      '- Don\'t invent stitches or counts. Where the transcript isn\'t clear (the person only shows it, "do it like this"), write the round as best you can and mark it with (?) so I can check it in the video.',
      '- Reply with the pattern only, no comments before or after.',
      '',
      ...(trans === null ? ['Watch the video at the link above (use its captions or transcript) and write the pattern from it.'] : ['Transcript:', trans || '(paste the video transcript here)']),
    ] : [
      'Transforme a transcrição abaixo, de um vídeo de crochê, numa receita escrita, carreira por carreira.',
      '',
      `Receita: ${r.title || ''}`,
      r.author ? `Criadora do vídeo: ${r.author}` : '',
      link ? `Vídeo: ${link}` : '',
      ...(many ? ['', `Este tutorial tem ${nv} vídeos; este pedido é só do vídeo ${v + 1}.`] : []),
      ...(sofar ? ['A receita escrita até agora, dos vídeos anteriores, termina assim:', sofar, 'Continue a partir daí: não repita o que já está escrito; siga a numeração das carreiras, ou comece uma parte nova (### Nome da parte) se este vídeo começar outra peça.'] : []),
      '',
      'Regras de formato (o texto vai ser colado num app que lê esse formato):',
      `- ${NOTE_AI[nota] || NOTE_AI.pt}`,
      ...(en ? [`- Escreva a receita INTEIRA em inglês, como uma receita ${nota === 'us' ? 'americana' : 'britânica'} de crochê: instruções, dicas, nomes das partes, das cores e dos materiais (a seção de materiais se chama "Materials"). Nada em português.`] : []),
      `- Uma carreira por linha, começando pelo rótulo. Carreiras iguais seguidas podem ir juntas: "${X.range}: …".`,
      `- A corrente do começo (correntinha de base) É a carreira 1: escreva "${X.lab}1: 145 corr …" e a primeira carreira de pontos é a ${X.lab}2. Nunca escreva "carreira de base", "base:", "${X.lab}0" nem uma linha de correntes sem número: o app só conta carreiras numeradas.`,
      '- Se uma peça precisa ser feita mais de uma vez (ex.: 2 faixas iguais), diga no título da parte: "### Faixa superior (fazer 2)".',
      '- No fim de cada carreira, a contagem de pontos entre parênteses, ex.: (24). Se não der para saber, deixe sem.',
      `- Repetições com asteriscos: ${X.rep}. Grupos no mesmo ponto entre parênteses: ${X.grp}.`,
      `- Troca de cor numa linha própria antes da carreira, começando com 🎨, ex.: 🎨 ${X.color}.`,
      `- Peças com partes separadas: título da parte numa linha "### ${X.part}".`,
      `- Comece com uma seção "${X.mat}" (linhas com "- ": linha, agulha em mm, outros) se o vídeo falar disso.`,
      v > 0 ? `- Quando a transcrição tiver o minuto, coloque no fim da carreira entre colchetes, com "v${v + 1}" antes (é o vídeo ${v + 1}), ex.: ${X.lab}4: … (24) [v${v + 1} 03:25]` : `- Quando a transcrição tiver o minuto, coloque no fim da carreira entre colchetes, ex.: ${X.lab}4: … (24) [03:25]`,
      '- Não invente pontos ou contagens. Onde a transcrição não deixar claro (a pessoa só mostra, "faz assim"), escreva a carreira como der e marque com (?) para eu conferir no vídeo.',
      '- Responda só com a receita, sem comentários antes ou depois.',
      '',
      ...(trans === null ? ['Assista ao vídeo do link acima (use a legenda ou a transcrição dele) e escreva a receita a partir dele.'] : ['Transcrição:', trans || '(cole aqui a transcrição do vídeo)']),
    ];
    return L.filter((x, k) => x || L[k - 1]).join('\n');
  }
  function aiAsk(id, startV) {
    const r = recipe(id); if (!r) return;
    const vs = vidsOf(r), nv = vs.filter(Boolean).length;
    // tutorial em vários vídeos: um pedido por vídeo; sugere o próximo que ainda não entrou na receita
    const txt = $('#wtext')?.value ?? r.text ?? '';
    const usedV = Math.max(0, ...[...txt.matchAll(/\[\s*v(\d{1,2})\s/gi)].map(m => +m[1] - 1));
    const defV = startV != null && vs[startV] ? startV : !txt.trim() ? 0 : Math.min(vs.length - 1, Math.max(1, usedV + 1));
    let goNext = false;
    openDlg(`<form class="dform" id="waif"><h2>🤖 Pedido para uma IA</h2>
      ${nv > 1 ? `<label class="f">De qual vídeo é este pedido?<select id="waiv">${vs.map((u, k) => u ? `<option value="${k}" ${k === defV ? 'selected' : ''}>${tr('Vídeo')} ${k + 1}</option>` : '').join('')}</select><span class="hint">Um vídeo por vez: a resposta entra no fim da receita, depois do que já está escrito.</span></label>` : ''}
      <p class="hint">1. No YouTube, abra a descrição do vídeo e toque em <b>Mostrar transcrição</b>. Copie o texto e cole aqui.</p>
      <textarea id="waitr" rows="6" placeholder="Cole aqui a transcrição (pode ser com os minutos)"></textarea>
      <p class="hint">2. Copie o pedido pronto (ou envie direto para o app do Claude ou de outra IA) e mande para ela.</p>
      <div class="actions"><button type="button" class="btn primary" id="waicp">📋 Copiar pedido</button>${navigator.share ? '<button type="button" class="btn" id="waish">Enviar…</button>' : ''}</div>
      ${vs.some(Boolean) ? `<p class="hint">Sem transcrição? Algumas IAs, como o Gemini, assistem ao vídeo pelo link:</p>
      <div class="actions"><button type="button" class="btn" id="wailk">🔗 Copiar pedido só com o link</button>${navigator.share ? '<button type="button" class="btn" id="wailks">Enviar…</button>' : ''}</div>` : ''}
      <p class="hint">3. Copie a resposta da IA e cole aqui; ela entra no fim do texto da receita.</p>
      <textarea id="waians" rows="5" placeholder="Cole aqui a resposta da IA"></textarea>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Fechar</button><button class="btn${nv > 1 ? '' : ' primary'}" id="waiput">Colocar na receita</button>${nv > 1 ? '<button type="button" class="btn primary" id="wainext" hidden></button>' : ''}</div></form>`,
      () => {
        const ans = $('#waians').value.replace(/^```\w*\n?|```\s*$/g, '').trim();
        if (!ans) { goNext = false; toast('Cole a resposta da IA primeiro'); return false; }
        const ta = $('#wtext');
        if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); insert(ta, (ta.value.trim() ? '\n\n' : '') + ans); }
        else { const cur = recipe(id); save('recipes', { ...cur, text: [cur.text || '', ans].filter(x => x.trim()).join('\n\n') }); }
        toast('Receita colada. Confira com o vídeo!');
        // próximo vídeo: abre o pedido dele logo depois de fechar este
        if (goNext) { const nx = nextV(); setTimeout(() => aiAsk(id, nx), 60); }
      });
    const pv = () => +($('#waiv')?.value || 0);
    const nextV = () => vs.findIndex((u, k) => k > pv() && u);
    // não é o último vídeo: "Colocar e ir para o vídeo N"
    const nb = $('#wainext');
    const upd = () => { if (!nb) return; const n = nextV(); nb.hidden = n < 0; nb.textContent = `${tr('Colocar e ir para o vídeo')} ${n + 1}`; $('#waiput').classList.toggle('primary', n < 0); };
    upd(); $('#waiv')?.addEventListener('change', upd);
    nb?.addEventListener('click', () => { goNext = true; $('#waif').requestSubmit(); });
    const text = () => aiPrompt(recipe(id), $('#waitr').value.trim(), $('#wnot')?.value || notation(), pv());
    $('#waicp').addEventListener('click', async () => {
      if (!$('#waitr').value.trim()) toast('Sem transcrição: o pedido vai com um espaço para você colar');
      try { await navigator.clipboard.writeText(text()); toast('Pedido copiado. Cole na conversa com a IA'); }
      catch { const t = $('#waitr'); t.value = text(); t.select(); toast('Selecionei o pedido: copie pelo menu'); }
    });
    $('#waish')?.addEventListener('click', () => navigator.share({ text: text() }).catch(() => {}));
    const ltext = () => aiPrompt(recipe(id), null, $('#wnot')?.value || notation(), pv());
    $('#wailk')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(ltext()); toast('Pedido copiado. Cole no Gemini (ou outra IA que abra vídeos)'); } catch { const t = $('#waitr'); t.value = ltext(); t.select(); toast('Selecionei o pedido: copie pelo menu'); } });
    $('#wailks')?.addEventListener('click', () => navigator.share({ text: ltext() }).catch(() => {}));
  }

  // de onde o editor foi aberto (ex.: o projeto com o cronômetro): "Salvar e terminar" volta para lá
  let cameFrom = { id: '', hash: '' }, ideaNext = '';
  // aberto a partir de uma ideia (receita nova de um vídeo): terminar leva para a receita, que é o que você está fazendo
  const fromIdea = id => { ideaNext = id; };
  document.addEventListener('click', e => { const a = e.target.closest?.('a[data-fromidea]'); if (a) ideaNext = a.getAttribute('href').slice(10); }, true);
  addEventListener('hashchange', e => {
    const to = location.hash, from = new URL(e.oldURL).hash;
    const m = to.match(/^#escrever-(.+)$/);
    // vindo do desenho em filé (que é parte do editor), mantém a tela de antes: senão "Salvar e terminar" volta ao desenho e vira um vai e volta
    if (m && !from.startsWith('#escrever-') && !(from.startsWith('#file-') && cameFrom.id === m[1])) { cameFrom = { id: m[1], hash: ideaNext === m[1] ? '' : from }; ideaNext = ''; }
  });
  // a tela pode ter sido desenhada antes deste aviso: acerta o link na hora do toque
  document.addEventListener('click', e => { const b = e.target.closest?.('#wdone'); const m = location.hash.match(/^#escrever-(.+)$/); if (b && m) b.href = backTo(m[1]); }, true);
  const backTo = id => cameFrom.id === id && cameFrom.hash && cameFrom.hash !== '#' ? cameFrom.hash : `#rec-${id}`;

  /* ---------- tradução completa da receita por uma IA ---------- */
  const TR_TO = {
    us: ['inglês (US)', 'inglês, no estilo das receitas americanas de crochê (US terms: ch, sl st, sc, hdc, dc, tr, inc, dec, MR, sk, sp, st/sts), com as carreiras como R1:, R2:…', 'EN'],
    uk: ['inglês (UK)', 'inglês, no estilo das receitas britânicas de crochê (UK terms: ch, ss, dc, htr, tr, dtr, inc, dec, MR, miss, sp, st/sts), com as carreiras como R1:, R2:…', 'UK'],
    pt: ['português', 'português do Brasil, com a notação brasileira de crochê (corr, pbx, pb, mpa, pa, pad, aum, dim, anel mágico, pular, esp, pt/pts), com as carreiras como C1:, C2:…', 'PT'],
  };
  const TR_EN = {
    us: 'English, in the style of US crochet patterns (US terms: ch, sl st, sc, hdc, dc, tr, inc, dec, MR, sk, sp, st/sts), with rounds as R1:, R2:…',
    uk: 'English, in the style of UK crochet patterns (UK terms: ch, ss, dc, htr, tr, dtr, inc, dec, MR, miss, sp, st/sts), with rounds as R1:, R2:…',
    pt: 'Brazilian Portuguese, with Brazilian crochet notation (corr, pbx, pb, mpa, pa, pad, aum, dim, anel mágico, pular, esp, pt/pts), with rounds as C1:, C2:…',
  };
  function trPrompt(r, to) {
    const T = TR_TO[to];
    if (promptEN()) return [
      `Translate the crochet pattern below into ${TR_EN[to]}.`,
      '',
      'Rules (the text will be pasted back into an app that reads this format):',
      '- Translate EVERYTHING: instructions, tips, part names, colours and materials. Nothing may stay in the old language.',
      `- The materials section is called "${to === 'pt' ? 'Materiais' : 'Materials'}".`,
      '- Keep the format: one round per line with its label; ranges like "R5-8:"; parts as "### Name"; colour lines starting with 🎨 (translate the colour name and keep whatever is in parentheses); assembly steps with 🪡; lists with "- ".',
      '- Keep as they are: counts in parentheses, e.g. (24); video times, e.g. [03:25] or [v2 03:25]; comments in { }; warnings in ! !; round references like [R2]; repeats with * * and ×; and the (?) doubt marks.',
      "- Don't add, remove or correct stitches or counts: only translate.",
      '- Reply with the translated pattern only, no comments before or after.',
      '',
      'Pattern:',
      (r.text || '').trim(),
    ].join('\n');
    return [
      `Traduza a receita de crochê abaixo para ${T[1]}.`,
      '',
      'Regras (o texto vai ser colado de volta num app que lê esse formato):',
      '- Traduza TUDO: instruções, dicas, nomes das partes, das cores e dos materiais. Nada pode ficar no idioma antigo.',
      `- A seção de materiais se chama "${to === 'pt' ? 'Materiais' : 'Materials'}".`,
      '- Mantenha o formato: uma carreira por linha com o rótulo; faixas como "R5-8:"; partes em "### Nome"; linhas de cor começando com 🎨 (traduza o nome da cor e mantenha o que estiver entre parênteses); passos de montagem com 🪡; listas com "- ".',
      '- Mantenha como estão: contagens entre parênteses, ex.: (24); minutos do vídeo, ex.: [03:25] ou [v2 03:25]; comentários entre { }; avisos entre ! !; citações de carreira como [R2]; repetições com * * e ×; e as marcas (?) de dúvida.',
      '- Não acrescente, não tire e não corrija pontos nem contagens: só traduza.',
      '- Responda só com a receita traduzida, sem comentários antes ou depois.',
      '',
      'Receita:',
      (r.text || '').trim(),
    ].join('\n');
  }
  async function aiTranslate(id) {
    const r = recipe(id); if (!r) return;
    const ta0 = $('#wtext'); if (ta0 && location.hash === `#escrever-${id}`) { pending = { id, text: ta0.value }; await flush(); }
    if (!(recipe(id).text || '').trim()) return toast('A receita ainda não tem texto para traduzir');
    const cur = $('#wnot')?.value || notation();
    openDlg(`<form class="dform" id="waitrf"><h2>🌐 Traduzir com IA</h2>
      <p class="hint">O app monta um pedido com a receita inteira. Mande para o Gemini, o Claude ou outra IA e cole a resposta aqui.</p>
      <div class="f"><b>Traduzir para</b><div class="chips wrap">${Object.entries(TR_TO).map(([k, v]) => `<label class="chip"><input type="radio" name="to" value="${k}" ${k === cur ? 'checked' : ''} hidden><span>${v[0]}</span></label>`).join('')}</div></div>
      <div class="actions"><button type="button" class="btn primary" id="wtrcp">📋 Copiar pedido</button>${navigator.share ? '<button type="button" class="btn" id="wtrsh">Enviar…</button>' : ''}</div>
      <textarea id="wtrans" rows="6" placeholder="Cole aqui a receita traduzida"></textarea>
      <fieldset class="wkind"><legend>O que fazer com a tradução</legend>
        <label><input type="radio" name="how" value="copy" checked><span>Criar uma cópia traduzida (a original fica)</span></label>
        <label><input type="radio" name="how" value="replace"><span>Trocar o texto desta receita</span></label></fieldset>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Fechar</button><button class="btn primary">Usar a tradução</button></div></form>`,
      async fd => {
        const ans = $('#wtrans').value.replace(/^```\w*\n?|```\s*$/g, '').trim();
        if (!ans) { toast('Cole a resposta da IA primeiro'); return false; }
        const to = fd.get('to'), src = recipe(id);
        if (to !== notation()) await setPref('notation', to);
        if (fd.get('how') === 'replace') {
          const before = src.text;
          await save('recipes', { ...src, text: ans });
          if (location.hash === `#escrever-${id}`) render();
          api.toastUndo('Texto trocado pela tradução', async () => { await save('recipes', { ...recipe(id), text: before }); render(); });
        } else {
          const copy = { ...src, id: uid(), title: `${src.title || 'Receita'} (${TR_TO[to][2]})`, text: ans, createdAt: Date.now(), transOf: id };
          delete copy.updatedAt; delete copy.deleted; delete copy.marks;
          await save('recipes', copy);
          // projeto em andamento com a original: oferece passar para a cópia traduzida (contador e fotos ficam)
          const pj = S.projects.filter(x => x.recipeId === id && !x.deleted && x.status !== 'finalizado');
          if (pj.length === 1 && await ask(`Usar a cópia traduzida no projeto “${pj[0].name}”? O contador, as fotos e o diário continuam iguais.`, 'Usar a cópia', 'Agora não')) {
            await save('projects', { ...proj(pj[0].id), recipeId: copy.id });
            toast(`“${pj[0].name}” agora usa a cópia traduzida`);
          } else toast('Cópia traduzida criada');
          go(`#escrever-${copy.id}`);
        }
      });
    const f = $('#waitrf');
    for (const l of f.querySelectorAll('.chip input')) l.closest('.chip').setAttribute('aria-pressed', l.checked);
    f.addEventListener('change', e => { if (e.target.name === 'to') for (const l of f.querySelectorAll('.chip input')) l.closest('.chip').setAttribute('aria-pressed', l.checked); });
    const text = () => trPrompt(recipe(id), f.to.value);
    $('#wtrcp').addEventListener('click', async () => { try { await navigator.clipboard.writeText(text()); toast('Pedido copiado. Cole na conversa com a IA'); } catch { const t = $('#wtrans'); t.value = text(); t.select(); toast('Selecionei o pedido: copie pelo menu'); } });
    $('#wtrsh')?.addEventListener('click', () => navigator.share({ text: text() }).catch(() => {}));
  }

  /* ---------- editor ---------- */
  function bar() {
    const n = notation(), N = NOTATIONS[n];
    const b = (v, cls = '') => `<button type="button" class="wb ${cls}" translate="no" data-ins="${esc(v)}">${esc(v)}</button>`;
    return `<div class="wbar">
      <div class="wrowb">
        <button type="button" class="wb lab" data-wact="rnd" translate="no">+ ${N.label}</button>
        <button type="button" class="wb lab" data-wact="open" title="Carreira até a medida" aria-label="Carreira até a medida" translate="no">+ ${N.label} ?</button>
        <button type="button" class="wb lab" data-wact="part">+ Parte</button>
        <button type="button" class="wb lab" data-wact="time" id="wtimeb">${YT.player ? '⏱ Anotar aqui' : '⏱'}</button>
        ${b('[ ]', 'sym')}${b('( )', 'sym')}${b('{ }', 'sym')}${b('* *', 'sym')}${b('×', 'sym')}${b(',', 'sym')}${b('! !', 'sym')}
        <button type="button" class="wb lab" data-wact="count" title="Contar os pontos desta carreira" aria-label="Contar os pontos desta carreira">Σ</button>
        <button type="button" class="wb lab" data-wact="color" title="Cor do fio" aria-label="Cor do fio">🎨</button>
        <button type="button" class="wb lab" data-wact="mat" title="Materiais" aria-label="Materiais">🧶</button>
        <button type="button" class="wb lab" data-wact="asm" title="Passo de montagem" aria-label="Passo de montagem">🪡</button>
        <button type="button" class="wb lab" data-wact="filet" title="${esc(tr('Desenho em filé'))}" aria-label="${esc(tr('Desenho em filé'))}">▦</button>
        <button type="button" class="wb lab" data-wact="help" title="Como escrever" aria-label="Como escrever">?</button>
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
      <div class="whead"><div><b translate="no">${esc(r.title || 'Sem título')}</b>${credit ? `<small>${esc(credit)}</small>` : ''}</div>
        ${vidsOf(r).some(ytId) ? `<button type="button" class="chip small" data-act="wvideo" aria-pressed="false">▶ ${vidsOf(r).filter(ytId).length > 1 ? 'Vídeos' : 'Vídeo'}</button>` : ''}
        ${r.mine ? '' : `<button type="button" class="chip small" data-act="waiask" data-id="${id}">🤖 Pedido p/ IA</button>`}
        <button type="button" class="chip small icon" data-act="waitr" data-id="${id}" aria-label="Traduzir com IA" title="Traduzir com IA">🌐</button>
        <select id="wnot" aria-label="Notação dos pontos">${Object.entries(NOTATIONS).map(([k, v]) => `<option value="${k}" ${k === notation() ? 'selected' : ''}>${v.name}</option>`).join('')}</select></div>
      <div id="ytbox" hidden></div>
      <div id="wbarbox">${bar()}</div>
      <textarea id="wtext" spellcheck="false" autocapitalize="off" placeholder="O primeiro botão da barra começa a carreira 1. Ao pular de linha, o número da próxima aparece sozinho.">${esc(r.text || '')}</textarea>
      <div class="wphstrip" id="wphstrip">${stripHtml(r)}</div>
      <div class="wfoot"><button type="button" class="btn small" id="wphbtn">📷 Foto</button><p class="hint" id="wsaved">Salva sozinho enquanto você escreve.</p><a class="btn primary small" href="${backTo(id)}" id="wdone">✓ Salvar e terminar</a></div>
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
    if (s === '[ ]' || s === '( )' || s === '{ }' || s === '* *' || s === '! !') {
      const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd);
      const pre0 = /[A-Za-zÀ-ú0-9)\]}*]$/.test(before) && s !== '! !' ? (s === '* *' || s === '[ ]' || s === '( )' ? ', ' : ' ') : '';
      return insert(ta, pre0 + s[0] + sel + s[2], pre0.length + 1 + sel.length, pre0.length + 1 + sel.length);
    }
    // cada ponto entra com ", " depois (sc, dc, …); vírgula que sobraria antes de ×, ) ou ] sai
    if (s === ',') { if (/, ?$/.test(before)) return; if (/ $/.test(before)) ta.setSelectionRange(ta.selectionStart - 1, ta.selectionEnd); return insert(ta, ', '); }
    if (s === '×' && /, $/.test(before)) ta.setSelectionRange(ta.selectionStart - 2, ta.selectionEnd);
    const b2 = ta.value.slice(0, ta.selectionStart);
    if (s === '×') return insert(ta, (b2 && !/\s$/.test(b2) ? ' ' : '') + '×');
    const pre = !b2 || /[\s([{]$/.test(b2) ? '' : /[A-Za-zÀ-ú)\]}]$/.test(b2) || /\bch-\d+$/i.test(b2) ? ', ' : ' ';
    // corrente em inglês: "ch-" e você completa com o número (ch-3) ou "sp" (ch-sp)
    if (s === 'ch' && notation() !== 'pt') return insert(ta, pre + 'ch-');
    const post = /^[\]),.}]/.test(after) ? '' : ', ';
    insert(ta, pre + s + post);
  }
  // número da próxima carreira: continua a última numerada acima do cursor
  function nextLabel(ta) {
    const lines = ta.value.slice(0, ta.selectionStart).split('\n');
    for (let k = lines.length - 1; k >= 0; k--) {
      if (/^\s*#/.test(lines[k])) break; // parte nova: recomeça do 1
      const m = lines[k].match(LABEL);
      if (m) return `${WR.lab(m[2], +(m[4] || m[3]) + 1)}: `;
    }
    return `${WR.lab(NOTATIONS[notation()].label, 1)}: `;
  }
  function newLine(ta) {
    // vírgula que sobrou no fim da carreira sai ao pular de linha
    if (ta.selectionStart === ta.selectionEnd) { const a0 = ta.selectionStart, m0 = ta.value.slice(0, a0).match(/, ?$/); if (m0) { ta.setRangeText('', a0 - m0[0].length, a0); ta.setSelectionRange(a0 - m0[0].length, a0 - m0[0].length); } }
    const v = ta.value, a = ta.selectionStart;
    const ls = v.lastIndexOf('\n', a - 1) + 1, line = v.slice(ls, a);
    // lista (materiais): Enter continua com "- "; item vazio + Enter encerra
    const li = line.match(/^(\s*)- (.*)$/);
    if (li && ta.selectionStart === ta.selectionEnd) {
      if (!li[2].trim()) { ta.setRangeText('', ls, a, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); return true; }
      insert(ta, `\n${li[1]}- `); return true;
    }
    const m = line.match(LABEL);
    if (!m) return false;
    if (!line.slice(m[0].length).trim() && ta.selectionStart === ta.selectionEnd) {
      // carreira vazia + Enter: para de numerar (como numa lista)
      ta.setRangeText('', ls, a, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); return true;
    }
    insert(ta, '\n' + `${m[1]}${WR.lab(m[2], +(m[4] || m[3]) + 1)}: `);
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
      if (act === 'filet') { try { sessionStorage.setItem('filpos:' + id, String(a)); } catch { /* */ } queue(id, v); flush().then(() => api.openFilet(id)); return; }
      if (act === 'rnd') insert(ta, (atStart ? '' : '\n') + nextLabel(ta));
      if (act === 'open') insert(ta, (atStart ? '' : '\n') + nextLabel(ta).replace(/: $/, '-?: '));
      else if (act === 'part') { const t = (atStart ? '' : '\n') + (v && !/\n\n$/.test(v.slice(0, a)) && v.slice(0, a).trim() ? '\n' : '') + '### '; const nm = tr('Nome da parte'); insert(ta, t + nm + '\n', t.length, t.length + nm.length); }
      else if (act === 'time' && YT.player?.getCurrentTime) { insert(ta, `[${YT.vi ? `v${YT.vi + 1} ` : ''}${fmtT(YT.player.getCurrentTime())}] `); toast('Minuto anotado'); }
      else if (act === 'time') { insert(ta, '[00:00] ', 1, 6); tmode = { at: ta.selectionStart }; }
      else if (act === 'mystitch') return myStitches();
      else if (act === 'count') return countLine(ta);
      else if (act === 'color') return colorDlg(ta);
      else if (act === 'mat') return addMaterials(ta);
      else if (act === 'asm') { const v = ta.value, a = ta.selectionStart, ls = v.lastIndexOf('\n', a - 1) + 1, le = v.indexOf('\n', a), end = le < 0 ? v.length : le;
        // o passo vai numa linha própria, logo depois da carreira onde está o cursor
        if (v.slice(ls, end).trim()) { ta.setSelectionRange(end, end); insert(ta, '\n🪡 '); } else insert(ta, '🪡 ');
        ta.focus(); return; }
      else if (act === 'help') return help();
      ta.focus();
    });
    // 📷: câmera ou galeria; a foto fica na carreira onde estava o cursor
    $('#wphbtn').onclick = async () => { const st = stepAt(ta); await flush(); photoAsk(id, st); };
    $('#wphstrip').onclick = async e => { const b = e.target.closest('[data-ph]'), add = e.target.closest('.wphadd'); if (!b && !add) return; const st = stepAt(ta); await flush(); if (b) photoEdit(id, b.dataset.ph); else photoAsk(id, st); };
    $('#wnot').onchange = async e => {
      const from = notation(), to = e.target.value;
      await setPref('notation', to); box.innerHTML = bar();
      const ta = $('#wtext'); if (!ta?.value.trim() || from === to) return;
      const guess = guessNota(ta.value) || from;
      // receita já em português mas com "corr 3" (sobra de uma conversão antiga): oferece pôr o número antes
      if (guess === to && to === 'pt' && /\bcorr(?:entes?)?\s+\d/i.test(ta.value)) {
        if (!await ask('Arrumar as correntes desta receita para o jeito do português (“corr 3” vira “3 corr”)?', 'Arrumar', 'Agora não')) return;
        const before = ta.value; ta.value = before.replace(/\bcorr(?:entes?)?\s+(\d+)\b/gi, '$1 corr'); ta.dispatchEvent(new Event('input', { bubbles: true }));
        return api.toastUndo('Correntes arrumadas', () => { ta.value = before; ta.dispatchEvent(new Event('input', { bubbles: true })); });
      }
      if (guess === to) return;
      if (!await ask(`Converter o texto da receita de ${NOTATIONS[guess].name} para ${NOTATIONS[to].name}? Você pode desfazer logo depois.`, 'Converter', 'Só a barra')) return;
      const before = ta.value, after = convertNota(before, guess, to);
      if (after === before) return toast('Nada para converter');
      ta.value = after; ta.dispatchEvent(new Event('input', { bubbles: true }));
      api.toastUndo('Receita convertida. Confira os pontos menos comuns.', () => { ta.value = before; ta.dispatchEvent(new Event('input', { bubbles: true })); });
    };
    if (!ta.value) setTimeout(() => ta.focus(), 50);
  }

  // carreira onde está o cursor (para foto e contagem)
  function stepAt(ta) {
    const before = ta.value.slice(0, ta.selectionStart).split('\n');
    let part = '';
    for (const l of ta.value.slice(0, ta.selectionStart).split('\n')) { const p = l.match(/^\s*#{1,3}\s*(.+)$/); if (p) part = p[1].replace(/\s*\((?:×|x)\s*\d+\)\s*$/i, ''); }
    for (let k = before.length - 1; k >= 0; k--) { if (/^\s*#/.test(before[k])) break; const m = before[k].match(LABEL); if (m) return { label: WR.lab(m[2], m[3]), key: WR.photoKey(part, +m[3]), line: k }; if (!before[k].trim()) break; }
    return null;
  }
  const stripHtml = r => {
    const list = (r.photos || []).filter(p => p.blob);
    return list.length ? `${list.map(p => `<button type="button" class="wphit" data-ph="${p.id}"><img src="${photoUrl(p)}" alt=""><span translate="no">${esc(p.label || '—')}</span></button>`).join('')}<button type="button" class="wphit wphadd" aria-label="Foto">＋</button>` : '';
  };
  const refreshStrip = rid => { const el = $('#wphstrip'); const r = recipe(rid); if (el && r) el.innerHTML = stripHtml(r); };
  function photoAsk(rid, st) {
    openDlg(`<div class="dform"><h2>Foto da receita</h2><p class="hint">${st ? `<span>Vai para a carreira</span> <b translate="no">${esc(st.label)}</b>.` : '<span>Ponha o cursor numa carreira antes, para a foto ficar ao lado dela.</span>'}</p>
      <div class="actions"><label class="btn primary upl">📷 Câmera<input type="file" accept="image/*" capture="environment" class="wphin"></label><label class="btn upl">🖼 Galeria<input type="file" accept="image/*" class="wphin"></label><label class="btn upl">☁️ Nuvem e arquivos<input type="file" accept="*/*" class="wphin"></label></div>
      <p class="hint">“Nuvem e arquivos” abre os arquivos do celular, com OneDrive, Google Drive e outros apps de nuvem instalados.</p>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button></div></div>`);
    for (const inp of document.querySelectorAll('#dlg .wphin')) inp.onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      if (!api.isImg(f)) return toast('Escolha uma imagem');
      document.getElementById('dlg').close();
      const ph = await addPhoto(rid, st, f); if (!ph) return; refreshStrip(rid);
      toast(st ? `Foto salva na receita (${st.label})` : 'Foto salva na receita');
      photoEdit(rid, ph.id);
    };
  }
  async function rotateBlob(blob, deg) {
    const img = await createImageBitmap(blob), c = document.createElement('canvas');
    c.width = img.height; c.height = img.width;
    const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(deg * Math.PI / 180); g.drawImage(img, -img.width / 2, -img.height / 2);
    return new Promise(ok => c.toBlob(ok, 'image/jpeg', .9));
  }
  // foto aberta: girar, trocar de carreira ou tirar
  function photoEdit(rid, pid) {
    const r = recipe(rid), ph = r?.photos?.find(p => p.id === pid); if (!ph) return;
    const st = stepsOf(r), seen = new Set(), opts = st.filter(x => { const k = WR.photoKey(x.part, x.a); return !seen.has(k) && seen.add(k); });
    openDlg(`<div class="dform"><img id="wpe-img" src="${photoUrl(ph)}" alt="" style="width:100%;max-height:55vh;object-fit:contain;border-radius:12px">
      <div class="phrot"><button type="button" class="btn small" data-rot="-90" aria-label="Girar para a esquerda">↺ Girar</button><button type="button" class="btn small" data-rot="90" aria-label="Girar para a direita">Girar ↻</button></div>
      ${opts.length ? `<label class="f">Carreira<select id="wpe-step"><option value="">—</option>${opts.map(x => { const k = WR.photoKey(x.part, x.a); return `<option value="${esc(k)}" data-l="${esc(x.range ? x.label.replace(/\d+$/, x.range) : x.label)}" ${k === ph.key ? 'selected' : ''} translate="no">${esc((x.part ? x.part + ' · ' : '') + (x.range ? x.label.replace(/\d+$/, x.range) : x.label))}</option>`; }).join('')}</select></label>` : ''}
      <label class="switch"><input type="checkbox" id="wpe-cover" ${r.coverPhoto === pid ? 'checked' : ''}> Usar como capa da receita</label>
      <div class="actions end"><button type="button" class="btn danger" id="wpe-del">Tirar</button><button type="button" class="btn primary" data-close>Pronto</button></div></div>`);
    // capa: uma cópia pequena da foto vira a imagem da receita nas listas e na página
    const setCover = async (on, blob) => { const cur = recipe(rid); const pdfThumb = cur.coverCustom ? cur.pdfThumb : cur.thumb || null;
      await save('recipes', on ? { ...cur, thumb: await shrink(blob, 700), coverCustom: true, coverPhoto: pid, pdfThumb } : { ...cur, thumb: cur.pdfThumb || null, coverCustom: false, coverPhoto: null, pdfThumb: null }); };
    $('#wpe-cover').onchange = async e => { await setCover(e.target.checked, recipe(rid).photos.find(p => p.id === pid).blob); toast(e.target.checked ? 'Capa da receita trocada' : 'Foto tirada da capa'); };
    document.getElementById('dlg').addEventListener('close', () => { if (!location.hash.startsWith('#escrever-')) render(); }, { once: true });
    const upd = async patch => { const cur = recipe(rid); await save('recipes', { ...cur, photos: (cur.photos || []).map(p => p.id === pid ? { ...p, ...patch } : p) }); refreshStrip(rid); };
    for (const b of document.querySelectorAll('#dlg [data-rot]')) b.onclick = async () => { const cur = recipe(rid).photos.find(p => p.id === pid); const blob = await rotateBlob(cur.blob, +b.dataset.rot); await upd({ blob }); if (recipe(rid).coverPhoto === pid) await setCover(true, blob); $('#wpe-img').src = photoUrl({ ...cur, blob }); };
    const sel = $('#wpe-step'); if (sel) sel.onchange = () => upd({ key: sel.value, label: sel.value ? sel.selectedOptions[0].dataset.l : '' });
    $('#wpe-del').onclick = async () => { if (!await ask('Tirar esta foto da receita?', 'Tirar')) return; const cur = recipe(rid); const unc = cur.coverPhoto === pid ? { thumb: cur.pdfThumb || null, coverCustom: false, coverPhoto: null, pdfThumb: null } : {}; await save('recipes', { ...cur, ...unc, photos: (cur.photos || []).filter(p => p.id !== pid) }); refreshStrip(rid); if (!location.hash.startsWith('#escrever-')) render(); };
  }
  async function addPhoto(rid, st, file) {
    const r = recipe(rid); if (!r) return;
    const blob = await api.toImage(file, 1400);
    if (!blob) { toast('Esse formato de foto o celular não abre (ex.: HEIC). Salve como JPG e tente de novo.'); return null; }
    const ph = { id: uid(), key: st?.key || '', label: st?.label || '', blob, createdAt: Date.now() };
    await save('recipes', { ...r, photos: [...(r.photos || []), ph] });
    return ph;
  }
  // Σ: escreve a contagem "(18)" no fim da carreira do cursor
  function countLine(ta) {
    const v = ta.value, a = ta.selectionStart, lines = v.split('\n');
    let k = v.slice(0, a).split('\n').length - 1;
    while (k > 0 && !LABEL.test(lines[k]) && lines[k].trim() && !/^\s*#/.test(lines[k])) k--;
    if (!LABEL.test(lines[k] || '')) return toast('Ponha o cursor numa carreira');
    let end = k; while (end + 1 < lines.length && lines[end + 1].trim() && !LABEL.test(lines[end + 1]) && !/^\s*(#|🎨)/.test(lines[end + 1])) end++;
    // pontos da carreira anterior (escritos ou contados), dentro da mesma parte
    const items = WR.parse(lines.slice(0, k).join('\n'));
    let prev = 0; for (const it of items) { if (it.t === 'part') prev = 0; if (it.t === 'round') prev = it.countN ?? WR.autoCount(it._all, prev, notation()) ?? 0; }
    const body = lines.slice(k, end + 1).join(' ').replace(LABEL, '').replace(/\s*\(\s*\d+[^()]*\)\s*\.?\s*$/, '');
    const n = WR.autoCount(body, prev, notation());
    if (!n) return toast('Não consegui contar esta carreira. Escreva a contagem entre parênteses, ex.: (18)');
    lines[end] = lines[end].replace(/\s*\(\s*\d+[^()]*\)\s*\.?\s*$/, '').replace(/[,\s]+$/, '') + ` (${n})`;
    ta.value = lines.join('\n');
    const pos = lines.slice(0, end + 1).join('\n').length; ta.setSelectionRange(pos, pos);
    ta.dispatchEvent(new Event('input', { bubbles: true })); showCaret(ta); ta.focus();
    toast(`${n} pontos`);
  }
  // 🧶: seção de materiais no começo do texto (ou vai até ela, se já existir)
  function addMaterials(ta) {
    const v = ta.value, m = v.match(/^\s*#{1,3}\s*(materiais|material|materials|materiales)\b.*$/im);
    if (m) {
      const start = m.index + m[0].length, rest = v.slice(start), end = rest.search(/\n\s*\n|\n\s*#|\n\s*(rnds?|rounds?|rows?|r|c|carreira|volta|v)\s*\d/i);
      const at = end < 0 ? v.length : start + end; ta.focus(); ta.setSelectionRange(at, at); insert(ta, '\n- '); return;
    }
    const title = notation() === 'pt' ? 'Materiais' : 'Materials';
    ta.focus(); ta.setSelectionRange(0, 0);
    insert(ta, `### ${title}\n- \n\n`);
    const pos = `### ${title}\n- `.length; ta.setSelectionRange(pos, pos); showCaret(ta);
  }
  function colorDlg(ta) {
    const at = ta.selectionStart;
    openDlg(`<form class="dform"><h2>Cor do fio</h2><p class="hint">A cor marca as próximas carreiras, até a próxima troca.</p>
      <label class="f">Nome da cor<input name="n" required translate="no" placeholder="Ex.: Amarelo ou Wolvega 1099"></label>
      <label class="f">Cor<input type="color" name="c" value="#f2c14e"></label>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Pôr cor</button></div></form>`,
      fd => {
        const n = fd.get('n').trim(); if (!n) return false;
        ta.focus(); ta.setSelectionRange(at, at);
        const v = ta.value, startLine = !v.slice(0, at) || v[at - 1] === '\n';
        insert(ta, (startLine ? '' : '\n') + `🎨 ${n} (${fd.get('c')})\n`);
      });
    const f = $('#dlg form'); f.n.addEventListener('input', () => { const h = WR.guessHex(f.n.value); if (h) f.c.value = h; });
  }
  function help() {
    openDlg(`<div class="dform whelp"><h2>Como escrever</h2>
      <table><tr><td translate="no"><b>Rnd 1:</b></td><td>começa uma carreira (o botão da barra numera sozinho)</td></tr>
      <tr><td translate="no"><b>Rnd 7-12:</b></td><td>várias carreiras iguais; no modo seguir, conta uma por uma</td></tr>
      <tr><td translate="no"><b>Rnd 6-?:</b></td><td>carreira “até a medida” (ex.: “repita até 40 cm”); no modo seguir, você marca cada carreira feita, com uma nota (ex.: 32 cm), e toca em “Cheguei na medida” para seguir. “Rnd 6-40 (?):” também vale, com 40 como estimativa</td></tr>
      <tr><td translate="no"><b>### Braço (x2)</b></td><td>parte da peça; “(x2)” mostra “fazer 2”, e o modo seguir passa pela parte 2 vezes (1/2, 2/2)</td></tr>
      <tr><td translate="no"><b>{ … }</b></td><td>dica ou comentário, em itálico</td></tr>
      <tr><td translate="no"><b>* … *</b></td><td>trecho que se repete, em destaque</td></tr>
      <tr><td translate="no"><b>! … !</b></td><td>aviso importante, em negrito</td></tr>
      <tr><td translate="no"><b>[R2]</b></td><td>cita outra carreira; tocar leva até ela</td></tr>
      <tr><td translate="no"><b>(18)</b></td><td>contagem no fim da carreira; Σ conta sozinho quando a carreira é simples</td></tr>
      <tr><td translate="no"><b>🎨</b></td><td>cor do fio a partir daqui; as cores viram uma tabela no começo da receita</td></tr>
      <tr><td translate="no"><b>🧶</b></td><td>lista de materiais no começo (fio, agulha, olhinhos, enchimento)</td></tr>
      <tr><td translate="no"><b>- …</b></td><td>item de lista</td></tr>
      <tr><td translate="no"><b>🪡</b></td><td>passo de montagem depois da carreira (ex.: costurar os braços); no modo seguir, aparece um lembrete na hora. Uma parte “### Montagem” no fim também vale</td></tr>
      <tr><td translate="no"><b>[03:25]</b></td><td>minuto do vídeo</td></tr>
      <tr><td translate="no"><b>📷</b></td><td>foto da carreira onde está o cursor, guardada na receita</td></tr></table>
      <p class="hint">Sem contagem escrita, o app mostra a dele com “≈” quando a carreira é simples (confira em receitas mais elaboradas).</p>
      <div class="actions end"><button type="button" class="btn primary" data-close>Entendi</button></div></div>`);
  }

  /* ---------- aparência ---------- */
  function lookDlg() {
    for (const [k] of WR.FONTS) WR.loadFont(k);
    const L = look(), chip = (g, k, n, st = '') => `<button type="button" class="chip small" data-g="${g}" data-v="${k}" aria-pressed="${L[g] === k}"${st}>${n}</button>`;
    const fam = { manuscrita: '"Patrick Hand"', arredondada: 'Comfortaa', legivel: '"Atkinson Hyperlegible"', classica: 'Lora', maquina: 'ui-monospace,monospace', app: 'inherit' };
    openDlg(`<div class="dform wlook"><h2>Aparência das receitas escritas</h2>
      <h3>Estilo</h3><div class="chips">${WR.STYLES.map(([k, n]) => chip('style', k, n)).join('')}</div>
      <p class="hint">Blocos: cada carreira num cartão, com o número em círculo. Tabela: contagem numa coluna à direita. Lista: enxuta, uma carreira por linha (boa para amigurumi).</p>
      <h3>Cores</h3><div class="chips">${WR.SCHEMES.map(([k, n]) => chip('scheme', k, n)).join('')}</div>
      <p class="hint">Vitral: cada tipo de informação com uma cor (dicas em roxo, repetições em laranja, avisos em rosa, carreiras citadas em azul).</p>
      <h3>Letra</h3><div class="chips">${WR.FONTS.map(([k, n]) => chip('font', k, n, ` style="font-family:${fam[k]}"`)).join('')}</div>
      <div class="wlprev" id="wlprev"></div>
      <div class="actions end"><button type="button" class="btn primary" data-close>Pronto</button></div></div>`);
    const box = $('.wlook'), prev = () => { $('#wlprev').innerHTML = WR.render({ text: '🎨 Amarelo (#f2c14e)\nRnd 1: MR, 6 sc\nRnd 2: inc ×6 {marque o 1º ponto}\nRnd 3: *sc, inc* ×6\nRnd 4: !não feche!, sc in each st around (24)' }, { esc, ...look(), nota: 'us', glossary: false }); };
    prev();
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-g]'); if (!b) return;
      const key = { style: 'wstyle', scheme: 'wscheme', font: 'wfont' }[b.dataset.g];
      await setPref(key, b.dataset.v); WR.loadFont(look().font);
      for (const x of box.querySelectorAll(`[data-g=${b.dataset.g}]`)) x.setAttribute('aria-pressed', x === b);
      prev();
    });
    document.getElementById('dlg').addEventListener('close', () => render(), { once: true });
  }

  /* ---------- sua marca (receitas autorais exportadas) ---------- */
  const brand = () => prefs().brand || {};
  const hasBrand = () => !!(brand().name || brand().logo);
  function brandDlg(after) {
    const b = brand();
    openDlg(`<form class="dform"><h2>Sua marca</h2><p class="hint">Aparece no topo e no rodapé das suas receitas autorais exportadas.</p>
      <label class="f">Nome ou marca<input name="name" translate="no" value="${esc(b.name ?? S.meta.user?.name ?? '')}" placeholder="Ex.: Mandalas da Amanda"></label>
      <label class="f">Assinatura (quem cria as receitas)<input name="sign" translate="no" value="${esc(b.sign ?? S.meta.user?.name ?? '')}" placeholder="Ex.: Amanda Assis"></label>
      <label class="f">Contato (Instagram, site, e-mail)<input name="handle" translate="no" value="${esc(b.handle || '')}" placeholder="Ex.: @mandalasdaamanda"></label>
      <label class="f">Aviso no rodapé<textarea name="note" rows="2">${esc(b.note ?? tr('Receita autoral. Uso pessoal: não reproduza nem venda esta receita sem autorização.'))}</textarea></label>
      <div class="f" style="display:grid;gap:6px"><b>Logo</b><div class="crow" style="flex-wrap:wrap"><img id="br-logo" src="${b.logo || ''}" alt="" style="width:64px;height:64px;object-fit:contain;border-radius:10px;background:var(--bg)${b.logo ? '' : ';display:none'}">
        <label class="btn small upl">${b.logo ? 'Trocar' : 'Escolher imagem'}<input type="file" accept="image/*" id="br-file" class="brin"></label><label class="btn small upl">☁️ Nuvem e arquivos<input type="file" accept="*/*" class="brin"></label>${b.logo ? '<button type="button" class="btn small ghost" id="br-del">Tirar logo</button>' : ''}</div></div>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Salvar</button></div></form>`,
      async fd => { await setPref('brand', { name: fd.get('name').trim(), sign: fd.get('sign').trim(), handle: fd.get('handle').trim(), note: fd.get('note').trim(), logo: logo || '' }); toast('Marca salva'); setTimeout(() => after ? after() : render()); });
    let logo = b.logo || '';
    $$('.brin').forEach(inp => inp.onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      if (!api.isImg(f)) return toast('Escolha uma imagem');
      try { logo = await logoUrl(f); } catch { return toast('Esse formato de foto o celular não abre (ex.: HEIC). Salve como JPG e tente de novo.'); } const im = $('#br-logo'); im.src = logo; im.style.display = ''; });
    const del = $('#br-del'); if (del) del.onclick = () => { logo = ''; $('#br-logo').style.display = 'none'; del.remove(); };
  }
  // logo pequeno em PNG (mantém fundo transparente)
  async function logoUrl(file) {
    const img = await createImageBitmap(file), k = Math.min(1, 320 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/png');
  }

  /* ---------- exportar (página ou PDF, com ou sem fotos) ---------- */
  function exportDlg(rid) {
    const r = recipe(rid); if (!r) return;
    const hasPh = (r.photos || []).some(p => p.blob), hasT = (r.tests || []).length;
    openDlg(`<form class="dform"><h2>Exportar receita</h2>
      <fieldset class="wkind"><legend>Formato</legend>
        <label><input type="radio" name="fmt" value="pdf" checked><span>Arquivo PDF</span></label>
        <label><input type="radio" name="fmt" value="html"><span>Página (para compartilhar)</span></label></fieldset>
      <label class="ck"><input type="checkbox" name="ph" ${hasPh ? 'checked' : 'disabled'}> <span>Fotos das carreiras</span>${hasPh ? '' : ' <span>(nenhuma ainda)</span>'}</label>
      <label class="ck"><input type="checkbox" name="gl" checked> Pontos desta receita</label>
      ${/^\s*🎨/m.test(r.text || '') ? '<label class="ck"><input type="checkbox" name="ct" checked> Tabela de cores</label>' : ''}
      <label class="ck"><input type="checkbox" name="nt" ${r.note ? 'checked' : 'disabled'}> Notas</label>
      <label class="ck"><input type="checkbox" name="ts" ${hasT ? 'checked' : 'disabled'}> Diário de testes</label>
      ${r.mine ? `<div class="crow"><label class="ck" style="flex:1"><input type="checkbox" name="br" ${hasBrand() ? 'checked' : 'disabled'}> <span>Minha marca</span>${hasBrand() ? ` <small translate="no">(${esc(brand().name || '')})</small>` : ''}</label><button type="button" class="btn small" id="ex-brand">${hasBrand() ? 'Editar' : 'Criar marca'}</button></div>` : ''}
      <p class="hint">Sai no estilo, nas cores e na letra escolhidos em Aparência.</p>${r.mine ? '' : '<p class="hint">Como a receita é de outra pessoa, o crédito e o link vão junto.</p>'}
      <div class="actions end"><button type="button" class="btn ghost" data-close>Cancelar</button><button class="btn primary">Exportar</button></div></form>`,
      async fd => {
        const o = { ph: !!fd.get('ph'), gl: !!fd.get('gl'), nt: !!fd.get('nt'), ts: !!fd.get('ts'), ct: !!fd.get('ct'), br: !!fd.get('br') && r.mine && hasBrand() };
        if (fd.get('fmt') === 'pdf') makePdf(rid, o); else await shareExport(rid, o);
      });
    const eb = $('#ex-brand'); if (eb) eb.onclick = () => brandDlg(() => exportDlg(rid));
  }
  const b2d = b => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); });
  async function buildExport(rid, o) {
    const r = recipe(rid), L = look(), T = tr;
    const cs = getComputedStyle(document.body), v = k => cs.getPropertyValue(k).trim();
    const vars = ['--bg', '--card', '--ink', '--muted', '--line', '--acc', '--acc-ink', '--link'].map(k => `${k}:${v(k)}`).join(';');
    const urls = {};
    if (o.ph) for (const ph of r.photos || []) if (ph.blob) urls[ph.id] = await b2d(await shrink(ph.blob, 900));
    // foto de capa vai no topo, logo abaixo do nome, e sai da galeria/carreiras
    const cov = o.ph && r.coverPhoto ? (r.photos || []).find(ph => ph.id === r.coverPhoto && urls[ph.id]) : null;
    const rest = cov ? { ...r, photos: r.photos.filter(ph => ph !== cov) } : r;
    const body = WR.render(r, { esc, ...L, nota: notation(), glossary: o.gl, colors: o.ct, photos: o.ph ? photoMap(rest, ph => urls[ph.id]) : {}, timeHref: (t, v = 1) => timeHref(vidsOf(r)[v - 1] || '', t) });
    const font = await WR.fontCss(L.font) + await WR.fontCss('titulo');
    const tags = WR.specs(r.text);
    const link = safeUrl(r.link);
    const B = o.br ? brand() : null;
    const who = (brand().sign || r.author || S.meta.user?.name || '').trim();
    const credit = r.mine ? (who ? `${T('Criação de')} ${esc(who)}` : '') : [r.author && `${T('Receita de')} ${esc(r.author)}`, r.source && esc(r.source), link && `<a href="${esc(link)}">${esc(link)}</a>`, ...vidsOf(r).slice(1).filter(Boolean).map(u => `<a href="${esc(u)}">${esc(u)}</a>`)].filter(Boolean).join(' · ');
    let tests = '';
    if (o.ts && r.tests?.length) {
      const rows = [];
      for (const t of [...r.tests].sort((a, b) => a.createdAt - b.createdAt)) rows.push(`<div class="ts">${t.photo && o.ph ? `<img src="${await b2d(await shrink(t.photo, 600))}" alt="">` : ''}<div><small>${esc(t.date || '')}${t.label ? ` · ${esc(t.label)}` : ''}</small>${t.text ? `<p>${esc(t.text)}</p>` : ''}</div></div>`);
      tests = `<h2>${esc(T('Diário de testes'))}</h2>${rows.join('')}`;
    }
    return `<!doctype html><html lang="${document.documentElement.lang || 'pt'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(r.title || 'Receita')}</title><style>${font}
:root{${vars};color-scheme:light}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Nunito,system-ui,sans-serif}
main{max-width:760px;margin:0 auto;padding:28px 20px 60px}
h1{font-size:28px;margin:0 0 4px}.cr{color:var(--muted);margin:0 0 16px}.cr a{color:var(--link)}
.tit{text-align:center;padding:14px 0 6px}
.tit .orn{display:flex;align-items:center;justify-content:center;gap:14px;color:var(--link);font-size:22px}
.tit .orn:before,.tit .orn:after{content:"";height:1.5px;width:150px;background:var(--line)}
.tit .kick{font-size:12.5px;font-weight:700;letter-spacing:.3em;text-transform:uppercase;color:var(--link);margin:14px 0 6px}
.tit h1{font-family:'Playfair Display',Georgia,'Times New Roman',serif;font-weight:700;font-size:46px;line-height:1.1;margin:0 0 6px;letter-spacing:-.5px}
.tit .cr{font-style:italic;font-size:17px;margin:0 0 14px}
.tags{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:0 0 10px}
.tags span{font-size:13px;font-weight:600;padding:6px 13px;border-radius:99px;border:1.5px solid var(--link);color:var(--link);background:var(--card)}
.nt{background:var(--card);border-radius:14px;padding:10px 14px;margin:0 0 14px;white-space:pre-wrap}
h2{font-size:19px;margin:22px 0 8px}.ts{display:flex;gap:10px;padding:8px 0;border-top:1px solid var(--line)}.ts img{width:90px;height:90px;object-fit:cover;border-radius:10px}.ts p{margin:2px 0 0}.ts small{color:var(--muted)}
.made{color:var(--muted);font-size:13px;text-align:center;margin-top:30px}
.cov{display:block;width:400px;height:400px;object-fit:cover;border-radius:50%;margin:10px auto 26px;border:8px solid var(--card);box-shadow:0 0 0 2px var(--line)}
.brand{display:flex;align-items:center;gap:12px;padding:0 0 14px;margin:0 0 16px;border-bottom:2px solid var(--line)}
.brand img{width:56px;height:56px;object-fit:contain}
.brand div{display:flex;flex-direction:column}.brand b{font-size:18px;color:var(--link)}.brand span{color:var(--muted);font-size:14px}
.bfoot{display:flex;align-items:center;gap:12px;margin-top:28px;padding-top:14px;border-top:2px solid var(--line);font-size:13px;color:var(--muted)}
.bfoot img{width:40px;height:40px;object-fit:contain}.bfoot b{color:var(--ink)}.bfoot p{margin:3px 0 0}
.pdf{position:fixed;right:16px;bottom:16px;border:0;border-radius:999px;padding:12px 18px;font:700 15px system-ui;background:var(--ink);color:var(--bg);box-shadow:0 4px 14px rgb(0 0 0/.25);cursor:pointer}
${WR.CSS}
.wr .wph{width:110px;height:110px;cursor:default}
@media print{.pdf{display:none}body{background:#fff}.rd,.wgl,.wpart{break-inside:avoid;-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{margin:14mm}}
</style></head><body><main>
${B && !o.forPdf ? `<header class="brand">${B.logo ? `<img src="${B.logo}" alt="">` : ''}<div>${B.name ? `<b translate="no">${esc(B.name)}</b>` : ''}${B.handle ? `<span translate="no">${esc(B.handle)}</span>` : ''}</div></header>` : ''}
<div class="tit"><div class="orn">✿</div><div class="kick">${T('Receita de crochê')}</div><h1>${esc(r.title || 'Receita')}</h1>${credit ? `<p class="cr">${credit}</p>` : ''}${tags.length ? `<div class="tags">${tags.map(g => `<span>${g.ic} ${esc(g.t)}</span>`).join('')}</div>` : ''}</div>${cov ? `<img class="cov" src="${urls[cov.id]}" alt="">` : ''}
${o.nt && r.note ? `<div class="nt">${esc(r.note)}</div>` : ''}
${body}
${tests}
${B ? `<footer class="bfoot">${B.logo ? `<img src="${B.logo}" alt="">` : ''}<div><b>© ${new Date().getFullYear()} ${esc(B.name || '')}</b>${B.handle ? ` · ${esc(B.handle)}` : ''}${B.note ? `<p>${esc(B.note)}</p>` : ''}</div></footer>` : ''}
<p class="made">${r.mine ? '' : esc(T('Anotações pessoais. Para compartilhar, indique a receita original.')) + '<br>'}${esc(T('Feito com Mandalando'))}</p>
</main>
${o.forPdf ? '' : `<button class="pdf" onclick="print()">${esc(T('Salvar como PDF'))}</button>`}
</body></html>`;
  }
  const fname = r => `${(r.title || 'receita').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'receita'}.html`;
  // PDF de verdade, montado no aparelho: a página da receita vira imagens em folhas A4, sem cortar carreira no meio
  const loadScript = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const el = document.createElement('script'); el.src = src; el.onload = ok; el.onerror = no; document.head.append(el); });
  async function makePdf(rid, o) {
    const r = recipe(rid); if (!r) return;
    toast('Montando o PDF…');
    let frame;
    try {
      await Promise.all([loadScript('vendor/pdfmake/jspdf.umd.min.js'), loadScript('vendor/pdfmake/html2canvas-pro.min.js')]);
      const html = await buildExport(rid, { ...o, forPdf: true });
      const W = 794; // largura de uma folha A4 em pixels de tela
      frame = document.createElement('iframe');
      frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${W}px;height:1200px;border:0;visibility:hidden`;
      document.body.append(frame);
      await new Promise(ok => { frame.onload = ok; frame.srcdoc = html; });
      const doc = frame.contentDocument;
      await Promise.race([doc.fonts?.ready, new Promise(ok => setTimeout(ok, 4000))]);
      // fotos com carregamento preguiçoso não carregam numa página escondida: carrega todas já
      await Promise.race([Promise.all([...doc.images].map(im => { im.loading = 'eager'; return im.complete ? 0 : new Promise(ok => { im.onload = im.onerror = ok; }); })), new Promise(ok => setTimeout(ok, 8000))]);
      const body = doc.body, fullH = Math.ceil(doc.documentElement.scrollHeight);
      frame.style.height = fullH + 'px';
      const B = o.br ? brand() : null;
      const HEAD = B ? 64 : 18, FOOT = 40; // px reservados no topo (marca) e embaixo (rodapé)
      const scale = 2, pageH = Math.floor(W * 297 / 210) - HEAD - FOOT;
      const canvas = await window.html2canvas(body, { scale, width: W, windowWidth: W, height: fullH, backgroundColor: getComputedStyle(body).backgroundColor || '#fff', useCORS: true, logging: false });
      // onde cortar: nunca no meio de uma carreira, foto ou bloco
      const blocks = [...doc.querySelectorAll('.tit,.rd,.wpart,.wgl,.wline,.wcolor,.ts,.wphgal img,h1,h2,.cr,.nt,.made,.cov,.bfoot,.wasm,.wmat')].map(el => { const b = el.getBoundingClientRect(); return [b.top, b.bottom]; });
      const cuts = []; let y = 0;
      // o espaço vazio depois do último bloco não vira folha
      const lastH = Math.min(fullH, Math.max(0, ...blocks.map(([, b]) => b)) + 24);
      while (y < lastH - 4) {
        let end = Math.min(y + pageH, lastH);
        if (end < lastH) { const cross = blocks.filter(([t, b]) => t < end && b > end && t > y + 80); if (cross.length) end = Math.min(...cross.map(([t]) => t)) - 4; }
        cuts.push([y, end]); y = end;
      }
      const { jsPDF } = window.jspdf, pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
      const PW = pdf.internal.pageSize.getWidth(), k = PW / W, bg = getComputedStyle(body).backgroundColor;
      cuts.forEach(([a, b], n) => {
        if (n) pdf.addPage();
        const pc = document.createElement('canvas'); pc.width = W * scale; pc.height = Math.ceil((b - a) * scale);
        const g = pc.getContext('2d'); g.fillStyle = bg || '#fff'; g.fillRect(0, 0, pc.width, pc.height);
        g.drawImage(canvas, 0, a * scale, pc.width, pc.height, 0, 0, pc.width, pc.height);
        if (bg) { pdf.setFillColor(bg); pdf.rect(0, 0, PW, pdf.internal.pageSize.getHeight(), 'F'); }
        pdf.addImage(pc.toDataURL('image/jpeg', .88), 'JPEG', 0, HEAD * k, PW, (b - a) * k);
      });
      // cabeçalho (logo + marca) e rodapé (logo pequeno, © marca, página) em cada folha, desenhados como imagem
      // cores lidas dos próprios elementos (as variáveis podem vir como var(...), que o canvas não entende)
      const colorOf = (sel, prop = 'color', dflt = '#555') => { const el = doc.querySelector(sel); return el ? getComputedStyle(el)[prop] : dflt; };
      const ff = getComputedStyle(body).fontFamily || 'sans-serif', ink = colorOf('h1', 'color', '#333'), mut = colorOf('.made', 'color', '#888'), lnk = doc.querySelector('.bfoot') ? colorOf('h1') : ink, line = colorOf('.bfoot', 'borderTopColor', '#ddd');
      const logo = B?.logo ? await new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = B.logo; }) : null;
      const strip = (h, draw) => { const c = document.createElement('canvas'); c.width = W * scale; c.height = h * scale; const g = c.getContext('2d'); g.scale(scale, scale); g.fillStyle = bg || '#fff'; g.fillRect(0, 0, W, h); g.textBaseline = 'middle'; draw(g); return c.toDataURL('image/png'); };
      const putLogo = (g, x, y, h) => { if (!logo) return 0; const w = h * logo.width / logo.height; g.drawImage(logo, x, y, w, h); return w + 10; };
      const head = B && strip(HEAD, g => {
        const x = 40 + putLogo(g, 40, 12, 38);
        g.fillStyle = lnk; g.font = `bold 17px ${ff}`; g.fillText(B.name || '', x, B.handle ? 24 : 31);
        if (B.handle) { g.fillStyle = mut; g.font = `12px ${ff}`; g.fillText(B.handle, x, 42); }
        g.fillStyle = line; g.fillRect(40, HEAD - 3, W - 80, 1.5);
      });
      const year = new Date().getFullYear();
      for (let n = 0; n < cuts.length; n++) {
        if (!B && cuts.length < 2) break;
        pdf.setPage(n + 1);
        const PH = pdf.internal.pageSize.getHeight();
        if (head) pdf.addImage(head, 'PNG', 0, 0, PW, HEAD * k);
        const foot = strip(FOOT, g => {
          let x = 40;
          if (B) { g.fillStyle = line; g.fillRect(40, 4, W - 80, 1); x += putLogo(g, 40, 13, 18); g.fillStyle = mut; g.font = `11px ${ff}`; g.fillText(`© ${year} ${[B.name, B.handle].filter(Boolean).join(' · ')}`, x, 22); }
          if (cuts.length > 1) { g.fillStyle = mut; g.font = `11px ${ff}`; g.textAlign = 'right'; g.fillText(`${n + 1}/${cuts.length}`, W - 40, 22); }
        });
        pdf.addImage(foot, 'PNG', 0, PH - FOOT * k, PW, FOOT * k);
      }
      pdf.setProperties({ title: r.title || 'Receita', creator: 'Mandalando', ...(B?.name ? { author: B.name } : {}) });
      const file = new File([pdf.output('blob')], fname(r).replace(/\.html$/, '.pdf'), { type: 'application/pdf' });
      pdfReady(file);
    } catch (e) { console.error(e); toast('Não consegui montar o PDF. Tente “Página” e salve pela impressão.'); }
    finally { frame?.remove(); }
  }
  // o celular só deixa abrir a lista de apps depois de um toque, por isso o PDF pronto pede um toque
  function pdfReady(file) {
    const url = URL.createObjectURL(file), canShare = navigator.canShare?.({ files: [file] });
    openDlg(`<div class="dform"><h2>PDF pronto</h2><p class="hint" translate="no">${esc(file.name)} · ${Math.max(1, Math.round(file.size / 1024))} KB</p>
      <div class="actions">${canShare ? '<button type="button" class="btn primary" id="pdfshare">Abrir ou enviar…</button>' : ''}<a class="btn${canShare ? '' : ' primary'}" href="${url}" download="${esc(file.name)}" id="pdfdl">Salvar no celular</a><a class="btn ghost" href="${url}" target="_blank" rel="noopener">Ver</a></div>
      <p class="hint">“Abrir ou enviar…” mostra os apps do celular: leitores de PDF, Drive, WhatsApp, e-mail.</p>
      <div class="actions end"><button type="button" class="btn ghost" data-close>Fechar</button></div></div>`);
    const sh = $('#pdfshare');
    if (sh) sh.onclick = async () => { try { await navigator.share({ files: [file], title: file.name }); } catch (e) { if (e.name !== 'AbortError') toast('Não deu para abrir a lista de apps. Use “Salvar no celular”.'); } };
    $('#pdfdl').addEventListener('click', () => setTimeout(() => toast('PDF salvo nos downloads'), 300));
  }
  async function shareExport(rid, o) {
    toast('Montando a receita…');
    const r = recipe(rid), html = await buildExport(rid, o), file = new File([html], fname(r), { type: 'text/html' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: r.title || '' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove();
    toast('Receita salva nos downloads');
  }
  // tocar em [R2] leva até a carreira citada; tocar numa foto abre grande; tocar no texto da página da receita abre o editor
  document.addEventListener('click', e => {
    const card = e.target.closest('.wcard[data-id]');
    if (card && e.target.closest('.wr') && !e.target.closest('a,button,.wph,.wref')) { go(`#escrever-${card.dataset.id}`); return; }
    if (e.target.closest('.wfollow.wediting')) return; // no modo edição, o toque abre a caixinha (ou o editor da foto)
    const ref = e.target.closest('.wr .wref');
    if (ref) { e.preventDefault(); e.stopPropagation(); const me = ref.closest('.rd'); const all = [...document.querySelectorAll('.wr .rd[data-r="' + ref.dataset.r + '"]')]; const t = all.filter(x => me && (x.compareDocumentPosition(me) & Node.DOCUMENT_POSITION_FOLLOWING)).pop() || all[0]; if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1200); } return; }
    const im = e.target.closest('.wr .wph');
    if (im) { e.preventDefault(); e.stopPropagation(); openDlg(`<div class="dform"><img src="${im.src}" alt="" style="width:100%;border-radius:12px"><div class="actions end"><button type="button" class="btn primary" data-close>Fechar</button></div></div>`); }
  }, true);

  function photosCard(r) {
    const list = (r.photos || []).filter(p => p.blob);
    if (!list.length) return '';
    return `<div class="card wphotos"><h2>Fotos da receita</h2><p class="hint">Aparecem ao lado da carreira e podem sair no PDF.</p><div class="wpgrid">${list.map(p => `<figure><img class="wph1" src="${photoUrl(p)}" alt="" data-act="wphedit" data-id="${r.id}" data-p="${p.id}"><figcaption translate="no">${esc(p.label || '—')}</figcaption><button class="icon-btn" data-act="wphdel" data-id="${r.id}" data-p="${p.id}" aria-label="Tirar foto">×</button></figure>`).join('')}</div></div>`;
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
  const formFields = r => `<p><a class="btn small" href="#escrever-${r.id}" data-close>✎ Editar o texto da receita</a></p><div class="f"><label class="ck"><input type="checkbox" name="mine" ${r.mine ? 'checked' : ''}> Criação minha</label></div>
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
    const r = recipe(lastId), vs = vidsOf(r);
    if (!ytId(vs[YT.vi || 0] || '') || YT.rid !== lastId) YT.vi = Math.max(0, vs.findIndex(ytId));
    YT.rid = lastId;
    const id = ytId(vs[YT.vi] || ''); if (!id) return;
    const box = $('#ytbox'); box.hidden = false;
    box.innerHTML = (vs.filter(ytId).length > 1 ? `<div class="ytsel">${vs.map((u, k) => ytId(u) ? `<button type="button" class="chip small" data-act="wvsel" data-v="${k}" aria-pressed="${k === YT.vi}">${tr('Vídeo')} ${k + 1}</button>` : '').join('')}</div>` : '') + '<div class="ytin"><div id="ytp"></div></div>';
    el.setAttribute('aria-pressed', 'true');
    try {
      const Y = await ytApi();
      if (!$('#ytp')) return;
      YT.player = new Y.Player('ytp', { videoId: id, playerVars: { playsinline: 1, rel: 0, modestbranding: 1 } });
      const tb = $('#wtimeb'); if (tb) tb.textContent = '⏱ Anotar aqui';
    } catch { closeVideo(); toast('Não consegui abrir o vídeo aqui. Sem internet? Use o link da receita.'); }
  }
  // troca o vídeo aberto (tutorial em vários vídeos)
  function pickVideo(k, at = 0) {
    const id = ytId(vidsOf(recipe(lastId))[k] || ''); if (!id) return false;
    YT.vi = k;
    for (const b of $$('[data-act=wvsel]')) b.setAttribute('aria-pressed', +b.dataset.v === k);
    if (YT.player?.loadVideoById) YT.player.loadVideoById({ videoId: id, startSeconds: at });
    return true;
  }
  // no modo seguir (e no editor), tocar num minuto leva o vídeo aberto até ele (e troca de vídeo se for de outra parte)
  document.addEventListener('click', e => {
    const a = e.target.closest('a.wtime[data-t]'); if (!a || !YT.player?.seekTo) return;
    e.preventDefault(); e.stopPropagation();
    const k = (+a.dataset.v || 1) - 1;
    if (k !== (YT.vi || 0)) pickVideo(k, +a.dataset.t);
    else { YT.player.seekTo(+a.dataset.t, true); YT.player.playVideo?.(); }
    $('#ytbox')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, true);

  /* ---------- seguindo a receita ---------- */
  // carreira atual: com projeto, é a do contador; sem projeto, fica guardada no aparelho
  let lastId = '', follow = null;
  // barra do modo seguir: carreira em destaque; parte repetida e posição na linha de baixo
  const nowHtml = (label, i, n) => { const [a, ...rest] = String(label).split(' · '); return `<b translate="no">${esc(a)}</b>${rest.length ? ` <small class="wfpart" translate="no">${esc(rest.join(' · '))}</small>` : ''} <small class="wfpos">${i + 1}/${n}</small>`; };
  const stepsOf = r => WR.steps(r.text);
  const rowsOf = r => stepsOf(r).map(x => x.label);
  const posOf = (r, p) => p ? counters(p).rows : (S.meta.wfollow?.[r.id] || 0);
  /* carreira "até a medida" (C6-?:): ocupa um lugar na receita; dentro dela você marca cada carreira feita
     (com nota, ex.: "32 cm") até chegar na medida. Registro no projeto: p.openLog[chave] = [{ n, t }] */
  const logOf = (p, key) => p?.openLog?.[key] || [];
  const shiftAt = (st, p, v) => { let sh = 0; const s = st[v]; for (let j = 0; j < v; j++) { const o = st[j]; if (o.open && o.part === s.part && o.c === s.c && o.a < s.a) sh += Math.max(0, logOf(p, o.open).length - 1); } return sh; };
  const labelAt = (st, p, v) => {
    const s = st[v]; if (!s) return ''; const sh = shiftAt(st, p, v), len = s.open ? logOf(p, s.open).length : 0;
    const like = s.cyc ? ` · ${tr(`como ${WR.lab(s.word, s.cyc[0] + len % (s.cyc[1] - s.cyc[0] + 1))}`)}` : '';
    return WR.lab(s.word, (s.open ? s.a + len : s.k) + sh) + like + s.suf;
  };
  const nowFor = (r, p, v, PV) => {
    const st = stepsOf(r), n = st.length;
    if (!n) return ''; if (v >= n) return esc(tr('✓ Tudo feito'));
    const lb = labelAt(st, p, v);
    return PV?.A ? nowHtml(lb, v - PV.A.gs, PV.A.ge - PV.A.gs) : nowHtml(lb, v, n);
  };
  const openKey = (el, v) => { const m = +el.dataset.m || 1; if (m < 2) return el.dataset.open; const st = WR.rstate(v, { ps: +el.dataset.ps, L: +el.dataset.l, m, rel: +el.dataset.rel || 0, n: 1 }); return `${el.dataset.open}#${st.c || 0}`; };
  // ciclo do trecho ("repita C2 a C5"): a carreira de índice j é feita como a carreira f + j % tamanho
  const cycOf = el => { const m = (el.dataset.cyc || '').match(/^(\d+)-(\d+)$/); return m ? { f: +m[1], L: +m[2] - +m[1] + 1 } : null; };
  // texto da carreira original (para não precisar rolar até ela)
  const rowText = (g, k) => { for (const el of $$(`.frow[data-g="${g}"]:not([data-open])`)) { const a = +el.dataset.a, n = +el.dataset.n || 1; if (k >= a && k < a + n) return el; } return null; };
  const n1 = v => String(v).replace('.', ',');
  // contadores dentro da carreira: p.rowCnt[chave] = { n, u, s (salvo), lab, t, x: [{ n, u }] (contadores a mais) }
  const rcKey = el => `${el.dataset.g}:${el.dataset.a}`;
  const RCU = { p: ['🔢', 'Pontos', 'ponto', 'pontos'], r: ['🔁', 'Repetições', 'repetição', 'repetições'], a: ['▢', 'Abertos', 'aberto', 'abertos'], f: ['■', 'Fechados', 'fechado', 'fechados'] };
  const rcU = u => RCU[u] ? u : 'p';
  const rcWord = (u, n) => tr(RCU[rcU(u)][n === 1 ? 2 : 3]);
  const rcList = (rc, el) => [{ n: rc?.n || 0, u: rcU(rc?.u || el?.dataset.rcu), m: !!rc?.m }, ...(rc?.x || []).map(c => ({ n: c.n || 0, u: rcU(c.u), m: !!c.m }))];
  function rcFillAll(p) {
    if (!p) return;
    for (const el of $$('.frow')) {
      const key = rcKey(el), rc = p.rowCnt?.[key], cur = el.classList.contains('cur') && !el.dataset.open;
      let box = el.querySelector(':scope > .wcnt');
      if (!cur && !rc?.s) { if (box) box.outerHTML = ''; continue; }
      if (!box) { box = document.createElement('div'); box.className = 'wcnt'; el.appendChild(box); }
      box.dataset.key = key;
      const cs = rcList(rc, el), open = cur && (el.dataset.rco === '1' || (rc && !rc.s));
      if (!open) {
        box.innerHTML = rc?.s ? `<button type="button" class="wrcb" data-act="rcopen">${cs.map(c => `${RCU[c.u][0]} <b>${c.n}</b> ${esc(rcWord(c.u, c.n))}`).join(' · ')}</button>` : `<button type="button" class="wrcb add" data-act="rcopen">🔢 ${esc(tr('Contar'))}</button>`;
        continue;
      }
      box.innerHTML = `<div class="rcbox">${cs.map((c, i) => c.m ? `<div class="rcone mini" data-i="${i}"><button type="button" class="chip small rcmin" data-act="rcmin" aria-label="${esc(tr('Abrir contador'))}" aria-expanded="false">▸</button><span class="rcic">${RCU[c.u][0]}</span><button type="button" class="rcnum" data-act="rcset" aria-label="${esc(tr('Digite o número'))}">${c.n}</button><span class="rclbl">${esc(rcWord(c.u, c.n))}</span><button type="button" class="chip" data-act="rcstep" data-d="-1" aria-label="−1">−</button><button type="button" class="chip plus" data-act="rcstep" data-d="1" aria-label="+1">+</button></div>` : `<div class="rcone" data-i="${i}"><div class="rcunit" role="group" aria-label="${esc(tr('O que contar'))}">${Object.entries(RCU).map(([k, d]) => `<button type="button" class="chip small" data-act="rcunit" data-u="${k}" aria-pressed="${c.u === k}">${d[0]} ${esc(tr(d[1]))}</button>`).join('')}</div>
        <button type="button" class="rcnum" data-act="rcset" aria-label="${esc(tr('Digite o número'))}">${c.n}</button><span class="rclbl">${esc(rcWord(c.u, c.n))}</span><button type="button" class="chip small rcmin" data-act="rcmin" aria-label="${esc(tr('Encolher contador'))}" aria-expanded="true">▾</button>${i ? `<button type="button" class="chip small" data-act="rcdel" aria-label="${esc(tr('Tirar este contador'))}">✕</button>` : ''}
        <div class="rcbtns"><button type="button" class="chip" data-act="rcstep" data-d="-1" aria-label="−1">−</button><button type="button" class="chip plus" data-act="rcstep" data-d="1" aria-label="+1">+</button>${[5, 10, 20].map(d => `<button type="button" class="chip" data-act="rcstep" data-d="${d}">+${d}</button>`).join('')}</div></div>`).join('')}
        <button type="button" class="chip small rcmore" data-act="rcmore">+ ${esc(tr('Outro contador'))}</button>
        <div class="rcact"><button type="button" class="btn small primary" data-act="rcsave">✓ ${esc(tr('Salvar'))}</button><button type="button" class="btn small ghost" data-act="rcclear">${esc(tr('Apagar'))}</button><button type="button" class="btn small ghost" data-act="rnote">📝 ${esc(tr('Observação'))}</button></div></div>`;
    }
  }
  /* ---------- filé no Trabalhar: blocos da carreira e miniatura da grade ---------- */
  const FBI = { o: '▢', f: '■', l: '⋈', b: '═' };
  const rowNum = el => +(el.querySelector('.rdots .at')?.textContent || el.dataset.a);
  const fbKey = el => `${el.dataset.g}:${rowNum(el)}`;
  // progresso nos blocos: p.rowBlk[chave] = { d: blocos prontos, n: quadrados no bloco atual } (antes era só o número)
  // cronômetro automático: ao contar ou concluir algo no Trabalhar, inicia a sessão se nenhuma estiver correndo
  const autoT = () => {
    if (prefs().autoTimer === false || S.meta.timer || !follow?.pid || !api.startTimer) return;
    api.startTimer(follow.pid).then(() => toast('⏱ ' + tr('Sessão iniciada')));
  };
  const fbSt = (p, el) => { const v = p?.rowBlk?.[fbKey(el)]; return typeof v === 'number' ? { d: v, n: 0 } : { d: v?.d || 0, n: v?.n || 0 }; };
  const rowRuns = el => { const runs = FL.runsOf(el.querySelector('.rb > .ln')?.textContent || ''); // só a linha da carreira: as explicações embaixo dela não contam
    return runs.reduce((s, [, n]) => s + n, 0) >= 3 ? runs : []; };
  function fbFill(p) {
    for (const el of $$('.frow')) {
      el.querySelector(':scope > .wfblk')?.remove();
      if (!el.classList.contains('cur') || el.dataset.open) continue;
      const runs = rowRuns(el); if (!runs.length) continue;
      if (!el.dataset.rcu) el.dataset.rcu = 'a';
      const st = fbSt(p, el), d = Math.min(runs.length, st.d), cur = runs[d];
      const box = document.createElement('div'); box.className = 'wfblk';
      box.innerHTML = `<div class="fbks">${runs.map(([k, n], i) => `<button type="button" class="fbk${i < d ? ' on' : i === d ? ' at' : ''}" data-act="fbk" data-i="${i}" aria-pressed="${i < d}">${i < d ? '✓ ' : ''}${FBI[k]} ${n}</button>`).join('<span class="fbsep" aria-hidden="true">›</span>')}</div>`
        + (cur ? `<div class="fbcnt"><button type="button" class="chip" data-act="fbstep" data-d="-1" aria-label="−1"${st.n || d ? '' : ' disabled'}>−</button><span class="fbnow"><b>${FBI[cur[0]]} ${st.n}</b> ${esc(tr('de'))} ${cur[1]} <small>${esc(rcWord(cur[0] === 'o' ? 'a' : cur[0] === 'f' ? 'f' : 'p', cur[1]))}</small></span><button type="button" class="chip plus" data-act="fbstep" data-d="1" aria-label="+1">+</button></div>`
          : `<div class="fbcnt done"><span>✓ ${esc(tr('Carreira completa'))}</span><button type="button" class="btn small primary" data-act="wstep" data-d="1">${esc(tr('Próxima'))} ›</button></div>`);
      const rb = el.querySelector(':scope > .rb'); if (rb) rb.after(box); else el.append(box);
    }
  }
  const normPart = s => String(s || '').replace(/\(\s*(fazer|make)[^)]*\)/i, '').replace(/^#+\s*/, '').trim().toLowerCase();
  function fmFill(r) {
    const sec = $('.wfollow'); if (!sec) return;
    let box = $('#wfmini'); const el = $('.frow.cur');
    const off = () => { box?.remove(); return null; };
    if (!prefs().wfMini || !el || !r) return off();
    const title = normPart(groupsOf(r).find(x => String(x.gs) === el.dataset.g)?.title), num = rowNum(el);
    const bl = FL.parseFilet(r.text), B = bl.find(b => normPart(b.part) === title && b.rows.some(x => num >= x.a && num <= x.b)) || bl.find(b => normPart(b.part) === title);
    if (!B) return off();
    const dir = prefs().filDir === 'l' ? 'l' : 'r', flip = !!prefs().filFlip, G = FL.blockGrid(B, dir), big = !!prefs().wfMiniBig;
    if (!box) { box = document.createElement('div'); box.id = 'wfmini'; box.className = 'wfmini'; box.innerHTML = `<canvas></canvas><div class="wfmbtns"><button type="button" class="chip small icon" data-act="fmflip" aria-label="${esc(tr('Virar de cabeça para baixo'))}" title="${esc(tr('Virar de cabeça para baixo'))}">↕</button><button type="button" class="chip small icon" data-act="fmbig" aria-label="${esc(tr('Aumentar'))}">⤢</button><button type="button" class="chip small icon" data-act="fmtoggle" aria-label="${esc(tr('Fechar'))}">✕</button></div>`; sec.append(box); }
    box.classList.toggle('big', big);
    const cv = box.querySelector('canvas'), maxW = Math.min(innerWidth * (big ? 0.9 : 0.42), big ? 520 : 220), cs = Math.max(2, Math.min(14, Math.floor((maxW - 12) / G.w))), dpr = devicePixelRatio || 1;
    const W = G.w * cs + 12, H = G.h * cs;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = v => { const d = document.createElement('div'); d.style.color = `var(${v})`; box.append(d); const c = getComputedStyle(d).color; d.remove(); return c; };
    const cFill = css('--ink'), cOpen = css('--card'), cAcc = css('--acc'), cLine = css('--line');
    let curY = -1;
    for (let y = 0; y < G.h; y++) {
      const yy = flip ? G.h - 1 - y : y, info = G.info[y], done = info.num < num;
      if (info.num === num) curY = yy;
      g.globalAlpha = done ? 0.35 : 1;
      for (let x = 0; x < G.w; x++) { const ch = G.c[y * G.w + x]; g.fillStyle = ch === '1' ? cFill : ch === '0' ? cOpen : cAcc; g.fillRect(6 + x * cs, yy * cs, cs - (cs > 4 ? 1 : 0), cs - (cs > 4 ? 1 : 0)); }
    }
    g.globalAlpha = 1;
    if (curY >= 0) {
      g.strokeStyle = cAcc; g.lineWidth = 1.5; g.strokeRect(4.5, curY * cs - 1.5, G.w * cs + 3, cs + 2);
      // setinha: lado em que a carreira começa
      const k = G.h - 1 - G.info.findIndex(x => x.num === num), fromRight = (dir !== 'l') === (k % 2 === 0), ym = curY * cs + cs / 2;
      g.fillStyle = cAcc; g.beginPath();
      if (fromRight) { g.moveTo(W, ym - 5); g.lineTo(W - 6, ym); g.lineTo(W, ym + 5); } else { g.moveTo(0, ym - 5); g.lineTo(6, ym); g.lineTo(0, ym + 5); }
      g.fill();
    }
    g.strokeStyle = cLine; g.lineWidth = 1; g.strokeRect(5.5, .5, G.w * cs, H - 1);
  }
  // observações da carreira: p.rowNote[chave] (só neste projeto) e r.rowNote[chave] (na receita) = { t, lab }
  function rnFillAll(r, p) {
    for (const el of $$('.frow')) {
      const key = rcKey(el), a = r?.rowNote?.[key]?.t, b = p?.rowNote?.[key]?.t;
      let box = el.querySelector(':scope > .wrnote');
      if (!a && !b) { if (box) box.outerHTML = ''; continue; }
      if (!box) { box = document.createElement('div'); box.className = 'wrnote'; }
      el.appendChild(box); // sempre por último, depois do contador
      box.innerHTML = [[a, 'r'], [b, 'p']].filter(x => x[0]).map(([t, w]) => `<button type="button" class="wrn" data-act="rnote" data-w="${w}">📝 ${esc(t)}${w === 'r' ? ` <small>${esc(tr('na receita'))}</small>` : ''}</button>`).join('');
    }
  }
  // muda o contador de índice i (0 = o principal, 1… = os a mais)
  const rcAt = (c, i, f) => { if (!i) { const o = f({ n: c.n || 0, u: c.u }); return { ...c, n: o.n, u: o.u, s: 0 }; } const x = [...(c.x || [])]; x[i - 1] = f({ ...x[i - 1] }); return { ...c, x, s: 0 }; };
  const rcIdx = el => +(el.closest('.rcone')?.dataset.i || 0);
  // grava a observação no lugar escolhido (w: 'p' projeto, 'r' receita); se mudou de lugar, tira do antigo
  async function rnSave(rid, key, lab, w, t, w0) {
    const put = async (where, val) => {
      if (where === 'r') { const r = recipe(rid); if (!r) return; const all = { ...(r.rowNote || {}) }; if (val) all[key] = { t: val, lab }; else delete all[key]; await save('recipes', { ...r, rowNote: all }); }
      else { const p = readerProject(rid, follow?.pid); if (!p) return; const all = { ...(p.rowNote || {}) }; if (val) all[key] = { t: val, lab }; else delete all[key]; await save('projects', { ...p, rowNote: all }); }
    };
    if (w0 && w0 !== w) await put(w0, '');
    await put(w, t);
    rnFillAll(recipe(rid), readerProject(rid, follow?.pid));
    if (t) toast(tr(w === 'r' ? 'Observação guardada na receita' : 'Observação guardada neste projeto'));
  }
  async function rcPut(el, f) {
    const r = recipe(follow?.rid), p = r && readerProject(r.id, follow.pid); if (!p) return;
    const row = el.closest('.frow'), key = row && rcKey(row); if (!key) return;
    const all = { ...(p.rowCnt || {}) }, cur = all[key] || { n: 0 };
    const nx = f(cur, row);
    if (nx === null) delete all[key];
    else all[key] = { ...nx, lab: row.querySelector('.rlt')?.textContent || row.querySelector('.rnum')?.textContent || '', t: (row.querySelector('.ln')?.textContent || '').trim().slice(0, 60) };
    await save('projects', { ...p, rowCnt: all }); const p2 = readerProject(r.id, follow.pid); rcFillAll(p2); rnFillAll(r, p2);
  }
  function openFill(el, p, v) {
    const key = openKey(el, v), log = logOf(p, key), a = +el.dataset.a + (+el.dataset.sh || 0), w = el.dataset.word, goal = +el.dataset.goal || 0, est = +el.dataset.est || 0;
    const box = el.querySelector('.wopen'); if (!box) return;
    box.dataset.key = key;
    const cy = cycOf(el), len = log.length, L = cy?.L || 0, done = el.classList.contains('done');
    const like = j => WR.lab(w, cy.f + j % L);
    // medidas anotadas (opcionais) e quanto falta para a meta
    const ms = log.map((x, k) => [k, x.n]).filter(([, n]) => n);
    const info = p?.openInfo?.[key] || {}, G = +info.goal || goal, rep = +info.rep || 0, Lr = L || 1;
    const pts = [...ms.map(([k, n]) => { const m = String(n).match(/(\d+(?:[.,]\d+)?)/); return m ? { i: k + 1, v: +m[1].replace(',', '.') } : null; }).filter(Boolean), ...(info.meas || [])].sort((x, y) => x.i - y.i);
    const lp = pts[pts.length - 1];
    // medida de agora: a última anotada, mais o que cresceu desde então (se souber quanto mede uma repetição)
    const estNow = lp ? Math.round((lp.v + (rep ? (len - lp.i) / Lr * rep : 0)) * 10) / 10 : null;
    const left = G && estNow != null ? Math.round((G - estNow) * 10) / 10 : null;
    let plan = '', fore = 0;
    if (left > 0 && rep) {
      const need = Math.ceil(left / rep * Lr), endIdx = L ? Math.ceil((len + need) / L) * L : len + need, more = endIdx - len;
      fore = L ? endIdx / L : endIdx;
      plan = L ? `≈ ${Math.ceil(more / L)} ${esc(tr(Math.ceil(more / L) === 1 ? 'repetição' : 'repetições'))} (${more} ${esc(tr(more === 1 ? 'carreira' : 'carreiras'))}) · ${esc(tr('termine na'))} <b translate="no">${esc(WR.lab(w, a + endIdx - 1))}</b> <span translate="no">(= ${esc(like(endIdx - 1))})</span>`
        : `≈ ${more} ${esc(tr(more === 1 ? 'carreira' : 'carreiras'))} · ${esc(tr('termine na'))} <b translate="no">${esc(WR.lab(w, a + endIdx - 1))}</b>`;
    }
    let now = '', grid = '', det = '';
    if (cy) {
      const rep = Math.floor(len / L) + 1, pos = len % L, src = rowText(el.dataset.g, cy.f + pos);
      if (!done) now = `<div class="wonow"><p><b>${esc(tr('Agora'))}: <span translate="no">${esc(WR.lab(w, a + len))}</span></b> → ${esc(tr('como a'))} <b translate="no">${esc(like(len))}</b> <span class="muted">· ${esc(tr(`repetição ${rep}, carreira ${pos + 1} de ${L}`))}</span></p>${src ? `<div class="wosrc" translate="no">${[...src.querySelectorAll('.rb .ln')].map(x => `<p>${x.innerHTML}</p>`).join('')}</div>` : ''}</div>`;
      // repetições completas viram etiquetas pequenas; só a atual fica aberta
      const full = Math.floor(len / L), open = done ? (len % L ? full : -1) : full;
      const pills = []; for (let r = 0; r < full; r++) pills.push(`<span class="wopill" translate="no">✓ ${r + 1}ª <small>${esc(WR.lab(w, a + r * L))}–${a + r * L + L - 1}</small></span>`);
      if (pills.length) det += `<div class="wopills">${pills.join('')}</div>`;
      if (open >= 0) {
        let cells = ''; for (let i = 0; i < L; i++) { const j = open * L + i; if (done && j >= len) break; const st = j < len ? 'on' : j === len ? 'at' : ''; cells += `<button type="button" class="woc ${st}" data-act="woset" data-to="${j < len ? j : j + 1}" aria-label="${esc(WR.lab(w, a + j))}" translate="no"><b>${esc(WR.lab(w, a + j))}</b><small>= ${esc(like(j))}</small></button>`; }
        grid += `<div class="worep"><span class="worl">${open + 1}ª</span><div>${cells}</div></div>`;
      }
    } else {
      if (!done) now = `<div class="wonow"><p><b>${esc(tr('Agora'))}: <span translate="no">${esc(WR.lab(w, a + len))}</span></b></p></div>`;
      det = len ? `<div class="wopills">${log.map((x, k) => `<span class="wopill" translate="no">✓ ${esc(WR.lab(w, a + k))}</span>`).join('')}</div>` : '';
    }
    const full = cy ? Math.floor(len / L) : 0;
    // previsão em quadradinhos: um por repetição (ou por carreira, sem ciclo); dá para ajustar o total
    if (!fore && left != null && left <= 0) fore = L ? Math.ceil(len / L) : len;
    if (!fore && est > a) fore = L ? Math.ceil((est - a + 1) / L) : est - a + 1;
    const U = L || 1, T = +info.plan || fore, dU = Math.floor(len / U), part = (len % U) / U;
    let sq = '';
    if (T || (+info.plan === 0 && dU && L)) {
      const n = Math.min(160, Math.max(T, dU + (part ? 1 : 0)));
      let cells = ''; for (let k = 0; k < n; k++) cells += `<button type="button" class="sq${k < dU ? ' on' : k === dU && part ? ' half' : ''}${k >= T ? ' extra' : ''}" data-act="woset" data-to="${k < dU ? k * U : (k + 1) * U}" aria-label="${k + 1}"${k === dU && part ? ` style="--f:${Math.round(part * 100)}%"` : ''}>${k < dU ? '✓' : ''}</button>`;
      const unit = c => esc(tr(L ? (c === 1 ? 'repetição' : 'repetições') : (c === 1 ? 'carreira' : 'carreiras')));
      const leftRows = T * U - len, leftU = Math.max(0, T - dU - (part ? 1 : 0));
      const end = T ? WR.lab(w, a + T * U - 1) : '';
      sq = `<div class="woplan"><div class="wosq" aria-label="${dU} ${esc(tr('de'))} ${T}">${cells}</div>
        <p class="wopl"><b>${dU} ${esc(tr('de'))} ${T}</b> ${unit(T)}${leftRows > 0 ? ` · ${esc(tr('faltam'))} ${L ? `${leftU + (part ? 1 : 0)} ${unit(leftU + (part ? 1 : 0))} (${leftRows} ${esc(tr(leftRows === 1 ? 'carreira' : 'carreiras'))})` : `${leftRows} ${unit(leftRows)}`} · ${esc(tr('termine na'))} <b translate="no">${esc(end)}</b>` : leftRows < 0 ? ` · <b>+${-leftRows} ${esc(tr(-leftRows === 1 ? 'carreira' : 'carreiras'))} ${esc(tr('além do previsto'))}</b>` : ` · <b>${esc(tr('previsão cumprida'))}</b>`}
        <button type="button" class="chip small" data-act="woplan" data-t="${T}" data-f="${fore}" data-u="${L ? 'r' : 'c'}">✎ ${esc(tr(info.plan ? 'ajustado' : 'previsão'))}</button></p></div>`;
    }
    const sum = `${cy ? `${full} ${esc(tr(full === 1 ? 'repetição' : 'repetições'))} · ` : ''}${len} ${esc(tr(len === 1 ? 'carreira' : 'carreiras'))}${pts.length ? ` · 📏 ${pts.length}` : ''}`;
    box.innerHTML = `${now}${grid ? `<div class="wogrid">${grid}</div>` : ''}${sq}
      ${len || pts.length || G ? `<button type="button" class="wosum" data-act="wodet">✓ ${sum} <span aria-hidden="true">›</span></button>` : `<p class="hint">${esc(tr('Toque em + a cada carreira feita.'))}</p>`}
      ${left != null ? `<p class="woleft">${estNow !== lp.v ? `${esc(tr('agora'))} ≈ ${n1(estNow)} cm · ` : ''}${left > 0 ? `${esc(tr('Faltam'))} <b>${n1(left)} cm</b>${plan && !sq ? `<br>${plan}` : ''}` : `<b>${esc(tr('Chegou na medida!'))}</b>${L && len % L && !done ? ` ${esc(tr('Feche a repetição na'))} <b translate="no">${esc(WR.lab(w, a + Math.ceil(len / L) * L - 1))}</b> <span translate="no">(= ${esc(like(Math.ceil(len / L) * L - 1))})</span>.` : ''}`}</p>` : ''}
      <div class="wobtns"><button type="button" class="btn small ghost" data-act="wosub" aria-label="${esc(tr('Desfazer a última carreira'))}"${len ? '' : ' disabled'}>− ${esc(tr('Carreira'))}</button><button type="button" class="btn small" data-act="woadd" aria-label="${esc(tr('Fiz mais uma carreira'))}">+ ${esc(tr('Carreira'))}</button><button type="button" class="btn small ghost" data-act="womeas" aria-label="${esc(tr('Anotar medida'))}">📏 ${esc(tr('Medida'))}</button><button type="button" class="btn small primary" data-act="wodone">✓ ${esc(tr('Cheguei na medida'))}</button></div>
      <template class="wodett"><div class="dform wodlg"><h2>${esc(tr('Carreiras feitas aqui'))}: ${len}</h2><p class="muted">${[cy && `${esc(tr('ciclo de'))} ${L}`, G && `${esc(tr('meta'))} ${n1(G)} cm`, rep && `${esc(tr(L ? '1 repetição' : '1 carreira'))} = ${n1(rep)} cm`, est && !rep && `≈ ${esc(tr('até'))} ${esc(WR.lab(w, est))}`].filter(Boolean).join(' · ')}</p>
        ${det}
        ${ms.length || info.meas?.length ? `<h3>📏 ${esc(tr('Medidas'))}</h3><p class="woms">${ms.map(([k, n]) => `<button type="button" class="chip small" data-act="womeas" data-k="${k}" translate="no">${esc(WR.lab(w, a + k))} · ${esc(n)}</button>`).join(' ')}${(info.meas || []).map((x, j) => `<button type="button" class="chip small" data-act="womeas" data-m="${j}" translate="no">${x.i ? esc(WR.lab(w, a + x.i - 1)) : esc(tr('início'))} · ${n1(x.v)} cm</button>`).join(' ')}</p><p class="hint">${esc(tr('Toque numa medida para corrigir.'))}</p>` : ''}
        <div class="actions end"><button type="button" class="btn primary" data-close>${esc(tr('Fechar'))}</button></div></div></template>`;
    return;
    box.innerHTML = `${now}<div class="wohead"><b>${esc(tr('Carreiras feitas aqui'))}: ${len}</b>${cy ? ` <span>· ${esc(tr('ciclo de'))} ${L}</span>` : ''}${G ? ` <span>· ${esc(tr('meta'))} ${n1(G)} cm</span>` : ''}${rep ? ` <span>· ${esc(tr(L ? '1 repetição' : '1 carreira'))} = ${n1(rep)} cm</span>` : ''}${est && !plan ? ` <span>· ≈ ${esc(tr('até'))} ${esc(WR.lab(w, est))}</span>` : ''}</div>
      ${grid ? `<div class="wogrid">${grid}</div>` : `<p class="hint">${esc(tr('Toque em + a cada carreira feita.'))}</p>`}
      ${ms.length || info.meas?.length ? `<p class="woms">📏 ${ms.map(([k, n]) => `<button type="button" class="chip small" data-act="womeas" data-k="${k}" translate="no">${esc(WR.lab(w, a + k))} · ${esc(n)}</button>`).join(' ')}${(info.meas || []).map((x, j) => `<button type="button" class="chip small" data-act="womeas" data-m="${j}" translate="no">${x.i ? esc(WR.lab(w, a + x.i - 1)) : esc(tr('início'))} · ${n1(x.v)} cm</button>`).join(' ')}</p>` : ''}
      ${left != null ? `<p class="woleft">${estNow !== lp.v ? `${esc(tr('agora'))} ≈ ${n1(estNow)} cm · ` : ''}${left > 0 ? `${esc(tr('Faltam'))} <b>${n1(left)} cm</b>${plan ? `<br>${plan}` : ''}` : `<b>${esc(tr('Chegou na medida!'))}</b>${L && len % L && !done ? ` ${esc(tr('Feche a repetição na'))} <b translate="no">${esc(WR.lab(w, a + Math.ceil(len / L) * L - 1))}</b> <span translate="no">(= ${esc(like(Math.ceil(len / L) * L - 1))})</span>.` : ''}`}</p>` : ''}
      <div class="wobtns"><button type="button" class="btn small ghost" data-act="wosub" aria-label="${esc(tr('Desfazer a última carreira'))}"${len ? '' : ' disabled'}>− ${esc(tr('Carreira'))}</button><button type="button" class="btn small" data-act="woadd" aria-label="${esc(tr('Fiz mais uma carreira'))}">+ ${esc(tr('Carreira'))}</button><button type="button" class="btn small ghost" data-act="womeas" aria-label="${esc(tr('Anotar medida'))}">📏 ${esc(tr('Medida'))}</button><button type="button" class="btn small primary" data-act="wodone">✓ ${esc(tr('Cheguei na medida'))}</button></div>`;
  }
  function openFillAll(r, p) {
    const PV = partView(r, p), v0 = curPos(), gv = el => PV.gcur ? PV.gcur(+el.dataset.g).v : v0, sh = {};
    // numeração real: cada carreira depois de um trecho "até a medida" anda o tanto que o trecho cresceu
    for (const el of $$('.frow')) {
      const g = el.dataset.g, s = sh[g] || 0, a = +el.dataset.a + s, n = +el.dataset.n || 1, done = el.classList.contains('done');
      el.dataset.sh = s;
      const range = n > 1 ? `${a}–${a + n - 1}` : el.dataset.open ? `${a}…` : String(a);
      const lt = el.querySelector('.rlt'); if (lt) lt.textContent = WR.lab(el.dataset.w || '', range);
      const rn = el.querySelector('.rnum'); if (rn) rn.textContent = range;
      if (s) for (const b of el.querySelectorAll('.rdots button')) { const k = +b.dataset.k; b.setAttribute('aria-label', a + k); b.textContent = a + k; }
      if (el.dataset.open) { openFill(el, p, gv(el)); sh[g] = s + Math.max(0, logOf(p, openKey(el, gv(el))).length - 1); }
    }
    fbFill(p); fmFill(r); rcFillAll(p); rnFillAll(r, p);
    for (const x of $$('.frow.wcycnow')) x.classList.remove('wcycnow');
    const oc = $('.frow.cur[data-cyc]'); if (oc) { const cy = cycOf(oc), len = logOf(p, openKey(oc, gv(oc))).length; rowText(oc.dataset.g, cy.f + len % cy.L)?.classList.add('wcycnow'); }
  }
  async function openLog(fn) {
    const r = recipe(follow?.rid), p = r && readerProject(r.id, follow.pid); if (!p) return;
    const s = stepsOf(r)[curPos()]; if (!s?.open) return false;
    const log = [...logOf(p, s.open)], out = fn(log, s);
    if (out === false) return false;
    await save('projects', { ...p, openLog: { ...(p.openLog || {}), [s.open]: log } });
    const p2 = readerProject(r.id, follow.pid); openFillAll(r, p2);
    const now = $('#wfnow'); if (now) now.innerHTML = nowFor(r, p2, curPos(), partView(r, p2));
    return true;
  }
  const isOpenNow = () => { const r = recipe(follow?.rid); return !!(r && stepsOf(r)[curPos()]?.open); };
  /* partes independentes: cada parte guarda até onde você chegou (p.pp[chave] = carreiras feitas nela);
     o contador do projeto (rows) é a posição na parte atual (p.curPart). Terminar uma parte leva à próxima que falta. */
  const groupsOf = r => WR.groups(r?.text || '');
  function syncParts(p, r = recipe(p?.recipeId), key) {
    if (!p || !r?.written) return;
    const G = groupsOf(r); if (G.length < 2) return;
    const c = counters(p), n = G[G.length - 1].ge, len = g => g.ge - g.gs;
    const byKey = k => G.find(g => g.key === k), inG = x => G.find(g => x >= g.gs && x < g.ge);
    let v = Math.max(0, Math.min(n, c.rows || 0));
    const pp = { ...(p.pp || {}) };
    // projeto de antes desta versão: o que estava para trás da posição conta como feito
    if (!p.pp) for (const g of G) pp[g.key] = v >= g.ge ? len(g) : v > g.gs ? v - g.gs : 0;
    let A = (key && byKey(key)) || byKey(p.curPart) || inG(Math.min(v, n - 1)) || G[0];
    if (v >= A.gs && v < A.ge) pp[A.key] = v - A.gs;
    else if (v === A.ge || v >= n) {
      // terminou esta parte: vai para a próxima que falta (depois volta para as de cima)
      pp[A.key] = len(A);
      const i = G.indexOf(A), nx = [...G.slice(i + 1), ...G.slice(0, i)].find(g => (pp[g.key] || 0) < len(g));
      if (nx) { A = nx; v = nx.gs + (pp[nx.key] || 0); } else v = n;
    } else if (v < A.gs) v = A.gs; // "−" no começo da parte: fica nela
    else { A = inG(v) || A; pp[A.key] = v - A.gs; }
    p.pp = pp; p.curPart = A.key; c.rows = v;
  }
  // posição de cada parte para desenhar: a atual usa o contador; as outras, o que foi guardado
  function partView(r, p) {
    const G = groupsOf(r);
    if (!p || G.length < 2 || !p.pp) return { gcur: null, A: null };
    const v = counters(p).rows, A = G.find(g => g.key === p.curPart) || null;
    return { A, G, gcur: gs => { const g = G.find(x => x.gs === gs); if (!g || g === A) return { v, act: true }; return { v: g.gs + Math.min(p.pp[g.key] || 0, g.ge - g.gs), act: false }; } };
  }
  function followView(rid, pid, emb) {
    const r = recipe(rid);
    if (!r) return `<section class="band empty"><h2>Receita não encontrada</h2><a class="btn" href="#receitas">Voltar</a></section>`;
    lastId = rid;
    const p0 = readerProject(rid, pid); syncParts(p0, r);
    const p = p0, rows = rowsOf(r), n = rows.length, cur = Math.min(posOf(r, p), n), PV = partView(r, p);
    // seguir é coisa de projeto: sem projeto, convida a começar um
    if (!p) return `<section class="band empty"><h2>Seguir a receita</h2><p>O modo seguir acompanha um projeto: as carreiras vão junto com o contador, o tempo e as fotos dele.</p>
      <div class="actions"><button class="btn primary" data-act="rproj" data-id="${rid}">Começar projeto com esta receita</button><a class="btn" href="#rec-${rid}">Voltar para a receita</a></div></section>`;
    const others = S.projects.filter(x => x.recipeId === rid && (x.status !== 'finalizado' || x.id === p?.id));
    const who = p ? others.length > 1 ? `<select class="rcsel" id="wfproj" data-rid="${rid}" aria-label="Projeto">${others.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : `<small translate="no">${esc(p.name)}</small>` : '<small>Sem projeto</small>';
    const E = editRid === rid;
    return `<section class="band wfollow${emb ? ' wemb' : ''}${E ? ' wediting' : ''}" style="--wfs:${prefs().wfs || 1}">
      <div class="whead wftop">${emb ? '<a class="chip small wback" href="#projetos" aria-label="Voltar para os projetos">‹</a>' : `<a class="chip small" href="#p-${p.id}-contador" aria-label="Voltar para o projeto">‹</a>`}<div><b translate="no">${esc(r.title || 'Sem título')}</b><small>${esc(r.mine ? 'Criação sua' : r.author ? `por ${r.author}` : '')}</small></div>
        ${vidsOf(r).some(ytId) ? `<button type="button" class="chip small" data-act="wvideo" aria-pressed="false">▶ ${vidsOf(r).filter(ytId).length > 1 ? 'Vídeos' : 'Vídeo'}</button>` : ''}
        <button type="button" class="chip small icon${E ? ' on' : ''}" data-act="wedit" data-id="${rid}" aria-pressed="${E}" aria-label="${esc(tr('Editar a receita'))}" title="${esc(tr('Editar a receita'))}">✎</button>
        <button type="button" class="chip small icon" data-act="wlook" aria-label="Aparência" title="Aparência">Aa</button>
        <button type="button" class="chip small icon" data-act="wruler" aria-pressed="${!!prefs().wfRuler}" aria-label="Régua de leitura" title="Régua de leitura">📏</button>
        ${api.hasFilet?.(r) ? `<button type="button" class="chip small icon" data-act="filcheck" data-id="${rid}" aria-label="${esc(tr('Conferir filé'))}" title="${esc(tr('Conferir filé'))}">🔍</button><button type="button" class="chip small icon" data-act="fmtoggle" aria-pressed="${!!prefs().wfMini}" aria-label="${esc(tr('Miniatura do desenho'))}" title="${esc(tr('Miniatura do desenho'))}">▦</button>` : ''}
        <button type="button" class="chip small icon" data-act="wfs" data-d="-1" aria-label="Letra menor">A−</button><button type="button" class="chip small icon" data-act="wfs" data-d="1" aria-label="Letra maior">A+</button>
        ${`<span class="wfnavbtns"><button type="button" class="chip small icon" data-act="wfmenu" aria-label="Menu" title="Menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button><a class="chip small icon" href="#inicio" aria-label="Início" title="Início"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"/></svg></a></span>`}
        ${(() => { // atalhos: onde parei + cada parte, para navegar pela receita inteira
          const G = groupsOf(r).filter(g => g.title); if (!n) return '';
          const done = g => p.pp ? (p.pp[g.key] || 0) >= g.ge - g.gs : cur >= g.ge;
          return `<nav class="wfnav" aria-label="Partes da receita"><button type="button" class="chip small" data-act="wjump" data-g="cur">📍 Onde parei</button>${G.map(g => `<button type="button" class="chip small${PV.A?.key === g.key ? ' on' : ''}" data-act="wjump" data-g="${g.gs}" translate="no">${done(g) ? '✓ ' : ''}${esc(g.title)}</button>`).join('')}</nav>`;
        })()}</div>
      <div id="ytbox" hidden></div>
      ${E ? `<div class="wedbar"><span>✎ <b>${esc(tr('Modo edição'))}</b> · ${esc(tr('toque numa carreira, título, texto ou foto para corrigir'))}</span><a class="chip small" href="#escrever-${rid}">📝 ${esc(tr('Texto completo'))}</a><button type="button" class="chip small on" data-act="wedit" data-id="${rid}">✓ ${esc(tr('Pronto'))}</button></div>` : ''}
      ${(() => { // notas: as da receita (para a próxima vez) e as deste projeto, no alto da receita
        const rn = (r.note || '').trim(), pn0 = (p.notes || '').trim(), pn = rn.includes(pn0) ? '' : pn0; if (!rn && !pn) return '';
        const first = (rn || pn).split('\n').find(l => l.trim() && !/\):\s*$/.test(l)) || '';
        return `<details class="wnotes"><summary>📝 <b>${esc(tr('Suas notas'))}</b> <span class="muted">${esc(first.slice(0, 60))}${first.length > 60 ? '…' : ''}</span></summary>
          ${rn ? `<h3>${esc(tr('Notas da receita'))}</h3><p class="notes">${esc(rn)}</p>` : ''}${pn ? `<h3>${esc(tr('Notas deste projeto'))}</h3><p class="notes">${esc(pn)}</p>` : ''}
          <a class="chip small" href="#p-${p.id}-notas">✎ ${esc(tr('Editar notas'))}</a></details>`;
      })()}
      ${n ? '' : '<p class="hint">Esta receita ainda não tem carreiras numeradas. Use “+ Rnd” no editor para que o app acompanhe onde você está.</p>'}
      <p class="hint">${PV.A ? 'Toque numa carreira para dizer que você está nela. Cada parte guarda o seu progresso: dá para ir de uma parte para outra.' : 'Toque numa carreira para dizer que você está nela.'}</p>
      ${textHtml(r, cur, { ...(PV.gcur ? { gcur: PV.gcur } : {}), edit: E })}
      <div class="wfbar" id="wfbar">
        <div class="rcn">${who}<span id="wfnow">${nowFor(r, p, cur, PV)}</span></div>
        ${p ? timerBtn(p) : `<button class="btn small" data-act="rproj" data-id="${rid}">Começar projeto</button>`}
        <span class="sp"></span>
        <label class="rcbtn cam" aria-label="Foto desta etapa" title="Foto desta etapa">📷<input type="file" accept="image/*" capture="environment" id="wfphoto" hidden></label>
        <button class="rcbtn" data-act="wstep" data-d="-1" aria-label="Carreira anterior">−</button>
        <button class="rcbtn plus" data-act="wstep" data-d="1" aria-label="Próxima carreira">+</button>
      </div>
    </section>`;
  }
  // régua de leitura: faixa presa na tela; o texto rola por baixo dela. Arrasta para mudar de lugar (fica guardado)
  function rulerShow() {
    const box = $('.wfollow'); if (!box) return;
    let el = $('#wfruler');
    if (!prefs().wfRuler) { el?.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'wfruler'; el.className = 'wfruler' + (api.rulerDim() ? '' : ' nodim');
      el.setAttribute('aria-hidden', 'true'); el.style.cssText = api.readerStyle();
      box.append(el);
      let drag = null;
      el.addEventListener('pointerdown', e => { drag = { y: e.clientY, top: el.offsetTop }; el.setPointerCapture(e.pointerId); el.classList.add('drag'); });
      el.addEventListener('pointermove', e => { if (!drag) return; const t = Math.max(60, Math.min(innerHeight - 140, drag.top + e.clientY - drag.y)); el.style.top = t + 'px'; });
      const end = () => { if (!drag) return; drag = null; el.classList.remove('drag'); setPref('wfRulerY', Math.round(el.offsetTop / innerHeight * 1000) / 1000); };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    }
    el.style.top = Math.round((prefs().wfRulerY || 0.38) * innerHeight) + 'px';
  }
  function followMount(rid, pid) {
    const r = recipe(rid); if (!r || !readerProject(rid, pid)) return;
    follow = { rid, pid: pid || '', wakeBefore: wake.on() };
    rulerShow();
    openFillAll(r, readerProject(rid, pid));
    // nota de cada carreira do trecho "até a medida": guarda ao sair do campo
    $('.wfollow')?.addEventListener('change', async e => {
      const i = e.target.closest('.wopen input[data-k]'); if (!i) return;
      const key = i.closest('.wopen').dataset.key, p = readerProject(rid, pid); if (!p) return;
      const log = [...logOf(p, key)]; if (!log[+i.dataset.k]) return;
      log[+i.dataset.k] = { ...log[+i.dataset.k], n: i.value.trim() };
      await save('projects', { ...p, openLog: { ...(p.openLog || {}), [key]: log } }); openFillAll(r, readerProject(rid, pid));
    });
    // altura da barra presa no topo, para o vídeo ficar logo abaixo dela
    const bar = $('.wftop'); if (bar && window.ResizeObserver) new ResizeObserver(() => $('.wfollow')?.style.setProperty('--wfbar-h', bar.offsetHeight + 'px')).observe(bar);
    if (!follow.wakeBefore) wake.set(true);
    // na aba Trabalhar do projeto, abre no começo da receita (o 📍 leva até onde parou)
    if (!$('.wfollow.wemb')) setTimeout(() => $('.frow.cur')?.scrollIntoView({ block: 'center' }), 60);
    const ph = $('#wfphoto');
    if (ph) ph.onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await stepPhoto(f); };
    // modo edição: o toque num trecho abre a caixinha de texto no lugar dele (e não marca a carreira)
    $('.wfollow')?.addEventListener('click', e => {
      if (editRid !== rid || e.target.closest('.wedbox, .wftop, .wfbar, .wedbar, .wnotes, #ytbox, .wopen')) return;
      const img = e.target.closest('img.wph[data-ph]'), el = e.target.closest('[data-ed]');
      if (!img && !el) return;
      e.preventDefault(); e.stopPropagation();
      if (img) return photoEdit(rid, img.dataset.ph);
      edOpen(rid, pid, el);
    }, true);
  }
  let editRid = null;
  const edClose = () => { const b = $('.wedbox'); if (!b) return; const el = b.previousElementSibling; if (el) el.style.display = ''; b.outerHTML = ''; };
  function edOpen(rid, pid, el) {
    edClose();
    const r = recipe(rid); if (!r) return;
    const [l0, l1] = el.dataset.ed.split(':').map(Number), chunk = (r.text || '').split('\n').slice(l0, l1 + 1).join('\n');
    const isRow = el.classList.contains('rd'), isPart = el.matches('h3.wpart');
    const it = isRow ? WR.parse(r.text).find(x => x.t === 'round' && x.l0 === l0) : null;
    const d = document.createElement(el.tagName === 'LI' ? 'li' : 'div'); d.className = 'wedbox';
    d.innerHTML = `<textarea class="wedta" spellcheck="true" aria-label="${esc(tr('Texto deste trecho'))}">${esc(chunk)}</textarea>
      ${isRow ? `<p class="hint">${esc(tr('Comece com o número da carreira (ex.: “C12:”). Para várias carreiras iguais: “C12-15:”.'))}</p>` : isPart ? `<p class="hint">${esc(tr('Título de parte começa com ###'))}</p>` : ''}
      <div class="wedact"><button type="button" class="btn small primary" data-w="ok">✓ ${esc(tr('Salvar'))}</button><button type="button" class="btn small ghost" data-w="no">${esc(tr('Cancelar'))}</button><span class="sp"></span>
        <button type="button" class="btn small" data-w="add">+ ${esc(tr(isRow ? 'Carreira abaixo' : 'Linha abaixo'))}</button>
        ${isRow ? `<label class="btn small">📷 ${esc(tr('Foto'))}<input type="file" accept="image/*" hidden data-w="ph"></label>` : ''}
        <button type="button" class="btn small danger" data-w="del" aria-label="${esc(tr('Apagar'))}">🗑</button></div>`;
    el.style.display = 'none'; el.after(d);
    const ta = d.querySelector('textarea'), fit = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 4, innerHeight * 0.6) + 'px'; };
    ta.addEventListener('input', fit); fit();
    d.scrollIntoView({ block: 'center' }); ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length);
    d.addEventListener('click', async e => {
      const w = e.target.closest('[data-w]')?.dataset.w; if (!w || w === 'ph') return;
      e.preventDefault(); e.stopPropagation();
      if (w === 'no') return edClose();
      if (w === 'ok') return edSave(rid, pid, l0, l1, ta.value);
      if (w === 'del') { if (await ask(tr('Apagar este trecho da receita?'), tr('Apagar'))) edSave(rid, pid, l0, l1, ''); return; }
      if (w === 'add') {
        const last = WR.parse(ta.value).filter(x => x.t === 'round').pop() || it;
        ta.value = ta.value.replace(/\s+$/, '') + '\n' + (isRow && last ? WR.lab(last.word, last.b + 1) + ': ' : '');
        fit(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
      }
    });
    d.querySelector('[data-w=ph]')?.addEventListener('change', async e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      if (ta.value !== chunk) await edSave(rid, pid, l0, l1, ta.value, true);
      const now = WR.parse(recipe(rid).text).find(x => x.t === 'round' && x.l0 === l0) || it; if (!now) return;
      await addPhoto(rid, { label: WR.lab(now.word, now.a), key: WR.photoKey(now.part, now.a) }, f);
      toast(tr('Foto salva na carreira') + ' ' + WR.lab(now.word, now.a)); edRender(l0);
    });
  }
  // depois de salvar: a tela volta no mesmo lugar
  function edRender(l0) {
    render();
    requestAnimationFrame(() => { const el = $(`.wfollow [data-ed^="${l0}:"]`) || [...$$('.wfollow [data-ed]')].reverse().find(x => +x.dataset.ed.split(':')[0] < l0); el?.scrollIntoView({ block: 'center' }); });
  }
  async function edSave(rid, pid, l0, l1, val, quiet) {
    const r = recipe(rid); if (!r) return;
    const old = r.text || '', L = old.split('\n'), v = val.replace(/\r/g, '').replace(/\s+$/, ''), nl = v ? v.split('\n') : [];
    L.splice(l0, l1 - l0 + 1, ...nl);
    // carreira inserida ou apagada: as seguintes da mesma parte são renumeradas (…C3, C3, C4 → …C3, C4, C5)
    let renum = 0;
    {
      const OI = WR.parse(old), NI = WR.parse(L.join('\n')), e1 = l0 + nl.length - 1;
      const partAt = (items, ln) => { let pt = -1; for (const x of items) { if (x.l0 == null) continue; if (x.l0 > ln) break; if (x.t === 'part') pt = x.l0; } return pt; };
      const runs = (items, upTo, pk) => { const rs = items.filter(x => x.t === 'round' && partAt(items, x.l0) === pk); return { prev: rs.filter(x => x.l1 <= upTo).pop(), next: rs.filter(x => x.l0 > upTo) }; };
      const A = runs(OI, l1, partAt(OI, l0)), B = runs(NI, e1, partAt(NI, l0));
      const want = B.prev ? B.prev.b + 1 : 1;
      // só quando antes a sequência era contínua e a edição quebrou
      if (A.prev && A.next[0] && A.next[0].a === A.prev.b + 1 && B.next[0] && B.next[0].a !== want) {
        const d = want - B.next[0].a;
        for (const x of B.next) L[x.l0] = L[x.l0].replace(/^(\s*\D*?)(\d+)(?:(\s*[-–]\s*)(\d+))?/, (m, pre, a, sep, b) => `${pre}${+a + d}${sep ? sep + (+b + d) : ''}`);
        renum = B.next.length;
      }
    }
    const text = L.join('\n');
    if (text === old) { if (!quiet) edClose(); return; }
    // fotos e lugar onde parou acompanham as carreiras (as de antes e as de depois do trecho ficam na mesma ordem)
    const O = WR.parse(old).filter(x => x.t === 'round'), N = WR.parse(text).filter(x => x.t === 'round'), e1 = l0 + nl.length - 1;
    const ob = O.filter(x => x.l1 < l0), oa = O.filter(x => x.l0 > l1), oi = O.filter(x => x.l0 >= l0 && x.l1 <= l1);
    const nb = N.filter(x => x.l1 < l0), na = N.filter(x => x.l0 > e1), ni = N.filter(x => x.l0 >= l0 && x.l1 <= e1);
    const pair = new Map();
    ob.forEach((x, i) => nb[i] && pair.set(x, nb[i]));
    oa.forEach((x, i) => { const y = na[na.length - oa.length + i]; if (y) pair.set(x, y); });
    if (oi.length === ni.length) oi.forEach((x, i) => pair.set(x, ni[i]));
    const km = new Map(); for (const [x, y] of pair) { const a = WR.photoKey(x.part, x.a), b = WR.photoKey(y.part, y.a); if (a !== b && !km.has(a)) km.set(a, [b, WR.lab(y.word, y.a)]); }
    const photos = (r.photos || []).map(ph => km.has(ph.key) ? { ...ph, key: km.get(ph.key)[0], label: km.get(ph.key)[1] } : ph);
    // onde parou: mesma carreira (mesma cópia e mesmo passo dentro da faixa) no texto novo
    let move = null;
    const p = readerProject(rid, pid);
    if (p) {
      const OS = WR.steps(old), NS = WR.steps(text), c = posOf(r, p), s = OS[c];
      if (s) {
        const same = (q, part, a) => q && q.part === part && q.a === a;
        let j = c; while (j > 0 && same(OS[j - 1], s.part, s.a)) j--;
        let copy = 0; for (let k = 0; k < j; k++) if (same(OS[k], s.part, s.a) && !same(OS[k - 1], s.part, s.a)) copy++;
        const X = O.find(x => x.part === s.part && x.a === s.a), Y = X && pair.get(X);
        if (Y) {
          let seen = -1, t = -1;
          for (let k = 0; k < NS.length; k++) if (same(NS[k], Y.part, Y.a) && !same(NS[k - 1], Y.part, Y.a) && ++seen === copy) { t = k + Math.min(c - j, Y.n - 1); break; }
          if (t >= 0 && t !== c) move = { t, label: NS[t].label, key: WR.groups(text).find(g => t >= g.gs && t < g.ge)?.key };
        }
      }
    }
    await save('recipes', { ...r, text, photos });
    if (quiet) return;
    toast('✓ ' + tr('Salvo') + (renum ? ` · ${renum} ${tr(renum === 1 ? 'carreira renumerada' : 'carreiras renumeradas')}` : ''));
    edRender(l0);
    if (move && await ask(`${tr('As carreiras mudaram de lugar. Continuar de onde você estava')} (${move.label})?`, tr('Continuar'), tr('Não'))) await setPos(move.t, move.key);
  }
  function leave() {
    flush(); unfit?.();
    if (follow && !follow.wakeBefore) wake.set(false);
    follow = null; editRid = null; closeVideo();
  }
  async function setPos(v, key) {
    const r = recipe(follow?.rid); if (!r) return;
    const p = readerProject(r.id, follow.pid), rows = rowsOf(r), n = rows.length, old = curPos();
    v = Math.max(0, Math.min(n, v));
    if (p) { const c = counters(p), before = c.rows; c.rows = v; syncParts(p, r, key || p.curPart); v = c.rows; c.rows = before; }
    if (p) await setRows(p, v);
    else { const m = { ...(S.meta.wfollow || {}), [r.id]: v }; delete m.id; await setMeta('wfollow', m); }
    const PV = partView(r, p), gv = gs => PV.gcur ? PV.gcur(gs) : { v, act: true };
    // atualiza só a lista e a barra: o vídeo aberto continua tocando
    const D = el => ({ ps: +el.dataset.ps, L: +el.dataset.l, m: +el.dataset.m || 1, rel: +el.dataset.rel || 0, n: +el.dataset.n || 1 });
    for (const el of $$('.frow')) {
      const g = gv(+el.dataset.g), st = WR.rstate(g.v, D(el)); if (!g.act && st.s === 'cur') { st.s = ''; st.prog = ''; }
      el.classList.toggle('done', st.s === 'done'); el.classList.toggle('cur', st.s === 'cur');
      el.querySelector('.rnum').textContent = el.dataset.range;
      el.querySelector('.fprog').textContent = st.prog || '';
      const rd = el.querySelector('.rdots'); if (rd) rd.innerHTML = WR.rowDots(g.v, { ...D(el), a: +el.dataset.a }, g.act);
    }
    // parte "(x2)": mostra em qual volta está (1/2, 2/2)
    for (const h of $$('.wfollow .wpart[data-g]')) { const g = gv(+h.dataset.g); h.classList.toggle('gact', !!PV.gcur && g.act); h.classList.toggle('gidle', !!PV.gcur && !g.act); }
    for (const h of $$('.wfollow .wpart[data-ps]')) {
      const g = gv(+h.dataset.g), gc = g.v, ps = +h.dataset.ps, L = +h.dataset.l, m = +h.dataset.m, f = h.querySelector('.fcopy');
      if (f) f.textContent = gc >= ps && gc < ps + L * m ? `${Math.floor((gc - ps) / L) + 1}/${m}` : '';
      const dots = h.querySelector('.fdots'); if (dots) dots.innerHTML = WR.partDots(gc, ps, L, m, g.act);
    }
    if (PV.G) for (const b of $$('.wfnav [data-g]:not([data-g="cur"])')) { const g = PV.G.find(x => x.gs === +b.dataset.g); if (!g) continue; b.classList.toggle('on', PV.A?.key === g.key); const dn = (p.pp?.[g.key] || 0) >= g.ge - g.gs; b.textContent = (dn ? '✓ ' : '') + g.title; }
    const now = $('#wfnow'); if (now) now.innerHTML = nowFor(r, p && readerProject(r.id, follow.pid), v, PV);
    openFillAll(r, p && readerProject(r.id, follow.pid));
    $('.frow.cur')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // montagem: ao avançar até um passo de montagem, lembra
    const A = el => ({ ps: +el.dataset.ps, L: +el.dataset.l || 0, m: +el.dataset.m || 1, rel: +el.dataset.rel || 0 });
    const due = [];
    for (const el of $$('.wfollow .wasm[data-ps]')) { const g = gv(+el.dataset.g); let st = WR.astate(g.v, A(el)); if (!g.act && st === 'due') st = ''; if (!g.act) { el.classList.toggle('due', false); el.classList.toggle('done', st === 'done'); continue; } el.classList.toggle('due', st === 'due'); el.classList.toggle('done', st === 'done'); if (v > old && WR.asmAt(A(el), v)) due.push(el); }
    if (due.length) return asmReminder(due);
    if (v >= n && n) toast('Última carreira feita!');
  }
  function asmReminder(els) {
    if (prefs().vibrate !== false) navigator.vibrate?.([30, 60, 30]);
    openDlg(`<div class="dform wasmdlg"><h2>🪡 Hora de montar</h2>${els.map(el => `<p class="wasmtx" translate="no">${el.querySelector('p').innerHTML}</p>`).join('')}
      <p class="hint">Depois é só continuar com o +.</p>
      <div class="actions end"><button type="button" class="btn ghost" data-close id="asmsee">Ver na receita</button><button type="button" class="btn primary" data-close>Entendi</button></div></div>`);
    $('#asmsee').addEventListener('click', () => setTimeout(() => els[0].scrollIntoView({ behavior: 'smooth', block: 'center' }), 50));
  }
  const curPos = () => { const r = recipe(follow?.rid); return r ? posOf(r, readerProject(r.id, follow.pid)) : 0; };
  async function stepPhoto(file) {
    const r = recipe(follow?.rid); if (!r) return;
    const p = readerProject(r.id, follow.pid), ST = stepsOf(r), st = ST[Math.min(curPos(), ST.length - 1)], label = st ? labelAt(ST, p, Math.min(curPos(), ST.length - 1)) : '';
    // a foto fica na própria receita (sai junto no PDF) e, com projeto, também nas fotos do projeto
    await addPhoto(r.id, st ? { label, key: WR.photoKey(st.part, st.a) } : null, file);
    if (p) await save('photos', { id: uid(), projectId: p.id, blob: await shrink(file, 1600), date: today(), caption: [r.title, label].filter(Boolean).join(' · '), final: false, createdAt: Date.now() });
    toast(label ? `Foto salva na receita (${label})` : 'Foto salva na receita');
    render();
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
    pdfReady,
    followView, followMount, leave, testsCard, photosCard, rowsOf, ytId, vidsOf, syncParts, fromIdea,
    create, view, mount, flush, textHtml, formFields, readForm, situName,
    hasText: r => !!(r?.text || '').trim(),
    acts: {
      wedit: el => { editRid = editRid === el.dataset.id ? null : el.dataset.id; render(); },
      wnew: () => create(),
      wlook: () => lookDlg(),
      wbrand: () => brandDlg(),
      wphedit: el => photoEdit(el.dataset.id, el.dataset.p),
      wexport: el => exportDlg(el.dataset.id),
      wphdel: async el => { if (!await ask('Tirar esta foto da receita?', 'Tirar')) return; const r = recipe(el.dataset.id); const unc = r.coverPhoto === el.dataset.p ? { thumb: r.pdfThumb || null, coverCustom: false, coverPhoto: null, pdfThumb: null } : {}; await save('recipes', { ...r, ...unc, photos: (r.photos || []).filter(p => p.id !== el.dataset.p) }); render(); },
      wvideo: el => toggleVideo(el),
      wvsel: el => pickVideo(+el.dataset.v),
      waiask: el => aiAsk(el.dataset.id),
      waitr: el => aiTranslate(el.dataset.id),
      wjump: el => {
        const t = el.dataset.g === 'cur' ? $('.frow.cur') || $('.frow:not(.done)') : $(`.wfollow .wpart[data-g="${el.dataset.g}"]`);
        t?.scrollIntoView({ behavior: 'smooth', block: el.dataset.g === 'cur' ? 'center' : 'start' });
      },
      wstep: async el => {
        if (+el.dataset.d > 0) autoT();
        if (prefs().vibrate) navigator.vibrate?.(12); navigator.vibrate?.(+el.dataset.d > 0 ? 18 : [8, 40, 8]);
        if (isOpenNow()) {
          if (+el.dataset.d > 0) { await openLog(log => { log.push({ n: '', t: Date.now() }); }); return; }
          if (await openLog(log => log.length ? (log.pop(), true) : false)) return;
        }
        setPos(curPos() + +el.dataset.d);
      },
      wfmenu: () => $('#menuBtn')?.click(),
      wodet: el => {
        const box = el.closest('.wopen'), t = box?.querySelector('.wodett'); if (!t) return;
        openDlg(t.innerHTML); dlg.querySelector('.wodlg').dataset.key = box.dataset.key;
      },
      // tocar num quadradinho (repetição) ou numa carreira da repetição: marca até ali; numa já feita, volta até ela
      woset: async el => {
        const row = el.closest('.frow'); if (!row?.classList.contains('cur')) { toast(tr('Para mudar, vá até essa carreira')); return; }
        const r = recipe(follow?.rid), p = r && readerProject(r.id, follow.pid), s = r && stepsOf(r)[curPos()]; if (!p || !s?.open) return;
        const before = [...logOf(p, s.open)], to = Math.max(0, Math.min(400, +el.dataset.to || 0));
        if (to === before.length) return;
        if (to < before.length && before.slice(to).some(x => x.n) && !await ask(tr('Voltar até aqui apaga as medidas anotadas nas carreiras depois dela. Continuar?'), tr('Continuar'), tr('Cancelar'))) return;
        navigator.vibrate?.(14);
        await openLog(log => { if (to < log.length) log.length = to; else while (log.length < to) log.push({ n: '', t: Date.now() }); });
      },
      wosub: async () => {
        const r = recipe(follow?.rid), p = r && readerProject(r.id, follow.pid), s = r && stepsOf(r)[curPos()]; if (!p || !s?.open) return;
        const log = logOf(p, s.open); if (!log.length) return;
        if (log[log.length - 1].n && !await ask(tr('Desfazer a última carreira apaga a medida anotada nela. Continuar?'), tr('Continuar'), tr('Cancelar'))) return;
        navigator.vibrate?.(14);
        await openLog(l => { l.pop(); });
      },
      woadd: async () => { navigator.vibrate?.(18); await openLog(log => { log.push({ n: '', t: Date.now() }); }); setTimeout(() => { const l = $$('.frow.cur .wolist input'); l[l.length - 1]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 50); },
      wodone: async () => {
        // ciclo: terminar no meio de uma repetição pede confirmação
        const el = $('.frow.cur[data-open]'), cy = el && cycOf(el), r = recipe(follow?.rid), p = r && readerProject(r.id, follow.pid);
        if (cy && p) { const len = logOf(p, openKey(el, curPos())).length, w = el.dataset.word; if (len % cy.L && !await ask(tr('Você está no meio de uma repetição: a próxima carreira seria como a') + ` ${WR.lab(w, cy.f + len % cy.L)}. ${tr('Terminar o trecho mesmo assim?')}`, tr('Terminar'), tr('Continuar fazendo'))) return; }
        setPos(curPos() + 1);
      },
      // medida opcional: fica na última carreira feita (ou edita uma anotada; vazio apaga)
      fbk: async el => {
        const row = el.closest('.frow'), p = readerProject(follow.rid, follow.pid); if (!row || !p) { toast(tr('Abra pelo projeto para marcar os blocos')); return; }
        const key = fbKey(row), i = +el.dataset.i, d0 = fbSt(p, row).d, d = d0 === i + 1 ? i : i + 1;
        const all = { ...(p.rowBlk || {}) }; if (d) all[key] = { d, n: 0 }; else delete all[key];
        await save('projects', { ...p, rowBlk: all }); fbFill(readerProject(follow.rid, follow.pid)); if (d > d0) autoT();
      },
      fbstep: async el => {
        const row = el.closest('.frow'), p = readerProject(follow.rid, follow.pid); if (!row || !p) { toast(tr('Abra pelo projeto para marcar os blocos')); return; }
        const runs = rowRuns(row), key = fbKey(row); let { d, n } = fbSt(p, row);
        if (+el.dataset.d > 0) { if (d >= runs.length) return; n++; if (n >= runs[d][1]) { d++; n = 0; try { navigator.vibrate?.(d >= runs.length ? [40, 60, 40] : 30); } catch { /* */ } } }
        else if (n > 0) n--; else if (d > 0) { d--; n = runs[d][1] - 1; }
        const all = { ...(p.rowBlk || {}) }; if (d || n) all[key] = { d, n }; else delete all[key];
        await save('projects', { ...p, rowBlk: all }); fbFill(readerProject(follow.rid, follow.pid)); if (+el.dataset.d > 0) autoT();
      },
      fmtoggle: async () => { await setPref('wfMini', !prefs().wfMini); fmFill(recipe(follow.rid)); },
      fmflip: async () => { await setPref('filFlip', !prefs().filFlip); fmFill(recipe(follow.rid)); },
      fmbig: async () => { await setPref('wfMiniBig', !prefs().wfMiniBig); fmFill(recipe(follow.rid)); },
      rcopen: el => { const row = el.closest('.frow'); if (!row) return; if (!row.classList.contains('cur')) { toast(tr('Para mudar, vá até essa carreira')); return; } row.dataset.rco = '1'; rcFillAll(readerProject(follow.rid, follow.pid)); },
      rcunit: el => { const row = el.closest('.frow'), i = rcIdx(el), u = el.dataset.u; if (row && !i) row.dataset.rcu = u; rcPut(el, (c, rw) => rcAt({ ...c, u: c.u || rw.dataset.rcu }, i, o => ({ ...o, u }))); },
      rcstep: el => { if (+el.dataset.d > 0) autoT(); if (prefs().vibrate) navigator.vibrate?.(12); const i = rcIdx(el); rcPut(el, (c, rw) => rcAt({ ...c, u: c.u || rw.dataset.rcu }, i, o => ({ ...o, n: Math.max(0, (o.n || 0) + +el.dataset.d) }))); },
      rcset: el => {
        const cur = +el.textContent || 0, i = rcIdx(el);
        const u = rcU(el.closest('.rcone')?.querySelector('.rcunit [aria-pressed=true]')?.dataset.u);
        openDlg(`<form class="dform"><h2>${RCU[u][0]} ${esc(tr(RCU[u][1]))}</h2><label class="f">${esc(tr('Digite o número'))}<input name="v" type="number" inputmode="numeric" min="0" step="1" value="${cur}"></label>
          <div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button class="btn primary">${esc(tr('Salvar'))}</button></div></form>`,
          async fd => { const v = Math.max(0, Math.round(+fd.get('v') || 0)); await rcPut(el, (c, rw) => rcAt({ ...c, u: c.u || rw.dataset.rcu }, i, o => ({ ...o, n: v }))); });
        setTimeout(() => { const i = document.querySelector('#dlg [name=v]'); i?.focus(); i?.select(); }, 60);
      },
      // observação da carreira: ao salvar, escolhe se fica só neste projeto ou na receita
      rnote: el => {
        const r = recipe(follow?.rid), p = r && readerProject(r.id, follow.pid), row = el.closest('.frow'); if (!r || !row) return;
        const key = rcKey(row), w0 = el.dataset.w || (p?.rowNote?.[key] ? 'p' : r.rowNote?.[key] ? 'r' : ''), cur = (w0 === 'r' ? r.rowNote?.[key]?.t : p?.rowNote?.[key]?.t) || '';
        const lab = row.querySelector('.rlt')?.textContent || row.querySelector('.rnum')?.textContent || '';
        openDlg(`<form class="dform"><h2>📝 ${esc(tr('Observação'))} <span translate="no">${esc(lab)}</span></h2><label class="f">${esc(tr('Observação ou modificação'))}<textarea name="t" rows="4" placeholder="${esc(tr('Ex.: fiz 2 pontos a mais; troquei pad por pa'))}">${esc(cur)}</textarea></label>
          <div class="actions end">${cur ? `<button type="button" class="btn ghost" id="rnDel">${esc(tr('Apagar'))}</button>` : `<button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button>`}<button type="button" class="btn${w0 === 'r' ? '' : ' primary'}" data-w="p"${p ? '' : ' disabled'}>${esc(tr('Só neste projeto'))}</button><button type="button" class="btn${w0 === 'r' ? ' primary' : ''}" data-w="r">${esc(tr('Na receita'))}</button></div></form>`);
        const dl = document.getElementById('dlg');
        for (const b of dl.querySelectorAll('.actions [data-w]')) b.onclick = async () => { const t = String(dl.querySelector('[name=t]')?.value || '').trim(); dl.close(); await rnSave(r.id, key, lab, b.dataset.w, t, w0); };
        const d = document.getElementById('rnDel'); if (d) d.onclick = async () => { dl.close(); await rnSave(r.id, key, lab, w0, '', w0); };
        setTimeout(() => { const t = document.querySelector('#dlg [name=t]'); t?.focus(); }, 60);
      },
      // mais um contador na mesma carreira (no filé: abertos e fechados)
      rcmore: el => rcPut(el, (c, rw) => { const u = rcU(c.u || rw.dataset.rcu), x = c.x || [], used = [u, ...x.map(o => o.u)], nu = u === 'a' && !used.includes('f') ? 'f' : u === 'f' && !used.includes('a') ? 'a' : 'p'; return { ...c, n: c.n || 0, u, x: [...x, { n: 0, u: nu }], s: 0 }; }),
      rcmin: el => { const i = rcIdx(el); rcPut(el, (c, rw) => { if (!i) return { ...c, n: c.n || 0, u: c.u || rw.dataset.rcu, m: !c.m }; const x = [...(c.x || [])]; x[i - 1] = { ...x[i - 1], m: !x[i - 1]?.m }; return { ...c, x }; }); },
      rcdel: el => { const i = rcIdx(el); if (i) rcPut(el, c => ({ ...c, x: (c.x || []).filter((_, k) => k !== i - 1), s: 0 })); },
      rcsave: el => { const row = el.closest('.frow'); if (row) delete row.dataset.rco; rcPut(el, c => (c.n || c.x?.some(o => o.n) ? { ...c, s: 1 } : null)).then(() => toast(tr('Número guardado nesta carreira'))); },
      rcclear: el => { const row = el.closest('.frow'); if (row) delete row.dataset.rco; rcPut(el, () => null); },
      woplan: async el => {
        const r = recipe(follow?.rid), p = r && readerProject(r.id, follow.pid), key = el.closest('.wopen')?.dataset.key; if (!p || !key) return;
        const fore = +el.dataset.f || 0, cyc = el.dataset.u === 'r', info = { ...(p.openInfo?.[key] || {}) };
        const word = tr(cyc ? 'repetições' : 'carreiras');
        openDlg(`<form class="dform"><h2>✎ ${esc(tr('Quantas'))} ${esc(word)}?</h2>
          <p class="hint">${fore ? `${esc(tr('Previsão pelas medidas'))}: <b>${fore} ${esc(word)}</b>. ` : ''}${esc(tr('Mude se você quiser fazer mais ou menos; os quadradinhos acompanham.'))}</p>
          <label class="f">${esc(word[0].toUpperCase() + word.slice(1))}<input name="t" type="number" inputmode="numeric" min="1" max="160" value="${+el.dataset.t || ''}" required></label>
          <div class="actions end">${info.plan && fore ? `<button type="button" class="btn ghost" id="woauto">${esc(tr('Usar a previsão'))} (${fore})</button>` : ''}<button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button class="btn primary">${esc(tr('Salvar'))}</button></div></form>`,
          async fd => { const t = Math.max(1, Math.min(160, Math.round(+fd.get('t') || 0))); const p2 = readerProject(r.id, follow.pid); await save('projects', { ...p2, openInfo: { ...(p2.openInfo || {}), [key]: { ...(p2.openInfo?.[key] || {}), plan: t } } }); openFillAll(r, readerProject(r.id, follow.pid)); });
        const au = document.getElementById('woauto');
        if (au) au.onclick = async () => { const p2 = readerProject(r.id, follow.pid), inf = { ...(p2.openInfo?.[key] || {}) }; delete inf.plan; await save('projects', { ...p2, openInfo: { ...(p2.openInfo || {}), [key]: inf } }); document.getElementById('dlg').close(); openFillAll(r, readerProject(r.id, follow.pid)); };
        setTimeout(() => { const i = document.querySelector('#dlg [name=t]'); i?.focus(); i?.select(); }, 60);
      },
      womeas: async el => {
        const r = recipe(follow?.rid), p = r && readerProject(r.id, follow.pid), s = r && stepsOf(r)[curPos()];
        const row = el.closest('.frow'), key = row?.querySelector('.wopen')?.dataset.key || el.closest('.wodlg')?.dataset.key || s?.open; if (!p || !key) return;
        const log = [...logOf(p, key)];
        const saveInfo = async inf => { const p2 = readerProject(r.id, follow.pid); await save('projects', { ...p2, openInfo: { ...(p2.openInfo || {}), [key]: inf } }); openFillAll(r, readerProject(r.id, follow.pid)); };
        const info = { ...(p.openInfo?.[key] || {}) }, meas = [...(info.meas || [])], num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; }, inp = v => v ? String(v).replace('.', ',') : '';
        // medida anotada antes: editar (vazio apaga)
        if (el.dataset.m != null) {
          const j = +el.dataset.m;
          openDlg(`<form class="dform"><h2>${esc(tr('Medida da peça'))}</h2><label class="f">${esc(tr('Medida da peça (cm)'))}<input name="v" inputmode="decimal" value="${esc(inp(meas[j]?.v))}"></label>
            <div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button class="btn primary">${esc(tr('Salvar'))}</button></div></form>`,
            async fd => { const v = num(fd.get('v')); if (v) meas[j] = { ...meas[j], v }; else meas.splice(j, 1); await saveInfo({ ...info, meas }); });
          return;
        }
        if (el.dataset.k == null) {
          const row2 = row || $('.frow.cur[data-open]'), cy = row2 && cycOf(row2), w = row2?.dataset.word || '', goal0 = +info.goal || +row2?.dataset.goal || 0;
          const repLabel = cy ? `${tr('Quanto mede uma repetição')} (${WR.lab(w, cy.f)}–${WR.lab(w, cy.f + cy.L - 1)}), cm` : `${tr('Quanto mede uma carreira')}, cm`;
          openDlg(`<form class="dform"><h2>📏 ${esc(tr('Anotar medida'))}</h2><p class="hint">${esc(tr('Tudo opcional: preencha só o que quiser.'))}</p>
            <label class="f">${esc(tr('Medida da peça agora (cm)'))}<input name="now" inputmode="decimal" placeholder="${esc(tr('Ex.: 32'))}"></label>
            <label class="f">${esc(repLabel)}<input name="rep" inputmode="decimal" value="${esc(inp(info.rep))}" placeholder="${esc(tr('Ex.: 4'))}"></label>
            <label class="f">${esc(tr('Meta (cm)'))}<input name="goal" inputmode="decimal" value="${esc(inp(goal0))}"></label>
            <div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button class="btn primary">${esc(tr('Salvar'))}</button></div></form>`,
            async fd => { const v = num(fd.get('now')); if (v) meas.push({ i: log.length, v }); await saveInfo({ ...info, meas, rep: num(fd.get('rep')), goal: num(fd.get('goal')) }); toast(tr('Medida anotada')); });
          return;
        }
        const k = +el.dataset.k; if (!log[k]) return;
        openDlg(`<form class="dform"><h2>${esc(tr('Anotar medida'))}</h2><label class="f">${esc(tr('Medida ou nota'))}<input name="n" value="${esc(log[k].n || '')}" placeholder="32 cm" autofocus></label>
          <div class="actions end"><button type="button" class="btn ghost" data-close>${esc(tr('Cancelar'))}</button><button class="btn primary">${esc(tr('Salvar'))}</button></div></form>`,
          async fd => { log[k] = { ...log[k], n: String(fd.get('n') || '').trim() }; await save('projects', { ...p, openLog: { ...(p.openLog || {}), [key]: log } }); openFillAll(r, readerProject(r.id, follow.pid)); });
      },
      wgo: async (el, e) => {
        const a = e?.target?.closest?.('a'); if (a) { window.open(a.href, '_blank', 'noopener'); return; }
        if (e?.target?.closest?.('.wopen')) return; // dentro do trecho "até a medida": os campos e botões são dele
        const r = recipe(follow?.rid), p = r && readerProject(r.id, follow.pid), PV = partView(r, p);
        const gs = +el.dataset.g, G = PV.G?.find(g => g.gs === gs), gc = PV.gcur ? PV.gcur(gs).v : curPos();
        const ps = +el.dataset.ps, L = +el.dataset.l, m = +el.dataset.m || 1;
        // número da carreira em que você está = "terminei esta carreira" (igual ao +)
        if (e?.target?.closest?.('.rnum') && el.classList.contains('cur')) return setPos(curPos() + 1);
        // na parte repetida, fica na volta em que você está nela
        const c = m > 1 && gc >= ps && gc < ps + L * m ? Math.floor((gc - ps) / L) : 0;
        setPos(+el.dataset.i + c * L, G?.key);
      },
      // bolinha de uma faixa (C6-10): vazia marca até ela; marcada desmarca dela em diante (na volta atual da parte)
      wrdot: el => {
        autoT();
        const row = el.closest('.frow'); if (!row) return;
        const r = recipe(follow?.rid), p = r && readerProject(r.id, follow.pid), PV = partView(r, p), gs = +row.dataset.g, key = PV.G?.find(g => g.gs === gs)?.key;
        const d = { ps: +row.dataset.ps, L: +row.dataset.l, m: +row.dataset.m || 1, rel: +row.dataset.rel || 0, n: +row.dataset.n || 1 }, cur = PV.gcur ? PV.gcur(gs).v : curPos(), k = +el.dataset.k;
        const st = WR.rstate(cur, d), c = st.c || 0, base = d.ps + c * d.L + d.rel;
        const done = st.s === 'done' ? d.n : st.s === 'cur' ? cur - base : 0;
        setPos(k < done ? base + k : base + k + 1, key);
      },
      // bolinha da parte repetida: tocar numa vazia marca até ela; tocar numa marcada desmarca dela em diante
      wdot: el => {
        const h = el.closest('.wpart[data-ps]'); if (!h) return;
        const r = recipe(follow?.rid), p = r && readerProject(r.id, follow.pid), PV = partView(r, p), gs = +h.dataset.g, key = PV.G?.find(g => g.gs === gs)?.key;
        const ps = +h.dataset.ps, L = +h.dataset.l, m = +h.dataset.m, k = +el.dataset.k, cur = PV.gcur ? PV.gcur(gs).v : curPos();
        const done = cur >= ps + L * m ? m : cur >= ps ? Math.floor((cur - ps) / L) : 0;
        setPos(k < done ? ps + k * L : ps + (k + 1) * L, key);
      },
      wfs: async el => { const v = Math.max(0.8, Math.min(2, Math.round(((prefs().wfs || 1) + 0.15 * el.dataset.d) * 100) / 100)); await setPref('wfs', v); $('.wfollow')?.style.setProperty('--wfs', v); },
      wtest: el => testForm(el.dataset.id),
      wruler: async el => { const on = !prefs().wfRuler; await setPref('wfRuler', on); el.setAttribute('aria-pressed', on); rulerShow(); },
      wtestdel: async el => {
        if (!await ask('Apagar esta anotação do diário?', 'Apagar')) return;
        const r = recipe(el.dataset.id); if (!r) return;
        await save('recipes', { ...r, tests: (r.tests || []).filter(t => t.id !== el.dataset.t) }); render();
      },
    },
  };
}
