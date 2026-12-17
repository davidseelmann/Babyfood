import type { Ingredient, MealSlotType, Recipe } from '../types/recipe';

export type PerishabilityTier = 'high' | 'medium' | 'low';

export interface RecipePerishability {
  score: number;
  tier: PerishabilityTier;
  quickSpoilingIngredients: string[];
}

const SHELF_STABLE_OR_FROZEN_IDS = new Set([
  'canned_tuna',
  'canned_tuna_water',
  'sardines',
]);

const FROZEN_COD_IDS = new Set(['desalted_cod', 'cod_fillet_desalted']);

const SCORE_9_IDS = new Set([
  // Fresh fish & seafood (1–2 days)
  'salmon_fillet',
  'sea_bream_fillet',
  'sea_bass_fillet',
  'trout_fillet',
  'meagre_fillet',
  'red_bream_fillet',
  'sole_fillet',
  'cod_fillet',
  'hake_fillet',
  'hake_white_fish',
  'squid_calamari',
  'cuttlefish',
  'octopus',
  'shrimp',
  'mussels',
  'clams',
  // Fresh minced meat (1–2 days)
  'ground_beef',
  'ground_turkey',
  'ground_pork',
  'ground_lamb',
]);

const SCORE_8_IDS = new Set([
  // Fresh poultry & raw meats (2–3 days)
  'chicken_breast',
  'chicken_thigh',
  'turkey_breast',
  'pork_tenderloin',
  'lean_beef',
  'lamb_stew',
  'rabbit_meat',
  'duck_leg_shredded',
  // Delicate berries, greens & soft produce
  'raspberries',
  'blackberry',
  'strawberry',
  'fig',
  'baby_spinach',
  'mushrooms',
  'avocado',
  'turnip_greens',
  'asparagus',
  // Fresh short-life Portuguese dairy
  'ricotta_requeijao',
  'ricotta_cheese',
  'fresh_cheese_pt',
]);

const SCORE_7_IDS = new Set([
  // Fresh delicate herbs
  'fresh_basil',
  'fresh_coriander',
  'fresh_mint',
  'fresh_sage',
  'fresh_rosemary',
  'parsley',
  // Soft stone fruit & delicate produce
  'peach',
  'nectarine',
  'apricot',
  'plum',
  'cherries',
  'papaya',
  'blueberries',
]);

const SCORE_5_IDS = new Set([
  'broccoli_florets',
  'green_beans',
  'fresh_tomato',
  'cherry_tomatoes',
  'cucumber',
  'melon',
  'watermelon',
  'mango',
  'banana',
  'spring_onion',
  'fennel',
  'eggplant',
  'zucchini',
  'bell_pepper',
  'red_bell_pepper',
  'cauliflower',
  'kale',
  'kale_greens',
  'brussels_sprouts',
  'red_cabbage',
  'leek',
  'grapes',
  // Fresh bakery & pastry
  'sourdough_bread',
  'whole_wheat_bread',
  'rye_bread',
  'spelt_bread',
  'pita_bread',
  'cornbread_broa',
  'puff_pastry',
  // Medium-life chilled dairy/soy
  'cottage_cheese',
  'heavy_cream',
  'creme_fraiche',
  'kefir',
  'milk',
  'tofu',
  'celery',
  'mascarpone',
]);

const SCORE_2_IDS = new Set([
  // Hardy roots, squash & storage fruit
  'potato',
  'white_potato',
  'sweet_potato',
  'butternut_squash',
  'carrot',
  'beetroot',
  'parsnip',
  'turnip',
  'yellow_onion',
  'garlic_clove',
  'apple',
  'pear',
  'orange',
  'lemon',
  'lime',
  'kiwi',
  'persimmon',
  'quince_apple',
  'pineapple',
  'chayote',
  'fresh_ginger',
  // Long-keeping dairy & eggs
  'egg',
  'eggs',
  'greek_yogurt',
  'cheddar_cheese',
  'mozzarella',
  'unsalted_butter',
  'ghee',
]);

/**
 * Estimates how quickly an ingredient spoils after a weekly grocery shop (0 = pantry/frozen, 9 = 1–2 days).
 */
export function getIngredientPerishability(ing: Ingredient): number {
  const id = ing.canonical_id.toLowerCase();

  if (ing.aisle === 'Frozen' || ing.aisle === 'Pantry') return 0;
  if (SHELF_STABLE_OR_FROZEN_IDS.has(id)) return 0;
  if (FROZEN_COD_IDS.has(id)) return 2;

  if (SCORE_9_IDS.has(id)) return 9;
  if (SCORE_8_IDS.has(id)) return 8;
  if (SCORE_7_IDS.has(id)) return 7;
  if (SCORE_5_IDS.has(id)) return 5;
  if (SCORE_2_IDS.has(id)) return 2;

  if (ing.aisle === 'Meat & Fish') return 8;
  if (ing.aisle === 'Bakery') return 5;
  if (ing.aisle === 'Produce') return 4;
  if (ing.aisle === 'Dairy & Eggs') return 3;
  return 0;
}

export function getRecipePerishability(recipe: Recipe): RecipePerishability {
  let maxScore = 0;
  let highCount = 0;
  const quickSet = new Set<string>();

  for (const ing of recipe.ingredients) {
    const score = getIngredientPerishability(ing);
    if (score > maxScore) maxScore = score;
    if (score >= 7) {
      highCount += 1;
      if (quickSet.size < 3) {
        quickSet.add(ing.name);
      }
    }
  }

  const score = Math.min(
    10,
    Number((maxScore + Math.max(0, highCount - 1) * 0.4).toFixed(2)),
  );
  const tier: PerishabilityTier =
    score >= 7 ? 'high' : score >= 4 ? 'medium' : 'low';

  return {
    score,
    tier,
    quickSpoilingIngredients: [...quickSet],
  };
}

// Mon (0), Tue (1), Wed (2) pull fresh perishables forward; Thu–Sun (3..6) pull hardy/pantry later
const DAY_FRESHNESS_WEIGHT = [1.0, 0.85, 0.55, -0.15, -0.55, -0.8, -0.95] as const;

export function scorePerishabilityDayFit(
  recipe: Recipe,
  dayIndex: number,
): number {
  const { score } = getRecipePerishability(recipe);
  const clampedDay = Math.max(0, Math.min(6, dayIndex));
  const normalizedPerish = (score - 4.5) / 5.5; // [-0.82, +1.0]
  return Number(
    (4.2 * DAY_FRESHNESS_WEIGHT[clampedDay] * normalizedPerish).toFixed(2),
  );
}

/**
 * Reorders unlocked recipes within a 7-day slot so fast-spoiling ingredients land on
 * Mon–Wed (days 0–2) and hardy/pantry/frozen meals land on Thu–Sun (days 3–6),
 * while avoiding back-to-back identical dinner protein families when nearly tied.
 */
export function orderSlotRecipesByPerishability(params: {
  ids: string[];
  recipeMap: Map<string, Recipe>;
  slot: MealSlotType;
  lockedDayIndices?: Set<number>;
  getPrimaryProteinFamily?: (recipe: Recipe) => string | undefined;
}): string[] {
  const {
    ids,
    recipeMap,
    slot,
    lockedDayIndices,
    getPrimaryProteinFamily,
  } = params;

  const unlockedIndices: number[] = [];
  const remaining: Array<{
    recipe: Recipe;
    score: number;
    originalIndex: number;
  }> = [];

  ids.forEach((id, idx) => {
    if (lockedDayIndices?.has(idx)) return;
    const recipe = id ? recipeMap.get(id) : undefined;
    if (!recipe) return;
    unlockedIndices.push(idx);
    remaining.push({
      recipe,
      score: getRecipePerishability(recipe).score,
      originalIndex: idx,
    });
  });

  if (unlockedIndices.length <= 1) return [...ids];

  remaining.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.originalIndex - b.originalIndex;
  });

  const result = [...ids];

  for (const dayIdx of unlockedIndices) {
    if (remaining.length === 0) break;

    let pickIdx = 0;

    if (slot === 'dinner' && getPrimaryProteinFamily && dayIdx > 0) {
      const prevId = result[dayIdx - 1];
      const prevRecipe = prevId ? recipeMap.get(prevId) : undefined;
      const prevFamily = prevRecipe
        ? getPrimaryProteinFamily(prevRecipe)
        : undefined;

      if (prevFamily) {
        const topScore = remaining[0].score;
        const topFamily = getPrimaryProteinFamily(remaining[0].recipe);
        if (topFamily === prevFamily) {
          const altIdx = remaining.findIndex(
            (item) =>
              topScore - item.score <= 1.2 &&
              getPrimaryProteinFamily(item.recipe) !== prevFamily,
          );
          if (altIdx !== -1) {
            pickIdx = altIdx;
          }
        }
      }
    }

    const [chosen] = remaining.splice(pickIdx, 1);
    result[dayIdx] = chosen.recipe.id;
  }

  return result;
}
