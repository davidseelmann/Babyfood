import { describe, expect, it } from 'vitest';
import {
  normalizeContinenteKey,
  resolveContinenteItemName,
  sanitizeContinenteItemName,
} from '../src/lib/continenteAliases';
import {
  buildChatGptContinenteUrl,
  buildContinentePrompt,
  CHATGPT_BASE_URL,
  extractUncheckedGroceryItems,
  formatContinenteQuantity,
  formatEggPackQuantity,
  formatGarlicPackQuantity,
  formatGroceryLine,
  MAX_CHATGPT_URL_LENGTH,
  MAX_CONTINENTE_BATCH_SIZE,
  prepareContinenteHandoff,
  splitContinenteBatches,
} from '../src/lib/continenteHandoff';
import { formatQuantity } from '../src/lib/groceryAggregator';
import type { Aisle, CustomGroceryItem, GroceryItem } from '../src/types/recipe';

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

describe('continenteAliases & sanitizer', () => {
  it('strips parenthetical prep notes, prep descriptors, and size adjectives before matching', () => {
    expect(sanitizeContinenteItemName('Cebola fatiada fina')).toBe('Cebola');
    expect(normalizeContinenteKey(sanitizeContinenteItemName('Cebola fatiada fina'))).toBe(
      'cebola',
    );
    expect(sanitizeContinenteItemName('Laranja (raspa e sumo)')).toBe('Laranja');
    expect(sanitizeContinenteItemName('Grão-de-bico cozido sem sal (escorrido)')).toBe(
      'Grão-de-bico cozido sem sal',
    );
    expect(sanitizeContinenteItemName('Lombos de pescada em cubos (sem espinhas)')).toBe(
      'Lombos de pescada',
    );
    expect(sanitizeContinenteItemName('Abóbora-manteiga descascada em cubos')).toBe(
      'Abóbora-manteiga',
    );
    expect(sanitizeContinenteItemName('Beringelas médias')).toBe('Beringelas');
    expect(sanitizeContinenteItemName('Brócolos em floretes pequenos')).toBe('Brócolos');
    expect(sanitizeContinenteItemName('Lentilhas vermelhas lavadas')).toBe(
      'Lentilhas vermelhas',
    );
    expect(sanitizeContinenteItemName('Alperces secos sem sulfitos picados fino')).toBe(
      'Alperces secos',
    );
    expect(sanitizeContinenteItemName('Leite de coco cremoso')).toBe('Leite de coco');
    expect(sanitizeContinenteItemName('Miolo de camarão cru limpo')).toBe(
      'Miolo de camarão',
    );
    expect(sanitizeContinenteItemName('Postas de bacalhau muito bem demolhado')).toBe(
      'Postas de bacalhau demolhado',
    );
    expect(sanitizeContinenteItemName('Pimento vermelho em tiras e cubinhos')).toBe(
      'Pimento vermelho',
    );
    // Preserves essential product qualifiers like minced meat & breadcrumbs
    expect(sanitizeContinenteItemName('Carne de vaca picada magra')).toBe(
      'Carne de vaca picada magra',
    );
    expect(sanitizeContinenteItemName('Pão ralado caseiro')).toBe(
      'Pão ralado caseiro',
    );
  });

  it('matches known problem items case-insensitively and accent-insensitively after sanitization', () => {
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

  it('resolves all live-test regression items with culinary disambiguation hints', () => {
    expect(resolveContinenteItemName('Cebola fatiada fina')).toBe(
      'Cebola fresca (hortícolas, NÃO bolachas nem frita)',
    );
    expect(resolveContinenteItemName('Dentes de alho picados')).toBe(
      'Alho seco fresco (hortícolas, NÃO em pó nem pasta)',
    );
    expect(resolveContinenteItemName('Miolo de camarão cru limpo')).toBe(
      'Miolo de camarão ultracongelado (congelados)',
    );
    expect(resolveContinenteItemName('Curcuma moída')).toBe(
      'Curcuma ou Açafrão-das-Índias moído (especiarias)',
    );
    expect(resolveContinenteItemName('Cúrcuma')).toBe(
      'Curcuma ou Açafrão-das-Índias moído (especiarias)',
    );
    expect(resolveContinenteItemName('Leite de coco cremoso')).toBe(
      'Leite de coco para cozinhar (lata/pacote de mercearia, NÃO cosmético nem óleo capilar)',
    );
    expect(resolveContinenteItemName('Arroz basmati')).toBe(
      'Arroz basmati seco em grão 500g–1kg (NÃO pronto a comer / micro-ondas)',
    );
    expect(resolveContinenteItemName('Arroz carolino')).toBe(
      'Arroz carolino seco em grão 1kg (ou bomba; NÃO pronto a comer)',
    );
    expect(resolveContinenteItemName('Postas de bacalhau muito bem demolhado')).toBe(
      'Postas de bacalhau demolhado ultracongelado',
    );
    expect(resolveContinenteItemName('Lombos de pescada em cubos (sem espinhas)')).toBe(
      'Lombos de pescada ultracongelados',
    );
    expect(resolveContinenteItemName('Alperces secos sem sulfitos picados fino')).toBe(
      'Alperces secos ou damascos secos (frutos secos)',
    );
    expect(resolveContinenteItemName('Gengibre fresco ralado')).toBe(
      'Gengibre fresco inteiro (hortícolas)',
    );
    expect(resolveContinenteItemName('Pimentão-doce (colorau suave)')).toBe(
      'Pimentão-doce / colorau (especiarias)',
    );
  });

  it('applies exact match for cebola and alho without overwriting cebola roxa or alho-francês', () => {
    expect(resolveContinenteItemName('Cebola')).toBe(
      'Cebola fresca (hortícolas, NÃO bolachas nem frita)',
    );
    expect(resolveContinenteItemName('CEBOLA')).toBe(
      'Cebola fresca (hortícolas, NÃO bolachas nem frita)',
    );
    expect(resolveContinenteItemName('Cebola roxa')).toBe('Cebola roxa');
    expect(resolveContinenteItemName('Alho-francês (parte branca) em rodelas')).toBe(
      'Alho-francês',
    );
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

  it('converts garlic cloves into retail packs and NEVER outputs raw clove count as un', () => {
    expect(formatGarlicPackQuantity(4)).toBe('1 cabeça/embalagem de alho');
    expect(formatGarlicPackQuantity(10)).toBe('1 cabeça/embalagem de alho');
    expect(formatGarlicPackQuantity(11)).toBe('1 rede/embalagem de alho (~2 cabeças)');
    expect(formatGarlicPackQuantity(15)).toBe('1 rede/embalagem de alho (~2 cabeças)');

    const garlicLine = formatGroceryLine({
      name: 'Dentes de alho',
      quantity: 15,
      unit: 'un',
      aisle: 'Produce',
    });
    expect(garlicLine).toContain('Alho seco fresco (hortícolas, NÃO em pó nem pasta)');
    expect(garlicLine).toContain('1 rede/embalagem de alho (~2 cabeças)');
    expect(garlicLine).not.toContain('15 un');

    expect(formatContinenteQuantity('Alho', 1.5, 'dentes')).toBe(
      '1 cabeça/embalagem de alho',
    );
    // Leeks are not garlic cloves
    expect(formatContinenteQuantity('Alho-francês', 200, 'g', 'Produce')).toBe('~200 g');
  });

  it('normalizes spices & dried herbs in un, ml, or <30g to 1 frasco/embalagem', () => {
    const bayLeafLine = formatGroceryLine({
      name: 'Folha de louro',
      quantity: 2,
      unit: 'un',
      aisle: 'Pantry',
    });
    expect(bayLeafLine).toBe('- Folha de louro — 1 frasco/embalagem');
    expect(bayLeafLine).not.toContain('2 un');

    const turmericLine = formatGroceryLine({
      name: 'Curcuma moída',
      quantity: 7,
      unit: 'ml',
      aisle: 'Pantry',
    });
    expect(turmericLine).toBe(
      '- Curcuma ou Açafrão-das-Índias moído (especiarias) — 1 frasco/embalagem',
    );
    expect(turmericLine).toContain('Açafrão-das-Índias');

    expect(formatContinenteQuantity('Canela em pó', 10, 'g')).toBe(
      '1 frasco/embalagem',
    );
    expect(formatContinenteQuantity('Cominhos moídos', 5, 'ml')).toBe(
      '1 frasco/embalagem',
    );
    expect(formatContinenteQuantity('Orégãos secos', 1, 'tsp')).toBe(
      '1 frasco/embalagem',
    );
    expect(formatContinenteQuantity('Pimentão-doce suave', 15, 'ml')).toBe(
      '1 frasco/embalagem',
    );
    expect(formatContinenteQuantity('Tomilho seco', 5, 'ml')).toBe(
      '1 frasco/embalagem',
    );
  });

  it('formats whole produce counted in un cleanly to prevent bag multiplication', () => {
    const onionLine = formatGroceryLine({
      name: 'Cebola fatiada fina',
      quantity: 6,
      unit: 'un',
      aisle: 'Produce',
    });
    expect(onionLine).toBe(
      '- Cebola fresca (hortícolas, NÃO bolachas nem frita) — ~6 unidades (aprox. 1 saco de 1 kg, NÃO 6 sacos)',
    );
    expect(onionLine).not.toMatch(/fatiada fina/i);
    expect(onionLine).not.toMatch(/\b6 un\b/);

    expect(formatContinenteQuantity('Limão (raspa e sumo)', 2, 'pcs', 'Produce')).toBe(
      '~2 unidades soltas',
    );
    expect(formatContinenteQuantity('Laranja (raspa e sumo)', 1, 'pcs', 'Produce')).toBe(
      '~1 unidade solta',
    );
    expect(formatContinenteQuantity('Abacate', 1.5, 'pcs')).toBe('~2 unidades soltas');
  });

  it('normalizes liquid pantry bottles (<500 ml) to 1 garrafa padrão', () => {
    expect(formatContinenteQuantity('Azeite virgem extra', 190, 'ml', 'Pantry')).toBe(
      '1 garrafa padrão (~190 ml)',
    );
    expect(formatContinenteQuantity('Vinagre de sidra', 30, 'ml', 'Pantry')).toBe(
      '1 garrafa padrão (~30 ml)',
    );
    expect(formatContinenteQuantity('Óleo de coco', 45, 'ml', 'Pantry')).toBe(
      '1 garrafa padrão (~45 ml)',
    );
    // >= 500 ml keeps compact approximation
    expect(formatContinenteQuantity('Azeite virgem extra', 750, 'ml', 'Pantry')).toBe(
      '~750 ml',
    );
  });

  it('covers live-test grocery lines for coconut milk, shrimp, and basmati rice', () => {
    const coconutMilkLine = formatGroceryLine({
      name: 'Leite de coco cremoso',
      quantity: 130,
      unit: 'ml',
      aisle: 'Pantry',
    });
    expect(coconutMilkLine).toContain('Leite de coco para cozinhar');
    expect(coconutMilkLine).toContain('NÃO cosmético nem óleo capilar');
    expect(coconutMilkLine).toContain('~130 ml');
    expect(coconutMilkLine).not.toMatch(/cremoso/i);

    const shrimpLine = formatGroceryLine({
      name: 'Miolo de camarão cru limpo',
      quantity: 140,
      unit: 'g',
      aisle: 'Meat & Fish',
    });
    expect(shrimpLine).toBe(
      '- Miolo de camarão ultracongelado (congelados) — ~140 g',
    );
    expect(shrimpLine).not.toMatch(/cru limpo/i);

    const basmatiLine = formatGroceryLine({
      name: 'Arroz basmati',
      quantity: 200,
      unit: 'g',
      aisle: 'Pantry',
    });
    expect(basmatiLine).toBe(
      '- Arroz basmati seco em grão 500g–1kg (NÃO pronto a comer / micro-ondas) — ~200 g',
    );
  });

  it('rounds non-produce discrete units up with Math.ceil and formats weight/volume compactly without boilerplate', () => {
    expect(formatContinenteQuantity('Grão-de-bico', 2.2, 'latas')).toBe('3 latas');
    expect(formatContinenteQuantity('Alho', 0.5, 'cabeças')).toBe('1 cabeças');
    expect(formatContinenteQuantity('Queijo fresco', 1.2, 'embalagens')).toBe(
      '2 embalagens',
    );
    expect(formatContinenteQuantity('Tortilhas de trigo', 3.5, 'pcs', 'Bakery')).toBe(
      '4 un',
    );

    expect(formatContinenteQuantity('Batata-doce', 350, 'g')).toBe('~350 g');
    expect(formatContinenteQuantity('Leite', 500, 'ml')).toBe('~500 ml');
    expect(formatContinenteQuantity('Arroz', 1, 'kg')).toBe('~1 kg');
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

  it('returns empty prompt, zero count, and no batches when all items are checked', () => {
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
    expect(handoff.isBatched).toBe(false);
    expect(handoff.batches).toEqual([]);
  });

  it('builds tightened @Continente prompt with anti-error guardrails and no per-line boilerplate without mutating UI items', () => {
    const uiSnapshot = structuredClone(sampleItems);

    const lineWithNotes = formatGroceryLine({
      name: 'Iogurte grego natural',
      quantity: 500,
      unit: 'g',
      notes: 'sem açúcar',
    });
    expect(lineWithNotes).toBe('- Iogurte grego natural — ~500 g (sem açúcar)');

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
    expect(handoff.isBatched).toBe(false);
    expect(handoff.batches).toHaveLength(1);
    expect(handoff.prompt.startsWith('@Continente ')).toBe(true);
    expect(handoff.prompt).toContain('SEM fazer pré-visualização nem pedir confirmação antes');
    expect(handoff.prompt).toContain('Regra anti-erro de categoria (CRÍTICO):');
    expect(handoff.prompt).toContain('Verificação final anti-erro:');
    expect(handoff.prompt).toContain('Embalagens e pesos:');
    expect(handoff.prompt).toContain('Prioridade de escolha:');
    expect(handoff.prompt).toContain('Regra de frescura:');
    expect(handoff.prompt).toContain('Substituições automáticas:');
    expect(handoff.prompt).toContain('1. Artigos adicionados + total estimado.');
    expect(handoff.prompt).toContain('- Batata-doce — ~450 g');
    expect(handoff.prompt).toContain('- Ovos biológicos — 1 embalagem de 6 ovos');
    expect(handoff.prompt).toContain('- Fraldas tamanho 4');
    expect(handoff.prompt).not.toContain('Azeite virgem extra');
    expect(handoff.prompt).not.toContain('Toalhitas');
    expect(handoff.prompt).not.toContain(
      'aproximar por embalagem ou unidade padrão mais próxima',
    );

    expect(handoff.urlTruncated).toBe(false);
    expect(handoff.url.startsWith(`${CHATGPT_BASE_URL}?q=`)).toBe(true);
    const decodedQuery = decodeURIComponent(
      handoff.url.slice(`${CHATGPT_BASE_URL}?q=`.length),
    );
    expect(decodedQuery).toBe(handoff.prompt);
  });

  it('keeps <= 20 unchecked items unbatched and splits 36 items cleanly into Fresh vs Pantry batches', () => {
    const makeItems = (count: number, aisle: Aisle, prefix: string): GroceryItem[] =>
      Array.from({ length: count }, (_, idx) => ({
        key: `${prefix}_${idx}::g`,
        canonical_id: `${prefix}_${idx}`,
        name: `${prefix} ${idx + 1}`,
        quantity: 200,
        unit: 'g',
        aisle,
        is_pantry_staple: aisle === 'Pantry',
        meals: ['Refeição'],
      }));

    // Exactly 20 items -> single unbatched export
    const twentyItems = makeItems(20, 'Produce', 'Legume');
    const handoff20 = prepareContinenteHandoff(twentyItems, {}, [], false);
    expect(handoff20.isBatched).toBe(false);
    expect(handoff20.batches).toHaveLength(1);
    expect(handoff20.prompt).not.toContain('Lote 1 de');

    // 36 items (19 Fresh + 17 Pantry/Frozen) -> 2 semantic batches <= 20
    const fresh19 = [
      ...makeItems(12, 'Produce', 'Legume'),
      ...makeItems(7, 'Meat & Fish', 'Peixe'),
    ];
    const pantry17 = [
      ...makeItems(3, 'Frozen', 'Congelado'),
      ...makeItems(14, 'Pantry', 'Despensa'),
    ];
    const handoff36 = prepareContinenteHandoff(
      [...fresh19, ...pantry17],
      {},
      [],
      false,
    );
    expect(handoff36.isBatched).toBe(true);
    expect(handoff36.batches).toHaveLength(2);
    expect(handoff36.batches[0].itemCount).toBe(19);
    expect(handoff36.batches[0].label).toBe('Frescos');
    expect(handoff36.batches[1].itemCount).toBe(17);
    expect(handoff36.batches[1].label).toBe('Despensa e Congelados');
    expect(handoff36.batches[0].prompt).toContain('Lote 1 de 2');
    expect(handoff36.batches[1].prompt).toContain('Lote 2 de 2');
    expect(handoff36.batches[0].prompt).toContain(
      'SEM limpar nem remover artigos que já estejam no carrinho',
    );
  });

  it('splits a 44-item list cleanly into batches of <= 20 items with zero boilerplate', () => {
    const items44: GroceryItem[] = [
      ...Array.from({ length: 15 }, (_, i) => ({
        key: `produce_${i}::g`,
        canonical_id: `produce_${i}`,
        name: `Legume fresco ${i + 1}`,
        quantity: 250,
        unit: 'g' as const,
        aisle: 'Produce' as const,
        is_pantry_staple: false,
        meals: ['Jantar'],
      })),
      ...Array.from({ length: 6 }, (_, i) => ({
        key: `meat_${i}::g`,
        canonical_id: `meat_${i}`,
        name: `Proteína fresca ${i + 1}`,
        quantity: 300,
        unit: 'g' as const,
        aisle: 'Meat & Fish' as const,
        is_pantry_staple: false,
        meals: ['Jantar'],
      })),
      ...Array.from({ length: 4 }, (_, i) => ({
        key: `dairy_${i}::g`,
        canonical_id: `dairy_${i}`,
        name: `Lacticínio ${i + 1}`,
        quantity: 200,
        unit: 'g' as const,
        aisle: 'Dairy & Eggs' as const,
        is_pantry_staple: false,
        meals: ['Jantar'],
      })),
      ...Array.from({ length: 1 }, (_, i) => ({
        key: `frozen_${i}::g`,
        canonical_id: `frozen_${i}`,
        name: `Congelado ${i + 1}`,
        quantity: 100,
        unit: 'g' as const,
        aisle: 'Frozen' as const,
        is_pantry_staple: false,
        meals: ['Jantar'],
      })),
      ...Array.from({ length: 18 }, (_, i) => ({
        key: `pantry_${i}::g`,
        canonical_id: `pantry_${i}`,
        name: `Mercearia ${i + 1}`,
        quantity: 150,
        unit: 'g' as const,
        aisle: 'Pantry' as const,
        is_pantry_staple: false,
        meals: ['Jantar'],
      })),
    ];

    expect(items44).toHaveLength(44);

    const handoff = prepareContinenteHandoff(items44, {}, [], false);
    expect(handoff.itemCount).toBe(44);
    expect(handoff.isBatched).toBe(true);
    expect(handoff.batches.length).toBeGreaterThanOrEqual(2);

    const totalAcrossBatches = handoff.batches.reduce(
      (sum, batch) => sum + batch.itemCount,
      0,
    );
    expect(totalAcrossBatches).toBe(44);

    for (const batch of handoff.batches) {
      expect(batch.itemCount).toBeGreaterThan(0);
      expect(batch.itemCount).toBeLessThanOrEqual(MAX_CONTINENTE_BATCH_SIZE);
      expect(batch.prompt).toContain(
        `Lote ${batch.batchIndex} de ${batch.batchTotal}`,
      );
      expect(batch.prompt).not.toContain(
        'aproximar por embalagem ou unidade padrão mais próxima',
      );
    }

    // Verify helper directly as well
    const rawSplit = splitContinenteBatches(
      items44.map((i) => ({ name: i.name, quantity: i.quantity, unit: i.unit, aisle: i.aisle })),
    );
    expect(rawSplit.every((b) => b.items.length <= MAX_CONTINENTE_BATCH_SIZE)).toBe(true);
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
