/**
 * Export-only Continente Online sanitizer, alias & search-hint mappings.
 *
 * These rules are applied ONLY when generating the ChatGPT / Continente prompt —
 * they never alter how ingredients are stored or displayed in the app UI.
 *
 * Pipeline order:
 *  1. `sanitizeContinenteItemName` strips recipe prep notes & size adjectives.
 *  2. `normalizeContinenteKey` lowercases and strips diacritics for matching.
 *  3. Exact alias match -> safe prefix/contains fallback -> "A ou B" rewrite -> sanitized display name.
 */

export function normalizeContinenteKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const PREP_PHRASE_PATTERNS: RegExp[] = [
  // Cut/shape phrases: "em cubos", "em meias-luas finas", "em floretes pequenos", "em tiras e cubinhos", etc.
  /(?<![\p{L}\p{N}-])(?:em|aos?|[aà]s)\s+(?:cubos|cubinhos|meias-luas|floretes|rodelas|tiras|peda[cç]os|pedacinhos|gomos|palitos|quartos|lascas)(?:\s+e\s+(?:cubos|cubinhos|meias-luas|floretes|rodelas|tiras|peda[cç]os|pedacinhos|gomos|palitos|quartos|lascas))?(?:\s+(?:muito\s+pequen[ao]s?|pequen[ao]s?|fin[ao]s?|gross[ao]s?|maci[ao]s?))?(?![\p{L}\p{N}-])/giu,
  // Preparation & qualifier phrases
  /(?<![\p{L}\p{N}-])descascad[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])(?:finamente\s+|muito\s+bem\s+|bem\s+)?fatiad[ao]s?(?:\s+fin[ao]s?|\s+finamente)?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])laminad[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])esmagad[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])(?:e\s+)?espremid[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])lavad[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])(?:muito\s+bem\s+|bem\s+)?escorrid[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])muito\s+bem(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])cru[as]?\s+limp[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])sem\s+sulfitos(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])sem\s+espinhas(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])com\s+casca(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])m[eé]di[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])grandes?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])pequen[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])cremos[ao]s?(?![\p{L}\p{N}-])/giu,
];

const CHOPPED_PATTERN =
  /(?<![\p{L}\p{N}-])(?:finamente\s+|muito\s+bem\s+|bem\s+)?picad[ao]s?(?:\s+fin[ao]s?|\s+finamente)?(?![\p{L}\p{N}-])/giu;

const GRATED_PATTERN =
  /(?<![\p{L}\p{N}-])(?:finamente\s+)?ralad[ao]s?(?:\s+fin[ao]s?|\s+finamente)?(?![\p{L}\p{N}-])/giu;

/**
 * Strips recipe preparation modifiers, parenthetical prep notes, and size
 * adjectives from an ingredient name before Continente alias lookup or export.
 */
export function sanitizeContinenteItemName(rawName: string): string {
  const trimmed = rawName.trim();
  if (!trimmed) return trimmed;

  // 1. Strip parenthetical prep notes such as "(raspa e sumo)", "(escorrido)", "(sem espinhas)"
  let cleaned = trimmed.replace(/\s*\([^)]*\)/g, ' ');

  // 2. Strip general prep phrases & size adjectives
  for (const pattern of PREP_PHRASE_PATTERNS) {
    cleaned = cleaned.replace(pattern, ' ');
  }

  // 3. Strip "picado/a(s)" unless referring to minced meat ("carne picada")
  if (!/\bcarne\b/i.test(normalizeContinenteKey(cleaned))) {
    cleaned = cleaned.replace(CHOPPED_PATTERN, ' ');
  }

  // 4. Strip "ralado/a(s)" unless referring to breadcrumbs ("pão ralado")
  if (!/\bpao\s+ralado\b/i.test(normalizeContinenteKey(cleaned))) {
    cleaned = cleaned.replace(GRATED_PATTERN, ' ');
  }

  // 5. Collapse whitespace and trim dangling punctuation or trailing conjunctions
  cleaned = cleaned
    .replace(/\s+/g, ' ')
    .replace(/\s*[,;—–-]+\s*$/g, '')
    .replace(/^\s*[,;—–-]+\s*/g, '')
    .trim();

  if (cleaned !== trimmed) {
    cleaned = cleaned.replace(/\s+(?:e|ou|de|com)$/iu, '').trim();
  }

  return cleaned || trimmed;
}

/**
 * Exact normalized-name overrides (case- and accent-insensitive), checked
 * against the sanitized ingredient name.
 */
export const CONTINENTE_EXACT_ALIASES: Record<string, string> = {
  // Collision-prone fresh produce & aromatics
  cebola: 'Cebola fresca (hortícolas, NÃO bolachas nem frita)',
  cebolas: 'Cebola fresca (hortícolas, NÃO bolachas nem frita)',
  'cebola inteira': 'Cebola fresca (hortícolas, NÃO bolachas nem frita)',
  alho: 'Alho seco fresco (hortícolas, NÃO em pó nem pasta)',
  'dentes de alho': 'Alho seco fresco (hortícolas, NÃO em pó nem pasta)',
  'dente de alho': 'Alho seco fresco (hortícolas, NÃO em pó nem pasta)',
  gengibre: 'Gengibre fresco inteiro (hortícolas)',
  'gengibre fresco': 'Gengibre fresco inteiro (hortícolas)',

  // Fish & seafood
  'miolo de camarao': 'Miolo de camarão ultracongelado (congelados)',
  'postas de bacalhau': 'Postas de bacalhau demolhado ultracongelado',
  'postas de bacalhau demolhado': 'Postas de bacalhau demolhado ultracongelado',
  bacalhau: 'Postas de bacalhau demolhado ultracongelado',
  'lombos de pescada': 'Lombos de pescada ultracongelados',
  'lombos de salmao':
    'Lombos de salmão frescos ou ultracongelados (não fumado)',

  // Meat
  'coxas de frango sem pele':
    'Coxas de frango frescas (se não houver sem pele, escolher normais)',
  'coxas ou pernas de frango sem pele':
    'Coxas de frango frescas (se não houver sem pele, escolher normais)',
  'coxas de frango sem osso nem pele':
    'Coxas de frango frescas (se não houver sem pele, escolher normais)',
  'coxas de frango sem pele nem osso':
    'Coxas de frango frescas (se não houver sem pele, escolher normais)',
  'coxas de pato ou frango desfiado':
    'Coxas de frango ou peito de frango fresco (inteiro, para cozinhar/desfiar)',

  // Spices, pantry & collision-prone culinary staples
  curcuma: 'Curcuma ou Açafrão-das-Índias moído (especiarias)',
  'curcuma moida': 'Curcuma ou Açafrão-das-Índias moído (especiarias)',
  'curcuma em po': 'Curcuma ou Açafrão-das-Índias moído (especiarias)',
  'pimentao-doce': 'Pimentão-doce / colorau (especiarias)',
  'pimentao doce': 'Pimentão-doce / colorau (especiarias)',
  'pimentao-doce suave': 'Pimentão-doce / colorau (especiarias)',
  'pimentao doce suave': 'Pimentão-doce / colorau (especiarias)',
  colorau: 'Pimentão-doce / colorau (especiarias)',
  'leite de coco':
    'Leite de coco para cozinhar (lata/pacote de mercearia, NÃO cosmético nem óleo capilar)',
  'leite de coco gordo':
    'Leite de coco para cozinhar (lata/pacote de mercearia, NÃO cosmético nem óleo capilar)',
  'arroz basmati':
    'Arroz basmati seco em grão 500g–1kg (NÃO pronto a comer / micro-ondas)',
  'arroz carolino':
    'Arroz carolino seco em grão 1kg (ou bomba; NÃO pronto a comer)',
  'arroz carolino ou bomba':
    'Arroz carolino seco em grão 1kg (ou bomba; NÃO pronto a comer)',
  'alperces secos': 'Alperces secos ou damascos secos (frutos secos)',
  'tomate triturado sem sal':
    'Tomate triturado ou polpa de tomate natural (preferir sem sal adicionado; se não existir, tomate triturado simples)',
};

/**
 * Safe prefix/keyword fallback overrides checked when no exact alias matches.
 * Keep entries specific enough to avoid unintended matches (e.g. never match
 * "cebola roxa" as "cebola" or "alho-francês" as "alho").
 */
export const CONTINENTE_CONTAINS_ALIASES: Array<{
  match: string;
  target: string;
  startsWithOnly?: boolean;
}> = [
  {
    match: 'lombos de salmao',
    target: 'Lombos de salmão frescos ou ultracongelados (não fumado)',
  },
  {
    match: 'coxas de frango sem pele',
    target: 'Coxas de frango frescas (se não houver sem pele, escolher normais)',
  },
  {
    match: 'tomate triturado sem sal',
    target:
      'Tomate triturado ou polpa de tomate natural (preferir sem sal adicionado; se não existir, tomate triturado simples)',
  },
  {
    match: 'miolo de camarao',
    target: 'Miolo de camarão ultracongelado (congelados)',
  },
  {
    match: 'curcuma',
    target: 'Curcuma ou Açafrão-das-Índias moído (especiarias)',
  },
  {
    match: 'leite de coco',
    target:
      'Leite de coco para cozinhar (lata/pacote de mercearia, NÃO cosmético nem óleo capilar)',
    startsWithOnly: true,
  },
  {
    match: 'postas de bacalhau',
    target: 'Postas de bacalhau demolhado ultracongelado',
  },
  {
    match: 'alperces secos',
    target: 'Alperces secos ou damascos secos (frutos secos)',
  },
  {
    match: 'pimentao-doce',
    target: 'Pimentão-doce / colorau (especiarias)',
  },
  {
    match: 'pimentao doce',
    target: 'Pimentão-doce / colorau (especiarias)',
  },
  {
    match: 'dentes de alho',
    target: 'Alho seco fresco (hortícolas, NÃO em pó nem pasta)',
  },
];

/**
 * Resolves an ingredient name into a Continente-catalog-friendly search hint:
 *  1. Sanitizes recipe prep descriptors and parenthetical notes.
 *  2. Checks exact alias table, then safe keyword/canonical fallbacks.
 *  3. Falls back to rewriting "A ou B" as "A (ou alternativa: B)" so the
 *     assistant picks one item instead of pausing to ask.
 */
export function resolveContinenteItemName(rawName: string): string {
  const sanitized = sanitizeContinenteItemName(rawName);
  if (!sanitized) return sanitized;

  const normalized = normalizeContinenteKey(sanitized);

  const exactMatch = CONTINENTE_EXACT_ALIASES[normalized];
  if (exactMatch) {
    return exactMatch;
  }

  for (const rule of CONTINENTE_CONTAINS_ALIASES) {
    if (rule.startsWithOnly) {
      if (normalized.startsWith(rule.match)) {
        return rule.target;
      }
    } else if (normalized.includes(rule.match)) {
      return rule.target;
    }
  }

  // Fallback heuristic: rewrite "A ou B" -> "A (ou alternativa: B)"
  const orMatch = sanitized.match(/^(.+?)\s+ou\s+(.+)$/i);
  if (orMatch) {
    const primary = orMatch[1].trim();
    const alternative = orMatch[2].trim();
    if (primary && alternative) {
      return `${primary} (ou alternativa: ${alternative})`;
    }
  }

  return sanitized;
}
