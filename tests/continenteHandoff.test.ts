import { describe, expect, it } from 'vitest';
import {
  CONTINENTE_CONTAINS_ALIASES,
  CONTINENTE_EXACT_ALIASES,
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
  mergeNormalizedContinenteItems,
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
    expect(sanitizeContinenteItemName('Couve-galega em juliana fina')).toBe(
      'Couve-galega',
    );
    expect(sanitizeContinenteItemName('Abacates maduros')).toBe('Abacates');
    expect(sanitizeContinenteItemName('Bacalhau desfiado bem demolhado')).toBe(
      'Bacalhau desfiado demolhado',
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
    expect(sanitizeContinenteItemName('Carne de peru picada')).toBe(
      'Carne de peru picada',
    );
    expect(sanitizeContinenteItemName('Peru picado')).toBe('Peru picado');
    expect(sanitizeContinenteItemName('Pão ralado caseiro')).toBe(
      'Pão ralado caseiro',
    );
  });

  it('matches known problem items case-insensitively and accent-insensitively after sanitization', () => {
    expect(resolveContinenteItemName('COXAS DE FRANGO SEM PELE')).toBe(
      'Coxas de frango frescas',
    );
    expect(resolveContinenteItemName('Coxas de frango')).toBe(
      'Coxas de frango frescas',
    );
    expect(resolveContinenteItemName('Coxas de pato ou frango desfiado')).toBe(
      'Coxas de frango ou peito de frango fresco',
    );
    expect(resolveContinenteItemName('lombos de salmao')).toBe(
      'Lombos de salmão ultracongelados ou frescos',
    );
    expect(resolveContinenteItemName('Lombos de salmão sem espinhas')).toBe(
      'Lombos de salmão ultracongelados ou frescos',
    );
    expect(resolveContinenteItemName('Tomate Triturado Sem Sal')).toBe(
      'Tomate triturado natural',
    );
    expect(resolveContinenteItemName('Polpa de tomate natural sem sal')).toBe(
      'Polpa de tomate natural',
    );
    expect(resolveContinenteItemName('Pão alentejano / mistura')).toBe(
      'Pão alentejano',
    );
  });

  it('resolves all live-test regression items to clean Continente PT catalog terms', () => {
    expect(resolveContinenteItemName('Cebola fatiada fina')).toBe('Cebola nacional');
    expect(resolveContinenteItemName('Couve-galega em juliana fina')).toBe(
      'Couve caldo verde',
    );
    expect(resolveContinenteItemName('Espinafres frescos')).toBe(
      'Espinafres em folha frescos',
    );
    expect(resolveContinenteItemName('Abacates maduros')).toBe('Abacates');
    expect(resolveContinenteItemName('Bacalhau desfiado bem demolhado')).toBe(
      'Bacalhau desfiado demolhado ultracongelado',
    );
    expect(resolveContinenteItemName('Carne de peru picada')).toBe(
      'Picado de peru (ou carne picada de frango / peito de peru)',
    );
    expect(resolveContinenteItemName('Peru picado')).toBe(
      'Picado de peru (ou carne picada de frango / peito de peru)',
    );
    expect(resolveContinenteItemName('Lombos ou filetes de pescada')).toBe(
      'Lombos de pescada ultracongelados (ou filetes de pescada)',
    );
    expect(resolveContinenteItemName('Lombos ou filetes de pescada')).not.toMatch(
      /^Lombos \(/,
    );
    expect(resolveContinenteItemName('Dentes de alho picados')).toBe('Alho seco');
    expect(resolveContinenteItemName('Miolo de camarão cru limpo')).toBe(
      'Miolo de camarão ultracongelado',
    );
    expect(resolveContinenteItemName('Curcuma moída')).toBe(
      'Açafrão-das-Índias moído (curcuma)',
    );
    expect(resolveContinenteItemName('Cúrcuma')).toBe(
      'Açafrão-das-Índias moído (curcuma)',
    );
    expect(resolveContinenteItemName('Leite de coco cremoso')).toBe(
      'Leite de coco para cozinhar (lata)',
    );
    expect(resolveContinenteItemName('Arroz basmati')).toBe(
      'Arroz basmati seco 1kg',
    );
    expect(resolveContinenteItemName('Arroz carolino')).toBe(
      'Arroz carolino seco 1kg',
    );
    expect(resolveContinenteItemName('Postas de bacalhau muito bem demolhado')).toBe(
      'Postas de bacalhau demolhado ultracongelado',
    );
    expect(resolveContinenteItemName('Lombos de pescada em cubos (sem espinhas)')).toBe(
      'Lombos de pescada ultracongelados (ou filetes de pescada)',
    );
    expect(resolveContinenteItemName('Alperces secos sem sulfitos picados fino')).toBe(
      'Alperces secos',
    );
    expect(resolveContinenteItemName('Gengibre fresco ralado')).toBe(
      'Gengibre fresco',
    );
    expect(resolveContinenteItemName('Pimentão-doce (colorau suave)')).toBe(
      'Pimentão-doce / colorau',
    );
  });

  it('never includes negative "NÃO ..." clauses in any alias entry', () => {
    for (const value of Object.values(CONTINENTE_EXACT_ALIASES)) {
      expect(value).not.toMatch(/\bn[aã]o\b/i);
    }
    for (const rule of CONTINENTE_CONTAINS_ALIASES) {
      expect(rule.target).not.toMatch(/\bn[aã]o\b/i);
    }
  });

  it('applies exact match for cebola and alho without overwriting cebola roxa or alho-francês', () => {
    expect(resolveContinenteItemName('Cebola')).toBe('Cebola nacional');
    expect(resolveContinenteItemName('CEBOLA')).toBe('Cebola nacional');
    expect(resolveContinenteItemName('Cebola roxa')).toBe('Cebola roxa');
    expect(resolveContinenteItemName('Alho-francês (parte branca) em rodelas')).toBe(
      'Alho-francês',
    );
  });

  it('preserves shared "de <X>" qualifier in "<A> ou <B> de <X>" and rewrites generic "A ou B"', () => {
    expect(resolveContinenteItemName('Lombos ou filetes de robalo')).toBe(
      'Lombos de robalo (ou filetes de robalo)',
    );
    expect(resolveContinenteItemName('Peito ou coxas de peru')).toBe(
      'Peito de peru (ou coxas de peru)',
    );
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
    expect(garlicLine).toBe('- Alho seco — 1 rede/embalagem de alho (~2 cabeças)');
    expect(garlicLine).not.toContain('15 un');
    expect(garlicLine).not.toMatch(/\bN[AÃ]O\b/i);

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
      '- Açafrão-das-Índias moído (curcuma) — 1 frasco/embalagem',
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

  it('formats whole produce counted in un cleanly without negative clauses', () => {
    const onionLine = formatGroceryLine({
      name: 'Cebola fatiada fina',
      quantity: 6,
      unit: 'un',
      aisle: 'Produce',
    });
    expect(onionLine).toBe(
      '- Cebola nacional — ~6 unidades (aprox. 1 saco de 1 kg)',
    );
    expect(onionLine).not.toMatch(/fatiada fina/i);
    expect(onionLine).not.toMatch(/\b6 un\b/);
    expect(onionLine).not.toMatch(/\bN[AÃ]O\b/i);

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

  it('emits clean bullet lines with zero negative "NÃO ..." clauses for all problem items', () => {
    const coconutMilkLine = formatGroceryLine({
      name: 'Leite de coco cremoso',
      quantity: 130,
      unit: 'ml',
      aisle: 'Pantry',
    });
    expect(coconutMilkLine).toBe(
      '- Leite de coco para cozinhar (lata) — ~130 ml',
    );
    expect(coconutMilkLine).not.toMatch(/cremoso/i);

    const shrimpLine = formatGroceryLine({
      name: 'Miolo de camarão cru limpo',
      quantity: 140,
      unit: 'g',
      aisle: 'Meat & Fish',
    });
    expect(shrimpLine).toBe('- Miolo de camarão ultracongelado — ~140 g');
    expect(shrimpLine).not.toMatch(/cru limpo/i);

    const basmatiLine = formatGroceryLine({
      name: 'Arroz basmati',
      quantity: 200,
      unit: 'g',
      aisle: 'Pantry',
    });
    expect(basmatiLine).toBe('- Arroz basmati seco 1kg — ~200 g');

    const auditLines = [
      coconutMilkLine,
      shrimpLine,
      basmatiLine,
      formatGroceryLine({ name: 'Cebola fatiada fina', quantity: 6, unit: 'un', aisle: 'Produce' }),
      formatGroceryLine({ name: 'Dentes de alho', quantity: 8, unit: 'un', aisle: 'Produce' }),
      formatGroceryLine({ name: 'Couve-galega em juliana fina', quantity: 200, unit: 'g', aisle: 'Produce' }),
      formatGroceryLine({ name: 'Espinafres frescos', quantity: 150, unit: 'g', aisle: 'Produce' }),
      formatGroceryLine({ name: 'Abacates maduros', quantity: 2, unit: 'pcs', aisle: 'Produce' }),
      formatGroceryLine({ name: 'Bacalhau desfiado bem demolhado', quantity: 300, unit: 'g', aisle: 'Meat & Fish' }),
      formatGroceryLine({ name: 'Carne de peru picada', quantity: 400, unit: 'g', aisle: 'Meat & Fish' }),
      formatGroceryLine({ name: 'Lombos ou filetes de pescada', quantity: 400, unit: 'g', aisle: 'Meat & Fish' }),
      formatGroceryLine({ name: 'Arroz carolino', quantity: 300, unit: 'g', aisle: 'Pantry' }),
    ];

    for (const line of auditLines) {
      expect(line).not.toMatch(/\bN[AÃ]O\b/i);
    }
  });

  it('rounds non-produce discrete units up with Math.ceil and formats weight/volume compactly without boilerplate', () => {
    expect(formatContinenteQuantity('Grão-de-bico', 2.2, 'latas')).toBe('3 latas');
    expect(formatContinenteQuantity('Alho', 0.5, 'cabeças')).toBe('1 cabeças');
    expect(formatContinenteQuantity('Queijo fresco', 1.2, 'embalagens')).toBe(
      '2 embalagens',
    );
    expect(formatContinenteQuantity('Iogurte natural', 3.5, 'pcs', 'Dairy & Eggs')).toBe(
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

  it('builds @Continente prompt with verify-before-add and cart-deduplication rules without blind single-pass phrasing or mutating UI items', () => {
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

    // Must NOT contain blind bulk-add triggers
    expect(handoff.prompt).not.toContain('SEM fazer pré-visualização');
    expect(handoff.prompt).not.toContain('numa única passagem');

    // Must contain autonomous verify-before-add and cart-deduplication rules
    expect(handoff.prompt).toContain(
      'de forma totalmente autónoma — NUNCA pares para me pedir confirmação nem para mostrar pré-visualizações',
    );
    expect(handoff.prompt).toContain(
      'Antes de adicionar cada artigo (especialmente frescos e legumes), confirma internamente o título e categoria do produto via favoritos/histórico ou pesquisa individual',
    );
    expect(handoff.prompt).toContain('Evitar duplicados: consulta primeiro o carrinho atual');
    expect(handoff.prompt).toContain("regista-o apenas em 'Já no carrinho'");
    expect(handoff.prompt).toContain('Verificação antes de adicionar (CRÍTICO):');
    expect(handoff.prompt).toContain('Embalagens e pesos:');
    expect(handoff.prompt).toContain('Prioridade de escolha:');
    expect(handoff.prompt).toContain(
      'em laticínios/iogurtes, prefere embalagens padrão de marca própria',
    );
    expect(handoff.prompt).toContain('Frescura e substituições:');
    expect(handoff.prompt).toContain('1. Artigos adicionados + total estimado.');
    expect(handoff.prompt).toContain('4. Já no carrinho');
    expect(handoff.prompt).toContain('- Batata-doce — ~450 g');
    expect(handoff.prompt).toContain('- Ovos biológicos — 1 embalagem de 6 ovos');
    expect(handoff.prompt).toContain('- Fraldas tamanho 4');
    expect(handoff.prompt).not.toContain('Azeite virgem extra');
    expect(handoff.prompt).not.toContain('Toalhitas');

    // No bullet line inside the shopping list section may contain negative "NÃO ..." clauses
    const listSection = handoff.prompt.split('Lista de compras:\n')[1].split('\n\n')[0];
    const bulletLines = listSection.split('\n');
    expect(bulletLines).toHaveLength(3);
    for (const line of bulletLines) {
      expect(line).not.toMatch(/\bN[AÃ]O\b/i);
    }

    expect(handoff.urlTruncated).toBe(false);
    expect(handoff.url.startsWith(`${CHATGPT_BASE_URL}?q=`)).toBe(true);
    const decodedQuery = decodeURIComponent(
      handoff.url.slice(`${CHATGPT_BASE_URL}?q=`.length),
    );
    expect(decodedQuery).toBe(handoff.prompt);
  });

  it('keeps <= 12 unchecked items unbatched and splits 36 items cleanly into 3 batches of <= 12 items', () => {
    expect(MAX_CONTINENTE_BATCH_SIZE).toBe(12);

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

    // Exactly 12 items -> single unbatched export
    const twelveItems = makeItems(12, 'Produce', 'Legume');
    const handoff12 = prepareContinenteHandoff(twelveItems, {}, [], false);
    expect(handoff12.isBatched).toBe(false);
    expect(handoff12.batches).toHaveLength(1);
    expect(handoff12.prompt).not.toContain('Lote 1 de');

    // 36 items (12 Produce + 12 Meat/Fish/Dairy + 12 Pantry/Frozen) -> 3 semantic batches <= 12
    const produce12 = makeItems(12, 'Produce', 'Legume');
    const proteinDairy12 = [
      ...makeItems(7, 'Meat & Fish', 'Peixe'),
      ...makeItems(5, 'Dairy & Eggs', 'Lacticínio'),
    ];
    const pantry12 = [
      ...makeItems(3, 'Frozen', 'Congelado'),
      ...makeItems(9, 'Pantry', 'Despensa'),
    ];
    const handoff36 = prepareContinenteHandoff(
      [...produce12, ...proteinDairy12, ...pantry12],
      {},
      [],
      false,
    );
    expect(handoff36.isBatched).toBe(true);
    expect(handoff36.batches).toHaveLength(3);
    expect(handoff36.batches[0].itemCount).toBe(12);
    expect(handoff36.batches[0].label).toBe('Hortícolas e Fruta');
    expect(handoff36.batches[1].itemCount).toBe(12);
    expect(handoff36.batches[1].label).toBe('Carne, Peixe e Lacticínios');
    expect(handoff36.batches[2].itemCount).toBe(12);
    expect(handoff36.batches[2].label).toBe('Despensa e Congelados');
    expect(handoff36.batches[0].prompt).toContain('Lote 1 de 3');
    expect(handoff36.batches[1].prompt).toContain('Lote 2 de 3');
    expect(handoff36.batches[2].prompt).toContain('Lote 3 de 3');
    expect(handoff36.batches[0].prompt).toContain(
      'SEM limpar nem remover artigos que já estejam no carrinho',
    );
    expect(handoff36.batches[0].prompt).not.toContain('SEM fazer pré-visualização');
    expect(handoff36.batches[0].prompt).not.toContain('numa única passagem');
  });

  it('splits a 44-item list cleanly into 4 batches of <= 12 items with zero negative bullet clauses', () => {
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
    expect(handoff.batches).toHaveLength(4);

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
      expect(batch.prompt).not.toContain('SEM fazer pré-visualização');
      expect(batch.prompt).not.toContain('numa única passagem');
    }

    // Verify helper directly as well
    const rawSplit = splitContinenteBatches(
      items44.map((i) => ({ name: i.name, quantity: i.quantity, unit: i.unit, aisle: i.aisle })),
    );
    expect(rawSplit.every((b) => b.items.length <= MAX_CONTINENTE_BATCH_SIZE)).toBe(true);
  });

  it('merges duplicate canonical items (eggs, chicken, tuna) before retail-pack rounding', () => {
    const mergedEggs = mergeNormalizedContinenteItems([
      { name: 'Ovos', quantity: 7, unit: 'un', aisle: 'Dairy & Eggs' },
      { name: 'Ovos M', quantity: 2, unit: 'un', aisle: 'Dairy & Eggs' },
    ]);
    expect(mergedEggs).toHaveLength(1);
    expect(mergedEggs[0]).toMatchObject({ name: 'Ovos', quantity: 9 });

    const eggPrompt = buildContinentePrompt([
      { name: 'Ovos', quantity: 7, unit: 'un', aisle: 'Dairy & Eggs' },
      { name: 'Ovos M', quantity: 2, unit: 'un', aisle: 'Dairy & Eggs' },
    ]);
    expect(eggPrompt).toContain('- Ovos — 1 embalagem de 12 ovos');
    expect(eggPrompt).not.toContain('1 embalagem de 6 ovos');
    expect(eggPrompt.match(/- Ovos —/g)).toHaveLength(1);

    // Split chicken variants merge into a single weight line
    const chickenPrompt = buildContinentePrompt([
      { name: 'Coxas de frango', quantity: 400, unit: 'g', aisle: 'Meat & Fish' },
      { name: 'Coxas de frango sem pele', quantity: 300, unit: 'g', aisle: 'Meat & Fish' },
    ]);
    expect(chickenPrompt).toContain('- Coxas de frango frescas — ~700 g');
    expect(chickenPrompt.match(/- Coxas de frango frescas —/g)).toHaveLength(1);

    // Also verify end-to-end through prepareContinenteHandoff
    const handoff = prepareContinenteHandoff(
      [
        {
          key: 'egg::pcs',
          canonical_id: 'egg',
          name: 'Ovos',
          quantity: 7,
          unit: 'pcs',
          aisle: 'Dairy & Eggs',
          is_pantry_staple: false,
          meals: ['A'],
        },
        {
          key: 'eggs::pcs',
          canonical_id: 'eggs',
          name: 'Ovos cozidos',
          quantity: 2,
          unit: 'pcs',
          aisle: 'Dairy & Eggs',
          is_pantry_staple: false,
          meals: ['B'],
        },
      ],
      {},
      [],
      false,
    );
    expect(handoff.itemCount).toBe(1);
    expect(handoff.prompt).toContain('- Ovos — 1 embalagem de 12 ovos');
  });

  it('converts canned tuna and cooked jarred/canned legumes using drained weight', () => {
    expect(
      formatGroceryLine({
        name: 'Atum ao natural',
        quantity: 170,
        unit: 'g',
        aisle: 'Pantry',
      }),
    ).toBe('- Atum ao natural — 2 latas (~170 g peso escorrido)');

    expect(
      formatGroceryLine({
        name: 'Atum ao natural',
        quantity: 85,
        unit: 'g',
        aisle: 'Pantry',
      }),
    ).toBe('- Atum ao natural — 1 lata (~85 g peso escorrido)');

    expect(
      formatGroceryLine({
        name: 'Atum em azeite',
        quantity: 240,
        unit: 'g',
        aisle: 'Pantry',
      }),
    ).toBe('- Atum em azeite — 3 latas (~240 g peso escorrido)');

    // Cooked jarred/canned legumes: small vs large jar/can sizing
    expect(
      formatContinenteQuantity('Grão-de-bico cozido sem sal', 240, 'g', 'Pantry'),
    ).toBe('1 lata/frasco de ~400 g (~240 g peso escorrido)');
    expect(
      formatContinenteQuantity('Feijão-branco cozido sem sal', 320, 'g', 'Pantry'),
    ).toBe('1 frasco grande de ~540 g (~320 g peso escorrido)');
    expect(
      formatContinenteQuantity('Grão-de-bico cozido sem sal', 480, 'g', 'Pantry'),
    ).toBe('2 latas/frascos de ~400 g (~480 g peso escorrido)');

    // Frozen peas remain weight-based (not jarred/canned)
    expect(
      formatContinenteQuantity('Ervilhas cozidas', 150, 'g', 'Frozen'),
    ).toBe('~150 g');
  });

  it('formats juices/liquids and bread cleanly without loose-unit or whole-loaf bugs', () => {
    const ojLine = formatGroceryLine({
      name: 'Sumo de laranja natural',
      quantity: 1,
      unit: 'un',
      aisle: 'Produce',
    });
    expect(ojLine).toBe('- Sumo de laranja natural 100% — 1 garrafa');
    expect(ojLine).not.toMatch(/unidade solta/i);

    const brothLine = formatGroceryLine({
      name: 'Caldo de legumes',
      quantity: 1,
      unit: 'un',
      aisle: 'Pantry',
    });
    expect(brothLine).toBe('- Caldo de legumes — 1 embalagem/garrafa');
    expect(brothLine).not.toMatch(/unidade solta/i);

    const slicedBreadLine = formatGroceryLine({
      name: 'Pão de mistura fatiado',
      quantity: 5,
      unit: 'un',
      aisle: 'Bakery',
    });
    expect(slicedBreadLine).toBe(
      '- Pão de mistura — 1 embalagem / pão fatiado (~5 fatias)',
    );

    const rollsLine = formatGroceryLine({
      name: 'Pão carcaça',
      quantity: 4,
      unit: 'un',
      aisle: 'Bakery',
    });
    expect(rollsLine).toBe('- Pão carcaça — ~4 pães individuais (padaria)');
  });

  it('resolves Tomate maduro triturado and Flocos de aveia moídos cleanly', () => {
    expect(resolveContinenteItemName('Tomate maduro triturado')).toBe(
      'Tomate triturado natural',
    );
    expect(resolveContinenteItemName('Tomate maduro triturado ou polpa')).toBe(
      'Tomate triturado natural',
    );
    expect(resolveContinenteItemName('Flocos de aveia moídos')).toBe(
      'Farinha de aveia ou flocos de aveia',
    );
    expect(resolveContinenteItemName('Flocos de aveia moídos')).not.toMatch(
      /mo[ií]dos/i,
    );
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

  it('maps cooked/shredded poultry to fresh chicken breast while preserving cozidas on legumes', () => {
    expect(
      formatGroceryLine({
        name: 'Peito de frango desfiado cozido',
        quantity: 220,
        unit: 'g',
        aisle: 'Meat & Fish',
      }),
    ).toBe('- Peito de frango fresco — ~220 g');

    expect(resolveContinenteItemName('Peito de frango cozido')).toBe(
      'Peito de frango fresco',
    );
    expect(resolveContinenteItemName('Frango desfiado cozido')).toBe(
      'Peito de frango fresco',
    );
    expect(resolveContinenteItemName('Frango desfiado')).toBe(
      'Peito de frango fresco',
    );

    expect(
      formatGroceryLine({
        name: 'Lentilhas cozidas',
        quantity: 180,
        unit: 'g',
        aisle: 'Pantry',
      }),
    ).toBe('- Lentilhas cozidas — ~180 g');

    expect(
      formatGroceryLine({
        name: 'Ervilhas cozidas',
        quantity: 85,
        unit: 'g',
        aisle: 'Frozen',
      }),
    ).toBe('- Ervilhas cozidas — ~85 g');
  });

  it('normalizes tortillas and wraps from un to retail packs (~6 per pack)', () => {
    expect(
      formatGroceryLine({
        name: 'Tortilhas macias de trigo',
        quantity: 3,
        unit: 'un',
        aisle: 'Bakery',
      }),
    ).toBe('- Tortilhas de trigo — 1 embalagem (~3 tortilhas)');

    expect(
      formatGroceryLine({
        name: 'Tortilhas macias de trigo',
        quantity: 8,
        unit: 'un',
        aisle: 'Bakery',
      }),
    ).toBe('- Tortilhas de trigo — 2 embalagens (~8 tortilhas)');

    expect(
      formatGroceryLine({
        name: 'Wraps integrais',
        quantity: 4,
        unit: 'un',
        aisle: 'Bakery',
      }),
    ).toBe('- Wraps integrais — 1 embalagem (~4 tortilhas)');
  });

  it('disambiguates Requeijão para barrar to Queijo creme natural (ou requeijão tradicional)', () => {
    expect(resolveContinenteItemName('Requeijão para barrar')).toBe(
      'Queijo creme natural (ou requeijão tradicional)',
    );
  });
});
