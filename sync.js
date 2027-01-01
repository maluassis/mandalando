// Sincronização com o OneDrive: o app guarda cada projeto e cada inspiração como nota Markdown
// dentro do cofre do Obsidian, e lê de volta o que for editado lá (ou em outro aparelho).
import { projectToMd, projectFromMd, inspToMd, inspFromMd, recipeToMd, recipeFromMd, recipeParts, pdfKey, markCroche, fileName, fmtEdited } from './md.js';

export const MS_CLIENT_ID = '912ce7ca-0fa4-4772-a9f1-417599893f12';
const AUTH = 'https://login.microsoftonline.com/consumers/oauth2/v2.0';
const GRAPH = 'https://graph.microsoft.com/v1.0';
const SCOPES = 'Files.ReadWrite offline_access';
export const SYNC_DEFAULTS = { vault: '', folder: 'Projetos/Crochê', daily: 'Daily Notes', markDaily: true };

const sleep = ms => new Promise(r => setTimeout(r, ms));
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = n => b64url(crypto.getRandomValues(new Uint8Array(n)));
const enc = s => new TextEncoder().encode(s);
const drivePath = p => '/me/drive/root:/' + p.split('/').filter(Boolean).map(encodeURIComponent).join('/') + ':';
class NeedLogin extends Error { constructor() { super('É preciso entrar de novo na conta Microsoft'); this.needLogin = true; } }

export function createSync(api) {
  const { S } = api;
  const cfg = () => ({ ...SYNC_DEFAULTS, ...(S.meta.synccfg || {}) });
  const auth = () => S.meta.msauth || null;
  const map = () => (S.meta.syncmap ??= { id: 'syncmap', items: {} }).items;
  const root = () => `${cfg().vault}/${cfg().folder}`;
  const vpathOf = dpath => dpath.slice(cfg().vault.length + 1); // caminho dentro do cofre
  const dpathOf = vpath => `${cfg().vault}/${vpath}`;
  const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');

  const state = { running: false, again: false, status: '', error: '', last: 0, timer: null };
  const configured = () => !!MS_CLIENT_ID;
  const connected = () => !!auth()?.refresh;
  const needsLogin = () => connected() && !!auth().needsLogin;
  const saveAuth = a => api.setMeta('msauth', a);
  const saveMap = () => api.setMeta('syncmap', { items: map() });
  const setStatus = (status, error = '') => { state.status = status; state.error = error; const el = document.getElementById('syncstatus'); if (el) el.textContent = statusText(); pillPaint(); };
  // sinalzinho discreto (na tela inicial): mostra que sincronizou sozinho; tocar sincroniza na hora
  const pillText = () => {
    if (state.status === 'run') return ['run', '⟳ Sincronizando…'];
    if (state.error) return ['err', '⚠ Não sincronizou · toque para tentar'];
    const t = state.last || S.meta.synclast?.at; if (!t) return ['', '☁ Sincronizar'];
    const m = Math.floor((Date.now() - t) / 60000);
    return ['ok', '✓ Sincronizado ' + (m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 24 * 60 ? 'às ' + new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'em ' + new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }))];
  };
  const pill = () => { if (!configured() || !connected() || needsLogin()) return ''; const [k, t] = pillText(); return `<button type="button" class="syncpill ${k}" data-act="sync-now" aria-label="Sincronizar agora">${t}</button>`; };
  function pillPaint() { const [k, t] = pillText(); for (const el of document.querySelectorAll('.syncpill')) { el.className = 'syncpill ' + k; el.textContent = t; } }
  setInterval(pillPaint, 30e3);
  const statusText = () => {
    if (needsLogin()) return 'Sincronização pausada: entre de novo na conta Microsoft.';
    if (state.status === 'run') return 'Sincronizando…';
    if (state.error) return 'Não consegui sincronizar: ' + state.error;
    const t = state.last || S.meta.synclast?.at;
    return t ? `Sincronizado ${new Date(t).toLocaleString(document.documentElement.lang || 'pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Ainda não sincronizado.';
  };

  /* ---------- entrar na conta (OAuth com PKCE, sem servidor) ---------- */
  async function login(silent = false) {
    const verifier = rand(48);
    const challenge = b64url(await crypto.subtle.digest('SHA-256', enc(verifier)));
    const st = rand(16);
    localStorage.setItem('ms_pkce', JSON.stringify({ verifier, state: st, ret: location.hash || '#ajustes', silent }));
    const q = new URLSearchParams({ client_id: MS_CLIENT_ID, response_type: 'code', redirect_uri: redirectUri(), scope: SCOPES, code_challenge: challenge, code_challenge_method: 'S256', state: st, response_mode: 'query' });
    if (silent) q.set('prompt', 'none');
    if (auth()?.hint) q.set('login_hint', auth().hint);
    location.assign(`${AUTH}/authorize?${q}`);
  }
  async function tokenReq(params) {
    const r = await fetch(`${AUTH}/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: MS_CLIENT_ID, scope: SCOPES, ...params }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error_description?.split('\r\n')[0] || j.error || `erro ${r.status}`); e.code = j.error; throw e; }
    return j;
  }
  const storeTokens = async (j, extra = {}) => saveAuth({ ...(auth() || {}), ...extra, access: j.access_token, refresh: j.refresh_token || auth()?.refresh, exp: Date.now() + ((j.expires_in || 3600) - 120) * 1000, needsLogin: false });
  // Volta da tela da Microsoft com ?code=…  Retorna true se tratou algo.
  async function handleRedirect() {
    const q = new URLSearchParams(location.search);
    if (!q.has('code') && !q.has('error')) return false;
    let saved = {}; try { saved = JSON.parse(localStorage.getItem('ms_pkce') || '{}'); } catch {}
    localStorage.removeItem('ms_pkce');
    history.replaceState(null, '', location.pathname + (saved.ret || '#ajustes'));
    if (q.get('state') !== saved.state) return true;
    if (q.has('error')) {
      if (saved.silent && auth()) await saveAuth({ ...auth(), needsLogin: true, silentAt: Date.now() });
      else api.toast('A conta Microsoft não foi conectada: ' + (q.get('error_description') || q.get('error')).split('\n')[0].slice(0, 120));
      return true;
    }
    try {
      const j = await tokenReq({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: redirectUri(), code_verifier: saved.verifier });
      await storeTokens(j, { since: auth()?.since || Date.now() });
      const me = await gjson('/me/drive?$select=owner').catch(() => null);
      const who = me?.owner?.user?.displayName || '';
      await saveAuth({ ...auth(), who });
      if (!saved.silent) api.toast('OneDrive conectado! Sincronizando…');
      schedule(300);
    } catch (e) { api.toast('Não consegui conectar: ' + e.message); }
    return true;
  }
  async function token() {
    const a = auth();
    if (!a?.refresh) throw new NeedLogin();
    if (a.access && a.exp > Date.now()) return a.access;
    try { const j = await tokenReq({ grant_type: 'refresh_token', refresh_token: a.refresh }); await storeTokens(j); return auth().access; }
    catch (e) {
      if (e.code === 'invalid_grant' || e.code === 'interaction_required') { await saveAuth({ ...a, needsLogin: true }); throw new NeedLogin(); }
      throw e;
    }
  }
  async function disconnect() { await api.delMeta('msauth'); await api.delMeta('syncmap'); await api.delMeta('synclast'); state.last = 0; setStatus(''); }

  /* ---------- Microsoft Graph ---------- */
  async function g(path, { method = 'GET', body, headers = {} } = {}) {
    for (let k = 0; k < 4; k++) {
      const r = await fetch(path.startsWith('http') ? path : GRAPH + path, { method, body, headers: { Authorization: 'Bearer ' + await token(), ...headers } });
      if (r.status === 401 && k === 0) { await saveAuth({ ...auth(), exp: 0 }); continue; }
      if (r.status === 429 || r.status === 503 || r.status === 504) { await sleep(Math.min(20, +r.headers.get('Retry-After') || 2 ** k) * 1000); continue; }
      return r;
    }
    throw new Error('o OneDrive está ocupado, tento de novo daqui a pouco');
  }
  async function gjson(path, opts) { const r = await g(path, opts); if (!r.ok) throw await gerr(r); return r.json(); }
  async function gerr(r) { const j = await r.json().catch(() => ({})); const e = new Error(j.error?.message || `erro ${r.status} do OneDrive`); e.status = r.status; return e; }
  async function listMd(folder) {
    const out = [];
    let url = drivePath(folder) + '/children?$top=200';
    while (url) {
      const r = await g(url);
      if (r.status === 404) return out;
      if (!r.ok) throw await gerr(r);
      const j = await r.json();
      out.push(...j.value.filter(x => x.file && /\.md$/i.test(x.name)));
      url = j['@odata.nextLink'] || null;
    }
    return out;
  }
  async function download(item) {
    let u = item['@microsoft.graph.downloadUrl'];
    if (!u) u = (await gjson(`/me/drive/items/${item.id}`))['@microsoft.graph.downloadUrl'];
    const r = await fetch(u);
    if (!r.ok) throw new Error(`erro ${r.status} ao baixar ${item.name}`);
    return r;
  }
  const putNew = (dpath, body, type, behavior = 'fail') => g(drivePath(dpath) + `/content?@microsoft.graph.conflictBehavior=${behavior}`, { method: 'PUT', body, headers: { 'Content-Type': type } });
  const putItem = (id, body, eTag) => g(`/me/drive/items/${id}/content`, { method: 'PUT', body, headers: { 'Content-Type': 'text/markdown', ...(eTag ? { 'If-Match': eTag } : {}) } });
  // cria a nota; se o nome já existir, tenta "Nome (2)", "Nome (3)"…
  async function createNote(folder, base, text) {
    for (let n = 1; n < 30; n++) {
      const r = await putNew(`${folder}/${base}${n > 1 ? ` (${n})` : ''}.md`, text, 'text/markdown');
      if (r.status === 409) continue;
      if (!r.ok) throw await gerr(r);
      return r.json();
    }
    throw new Error('nomes de nota repetidos demais');
  }
  async function rename(item, base) {
    for (let n = 1; n < 30; n++) {
      const r = await g(`/me/drive/items/${item.id}`, { method: 'PATCH', body: JSON.stringify({ name: `${base}${n > 1 ? ` (${n})` : ''}.md` }), headers: { 'Content-Type': 'application/json' } });
      if (r.status === 409) continue;
      if (!r.ok) throw await gerr(r);
      return r.json();
    }
    return item;
  }

  /* ---------- quando agendar ---------- */
  function schedule(ms = 6000) {
    if (!configured() || !connected() || needsLogin()) return;
    clearTimeout(state.timer);
    state.timer = setTimeout(() => run(), ms);
  }
  async function run() {
    if (!connected() || needsLogin() || !navigator.onLine) return;
    if (state.running) { state.again = true; return; }
    state.running = true; setStatus('run');
    try {
      // o cofre não vem escrito no app: cada pessoa escolhe o seu (e quem já usava é encontrado sozinho)
      if (!cfg().vault && !(await findVault())) { setStatus('ok'); state.running = false; api.refresh(); return; }
      const changed = await syncAll();
      state.last = Date.now(); await api.setMeta('synclast', { at: state.last });
      setStatus('ok');
      if (changed) { api.refresh(); }
      fetchMissingBlobs();
    } catch (e) {
      console.warn('sync', e);
      setStatus('erro', e.needLogin ? '' : (e.message || String(e)));
      if (e.needLogin) api.refresh();
    } finally {
      state.running = false;
      if (state.again) { state.again = false; schedule(1500); }
    }
  }

  /* ---------- sincronização ---------- */
  const kids = (key, pid) => S[key].filter(x => x.projectId === pid);
  const photoInfo = f => ({ ...f, vpath: map()[f.id]?.vpath || f.vpath || '' });
  const isDirty = (rec, m) => !m || rec.updatedAt !== m.v;

  async function syncAll() {
    let changed = false;
    const R = root();
    await processTombs();
    // receitas (antes dos projetos, que apontam para elas)
    const rItems = await listMd(`${R}/receitas`);
    changed = await syncKind('recipes', rItems, `${R}/receitas`) || changed;
    // projetos
    const pItems = await listMd(`${R}/projetos`);
    changed = await syncKind('projects', pItems, `${R}/projetos`) || changed;
    // inspirações
    const iItems = await listMd(`${R}/inspirações`);
    changed = await syncKind('insp', iItems, `${R}/inspirações`) || changed;
    // estoque, ajustes e o resto
    changed = await syncExtras() || changed;
    await markDailyNotes();
    await saveMap();
    return changed;
  }

  async function syncKind(key, items, folder) {
    let changed = false;
    const M = map();
    const byItem = new Map(Object.entries(M).filter(([, m]) => m.kind === key).map(([rid, m]) => [m.itemId, rid]));
    const seen = new Set();
    const pushes = [];
    for (const item of items) {
      const base = item.name.replace(/\.md$/i, '');
      let rid = byItem.get(item.id), rec = rid && S[key].find(x => x.id === rid), m = rid && M[rid];
      if (rec && m && item.cTag === m.cTag) { seen.add(rec.id); if (isDirty(rec, m)) pushes.push([rec, item]); continue; }
      if (!rec && M['arch:' + item.id] === item.cTag) continue; // nota arquivada, já vista
      // nota nova ou alterada: lê o conteúdo
      const text = await (await download(item)).text();
      const parsed = key === 'projects' ? projectFromMd(text, base) : key === 'recipes' ? recipeFromMd(text, base) : inspFromMd(text, base);
      if (!rec) {
        rid = parsed.id;
        rec = rid && S[key].find(x => x.id === rid);
        // cópia de nota (mesmo id já ligado a outro arquivo que ainda existe): vira registro novo
        if (rec && M[rec.id]?.itemId && M[rec.id].itemId !== item.id && items.some(x => x.id === M[rec.id].itemId)) { rec = null; rid = null; }
        m = rec ? M[rec.id] : null;
      }
      if (parsed.archived) {
        if (rec) { await removeLocal(key, rec.id); changed = true; }
        if (rid) delete M[rid];
        M['arch:' + item.id] = item.cTag;
        continue;
      }
      // hora da mudança na nota: se outro aparelho gravou (o "editado" mudou), vale a hora da edição lá;
      // se o "editado" é o mesmo que este aparelho já viu, a nota foi mexida fora do app (Obsidian): vale a hora do arquivo
      let remoteTime = Date.parse(item.lastModifiedDateTime) || Date.now();
      if (parsed.edited && parsed.editedRaw !== m?.ed) remoteTime = parsed.edited;
      if (rec && m && isDirty(rec, m) && rec.updatedAt > remoteTime) {
        // mudou nos dois lugares e a mudança daqui é mais nova: ela vence
        seen.add(rec.id); pushes.push([rec, item, parsed.keep]); continue;
      }
      const id = rec?.id || rid || api.uid();
      const keepDirty = await applyRemote(key, id, rec, parsed, item);
      changed = true; seen.add(id);
      const now = S[key].find(x => x.id === id);
      M[id] = { ...(M[id] || {}), kind: key, itemId: item.id, eTag: item.eTag, cTag: item.cTag, name: item.name, v: now.updatedAt, keep: parsed.keep, ed: parsed.editedRaw || '' };
      if (key === 'projects') M[id].sess = parsed.sessions.map(s => s.id);
      if (!parsed.id || keepDirty || (key === 'projects' && base !== fileName(now.name)) || (key === 'recipes' && base !== fileName(now.title))) pushes.push([now, item, parsed.keep, true]);
    }
    // registros locais: novos, ou cuja nota sumiu do cofre (recria a nota)
    for (const rec of S[key]) {
      if (seen.has(rec.id)) continue;
      const m = M[rec.id];
      if (m?.itemId) delete M[rec.id];
      pushes.push([rec, null]);
    }
    for (const [rec, item, keep, force] of pushes) await pushRec(key, rec, item, folder, keep, force);
    return changed;
  }

  async function pushRec(key, rec, item, folder, keep, force) {
    const M = map(), m = M[rec.id];
    if (key === 'projects') await uploadPhotos(rec);
    else if (key === 'recipes') await uploadRecipeFiles(rec);
    else await uploadInspImage(rec);
    const text = key === 'projects'
      ? projectToMd(rec, kids('sessions', rec.id), kids('photos', rec.id).map(photoInfo), keep || m?.keep || {}, { recipeLink: recipeLink(rec.recipeId), partIds: recipeParts(S.recipes.find(r => r.id === rec.recipeId)).map(pt => pt.id) })
      : key === 'recipes' ? recipeToMd(rec, pdfPaths(rec), M['thumb:' + rec.id]?.vpath || '', keep || m?.keep || {})
      : inspToMd(rec, M['img:' + rec.id]?.vpath || '', keep || m?.keep || {});
    const base = fileName(key === 'projects' ? rec.name : (rec.title || (key === 'recipes' ? 'Receita' : 'Inspiração')));
    let res;
    if (item || m?.itemId) {
      const r = await putItem(item?.id || m.itemId, text, item?.eTag || m.eTag);
      if (r.status === 412) { state.again = true; return; } // mudou no cofre enquanto isso: lê de novo na próxima volta
      if (r.status === 404) { delete M[rec.id]; return pushRec(key, rec, null, folder, keep, force); }
      if (!r.ok) throw await gerr(r);
      res = await r.json();
      if (res.name.replace(/\.md$/i, '').replace(/ \(\d+\)$/, '') !== base) res = await rename(res, base);
    } else res = await createNote(folder, base, text);
    const parsedKeep = keep || m?.keep || null;
    M[rec.id] = { kind: key, itemId: res.id, eTag: res.eTag, cTag: res.cTag, name: res.name, v: rec.updatedAt, keep: parsedKeep, ed: fmtEdited(rec.updatedAt) };
    // sessões e fotos que já estão na nota (para saber, depois, o que foi apagado no Obsidian)
    if (key === 'projects') M[rec.id].sess = kids('sessions', rec.id).map(s => s.id);
  }

  /* ---------- todo o resto do app num arquivo só: <pasta>/.mandalando/dados.json ----------
     As notas levam projetos, receitas e ideias. Este arquivo leva o que não cabe nelas: estoque, ajustes
     (tema, régua, aviso de pausa…), paletas, categorias, catálogo, posição nos PDFs, progresso das partes,
     fotos das etapas das receitas escritas… A pasta começa com ponto, então o Obsidian não mostra.
     Cada item guarda a hora da última mudança; vence a mais nova. Na 1ª vez nos dois aparelhos, um completa o que falta no outro. */
  const XMETA = ['prefs', 'user', 'pal', 'mypals', 'home', 'cats', 'catalog', 'catcover', 'freecnt', 'wfollow', 'stall', 'biz_cfg', 'medidas'];
  const xMetaKey = id => XMETA.includes(id) || /^rd:/.test(id);
  const XSKIP = new Set(['id', 'updatedAt', 'deleted', 'thumb', 'pdf', 'pdfName', 'size', 'pages', 'parts', 'image', 'imageUrl', 'previewTried', 'marks']);
  const XLS = ['theme', 'fontsize'];
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Blob);
  const sig = v => v instanceof Blob ? { $sig: `${v.size}:${v.type}` } : Array.isArray(v) ? v.map(sig) : isObj(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, sig(x)])) : v;
  const rsig = v => Array.isArray(v) ? v.map(rsig) : v && typeof v === 'object' ? (v.$blob ? { $sig: v.$sig } : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rsig(x)]))) : v;
  const J = v => v === undefined ? undefined : JSON.stringify(sig(v));
  const RJ = v => v === undefined ? undefined : JSON.stringify(rsig(v));
  const xdir = () => `${root()}/.mandalando`;
  // campos do registro que a nota não guarda
  function xExtra(key, r) {
    let md;
    try {
      md = key === 'projects' ? { ...projectFromMd(projectToMd(r, [], []), 'x').project, recipeId: 1, coverId: 1 }
        : key === 'recipes' ? recipeFromMd(recipeToMd(r, [], ''), 'x').recipe
        : inspFromMd(inspToMd(r, ''), 'x').insp;
    } catch { return null; }
    const out = {};
    for (const [k, v] of Object.entries(r)) {
      if (XSKIP.has(k) || v === undefined || v === null) continue;
      if (!(k in md)) { out[k] = v; continue; }
      if (isObj(v) && isObj(md[k])) for (const [s, y] of Object.entries(v)) if (!(s in md[k]) && y !== undefined) out[`${k}.${s}`] = y;
    }
    return out;
  }
  function xLocal() {
    const out = {};
    for (const [id, v] of Object.entries(S.meta)) if (v && xMetaKey(id)) { const { id: _, ...rest } = v; out['meta:' + id] = rest; }
    for (const k of XLS) { let v = null; try { v = localStorage.getItem(k); } catch { /* */ } if (v) out['ls:' + k] = v; }
    for (const s of S.stock || []) if (!s.deleted) out['stock:' + s.id] = s;
    for (const key of ['projects', 'recipes', 'insp']) for (const r of S[key] || []) { const x = xExtra(key, r); if (x && Object.keys(x).length) out[`x:${key}:${r.id}`] = x; }
    return out;
  }
  const safe = s => String(s).replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 80);
  async function toRemote(v, key, path = '') {
    if (v instanceof Blob) {
      const ext = (v.type.split('/')[1] || 'bin').replace(/[^a-z0-9]/gi, '').slice(0, 5) || 'bin';
      const vp = `${cfg().folder}/.mandalando/arquivos/${safe(key + path)}-${v.size}.${ext}`;
      const X = xs();
      if (!X.up[vp]) { const r = await putNew(dpathOf(vp), v, v.type || 'application/octet-stream', 'replace'); if (!r.ok) throw await gerr(r); X.up[vp] = 1; }
      return { $blob: vp, $sig: `${v.size}:${v.type}` };
    }
    if (Array.isArray(v)) { const o = []; for (let i = 0; i < v.length; i++) o.push(await toRemote(v[i], key, `${path}.${i}`)); return o; }
    if (isObj(v)) { const o = {}; for (const [k, x] of Object.entries(v)) if (x !== undefined) o[k] = await toRemote(x, key, `${path}.${k}`); return o; }
    return v;
  }
  async function fromRemote(v) {
    if (Array.isArray(v)) { const o = []; for (const x of v) o.push(await fromRemote(x)); return o; }
    if (v && typeof v === 'object') {
      if (v.$blob) { try { const r = await g(drivePath(dpathOf(v.$blob)) + '/content'); if (r.ok) { xs().up[v.$blob] = 1; return await r.blob(); } } catch { /* */ } return null; }
      const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await fromRemote(x); return o;
    }
    return v;
  }
  // valores que o app grava sozinho ao abrir (não são escolha da pessoa)
  const XDEF = { 'ls:theme': 'auto', 'ls:fontsize': '1' };
  function freshMerge(k, lv, rv) {
    if (!isObj(lv) || !isObj(rv)) return lv === XDEF[k] ? rv : lv;
    // campos de um registro: vale o aparelho onde ele foi criado primeiro (createdAt mais antigo)
    if (k.startsWith('x:')) return (rv.createdAt ?? Infinity) < (lv.createdAt ?? Infinity) ? { ...lv, ...rv } : { ...rv, ...lv };
    // ajustes: vale o lado com mais escolhas feitas
    return Object.keys(rv).length > Object.keys(lv).length ? { ...lv, ...rv } : { ...rv, ...lv };
  }
  const xs = () => { const m = S.meta.xsync; if (m?.snap) return m; return (S.meta.xsync = { id: 'xsync', snap: {}, at: {}, up: {}, cTag: '', ritems: null }); };
  // aplica neste aparelho um item que veio do outro; devolve false se ainda não dá (registro que não chegou)
  async function xApply(k, v, del) {
    if (k.startsWith('meta:')) { const id = k.slice(5); if (del) await api.delMeta(id); else await api.setMeta(id, v); return true; }
    if (k.startsWith('ls:')) { const n = k.slice(3); try { if (del) localStorage.removeItem(n); else localStorage.setItem(n, v); } catch { /* */ } return true; }
    if (k.startsWith('stock:')) { const id = k.slice(6); if (del) await api.removeRec('stock', id, { remote: true }); else await api.save('stock', { ...v, id }, { remote: true, keepTime: true }); return true; }
    if (k.startsWith('x:')) {
      const [, key, id] = k.match(/^x:([a-z]+):(.+)$/) || []; const r = key && S[key]?.find(x => x.id === id); if (!r) return false;
      if (del) return true;
      const next = { ...r };
      for (const [f, y] of Object.entries(v)) { const i = f.indexOf('.'); if (i > 0) { const a = f.slice(0, i); next[a] = { ...(next[a] || {}), [f.slice(i + 1)]: y }; } else next[f] = y; }
      await api.save(key, next, { remote: true, keepTime: true }); return true;
    }
    return true;
  }
  async function syncExtras() {
    const X = xs(), path = `${xdir()}/dados.json`;
    let R = {}, item = null;
    const r0 = await g(drivePath(path));
    if (r0.ok) {
      item = await r0.json();
      if (item.cTag !== X.cTag || !X.ritems) { R = (await (await download(item)).json().catch(() => ({})))?.items || {}; X.ritems = R; X.cTag = item.cTag; }
      else R = X.ritems;
    } else if (r0.status !== 404) throw await gerr(r0);
    const L = xLocal(), now = Date.now(), out = {}, touched = [];
    const keys = new Set([...Object.keys(L), ...Object.keys(R), ...Object.keys(X.snap)]);
    for (const k of keys) {
      let lv = L[k];
      const lj = J(lv), re = R[k], fresh = !(k in X.snap) && !(k in X.at);
      const changed = !fresh && lj !== X.snap[k];
      let lat = changed ? now : (X.at[k] || 0); const rat = re ? re.at || 0 : -1;
      const rj = re && !re.del ? RJ(re.val) : undefined;
      if (re && (rat > lat || (fresh && lv === undefined && !re.del))) {
        // vale o que veio do outro aparelho
        if (re.del ? lv !== undefined : rj !== lj) {
          const v = re.del ? undefined : await fromRemote(re.val);
          if (!await xApply(k, v, re.del)) { out[k] = re; continue; } // o registro ainda não chegou: tenta na próxima
          touched.push(k); lv = v;
        }
        out[k] = re; X.at[k] = rat; X.snap[k] = re.del ? undefined : J(lv); if (re.del) delete X.snap[k];
        continue;
      }
      if (re && fresh && !re.del && lv !== undefined) {
        // 1ª vez nos dois: junta, e no que diverge vale o aparelho com mais história
        const merged = freshMerge(k, lv, await fromRemote(re.val));
        if (J(merged) !== lj && await xApply(k, merged)) { touched.push(k); lv = merged; }
        if (J(lv) !== RJ(re.val)) lat = Math.max(lat, rat + 1); // o combinado volta para o outro aparelho
      }
      if (lv === undefined) {
        if (X.snap[k] !== undefined || (re && !re.del)) out[k] = { at: Math.max(lat, rat + 1), del: true };
        else if (re) out[k] = re;
        delete X.snap[k]; X.at[k] = out[k]?.at || lat; continue;
      }
      const nj = J(lv);
      out[k] = re && !re.del && rj === nj ? re : { at: lat, val: await toRemote(lv, k) };
      X.snap[k] = nj; X.at[k] = out[k].at;
    }
    const body = JSON.stringify({ app: 'mandalando', v: 1, items: out });
    if (JSON.stringify({ app: 'mandalando', v: 1, items: R }) !== body) {
      const r = item ? await putItem(item.id, body, item.eTag) : await putNew(path, body, 'application/json', 'fail');
      if (r.status === 412 || r.status === 409) { state.again = true; X.cTag = ''; }
      else if (!r.ok) throw await gerr(r);
      else { const j = await r.json(); X.cTag = j.cTag; X.ritems = out; }
    }
    await api.setMeta('xsync', { snap: X.snap, at: X.at, up: X.up, cTag: X.cTag, ritems: X.ritems });
    if (touched.length) api.onExtras?.(touched);
    return touched.length > 0;
  }
  // nome da nota da receita, para o link [[…]] no projeto
  const recipeLink = rid => { const m = rid && map()[rid]; return m?.name ? `${cfg().folder}/receitas/${m.name.replace(/\.md$/i, '')}` : ''; };
  const pdfPaths = r => recipeParts(r).map(pt => map()[pdfKey(r.id, pt.id)]?.vpath).filter(Boolean);
  const recipeFromLink = l => { if (!l) return ''; const b = l.split('/').pop().replace(/\.md$/i, ''); return Object.entries(map()).find(([, m]) => m.kind === 'recipes' && m.name?.replace(/\.md$/i, '') === b)?.[0] || ''; };
  async function applyRemote(key, id, rec, parsed, item) {
    let keepDirty = false;
    if (key === 'recipes') {
      const cur = rec || { id, createdAt: Date.parse(item.createdDateTime) || Date.now(), thumb: null };
      const next = { ...cur, ...parsed.recipe, id };
      const mt = map()['thumb:' + id];
      // partes: a nota manda na lista e na ordem; o que já está neste aparelho é reaproveitado pelo caminho do arquivo
      const old = recipeParts(cur), M = map();
      if (parsed.pdfs.length || old.length) {
        // o mesmo arquivo pode aparecer com o caminho inteiro ou só com o nome ([[arquivo.pdf]]), com maiúsculas ou acentos diferentes
        const norm = v => String(v || '').normalize('NFC').toLowerCase(), base = v => norm(v).split('/').pop();
        const vpOf = pt => M[pdfKey(id, pt.id)]?.vpath || '';
        const unsent = old.filter(pt => !vpOf(pt) && pt.pdf); // partes só deste aparelho, ainda não enviadas
        const used = new Set();
        const parts = parsed.pdfs.map((vp, k) => {
          const free = old.filter(pt => !used.has(pt) && vpOf(pt));
          const hit = free.find(pt => norm(vpOf(pt)) === norm(vp)) || free.find(pt => base(vpOf(pt)) === base(vp));
          if (hit) { used.add(hit); return hit; }
          const pid = k === 0 && !old.length ? 'p0' : 'p' + api.uid();
          M[pdfKey(id, pid)] = { vpath: vp };
          return { id: pid, name: vp.split('/').pop(), pdf: null, size: 0, pages: 0 };
        });
        for (const pt of old) if (!parts.includes(pt) && vpOf(pt)) delete M[pdfKey(id, pt.id)];
        for (const pt of unsent) if (!parts.includes(pt)) parts.push(pt);
        next.parts = parts; delete next.pdf; delete next.pdfName; delete next.size;
      }
      if (parsed.thumb && (!mt || mt.vpath !== parsed.thumb)) { map()['thumb:' + id] = { vpath: parsed.thumb }; next.thumb = null; }
      // marcações: na nota vêm pela ordem das partes ("Parte 2"); aqui ficam pela parte
      const ps = recipeParts(next), marks = {};
      (parsed.marksByPart || []).forEach((list, k) => { if (list?.length && ps[k]) marks[ps[k].id] = list; });
      next.marks = marks;
      await api.save('recipes', next, { remote: true });
      return keepDirty;
    }
    if (key === 'insp') {
      const cur = rec || { id, createdAt: Date.parse(item.createdDateTime) || Date.now() };
      const next = { ...cur, ...parsed.insp, id };
      if (parsed.vpath) {
        const mi = map()['img:' + id];
        if (!mi || mi.vpath !== parsed.vpath || !cur.image) { map()['img:' + id] = { vpath: parsed.vpath }; next.image = null; }
      } else if (!parsed.insp.imageUrl && cur.image && map()['img:' + id]) { next.image = null; delete map()['img:' + id]; }
      next.previewTried = true;
      await api.save('insp', next, { remote: true });
      return keepDirty;
    }
    const P = parsed.project, old = rec || { id, createdAt: Date.parse(item.createdDateTime) || Date.now() };
    P.recipeId = recipeFromLink(parsed.recipeLink) || (parsed.recipeLink ? old.recipeId || '' : '');
    const c = { autoReset: true, ...(old.counters || {}), ...P.counters };
    const next = { ...old, ...P, id, counters: c };
    // marcações do PDF do projeto: na nota vêm pela ordem das partes da receita
    if (parsed.marksByPart) { const ps = recipeParts(S.recipes.find(r => r.id === next.recipeId)), mk = {}; parsed.marksByPart.forEach((l, k) => { if (l?.length && ps[k]) mk[ps[k].id] = l; }); next.marks = mk; }
    else delete next.marks;
    // sessões
    const known = new Set(map()[id]?.sess || []);
    const local = kids('sessions', id);
    const remoteIds = new Set();
    for (const s of parsed.sessions) {
      if (!s.id) { s.id = api.uid(); keepDirty = true; }
      remoteIds.add(s.id);
      const cur = local.find(x => x.id === s.id);
      const ns = { ...(cur || {}), ...s, projectId: id };
      if (!cur || JSON.stringify([cur.date, cur.start || '', +cur.minutes, String(cur.rowsFrom ?? ''), String(cur.rowsTo ?? ''), cur.note || '']) !== JSON.stringify([ns.date, ns.start || '', +ns.minutes, String(ns.rowsFrom ?? ''), String(ns.rowsTo ?? ''), ns.note || '']))
        await api.save('sessions', ns, { remote: true });
    }
    for (const s of local) {
      if (remoteIds.has(s.id)) continue;
      if (known.has(s.id)) await api.removeRec('sessions', s.id, { remote: true }); // apagada no Obsidian
      else keepDirty = true; // nova aqui, ainda não enviada
    }
    // fotos
    const lp = kids('photos', id), rp = new Set();
    for (const f of parsed.photos) {
      rp.add(f.id);
      const cur = lp.find(x => x.id === f.id);
      if (cur) {
        if (cur.date !== (f.date || cur.date) || (cur.caption || '') !== f.caption || !!cur.final !== f.final) await api.save('photos', { ...cur, date: f.date || cur.date, caption: f.caption, final: f.final }, { remote: true });
        if (!map()[f.id]) map()[f.id] = { vpath: f.vpath };
      } else {
        map()[f.id] = { vpath: f.vpath };
        await api.save('photos', { id: f.id, projectId: id, blob: null, vpath: f.vpath, date: f.date, caption: f.caption, final: f.final, createdAt: Date.now() }, { remote: true });
      }
    }
    for (const f of lp) {
      if (rp.has(f.id)) continue;
      if (map()[f.id]) { await api.removeRec('photos', f.id, { remote: true }); delete map()[f.id]; } // tirada da nota no Obsidian
      else keepDirty = true;
    }
    const cover = parsed.coverPath && kids('photos', id).find(f => (map()[f.id]?.vpath || f.vpath) === parsed.coverPath);
    next.coverId = cover ? cover.id : (parsed.coverPath ? old.coverId : null);
    delete next.deleted;
    await api.save('projects', next, { remote: true });
    return keepDirty;
  }

  async function removeLocal(key, id) {
    if (key === 'projects') {
      for (const s of kids('sessions', id)) await api.removeRec('sessions', s.id, { remote: true });
      for (const f of kids('photos', id)) { await api.removeRec('photos', f.id, { remote: true }); delete map()[f.id]; }
    }
    await api.removeRec(key, id, { remote: true });
  }

  /* ---------- fotos ---------- */
  async function uploadPhotos(p) {
    const folder = `${root()}/fotos/${fileName(p.name)}`;
    for (const f of kids('photos', p.id)) {
      if (map()[f.id]?.vpath || !f.blob) continue;
      const dpath = `${folder}/${f.date || api.today()}-${f.id}.jpg`;
      const r = await putNew(dpath, f.blob, f.blob.type || 'image/jpeg', 'replace');
      if (!r.ok) throw await gerr(r);
      map()[f.id] = { vpath: vpathOf(dpath) };
    }
  }
  async function uploadInspImage(i) {
    const k = 'img:' + i.id;
    if (map()[k]?.vpath || !i.image) return;
    const dpath = `${root()}/fotos/inspirações/${i.id}.jpg`;
    const r = await putNew(dpath, i.image, i.image.type || 'image/jpeg', 'replace');
    if (!r.ok) throw await gerr(r);
    map()[k] = { vpath: vpathOf(dpath) };
  }
  // envio de arquivos grandes (acima de 4 MB) em partes, como a Microsoft exige
  async function putFile(dpath, blob, type) {
    if (blob.size <= 4e6) { const r = await putNew(dpath, blob, type, 'rename'); if (!r.ok) throw await gerr(r); return r.json(); }
    const s = await gjson(drivePath(dpath) + '/createUploadSession', { method: 'POST', body: JSON.stringify({ item: { '@microsoft.graph.conflictBehavior': 'rename' } }), headers: { 'Content-Type': 'application/json' } });
    const CH = 320 * 1024 * 16; // 5 MB por parte (múltiplo de 320 KB)
    let res = null;
    for (let off = 0; off < blob.size; off += CH) {
      const part = blob.slice(off, Math.min(off + CH, blob.size));
      let r;
      for (let k = 0; k < 4; k++) { r = await fetch(s.uploadUrl, { method: 'PUT', headers: { 'Content-Range': `bytes ${off}-${off + part.size - 1}/${blob.size}` }, body: part }).catch(() => null); if (r && r.status < 500) break; await sleep(1500 * (k + 1)); }
      if (!r || (!r.ok && r.status !== 202)) throw new Error(`envio do PDF interrompido (${r?.status || 'sem internet'})`);
      if (r.status === 200 || r.status === 201) res = await r.json();
    }
    return res;
  }
  async function uploadRecipeFiles(r) {
    const dir = dpath => dpath.slice(0, dpath.lastIndexOf('/'));
    for (const pt of recipeParts(r)) {
      const k = pdfKey(r.id, pt.id);
      if (map()[k]?.vpath || !pt.pdf) continue;
      const dpath = `${root()}/receitas/pdf/${fileName((pt.name || r.title || 'receita').replace(/\.pdf$/i, ''))}.pdf`;
      const res = await putFile(dpath, pt.pdf, 'application/pdf');
      map()[k] = { vpath: vpathOf(`${dir(dpath)}/${res?.name || dpath.split('/').pop()}`) };
    }
    if (!map()['thumb:' + r.id]?.vpath && r.thumb) {
      const dpath = `${root()}/fotos/receitas/${r.id}.jpg`;
      const res = await putNew(dpath, r.thumb, 'image/jpeg', 'replace'); if (!res.ok) throw await gerr(res);
      map()['thumb:' + r.id] = { vpath: vpathOf(dpath) };
    }
  }
  // PDF de receita que veio de outro aparelho: só baixa quando for aberto
  async function fetchRecipePdf(id, partId) {
    const r0 = S.recipes.find(r => r.id === id);
    partId = partId || recipeParts(r0)[0]?.id || 'p0';
    let vpath = map()[pdfKey(id, partId)]?.vpath;
    if (!vpath) throw new Error('esta receita não tem PDF no cofre');
    let meta;
    if (!vpath.includes('/')) { // link curto do Obsidian ([[arquivo.pdf]]): procura no cofre
      const j = await gjson(drivePath(cfg().vault) + `/search(q='${encodeURIComponent(vpath.replace(/'/g, "''"))}')?$top=20`);
      meta = (j.value || []).find(x => x.file && x.name.toLowerCase() === vpath.toLowerCase());
      if (!meta) throw new Error(`não achei ${vpath} no cofre`);
    } else meta = await gjson(drivePath(dpathOf(vpath)));
    const blob = new Blob([await (await download(meta)).blob()], { type: 'application/pdf' });
    const cur = S.recipes.find(r => r.id === id);
    if (cur) {
      const parts = recipeParts(cur).map(pt => pt.id === partId ? { ...pt, pdf: blob, size: blob.size } : pt);
      const next = { ...cur, parts }; delete next.pdf; delete next.pdfName; delete next.size;
      await api.save('recipes', next, { remote: true, keepTime: true });
    }
    return blob;
  }
  // navegar no OneDrive para importar PDFs
  async function browse(itemId) {
    const folders = [], files = [];
    let url = (itemId ? `/me/drive/items/${itemId}/children` : '/me/drive/root/children') + '?$top=200';
    while (url) {
      const j = await gjson(url);
      for (const x of j.value) { if (x.folder) folders.push({ id: x.id, name: x.name }); else if (x.file && /\.pdf$/i.test(x.name)) files.push({ id: x.id, name: x.name, size: x.size }); }
      url = j['@odata.nextLink'] || null;
    }
    const by = (a, b) => a.name.localeCompare(b.name, 'pt-BR');
    return { folders: folders.sort(by), files: files.sort(by) };
  }
  async function downloadItem(id) { return (await download(await gjson(`/me/drive/items/${id}`))).blob(); }
  let fetching = false;
  async function fetchMissingBlobs() {
    if (fetching) return; fetching = true;
    try {
      const todo = [...S.photos.filter(f => !f.blob && (map()[f.id]?.vpath || f.vpath)).map(f => ['photos', f, 'blob', map()[f.id]?.vpath || f.vpath]),
        ...S.insp.filter(i => !i.image && map()['img:' + i.id]?.vpath).map(i => ['insp', i, 'image', map()['img:' + i.id].vpath]),
        ...S.recipes.filter(r => !r.thumb && map()['thumb:' + r.id]?.vpath).map(r => ['recipes', r, 'thumb', map()['thumb:' + r.id].vpath])];
      let n = 0;
      for (const [key, rec, field, vpath] of todo) {
        try {
          const meta = await gjson(drivePath(dpathOf(vpath)));
          const blob = await (await download(meta)).blob();
          const cur = S[key].find(x => x.id === rec.id); if (!cur) continue;
          await api.save(key, { ...cur, [field]: blob }, { remote: true, keepTime: true });
          if (++n % 4 === 0) api.refresh();
        } catch (e) { console.warn('foto', vpath, e); }
      }
      if (n) api.refresh();
    } finally { fetching = false; }
  }

  /* ---------- exclusões: a nota fica no cofre como "arquivado" ---------- */
  function movePart(fromRid, fromPid, toRid, toPid) {
    const a = pdfKey(fromRid, fromPid), b = pdfKey(toRid, toPid);
    if (map()[a]) { map()[b] = map()[a]; delete map()[a]; saveMap(); }
  }
  // ao tirar uma cópia duplicada: se a parte que fica ainda não foi enviada, ela herda o arquivo da que sai
  function adoptPart(rid, dropId, keepId) {
    const a = pdfKey(rid, dropId), b = pdfKey(rid, keepId);
    if (map()[a] && !map()[b]) map()[b] = map()[a];
    delete map()[a]; saveMap();
  }
  function onDelete(key, rec) {
    const m = map()[rec.id];
    if (!m?.itemId) { delete map()[rec.id]; return; }
    const tombs = (S.meta.synctombs ??= { id: 'synctombs', list: [] }).list;
    tombs.push({ key, id: rec.id, itemId: m.itemId, snapshot: key === 'projects' ? { rec: { ...rec, deleted: true }, sessions: kids('sessions', rec.id), photos: kids('photos', rec.id).map(photoInfo) } : { rec: { ...rec, deleted: true, image: null, pdf: null, parts: null, thumb: null } }, keep: m.keep,
      img: map()['img:' + rec.id]?.vpath || '', pdf: key === 'recipes' ? pdfPaths(rec) : '', thumb: map()['thumb:' + rec.id]?.vpath || '' });
    delete map()[rec.id];
    api.setMeta('synctombs', { list: tombs });
    schedule(1500);
  }
  async function processTombs() {
    const tombs = S.meta.synctombs?.list || [];
    while (tombs.length) {
      const t = tombs[0];
      const sn = t.snapshot;
      const text = t.key === 'projects' ? projectToMd(sn.rec, sn.sessions, sn.photos, t.keep || {}) : t.key === 'recipes' ? recipeToMd(sn.rec, t.pdf, t.thumb, t.keep || {}) : inspToMd(sn.rec, t.img, t.keep || {});
      const r = await putItem(t.itemId, text);
      if (!r.ok && r.status !== 404) throw await gerr(r);
      tombs.shift();
      await api.setMeta('synctombs', { list: tombs });
    }
  }

  /* ---------- nota do dia: croche: true ---------- */
  function onSession(date) {
    if (!connected() || !cfg().markDaily || !date) return;
    const q = (S.meta.dailyq ??= { id: 'dailyq', dates: [] }).dates;
    if (!q.includes(date)) { q.push(date); api.setMeta('dailyq', { dates: q }); }
  }
  async function markDailyNotes() {
    const q = S.meta.dailyq?.dates || [];
    if (!q.length) return;
    if (!cfg().markDaily) { await api.setMeta('dailyq', { dates: [] }); return; }
    const left = [];
    for (const d of q) {
      const r = await g(drivePath(`${cfg().vault}/${cfg().daily}/${d}.md`));
      if (r.status === 404) { if (d >= api.today()) left.push(d); continue; } // sem nota do dia: o app não cria; tenta de novo enquanto for hoje
      if (!r.ok) { left.push(d); continue; }
      const item = await r.json();
      const text = await (await download(item)).text();
      const next = markCroche(text);
      if (next === null) continue;
      const w = await putItem(item.id, next, item.eTag);
      if (w.status === 412) left.push(d);
      else if (!w.ok) throw await gerr(w);
    }
    await api.setMeta('dailyq', { dates: left });
  }

  /* ---------- cofre ---------- */
  // procura a pasta do Mandalando (ex.: Projetos/Crochê com projetos/ dentro) e deduz o cofre a partir dela
  async function findVault() {
    const folder = cfg().folder, last = folder.split('/').pop(), parent = folder.split('/').slice(0, -1).join('/');
    const pathOf = x => decodeURIComponent((x?.parentReference?.path || '').replace(/^\/drive\/root:\/?/, ''));
    // 1) quem já sincronizava: pergunta ao OneDrive onde está uma nota que o app já conhece
    try {
      const known = Object.values(map()).filter(m => m.itemId && m.kind).slice(0, 3);
      for (const m of known) {
        const dir = pathOf(await gjson(`/me/drive/items/${m.itemId}?$select=id,parentReference`)); // .../Projetos/Crochê/projetos
        const i = dir.toLowerCase().lastIndexOf('/' + folder.toLowerCase() + '/');
        if (i > 0) { await setVault(dir.slice(0, i), false); return true; }
      }
    } catch (e) { console.warn('cofre (notas)', e); }
    // 2) procura a pasta do app pelo nome
    try {
      const j = await gjson(`/me/drive/root/search(q='${encodeURIComponent(last.replace(/'/g, "''"))}')?$top=50&$select=id,name,folder,parentReference`);
      const found = (j.value || []).filter(x => x.folder && x.name.toLowerCase() === last.toLowerCase());
      for (const x of found) if (!x.parentReference?.path) { try { x.parentReference = (await gjson(`/me/drive/items/${x.id}?$select=id,parentReference`)).parentReference; } catch { /* segue */ } }
      const cands = found
        .map(x => pathOf(x))
        .filter(pp => !parent || pp.toLowerCase().endsWith(parent.toLowerCase()))
        .map(pp => pp.slice(0, pp.length - parent.length).replace(/\/+$/, ''));
      for (const v of cands) {
        if (!v) continue;
        const r = await g(drivePath(`${v}/${folder}/projetos`)); // confirma que é mesmo a pasta do app
        if (r.ok) { await setVault(v, false); return true; }
      }
    } catch (e) { console.warn('cofre', e); }
    return false;
  }
  async function setVault(v, reset = true) {
    v = String(v || '').trim().replace(/^\/+|\/+$/g, '');
    const changed = v !== cfg().vault;
    await api.setMeta('synccfg', { ...cfg(), vault: v });
    if (changed && reset && Object.keys(map()).length) await api.setMeta('syncmap', { items: {} });
    if (v) schedule(300);
  }

  /* ---------- tela de ajustes ---------- */
  function settingsCard(esc) {
    const c = cfg();
    if (!configured()) return `<div class="card"><h2>OneDrive e Obsidian</h2><p>A sincronização ainda não foi configurada.</p></div>`;
    const where = c.vault ? `<p class="hint">Pasta: <b>${esc(c.folder)}</b> no cofre <b>${esc(c.vault.split('/').pop())}</b></p>` : '';
    const pick = connected() && !c.vault ? `<div class="vaultpick"><p><b>Falta escolher o cofre.</b> Indique a pasta do seu cofre do Obsidian no OneDrive. O app cria lá dentro a pasta <b>${esc(c.folder)}</b>.</p><button class="btn primary" data-act="sync-vault">Escolher a pasta do cofre</button></div>` : '';
    if (!connected()) return `<div class="card"><h2>OneDrive e Obsidian</h2>
      <p>Guarde projetos e inspirações como notas no seu cofre do Obsidian e use o app no celular e no computador com os mesmos dados.</p>${where}
      <details class="syncadv"><summary>Mudar pastas</summary>${folderForm(c, esc)}</details>
      <button class="btn primary" data-act="sync-connect">Conectar ao OneDrive</button></div>`;
    return `<div class="card"><h2>OneDrive e Obsidian</h2>
      <p>${auth().who ? `Conectado como <b>${esc(auth().who)}</b>.` : 'Conectado.'} Edições no app vão para o cofre e o que você mudar nas notas volta para cá.</p><p class="hint">Vai tudo: projetos, receitas e ideias como notas; estoque, ajustes, paletas, catálogo, progresso das partes e posição nos PDFs num arquivo da pasta <b>.mandalando</b>, que o Obsidian não mostra.</p>${where}
      ${pick}${c.vault ? `<p class="hint" id="syncstatus">${esc(statusText())}</p>` : ''}
      <div class="actions" style="margin-top:8px">${needsLogin() ? '<button class="btn primary" data-act="sync-connect">Entrar de novo</button>' : '<button class="btn primary" data-act="sync-now">Sincronizar agora</button>'}
      <button class="btn ghost" data-act="sync-off">Desconectar</button></div>
      <details class="syncadv"><summary>Mais opções</summary>${c.vault ? '<button type="button" class="btn small ghost" data-act="sync-vault" style="margin-top:8px">Escolher outra pasta de cofre</button>' : ''}${folderForm(c, esc)}</details></div>`;
  }
  const folderForm = (c, esc) => `<form id="syncform" class="dform" style="padding:8px 0 0">
      <label class="f">Cofre no OneDrive<input name="vault" id="sy-vault" value="${esc(c.vault)}" placeholder="Ex.: Documentos/Obsidian/Meu cofre"></label>
      <label class="f">Pasta do Mandalando no cofre<input name="folder" id="sy-folder" value="${esc(c.folder)}"></label>
      <label class="f">Pasta das notas diárias<input name="daily" id="sy-daily" value="${esc(c.daily)}"></label>
      <label class="switch"><input type="checkbox" name="markDaily" id="sy-mark" ${c.markDaily ? 'checked' : ''}> Marcar <code>croche: true</code> na nota do dia quando eu registrar uma sessão</label>
      <button class="btn small">Salvar opções</button></form>`;
  async function saveSettings(fd) {
    const clean = s => String(s || '').trim().replace(/^\/+|\/+$/g, '');
    const next = { vault: clean(fd.get('vault')), folder: clean(fd.get('folder')) || SYNC_DEFAULTS.folder, daily: clean(fd.get('daily')) || SYNC_DEFAULTS.daily, markDaily: fd.get('markDaily') === 'on' };
    const moved = next.vault !== cfg().vault || next.folder !== cfg().folder;
    await api.setMeta('synccfg', next);
    if (moved) { await api.setMeta('syncmap', { items: {} }); }
    api.toast('Opções salvas'); schedule(500);
  }
  const banner = esc => needsLogin() ? `<div class="card syncwarn"><p>A sincronização com o Obsidian está pausada. A Microsoft pede para entrar de novo de vez em quando.</p><button class="btn primary small" data-act="sync-connect">Entrar de novo</button></div>` : '';

  /* ---------- gatilhos ---------- */
  function start() {
    if (!configured() || !connected()) return;
    // a Microsoft expira o acesso de apps no navegador a cada 24 h: tenta renovar sozinho na abertura (no máximo 1x a cada 6 h)
    if (needsLogin() && navigator.onLine && Date.now() - (auth().silentAt || 0) > 6 * 3600e3 && !new URLSearchParams(location.search).has('url')) {
      saveAuth({ ...auth(), silentAt: Date.now() }).then(() => login(true)); return;
    }
    schedule(800);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(800); else if (state.timer) { clearTimeout(state.timer); run(); } });
    addEventListener('online', () => schedule(500));
    setInterval(() => { if (!document.hidden) schedule(100); }, 90 * 1000);
  }

  return { pill, handleRedirect, start, schedule, run, login, disconnect, onDelete, onSession, settingsCard, saveSettings, banner, setVault, vault: () => cfg().vault, connected, configured, fetchMissingBlobs, fetchRecipePdf, movePart, adoptPart, browse, downloadItem, _state: state };
}
