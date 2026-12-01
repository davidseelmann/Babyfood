/**
 * Export-only Continente Online alias & search-hint mappings.
 *
 * These rules are applied ONLY when generating the ChatGPT / Continente prompt —
 * they never alter how ingredients are stored or displayed in the app UI.
 *
 * Matching is case-insensitive and accent-insensitive.
 * To add a new mapping:
 *  - Use `CONTINENTE_EXACT_ALIASES` when the ingredient name must match exactly
 *    (e.g. "cebola" so "cebola roxa" is not overwritten).
 *  - Use `CONTINENTE_CONTAINS_ALIASES` when a phrase should match even with extra
 *    recipe-prep qualifiers (e.g. "lombos de salmao" matching "Lombos de salmão sem espinhas").
 */

export function normalizeContinenteKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Exact normalized-name overrides (case- and accent-insensitive).
 */
export const CONTINENTE_EXACT_ALIASES: Record<string, string> = {
  'coxas de frango sem pele':
    'Coxas de frango frescas (se não houver sem pele, escolher normais)',
  'coxas ou pernas de frango sem pele':
    'Coxas de frango frescas (se não houver sem pele, escolher normais)',
  'coxas de pato ou frango desfiado':
    'Coxas de frango ou peito de frango fresco (inteiro, para cozinhar/desfiar)',
  'lombos de salmao':
    'Lombos de salmão frescos ou ultracongelados (não fumado)',
  'tomate triturado sem sal':
    'Tomate triturado ou polpa de tomate natural (preferir sem sal adicionado; se não existir, tomate triturado simples)',
  cebola: 'Cebola fresca normal (secção hortícolas)',
};

/**
 * Substring normalized-name overrides checked when no exact alias matches.
 * Keep entries specific enough to avoid unintended matches.
 */
export const CONTINENTE_CONTAINS_ALIASES: Array<{
  match: string;
  target: string;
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
];

/**
 * Resolves an ingredient name into a Continente-catalog-friendly search hint.
 * Falls back to rewriting "A ou B" as "A (ou alternativa: B)" when no explicit
 * alias matches so the assistant picks one item instead of pausing to ask.
 */
export function resolveContinenteItemName(rawName: string): string {
  const trimmed = rawName.trim();
  if (!trimmed) return trimmed;

  const normalized = normalizeContinenteKey(trimmed);

  const exactMatch = CONTINENTE_EXACT_ALIASES[normalized];
  if (exactMatch) {
    return exactMatch;
  }

  for (const rule of CONTINENTE_CONTAINS_ALIASES) {
    if (normalized.includes(rule.match)) {
      return rule.target;
    }
  }

  // Fallback heuristic: rewrite "A ou B" -> "A (ou alternativa: B)"
  const orMatch = trimmed.match(/^(.+?)\s+ou\s+(.+)$/i);
  if (orMatch) {
    const primary = orMatch[1].trim();
    const alternative = orMatch[2].trim();
    if (primary && alternative) {
      return `${primary} (ou alternativa: ${alternative})`;
    }
  }

  return trimmed;
}
