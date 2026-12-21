# Anel Mágico: diário de crochê (PWA)

App pessoal para projetos de crochê: dados do projeto, contador de carreiras e pontos,
cronômetro de sessões (diário), linhas e agulhas, receita, fotos e mural de inspirações.

- Sem build: HTML, CSS e JavaScript puros (`index.html`, `styles.css`, `app.js`).
- Dados ficam no aparelho (IndexedDB). Backup/restauração em JSON nos Ajustes.
- `sw.js` deixa abrir offline; `manifest.webmanifest` permite instalar e receber
  links compartilhados (ex.: do Pinterest) direto na tela de nova inspiração.

Rodar localmente: `python3 -m http.server 8765` e abrir http://localhost:8765
Para instalar no Android, hospede em HTTPS (ex.: GitHub Pages) e use “Instalar app” no Chrome.
