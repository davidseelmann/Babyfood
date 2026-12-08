import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import type { MealSlotType, Recipe, WeekData } from '../src/types/recipe';
import {
  getSeasonForDate,
  getSeasonForWeek,
  scoreSeasonality,
  type Season,
} from '../src/lib/seasonality';
import {
  getRecipePerishability,
  orderSlotRecipesByPerishability,
} from '../src/lib/perishability';
import {
  countWeekIngredientFrequency,
  selectDiverseSlotIds,
  type WeekPlanEntry,
} from '../src/lib/mealDiversity';

const weekPath = path.resolve(process.cwd(), 'public/data/week-current.json');
const weekData: WeekData = JSON.parse(fs.readFileSync(weekPath, 'utf-8'));
const recipeById = new Map<string, Recipe>(weekData.recipes.map((r) => [r.id, r]));

function mustRecipe(id: string): Recipe {
  const recipe = recipeById.get(id);
  if (!recipe) {
    throw new Error(`Missing expected recipe "${id}" in week-current.json`);
  }
  return recipe;
}

function simulateFullWeek(season: Season) {
  const slots: MealSlotType[] = ['dinner', 'lunch', 'breakfast', 'snack'];
  let allEntries: WeekPlanEntry[] = [];
  const selectedBySlot: Record<MealSlotType, string[]> = {
    dinner: [],
    lunch: [],
    breakfast: [],
    snack: [],
  };

  for (const slot of slots) {
    const pool = weekData.recipes.filter((r) => r.meal_slot === slot);
    const { ids, entries } = selectDiverseSlotIds({
      pool,
      slot,
      count: 7,
      existingEntries: allEntries,
      jitter: 0,
      season,
      prioritizePerishablesEarly: true,
    });
    selectedBySlot[slot] = ids;
    allEntries = entries;
  }

  return { selectedBySlot, allEntries };
}

describe('Seasonality & Mon-Wed Perishability Meal Planning', () => {
  it('maps ISO week IDs and dates to Northern Hemisphere / Portugal meteorological seasons', () => {
    expect(getSeasonForWeek('2026-W50')).toBe('winter');
    expect(getSeasonForWeek('2026-W05')).toBe('winter');
    expect(getSeasonForWeek('2026-W16')).toBe('spring');
    expect(getSeasonForWeek('2026-W28')).toBe('summer');
    expect(getSeasonForWeek('2026-W42')).toBe('autumn');

    expect(getSeasonForDate(new Date(Date.UTC(2026, 11, 8)))).toBe('winter'); // Dec 8
    expect(getSeasonForDate(new Date(Date.UTC(2026, 0, 15)))).toBe('winter'); // Jan 15
    expect(getSeasonForDate(new Date(Date.UTC(2026, 3, 20)))).toBe('spring'); // Apr 20
    expect(getSeasonForDate(new Date(Date.UTC(2026, 6, 15)))).toBe('summer'); // Jul 15
    expect(getSeasonForDate(new Date(Date.UTC(2026, 9, 10)))).toBe('autumn'); // Oct 10
  });

  it('scores warm comfort foods (muffins, oatmeal, hot chocolate, stews) higher in winter and fresh/chilled dishes higher in summer', () => {
    const winterWinners = [
      'banana-oat-baby-muffins',
      'papa-aveia-abobora-pera',
      'o-melhor-chocolate-quente',
      'estufado-vitela-castanhas-pure-nabo',
    ].map(mustRecipe);

    const summerWinners = [
      'gelado-kefir-cereja-caju',
      'nice-cream-manga-banana-foodi',
      'iogurte-grego-manga-chia',
      'smoothie-bowl-frutos-vermelhos-foodi',
      'pratinho-melancia-queijo-fresco-hortela',
    ].map(mustRecipe);

    for (const r of winterWinners) {
      expect(scoreSeasonality(r, 'winter')).toBeGreaterThan(0);
      expect(scoreSeasonality(r, 'summer')).toBeLessThan(0);
      expect(scoreSeasonality(r, 'winter')).toBeGreaterThan(scoreSeasonality(r, 'summer'));
    }

    for (const r of summerWinners) {
      expect(scoreSeasonality(r, 'summer')).toBeGreaterThan(0);
      expect(scoreSeasonality(r, 'winter')).toBeLessThan(0);
      expect(scoreSeasonality(r, 'summer')).toBeGreaterThan(scoreSeasonality(r, 'winter'));
    }
  });

  it('produces seasonally distinct 4-slot weekly plans without breaking diversity or uniqueness', () => {
    const winterWeek = simulateFullWeek('winter');
    const summerWeek = simulateFullWeek('summer');

    const winterAvg =
      winterWeek.allEntries.reduce(
        (sum, e) => sum + scoreSeasonality(e.recipe, 'winter'),
        0,
      ) / winterWeek.allEntries.length;
    const summerAvg =
      summerWeek.allEntries.reduce(
        (sum, e) => sum + scoreSeasonality(e.recipe, 'summer'),
        0,
      ) / summerWeek.allEntries.length;

    const summerScoreOnWinterWeek =
      winterWeek.allEntries.reduce(
        (sum, e) => sum + scoreSeasonality(e.recipe, 'summer'),
        0,
      ) / winterWeek.allEntries.length;
    const winterScoreOnSummerWeek =
      summerWeek.allEntries.reduce(
        (sum, e) => sum + scoreSeasonality(e.recipe, 'winter'),
        0,
      ) / summerWeek.allEntries.length;

    expect(winterAvg).toBeGreaterThan(3);
    expect(summerAvg).toBeGreaterThan(1);
    expect(winterAvg).toBeGreaterThan(winterScoreOnSummerWeek + 3);
    expect(summerAvg).toBeGreaterThan(summerScoreOnWinterWeek + 3);

    const summerBreakfastAvg =
      summerWeek.allEntries
        .filter((e) => e.slot === 'breakfast')
        .reduce((sum, e) => sum + scoreSeasonality(e.recipe, 'summer'), 0) / 7;
    const summerSnackAvg =
      summerWeek.allEntries
        .filter((e) => e.slot === 'snack')
        .reduce((sum, e) => sum + scoreSeasonality(e.recipe, 'summer'), 0) / 7;
    expect(summerBreakfastAvg).toBeGreaterThan(3);
    expect(summerSnackAvg).toBeGreaterThan(3);

    for (const week of [winterWeek, summerWeek]) {
      for (const slot of ['dinner', 'lunch', 'breakfast', 'snack'] as MealSlotType[]) {
        expect(new Set(week.selectedBySlot[slot]).size).toBe(7);
      }
      const freq = countWeekIngredientFrequency(week.allEntries.map((e) => e.recipe));
      expect(freq.sweet_potato?.count ?? 0).toBeLessThanOrEqual(2);
      expect(freq.hake?.count ?? 0).toBeLessThanOrEqual(2);
    }
  });

  it('classifies perishability tiers and places quick-spoiling dishes on Mon-Wed while preserving locked days', () => {
    const highFish = mustRecipe('tarte-pastor-peixe-salmao-pescada');
    const lowOats = mustRecipe('papas-aveia-pera-amendoim');

    expect(getRecipePerishability(highFish).tier).toBe('high');
    expect(getRecipePerishability(highFish).score).toBeGreaterThanOrEqual(7);
    expect(getRecipePerishability(lowOats).tier).toBe('low');
    expect(getRecipePerishability(lowOats).score).toBeLessThanOrEqual(3);

    // Explicitly verify locked day preservation during reordering
    const pool = weekData.recipes.filter((r) => r.meal_slot === 'breakfast').slice(0, 7);
    const lockedIdx = 1;
    const lockedId = lowOats.id;
    const candidateIds = [lockedId, ...pool.filter((r) => r.id !== lockedId).slice(0, 6).map((r) => r.id)];
    const rotatedForLock = [
      candidateIds[1],
      lockedId,
      candidateIds[2],
      candidateIds[3],
      candidateIds[4],
      candidateIds[5],
      candidateIds[6],
    ];
    const reordered = orderSlotRecipesByPerishability({
      ids: rotatedForLock,
      recipeMap: recipeById,
      slot: 'breakfast',
      lockedDayIndices: new Set([lockedIdx]),
    });
    expect(reordered[lockedIdx]).toBe(lockedId);

    // Verify selectDiverseSlotIds honors lockedByDay and puts higher perishability in Mon-Wed
    const lunchPool = weekData.recipes.filter((r) => r.meal_slot === 'lunch');
    const lockedDay = 5; // Saturday locked to low-perishability recipe
    const lockedLunch = mustRecipe('pateis-atum-batata-doce');
    const { ids } = selectDiverseSlotIds({
      pool: lunchPool,
      slot: 'lunch',
      count: 7,
      existingEntries: [],
      lockedByDay: new Map([[lockedDay, lockedLunch]]),
      jitter: 0,
      season: 'winter',
      prioritizePerishablesEarly: true,
    });
    expect(ids[lockedDay]).toBe(lockedLunch.id);
    const monWedAvg =
      ids
        .slice(0, 3)
        .reduce((sum, id) => sum + getRecipePerishability(mustRecipe(id)).score, 0) / 3;
    const thuSunAvg =
      ids
        .slice(3, 7)
        .reduce((sum, id) => sum + getRecipePerishability(mustRecipe(id)).score, 0) / 4;
    expect(monWedAvg).toBeGreaterThan(thuSunAvg);
  });

  it('has active week-current.json ordered with higher perishability on Mon-Wed than Thu-Sun across all 4 slots', () => {
    const slotSlices: Array<[string, string[]]> = [
      ['dinner', weekData.planned_ids.slice(0, 7)],
      ['lunch', (weekData.lunch_ids ?? []).slice(0, 7)],
      ['breakfast', (weekData.breakfast_ids ?? []).slice(0, 7)],
      ['snack', (weekData.snack_ids ?? []).slice(0, 7)],
    ];

    for (const [slotName, ids] of slotSlices) {
      expect(ids, `${slotName} slice length`).toHaveLength(7);
      const monWedAvg =
        ids
          .slice(0, 3)
          .reduce((sum, id) => sum + getRecipePerishability(mustRecipe(id)).score, 0) / 3;
      const thuSunAvg =
        ids
          .slice(3, 7)
          .reduce((sum, id) => sum + getRecipePerishability(mustRecipe(id)).score, 0) / 4;
      expect(monWedAvg, `${slotName} Mon-Wed perishability`).toBeGreaterThan(thuSunAvg);
    }
  });
});
