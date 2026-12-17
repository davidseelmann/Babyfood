import {
  orderSlotRecipesByPerishability,
  scorePerishabilityDayFit,
} from './perishability';
import { scoreRecipeAlignment } from './preferences';
import { scoreSeasonality, type Season } from './seasonality';
import type { Allergen, DayPlan, MealSlotType, Recipe } from '../types/recipe';

export type DiversityTier =
  | 'base_staple'
  | 'flexible_staple'
  | 'weekly_anchor_protein'
  | 'distinctive_protein'
  | 'distinctive_ingredient';

export interface ClassifiedIngredient {
  key: string;
  tier: DiversityTier;
  family?: string;
}

export interface WeekPlanEntry {
  recipe: Recipe;
  slot: MealSlotType;
  dayIndex: number;
}

const BASE_STAPLE_IDS = new Set([
  'olive_oil',
  'garlic_clove',
  'garlic',
  'yellow_onion',
  'red_onion',
  'onion',
  'lemon',
  'lemon_juice',
  'dried_thyme',
  'dried_oregano',
  'oregano',
  'parsley',
  'fresh_coriander',
  'coriander',
  'fresh_mint',
  'fresh_basil',
  'fresh_sage',
  'cinnamon',
  'ground_cinnamon',
  'ground_cumin',
  'cumin',
  'sweet_paprika',
  'ground_turmeric',
  'ground_coriander',
  'fresh_ginger',
  'nutmeg',
  'bay_leaf',
  'cornstarch',
  'wheat_flour',
  'unsalted_butter',
  'water',
  'salt',
  'cardamom',
  'brown_sugar',
  'vanilla_bean',
  'vanilla_extract',
  'baking_powder',
  'baking_soda',
  'grapeseed_oil',
  'apple_cider_vinegar',
  'flaxseed_meal',
  'honey',
  'xylitol',
  'rice_syrup',
  'soy_sauce',
  'rice_vinegar',
  'spring_onion',
  'maple_syrup',
  'coconut_oil',
  'black_pepper',
  'cinnamon_stick',
  'vegetable_broth',
  'clove',
  'ground_ginger',
  'mustard',
  'breadcrumbs',
  'agave_syrup',
  'lime',
  'nutritional_yeast',
  'vegetable_spread',
  'fresh_rosemary',
  'celery',
  'apple_juice',
  'tomato_paste',
  'white_miso',
  'beef_broth',
  'smoked_paprika',
]);

const DISTINCTIVE_INGREDIENT_MAP: Record<string, { key: string; family?: string }> = {
  sweet_potato: { key: 'sweet_potato', family: 'tuber' },
  butternut_squash: { key: 'butternut_squash', family: 'squash' },
  beetroot: { key: 'beetroot', family: 'root' },
  parsnip: { key: 'parsnip', family: 'root' },
  turnip: { key: 'turnip', family: 'root' },
  eggplant: { key: 'eggplant', family: 'nightshade' },
  broccoli_florets: { key: 'broccoli_florets', family: 'crucifer' },
  cauliflower: { key: 'cauliflower', family: 'crucifer' },
  asparagus: { key: 'asparagus' },
  fennel: { key: 'fennel' },
  sweet_corn: { key: 'sweet_corn' },
  green_peas: { key: 'peas', family: 'peas' },
  peas: { key: 'peas', family: 'peas' },
  kale: { key: 'kale', family: 'greens' },
  kale_greens: { key: 'kale', family: 'greens' },
  leek: { key: 'leek' },
  mushrooms: { key: 'mushrooms' },
  avocado: { key: 'avocado' },
  dates: { key: 'dates' },
  medjool_dates: { key: 'dates' },
  dried_apricots: { key: 'dried_apricots' },
  coconut_milk: { key: 'coconut_milk' },
  shredded_coconut: { key: 'shredded_coconut' },
  carob_powder: { key: 'carob_powder' },
  peanut_butter: { key: 'peanut_butter', family: 'nut_butter' },
  almond_butter: { key: 'almond_butter', family: 'nut_butter' },
  cashew_butter: { key: 'cashew_butter', family: 'nut_butter' },
  tahini: { key: 'tahini', family: 'sesame' },
  tahini_sesame: { key: 'tahini', family: 'sesame' },
  walnut_ground: { key: 'walnut_ground' },
  walnut_meal: { key: 'walnut_ground' },
  chia_seeds: { key: 'chia_seeds' },
  hemp_seeds: { key: 'hemp_seeds' },
  pumpkin_seeds: { key: 'pumpkin_seeds' },
  cheddar_cheese: { key: 'cheddar_cheese' },
  cornbread_broa: { key: 'cornbread_broa' },
  couscous: { key: 'couscous' },
  polenta: { key: 'polenta' },
  cornmeal_harina: { key: 'polenta' },
  millet: { key: 'millet' },
  amaranth: { key: 'amaranth' },
  semolina: { key: 'semolina' },
  buckwheat: { key: 'buckwheat' },
  quinoa: { key: 'quinoa' },
  barley: { key: 'barley' },
  bulgur: { key: 'bulgur' },
  farro: { key: 'farro' },
  tapioca_starch: { key: 'tapioca_starch' },
  chickpea_flour: { key: 'chickpea_flour' },
  coconut_flour: { key: 'coconut_flour' },
  rice_cakes: { key: 'rice_cakes' },
  cassava: { key: 'cassava', family: 'tuber' },
  chayote: { key: 'chayote', family: 'squash' },
  turnip_greens: { key: 'turnip_greens', family: 'greens' },
  chestnuts: { key: 'chestnuts' },
  tortilla_wraps: { key: 'tortilla_wraps' },
  cucumber: { key: 'cucumber' },
  bell_pepper: { key: 'bell_pepper' },
  red_bell_pepper: { key: 'bell_pepper' },
  chocolate_chips: { key: 'chocolate', family: 'cocoa' },
  dark_chocolate: { key: 'chocolate', family: 'cocoa' },
  cocoa_powder: { key: 'chocolate', family: 'cocoa' },
  puff_pastry: { key: 'puff_pastry' },
  sesame_seeds: { key: 'tahini', family: 'sesame' },
  whole_spelt_flour: { key: 'farro' },
  corn_flour: { key: 'polenta' },
  brussels_sprouts: { key: 'brussels_sprouts', family: 'crucifer' },
  pecans: { key: 'walnut_ground' },
  almond_flour: { key: 'almond_butter', family: 'nut_butter' },
  chestnut_flour: { key: 'chestnuts' },
  raw_cashews: { key: 'cashew_butter', family: 'nut_butter' },
  hazelnuts: { key: 'hazelnuts', family: 'nut_butter' },
  parmesan_cheese: { key: 'parmesan_cheese' },
  rolled_oats: { key: 'oats' },
  oat_flour: { key: 'oats' },
  oat_bran: { key: 'oats' },
  sunflower_seeds: { key: 'sunflower_seeds' },
  red_cabbage: { key: 'red_cabbage', family: 'crucifer' },
};

const STRUCTURAL_EVERYDAY_KEYS = new Set([
  'egg',
  'greek_yogurt',
  'cottage_cheese',
  'kefir',
  'milk',
  'bread',
  'pasta',
]);

const FRUIT_KEYS = new Set([
  'banana',
  'apple',
  'orange',
  'mango',
  'blueberries',
  'raspberries',
  'pear',
  'quince_apple',
  'peach',
  'strawberry',
  'plum',
  'apricot',
  'papaya',
  'nectarine',
  'fig',
  'kiwi',
  'melon',
  'pineapple',
  'blackberry',
  'cherries',
  'persimmon',
  'grapes',
  'watermelon',
]);

const RICE_VARIETY_KEYS = new Set([
  'carolino_rice',
  'basmati_rice',
  'arborio_rice',
  'rice',
  'brown_rice',
]);

const FLEXIBLE_STAPLE_MAP: Record<string, string> = {
  carolino_rice: 'carolino_rice',
  basmati_rice: 'basmati_rice',
  arborio_rice: 'arborio_rice',
  rice: 'rice',
  brown_rice: 'brown_rice',
  white_potato: 'potato',
  potato: 'potato',
  pasta_penne: 'pasta',
  orzo_pasta: 'pasta',
  lentil_pasta: 'pasta',
  rice_noodles: 'pasta',
  lasagna_sheets: 'pasta',
  sourdough_bread: 'bread',
  whole_wheat_bread: 'bread',
  rye_bread: 'bread',
  spelt_bread: 'bread',
  pita_bread: 'bread',
  crushed_tomatoes: 'tomato',
  tomato_passata: 'tomato',
  cherry_tomatoes: 'tomato',
  fresh_tomato: 'tomato',
  carrot: 'carrot',
  zucchini: 'zucchini',
  baby_spinach: 'baby_spinach',
  green_beans: 'green_beans',
  egg: 'egg',
  eggs: 'egg',
  greek_yogurt: 'greek_yogurt',
  plain_yogurt: 'greek_yogurt',
  kefir: 'kefir',
  cottage_cheese: 'cottage_cheese',
  mozzarella: 'mozzarella',
  ghee: 'ghee',
  milk: 'milk',
  plant_milk: 'milk',
  heavy_cream: 'heavy_cream',
  creme_fraiche: 'creme_fraiche',
  mascarpone: 'mascarpone',
  ricotta_cheese: 'ricotta',
  ricotta_requeijao: 'ricotta',
  fresh_cheese_pt: 'fresh_cheese_pt',
  banana: 'banana',
  apple: 'apple',
  apple_puree: 'apple',
  orange: 'orange',
  mango: 'mango',
  blueberries: 'blueberries',
  raspberries: 'raspberries',
  pear: 'pear',
  quince_apple: 'quince_apple',
  peach: 'peach',
  strawberry: 'strawberry',
  plum: 'plum',
  apricot: 'apricot',
  papaya: 'papaya',
  nectarine: 'nectarine',
  fig: 'fig',
  kiwi: 'kiwi',
  melon: 'melon',
  pineapple: 'pineapple',
  blackberry: 'blackberry',
  cherries: 'cherries',
  persimmon: 'persimmon',
  grapes: 'grapes',
  watermelon: 'watermelon',
};

export function classifyIngredientForDiversity(
  canonicalId: string,
  name = '',
  recipeTitle = '',
  isPantryStaple = false,
): ClassifiedIngredient {
  const id = canonicalId.toLowerCase();
  const context = `${name} ${recipeTitle}`.toLowerCase();

  // Check distinctive proteins first (with PT-PT fish disambiguation)
  if (id === 'hake_fillet' || id === 'hake_white_fish' || id === 'cod_fillet') {
    if (context.includes('tamboril')) {
      return { key: 'monkfish', tier: 'distinctive_protein', family: 'fish' };
    }
    if (context.includes('peixe-espada') || context.includes('espada')) {
      return { key: 'swordfish', tier: 'distinctive_protein', family: 'fish' };
    }
    if (id === 'cod_fillet' && !context.includes('pescada')) {
      return { key: 'cod', tier: 'distinctive_protein', family: 'fish' };
    }
    if (context.includes('bacalhau') && !context.includes('pescada')) {
      return { key: 'cod', tier: 'distinctive_protein', family: 'fish' };
    }
    return { key: 'hake', tier: 'distinctive_protein', family: 'fish' };
  }
  if (id === 'desalted_cod' || id === 'cod_fillet_desalted') {
    return { key: 'cod', tier: 'distinctive_protein', family: 'fish' };
  }
  if (id === 'salmon_fillet' || id === 'salmon') {
    return { key: 'salmon', tier: 'weekly_anchor_protein', family: 'fish' };
  }
  if (id === 'sardines') {
    return { key: 'sardines', tier: 'distinctive_protein', family: 'fish' };
  }
  if (id === 'sea_bream_fillet') {
    return { key: 'sea_bream', tier: 'distinctive_protein', family: 'fish' };
  }
  if (id === 'sea_bass_fillet') {
    return { key: 'sea_bass', tier: 'distinctive_protein', family: 'fish' };
  }
  if (id === 'sole_fillet') {
    return { key: 'sole', tier: 'distinctive_protein', family: 'fish' };
  }
  if (id === 'trout_fillet') {
    return { key: 'trout', tier: 'distinctive_protein', family: 'fish' };
  }
  if (id === 'meagre_fillet') {
    return { key: 'meagre', tier: 'distinctive_protein', family: 'fish' };
  }
  if (id === 'red_bream_fillet') {
    return { key: 'red_bream', tier: 'distinctive_protein', family: 'fish' };
  }
  if (id === 'canned_tuna' || id === 'canned_tuna_water') {
    return { key: 'tuna', tier: 'distinctive_protein', family: 'fish' };
  }
  if (id === 'squid_calamari') {
    return { key: 'squid', tier: 'distinctive_protein', family: 'seafood' };
  }
  if (id === 'octopus') {
    return { key: 'octopus', tier: 'distinctive_protein', family: 'seafood' };
  }
  if (id === 'cuttlefish') {
    return { key: 'cuttlefish', tier: 'distinctive_protein', family: 'seafood' };
  }
  if (id === 'mussels') {
    return { key: 'mussels', tier: 'distinctive_protein', family: 'seafood' };
  }
  if (id === 'clams') {
    return { key: 'clams', tier: 'distinctive_protein', family: 'seafood' };
  }
  if (id === 'shrimp') {
    return { key: 'shrimp', tier: 'distinctive_protein', family: 'seafood' };
  }
  if (id === 'chicken_breast' || id === 'chicken_thigh') {
    return { key: 'chicken', tier: 'weekly_anchor_protein', family: 'poultry' };
  }
  if (id === 'ground_turkey' || id === 'turkey_breast') {
    return { key: 'turkey', tier: 'distinctive_protein', family: 'poultry' };
  }
  if (id === 'duck_leg_shredded') {
    return { key: 'duck', tier: 'distinctive_protein', family: 'poultry' };
  }
  if (id === 'rabbit_meat') {
    return { key: 'rabbit', tier: 'distinctive_protein', family: 'poultry' };
  }
  if (id === 'pork_tenderloin' || id === 'ground_pork') {
    return { key: 'pork', tier: 'distinctive_protein', family: 'red_meat' };
  }
  if (id === 'ground_beef' || id === 'lean_beef') {
    return { key: 'beef', tier: 'distinctive_protein', family: 'red_meat' };
  }
  if (id === 'ground_lamb' || id === 'lamb_stew') {
    return { key: 'lamb', tier: 'distinctive_protein', family: 'red_meat' };
  }
  if (id === 'tofu') {
    return { key: 'tofu', tier: 'distinctive_protein', family: 'soy' };
  }
  if (id === 'edamame') {
    return { key: 'edamame', tier: 'distinctive_protein', family: 'soy' };
  }
  if (id === 'canned_chickpeas' || id === 'chickpeas') {
    return { key: 'chickpeas', tier: 'distinctive_protein', family: 'legume' };
  }
  if (id === 'red_lentils' || id === 'brown_lentils' || id === 'green_lentils') {
    return { key: id, tier: 'distinctive_protein', family: 'lentil' };
  }
  if (
    id === 'white_beans' ||
    id === 'red_kidney_beans' ||
    id === 'fava_beans' ||
    id === 'black_eyed_peas' ||
    id === 'black_beans' ||
    id === 'butter_beans'
  ) {
    return { key: id, tier: 'distinctive_protein', family: 'bean' };
  }

  // Distinctive produce/star ingredients that should stay rare across a week
  const dist = DISTINCTIVE_INGREDIENT_MAP[id];
  if (dist) {
    return { key: dist.key, tier: 'distinctive_ingredient', family: dist.family };
  }

  // Unlimited aromatics, oils, herbs, and spices
  if (BASE_STAPLE_IDS.has(id)) {
    return { key: id, tier: 'base_staple' };
  }

  // Flexible everyday kitchen staples (note: distinct rices stay distinct keys)
  const flexKey = FLEXIBLE_STAPLE_MAP[id];
  if (flexKey) {
    return { key: flexKey, tier: 'flexible_staple' };
  }

  if (isPantryStaple) {
    return { key: id, tier: 'base_staple' };
  }

  return { key: id, tier: 'flexible_staple' };
}

export function getRecipeClassifiedIngredients(recipe: Recipe): ClassifiedIngredient[] {
  const seen = new Map<string, ClassifiedIngredient>();
  for (const ing of recipe.ingredients) {
    const classified = classifyIngredientForDiversity(
      ing.canonical_id,
      ing.name,
      recipe.title,
      ing.is_pantry_staple,
    );
    if (!seen.has(classified.key)) {
      seen.set(classified.key, classified);
    }
  }
  return [...seen.values()];
}

/**
 * Scores culinary repetition penalty for placing `candidate` into `(targetSlot, targetDayIndex)`
 * given the other meals already chosen for the week. Returns <= 0 (0 = maximally fresh/diverse).
 */
export function scoreDiversityPenalty(
  candidate: Recipe,
  existingEntries: WeekPlanEntry[],
  targetSlot: MealSlotType,
  targetDayIndex: number,
): number {
  const slotCounts = new Map<string, number>();
  const weekCounts = new Map<string, number>();
  const minDayGap = new Map<string, number>();
  const adjacentDinnerFamilies = new Set<string>();
  const activeSlotIds = new Set<string>();
  const weekRecipeIds = new Set<string>();

  for (const entry of existingEntries) {
    weekRecipeIds.add(entry.recipe.id);
    if (entry.slot === targetSlot) {
      activeSlotIds.add(entry.recipe.id);
    }
    const items = getRecipeClassifiedIngredients(entry.recipe);
    const gap = Math.abs(entry.dayIndex - targetDayIndex);

    for (const item of items) {
      weekCounts.set(item.key, (weekCounts.get(item.key) ?? 0) + 1);
      if (entry.slot === targetSlot) {
        slotCounts.set(item.key, (slotCounts.get(item.key) ?? 0) + 1);
      }
      const prevGap = minDayGap.get(item.key);
      if (prevGap === undefined || gap < prevGap) {
        minDayGap.set(item.key, gap);
      }
      if (
        targetSlot === 'dinner' &&
        entry.slot === 'dinner' &&
        gap === 1 &&
        (item.tier === 'distinctive_protein' ||
          item.tier === 'weekly_anchor_protein') &&
        item.family
      ) {
        adjacentDinnerFamilies.add(item.family);
      }
    }
  }

  let penalty = 0;

  // Never repeat the exact same recipe anywhere in the same week (including across slots)
  if (activeSlotIds.has(candidate.id) || weekRecipeIds.has(candidate.id)) {
    penalty -= 1000;
  }

  const candidateItems = getRecipeClassifiedIngredients(candidate);

  for (const item of candidateItems) {
    if (item.tier === 'base_staple') continue;

    const slotCount = slotCounts.get(item.key) ?? 0;
    const weekCount = weekCounts.get(item.key) ?? 0;
    const gap = minDayGap.get(item.key);

    if (item.tier === 'weekly_anchor_protein') {
      // Safe weekly anchor proteins (salmon, chicken): gentle if repeated across slots, avoid 3+ total or back-to-back dinner
      if (slotCount >= 2) {
        penalty -= 18 * (slotCount - 1);
      } else if (slotCount === 1) {
        penalty -= 6;
      } else if (weekCount >= 2) {
        penalty -= 12 * (weekCount - 1);
      }
      if (gap === 0) {
        penalty -= 6;
      } else if (gap === 1 && targetSlot === 'dinner') {
        penalty -= 4;
      }
      if (item.family && adjacentDinnerFamilies.has(item.family)) {
        penalty -= 2;
      }
      continue;
    }

    if (item.tier === 'distinctive_protein') {
      if (slotCount >= 1) {
        penalty -= 28 * slotCount;
      } else if (weekCount === 1) {
        penalty -= 5;
      } else if (weekCount >= 2) {
        penalty -= 24 * (weekCount - 1);
      }
      if (gap === 0) {
        penalty -= 12;
      } else if (gap === 1 && targetSlot === 'dinner') {
        penalty -= 6;
      }
      if (item.family && adjacentDinnerFamilies.has(item.family)) {
        penalty -= 3;
      }
      continue;
    }

    if (item.tier === 'distinctive_ingredient') {
      if (item.key === 'oats') {
        penalty -= 2;
      }
      if (slotCount >= 1) {
        penalty -= 26 * slotCount;
      } else if (weekCount === 1) {
        penalty -= 4;
      } else if (weekCount >= 2) {
        penalty -= 24 * (weekCount - 1);
      }
      if (gap === 0) {
        penalty -= 12;
      } else if (gap === 1) {
        penalty -= 5;
      }
      continue;
    }

    // flexible_staple: allow fruit, yoghurt, bread, pasta, eggs, oats, and different rices comfortably
    if (RICE_VARIETY_KEYS.has(item.key)) {
      if (slotCount >= 2) penalty -= 8 * (slotCount - 1);
      if (gap === 1 && slotCount >= 1) penalty -= 3;
    } else if (FRUIT_KEYS.has(item.key)) {
      if (slotCount >= 3) penalty -= 2 * (slotCount - 2);
      if (weekCount >= 5) penalty -= 2 * (weekCount - 4);
    } else if (STRUCTURAL_EVERYDAY_KEYS.has(item.key)) {
      if (slotCount >= 4) penalty -= 2 * (slotCount - 3);
      if (weekCount >= 8) penalty -= 2 * (weekCount - 7);
    } else {
      if (slotCount >= 2) penalty -= 4 * (slotCount - 1);
      if (weekCount >= 3) penalty -= 4 * (weekCount - 2);
      if (gap === 1 && slotCount >= 1) penalty -= 2;
    }
  }

  return penalty;
}

/**
 * Encourages every week to include core safe family anchors when missing so far:
 * fruit, yoghurt, bread, salmon, chicken, pasta, and eggs.
 */
export function scoreWeeklyAnchorBonus(
  candidate: Recipe,
  existingEntries: WeekPlanEntry[],
): number {
  if (existingEntries.length < 2) return 0;

  const presentKeys = new Set<string>();
  let hasFruit = false;

  for (const entry of existingEntries) {
    for (const item of getRecipeClassifiedIngredients(entry.recipe)) {
      presentKeys.add(item.key);
      if (FRUIT_KEYS.has(item.key)) hasFruit = true;
    }
  }

  let bonus = 0;
  for (const item of getRecipeClassifiedIngredients(candidate)) {
    if (item.key === 'salmon' && !presentKeys.has('salmon')) {
      bonus += 5;
    } else if (item.key === 'chicken' && !presentKeys.has('chicken')) {
      bonus += 5;
    } else if (item.key === 'pasta' && !presentKeys.has('pasta')) {
      bonus += 3.5;
    } else if (item.key === 'bread' && !presentKeys.has('bread')) {
      bonus += 3;
    } else if (item.key === 'greek_yogurt' && !presentKeys.has('greek_yogurt')) {
      bonus += 2.5;
    } else if (item.key === 'egg' && !presentKeys.has('egg')) {
      bonus += 2.5;
    } else if (FRUIT_KEYS.has(item.key) && !hasFruit) {
      bonus += 2.5;
      hasFruit = true;
    }
  }
  return Math.min(5, bonus);
}

export function countWeekIngredientFrequency(
  recipes: Recipe[],
): Record<string, { count: number; tier: DiversityTier }> {
  const result: Record<string, { count: number; tier: DiversityTier }> = {};
  for (const r of recipes) {
    for (const item of getRecipeClassifiedIngredients(r)) {
      const existing = result[item.key];
      if (existing) {
        existing.count += 1;
      } else {
        result[item.key] = { count: 1, tier: item.tier };
      }
    }
  }
  return result;
}

function getPrimaryProteinFamilyForRecipe(recipe: Recipe): string | undefined {
  for (const item of getRecipeClassifiedIngredients(recipe)) {
    if (
      (item.tier === 'distinctive_protein' ||
        item.tier === 'weekly_anchor_protein') &&
      item.family
    ) {
      return item.family;
    }
  }
  return undefined;
}

export function selectDiverseSlotIds(params: {
  pool: Recipe[];
  slot: MealSlotType;
  count: number;
  existingEntries: WeekPlanEntry[];
  lockedByDay?: Map<number, Recipe>;
  scoreBase?: (recipe: Recipe) => number;
  jitter?: number;
  season?: Season;
  prioritizePerishablesEarly?: boolean;
}): { ids: string[]; entries: WeekPlanEntry[] } {
  const {
    pool,
    slot,
    count,
    existingEntries,
    lockedByDay,
    scoreBase = () => 0,
    jitter = 0,
    season,
    prioritizePerishablesEarly = true,
  } = params;

  const workingEntries = [...existingEntries];
  const ids: string[] = Array.from({ length: count }, () => '');
  const localMap = new Map<string, Recipe>();
  const uniquePool: Recipe[] = [];
  for (const r of pool) {
    if (!localMap.has(r.id)) {
      localMap.set(r.id, r);
      uniquePool.push(r);
    }
  }

  const usedWeekIds = new Set<string>();
  for (const entry of existingEntries) {
    usedWeekIds.add(entry.recipe.id);
  }

  const lockedIndices = new Set<number>();

  // Register locked slots first so unlocked days avoid repeating their rare ingredients or recipes
  for (let dayIdx = 0; dayIdx < count; dayIdx += 1) {
    const locked = lockedByDay?.get(dayIdx);
    if (locked) {
      ids[dayIdx] = locked.id;
      localMap.set(locked.id, locked);
      lockedIndices.add(dayIdx);
      usedWeekIds.add(locked.id);
      workingEntries.push({ recipe: locked, slot, dayIndex: dayIdx });
    }
  }

  for (let dayIdx = 0; dayIdx < count; dayIdx += 1) {
    if (ids[dayIdx]) continue;
    const available = uniquePool.filter((r) => !usedWeekIds.has(r.id));
    if (available.length === 0) continue;

    let bestRecipe = available[0];
    let bestScore = -Infinity;

    for (const candidate of available) {
      const base = scoreBase(candidate);
      const div = scoreDiversityPenalty(candidate, workingEntries, slot, dayIdx);
      const anchor = scoreWeeklyAnchorBonus(candidate, workingEntries);
      const seasonal = season ? scoreSeasonality(candidate, season) : 0;
      const perish = prioritizePerishablesEarly
        ? scorePerishabilityDayFit(candidate, dayIdx)
        : 0;
      const noise = jitter > 0 ? Math.random() * jitter : 0;
      const total = base + div + anchor + seasonal + perish + noise;
      if (total > bestScore) {
        bestScore = total;
        bestRecipe = candidate;
      }
    }

    ids[dayIdx] = bestRecipe.id;
    usedWeekIds.add(bestRecipe.id);
    workingEntries.push({ recipe: bestRecipe, slot, dayIndex: dayIdx });
  }

  const orderedIds =
    prioritizePerishablesEarly && count >= 4
      ? orderSlotRecipesByPerishability({
          ids,
          recipeMap: localMap,
          slot,
          lockedDayIndices: lockedIndices,
          getPrimaryProteinFamily: getPrimaryProteinFamilyForRecipe,
        })
      : ids;

  const finalEntries: WeekPlanEntry[] = [...existingEntries];
  for (let dayIdx = 0; dayIdx < count; dayIdx += 1) {
    const id = orderedIds[dayIdx];
    if (!id) continue;
    const recipe = localMap.get(id);
    if (recipe) {
      finalEntries.push({ recipe, slot, dayIndex: dayIdx });
    }
  }

  return { ids: orderedIds, entries: finalEntries };
}

const ALL_SLOTS: MealSlotType[] = ['dinner', 'lunch', 'breakfast', 'snack'];

export function collectUsedWeekRecipeIds(
  weekGrid: DayPlan[],
  plannedIds: string[],
  exclude?: { dayIndex: number; slot: MealSlotType },
): Set<string> {
  const used = new Set<string>();
  weekGrid.forEach((day, dayIndex) => {
    for (const slot of ALL_SLOTS) {
      if (exclude && exclude.dayIndex === dayIndex && exclude.slot === slot) {
        continue;
      }
      const id =
        slot === 'dinner' ? (plannedIds[dayIndex] ?? day.dinner) : day[slot];
      if (id) {
        used.add(id);
      }
    }
  });
  return used;
}

export function pickUniqueSlotReplacement(params: {
  pool: Recipe[];
  weekGrid: DayPlan[];
  plannedIds: string[];
  dayIndex: number;
  slot: MealSlotType;
  blockedIds: string[];
  favoriteIds: string[];
  excludedAllergens: Allergen[];
  recipeMap: Map<string, Recipe>;
  season: Season;
  currentId?: string;
  topTierMargin?: number;
  deterministic?: boolean;
  rng?: () => number;
}): Recipe | null {
  const {
    pool,
    weekGrid,
    plannedIds,
    dayIndex,
    slot,
    blockedIds,
    favoriteIds,
    excludedAllergens,
    recipeMap,
    season,
    currentId,
    topTierMargin = 3.5,
    deterministic = false,
    rng = Math.random,
  } = params;

  const usedWeekIds = collectUsedWeekRecipeIds(weekGrid, plannedIds);
  if (currentId) {
    usedWeekIds.add(currentId);
  }

  const blockedSet = new Set(blockedIds);
  const uniquePool: Recipe[] = [];
  const seenPoolIds = new Set<string>();
  for (const r of pool) {
    if (!seenPoolIds.has(r.id)) {
      seenPoolIds.add(r.id);
      uniquePool.push(r);
    }
  }

  const unusedNonBlocked = uniquePool.filter(
    (r) => !blockedSet.has(r.id) && !usedWeekIds.has(r.id),
  );
  const safe = unusedNonBlocked.filter(
    (r) =>
      excludedAllergens.length === 0 ||
      !r.allergens.some((a) => excludedAllergens.includes(a)),
  );

  const candidates = safe.length > 0 ? safe : unusedNonBlocked;
  if (candidates.length === 0) return null;

  const existingEntries: WeekPlanEntry[] = [];
  weekGrid.forEach((day, idx) => {
    for (const s of ALL_SLOTS) {
      if (idx === dayIndex && s === slot) continue;
      const id = s === 'dinner' ? (plannedIds[idx] ?? day.dinner) : day[s];
      if (!id) continue;
      const recipe = recipeMap.get(id);
      if (recipe) {
        existingEntries.push({ recipe, slot: s, dayIndex: idx });
      }
    }
  });

  const scored = candidates
    .map((r) => ({
      recipe: r,
      score:
        scoreRecipeAlignment(r, favoriteIds, blockedIds, recipeMap) +
        scoreDiversityPenalty(r, existingEntries, slot, dayIndex) +
        scoreSeasonality(r, season) +
        scorePerishabilityDayFit(r, dayIndex),
    }))
    .sort((a, b) => b.score - a.score);

  if (deterministic) {
    return scored[0].recipe;
  }

  const topCutoff = scored[0].score - topTierMargin;
  const topTier = scored.filter((item) => item.score >= topCutoff);
  return topTier[Math.floor(rng() * topTier.length)].recipe;
}
