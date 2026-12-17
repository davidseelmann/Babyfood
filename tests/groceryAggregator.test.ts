import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  aggregateGroceries,
  getRecipeBatchMultiplier,
  getTotalHouseholdWeight,
  groupGroceriesByAisle,
  isSoupRecipe,
} from '../src/lib/groceryAggregator';
import type { HouseholdConfig, WeekData } from '../src/types/recipe';

const weekPath = resolve(process.cwd(), 'public/data/week-current.json');
const weekData = JSON.parse(readFileSync(weekPath, 'utf-8')) as WeekData;

describe('groceryAggregator', () => {
  const initialPlanned = weekData.planned_ids.map(
    (id) => weekData.recipes.find((r) => r.id === id)!,
  );

  it('scales quantities differently when toggling 6_9m vs 2_4y', () => {
    const hhBaby: HouseholdConfig = {
      adults: 2,
      activeBrackets: ['6_9m'],
      excludedAllergens: [],
    };
    const hhToddler: HouseholdConfig = {
      adults: 2,
      activeBrackets: ['2_4y'],
      excludedAllergens: [],
    };

    expect(getTotalHouseholdWeight(hhBaby)).toBe(2.25);
    expect(getTotalHouseholdWeight(hhToddler)).toBe(2.55);

    const listBaby = aggregateGroceries(initialPlanned, hhBaby);
    const listToddler = aggregateGroceries(initialPlanned, hhToddler);

    const spBaby = listBaby.find((i) => i.canonical_id === 'sweet_potato')!;
    const spToddler = listToddler.find((i) => i.canonical_id === 'sweet_potato')!;
    expect(spToddler.quantity).toBeGreaterThan(spBaby.quantity);
  });

  it('merges overlapping canonical_id ingredients with zero duplicates and normalizes tbsp/tsp to ml', () => {
    const hh: HouseholdConfig = {
      adults: 2,
      activeBrackets: ['6_9m', '2_4y'],
      excludedAllergens: [],
    };
    const items = aggregateGroceries(initialPlanned, hh);
    const keys = items.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);

    // olive_oil is in tbsp across all 7 recipes; should normalize to a single ml entry
    const oliveOils = items.filter((i) => i.canonical_id === 'olive_oil');
    expect(oliveOils).toHaveLength(1);
    expect(oliveOils[0].unit).toBe('ml');
    expect(oliveOils[0].quantity).toBeGreaterThan(0);

    // Grouping by aisle preserves all items
    const grouped = groupGroceriesByAisle(items);
    const totalGrouped = grouped.reduce((acc, g) => acc + g.items.length, 0);
    expect(totalGrouped).toBe(items.length);
  });

  it('recalculates cleanly with zero duplicates when swapping a meal', () => {
    const hh: HouseholdConfig = {
      adults: 2,
      activeBrackets: ['6_9m'],
      excludedAllergens: [],
    };
    const swappedPlan = [...initialPlanned];
    swappedPlan[0] = weekData.recipes.find((r) => r.id === 'beef-lentil-bolognese')!;

    const items = aggregateGroceries(swappedPlan, hh);
    const ids = items.map((i) => i.canonical_id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(items.some((i) => i.canonical_id === 'ground_beef')).toBe(true);
  });

  it('scales soups to 4 family doses and snacks to 3 family doses while keeping dinners at 1x', () => {
    const hh: HouseholdConfig = {
      adults: 2,
      activeBrackets: ['6_9m', '2_4y'],
      excludedAllergens: [],
    };
    const soup = weekData.recipes.find(
      (r) => r.id === 'creme-abobora-curgete-requeijao',
    )!;
    const snack = weekData.recipes.find(
      (r) => r.id === 'banana-oat-baby-muffins',
    )!;
    const dinner = initialPlanned[0];

    expect(isSoupRecipe(soup)).toBe(true);
    expect(isSoupRecipe(snack)).toBe(false);
    expect(isSoupRecipe(dinner)).toBe(false);

    expect(getRecipeBatchMultiplier(soup)).toBe(4);
    expect(getRecipeBatchMultiplier(snack)).toBe(3);
    expect(getRecipeBatchMultiplier(dinner)).toBe(1);

    // Soup (400g squash, base 4, hh weight 2.8, batch 4 -> 400 * 0.7 * 4 = 1120g)
    const soupGroceries = aggregateGroceries([soup], hh);
    const squash = soupGroceries.find((i) => i.canonical_id === 'butternut_squash')!;
    expect(squash.quantity).toBe(1120);

    // Snack (180g oats, base 4, hh weight 2.8, batch 3 -> 180 * 0.7 * 3 = 378 -> 380g)
    const snackGroceries = aggregateGroceries([snack], hh);
    const oats = snackGroceries.find((i) => i.canonical_id === 'rolled_oats')!;
    expect(oats.quantity).toBe(380);
  });

  it('respects batchOverrides when aggregating groceries for soups and snacks', () => {
    const hh: HouseholdConfig = {
      adults: 2,
      activeBrackets: ['6_9m', '2_4y'],
      excludedAllergens: [],
    };
    const soup = weekData.recipes.find(
      (r) => r.id === 'creme-abobora-curgete-requeijao',
    )!;
    const snack = weekData.recipes.find(
      (r) => r.id === 'banana-oat-baby-muffins',
    )!;

    // Soup overridden from 4x to 2x -> 400 * 0.7 * 2 = 560g
    const soupHalf = aggregateGroceries([soup], hh, { [soup.id]: 2 });
    const squashHalf = soupHalf.find((i) => i.canonical_id === 'butternut_squash')!;
    expect(squashHalf.quantity).toBe(560);

    // Snack overridden from 3x to 1x -> 180 * 0.7 * 1 = 126 -> 130g
    const snackSingle = aggregateGroceries([snack], hh, { [snack.id]: 1 });
    const oatsSingle = snackSingle.find((i) => i.canonical_id === 'rolled_oats')!;
    expect(oatsSingle.quantity).toBe(130);

    // Regular dinner overridden from 1x to 3x scales quantities 3x
    const dinner = initialPlanned[0];
    const dinnerBase = aggregateGroceries([dinner], hh);
    const dinnerTriple = aggregateGroceries([dinner], hh, { [dinner.id]: 3 });
    const dinnerIng = dinner.ingredients[0];
    const baseItem = dinnerBase.find((i) => i.canonical_id === dinnerIng.canonical_id)!;
    const tripleItem = dinnerTriple.find((i) => i.canonical_id === dinnerIng.canonical_id)!;
    expect(tripleItem.quantity).toBeGreaterThan(baseItem.quantity * 2);

    // Breakfast overridden from 1x to 2x scales quantities ~2x
    const breakfast = weekData.recipes.find((r) => r.meal_slot === 'breakfast')!;
    const bfBase = aggregateGroceries([breakfast], hh);
    const bfDouble = aggregateGroceries([breakfast], hh, { [breakfast.id]: 2 });
    const bfIng = breakfast.ingredients[0];
    const bfBaseItem = bfBase.find((i) => i.canonical_id === bfIng.canonical_id)!;
    const bfDoubleItem = bfDouble.find((i) => i.canonical_id === bfIng.canonical_id)!;
    expect(bfDoubleItem.quantity).toBeGreaterThan(bfBaseItem.quantity);
  });
});
