import { AISLE_ORDER } from './constants';
import { formatQuantity } from './groceryAggregator';
import type { CustomGroceryItem, GroceryItem, MetricUnit } from '../types/recipe';

export const CHATGPT_BASE_URL = 'https://chatgpt.com/';
export const MAX_CHATGPT_URL_LENGTH = 3500;

export interface ContinentePromptItem {
  name: string;
  quantity?: number;
  unit?: MetricUnit;
  notes?: string;
}

export interface ContinenteHandoffResult {
  itemCount: number;
  prompt: string;
  url: string;
  urlTruncated: boolean;
}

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

/**
 * Formats a single grocery item as a clean bullet line, preserving quantity,
 * unit, and optional notes when present.
 */
export function formatGroceryLine(item: ContinentePromptItem): string {
  const name = item.name.trim();
  const qtyPart =
    item.quantity !== undefined && item.unit
      ? ` — ${formatQuantity(item.quantity, item.unit)}`
      : '';
  const notesPart = item.notes?.trim() ? ` (${item.notes.trim()})` : '';
  return `- ${name}${qtyPart}${notesPart}`;
}

/**
 * Builds a concise European Portuguese prompt tailored for ChatGPT's official
 * Continente Online app integration.
 */
export function buildContinentePrompt(items: ContinentePromptItem[]): string {
  if (items.length === 0) return '';

  const bullets = items.map(formatGroceryLine).join('\n');

  return [
    'Usa a aplicação Continente para adicionar os artigos abaixo ao meu carrinho do Continente Online.',
    'Dá prioridade aos meus favoritos e compras anteriores, prefere promoções ativas ou cupões Cartão Continente ao escolher entre produtos equivalentes e respeita ao máximo as quantidades pedidas.',
    '',
    'Lista de compras:',
    bullets,
    '',
    'No final, apresenta um resumo curto com os artigos adicionados, o total estimado e eventuais artigos esgotados, ambíguos ou ignorados.',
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
