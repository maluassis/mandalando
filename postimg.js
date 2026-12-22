// Imagem pronta para postar (Instagram etc.) a partir das fotos de um projeto: desenhada num canvas, no próprio aparelho.
import * as WR from './wrender.js';

const SIZES = { feed: [1080, 1350, 'Feed 4:5'], quad: [1080, 1080, 'Quadrado'], story: [1080, 1920, 'Stories'] };
const STYLES = { moldura: 'Moldura', inteira: 'Foto inteira' };

export function open(api, pid) {
  const { S, esc, openDlg, toast, prefs, $, $$, tr } = api;
  const p = S.projects.find(x => x.id === pid); if (!p) return;
  const photos = S.photos.filter(f => f.projectId === pid && f.blob).sort((a, b) => (b.final - a.final) || (b.createdAt - a.createdAt));
  if (!photos.length) return toast('Adicione uma foto ao projeto primeiro');
  const B = prefs().brand || {}, hasB = !!(B.name || B.logo);
  const st = { ph: photos[0].id, size: 'feed', style: 'moldura', brand: hasB, title: p.name || '', sub: B.sign ? `${tr('Feito à mão por')} ${B.sign}` : '' };
  const urls = photos.map(f => URL.createObjectURL(f.blob));
  const chips = (key, map) => `<div class="chips wrap" data-k="${key}">${Object.entries(map).map(([k, v]) => `<button type="button" class="chip" data-v="${k}" aria-pressed="${st[key] === k}">${esc(Array.isArray(v) ? v[2] : v)}</button>`).join('')}</div>`;
  openDlg(`<div class="dform postimg"><h2>Imagem para postar</h2>
    <div class="pipv"><img id="pi-img" alt=""><span class="hint" id="pi-wait">Montando…</span></div>
    ${photos.length > 1 ? `<div class="f"><b>Foto</b><div class="piphs">${photos.map((f, i) => `<button type="button" class="piph" data-id="${f.id}" aria-pressed="${f.id === st.ph}"><img src="${urls[i]}" alt=""></button>`).join('')}</div></div>` : ''}
    <div class="f"><b>Formato</b>${chips('size', SIZES)}</div>
    <div class="f"><b>Estilo</b>${chips('style', STYLES)}</div>
    <label class="f">Título<input id="pi-title" value="${esc(st.title)}" translate="no"></label>
    <label class="f">Linha de baixo<input id="pi-sub" value="${esc(st.sub)}" placeholder="Ex.: Receita em breve" translate="no"></label>
    ${hasB ? `<label class="ck"><input type="checkbox" id="pi-brand" checked> Minha marca <small translate="no">(${esc(B.name || '')})</small></label>` : '<p class="hint">Crie sua marca em Ajustes → Você para o logo aparecer na imagem.</p>'}
    <div class="actions end"><button type="button" class="btn ghost" data-close>Fechar</button><a class="btn" id="pi-save" download>Salvar no celular</a><button type="button" class="btn primary" id="pi-share">Compartilhar</button></div></div>`);
  const dlg = document.getElementById('dlg');
  let file = null, url = null, busy = 0;
  const redraw = async () => {
    const my = ++busy; $('#pi-wait').hidden = false;
    const blob = await draw(st, photos.find(f => f.id === st.ph).blob, B);
    if (my !== busy) return;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    const name = (st.title || 'projeto').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'projeto';
    file = new File([blob], `${name}.jpg`, { type: 'image/jpeg' });
    $('#pi-img').src = url; $('#pi-wait').hidden = true;
    const a = $('#pi-save'); a.href = url; a.download = file.name;
  };
  for (const g of $$('.postimg .chips')) g.onclick = e => { const b = e.target.closest('.chip'); if (!b) return; st[g.dataset.k] = b.dataset.v; for (const c of g.children) c.setAttribute('aria-pressed', c === b); redraw(); };
  for (const b of $$('.piph')) b.onclick = () => { st.ph = b.dataset.id; for (const c of $$('.piph')) c.setAttribute('aria-pressed', c === b); redraw(); };
  let tm; const typed = () => { clearTimeout(tm); tm = setTimeout(redraw, 350); };
  $('#pi-title').oninput = e => { st.title = e.target.value; typed(); };
  $('#pi-sub').oninput = e => { st.sub = e.target.value; typed(); };
  const cb = $('#pi-brand'); if (cb) cb.onchange = () => { st.brand = cb.checked; redraw(); };
  $('#pi-share').onclick = async () => {
    if (!file) return;
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: st.title }); } catch { } }
    else { $('#pi-save').click(); toast('Imagem salva. Abra o Instagram e escolha da galeria.'); }
  };
  setTimeout(() => dlg.addEventListener('close', () => { urls.forEach(u => URL.revokeObjectURL(u)); if (url) URL.revokeObjectURL(url); }, { once: true }), 0);
  redraw();
}

/* ---------- desenho ---------- */
async function draw(st, photoBlob, B) {
  const [W, H] = SIZES[st.size];
  WR.loadFont('titulo');
  // espera a fonte do título (a folha de estilo chega antes da fonte); sem internet, segue com Georgia
  const lk = document.getElementById('wf-titulo');
  if (lk && !lk.sheet) await Promise.race([new Promise(ok => { lk.addEventListener('load', ok, { once: true }); lk.addEventListener('error', ok, { once: true }); }), new Promise(ok => setTimeout(ok, 3000))]);
  await Promise.race([document.fonts.load('700 80px "Playfair Display"'), new Promise(ok => setTimeout(ok, 3000))]).catch(() => { });
  const img = await createImageBitmap(photoBlob);
  const logo = st.brand && B.logo ? await new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = B.logo; }) : null;
  // cor de destaque do tema, já resolvida (as variáveis podem vir como var(...))
  const probe = document.createElement('i'); probe.style.color = 'var(--link)'; document.body.append(probe);
  const acc = getComputedStyle(probe).color || '#c2185b'; probe.remove();
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const TITLE = '"Playfair Display", Georgia, "Times New Roman", serif';
  const cover = (x, y, w, h) => { const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k; g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h); };
  // quebra o título em até 2 linhas, diminuindo a letra até caber
  const fit = (text, maxW, size, min) => {
    for (let s = size; s >= min; s -= 4) {
      g.font = `700 ${s}px ${TITLE}`;
      const words = text.split(/\s+/), lines = [''];
      for (const w of words) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width <= maxW || !lines[lines.length - 1]) lines[lines.length - 1] = t; else lines.push(w); }
      if (lines.length <= 2 && lines.every(l => g.measureText(l).width <= maxW)) return { lines, s };
    }
    g.font = `700 ${min}px ${TITLE}`; return { lines: [text], s: min };
  };
  const brandRow = (x, y, color, align = 'left', h = 52) => {
    if (!st.brand || !(B.name || logo)) return;
    g.font = `600 ${Math.round(h * .62)}px system-ui, sans-serif`; g.fillStyle = color; g.textBaseline = 'middle';
    const name = B.name || '', lw = logo ? h * logo.width / logo.height : 0, tw = g.measureText(name).width, gap = logo && name ? 16 : 0;
    let x0 = align === 'center' ? x - (lw + gap + tw) / 2 : x;
    if (logo) { g.drawImage(logo, x0, y - h / 2, lw, h); x0 += lw + gap; }
    g.textAlign = 'left'; g.fillText(name, x0, y);
  };
  const flower = (x, y, r) => { g.save(); g.fillStyle = acc; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.beginPath(); g.ellipse(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .42, r * .26, a, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#fbf8f4'; g.beginPath(); g.arc(x, y, r * .2, 0, Math.PI * 2); g.fill(); g.restore(); };
  if (st.style === 'moldura') {
    g.fillStyle = '#fbf8f4'; g.fillRect(0, 0, W, H);
    const pad = 70, pw = W - pad * 2, py = st.size === 'story' ? 150 : pad;
    const t = fit(st.title || '', W - 160, st.size === 'quad' ? 72 : 84, 44);
    const hasBrand = st.brand && (B.name || logo);
    // altura do texto embaixo; a foto ocupa o resto
    const block = 56 + 24 + t.lines.length * t.s * 1.12 + (st.sub ? 58 : 0) + (hasBrand ? 92 : 0) + (st.size === 'story' ? 150 : 56);
    const ph = H - py - block;
    g.save(); g.beginPath(); g.roundRect(pad, py, pw, ph, 36); g.clip(); cover(pad, py, pw, ph); g.restore();
    let y = py + ph + 56;
    g.strokeStyle = acc; g.globalAlpha = .45; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2 - 230, y); g.lineTo(W / 2 - 42, y); g.moveTo(W / 2 + 42, y); g.lineTo(W / 2 + 230, y); g.stroke(); g.globalAlpha = 1;
    flower(W / 2, y, 26);
    y += 24 + t.s * .9;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#2a2230';
    for (const l of t.lines) { g.font = `700 ${t.s}px ${TITLE}`; g.fillText(l, W / 2, y); y += t.s * 1.12; }
    y -= t.s * .12;
    if (st.sub) { g.fillStyle = '#6a5f70'; g.font = `italic 38px Georgia, serif`; g.fillText(st.sub, W / 2, y + 44, W - 160); y += 58; }
    if (hasBrand) brandRow(W / 2, y + 50, acc, 'center', 46);
  } else {
    cover(0, 0, W, H);
    const gr = g.createLinearGradient(0, H * .45, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.78)');
    g.fillStyle = gr; g.fillRect(0, H * .45, W, H * .55);
    const top = g.createLinearGradient(0, 0, 0, 220); top.addColorStop(0, 'rgba(0,0,0,.45)'); top.addColorStop(1, 'rgba(0,0,0,0)');
    if (st.brand) { g.fillStyle = top; g.fillRect(0, 0, W, 220); }
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 18;
    brandRow(70, st.size === 'story' ? 170 : 90, '#fff', 'left', 56);
    const t = fit(st.title || '', W - 140, 100, 56);
    let y = H - (st.size === 'story' ? 260 : 110) - (st.sub ? 60 : 0) - (t.lines.length - 1) * t.s * 1.08;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
    for (const l of t.lines) { g.font = `700 ${t.s}px ${TITLE}`; g.fillText(l, 70, y); y += t.s * 1.08; }
    if (st.sub) { g.font = `italic 40px Georgia, serif`; g.fillStyle = 'rgba(255,255,255,.92)'; g.fillText(st.sub, 70, y + 6, W - 140); }
    g.shadowBlur = 0;
  }
  return await new Promise(ok => c.toBlob(ok, 'image/jpeg', .92));
}
