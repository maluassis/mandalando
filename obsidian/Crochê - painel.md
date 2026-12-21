---
cssclasses:
  - mandalando-painel
---
```dataviewjs
// Painel do Mandalando: lê as notas que o app grava em Projetos/Crochê (projetos, inspirações e receitas).
const PASTA = "Projetos/Crochê", APP = "https://maluassis.github.io/mandalando/";
const ROSA = "#C2456F", TURQ = "#3FB5B0";
const raiz = dv.el("div", "", { cls: "mand" });
raiz.createEl("style", { text: `
.mand{--rosa:${ROSA};--turq:${TURQ}}
.mand .mb{display:flex;flex-wrap:wrap;align-items:center;gap:14px;padding:18px 22px;border-radius:18px;background:linear-gradient(120deg,color-mix(in srgb,var(--turq) 22%,var(--background-primary)),color-mix(in srgb,var(--rosa) 14%,var(--background-primary)))}
.mand .mb h1{margin:0;font-size:1.7em;color:var(--rosa)} .mand .mb p{margin:2px 0 0;color:var(--text-muted)}
.mand .mb .acoes{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap}
.mand button.mbtn{border-radius:999px;padding:6px 14px;cursor:pointer;border:1px solid var(--rosa);background:var(--background-primary);color:var(--rosa);font-weight:600}
.mand button.mbtn.pri{background:var(--rosa);color:#fff}
.mand .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:14px 0}
.mand .stat{padding:12px 14px;border-radius:14px;background:var(--background-secondary)} .mand .stat b{display:block;font-size:1.5em;color:var(--turq)} .mand .stat span{color:var(--text-muted);font-size:.9em}
.mand h2{margin:20px 0 8px;font-size:1.15em}
.mand .grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}
.mand .pc{border-radius:14px;overflow:hidden;background:var(--background-secondary);cursor:pointer;border:1px solid var(--background-modifier-border)}
.mand .pc img,.mand .pc .ph{width:100%;aspect-ratio:4/3;object-fit:cover;display:block;background:color-mix(in srgb,var(--turq) 25%,var(--background-primary))}
.mand .pc.rc img,.mand .pc.rc .ph{aspect-ratio:3/4;object-position:top}
.mand .pc .tx{padding:8px 12px 12px} .mand .pc b{display:block} .mand .pc small{color:var(--text-muted)}
.mand .barra{height:6px;border-radius:6px;background:var(--background-modifier-border);margin-top:6px;overflow:hidden} .mand .barra i{display:block;height:100%;background:var(--rosa)}
.mand ul.sess{margin:0;padding-left:1.1em} .mand ul.sess li{margin:3px 0} .mand .nota{color:var(--text-muted)}
.mand h3.mcat{margin:14px 0 6px;font-size:1em;color:var(--rosa)}
.mand .pill{font-size:.75em;padding:1px 8px;border-radius:999px;background:color-mix(in srgb,var(--rosa) 15%,transparent);color:var(--rosa);margin-left:6px}
` });
const ds = v => v?.toISODate ? v.toISODate() : String(v || "").slice(0, 10);
const br = d => d ? d.split("-").reverse().join("/") : "";
const dur = m => { const h = Math.floor(m / 60), r = m % 60; return h ? `${h}h${r ? String(r).padStart(2, "0") : ""}` : `${r} min`; };
const img = v => {
  if (!v) return null;
  const s = v.path || String(v);
  if (/^https?:\/\//.test(s)) return s;
  const f = app.vault.getAbstractFileByPath(s.replace(/^\[\[|\]\]$/g, "").split("|")[0]);
  return f ? app.vault.adapter.getResourcePath(f.path) : null;
};
const abrir = p => app.workspace.openLinkText(p, "", false);
// projetos e sessões (lidas da seção Diário de cada nota)
const projs = dv.pages(`"${PASTA}/projetos"`).where(p => String(p.status || "") !== "arquivado").array();
const sessoes = [];
for (const p of projs) {
  const txt = await app.vault.cachedRead(app.vault.getAbstractFileByPath(p.file.path));
  const ini = txt.search(/^##\s+Di[aá]rio/m); if (ini < 0) continue;
  const fim = txt.slice(ini + 3).search(/^##\s/m);
  for (const l of txt.slice(ini, fim < 0 ? undefined : ini + 3 + fim).split("\n")) {
    const m = l.match(/^\s*[-*]\s+(\d{4}-\d\d-\d\d)(?:\s+\d{1,2}:\d\d)?\s*·?\s*(.*?)\s*(?:%%.*%%)?\s*$/); if (!m) continue;
    const partes = m[2].split(/\s+·\s+/).filter(Boolean);
    let min = 0; const d = (partes[0] || "").match(/^(\d+)h(\d+)?$|^(\d+)\s*min$/);
    if (d) { min = d[3] ? +d[3] : +d[1] * 60 + (+d[2] || 0); partes.shift(); }
    sessoes.push({ data: m[1], min, txt: partes.join(" · "), p });
  }
}
const hoje = window.moment(), ini7 = hoje.clone().subtract(6, "days").format("YYYY-MM-DD"), ano = hoje.format("YYYY");
const semana = sessoes.filter(s => s.data >= ini7).sort((a, b) => b.data.localeCompare(a.data));
const ativos = projs.filter(p => ["em andamento", "pausado"].includes(String(p.status)));
// cabeçalho
const mb = raiz.createDiv({ cls: "mb" });
const t = mb.createDiv(); t.createEl("h1", { text: "Mandalando" }); t.createEl("p", { text: "Crochê Track · projetos, diário, inspirações e receitas" });
const ac = mb.createDiv({ cls: "acoes" });
const botao = (rot, fn, pri) => { const b = ac.createEl("button", { text: rot, cls: "mbtn" + (pri ? " pri" : "") }); b.addEventListener("click", fn); };
botao("Abrir o app (contador)", () => window.open(APP), true);
const nova = async (sub, modelo) => {
  let n = 1, caminho; do { caminho = `${PASTA}/${sub}/${sub === "projetos" ? "Novo projeto" : "Nova inspiração"}${n > 1 ? " " + n : ""}.md`; n++; } while (app.vault.getAbstractFileByPath(caminho));
  if (!app.vault.getAbstractFileByPath(`${PASTA}/${sub}`)) await app.vault.createFolder(`${PASTA}/${sub}`);
  const f = await app.vault.create(caminho, modelo); await app.workspace.getLeaf(false).openFile(f);
};
botao("+ Novo projeto", () => nova("projetos", `---\nstatus: planejado\ninicio: \nagulha: \nlinhas: []\nreceita_link: \n---\n\n## Notas\n\n\n## Diário\n\n## Fotos\n`));
botao("+ Inspiração", () => nova("inspirações", `---\nlink: \ncategoria: \netiquetas: []\n---\n\n`));
// números
const st = raiz.createDiv({ cls: "stats" });
const q = (n, r) => { const d = st.createDiv({ cls: "stat" }); d.createEl("b", { text: n }); d.createSpan({ text: r }); };
q(String(ativos.length), "nas agulhas");
q(dur(semana.reduce((a, s) => a + s.min, 0)), "de crochê nos últimos 7 dias");
q(String(new Set(semana.map(s => s.data)).size), "dias com crochê na semana");
q(String(projs.filter(p => String(p.status) === "finalizado" && ds(p.fim).startsWith(ano)).length), `finalizados em ${ano}`);
// cartões
const cartoes = (titulo, lista, vazio) => {
  raiz.createEl("h2", { text: titulo });
  if (!lista.length) { raiz.createEl("p", { text: vazio, cls: "nota" }); return; }
  const g = raiz.createDiv({ cls: "grade" });
  for (const p of lista) {
    const c = g.createDiv({ cls: "pc" }); c.addEventListener("click", () => abrir(p.file.path));
    const u = img(p.capa); if (u) c.createEl("img", { attr: { src: u, alt: "" } }); else c.createDiv({ cls: "ph" });
    const tx = c.createDiv({ cls: "tx" }); const b = tx.createEl("b", { text: p.file.name });
    if (String(p.status) === "pausado") b.createSpan({ text: "pausado", cls: "pill" });
    const ult = sessoes.filter(s => s.p === p).sort((a, b) => b.data.localeCompare(a.data))[0];
    const info = [p.carreira ? `carreira ${p.carreira}${p.meta_carreiras ? " de " + p.meta_carreiras : ""}` : "", p.minutos ? dur(p.minutos) : "", ult ? "última vez " + br(ult.data) : (p.fim ? "terminou " + br(ds(p.fim)) : "")].filter(Boolean).join(" · ");
    if (info) tx.createEl("small", { text: info });
    if (p.meta_carreiras) tx.createDiv({ cls: "barra" }).createEl("i", { attr: { style: `width:${Math.min(100, p.carreira / p.meta_carreiras * 100)}%` } });
  }
};
cartoes("Nas agulhas", ativos, "Nenhum projeto em andamento.");
// sessões da semana
raiz.createEl("h2", { text: "Esta semana" });
if (semana.length) { const ul = raiz.createEl("ul", { cls: "sess" }); for (const s of semana) { const li = ul.createEl("li"); li.createSpan({ text: `${br(s.data)} · ` }); const a = li.createEl("a", { text: s.p.file.name, cls: "internal-link" }); a.addEventListener("click", () => abrir(s.p.file.path)); li.createSpan({ text: [s.min ? dur(s.min) : "", s.txt].filter(Boolean).map(x => " · " + x).join("") }); } }
else raiz.createEl("p", { text: "Nenhuma sessão nos últimos 7 dias.", cls: "nota" });
// inspirações
const insp = dv.pages(`"${PASTA}/inspirações"`).where(i => String(i.status || "") !== "arquivado").sort(i => i.file.ctime, "desc").array();
raiz.createEl("h2", { text: "Inspirações" });
const cartaoInsp = (g, i) => { const c = g.createDiv({ cls: "pc" }); c.addEventListener("click", () => abrir(i.file.path)); const u = img(i.imagem); if (u) c.createEl("img", { attr: { src: u, alt: "", referrerpolicy: "no-referrer" } }); else c.createDiv({ cls: "ph" }); const tx = c.createDiv({ cls: "tx" }); tx.createEl("b", { text: i.file.name }); if (i.etiquetas?.length) tx.createEl("small", { text: [].concat(i.etiquetas).join(" · ") }); };
// agrupa por categoria (as com mais itens primeiro; "Sem categoria" por último)
const porCategoria = (lista, cartao) => {
  const grupos = new Map();
  for (const i of lista) { const c = String(i.categoria || "").trim() || "Sem categoria"; if (!grupos.has(c)) grupos.set(c, []); grupos.get(c).push(i); }
  const ordem = [...grupos.keys()].sort((a, b) => (a === "Sem categoria") - (b === "Sem categoria") || grupos.get(b).length - grupos.get(a).length || a.localeCompare(b, "pt-BR"));
  for (const c of ordem) {
    const l = grupos.get(c);
    raiz.createEl("h3", { text: `${c} · ${l.length}`, cls: "mcat" });
    const g = raiz.createDiv({ cls: "grade" });
    for (const i of l.slice(0, 8)) cartao(g, i);
  }
};
if (insp.length) {
  porCategoria(insp, cartaoInsp);
} else raiz.createEl("p", { text: "Nenhuma inspiração ainda.", cls: "nota" });
// receitas (PDF): clique abre a nota, que mostra o PDF
const rec = dv.pages(`"${PASTA}/receitas"`).where(r => String(r.status || "") !== "arquivado").sort(r => r.file.ctime, "desc").array();
raiz.createEl("h2", { text: "Receitas" });
const cartaoRec = (g, r) => { const c = g.createDiv({ cls: "pc rc" }); c.addEventListener("click", () => abrir(r.file.path)); const u = img(r.capa); if (u) c.createEl("img", { attr: { src: u, alt: "" } }); else c.createDiv({ cls: "ph" }); const tx = c.createDiv({ cls: "tx" }); tx.createEl("b", { text: r.file.name }); const info = [r.autoria, r.paginas ? `${r.paginas} ${r.paginas == 1 ? "página" : "páginas"}` : "", ...[].concat(r.etiquetas || [])].filter(Boolean).join(" · "); if (info) tx.createEl("small", { text: info }); };
if (rec.length) porCategoria(rec, cartaoRec);
else raiz.createEl("p", { text: "Nenhuma receita ainda. Adicione os PDFs pelo app.", cls: "nota" });
cartoes("Planejados", projs.filter(p => String(p.status) === "planejado"), "Nada planejado.");
cartoes("Finalizados", projs.filter(p => String(p.status) === "finalizado").sort((a, b) => ds(b.fim).localeCompare(ds(a.fim))), "Nenhum finalizado ainda.");
```
