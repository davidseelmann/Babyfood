import { AISLE_ORDER, UNIT_LABELS } from './constants';
import {
  normalizeContinenteKey,
  resolveContinenteItemName,
  sanitizeContinenteItemName,
} from './continenteAliases';
import { formatCulinaryNumber } from './formatters';
import type {
  Aisle,
  CustomGroceryItem,
  GroceryItem,
  MetricUnit,
} from '../types/recipe';

export const CHATGPT_BASE_URL = 'https://chatgpt.com/';
export const MAX_CHATGPT_URL_LENGTH = 3500;
export const MAX_CONTINENTE_BATCH_SIZE = 12;

export type ContinenteUnit = MetricUnit | string;

export interface ContinentePromptItem {
  name: string;
  quantity?: number;
  unit?: ContinenteUnit;
  aisle?: Aisle;
  notes?: string;
}

export interface ContinentePromptBatchOptions {
  batchIndex: number;
  batchTotal: number;
  label?: string;
}

export interface ContinenteHandoffBatch {
  batchIndex: number;
  batchTotal: number;
  label: string;
  itemCount: number;
  items: ContinentePromptItem[];
  prompt: string;
  url: string;
  urlTruncated: boolean;
}

export interface ContinenteHandoffResult {
  itemCount: number;
  prompt: string;
  url: string;
  urlTruncated: boolean;
  isBatched: boolean;
  batches: ContinenteHandoffBatch[];
}

const UNIT_COUNT_UNITS = new Set(['pcs', 'un', 'unidade', 'unidades']);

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
  'folha',
  'folhas',
]);

const WEIGHT_OR_VOLUME_UNITS = new Set(['g', 'kg', 'ml', 'l', 'tbsp', 'tsp']);

const SPICE_RETAIL_PACK_UNITS = new Set([
  'pcs',
  'un',
  'unidade',
  'unidades',
  'folha',
  'folhas',
  'ml',
  'tbsp',
  'tsp',
]);

const PRODUCE_BATCH_AISLES = new Set<Aisle>(['Produce']);

const PROTEIN_DAIRY_BATCH_AISLES = new Set<Aisle>([
  'Meat & Fish',
  'Dairy & Eggs',
  'Bakery',
]);

const FRESH_BATCH_AISLES = new Set<Aisle>([
  'Produce',
  'Meat & Fish',
  'Dairy & Eggs',
  'Bakery',
]);

const SPICE_OR_DRIED_HERB_PATTERN =
  /\b(?:folhas?\s+de\s+louro|louro|canela|cominhos?|curcuma|acafrao|oregaos?|pimentao[\s-]doce|colorau|papri[ck]a|tomilho|alecrim|noz[\s-]moscada|caril|garam\s+masala|pimenta(?:\s+(?:preta|branca|caiena|rosa))?|cravinho|cardamomo|erva[\s-]doce|ervas\s+(?:de\s+provenca|aromaticas\s+secas)|manjericao\s+seco|salsa\s+seca|coentros\s+em\s+po|gengibre\s+em\s+po|alho\s+em\s+po)\b/;

const LIQUID_PANTRY_BOTTLE_PATTERN = /\b(?:azeite|oleo|vinagre)\b/;

const WHOLE_PRODUCE_PATTERN =
  /\b(?:cebolas?|limao|limoes|laranjas?|abacates?|bananas?|macas?|peras?|mangas?|pepinos?|tomates?|cenouras?|batatas?(?:[\s-]doce)?|curgetes?|beringelas?|pimentos?|alho[\s-]frances|marmelos?|kiwis?|pessegos?|ameixas?|tangerinas?|clementinas?|limas?|aboboras?|beterrabas?|nabos?|brocolos?|couve[\s-]flor)\b/;

const CANNED_TUNA_PATTERN = /\batum\s+(?:ao\s+natural|em\s+(?:azeite|oleo))\b/;

const COOKED_LEGUME_PATTERN =
  /\b(?:grao[\s-]de[\s-]bico|feijao[\s-](?:branco|preto|encarnado|frade|manteiga|vermelho)|ervilhas(?:\s+doces)?)\s+cozid[ao]s?\b/;

const LIQUID_OR_JUICE_PATTERN = /\b(?:sumo|leite|bebida|caldo|natas)\b/;

const BREAD_PATTERN = /\bpao\b/;

const BREAD_ROLL_PATTERN =
  /\b(?:carcacas?|papo[\s-]secos?|paozinhos?|mini[\s-]pao|bola\s+de\s+pao)\b/;

const BREAD_SLICE_UNITS = new Set([
  'pcs',
  'un',
  'unidade',
  'unidades',
  'fatia',
  'fatias',
]);

const TORTILLA_OR_WRAP_PATTERN = /\b(?:tortilhas?|wraps?)\b/;

/**
 * Extracts only unchecked / remaining items from the active grocery list,
 * respecting the current pantry-staples visibility toggle and preserving
 * quantities, units, aisles, and optional notes.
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
        aisle: item.aisle,
      });
    }

    const aisleCustomItems = customItems
      .filter((item) => item.aisle === aisle && !item.checked)
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const item of aisleCustomItems) {
      result.push({
        name: item.name,
        aisle: item.aisle,
      });
    }
  }

  return result;
}

function isEggItem(name: string): boolean {
  return /\bovos?\b/.test(normalizeContinenteKey(name));
}

function isGarlicClovesItem(name: string, normalizedUnit: string): boolean {
  const norm = normalizeContinenteKey(sanitizeContinenteItemName(name));
  if (/alho[\s-]frances/.test(norm)) {
    return false;
  }
  if (/\bdentes?\s+de\s+alho\b/.test(norm)) {
    return (
      UNIT_COUNT_UNITS.has(normalizedUnit) ||
      normalizedUnit === 'dente' ||
      normalizedUnit === 'dentes'
    );
  }
  if (/\balho\b/.test(norm)) {
    if (normalizedUnit === 'dente' || normalizedUnit === 'dentes') {
      return true;
    }
    if (
      (norm === 'alho' || norm === 'alho seco') &&
      UNIT_COUNT_UNITS.has(normalizedUnit)
    ) {
      return true;
    }
  }
  return false;
}

function isSpiceOrDriedHerbItem(name: string): boolean {
  const norm = normalizeContinenteKey(name);
  return SPICE_OR_DRIED_HERB_PATTERN.test(norm);
}

function isLiquidPantryBottleItem(name: string): boolean {
  const norm = normalizeContinenteKey(name);
  return LIQUID_PANTRY_BOTTLE_PATTERN.test(norm);
}

function isLiquidOrJuiceItem(name: string): boolean {
  const norm = normalizeContinenteKey(sanitizeContinenteItemName(name));
  return LIQUID_OR_JUICE_PATTERN.test(norm);
}

function isCannedTunaItem(name: string): boolean {
  const norm = normalizeContinenteKey(sanitizeContinenteItemName(name));
  return CANNED_TUNA_PATTERN.test(norm);
}

function isCookedLegumeItem(name: string, aisle?: Aisle): boolean {
  if (aisle === 'Frozen') {
    return false;
  }
  const norm = normalizeContinenteKey(sanitizeContinenteItemName(name));
  return COOKED_LEGUME_PATTERN.test(norm);
}

function isBreadItem(name: string): boolean {
  const norm = normalizeContinenteKey(sanitizeContinenteItemName(name));
  if (/\bpao\s+ralado\b/.test(norm)) {
    return false;
  }
  return BREAD_PATTERN.test(norm);
}

function isBreadRollItem(name: string): boolean {
  const norm = normalizeContinenteKey(sanitizeContinenteItemName(name));
  return BREAD_ROLL_PATTERN.test(norm);
}

function isTortillaOrWrapItem(name: string): boolean {
  const norm = normalizeContinenteKey(sanitizeContinenteItemName(name));
  return TORTILLA_OR_WRAP_PATTERN.test(norm);
}

function isWholeProduceItem(name: string, aisle?: Aisle): boolean {
  if (isLiquidOrJuiceItem(name)) {
    return false;
  }
  if (aisle === 'Produce') {
    return true;
  }
  const norm = normalizeContinenteKey(sanitizeContinenteItemName(name));
  return WHOLE_PRODUCE_PATTERN.test(norm);
}

function toMilliliters(quantity: number, normalizedUnit: string): number | null {
  switch (normalizedUnit) {
    case 'ml':
      return quantity;
    case 'l':
      return quantity * 1000;
    case 'tbsp':
      return quantity * 15;
    case 'tsp':
      return quantity * 5;
    default:
      return null;
  }
}

/**
 * Post-normalization deduplication & quantity merging:
 *  1. Sanitizes and maps each item to its canonical Continente target name.
 *  2. Merges items that share the same canonical target name AND compatible
 *     unit (summing raw quantities: g+g/kg, ml+ml/l, un/pcs+un/pcs, garlic cloves)
 *     BEFORE retail-pack rounding so egg packs, meat totals, and canned fish
 *     are rounded once on the combined total.
 */
export function mergeNormalizedContinenteItems(
  items: ContinentePromptItem[],
): ContinentePromptItem[] {
  interface MergeBucket {
    name: string;
    aisle?: Aisle;
    notes: string[];
    hasQuantity: boolean;
    quantity: number;
    unitGroup: string;
    originalUnit?: ContinenteUnit;
    allOriginalUnitSame: boolean;
  }

  const buckets = new Map<string, MergeBucket>();
  const orderedKeys: string[] = [];

  for (const item of items) {
    const resolvedName = resolveContinenteItemName(item.name);
    const canonicalKey = normalizeContinenteKey(resolvedName);
    const trimmedNotes = item.notes?.trim() ?? '';

    let unitGroup = '__no_qty__';
    let baseQty = 0;
    let hasQuantity = false;
    let normalizedUnit = '';

    if (item.quantity !== undefined && item.unit) {
      hasQuantity = true;
      normalizedUnit = normalizeContinenteKey(item.unit);

      if (
        isGarlicClovesItem(item.name, normalizedUnit) ||
        isGarlicClovesItem(resolvedName, normalizedUnit)
      ) {
        unitGroup = 'dentes';
        baseQty = item.quantity;
      } else if (UNIT_COUNT_UNITS.has(normalizedUnit)) {
        unitGroup = 'pcs';
        baseQty = item.quantity;
      } else if (normalizedUnit === 'g' || normalizedUnit === 'kg') {
        unitGroup = 'weight_g';
        baseQty = normalizedUnit === 'kg' ? item.quantity * 1000 : item.quantity;
      } else if (normalizedUnit === 'ml' || normalizedUnit === 'l') {
        unitGroup = 'volume_ml';
        baseQty = normalizedUnit === 'l' ? item.quantity * 1000 : item.quantity;
      } else {
        unitGroup = normalizedUnit;
        baseQty = item.quantity;
      }
    }

    const mergeKey = `${canonicalKey}::${unitGroup}`;
    const existing = buckets.get(mergeKey);

    if (existing) {
      if (hasQuantity) {
        existing.quantity += baseQty;
        if (
          existing.originalUnit !== undefined &&
          normalizeContinenteKey(existing.originalUnit) !== normalizedUnit
        ) {
          existing.allOriginalUnitSame = false;
        }
      }
      if (!existing.aisle && item.aisle) {
        existing.aisle = item.aisle;
      }
      if (trimmedNotes && !existing.notes.includes(trimmedNotes)) {
        existing.notes.push(trimmedNotes);
      }
    } else {
      orderedKeys.push(mergeKey);
      buckets.set(mergeKey, {
        name: resolvedName,
        aisle: item.aisle,
        notes: trimmedNotes ? [trimmedNotes] : [],
        hasQuantity,
        quantity: baseQty,
        unitGroup,
        originalUnit: item.unit,
        allOriginalUnitSame: true,
      });
    }
  }

  return orderedKeys.map((key) => {
    const bucket = buckets.get(key)!;
    const merged: ContinentePromptItem = {
      name: bucket.name,
      ...(bucket.aisle ? { aisle: bucket.aisle } : {}),
      ...(bucket.notes.length > 0 ? { notes: bucket.notes.join('; ') } : {}),
    };

    if (bucket.hasQuantity) {
      if (bucket.unitGroup === 'weight_g') {
        if (
          bucket.allOriginalUnitSame &&
          bucket.originalUnit &&
          normalizeContinenteKey(bucket.originalUnit) === 'kg'
        ) {
          merged.quantity = bucket.quantity / 1000;
          merged.unit = 'kg';
        } else {
          merged.quantity = bucket.quantity;
          merged.unit = 'g';
        }
      } else if (bucket.unitGroup === 'volume_ml') {
        if (
          bucket.allOriginalUnitSame &&
          bucket.originalUnit &&
          normalizeContinenteKey(bucket.originalUnit) === 'l'
        ) {
          merged.quantity = bucket.quantity / 1000;
          merged.unit = 'l';
        } else {
          merged.quantity = bucket.quantity;
          merged.unit = 'ml';
        }
      } else if (bucket.unitGroup === 'dentes') {
        merged.quantity = bucket.quantity;
        merged.unit = 'dentes';
      } else {
        merged.quantity = bucket.quantity;
        merged.unit = bucket.originalUnit;
      }
    }

    return merged;
  });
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
 * Converts recipe garlic clove counts to retail garlic packs so Continente
 * never adds N packs for N cloves.
 */
export function formatGarlicPackQuantity(cloveCount: number): string {
  const cloves = Math.max(1, Math.ceil(cloveCount));
  if (cloves <= 10) {
    return '1 cabeça/embalagem de alho';
  }
  return '1 rede/embalagem de alho (~2 cabeças)';
}

/**
 * Export-only quantity normalization for Continente Online:
 *  - Garlic cloves: retail head/net pack (never raw clove count as `un`).
 *  - Spices & dried herbs in un/ml/<30g: `1 frasco/embalagem`.
 *  - Canned fish (tuna) in g/kg: drained-weight can count (~85 g drained/can).
 *  - Cooked jarred/canned legumes in g/kg: drained-weight jar/can sizing (~240 g small / ~400 g large).
 *  - Liquid pantry bottles (azeite, oils, vinegars) < 500 ml: `1 garrafa padrão`.
 *  - Juices & liquids in `un`/`pcs`: `1 garrafa` / `1 embalagem/garrafa` (never `unidade solta`).
 *  - Bread in `un`/`pcs`/`fatias`: sliced pack (`1 embalagem / pão fatiado (~N fatias)`) or explicit rolls.
 *  - Eggs: standard retail packs (6 / 12 / 1x12+1x6 ...).
 *  - Whole produce counted in `un`: explicit single-bag or loose-unit phrasing.
 *  - Other discrete countable units: rounded up with Math.ceil.
 *  - Weight / volume units: compact `~<qty> <unit>` (pack rule lives once in header).
 */
export function formatContinenteQuantity(
  name: string,
  quantity: number,
  unit: ContinenteUnit,
  aisle?: Aisle,
): string {
  const normalizedUnit = normalizeContinenteKey(unit);

  // 1. Garlic cloves -> retail pack
  if (isGarlicClovesItem(name, normalizedUnit)) {
    return formatGarlicPackQuantity(quantity);
  }

  // 2. Spices & dried herbs -> 1 jar/pack regardless of un, ml, or < 30 g
  if (
    isSpiceOrDriedHerbItem(name) &&
    (SPICE_RETAIL_PACK_UNITS.has(normalizedUnit) ||
      (normalizedUnit === 'g' && quantity < 30))
  ) {
    return '1 frasco/embalagem';
  }

  // 3. Canned tuna drained-weight conversion (~85 g drained per standard ~120 g can)
  if (
    isCannedTunaItem(name) &&
    (normalizedUnit === 'g' || normalizedUnit === 'kg')
  ) {
    const grams = normalizedUnit === 'kg' ? quantity * 1000 : quantity;
    const cans = Math.max(1, Math.ceil(grams / 85));
    const formattedGrams = formatCulinaryNumber(grams);
    return `${cans} ${cans === 1 ? 'lata' : 'latas'} (~${formattedGrams} g peso escorrido)`;
  }

  // 4. Cooked jarred/canned legumes drained-weight sizing (~240 g small can/jar, ~400 g large jar)
  if (
    isCookedLegumeItem(name, aisle) &&
    (normalizedUnit === 'g' || normalizedUnit === 'kg')
  ) {
    const grams = normalizedUnit === 'kg' ? quantity * 1000 : quantity;
    const formattedGrams = formatCulinaryNumber(grams);
    if (grams <= 240) {
      return `1 lata/frasco de ~400 g (~${formattedGrams} g peso escorrido)`;
    }
    if (grams <= 400) {
      return `1 frasco grande de ~540 g (~${formattedGrams} g peso escorrido)`;
    }
    if (grams <= 480) {
      return `2 latas/frascos de ~400 g (~${formattedGrams} g peso escorrido)`;
    }
    const largeJars = Math.ceil(grams / 400);
    return `${largeJars} frascos grandes de ~540 g (~${formattedGrams} g peso escorrido)`;
  }

  const unitLabel =
    unit in UNIT_LABELS ? UNIT_LABELS[unit as MetricUnit] : unit.trim();
  const formattedNumber = formatCulinaryNumber(quantity);

  // 5. Liquid pantry bottles (azeite, oils, vinegars) < 500 ml -> 1 standard bottle
  if (isLiquidPantryBottleItem(name)) {
    const mlEquivalent = toMilliliters(quantity, normalizedUnit);
    if (mlEquivalent !== null && mlEquivalent < 500) {
      return `1 garrafa padrão (~${formattedNumber} ${unitLabel})`;
    }
  }

  // 6. Bread in `un`/`pcs`/`fatias`: sliced pack vs individual rolls
  if (isBreadItem(name) && BREAD_SLICE_UNITS.has(normalizedUnit)) {
    const wholeCount = Math.max(1, Math.ceil(quantity));
    if (isBreadRollItem(name)) {
      return `~${wholeCount} ${wholeCount === 1 ? 'pão individual' : 'pães individuais'} (padaria)`;
    }
    const packs = Math.max(1, Math.ceil(wholeCount / 16));
    const sliceLabel = wholeCount === 1 ? 'fatia' : 'fatias';
    return packs === 1
      ? `1 embalagem / pão fatiado (~${wholeCount} ${sliceLabel})`
      : `${packs} embalagens / pão fatiado (~${wholeCount} ${sliceLabel})`;
  }

  // 7. Discrete countable units
  if (DISCRETE_UNITS.has(normalizedUnit)) {
    if (isEggItem(name)) {
      return formatEggPackQuantity(quantity);
    }

    const wholeCount = Math.max(1, Math.ceil(quantity));

    // Tortillas / wraps in `un`/`pcs`: retail packs (~6 per pack)
    if (UNIT_COUNT_UNITS.has(normalizedUnit) && isTortillaOrWrapItem(name)) {
      const packs = Math.max(1, Math.ceil(wholeCount / 6));
      const packLabel = packs === 1 ? 'embalagem' : 'embalagens';
      const tortillaLabel = wholeCount === 1 ? 'tortilha' : 'tortilhas';
      return `${packs} ${packLabel} (~${wholeCount} ${tortillaLabel})`;
    }

    // Juices & liquids in `un`/`pcs`: never emit `unidade(s) solta(s)`
    if (UNIT_COUNT_UNITS.has(normalizedUnit) && isLiquidOrJuiceItem(name)) {
      const norm = normalizeContinenteKey(sanitizeContinenteItemName(name));
      if (/\bsumo\s+de\s+laranja\b/.test(norm)) {
        return wholeCount === 1 ? '1 garrafa' : `${wholeCount} garrafas`;
      }
      return wholeCount === 1
        ? '1 embalagem/garrafa'
        : `${wholeCount} embalagens/garrafas`;
    }

    // Whole produce in `un` / `pcs`: prevent bag multiplication without negative clauses
    if (
      UNIT_COUNT_UNITS.has(normalizedUnit) &&
      isWholeProduceItem(name, aisle)
    ) {
      if (wholeCount >= 4) {
        return `~${wholeCount} unidades (aprox. 1 saco de 1 kg)`;
      }
      if (wholeCount === 1) {
        return '~1 unidade solta';
      }
      return `~${wholeCount} unidades soltas`;
    }

    const discreteUnitLabel =
      normalizedUnit === 'pcs' ? UNIT_LABELS.pcs : unit.trim();
    return `${wholeCount} ${discreteUnitLabel}`;
  }

  // 8. Weight / volume units -> compact approximation without per-line boilerplate
  if (WEIGHT_OR_VOLUME_UNITS.has(normalizedUnit)) {
    return `~${formattedNumber} ${unitLabel}`;
  }

  return `${formattedNumber} ${unitLabel}`;
}

/**
 * Formats a single grocery item as a compact bullet line for the Continente
 * export prompt, applying export-only sanitization, alias hints, and retail-pack
 * quantity normalization.
 */
export function formatGroceryLine(item: ContinentePromptItem): string {
  const resolvedName = resolveContinenteItemName(item.name);
  const qtyPart =
    item.quantity !== undefined && item.unit
      ? ` — ${formatContinenteQuantity(item.name, item.quantity, item.unit, item.aisle)}`
      : '';
  const notesPart = item.notes?.trim() ? ` (${item.notes.trim()})` : '';
  return `- ${resolvedName}${qtyPart}${notesPart}`;
}

function splitEvenly<T>(items: T[], parts: number): T[][] {
  if (parts <= 1 || items.length === 0) {
    return items.length > 0 ? [items] : [];
  }
  const result: T[][] = [];
  const baseSize = Math.floor(items.length / parts);
  const remainder = items.length % parts;
  let offset = 0;

  for (let i = 0; i < parts; i += 1) {
    const size = baseSize + (i < remainder ? 1 : 0);
    result.push(items.slice(offset, offset + size));
    offset += size;
  }

  return result;
}

function deriveBatchLabel(items: ContinentePromptItem[]): string {
  const hasProduce = items.some(
    (item) => item.aisle !== undefined && PRODUCE_BATCH_AISLES.has(item.aisle),
  );
  const hasProteinDairy = items.some(
    (item) =>
      item.aisle !== undefined && PROTEIN_DAIRY_BATCH_AISLES.has(item.aisle),
  );
  const hasFresh = items.some(
    (item) => !item.aisle || FRESH_BATCH_AISLES.has(item.aisle),
  );
  const hasPantry = items.some(
    (item) => item.aisle !== undefined && !FRESH_BATCH_AISLES.has(item.aisle),
  );

  if (hasProduce && !hasProteinDairy && !hasPantry && items.every((i) => i.aisle === 'Produce')) {
    return 'Hortícolas e Fruta';
  }
  if (hasProteinDairy && !hasProduce && !hasPantry && items.every((i) => i.aisle !== undefined && PROTEIN_DAIRY_BATCH_AISLES.has(i.aisle))) {
    return 'Carne, Peixe e Lacticínios';
  }
  if (hasFresh && !hasPantry) return 'Frescos';
  if (hasPantry && !hasFresh) return 'Despensa e Congelados';
  return 'Frescos e Despensa';
}

/**
 * Splits large grocery lists (> maxBatchSize) into balanced batches of at most
 * `maxBatchSize` items, keeping Fresh/Produce, Meat/Fish/Dairy, and
 * Pantry/Frozen grouped cleanly whenever it does not add an extra batch.
 */
export function splitContinenteBatches(
  items: ContinentePromptItem[],
  maxBatchSize: number = MAX_CONTINENTE_BATCH_SIZE,
): Array<{ items: ContinentePromptItem[]; label: string }> {
  if (items.length === 0) return [];
  if (items.length <= maxBatchSize) {
    return [{ items, label: 'Lista completa' }];
  }

  const totalBatchesNeeded = Math.ceil(items.length / maxBatchSize);

  // 1. Try 3-way semantic grouping: Produce, Meat/Fish/Dairy/Bakery, Pantry/Frozen
  const produceItems = items.filter(
    (item) => item.aisle !== undefined && PRODUCE_BATCH_AISLES.has(item.aisle),
  );
  const proteinDairyItems = items.filter(
    (item) =>
      item.aisle !== undefined && PROTEIN_DAIRY_BATCH_AISLES.has(item.aisle),
  );
  const pantryItems = items.filter(
    (item) => item.aisle !== undefined && !FRESH_BATCH_AISLES.has(item.aisle),
  );
  const unassignedItems = items.filter((item) => item.aisle === undefined);

  if (
    unassignedItems.length === 0 &&
    produceItems.length > 0 &&
    proteinDairyItems.length > 0 &&
    pantryItems.length > 0
  ) {
    const produceBatches = Math.ceil(produceItems.length / maxBatchSize);
    const proteinDairyBatches = Math.ceil(
      proteinDairyItems.length / maxBatchSize,
    );
    const pantryBatches = Math.ceil(pantryItems.length / maxBatchSize);

    if (produceBatches + proteinDairyBatches + pantryBatches === totalBatchesNeeded) {
      return [
        ...splitEvenly(produceItems, produceBatches).map((chunk) => ({
          items: chunk,
          label: 'Hortícolas e Fruta',
        })),
        ...splitEvenly(proteinDairyItems, proteinDairyBatches).map((chunk) => ({
          items: chunk,
          label: 'Carne, Peixe e Lacticínios',
        })),
        ...splitEvenly(pantryItems, pantryBatches).map((chunk) => ({
          items: chunk,
          label: 'Despensa e Congelados',
        })),
      ];
    }
  }

  // 2. Try 2-way semantic grouping: Fresh vs Pantry/Frozen
  const freshItems = items.filter(
    (item) => !item.aisle || FRESH_BATCH_AISLES.has(item.aisle),
  );
  const freshBatchesCount =
    freshItems.length > 0 ? Math.ceil(freshItems.length / maxBatchSize) : 0;
  const pantryBatchesCount =
    pantryItems.length > 0 ? Math.ceil(pantryItems.length / maxBatchSize) : 0;

  if (
    freshItems.length > 0 &&
    pantryItems.length > 0 &&
    freshBatchesCount + pantryBatchesCount === totalBatchesNeeded
  ) {
    return [
      ...splitEvenly(freshItems, freshBatchesCount).map((chunk) => ({
        items: chunk,
        label: 'Frescos',
      })),
      ...splitEvenly(pantryItems, pantryBatchesCount).map((chunk) => ({
        items: chunk,
        label: 'Despensa e Congelados',
      })),
    ];
  }

  // 3. Balanced aisle-ordered fallback
  return splitEvenly(items, totalBatchesNeeded).map((chunk) => ({
    items: chunk,
    label: deriveBatchLabel(chunk),
  }));
}

/**
 * Builds a concise European Portuguese prompt tailored for ChatGPT's official
 * Continente Online integration, enforcing an autonomous verify-then-add
 * workflow with cart deduplication and centralized category guardrails.
 */
export function buildContinentePrompt(
  items: ContinentePromptItem[],
  batchOptions?: ContinentePromptBatchOptions,
): string {
  if (items.length === 0) return '';

  const mergedItems = mergeNormalizedContinenteItems(items);
  const bullets = mergedItems.map(formatGroceryLine).join('\n');
  const isBatch =
    batchOptions !== undefined && batchOptions.batchTotal > 1;

  const headerLine = isBatch
    ? `@Continente [Lote ${batchOptions.batchIndex} de ${batchOptions.batchTotal}${batchOptions.label ? ` — ${batchOptions.label}` : ''}] Adiciona os artigos abaixo ao meu carrinho do Continente Online de forma totalmente autónoma — NUNCA pares para me pedir confirmação nem para mostrar pré-visualizações, e SEM limpar nem remover artigos que já estejam no carrinho.`
    : '@Continente Adiciona os artigos abaixo ao meu carrinho do Continente Online de forma totalmente autónoma — NUNCA pares para me pedir confirmação nem para mostrar pré-visualizações.';

  return [
    headerLine,
    '',
    'Regras automáticas:',
    '- Verificação antes de adicionar (CRÍTICO): Antes de adicionar cada artigo (especialmente frescos e legumes), confirma internamente o título e categoria do produto via favoritos/histórico ou pesquisa individual. NUNCA deixes o motor de correspondência automática adicionar artigos cujo título não corresponda claramente ao ingrediente (ex.: livros, massas recheadas como ravioli/tortellini, bolachas, cosméticos ou refeições prontas).',
    "- Evitar duplicados: consulta primeiro o carrinho atual. Se um artigo igual ou equivalente já lá estiver (de um lote anterior ou pedido prévio), NÃO o adiciones novamente nem dupliques a quantidade — regista-o apenas em 'Já no carrinho'.",
    '- Embalagens e pesos: aproxima cada quantidade (~g, ~ml, ~un) pela embalagem ou unidade padrão mais próxima (por excesso), sem multiplicar sacos.',
    '- Prioridade de escolha: 1.º favoritos/histórico; 2.º opção mais económica equivalente ou com promoção/cupão Cartão Continente — em laticínios/iogurtes, prefere embalagens padrão de marca própria (ex.: marca Continente ou melhor preço/kg) em vez de copos individuais gourmet pequenos.',
    '- Frescura e substituições: prefere versões frescas ou ultracongeladas simples (NÃO fumadas, pré-cozinhadas, temperadas ou pronto a comer); se a variante exata não existir, escolhe o produto base simples.',
    '',
    isBatch
      ? `Lista de compras (Lote ${batchOptions.batchIndex} de ${batchOptions.batchTotal}):`
      : 'Lista de compras:',
    bullets,
    '',
    'Só depois de atualizares o carrinho, apresenta um resumo curto com:',
    '1. Artigos adicionados + total estimado.',
    '2. Substituições ou aproximações de peso feitas.',
    '3. Artigos indisponíveis/sem substituto.',
    '4. Já no carrinho (se algum artigo foi ignorado por já existir).',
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
  maxBatchSize: number = MAX_CONTINENTE_BATCH_SIZE,
): ContinenteHandoffResult {
  const uncheckedItems = extractUncheckedGroceryItems(
    items,
    checkedGroceries,
    customItems,
    hidePantryStaples,
  );
  const mergedItems = mergeNormalizedContinenteItems(uncheckedItems);

  const rawBatches = splitContinenteBatches(mergedItems, maxBatchSize);
  const batchTotal = rawBatches.length;

  const batches: ContinenteHandoffBatch[] = rawBatches.map((batch, idx) => {
    const batchIndex = idx + 1;
    const batchOptions: ContinentePromptBatchOptions | undefined =
      batchTotal > 1
        ? { batchIndex, batchTotal, label: batch.label }
        : undefined;
    const batchPrompt = buildContinentePrompt(batch.items, batchOptions);
    const { url, urlTruncated } = buildChatGptContinenteUrl(
      batchPrompt,
      maxUrlLength,
    );

    return {
      batchIndex,
      batchTotal,
      label: batch.label,
      itemCount: batch.items.length,
      items: batch.items,
      prompt: batchPrompt,
      url,
      urlTruncated,
    };
  });

  const isBatched = batches.length > 1;
  const fullPrompt =
    batches.length === 1
      ? batches[0].prompt
      : buildContinentePrompt(mergedItems);
  const fullLink =
    batches.length === 1
      ? { url: batches[0].url, urlTruncated: batches[0].urlTruncated }
      : buildChatGptContinenteUrl(fullPrompt, maxUrlLength);

  return {
    itemCount: mergedItems.length,
    prompt: fullPrompt,
    url: fullLink.url,
    urlTruncated: fullLink.urlTruncated,
    isBatched,
    batches,
  };
}
