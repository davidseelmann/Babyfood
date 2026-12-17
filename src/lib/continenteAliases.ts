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
  // Cut/shape phrases: "em cubos", "em juliana fina", "em meias-luas finas", "em floretes pequenos", "em tiras e cubinhos", etc.
  /(?<![\p{L}\p{N}-])em\s+juliana(?:\s+fin[ao])?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])(?:em|aos?|[aà]s)\s+(?:cubos|cubinhos|meias-luas|floretes|rodelas|tiras|peda[cç]os|pedacinhos|gomos|palitos|quartos|lascas)(?:\s+e\s+(?:cubos|cubinhos|meias-luas|floretes|rodelas|tiras|peda[cç]os|pedacinhos|gomos|palitos|quartos|lascas))?(?:\s+(?:muito\s+pequen[ao]s?|pequen[ao]s?|fin[ao]s?|gross[ao]s?|maci[ao]s?))?(?![\p{L}\p{N}-])/giu,
  // Preparation & qualifier phrases
  /(?<![\p{L}\p{N}-])descascad[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])(?:finamente\s+|muito\s+bem\s+|bem\s+)?fatiad[ao]s?(?:\s+fin[ao]s?|\s+finamente)?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])laminad[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])esmagad[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])(?:e\s+)?espremid[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])lavad[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])(?:muito\s+bem\s+|bem\s+)?escorrid[ao]s?(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])(?:muito\s+)?bem\s+(?=demolhad)/giu,
  /(?<![\p{L}\p{N}-])muito\s+bem(?![\p{L}\p{N}-])/giu,
  /(?<![\p{L}\p{N}-])madur[ao]s?(?![\p{L}\p{N}-])/giu,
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

  // 3. Strip "picado/a(s)" unless referring to minced meat ("carne picada", "peru picado", etc.)
  if (
    !/\b(?:carne|peru|frango|vaca|novilho|porco|vitela)\b/i.test(
      normalizeContinenteKey(cleaned),
    )
  ) {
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
 *
 * Values MUST be clean, real Continente Portugal catalog search terms with NO
 * negative parenthetical clauses (all negative guardrails live in the prompt header).
 */
export const CONTINENTE_EXACT_ALIASES: Record<string, string> = {
  // Fresh produce & aromatics
  cebola: 'Cebola nacional',
  cebolas: 'Cebola nacional',
  'cebola inteira': 'Cebola nacional',
  alho: 'Alho seco',
  'dentes de alho': 'Alho seco',
  'dente de alho': 'Alho seco',
  'couve-galega': 'Couve caldo verde',
  'couve galega': 'Couve caldo verde',
  espinafres: 'Espinafres em folha frescos',
  'espinafres frescos': 'Espinafres em folha frescos',
  espinafre: 'Espinafres em folha frescos',
  'espinafre fresco': 'Espinafres em folha frescos',
  gengibre: 'Gengibre fresco',
  'gengibre fresco': 'Gengibre fresco',

  // Fish & seafood
  'miolo de camarao': 'Miolo de camarão ultracongelado',
  'bacalhau desfiado demolhado': 'Bacalhau desfiado demolhado ultracongelado',
  'bacalhau desfiado': 'Bacalhau desfiado demolhado ultracongelado',
  'postas de bacalhau': 'Postas de bacalhau demolhado ultracongelado',
  'postas de bacalhau demolhado': 'Postas de bacalhau demolhado ultracongelado',
  bacalhau: 'Postas de bacalhau demolhado ultracongelado',
  'lombos de pescada': 'Lombos de pescada ultracongelados (ou filetes de pescada)',
  'lombos ou filetes de pescada':
    'Lombos de pescada ultracongelados (ou filetes de pescada)',
  'lombos de salmao': 'Lombos de salmão ultracongelados ou frescos',
  'filetes de dourada': 'Filetes de dourada frescos ou ultracongelados',
  'lombos de robalo': 'Filetes ou lombos de robalo frescos ou ultracongelados',
  'filetes de linguado': 'Filetes de linguado ou solha ultracongelados',
  'filetes de truta': 'Filetes de truta frescos',
  'sardinhas em conserva em azeite ou agua': 'Sardinhas em conserva em azeite',
  'sardinhas em conserva em azeite': 'Sardinhas em conserva em azeite',
  'polvo cozido tenro': 'Polvo cozido refrigerado ou ultracongelado',
  'tiras de choco limpo': 'Tiras de choco limpo ultracongeladas',
  'miolo de mexilhao cozido ultracongelado': 'Miolo de mexilhão cozido ultracongelado',
  'miolo de ameijoa cozido ultracongelado': 'Miolo de amêijoa ultracongelado',
  'lombos de corvina': 'Lombos de corvina ultracongelados ou frescos',
  'filetes ou lombos de pargo': 'Filetes de pargo frescos ou ultracongelados',

  // Meat
  'carne de peru picada':
    'Picado de peru (ou carne picada de frango / peito de peru)',
  'peru picado': 'Picado de peru (ou carne picada de frango / peito de peru)',
  'lombinho de porco limpo': 'Lombinho de porco fresco',
  'lombinho de porco': 'Lombinho de porco fresco',
  'carne de porco picada magra': 'Carne picada de porco',
  'coelho partido limpos': 'Coelho partido fresco',
  'coelho partido': 'Coelho partido fresco',
  'carne de borrego limpa para estufar': 'Borrego para estufar',
  'carne de pato cozida e desfiada': 'Pernas de pato ou pato desfiado',
  'peito de frango desfiado cozido': 'Peito de frango fresco',
  'peito de frango cozido': 'Peito de frango fresco',
  'frango desfiado cozido': 'Peito de frango fresco',
  'frango desfiado': 'Peito de frango fresco',
  'coxas de frango': 'Coxas de frango frescas',
  'coxas de frango sem pele': 'Coxas de frango frescas',
  'coxas ou pernas de frango sem pele': 'Coxas de frango frescas',
  'coxas de frango sem osso nem pele': 'Coxas de frango frescas',
  'coxas de frango sem pele nem osso': 'Coxas de frango frescas',
  'coxas de pato ou frango desfiado': 'Coxas de frango ou peito de frango fresco',

  // Dairy & Eggs (unify egg variants so post-normalization merging sums them into a single egg-pack line)
  ovo: 'Ovos',
  ovos: 'Ovos',
  'ovos m': 'Ovos',
  'ovos l': 'Ovos',
  'ovos xl': 'Ovos',
  'ovos s': 'Ovos',
  'ovos frescos': 'Ovos',
  'ovos cozidos': 'Ovos',
  'ovo batido': 'Ovos',
  'requeijao para barrar': 'Queijo creme natural (ou requeijão tradicional)',
  'queijo cottage natural': 'Queijo cottage natural',
  'kefir natural sem acucar': 'Kefir natural sem açúcar',
  'manteiga clarificada': 'Manteiga clarificada ghee',
  'tofu firme natural': 'Tofu natural',
  'tofu natural macio ou firme': 'Tofu natural',

  // Bakery
  'pao alentejano / mistura': 'Pão alentejano',
  'pao alentejano/mistura': 'Pão alentejano',
  'pao alentejano ou mistura': 'Pão alentejano',
  'tortilhas macias de trigo': 'Tortilhas de trigo',
  'tortilha macia de trigo': 'Tortilhas de trigo',
  'paes pita macios': 'Pão pita',
  'fatias de pao de centeio ou mistura': 'Pão de centeio fatiado',
  'fatias de pao de espelta ou integral': 'Pão integral ou de espelta fatiado',

  // Juices & beverages
  'sumo de laranja natural': 'Sumo de laranja natural 100%',

  // Spices, pantry & culinary staples
  curcuma: 'Açafrão-das-Índias moído (curcuma)',
  'curcuma moida': 'Açafrão-das-Índias moído (curcuma)',
  'curcuma em po': 'Açafrão-das-Índias moído (curcuma)',
  'pimentao-doce': 'Pimentão-doce / colorau',
  'pimentao doce': 'Pimentão-doce / colorau',
  'pimentao-doce suave': 'Pimentão-doce / colorau',
  'pimentao doce suave': 'Pimentão-doce / colorau',
  colorau: 'Pimentão-doce / colorau',
  'leite de coco': 'Leite de coco para cozinhar (lata)',
  'leite de coco gordo': 'Leite de coco para cozinhar (lata)',
  'arroz basmati': 'Arroz basmati seco 1kg',
  'arroz carolino': 'Arroz carolino seco 1kg',
  'arroz carolino ou bomba': 'Arroz carolino seco 1kg',
  'arroz integral': 'Arroz integral seco 1kg',
  'alperces secos': 'Alperces secos',
  'semola de milho': 'Sêmola de milho / farinha de milho para polenta',
  'semola de trigo fina': 'Sêmola de trigo',
  'farinha de milho branca ou amarela pre-cozida': 'Farinha de milho pré-cozida (Harina PAN)',
  'painco / milho-miudo': 'Milho-miúdo (painço / millet)',
  'amaranto em grao': 'Amaranto em grão',
  'trigo bulgur fino ou medio': 'Bulgur',
  'polvilho doce': 'Polvilho doce / fécula de tapioca',
  'fecula de tapioca': 'Polvilho doce / fécula de tapioca',
  'farinha de grao-de-bico': 'Farinha de grão-de-bico',
  'farinha de trigo-sarraceno': 'Farinha de trigo-sarraceno',
  'farinha de espelta fina': 'Farinha de espelta',
  'farinha de alfarroba': 'Farinha de alfarroba',
  'farinha de coco fina': 'Farinha de coco',
  'massa risoni': 'Massa pevide / risoni (orzo)',
  'massa de lentilhas vermelhas': 'Massa de lentilhas vermelhas',
  'massa de arroz': 'Massa de arroz (noodles de arroz)',
  'castanhas cozidas': 'Castanhas cozidas descascadas',
  'tortitas finas de milho ou arroz sem sal': 'Tortitas de milho sem sal',
  'manteiga de caju 100% natural': 'Manteiga de caju 100% natural',
  'sementes de canhamo descascadas': 'Sementes de cânhamo descascadas',
  'edamame descascado': 'Edamame descascado ultracongelado',
  'flocos de aveia moidos': 'Farinha de aveia ou flocos de aveia',
  'flocos de aveia triturados': 'Farinha de aveia ou flocos de aveia',
  'aveia moida': 'Farinha de aveia ou flocos de aveia',
  'aveia fina moida': 'Farinha de aveia ou flocos de aveia',
  'tomate triturado': 'Tomate triturado natural',
  'tomate triturado ou polpa': 'Tomate triturado natural',
  'tomate triturado sem sal': 'Tomate triturado natural',
  'polpa de tomate natural sem sal': 'Polpa de tomate natural',
  'polpa de tomate sem sal': 'Polpa de tomate natural',
  'farinha de espelta integral': 'Farinha de espelta integral',
  'oleo de grainha de uva': 'Óleo de grainha de uva (ou azeite suave)',
  'farinha de linhaca': 'Sementes de linhaça moídas',
  mel: 'Mel natural',
  'pepitas de chocolate': 'Pepitas de chocolate para culinária',
  'chocolate preto 70%': 'Chocolate preto 70% cacau',
  'cacau em po 100%': 'Cacau em pó 100% sem açúcar',
  'corn flakes': 'Cereais corn flakes 100% milho sem açúcar',
  xilitol: 'Xilitol (ou açúcar de coco)',
  'geleia de arroz': 'Geleia de arroz',
  'molho de soja': 'Molho de soja baixo teor de sódio',
  'vinagre de arroz': 'Vinagre de arroz',
  'sementes de sesamo': 'Sementes de sésamo',
  'cebola nova / cebolinho': 'Cebolinho fresco (ou cebola nova)',
  'xarope de acer': 'Xarope de ácer 100% puro',
  'massa folhada fresca': 'Massa folhada fresca retangular',
  'oleo de coco neutro': 'Óleo de coco para cozinhar',
  'farinha de milho fina': 'Farinha de milho fina',
  'caldo de vegetais sem sal': 'Caldo de legumes sem sal',
  natas: 'Natas frescas ou de culinária',
  'creme fraiche / natas frescas': 'Natas frescas (crème fraîche)',
  'farinha de amendoa': 'Farinha de amêndoa',
  'nozes pecan ou nozes': 'Nozes pecan (ou miolo de noz)',
  'couve-de-bruxelas': 'Couves-de-bruxelas frescas ou ultracongeladas',
  'couve portuguesa': 'Couve portuguesa',
  'pao ralado': 'Pão ralado',
  mostarda: 'Mostarda suave',
  'pure de abobora cozida': 'Abóbora-manteiga',
  'farinha de castanhas': 'Farinha de castanha',
  'xarope de agave': 'Xarope de agave',
  'creme vegetal': 'Creme vegetal para barrar e cozinhar',
  'castanha de caju crua sem sal': 'Caju ao natural sem sal',
  'castanha de caju crua': 'Caju ao natural sem sal',
  'levedura nutricional': 'Levedura nutricional em flocos',
  'queijo parmesao': 'Queijo parmesão ralado',
  'queijo parmesao ralado': 'Queijo parmesão ralado',
  'avelas inteiras sem sal': 'Miolo de avelã ao natural sem sal',
  avelas: 'Miolo de avelã ao natural sem sal',
  lima: 'Lima fresca',
  'pure de maca 100% sem acucar': 'Puré de maçã 100% fruta sem açúcar',
  'pure de maca': 'Puré de maçã 100% fruta sem açúcar',
  'bebida vegetal sem acucar': 'Bebida vegetal sem açúcar (soja ou aveia)',
  'bebida vegetal': 'Bebida vegetal sem açúcar (soja ou aveia)',
  'bebida de amendoa': 'Bebida de amêndoa sem açúcar',
  'bifes de frango finos': 'Bifes de peito de frango frescos',
  'alecrim fresco': 'Alecrim fresco',
  'talo de aipo': 'Aipo fresco',
  aipo: 'Aipo fresco',
  'sumo de maca 100% sem acucar': 'Sumo de maçã 100% natural',
  'sumo de maca': 'Sumo de maçã 100% natural',
  'concentrado de tomate sem sal': 'Concentrado de tomate',
  'concentrado de tomate': 'Concentrado de tomate',
  'queijo mascarpone': 'Queijo mascarpone',
  'folhas de lasanha fresca': 'Massa fresca para lasanha',
  'sementes de girassol': 'Sementes de girassol descascadas',
  'pasta de miso branca': 'Pasta de miso branca',
  'couve roxa': 'Couve roxa fresca',
  'arroz de sushi ou grao curto': 'Arroz para sushi ou arroz carolino',
  'pernas de pato': 'Pernas de pato frescas',
  'farelo de aveia': 'Farelo de aveia',
  'caldo de carne caseiro sem sal': 'Caldo de carne sem sal',
  'paprica defumada': 'Pimentão-doce fumado (páprica fumada)',
  'cebola roxa': 'Cebola roxa',
  'esparguete integral': 'Esparguete integral',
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
    target: 'Lombos de salmão ultracongelados ou frescos',
  },
  {
    match: 'carne de peru picada',
    target: 'Picado de peru (ou carne picada de frango / peito de peru)',
  },
  {
    match: 'peru picado',
    target: 'Picado de peru (ou carne picada de frango / peito de peru)',
  },
  {
    match: 'coxas de frango sem pele',
    target: 'Coxas de frango frescas',
  },
  {
    match: 'polpa de tomate natural sem sal',
    target: 'Polpa de tomate natural',
  },
  {
    match: 'tomate triturado sem sal',
    target: 'Tomate triturado natural',
  },
  {
    match: 'flocos de aveia moidos',
    target: 'Farinha de aveia ou flocos de aveia',
  },
  {
    match: 'miolo de camarao',
    target: 'Miolo de camarão ultracongelado',
  },
  {
    match: 'bacalhau desfiado',
    target: 'Bacalhau desfiado demolhado ultracongelado',
  },
  {
    match: 'postas de bacalhau',
    target: 'Postas de bacalhau demolhado ultracongelado',
  },
  {
    match: 'curcuma',
    target: 'Açafrão-das-Índias moído (curcuma)',
  },
  {
    match: 'leite de coco',
    target: 'Leite de coco para cozinhar (lata)',
    startsWithOnly: true,
  },
  {
    match: 'alperces secos',
    target: 'Alperces secos',
  },
  {
    match: 'pimentao-doce',
    target: 'Pimentão-doce / colorau',
  },
  {
    match: 'pimentao doce',
    target: 'Pimentão-doce / colorau',
  },
  {
    match: 'dentes de alho',
    target: 'Alho seco',
  },
];

/**
 * Resolves an ingredient name into a Continente-catalog-friendly search hint:
 *  1. Sanitizes recipe prep descriptors and parenthetical notes.
 *  2. Checks exact alias table, then safe keyword/canonical fallbacks.
 *  3. Falls back to rewriting "A ou B de X" as "A de X (ou B de X)" and
 *     generic "A ou B" as "A (ou alternativa: B)" so the assistant picks one
 *     item instead of pausing to ask.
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

  // Fallback heuristic for "<A> ou <B>"
  const orMatch = sanitized.match(/^(.+?)\s+ou\s+(.+)$/i);
  if (orMatch) {
    const primary = orMatch[1].trim();
    const alternative = orMatch[2].trim();
    if (primary && alternative) {
      // Preserve shared "<de/da/do/das/dos> <X>" qualifier on the first term:
      // e.g. "Lombos ou filetes de pescada" -> "Lombos de pescada (ou filetes de pescada)"
      const primaryHasQualifier = /\s+d[aeo]s?\s+/iu.test(primary);
      const sharedQualifierMatch = !primaryHasQualifier
        ? alternative.match(/^(.+?)\s+(d[aeo]s?\s+.+)$/iu)
        : null;
      if (sharedQualifierMatch) {
        const sharedQualifier = sharedQualifierMatch[2].trim();
        return `${primary} ${sharedQualifier} (ou ${alternative})`;
      }
      return `${primary} (ou alternativa: ${alternative})`;
    }
  }

  return sanitized;
}
