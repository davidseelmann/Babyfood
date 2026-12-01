import { describe, expect, it } from 'vitest';
import { resolveContinenteItemName } from '../src/lib/continenteAliases';
import {
  buildChatGptContinenteUrl,
  buildContinentePrompt,
  CHATGPT_BASE_URL,
  extractUncheckedGroceryItems,
  formatContinenteQuantity,
  formatEggPackQuantity,
  formatGroceryLine,
  MAX_CHATGPT_URL_LENGTH,
  prepareContinenteHandoff,
} from '../src/lib/continenteHandoff';
import { formatQuantity } from '../src/lib/groceryAggregator';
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
    quantity: 3.5,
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

describe('continenteAliases', () => {
  it('matches known problem items case-insensitively and accent-insensitively', () => {
    expect(resolveContinenteItemName('COXAS DE FRANGO SEM PELE')).toBe(
      'Coxas de frango frescas (se não houver sem pele, escolher normais)',
    );
    expect(resolveContinenteItemName('Coxas de pato ou frango desfiado')).toBe(
      'Coxas de frango ou peito de frango fresco (inteiro, para cozinhar/desfiar)',
    );
    expect(resolveContinenteItemName('lombos de salmao')).toBe(
      'Lombos de salmão frescos ou ultracongelados (não fumado)',
    );
    expect(resolveContinenteItemName('Lombos de salmão sem espinhas')).toBe(
      'Lombos de salmão frescos ou ultracongelados (não fumado)',
    );
    expect(resolveContinenteItemName('Tomate Triturado Sem Sal')).toBe(
      'Tomate triturado ou polpa de tomate natural (preferir sem sal adicionado; se não existir, tomate triturado simples)',
    );
  });

  it('applies exact match for cebola without overwriting cebola roxa', () => {
    expect(resolveContinenteItemName('Cebola')).toBe(
      'Cebola fresca normal (secção hortícolas)',
    );
    expect(resolveContinenteItemName('CEBOLA')).toBe(
      'Cebola fresca normal (secção hortícolas)',
    );
    expect(resolveContinenteItemName('Cebola roxa')).toBe('Cebola roxa');
  });

  it('rewrites unmatched "A ou B" items as "A (ou alternativa: B)"', () => {
    expect(resolveContinenteItemName('Massa espirais ou penne')).toBe(
      'Massa espirais (ou alternativa: penne)',
    );
    expect(resolveContinenteItemName('Arroz basmati ou carolino')).toBe(
      'Arroz basmati (ou alternativa: carolino)',
    );
  });
});

describe('continenteHandoff', () => {
  it('normalizes fractional eggs into retail packs', () => {
    expect(formatEggPackQuantity(3.5)).toBe('1 embalagem de 6 ovos');
    expect(formatEggPackQuantity(6)).toBe('1 embalagem de 6 ovos');
    expect(formatEggPackQuantity(7)).toBe('1 embalagem de 12 ovos');
    expect(formatEggPackQuantity(12)).toBe('1 embalagem de 12 ovos');
    expect(formatEggPackQuantity(13.2)).toBe('18 ovos (1x12 + 1x6)');
    expect(formatEggPackQuantity(18)).toBe('18 ovos (1x12 + 1x6)');
    expect(formatContinenteQuantity('Ovos', 3.5, 'pcs')).toBe(
      '1 embalagem de 6 ovos',
    );
  });

  it('rounds fractional discrete units up with Math.ceil', () => {
    expect(formatContinenteQuantity('Abacate', 1.5, 'pcs')).toBe('2 un');
    expect(formatContinenteQuantity('Grão-de-bico', 2.2, 'latas')).toBe('3 latas');
    expect(formatContinenteQuantity('Alho', 1.5, 'dentes')).toBe('2 dentes');
    expect(formatContinenteQuantity('Alho', 0.5, 'cabeças')).toBe('1 cabeças');
    expect(formatContinenteQuantity('Queijo fresco', 1.2, 'embalagens')).toBe(
      '2 embalagens',
    );
  });

  it('formats weight and volume quantities as approximations', () => {
    expect(formatContinenteQuantity('Batata-doce', 350, 'g')).toBe(
      '~350 g — aproximar por embalagem ou unidade padrão mais próxima',
    );
    expect(formatContinenteQuantity('Leite', 500, 'ml')).toBe(
      '~500 ml — aproximar por embalagem ou unidade padrão mais próxima',
    );
    expect(formatContinenteQuantity('Arroz', 1, 'kg')).toBe(
      '~1 kg — aproximar por embalagem ou unidade padrão mais próxima',
    );
  });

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

  it('builds upgraded @Continente single-pass prompt without mutating UI shopping list items', () => {
    const uiSnapshot = structuredClone(sampleItems);

    const lineWithNotes = formatGroceryLine({
      name: 'Iogurte grego natural',
      quantity: 500,
      unit: 'g',
      notes: 'sem açúcar',
    });
    expect(lineWithNotes).toBe(
      '- Iogurte grego natural — ~500 g — aproximar por embalagem ou unidade padrão mais próxima (sem açúcar)',
    );

    const handoff = prepareContinenteHandoff(
      sampleItems,
      { 'olive_oil::ml': true },
      sampleCustomItems,
      false,
    );

    // UI shopping list data and UI formatter remain untouched
    expect(sampleItems).toEqual(uiSnapshot);
    expect(formatQuantity(sampleItems[2].quantity, sampleItems[2].unit)).toBe(
      '3½ un',
    );
    expect(formatQuantity(sampleItems[0].quantity, sampleItems[0].unit)).toBe(
      '450 g',
    );

    expect(handoff.itemCount).toBe(3);
    expect(handoff.prompt.startsWith('@Continente ')).toBe(true);
    expect(handoff.prompt).toContain('SEM fazer pré-visualização nem pedir confirmação antes');
    expect(handoff.prompt).toContain('Embalagens e pesos:');
    expect(handoff.prompt).toContain('Prioridade de escolha:');
    expect(handoff.prompt).toContain('Regra de frescura:');
    expect(handoff.prompt).toContain('Substituições automáticas:');
    expect(handoff.prompt).toContain('1. Artigos adicionados + total estimado.');
    expect(handoff.prompt).toContain(
      '- Batata-doce — ~450 g — aproximar por embalagem ou unidade padrão mais próxima',
    );
    expect(handoff.prompt).toContain('- Ovos biológicos — 1 embalagem de 6 ovos');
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
