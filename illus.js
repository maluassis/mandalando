// Ilustrações das categorias (traço simples, nas cores da paleta). Escolhidas pelo nome da categoria.
// Cada desenho usa viewBox 0 0 120 120; "t" é uma textura de pontos de crochê (tracejado).
const P = {
  casaco: `<path d="M44 22 L30 28 L14 94 L28 97 L36 52 L36 100 L84 100 L84 52 L92 97 L106 94 L90 28 L76 22 Q60 38 44 22Z"/><path d="M60 34 V100"/><path class="t" d="M42 58 H54 M66 58 H78 M42 72 H54 M66 72 H78 M42 86 H54 M66 86 H78 M16 85 L30 88 M104 85 L90 88"/><circle cx="56" cy="50" r="2" class="f"/><circle cx="56" cy="64" r="2" class="f"/><circle cx="56" cy="78" r="2" class="f"/>`,
  blusa: `<path d="M46 26 Q60 36 74 26 L90 32 L98 50 L86 54 L84 46 L84 92 L36 92 L36 46 L34 54 L22 50 L30 32Z"/><path class="t" d="M42 58 Q60 66 78 58 M42 70 Q60 78 78 70 M42 82 Q60 90 78 82"/>`,
  saia: `<path d="M40 30 H80 L98 92 Q60 102 22 92Z"/><path d="M40 38 H80"/><path class="t" d="M44 52 L38 90 M60 52 V96 M76 52 L82 90"/><path class="t" d="M32 70 Q60 78 88 70"/>`,
  vestido: `<path d="M48 18 L52 32 Q60 36 68 32 L72 18"/><path d="M50 32 L44 52 Q60 58 76 52 L70 32"/><path d="M44 52 L26 100 Q60 108 94 100 L76 52"/><path class="t" d="M36 74 Q60 82 84 74 M30 88 Q60 96 90 88"/>`,
  amigurumi: `<circle cx="60" cy="50" r="24"/><circle cx="40" cy="30" r="8"/><circle cx="80" cy="30" r="8"/><circle cx="51" cy="47" r="2.5" class="f"/><circle cx="69" cy="47" r="2.5" class="f"/><path d="M55 57 Q60 62 65 57"/><path d="M42 72 Q36 98 50 100 H70 Q84 98 78 72"/><path class="t" d="M48 84 H72"/>`,
  mandala: `<circle cx="60" cy="60" r="10"/><circle cx="60" cy="60" r="22" class="t"/><circle cx="60" cy="60" r="40"/><path d="M60 20 Q68 30 60 38 Q52 30 60 20Z M60 100 Q68 90 60 82 Q52 90 60 100Z M20 60 Q30 52 38 60 Q30 68 20 60Z M100 60 Q90 52 82 60 Q90 68 100 60Z M32 32 Q44 36 44 44 Q36 44 32 32Z M88 32 Q76 36 76 44 Q84 44 88 32Z M32 88 Q44 84 44 76 Q36 76 32 88Z M88 88 Q76 84 76 76 Q84 76 88 88Z"/>`,
  bolsa: `<path d="M42 44 Q42 20 60 20 Q78 20 78 44"/><path d="M24 44 H96 L88 98 H32Z"/><path class="t" d="M30 58 H90 M32 72 H88 M34 86 H86"/>`,
  touca: `<circle cx="60" cy="24" r="9"/><path d="M28 80 Q26 36 60 34 Q94 36 92 80"/><rect x="24" y="80" width="72" height="16" rx="5"/><path class="t" d="M34 80 V96 M46 80 V96 M58 80 V96 M70 80 V96 M82 80 V96"/><path class="t" d="M40 66 Q60 58 80 66"/>`,
  cachecol: `<path d="M34 24 Q60 36 86 24 L86 38 Q60 50 34 38Z"/><path d="M40 40 L34 92 H52 L56 44"/><path class="t" d="M36 60 H54 M35 74 H53"/><path d="M34 92 L32 102 M40 92 L39 102 M46 92 L46 102 M52 92 L53 102"/>`,
  manta: `<rect x="20" y="24" width="80" height="72" rx="6"/><path class="t" d="M20 48 H100 M20 72 H100 M46 24 V96 M74 24 V96"/><circle cx="33" cy="36" r="5"/><circle cx="60" cy="60" r="5"/><circle cx="87" cy="84" r="5"/><circle cx="87" cy="36" r="5"/><circle cx="33" cy="84" r="5"/>`,
  quadrado: `<rect x="20" y="20" width="80" height="80" rx="5"/><ellipse cx="44" cy="29" rx="2.6" ry="5"/><ellipse cx="44" cy="91" rx="2.6" ry="5"/><ellipse cx="29" cy="44" rx="5" ry="2.6"/><ellipse cx="91" cy="44" rx="5" ry="2.6"/><ellipse cx="60" cy="29" rx="2.6" ry="5"/><ellipse cx="60" cy="91" rx="2.6" ry="5"/><ellipse cx="29" cy="60" rx="5" ry="2.6"/><ellipse cx="91" cy="60" rx="5" ry="2.6"/><ellipse cx="76" cy="29" rx="2.6" ry="5"/><ellipse cx="76" cy="91" rx="2.6" ry="5"/><ellipse cx="29" cy="76" rx="5" ry="2.6"/><ellipse cx="91" cy="76" rx="5" ry="2.6"/><rect x="40" y="40" width="40" height="40" rx="3" class="t"/><circle cx="60" cy="60" r="7"/><path d="M27 27 L33 33 M93 27 L87 33 M27 93 L33 87 M93 93 L87 87"/>`,
  tapete: `<ellipse cx="60" cy="66" rx="46" ry="28"/><ellipse cx="60" cy="66" rx="32" ry="19" class="t"/><ellipse cx="60" cy="66" rx="18" ry="10"/><path d="M14 66 H8 M106 66 H112"/>`,
  sapatinho: `<path d="M38 26 H62 V66 Q84 64 96 78 Q100 92 84 94 H40 Q30 94 32 80Z"/><path class="t" d="M38 40 H62 M38 52 H62"/><path d="M36 26 Q50 18 64 26"/>`,
  flor: `<circle cx="60" cy="52" r="9"/><path d="M60 43 Q50 24 60 18 Q70 24 60 43Z M69 52 Q88 42 94 52 Q88 62 69 52Z M51 52 Q32 42 26 52 Q32 62 51 52Z M66 59 Q80 76 74 82 Q64 80 66 59Z M54 59 Q40 76 46 82 Q56 80 54 59Z"/><path d="M60 62 Q58 84 60 104"/><path d="M60 88 Q72 80 80 84 Q72 94 60 92"/>`,
  novelo: `<circle cx="54" cy="62" r="30"/><path class="t" d="M30 46 Q54 54 78 44 M26 62 Q54 72 82 60 M30 80 Q54 88 76 78"/><path d="M40 36 Q60 62 44 90 M64 34 Q76 62 62 92"/><path d="M84 62 Q104 66 100 90 Q98 104 84 102"/><path d="M96 24 L80 50"/><path d="M96 24 Q100 18 104 22"/>`,
};
// palavras do nome → desenho (sem acento, minúsculas)
const RULES = [
  [/casac|casaq|cardig|jaquet|kimono|colete|sueter|sweater|tricot|agasalh/, 'casaco'],
  [/blus|top|cropped|camis|regata|body/, 'blusa'],
  [/saia/, 'saia'],
  [/vestid|saida de praia/, 'vestido'],
  [/amigurum|bich|boneca|urso|polvo|brinqued/, 'amigurumi'],
  [/mandala|doily|centro de mesa|toalh/, 'mandala'],
  [/bols|cest|necessair|sacol|carteira/, 'bolsa'],
  [/touca|gorro|chapeu|boina|bone|turbante/, 'touca'],
  [/cachecol|gola|echarpe|xale|poncho|cachen/, 'cachecol'],
  [/manta|cobert|colcha/, 'manta'],
  [/quadrad|square|granny/, 'quadrado'],
  [/tapet|almofad|decor|\bcasa\b/, 'tapete'],
  [/sapat|meia|pantuf|chinel|bota|luva|bebe/, 'sapatinho'],
  [/flor|aplica|folha|broche/, 'flor'],
];
const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function illusFor(name) {
  const n = plain(name);
  return (RULES.find(([re]) => re.test(n)) || [, 'novelo'])[1];
}
export function illusSvg(name, cls = 'cillus') {
  const k = P[name] ? name : illusFor(name);
  return `<svg class="${cls}" viewBox="0 0 120 120" aria-hidden="true" data-illus="${k}">${P[k]}</svg>`;
}
export const ILLUS_KEYS = Object.keys(P);
