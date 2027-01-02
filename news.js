// Novidades de cada versão, da mais nova para a mais antiga. Ao lançar uma versão, acrescente uma entrada no topo.
export const NEWS = [
  { v: '0.62.3', d: '2027-01-02', items: [
    'Filé no Trabalhar: os blocos da carreira agora vêm só da linha da carreira (as explicações embaixo dela não entram mais na conta), e correntinhas no meio, como a ponte da cava, separam os blocos.',
  ] },
  { v: '0.62.2', d: '2027-01-02', items: [
    'Na tela inicial, embaixo da saudação, aparece quando foi a última sincronização (ex.: “✓ Sincronizado há 2 min”). Ela acontece sozinha; tocar no sinal sincroniza na hora.',
  ] },
  { v: '0.62.1', d: '2027-01-02', items: [
    'Corrigido: depois de colocar um desenho de filé na receita, “Salvar e terminar” voltava para o desenho, e o “‹ Receita” voltava para o editor, num vai e volta. Agora termina na receita (ou na tela de onde você abriu o editor).',
  ] },
  { v: '0.62.0', d: '2027-01-01', items: [
    'Cronômetro automático: no Trabalhar, ao tocar + (carreira, contador ou bloco de filé) ou concluir uma carreira, a ▶ Sessão começa sozinha se ainda não estiver correndo. Dá para desligar em Ajustes › Contador e leitor.',
  ] },
  { v: '0.61.1', d: '2027-01-01', items: [
    'Filé: embaixo dos blocos da carreira agora tem um contador (− ▢ 3 de 9 +). Ao chegar no número do bloco, ele ganha ✓ sozinho, o celular vibra de leve e o contador passa para o próximo bloco. No fim aparece “Carreira completa · Próxima ›”.',
  ] },
  { v: '0.61.0', d: '2027-01-01', items: [
    'Filé no Trabalhar: nas carreiras de filé aparecem os blocos da carreira (ex.: ▢ 14 › ■ 9 › ▢ 14). Toque em cada um conforme terminar; o ✓ fica guardado. O 🔢 Contar já abre em “Abertos”.',
    'Novo botão ▦ na barra de cima: mostra uma miniatura do desenho com a carreira atual destacada, as feitas mais clarinhas e uma setinha no lado em que a carreira começa. ↕ vira de cabeça para baixo e ⤢ aumenta.',
  ] },
  { v: '0.60.0', d: '2027-01-01', items: [
    'Filé: no editor de desenho, 🖼 Foto transforma uma imagem em quadradinhos (com controle de claro ↔ escuro, inverter e limpar quadradinhos soltos). A imagem não sai do aparelho.',
    '🔤 Letras: digite um nome ou frase, escolha a altura das letras, o espaço e a fonte, e ponha por cima do desenho ou num desenho novo.',
  ] },
  { v: '0.59.2', d: '2027-01-01', items: [
    'A lupinha 🔍 Conferir filé agora também aparece no Trabalhar, na barra de cima (ao lado da régua 📏), em receitas com carreiras de filé.',
  ] },
  { v: '0.59.1', d: '2027-01-01', items: [
    'Modificar a receita original: abra o filé pelo 🔍 Conferir filé → “Abrir como desenho”, mude o que quiser (ex.: quadradinhos a mais no começo e no fim) e toque em “Atualizar a receita original”. O app troca só as contagens de cada carreira; seus comentários e os tempos do vídeo ficam.',
    'Em 📐 Tamanho, dá para escolher onde aumentar a largura (nos dois lados, só à direita ou só à esquerda) e a altura (no começo ou no fim).',
  ] },
  { v: '0.59.0', d: '2027-01-01', items: [
    'Conferir o filé: numa receita escrita com carreiras como “3 abertos, 25 cheios”, toque em 🔍 Conferir filé (na página da receita ou no ▦ do editor). O app desenha a grade a partir do texto e marca em vermelho as carreiras com número de quadrados diferente ou fora da simetria.',
    'Dá para ver de cabeça para baixo (peça feita de cima para baixo), tocar numa carreira do desenho para ler o texto dela e abrir como desenho para editar.',
  ] },
  { v: '0.58.0', d: '2027-01-01', items: [
    'Novo: desenho em filé! No editor da receita, toque em ▦, escolha o tamanho e pinte os quadradinhos: aberto, cheio, laçada e barra. O ⇋ Espelho desenha o outro lado sozinho.',
    'O app escreve as carreiras para você (“C12-18: 3 abertos, 25 cheios, 3 abertos”), junta as carreiras iguais e calcula a corrente inicial. “Colocar na receita” põe o texto onde você estava escrevendo; se mudar o desenho depois, o mesmo trecho é atualizado.',
    'Em 📐 Tamanho: com a sua amostra, o app mostra o tamanho em cm e diz quantos quadrados cabem na largura que você quer.',
  ] },
  { v: '0.57.2', d: '2026-12-31', items: [
    'Contadores da carreira: cada um tem um botão ▾ para encolher. Encolhido, ele fica numa linha só, com o número e os botões − e +, e dá para continuar contando. O ▸ abre de novo.',
  ] },
  { v: '0.57.1', d: '2026-12-31', items: [
    'No 🔢 Contar da carreira, novo botão 📝 Observação: escreva o que mudou (ex.: “fiz 2 pontos a mais”) e escolha se fica só neste projeto ou na receita. A observação aparece num balãozinho embaixo da carreira; toque nele para editar ou apagar.',
  ] },
  { v: '0.57.0', d: '2026-12-31', items: [
    'Vários contadores na mesma carreira: no 🔢 Contar, toque em “+ Outro contador”. Cada um conta Pontos, Repetições ou, para o crochê filé, ▢ Abertos e ■ Fechados. Para tirar um contador a mais, toque no ✕ ao lado dele. O resumo de contagens do projeto mostra todos.',
  ] },
  { v: '0.56.5', d: '2026-12-31', items: [
    'No trecho “até a medida”, novo botão − Carreira ao lado do + Carreira: cada toque desfaz a última carreira marcada. Se ela tiver medida anotada, o app pergunta antes.',
  ] },
  { v: '0.56.4', d: '2026-12-27', items: [
    'Pedido para IA (de vídeo e de PDF): agora diz que a corrente do começo já é a carreira 1 (C1: 145 corr…) e que a primeira carreira de pontos é a C2. Nada de “carreira de base” ou C0, que bagunçava a numeração. Também pede para escrever no título da parte quando a peça é feita mais de uma vez: “### Faixa superior (fazer 2)”.',
  ] },
  { v: '0.56.3', d: '2026-12-27', items: [
    'Ao tocar num quadradinho ou numa carreira do trecho “até a medida”, o aviso “Desfazer” não aparece mais embaixo. Para voltar, é só tocar no quadradinho ou na carreira anterior.',
  ] },
  { v: '0.56.2', d: '2026-12-27', items: [
    'No trecho “até a medida”, os quadradinhos das repetições e as carreiras da repetição atual (C10, C11, C12, C13…) agora respondem ao toque: tocar marca como feito até ali; tocar num já feito volta até ele. Aparece “Desfazer” logo depois, e se for apagar uma medida anotada o app pergunta antes. O “+ Carreira” continua igual.',
  ] },
  { v: '0.56.1', d: '2026-12-27', items: [
    'Trecho “até a medida” com previsão em quadradinhos: um quadradinho por repetição (ex.: 11 repetições de C2 a C5). Os feitos ficam marcados ✓, o atual vai enchendo conforme as carreiras dele, e embaixo aparece “1 de 11 repetições · faltam 10 (38 carreiras) · termine na C49”.',
    'Toque em “✎ previsão” para mudar o total, se quiser fazer mais ou menos. Se passar do previsto, os quadradinhos extras aparecem em amarelo. “Usar a previsão” volta para a conta pelas medidas. Mesmo sem medida anotada, a previsão sai do número escrito na receita (ex.: C6-40).',
  ] },
  { v: '0.56.0', d: '2026-12-27', items: [
    'Editar a receita na própria tela de seguir: toque no ✎ e a receita continua igual, só que em modo edição. Toque numa carreira, título de parte, texto solto ou item de materiais e só aquele trecho vira uma caixinha de texto, no mesmo lugar. Salvar, Cancelar, “+ Carreira abaixo”, 📷 Foto e 🗑 Apagar.',
    'Ao inserir ou apagar uma carreira, as seguintes daquela parte são renumeradas sozinhas, as fotos acompanham as carreiras (também quando você renomeia a parte) e, se o lugar onde você parou mudar, o app pergunta se quer continuar nele. Tocar numa foto no modo edição abre o editor da foto (girar, trocar de carreira, tirar). O “📝 Texto completo” continua lá para mudanças grandes.',
  ] },
  { v: '0.55.2', d: '2026-12-27', items: [
    'Na conversão de PDF, a autoria e o link vêm preenchidos a partir do rodapé ou da marca registrada (“Original Design by Helen Shrimpton”, “© 2018 by Svetlana Grebennikova”, “Receita por…”, assinatura com @ do Instagram, site do designer). Dá para corrigir antes de salvar, e a receita em PDF também ganha a autoria se estava sem.',
  ] },
  { v: '0.55.1', d: '2026-12-27', items: [
    'Conversão de PDF mais esperta, testada com a Mandala Madness (111 voltas em 18 partes): reconhece voltas numeradas só com “64.”, partes como “Part 2” mesmo sem letra grande, texto em negrito impresso várias vezes, letras espaçadas das dicas em itálico, rodapés repetidos e “1st/2nd” sobrescritos.',
    'Quando as voltas vêm depois de “Abreviações” ou “Pontos especiais”, elas entram na parte certa. Dicas no fim da volta (“Hint: …”) passam para a linha de baixo, e a lista de abreviações repetida em toda parte aparece uma vez só.',
  ] },
  { v: '0.55.0', d: '2026-12-27', items: [
    'Receita em PDF vira receita escrita: na página da receita em PDF, toque em “✨ Converter em receita escrita”. O app lê o texto, separa as partes e as carreiras (juntando linhas quebradas e tirando cabeçalho e rodapé) e puxa as fotos, já colocando cada uma na carreira da legenda ou na mais próxima.',
    'Antes de salvar você confere tudo: corrige o texto, escolhe para qual carreira vai cada foto ou desmarca as que não quiser. Se ficar bagunçado, “🤖 Copiar pedido para IA” copia um pedido pronto para colar no Claude ou no Gemini.',
    'A versão escrita é uma receita nova; o PDF continua guardado como fonte. Se algum projeto usa o PDF, o app pergunta se ele deve passar a usar a versão escrita.',
  ] },
  { v: '0.54.1', d: '2026-12-27', items: [
    'Contador dentro da carreira agora conta pontos ou repetições: escolha “🔁 Repetições” para contar quantas vezes fez o ponto fantasia. Salvo, a carreira mostra “🔁 12 repetições”, e isso aparece também nas Notas. No tablet, o contador fica numa linha só.',
  ] },
  { v: '0.54.0', d: '2026-12-27', items: [
    'Contador de pontos dentro da receita: na carreira em que você está, toque em “🔢 Contar pontos” para contar com +, +5, +10, +20 ou tocando no número para digitar. “Salvar” guarda o número na carreira (ex.: “🔢 200 pontos”) e ele aparece sozinho na aba Notas, indo junto quando você leva as notas para a receita. Na aba Contador também dá para tocar no número para digitar, e os pontos ganharam +5, +10 e +20. E as abas do projeto agora são suas: segure uma aba para editar, arraste para mudar a ordem, × para tirar e + para devolver.',
  ] },
  { v: '0.53.0', d: '2026-12-27', items: [
    'Nova aba Notas no projeto: escreva o que aprendeu (ex.: “fiz 70 cm de correntinha e mediu 64”), salva sozinha. Com “Levar para as notas da receita”, a anotação fica na receita e aparece no alto dela, em “📝 Suas notas”, sempre que você usar de novo. E em Ajustes → Contador e leitor dá para esconder a aba Contador nos projetos com receita escrita.',
  ] },
  { v: '0.52.4', d: '2026-12-27', items: [
    'Ajustes mais enxutos: “Nuvem e sincronização” e “Backup e dados” viraram uma seção só, “Dados, backup e nuvem”, com o OneDrive em cima e o backup logo abaixo.',
  ] },
  { v: '0.52.3', d: '2026-12-26', items: [
    'Receita aberta: o ☰ e a casinha agora ficam dentro da barra de cima, em vez de flutuar no canto. Acabou a faixa vazia do lado direito, e os atalhos das partes usam a largura toda.',
  ] },
  { v: '0.52.2', d: '2026-12-26', items: [
    'Trecho “até a medida” ainda mais compacto: as carreiras já feitas viram uma linha só (“✓ 7 repetições · 14 carreiras”). Toque nela para ver os detalhes: repetições, meta, tamanho da repetição e medidas anotadas (que dá para corrigir ali).',
  ] },
  { v: '0.52.1', d: '2026-12-26', items: [
    'Trecho “até a medida” mais enxuto: as repetições já feitas viram etiquetas pequenas (✓ 1ª C6–9…), só a atual fica aberta, o trecho usa a largura toda da carreira e os botões ficam lado a lado. Quando a estimativa chega na meta no meio de uma repetição, o app diz em qual carreira fechá-la.',
  ] },
  { v: '0.52.0', d: '2026-12-26', items: [
    '“📏 Anotar medida” agora tem três campos opcionais: a medida da peça agora, quanto mede uma repetição (ex.: as 4 carreiras de C2 a C5) e a meta. Com isso o app estima a medida atual conforme você avança e mostra quantas repetições faltam e em qual carreira terminar (ex.: “termine na C21 (= C5)”).',
  ] },
  { v: '0.51.1', d: '2026-12-26', items: [
    'No trecho com ciclo, a carreira original que você está repetindo fica iluminada, como um marca-texto amarelo, além do pontilhado, para o olho achar rápido.',
  ] },
  { v: '0.51.0', d: '2026-12-26', items: [
    'Trecho “até a medida” com ciclo: em “repita C2 a C5”, cada carreira mostra qual ela repete (C10 = C2, C11 = C3…), agrupadas por repetição, com “Agora: C12 → como a C4 · repetição 2, carreira 3 de 4” e o texto dessa carreira logo ali; a carreira original fica destacada na receita e a barra mostra “C12 · como C4”. A medida virou opcional (“📏 Anotar medida”), e terminar no meio de uma repetição pede confirmação.',
  ] },
  { v: '0.50.0', d: '2026-12-26', items: [
    'Início em grade, como no Android: segure um bloco para entrar no modo de edição e aparecer a grade de pontinhos. Arraste para qualquer casa (dá para deixar espaços vazios), toque num bloco para mostrar as alças e puxe para esticar ou encolher. Quem fica embaixo é empurrado. No celular a grade tem 4 colunas e no tablet 6 ou 8; cada tamanho de tela guarda a sua arrumação.',
  ] },
  { v: '0.49.2', d: '2026-12-26', items: [
    'Modo seguir: as carreiras concluídas continuam mostrando o número (com um ✓ pequeno no canto), e a tela não pisca mais ao rolar a receita.',
  ] },
  { v: '0.49.1', d: '2026-12-26', items: [
    'Depois de um trecho “até a medida”, as carreiras seguintes continuam a contagem real (se você foi até a C30, a próxima vira C31), na receita e na barra de baixo.',
  ] },
  { v: '0.49.0', d: '2026-12-26', items: [
    'Receitas por medida: escreva uma carreira como “C6-?:” (ou “C6-40 (?):”, com 40 de estimativa) para “repita até 40 cm”. No modo seguir, ela vira um espaço para marcar cada carreira feita com o +, anotar a medida em qualquer uma (o app mostra quanto falta para a meta escrita na carreira) e tocar em “Cheguei na medida” para seguir. No editor, o botão “+ C ?” escreve a carreira.',
  ] },
  { v: '0.48.0', d: '2026-12-26', items: [
    'Nova seção Medidas (no menu): anote suas medidas e as de outras pessoas, com data e dica de como medir cada uma, e crie medidas suas. No projeto, na aba Receita, o cartão Medidas traz as medidas de quem vai usar a peça, soma a folga e mostra o tamanho da peça em cm e, com a amostra, em pontos e carreiras. A calculadora de tamanho ganhou atalhos com essas medidas.',
  ] },
  { v: '0.47.0', d: '2026-12-25', items: [
    'Início editável direto na tela, como no Android: segure qualquer bloco para entrar no modo de edição. Arraste para mudar de lugar, toque ou arraste o ⇲ para deixar o bloco com meia largura ou largura inteira, × tira do início (com Desfazer), “+ Bloco” põe de volta e ⋯ abre os atalhos. Toque em Pronto para sair.',
  ] },
  { v: '0.46.3', d: '2026-12-25', items: [
    'O app agora gira: funciona na vertical e na horizontal (no celular e no tablet).',
  ] },
  { v: '0.46.2', d: '2026-12-25', items: [
    'Projetos: filtros separados para Em andamento, Pausados, Planejados e Finalizados (antes pausados e em andamento vinham juntos), cada um com a quantidade de projetos.',
  ] },
  { v: '0.46.1', d: '2026-12-24', items: [
    'Aba Trabalhar: o botão ‹ voltar fica fixo na barra de ferramentas, e a barra usa a largura toda quando o ☰ e a casinha se escondem ao rolar a receita.',
  ] },
  { v: '0.46.0', d: '2026-12-24', items: [
    'Sincronização completa: além de projetos, receitas e ideias, agora vão para o OneDrive o estoque (com fotos), os ajustes (tema, letra, régua, aviso de pausa…), paletas, categorias, catálogo, a posição em cada PDF, o progresso das partes e as fotos das etapas das receitas escritas. Fica num arquivo da pasta .mandalando do cofre, que o Obsidian não mostra. Na primeira vez, valem as escolhas do aparelho que já era usado.',
  ] },
  { v: '0.45.1', d: '2026-12-24', items: [
    '“Nuvem e sincronização” agora aparece sempre em Ajustes, sem precisar tocar 5 vezes na versão.',
  ] },
  { v: '0.45.0', d: '2026-12-24', items: [
    'Aviso de pausa durante a sessão: a cada 40 minutos (ou 30, 45, 60, 90) o app toca um “plim”, vibra e sugere uma pausa para alongar as mãos, com opções de 10 a 30 minutos. Na pausa o cronômetro para e avisa quando ela acabar. Com a tela apagada, vem por notificação. Ajuste em Ajustes → Contador e leitor.',
  ] },
  { v: '0.44.2', d: '2026-12-24', items: [
    'Aba Trabalhar: abre no começo da receita inteira, para rolar à vontade. Uma fileira de atalhos leva até cada parte, e “📍 Onde parei” volta para a carreira atual (também no modo seguir).',
  ] },
  { v: '0.44.1', d: '2026-12-24', items: [
    'Cartão “Continuar” da tela inicial: agora abre a página do projeto (na aba Trabalhar, quando ele segue uma receita escrita), e não o contador.',
  ] },
  { v: '0.44.0', d: '2026-12-24', items: [
    'Nova aba “Trabalhar” nos projetos que seguem uma receita escrita: a receita inteira dentro do projeto, para rolar e navegar, com a carreira atual em destaque e a barra com cronômetro, foto, − e +. É a primeira aba ao abrir o projeto; Contador, Diário, Fotos e Receita continuam ao lado.',
  ] },
  { v: '0.43.2', d: '2026-12-24', items: [
    'Receita feita a partir de uma ideia: “Salvar e terminar” agora leva para a página da receita, e não de volta para a ideia.',
  ] },
  { v: '0.43.1', d: '2026-12-24', items: [
    'Cronômetro na barra de baixo (modo seguir e leitor): os números não saem mais do botão.',
  ] },
  { v: '0.43.0', d: '2026-12-24', items: [
    'Partes independentes nas receitas escritas: cada parte (###) guarda o próprio progresso. Tocar numa carreira de outra parte só muda para ela, sem marcar o resto como feito; ao terminar uma parte, o + leva para a próxima que ainda falta. Vale também para o + do Contador.',
  ] },
  { v: '0.42.2', d: '2026-12-24', items: [
    'Inglês: traduzidos os textos que faltavam (telas vazias, instalação, capa, confirmações com números, avisos de arquivos, importação do Instagram com os nomes dos menus em inglês e os nomes automáticos dos projetos importados, título do backup).',
  ] },
  { v: '0.42.1', d: '2026-12-24', items: [
    'O pedido para a IA (transcrição do vídeo, só com o link, e tradução da receita) agora sai em inglês quando o app está em outro idioma que não o português.',
  ] },
  { v: '0.42.0', d: '2026-12-23', items: [
    'Cartão novo na tela inicial: “Seu crochê em números”, com Mês, Ano ou Sempre — tempo de crochê, sessões e média, projetos finalizados, dias seguidos (e o recorde), dia favorito, projeto com mais tempo, tempo médio por projeto, tipos finalizados — e um calendário das últimas 12 semanas, mais escuro nos dias de mais crochê. Dá para tirar ou mudar de lugar em “✎ Personalizar o início”.',
  ] },
  { v: '0.41.3', d: '2026-12-23', items: [
    'Pedido para IA em tutoriais de vários vídeos: quando não é o último vídeo, o botão “Colocar e ir para o vídeo N” cola a resposta na receita e já abre o pedido do vídeo seguinte, com o fim do texto para a IA continuar dali.',
  ] },
  { v: '0.41.2', d: '2026-12-23', items: [
    'Vídeos acrescentados numa ideia depois de escrever a receita agora passam para essa receita (e para as cópias dela, como a do projeto) ao salvar ou abrir a ideia.',
  ] },
  { v: '0.41.1', d: '2026-12-23', items: [
    'Campo “Mais vídeos”: o teclado agora mostra o Enter para pular de linha entre um link e outro (dá também para separar os links com espaço).',
  ] },
  { v: '0.41.0', d: '2026-12-23', items: [
    'Tutoriais em vários vídeos: na ideia e na receita, “Mais vídeos” guarda os links das partes 2, 3…; o “🤖 Pedido p/ IA” pergunta de qual vídeo é e já sugere o próximo, manda junto o fim do que está escrito para a IA continuar dali, e a resposta entra no fim da receita. Os minutos dos outros vídeos ficam como [v2 03:25]; no editor e no modo seguir, “▶ Vídeos” tem um botão por vídeo e tocar num minuto troca para o vídeo certo.',
  ] },
  { v: '0.40.4', d: '2026-12-23', items: [
    'Tema Vitral: as bolinhas e o contador “4/6” no cabeçalho laranja das partes agora são brancos, com mais contraste, e as bolinhas ficam centralizadas.',
  ] },
  { v: '0.40.3', d: '2026-12-23', items: [
    'Faixas de carreiras (C6-10) no modo seguir ganham uma bolinha por carreira: elas vão sendo marcadas com o contador, e tocar numa bolinha marca até ela (ou desmarca, se já estiver marcada).',
  ] },
  { v: '0.40.2', d: '2026-12-23', items: [
    'Faixas de carreiras: além de “C6-8:”, o app agora entende “C6,8:”, “C6-C8:”, “C6 a 8:”, “C6 até 8:”, “C6 ao C10:” e “C6—8:”. O modo seguir percorre cada carreira da faixa, e a próxima linha numerada continua do fim dela.',
  ] },
  { v: '0.40.1', d: '2026-12-23', items: [
    'Partes repetidas: as bolinhas agora aceitam toque (tocar numa vazia marca até ela; numa marcada, desmarca); tocar no número da carreira em que você está vale como “terminei” (igual ao +), então na última carreira do quadradinho a bolinha é marcada; e pular para outra parte antes de acabar as repetições pede confirmação, em vez de marcar tudo sem avisar.',
  ] },
  { v: '0.40.0', d: '2026-12-23', items: [
    'Modo seguir: botão 📏 liga a régua de leitura (a mesma do PDF, com a cor e o escurecer dos ajustes); ela fica parada na tela, o texto rola por baixo e dá para arrastá-la. Partes repetidas agora entendem “(fazer 6)”, “(faça 6)”, “(make 6)”, “(6x)” além de “(x6)”, e mostram uma bolinha por vez: as feitas ficam com ✓ e a atual em destaque.',
  ] },
  { v: '0.39.2', d: '2026-12-23', items: [
    'Converter a notação agora acerta a ordem das correntes: “ch 3” vira “3 corr” e “ch-2 sp” vira “esp de 2 corr” (e o contrário, do português para o inglês). Receitas que já ficaram com “corr 3” podem ser arrumadas: troque a notação para US e de volta para Português, e o app oferece “Arrumar”.',
  ] },
  { v: '0.39.1', d: '2026-12-23', items: [
    'Correção do modo seguir: a tela piscava ao rolar e o botão + da barra de baixo caía para outra linha (efeito da barra presa no topo da versão anterior).',
  ] },
  { v: '0.39.0', d: '2026-12-23', items: [
    'Receitas escritas: botão 🌐 no editor monta um pedido para uma IA traduzir a receita inteira (inglês US, inglês UK ou português), mantendo o formato do app; a tradução vira uma cópia (e o projeto em andamento pode passar a usá-la) ou troca o texto. E o pedido da transcrição, com notação US/UK, agora pede a receita toda em inglês, não só os pontos.',
  ] },
  { v: '0.38.3', d: '2026-12-23', items: [
    'Barra de pontos em inglês (US/UK): o botão “ch” agora escreve “ch-”, sem vírgula, para você completar com o número (ch-3) ou com “sp” (ch-sp). O próximo ponto entra depois com a vírgula normal.',
  ] },
  { v: '0.38.2', d: '2026-12-23', items: [
    'Modo seguir: a barra de cima (voltar, ▶ Vídeo, ✎ editar, aparência e tamanho da letra) fica presa no topo enquanto você rola a receita, e o vídeo aberto fica logo abaixo dela. O ‹ agora volta para o projeto.',
  ] },
  { v: '0.38.1', d: '2026-12-23', items: [
    '“✓ Salvar e terminar” no editor agora volta para a tela de onde você abriu o editor (por exemplo, o projeto com o cronômetro ligado), e não mais sempre para a página da receita.',
  ] },
  { v: '0.38.0', d: '2026-12-23', items: [
    'Pedido para IA: botão “🔗 Copiar pedido só com o link”, para o Gemini (ou outra IA que assiste vídeos), sem precisar da transcrição. Trocar a notação no editor agora oferece converter a receita inteira (pt ⇄ US ⇄ UK). A página do projeto mostra as marcações e anotações do PDF daquele projeto, que agora também vão na sincronização com o OneDrive. Nos ajustes (Contador e leitor), lembrete opcional de projetos parados, desligado por padrão.',
  ] },
  { v: '0.37.0', d: '2026-12-23', items: [
    'PDF aberto pelo projeto: marca-texto, lápis e anotações agora ficam só no projeto (começam com as da receita), sem mudar a original. Aberto pela página da receita, continuam na original. E novo botão “⧉ Duplicar” para fazer uma cópia separada da receita, já ligada ao projeto se quiser.',
  ] },
  { v: '0.36.1', d: '2026-12-23', items: [
    'Receitas escritas de vídeo: “🤖 Pedido p/ IA” no editor monta um pedido com a transcrição do vídeo para colar no Claude (ou outra IA), que devolve a receita no formato do app; depois é só colar a resposta de volta.',
  ] },
  { v: '0.36.0', d: '2026-12-23', items: [
    'Gráfico de símbolos: agora cada ponto sai do lugar onde é feito na carreira anterior (2 pontos no mesmo ponto viram um leque, “pular” deixa o espaço vazio, pontos “no espaço de corr” saem do meio das correntes), e cada anel mostra o número e a contagem de pontos.',
  ] },
  { v: '0.35.1', d: '2026-12-23', items: [
    'Inspirações: “📝 Escrever receita do vídeo” cria uma receita escrita com o nome, o link, a foto e as etiquetas da ideia e abre o editor com o vídeo em cima, para anotar enquanto assiste.',
  ] },
  { v: '0.35.0', d: '2026-12-23', items: [
    'Receitas escritas: “◎ Gráfico” monta o gráfico de símbolos da mandala a partir do texto, com um anel por carreira na cor da receita, os símbolos de cada ponto, zoom e legenda. Toque num anel para ver a carreira.',
  ] },
  { v: '0.34.0', d: '2026-12-22', items: [
    'Contador: “📏 Calcular tamanho” diz quantas carreiras faltam para chegar a uma medida (mandala redonda ou peça reta), quanto fio vai precisar e até que tamanho dá com o fio que você tem. Pode virar a meta de carreiras.',
  ] },
  { v: '0.33.1', d: '2026-12-22', items: [
    'Catálogo e portfólio: “Ver como fica” abre a prévia dentro do app (antes ficava em branco no app instalado); “Salvar PDF” monta um PDF de verdade, pronto para salvar ou enviar; e o arquivo para compartilhar ficou bem menor, com as fotos ajustadas para caber no WhatsApp.',
  ] },
  { v: '0.33.0', d: '2026-12-22', items: [
    'Receitas escritas: o cartão “Materiais no estoque” confere a lista de Materiais com o seu estoque (fio por marca, linha e cor; agulha pelo tamanho) e avisa quando falta ou tem pouco, inclusive em gramas. Aparece na receita e no projeto em andamento.',
  ] },
  { v: '0.32.5', d: '2026-12-22', items: [
    'Projetos: em “Selecionar”, agora dá para marcar todos (ou só os importados do Instagram) e excluir os selecionados de uma vez.',
  ] },
  { v: '0.32.4', d: '2026-12-22', items: [
    'Importação do Instagram: lê o arquivo HTML atual do Instagram (fotos sem pasta de mês, datas como “abr 26, 2024”). “Completar nomes, datas e fotos” junta num projeto só os projetos que uma versão antiga criou para cada foto de um mesmo post, e põe a data real.',
  ] },
  { v: '0.32.3', d: '2026-12-22', items: [
    'Importação do Instagram: “Completar nomes, datas e fotos” também repõe as fotos que faltam em projetos já importados (basta escolher o mesmo arquivo de novo). Quando só se sabe o mês do post, o nome fica “Projeto de janeiro de 2024”.',
  ] },
  { v: '0.32.2', d: '2026-12-22', items: [
    'Importação do Instagram: agora lê também o arquivo em HTML (o formato que o Instagram entrega quando não oferece escolha), com legenda e data de cada post. Projetos importados antes sem nome ou data podem ser completados com “Completar nomes e datas”.',
  ] },
  { v: '0.32.1', d: '2026-12-22', items: [
    'Projeto: botões de voltar e editar mais visíveis sobre a foto de capa.',
  ] },
  { v: '0.32.0', d: '2026-12-22', items: [
    'Retrospectiva: em Projetos, “✨ Retrospectiva” mostra o seu ano no crochê (projetos finalizados, horas, fotos, mês mais produtivo) e monta uma imagem com o mosaico dos projetos, pronta para postar.',
    'Formulário do projeto: “Receita salva” agora abre a lista das suas receitas com busca, em vez do menu comprido.',
  ] },
  { v: '0.31.3', d: '2026-12-22', items: [
    'Projeto: no cartão Receita, “📖 Escolher das minhas receitas” liga uma receita salva ao projeto (com busca). Bolinhas de escolha no tamanho certo.',
  ] },
  { v: '0.31.2', d: '2026-12-22', items: [
    'Projetos: toque em “Selecionar” na lista, marque vários e use “Juntar…” para deixar tudo num projeto só (você escolhe qual fica e o nome).',
  ] },
  { v: '0.31.1', d: '2026-12-22', items: [
    'Lista de projetos em grade: em “Ver:”, escolha Cartões ou grade só com fotos, 3 ou 4 por linha, com o nome em cima da foto. O app lembra a escolha.',
  ] },
  { v: '0.31.0', d: '2026-12-22', items: [
    'Contagem mais esperta: entende “ch 3 (conta como dc)”, “sk”/pular, “join”/fechar, “dc in next sc” (o sc é o lugar, não um ponto novo), “3 dc in each of next 2” e “sc2tog over next 2”. Contagens escritas como “(total = 92 hdc)” ou “[92 sts]” valem como a contagem da carreira.',
    'Imagem para postar: na aba Fotos do projeto, “✨ Imagem para postar” monta uma imagem para o Instagram (feed 4:5, quadrado ou stories), em moldura ou foto inteira, com o nome, “Feito à mão por” e sua marca. Compartilhe direto ou salve no celular.',
    'Juntar projetos: “Juntar com outro projeto” na página do projeto traz fotos, diário e notas de outro projeto. Na importação do Instagram, dá para juntar várias publicações num projeto só e ver a grade com nomes ou só fotos (3 ou 4 por linha).',
  ] },
  { v: '0.30.1', d: '2026-12-22', items: [
    'Novo título no PDF e na página exportada: “Receita de crochê” com enfeite, nome em letra elegante, assinatura e a foto de capa em círculo. Linhas dos Materiais com agulha, fio, tamanho e nível viram etiquetas embaixo do título.',
  ] },
  { v: '0.30.0', d: '2026-12-22', items: [
    'Importar do Instagram (Ajustes → Backup e dados): escolha o arquivo ZIP de “Baixar suas informações” do Instagram, marque os posts que são projetos e cada um vira um projeto finalizado, com as fotos, a data do post e a legenda. Tudo no celular, sem login.',
  ] },
  { v: '0.29.3', d: '2026-12-22', items: [
    'PDF da receita autoral: a foto de capa vai no topo, logo abaixo do nome; “Criação de” usa a sua assinatura (novo campo em Sua marca); logo e nome da marca no cabeçalho e no rodapé de todas as folhas.',
  ] },
  { v: '0.29.2', d: '2026-12-22', items: [
    'Sua marca: o logo também pode vir da nuvem (OneDrive, Google Drive) pelo botão “☁️ Nuvem e arquivos”.',
  ] },
  { v: '0.29.1', d: '2026-12-22', items: [
    'Fotos: botão “☁️ Nuvem e arquivos” no projeto, nas fotos da receita e nas Ideias. Abre os arquivos do celular, onde aparecem OneDrive, Google Drive e outros apps de nuvem instalados.',
  ] },
  { v: '0.29.0', d: '2026-12-22', items: [
    'Sua marca nas receitas autorais: nome, contato, aviso e logo no topo e no rodapé do PDF e da página exportada, com o número da página em cada folha. Crie em Ajustes → Você ou no próprio Exportar.',
    'Receitas ficam para escrever e guardar; o modo seguir agora abre pelo projeto (“Seguir a receita com o contador”). Na receita, “Começar projeto com esta receita” leva até lá.',
  ] },
  { v: '0.28.0', d: '2026-12-22', items: [
    'Passo de montagem: botão 🪡 no editor (ex.: “🪡 Costurar os braços entre R12 e R13”). No modo seguir, ao terminar a carreira de antes, aparece “Hora de montar” e o passo fica em destaque; numa parte “(x2)”, lembra nas duas vezes. Uma parte “### Montagem” no fim é lembrada quando tudo estiver feito.',
    'Modo seguir: a barra de baixo mostra a carreira em destaque e a parte repetida (Braço 2/2) numa linha menor. Linhas “R4:” vazias que sobram da numeração não contam mais como carreira.',
  ] },
  { v: '0.27.0', d: '2026-12-22', items: [
    'Tabela de cores: as linhas 🎨 viram um quadro no começo da receita (ex.: R1–5 Bege, R6 Marrom), separado por parte. Também sai no PDF.',
    'Amigurumi: botão 🧶 cria a lista de materiais no começo (Enter continua a lista). Partes com “(x2)” são percorridas 2 vezes no modo seguir, com “Braço 1/2” e “2/2”.',
  ] },
  { v: '0.26.2', d: '2026-12-22', items: [
    '“Exportar” → “Arquivo PDF” agora cria o PDF no próprio celular: depois é só tocar em “Abrir ou enviar…” (leitores de PDF, Drive, WhatsApp, e-mail) ou “Salvar no celular”. As fotos da receita saem junto; as sem carreira vão para “Fotos”, no fim.',
    'Foto da receita como capa: ao abrir uma foto, “Usar como capa da receita”. Botão “all around” (ou “em toda a volta”) na barra de pontos. Carreiras como C1 (português) e R1 (inglês).',
    'Contagem automática mais cuidadosa com “all around”: sem saber os pontos da carreira anterior, o app não chuta. A página da receita mostra “Visualização”, o cartão das receitas escritas ganhou capa com lápis, e o topo do projeto não tem mais o logo.',
  ] },
  { v: '0.26.1', d: '2026-12-22', items: [
    'No editor de receitas, “📷 Foto” embaixo: câmera ou galeria, a foto fica na carreira onde está o cursor. As fotos aparecem em miniatura no editor; tocar abre para girar, mudar de carreira ou tirar.',
  ] },
  { v: '0.26.0', d: '2026-12-22', items: [
    'Receitas escritas com três estilos (Blocos, Tabela e Lista), duas opções de cores (Paleta do app ou Vitral) e seis letras. Escolha em “Aa Aparência” na receita ou no modo seguir.',
    'Contagem de pontos: o app conta sozinho as carreiras simples (aparece com ≈), e o botão Σ escreve a contagem no fim da carreira.',
    'Novos recursos para escrever: 🎨 cor do fio (faixa colorida nas carreiras), * * repetições, ! ! avisos, [R2] para citar outra carreira, faixas como “Rnd 7-12” (o modo seguir conta uma por uma), partes com “(x2)” e a lista dos pontos usados com o significado. O “?” na barra explica tudo.',
    'Fotos dentro da receita: 📷 no editor ou no modo seguir guarda a foto ao lado da carreira. “Exportar” gera PDF ou página para compartilhar, com ou sem fotos.',
    'Editar o texto ficou mais fácil: toque no texto da receita, ou use ✎. “✓ Salvar e terminar” agora fica embaixo. Suas criações ficam na categoria “Minhas receitas”.',
    'Fotos do projeto: botão “📷 Tirar foto” para abrir a câmera, e ↺ ↻ para girar a foto.',
  ] },
  { v: '0.25.0', d: '2026-12-22', items: [
    'Barra de pontos: { } para comentários e dicas, que aparecem em itálico na receita.',
    'Receitas escritas: “Seguir a receita” mostra a carreira atual em destaque, ligada ao contador do projeto (+ desce para a próxima); toque numa carreira para pular até ela, A−/A+ muda a letra e a tela fica ligada. 📷 tira a foto da etapa.',
    'Vídeo dentro do app: com link do YouTube, “▶ Vídeo” abre o vídeo no editor e no modo seguir; “⏱ Anotar aqui” escreve o minuto em que o vídeo está, e tocar num minuto leva o vídeo até ele.',
    'Diário de testes nas suas criações: o que mudou, como ficou e fotos de cada teste. No editor, a barra de pontos fica sempre à vista com o teclado aberto.',
  ] },
  { v: '0.24.0', d: '2026-12-22', items: [
    'Receitas: “Escrever receita” no botão +, para anotar a receita de um vídeo ou aula (com crédito e link) ou uma criação sua. Barra de pontos (US, UK ou português), carreiras numeradas sozinhas, partes e minutos do vídeo que abrem no ponto certo.',
    'Início: o cartão “Vamos começar?” pode sair pelo ×.',
  ] },
  { v: '0.23.1', d: '2026-12-22', items: [
    'Início: novo bloco “Últimos projetos”. Ligue, tire ou mude de lugar em “Personalizar o início”.',
  ] },
  { v: '0.23.0', d: '2026-12-22', items: [
    'Catálogo e portfólio: escolha projetos e o que entra (fotos, descrição, materiais, preço, campos seus) e compartilhe uma página ou salve em PDF. Fica em Projetos.',
    'O ☰ e a casinha saem da frente quando você rola para baixo e voltam ao rolar para cima.',
  ] },
  { v: '0.22.2', d: '2026-12-22', items: [
    'Personalizar o início: arraste pela alça para mudar a ordem e use − e + para tirar e pôr de volta.',
    'Casinha abaixo do menu em todas as páginas, para voltar ao início com um toque.',
    'Botão do menu nas cores da paleta, sem cobrir a mandala.',
  ] },
  { v: '0.22.0', d: '2026-12-22', items: [
    'Listas mais enxutas: o + no cabeçalho reúne as opções de adicionar, e ordem e etiquetas viraram botões pequenos.',
    'Receitas e ideias também em lista compacta: toque no botão ao lado de Selecionar.',
    'Capa da receita: a primeira página do PDF é o padrão, mas dá para usar uma imagem sua em Editar.',
  ] },
  { v: '0.21.0', d: '2026-12-22', items: [
    'Menu novo: o botão no canto de cima abre a lista de seções, no lugar da barra de baixo.',
    'Início do seu jeito: escolha os blocos, a ordem e os atalhos em “Personalizar o início”.',
    'Estoque de fios, agulhas e aviamentos, com leitor de código de barras pela câmera.',
    'Baixa automática: o material escolhido no projeto sai do estoque ao salvar.',
  ] },
  { v: '0.20.0', d: '2026-12-23', items: [
    'Mandarim, russo e japonês: escolha o idioma em Ajustes → Você.',
  ] },
  { v: '0.19.0', d: '2026-12-23', items: [
    'Espanhol: escolha o idioma em Ajustes → Você.',
    'O app começa sem categorias: crie as suas como quiser. Quem já usava o app continua com as categorias que tinha.',
  ] },
  { v: '0.18.0', d: '2026-12-23', items: [
    'O app agora em inglês: escolha o idioma em Ajustes → Você. As notas do Obsidian continuam em português.',
  ] },
  { v: '0.17.0', d: '2026-12-22', items: [
    'Lápis no leitor de receitas: escreva ou desenhe direto na página, em 5 cores.',
    'Borracha: toque ou passe o dedo sobre uma marcação ou desenho para apagar (com Desfazer).',
    'Os desenhos também vão para a seção Anotações da nota no Obsidian.',
    'Botão “Apagar todas” no quadro de marcações da receita (0.17.1).',
  ] },
  { v: '0.16.1', d: '2026-12-22', items: [
    'Receitas e ideias em ordem alfabética dentro das categorias.',
    'Escolha a ordem: A–Z, Z–A, mais novas, mais antigas ou Repetidas (mostra lado a lado as que parecem iguais, para excluir as que sobram).',
  ] },
  { v: '0.16.0', d: '2026-12-22', items: [
    'Função Negócios (opcional): ligue em Ajustes → Negócios para calcular o preço das peças, o valor da sua hora e cuidar das encomendas.',
  ] },
  { v: '0.15.1', d: '2026-12-22', items: [
    'Marcações e anotações das receitas vão para o OneDrive e aparecem no Obsidian, numa seção “Anotações” no fim da nota da receita.',
    'Dá para corrigir o texto de uma anotação no Obsidian: a mudança volta para o app.',
  ] },
  { v: '0.15.0', d: '2026-12-22', items: [
    'Novidades da versão: aparecem uma vez depois de cada atualização e ficam em Ajustes → Sobre.',
    'Ao abrir uma categoria, aparece quantas receitas ou ideias ela tem. Com busca ou etiqueta, mostra quantas sobraram (ex.: “2 de 12 receitas”).',
  ] },
  { v: '0.14.1', d: '2026-12-22', items: [
    'Compartilhar várias notas do Samsung Notes de uma vez: todos os PDFs entram, mesmo sem “.pdf” no nome.',
    'Compartilhar várias fotos de uma vez cria uma ideia para cada foto.',
    'O app avisa quando recebe algo que não consegue usar, como um arquivo .zip.',
  ] },
  { v: '0.14.0', d: '2026-12-22', items: [
    'Marca-texto no leitor de receitas, com 5 cores.',
    'Anotações: toque num trecho marcado para escrever. A página da receita lista as anotações, com o botão Ver.',
  ] },
  { v: '0.13.5', d: '2026-12-22', items: [
    'Régua de leitura com cor, altura e a opção de escurecer o resto da página (Ajustes → Contador e leitor).',
  ] },
  { v: '0.13.3', d: '2026-12-22', items: [
    'O botão Contador abre o projeto em andamento. Sem projeto, abre um contador livre, que pode virar projeto depois.',
  ] },
  { v: '0.13.2', d: '2026-12-22', items: [
    'Tamanho das letras: pequena, normal, grande ou maior (Ajustes → Aparência).',
  ] },
  { v: '0.13.1', d: '2026-12-22', items: [
    'Editar o mesmo projeto em dois aparelhos: agora vale sempre a edição mais recente.',
  ] },
  { v: '0.13.0', d: '2026-12-22', items: [
    'Ajustes organizados por assunto.',
    'Tema claro, escuro ou automático.',
    'Criar minha paleta: escolha 4 cores ou pegue as cores de uma foto.',
    'Leitor de receitas no modo escuro e vibração ao contar.',
    '“+ Várias fotos” nas Ideias.',
    'Categorias em ordem alfabética.',
  ] },
  { v: '0.12.0', d: '2026-12-21', items: [
    'Organizar etiquetas: corrigir, juntar e apagar.',
    'Mudar as etiquetas de várias ideias ou receitas de uma vez.',
  ] },
  { v: '0.11.0', d: '2026-12-21', items: [
    'Página para organizar categorias, com capas e desenhos.',
    'Receitas recentes na página inicial.',
    'Importar vários PDFs como partes de uma receita só.',
  ] },
  { v: '0.10.0', d: '2026-12-21', items: [
    'Receitas em partes: vários PDFs numa receita, com o leitor passando de uma parte para a outra.',
  ] },
  { v: '0.9.0', d: '2026-12-21', items: [
    'Receitas em PDF, com leitor, régua e contador.',
    'Selecionar vários itens de uma vez.',
    'Receber PDFs pelo Compartilhar do Android.',
  ] },
  { v: '0.8.0', d: '2026-12-21', items: ['Ideias organizadas por categoria, com sugestão de etiquetas.'] },
  { v: '0.7.0', d: '2026-12-21', items: ['Sincronização com o OneDrive e o Obsidian.'] },
];
const num = v => v.split('.').map(Number);
export const newer = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
