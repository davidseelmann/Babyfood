import { describe, expect, it } from 'vitest';
import {
  buildChatGptContinenteUrl,
  buildContinentePrompt,
  CHATGPT_BASE_URL,
  extractUncheckedGroceryItems,
  formatGroceryLine,
  MAX_CHATGPT_URL_LENGTH,
  prepareContinenteHandoff,
} from '../src/lib/continenteHandoff';
import type { CustomGroceryItem, GroceryItem } from '../src/types/recipe';

const sampleItems: GroceryItem[] = [
  {
    key: 'sweet_potato::g',
    canonical_id: 'sweet_potato',
    name: 'Batata-doce',
    quantity: 450,
    unit: 'g',
    aisle: 'Produce',
    is_pantry_staple: false,
    meals: ['Sopa de Batata-doce'],
  },
  {
    key: 'olive_oil::ml',
    canonical_id: 'olive_oil',
    name: 'Azeite virgem extra',
    quantity: 60,
    unit: 'ml',
    aisle: 'Pantry',
    is_pantry_staple: true,
    meals: ['Sopa de Batata-doce'],
  },
  {
    key: 'eggs::pcs',
    canonical_id: 'eggs',
    name: 'Ovos biológicos',
    quantity: 6,
    unit: 'pcs',
    aisle: 'Dairy & Eggs',
    is_pantry_staple: false,
    meals: ['Omelete'],
  },
];

const sampleCustomItems: CustomGroceryItem[] = [
  {
    id: 'custom-1',
    name: 'Fraldas tamanho 4',
    aisle: 'Pantry',
    checked: false,
  },
  {
    id: 'custom-2',
    name: 'Toalhitas',
    aisle: 'Pantry',
    checked: true,
  },
];

describe('continenteHandoff', () => {
  it('excludes checked recipe and custom items and respects hidePantryStaples', () => {
    const checked = { 'eggs::pcs': true };

    const withPantryHidden = extractUncheckedGroceryItems(
      sampleItems,
      checked,
      sampleCustomItems,
      true,
    );
    expect(withPantryHidden.map((i) => i.name)).toEqual([
      'Batata-doce',
      'Fraldas tamanho 4',
    ]);

    const withPantryShown = extractUncheckedGroceryItems(
      sampleItems,
      checked,
      sampleCustomItems,
      false,
    );
    expect(withPantryShown.map((i) => i.name)).toEqual([
      'Batata-doce',
      'Azeite virgem extra',
      'Fraldas tamanho 4',
    ]);
  });

  it('returns empty prompt and zero count when all items are checked', () => {
    const allChecked = {
      'sweet_potato::g': true,
      'olive_oil::ml': true,
      'eggs::pcs': true,
    };
    const allCustomChecked = sampleCustomItems.map((c) => ({ ...c, checked: true }));

    const handoff = prepareContinenteHandoff(
      sampleItems,
      allChecked,
      allCustomChecked,
      false,
    );

    expect(handoff.itemCount).toBe(0);
    expect(handoff.prompt).toBe('');
    expect(handoff.url).toBe(CHATGPT_BASE_URL);
    expect(handoff.urlTruncated).toBe(false);
  });

  it('formats a concise Portuguese prompt with quantities, units, notes, and URI-encoded URL', () => {
    const lineWithNotes = formatGroceryLine({
      name: 'Iogurte grego natural',
      quantity: 500,
      unit: 'g',
      notes: 'sem açúcar',
    });
    expect(lineWithNotes).toBe('- Iogurte grego natural — 500 g (sem açúcar)');

    const handoff = prepareContinenteHandoff(
      sampleItems,
      { 'olive_oil::ml': true },
      sampleCustomItems,
      false,
    );

    expect(handoff.itemCount).toBe(3);
    expect(handoff.prompt).toContain('aplicação Continente');
    expect(handoff.prompt).toContain('Continente Online');
    expect(handoff.prompt).toContain('favoritos e compras anteriores');
    expect(handoff.prompt).toContain('promoções ativas ou cupões Cartão Continente');
    expect(handoff.prompt).toContain('resumo curto');
    expect(handoff.prompt).toContain('- Batata-doce — 450 g');
    expect(handoff.prompt).toContain('- Ovos biológicos — 6 un');
    expect(handoff.prompt).toContain('- Fraldas tamanho 4');
    expect(handoff.prompt).not.toContain('Azeite virgem extra');
    expect(handoff.prompt).not.toContain('Toalhitas');

    expect(handoff.urlTruncated).toBe(false);
    expect(handoff.url.startsWith(`${CHATGPT_BASE_URL}?q=`)).toBe(true);
    const decodedQuery = decodeURIComponent(
      handoff.url.slice(`${CHATGPT_BASE_URL}?q=`.length),
    );
    expect(decodedQuery).toBe(handoff.prompt);
  });

  it('falls back to bare ChatGPT URL when encoded URL exceeds the length limit', () => {
    const manyItems = Array.from({ length: 120 }, (_, idx) => ({
      name: `Artigo biológico de supermercado número ${idx + 1}`,
      quantity: 250 + idx,
      unit: 'g' as const,
    }));

    const prompt = buildContinentePrompt(manyItems);
    const encodedLength = `${CHATGPT_BASE_URL}?q=${encodeURIComponent(prompt)}`.length;
    expect(encodedLength).toBeGreaterThan(MAX_CHATGPT_URL_LENGTH);

    const { url, urlTruncated } = buildChatGptContinenteUrl(prompt);
    expect(urlTruncated).toBe(true);
    expect(url).toBe(CHATGPT_BASE_URL);
  });
});
