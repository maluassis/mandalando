// Retrospectiva: "meu ano no crochê" — números do ano e mosaico dos projetos finalizados, numa imagem pronta para postar.
import * as WR from './wrender.js';

export function open(api) {
  const { S, esc, openDlg, toast, prefs, $, $$, tr, LOCALE } = api;
  const yearOf = p => (p.endDate || p.startDate || '').slice(0, 4);
  const done = S.projects.filter(p => p.status === 'finalizado' && yearOf(p));
  const years = [...new Set([...done.map(yearOf), ...S.sessions.map(s => (s.date || '').slice(0, 4)).filter(Boolean)])].sort().reverse();
  if (!years.length) return toast('Finalize um projeto para ver a retrospectiva');
  const st = { y: years[0], brand: true };
  const B = prefs().brand || {}, hasB = !!(B.name || B.logo);
  openDlg(`<div class="dform postimg"><h2>Meu ano no crochê</h2>
    <div class="chips wrap" id="ry">${years.map(y => `<button type="button" class="chip" data-v="${y}" aria-pressed="${y === st.y}">${y}</button>`).join('')}</div>
    <div id="rstats" class="rstats"></div>
    <div class="pipv"><img id="pi-img" alt=""><span class="hint" id="pi-wait">Montando…</span></div>
    ${hasB ? `<label class="ck"><input type="checkbox" id="pi-brand" checked> Minha marca <small translate="no">(${esc(B.name || '')})</small></label>` : ''}
    <div class="actions end"><button type="button" class="btn ghost" data-close>Fechar</button><a class="btn" id="pi-save" download>Salvar no celular</a><button type="button" class="btn primary" id="pi-share">Compartilhar</button></div></div>`);
  const dlg = document.getElementById('dlg');
  let url = null, file = null, busy = 0;
  const stats = y => {
    const ps = done.filter(p => yearOf(p) === y).sort((a, b) => (a.endDate || a.startDate || '').localeCompare(b.endDate || b.startDate || ''));
    const min = S.sessions.filter(s => (s.date || '').startsWith(y)).reduce((t, s) => t + (+s.minutes || 0), 0);
    const photos = S.photos.filter(f => (f.date || '').startsWith(y)).length;
    const byM = {}; for (const p of ps) { const m = (p.endDate || p.startDate || '').slice(5, 7); if (m) byM[m] = (byM[m] || 0) + 1; }
    const best = Object.entries(byM).sort((a, b) => b[1] - a[1])[0];
    const mName = m => new Date(2000, +m - 1, 1).toLocaleDateString(LOCALE || 'pt-BR', { month: 'long' });
    const covers = ps.map(p => { const fs = S.photos.filter(f => f.projectId === p.id && f.blob); return (fs.find(f => f.final) || fs[0])?.blob; }).filter(Boolean);
    return { ps, min, photos, best: best && best[1] > 1 ? [mName(best[0]), best[1]] : null, covers };
  };
  const redraw = async () => {
    const my = ++busy, s = stats(st.y); $('#pi-wait').hidden = false;
    const h = Math.floor(s.min / 60);
    $('#rstats').innerHTML = `<div><b>${s.ps.length}</b><span>${s.ps.length === 1 ? 'projeto finalizado' : 'projetos finalizados'}</span></div>${s.min ? `<div><b>${h ? h + ' h' : s.min + ' min'}</b><span>de crochê</span></div>` : ''}<div><b>${s.photos}</b><span>fotos</span></div>${s.best ? `<p class="hint">Mês mais produtivo: <b>${esc(s.best[0])}</b> (${s.best[1]})</p>` : ''}`;
    const blob = await draw(st, s, B, tr);
    if (my !== busy) return;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob); file = new File([blob], `meu-ano-no-croche-${st.y}.jpg`, { type: 'image/jpeg' });
    $('#pi-img').src = url; $('#pi-wait').hidden = true; const a = $('#pi-save'); a.href = url; a.download = file.name;
  };
  $('#ry').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; st.y = b.dataset.v; for (const c of $$('#ry .chip')) c.setAttribute('aria-pressed', c === b); redraw(); };
  const cb = $('#pi-brand'); if (cb) cb.onchange = () => { st.brand = cb.checked; redraw(); }; else st.brand = false;
  $('#pi-share').onclick = async () => {
    if (!file) return;
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: `${tr('Meu ano no crochê')} ${st.y}` }); } catch { } }
    else { $('#pi-save').click(); toast('Imagem salva. Abra o Instagram e escolha da galeria.'); }
  };
  setTimeout(() => dlg.addEventListener('close', () => { if (url) URL.revokeObjectURL(url); }, { once: true }), 0);
  redraw();
}

async function draw(st, s, B, tr) {
  const W = 1080, H = 1350, TITLE = '"Playfair Display", Georgia, serif';
  WR.loadFont('titulo');
  const lk = document.getElementById('wf-titulo');
  if (lk && !lk.sheet) await Promise.race([new Promise(ok => { lk.addEventListener('load', ok, { once: true }); lk.addEventListener('error', ok, { once: true }); }), new Promise(ok => setTimeout(ok, 3000))]);
  await Promise.race([document.fonts.load(`700 80px ${TITLE}`), new Promise(ok => setTimeout(ok, 3000))]).catch(() => { });
  const probe = document.createElement('i'); probe.style.color = 'var(--link)'; document.body.append(probe);
  const acc = getComputedStyle(probe).color || '#c2185b'; probe.remove();
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#fbf8f4'; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  // flor + título
  const fl = (x, y, r) => { g.save(); g.fillStyle = acc; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; g.beginPath(); g.ellipse(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .42, r * .26, a, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#fbf8f4'; g.beginPath(); g.arc(x, y, r * .2, 0, Math.PI * 2); g.fill(); g.restore(); };
  g.strokeStyle = acc; g.globalAlpha = .45; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2 - 230, 90); g.lineTo(W / 2 - 42, 90); g.moveTo(W / 2 + 42, 90); g.lineTo(W / 2 + 230, 90); g.stroke(); g.globalAlpha = 1; fl(W / 2, 90, 26);
  g.fillStyle = acc; g.font = '700 30px system-ui, sans-serif'; g.letterSpacing = '8px';
  g.fillText(tr('MEU ANO NO CROCHÊ'), W / 2, 170); g.letterSpacing = '0px';
  g.fillStyle = '#2a2230'; g.font = `700 150px ${TITLE}`; g.fillText(st.y, W / 2, 320);
  // números
  // sem tempo registrado (ex.: projetos importados), o número de horas sai
  const h = Math.floor(s.min / 60), nums = [[String(s.ps.length), s.ps.length === 1 ? tr('projeto') : tr('projetos')], s.min ? [h ? `${h} h` : `${s.min} min`, tr('de crochê')] : null, [String(s.photos), tr('fotos')]].filter(Boolean);
  const step = W / (nums.length + 1);
  nums.forEach(([n, l], i) => { const x = nums.length === 3 ? 180 + i * 360 : step * (i + 1); g.fillStyle = '#2a2230'; g.font = `700 64px ${TITLE}`; g.fillText(n, x, 430); g.fillStyle = '#6a5f70'; g.font = '30px system-ui, sans-serif'; g.fillText(l, x, 475); });
  // mosaico
  const n = Math.min(s.covers.length, s.covers.length > 9 ? 12 : 9), cols = n > 9 ? 4 : n > 4 ? 3 : n > 1 ? 2 : 1;
  const top = 530, bottom = H - (st.brand && (B.name || B.logo) ? 120 : 60), area = Math.min(W - 120, bottom - top);
  if (n) {
    const rows = Math.ceil(n / cols), gap = 12, cell = Math.min((W - 120 - gap * (cols - 1)) / cols, (bottom - top - gap * (rows - 1)) / rows);
    const x0 = (W - (cell * cols + gap * (cols - 1))) / 2;
    for (let k = 0; k < n; k++) {
      const img = await createImageBitmap(s.covers[k]).catch(() => null); if (!img) continue;
      const x = x0 + (k % cols) * (cell + gap), y = top + Math.floor(k / cols) * (cell + gap), q = Math.min(img.width, img.height);
      g.save(); g.beginPath(); g.roundRect(x, y, cell, cell, 18); g.clip(); g.drawImage(img, (img.width - q) / 2, (img.height - q) / 2, q, q, x, y, cell, cell); g.restore();
    }
  } else { g.fillStyle = '#6a5f70'; g.font = 'italic 36px Georgia, serif'; g.fillText(tr('Nenhum projeto finalizado neste ano'), W / 2, top + area / 2); }
  // marca
  if (st.brand && (B.name || B.logo)) {
    const logo = B.logo ? await new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = B.logo; }) : null;
    g.font = '600 30px system-ui, sans-serif'; const tw = g.measureText(B.name || '').width, lh = 46, lw = logo ? lh * logo.width / logo.height : 0, gap = logo && B.name ? 14 : 0;
    let x = (W - lw - gap - tw) / 2; const y = H - 62;
    if (logo) { g.drawImage(logo, x, y - lh / 2, lw, lh); x += lw + gap; }
    g.fillStyle = acc; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(B.name || '', x, y);
  }
  return await new Promise(ok => c.toBlob(ok, 'image/jpeg', .92));
}
