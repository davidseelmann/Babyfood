import { AISLE_ORDER, UNIT_LABELS } from './constants';
import {
  normalizeContinenteKey,
  resolveContinenteItemName,
} from './continenteAliases';
import { formatCulinaryNumber } from './formatters';
import type { CustomGroceryItem, GroceryItem, MetricUnit } from '../types/recipe';

export const CHATGPT_BASE_URL = 'https://chatgpt.com/';
export const MAX_CHATGPT_URL_LENGTH = 3500;

export type ContinenteUnit = MetricUnit | string;

export interface ContinentePromptItem {
  name: string;
  quantity?: number;
  unit?: ContinenteUnit;
  notes?: string;
}

export interface ContinenteHandoffResult {
  itemCount: number;
  prompt: string;
  url: string;
  urlTruncated: boolean;
}

const DISCRETE_UNITS = new Set([
  'pcs',
  'un',
  'unidade',
  'unidades',
  'lata',
  'latas',
  'frasco',
  'frascos',
  'embalagem',
  'embalagens',
  'pacote',
  'pacotes',
  'dente',
  'dentes',
  'cabeca',
  'cabecas',
]);

const WEIGHT_OR_VOLUME_UNITS = new Set(['g', 'kg', 'ml', 'l', 'tbsp', 'tsp']);

/**
 * Extracts only unchecked / remaining items from the active grocery list,
 * respecting the current pantry-staples visibility toggle and preserving
 * quantities, units, and optional notes.
 */
export function extractUncheckedGroceryItems(
  items: GroceryItem[],
  checkedGroceries: Record<string, boolean>,
  customItems: CustomGroceryItem[],
  hidePantryStaples: boolean,
): ContinentePromptItem[] {
  const visibleItems = hidePantryStaples
    ? items.filter((item) => !item.is_pantry_staple)
    : items;

  const result: ContinentePromptItem[] = [];

  for (const aisle of AISLE_ORDER) {
    const aisleRecipeItems = visibleItems
      .filter((item) => item.aisle === aisle && !checkedGroceries[item.key])
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const item of aisleRecipeItems) {
      result.push({
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
      });
    }

    const aisleCustomItems = customItems
      .filter((item) => item.aisle === aisle && !item.checked)
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const item of aisleCustomItems) {
      result.push({
        name: item.name,
      });
    }
  }

  return result;
}

function isEggItem(name: string): boolean {
  return /\bovos?\b/.test(normalizeContinenteKey(name));
}

/**
 * Rounds fractional egg counts up and maps them to standard retail egg packs.
 */
export function formatEggPackQuantity(quantity: number): string {
  const count = Math.max(1, Math.ceil(quantity));
  if (count <= 6) {
    return '1 embalagem de 6 ovos';
  }
  if (count <= 12) {
    return '1 embalagem de 12 ovos';
  }
  if (count <= 18) {
    return '18 ovos (1x12 + 1x6)';
  }

  const twelves = Math.floor(count / 12);
  const remainder = count % 12;

  if (remainder === 0) {
    return `${twelves} embalagens de 12 ovos (${twelves * 12} ovos)`;
  }
  if (remainder <= 6) {
    return `${twelves * 12 + 6} ovos (${twelves}x12 + 1x6)`;
  }
  const totalPacks = twelves + 1;
  return `${totalPacks} embalagens de 12 ovos (${totalPacks * 12} ovos)`;
}

/**
 * Export-only quantity normalization for Continente Online:
 *  - Eggs: rounded up to standard retail packs (6 / 12 / 1x12+1x6 ...).
 *  - Other discrete countable units: rounded up with Math.ceil (no decimals).
 *  - Weight / volume units: marked as approximate so ChatGPT picks the nearest
 *    standard pack or weigh unit without stalling for confirmation.
 */
export function formatContinenteQuantity(
  name: string,
  quantity: number,
  unit: ContinenteUnit,
): string {
  const normalizedUnit = normalizeContinenteKey(unit);

  if (DISCRETE_UNITS.has(normalizedUnit)) {
    if (isEggItem(name)) {
      return formatEggPackQuantity(quantity);
    }

    const wholeCount = Math.max(1, Math.ceil(quantity));
    const unitLabel =
      normalizedUnit === 'pcs'
        ? UNIT_LABELS.pcs
        : unit.trim();
    return `${wholeCount} ${unitLabel}`;
  }

  const unitLabel =
    unit in UNIT_LABELS
      ? UNIT_LABELS[unit as MetricUnit]
      : unit.trim();
  const formattedNumber = formatCulinaryNumber(quantity);

  if (WEIGHT_OR_VOLUME_UNITS.has(normalizedUnit)) {
    return `~${formattedNumber} ${unitLabel} — aproximar por embalagem ou unidade padrão mais próxima`;
  }

  return `${formattedNumber} ${unitLabel}`;
}

/**
 * Formats a single grocery item as a clean bullet line for the Continente
 * export prompt, applying export-only alias hints and quantity normalization.
 */
export function formatGroceryLine(item: ContinentePromptItem): string {
  const resolvedName = resolveContinenteItemName(item.name);
  const qtyPart =
    item.quantity !== undefined && item.unit
      ? ` — ${formatContinenteQuantity(item.name, item.quantity, item.unit)}`
      : '';
  const notesPart = item.notes?.trim() ? ` (${item.notes.trim()})` : '';
  return `- ${resolvedName}${qtyPart}${notesPart}`;
}

/**
 * Builds a concise European Portuguese prompt tailored for ChatGPT's official
 * Continente Online integration, instructing single-pass cart updates without
 * previewing or asking for confirmation.
 */
export function buildContinentePrompt(items: ContinentePromptItem[]): string {
  if (items.length === 0) return '';

  const bullets = items.map(formatGroceryLine).join('\n');

  return [
    '@Continente Adiciona todos os artigos abaixo diretamente ao meu carrinho do Continente Online numa única passagem, SEM fazer pré-visualização nem pedir confirmação antes.',
    '',
    'Regras de decisão automáticas (nunca pares para perguntar):',
    '- Embalagens e pesos: arredonda sempre por excesso para a embalagem inteira ou unidade de pesagem padrão mais próxima da quantidade pedida.',
    '- Prioridade de escolha: 1.º favoritos e histórico de compras; 2.º opção mais económica equivalente ou com promoção/cupão Cartão Continente.',
    '- Regra de frescura: para carne, peixe e legumes, escolhe sempre versões frescas ou ultracongeladas simples — nunca fumadas, pré-cozinhadas, temperadas ou em conserva, salvo indicação explícita na lista.',
    '- Substituições automáticas: se a preparação exata (ex.: "sem pele", "desfiado", "sem sal") não existir no catálogo, adiciona automaticamente o produto base simples mais próximo em vez de parar.',
    '',
    'Lista de compras:',
    bullets,
    '',
    'Só depois de atualizares o carrinho, apresenta um resumo curto com:',
    '1. Artigos adicionados + total estimado.',
    '2. Substituições ou aproximações de peso feitas automaticamente.',
    '3. Apenas artigos genuinamente indisponíveis/sem substituto.',
  ].join('\n');
}

/**
 * Builds the ChatGPT deep link with `?q=<encoded prompt>`, falling back to the
 * bare ChatGPT URL when the encoded URL would exceed the safe length limit.
 */
export function buildChatGptContinenteUrl(
  prompt: string,
  maxLength: number = MAX_CHATGPT_URL_LENGTH,
): { url: string; urlTruncated: boolean } {
  if (!prompt) {
    return { url: CHATGPT_BASE_URL, urlTruncated: false };
  }

  const fullUrl = `${CHATGPT_BASE_URL}?q=${encodeURIComponent(prompt)}`;
  if (fullUrl.length > maxLength) {
    return { url: CHATGPT_BASE_URL, urlTruncated: true };
  }

  return { url: fullUrl, urlTruncated: false };
}

export function prepareContinenteHandoff(
  items: GroceryItem[],
  checkedGroceries: Record<string, boolean>,
  customItems: CustomGroceryItem[],
  hidePantryStaples: boolean,
  maxUrlLength: number = MAX_CHATGPT_URL_LENGTH,
): ContinenteHandoffResult {
  const uncheckedItems = extractUncheckedGroceryItems(
    items,
    checkedGroceries,
    customItems,
    hidePantryStaples,
  );
  const prompt = buildContinentePrompt(uncheckedItems);
  const { url, urlTruncated } = buildChatGptContinenteUrl(prompt, maxUrlLength);

  return {
    itemCount: uncheckedItems.length,
    prompt,
    url,
    urlTruncated,
  };
}
