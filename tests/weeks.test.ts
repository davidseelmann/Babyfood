import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  getDefaultPersistedState,
  parsePersistedState,
  sanitizeWeekPlanState,
} from '../src/lib/storage';
import {
  addIsoWeeks,
  buildDistinctInitialWeekPlan,
  buildInitialWeekGrid,
  extractPlannedRecipesForSlot,
  getIsoWeekId,
  getTwoWeekWindow,
  purgeBlockedFromWeekPlan,
  reconcileTwoWeeksState,
} from '../src/lib/weeks';
import type { WeekData } from '../src/types/recipe';

const weekPath = resolve(process.cwd(), 'public/data/week-current.json');
const weekData = JSON.parse(readFileSync(weekPath, 'utf-8')) as WeekData;

describe('two-week ISO calendar window & state separation', () => {
  it('computes accurate ISO week IDs and advances across 52-week and 53-week year boundaries', () => {
    expect(getIsoWeekId(new Date(2026, 10, 25))).toBe('2026-W48'); // Nov 25, 2026
    expect(getIsoWeekId(new Date(2026, 11, 3))).toBe('2026-W49'); // Dec 3, 2026
    expect(addIsoWeeks('2026-W49', 1)).toBe('2026-W50');
    // 2025 has 52 ISO weeks -> 2025-W52 + 1 = 2026-W01
    expect(addIsoWeeks('2025-W52', 1)).toBe('2026-W01');
    // 2026 starts on Thursday -> 53 ISO weeks
    expect(addIsoWeeks('2026-W52', 1)).toBe('2026-W53');
    expect(addIsoWeeks('2026-W53', 1)).toBe('2027-W01');

    const win = getTwoWeekWindow(new Date(2026, 11, 3));
    expect(win).toEqual({ currentWeekId: '2026-W49', nextWeekId: '2026-W50' });
  });

  it('generates a completely distinct, valid 7-day plan for next week with zero overlap against current week', () => {
    const currentGrid = buildInitialWeekGrid(weekData);
    const currentPlanned = [...weekData.planned_ids];

    const nextPlan = buildDistinctInitialWeekPlan(weekData, {
      weekGrid: currentGrid,
      plannedIds: currentPlanned,
    });

    expect(nextPlan.plannedIds).toHaveLength(7);
    expect(nextPlan.weekGrid).toHaveLength(7);

    const currentIds = new Set<string>(currentPlanned);
    for (const d of currentGrid) {
      currentIds.add(d.breakfast);
      currentIds.add(d.lunch);
      currentIds.add(d.snack);
      currentIds.add(d.dinner);
    }

    const nextIds = new Set<string>(nextPlan.plannedIds);
    for (const d of nextPlan.weekGrid) {
      expect(d.breakfast).toBeTruthy();
      expect(d.lunch).toBeTruthy();
      expect(d.snack).toBeTruthy();
      expect(d.dinner).toBeTruthy();
      nextIds.add(d.breakfast);
      nextIds.add(d.lunch);
      nextIds.add(d.snack);
      nextIds.add(d.dinner);
    }

    // With 134 recipes in week-current.json (24+ per slot), zero recipes overlap
    const overlap = [...nextIds].filter((id) => currentIds.has(id));
    expect(overlap).toEqual([]);
  });

  it('falls back gracefully when the recipe catalog is smaller than 14 per slot', () => {
    const smallRecipes = weekData.recipes.slice(0, 12);
    const smallData: WeekData = {
      ...weekData,
      planned_ids: smallRecipes.slice(0, 7).map((r) => r.id),
      breakfast_ids: smallRecipes.slice(0, 2).map((r) => r.id),
      lunch_ids: smallRecipes.slice(2, 4).map((r) => r.id),
      snack_ids: smallRecipes.slice(4, 6).map((r) => r.id),
      recipes: smallRecipes,
    };
    const currentGrid = buildInitialWeekGrid(smallData);
    const nextPlan = buildDistinctInitialWeekPlan(smallData, {
      weekGrid: currentGrid,
      plannedIds: smallData.planned_ids,
    });

    expect(nextPlan.plannedIds).toHaveLength(7);
    expect(nextPlan.weekGrid).toHaveLength(7);
    expect(nextPlan.plannedIds.every(Boolean)).toBe(true);
  });

  it('initializes two completely separate weeks and promotes next week into current week on calendar rollover', () => {
    const initial = reconcileTwoWeeksState(getDefaultPersistedState(), weekData, {
      currentWeekId: '2026-W49',
      nextWeekId: '2026-W50',
    });

    expect(Object.keys(initial.weeks).sort()).toEqual(['2026-W49', '2026-W50']);
    const w49 = initial.weeks['2026-W49'];
    const w50 = initial.weeks['2026-W50'];
    expect(w49.plannedIds).not.toEqual(w50.plannedIds);

    // Customize W49 and W50 independently
    const customized = {
      ...initial,
      weeks: {
        '2026-W49': {
          ...w49,
          lockedIndices: [0, 1],
          checkedGroceries: { 'sweet_potato::g': true },
          customItems: [
            { id: 'c-w49', name: 'Fraldas', aisle: 'Pantry' as const, checked: false },
          ],
          hidePantryStaples: true,
        },
        '2026-W50': {
          ...w50,
          household: {
            adults: 4,
            activeBrackets: ['9_12m' as const],
            excludedAllergens: ['peanut' as const],
          },
          enabledSlots: {
            breakfast: true,
            lunch: true,
            snack: false,
            dinner: true,
          },
          lockedIndices: [3],
          checkedGroceries: { 'olive_oil::ml': true },
          customItems: [
            { id: 'c-w50', name: 'Toalhitas', aisle: 'Pantry' as const, checked: true },
          ],
          prepChecked: { [w50.plannedIds[0]]: { olive_oil: true } },
          stepsChecked: { [w50.plannedIds[0]]: { 1: true } },
          selectedCookRecipeId: w50.plannedIds[2],
        },
      },
    };

    // Roll forward one week: W50 becomes current, W51 is newly created, W49 is pruned
    const rolled = reconcileTwoWeeksState(customized, weekData, {
      currentWeekId: '2026-W50',
      nextWeekId: '2026-W51',
    });

    expect(Object.keys(rolled.weeks).sort()).toEqual(['2026-W50', '2026-W51']);

    // Old W50 preserved 100% intact as current week
    const promoted = rolled.weeks['2026-W50'];
    expect(promoted.household).toEqual({
      adults: 4,
      activeBrackets: ['9_12m'],
      excludedAllergens: ['peanut'],
    });
    expect(promoted.enabledSlots.breakfast).toBe(true);
    expect(promoted.enabledSlots.lunch).toBe(true);
    expect(promoted.lockedIndices).toEqual([3]);
    expect(promoted.checkedGroceries).toEqual({ 'olive_oil::ml': true });
    expect(promoted.customItems).toHaveLength(1);
    expect(promoted.customItems[0].name).toBe('Toalhitas');
    expect(promoted.selectedCookRecipeId).toBe(w50.plannedIds[2]);

    // Brand-new W51 starts fresh & completely separate (inheriting household seed only)
    const freshNext = rolled.weeks['2026-W51'];
    expect(freshNext.weekId).toBe('2026-W51');
    expect(freshNext.household).toEqual(promoted.household);
    expect(freshNext.household).not.toBe(promoted.household);
    expect(freshNext.lockedIndices).toEqual([]);
    expect(freshNext.checkedGroceries).toEqual({});
    expect(freshNext.customItems).toEqual([]);
    expect(freshNext.prepChecked).toEqual({});
    expect(freshNext.stepsChecked).toEqual({});
    expect(freshNext.hidePantryStaples).toBe(true);
    expect(freshNext.selectedCookRecipeId).toBeNull();
    // Meals are distinct from promoted W50
    const w50Dinners = new Set(promoted.plannedIds);
    expect(freshNext.plannedIds.some((id) => w50Dinners.has(id))).toBe(false);
  });

  it('migrates legacy v1 flat localStorage format seamlessly into two-week storage', () => {
    const legacyJson = JSON.stringify({
      weekId: '2026-W49',
      household: {
        adults: 3,
        activeBrackets: ['12_24m'],
        excludedAllergens: ['egg'],
      },
      enabledSlots: { breakfast: true, lunch: false, snack: true, dinner: true },
      plannedIds: weekData.planned_ids,
      weekGrid: buildInitialWeekGrid(weekData),
      lockedIndices: [2],
      checkedGroceries: { 'garlic_clove::pcs': true },
      hidePantryStaples: true,
      customItems: [{ id: 'legacy1', name: 'Pão', aisle: 'Bakery', checked: false }],
      prepChecked: {},
      stepsChecked: {},
      triedFoods: { banana: { triedAt: '2026-11-20', exposures: 2 } },
      customFirstFoods: [],
      favoriteIds: [weekData.planned_ids[0]],
      blockedIds: [],
      customRecipes: [],
    });

    const parsed = parsePersistedState(legacyJson);
    expect(parsed.activeWeek).toBe('current');
    expect(parsed.weeks['2026-W49']).toBeDefined();
    expect(parsed.weeks['2026-W49'].household.adults).toBe(3);
    expect(parsed.weeks['2026-W49'].lockedIndices).toEqual([2]);
    expect(parsed.weeks['2026-W49'].customItems[0].name).toBe('Pão');
    expect(parsed.triedFoods.banana?.exposures).toBe(2);

    const reconciled = reconcileTwoWeeksState(parsed, weekData, {
      currentWeekId: '2026-W49',
      nextWeekId: '2026-W50',
    });
    expect(reconciled.weeks['2026-W49'].customItems[0].name).toBe('Pão');
    expect(reconciled.weeks['2026-W50'].customItems).toEqual([]);
    expect(reconciled.weeks['2026-W50'].lockedIndices).toEqual([]);
    expect(reconciled.weeks['2026-W50'].household).toEqual({
      adults: 3,
      activeBrackets: ['12_24m'],
      excludedAllergens: ['egg'],
    });
  });

  it('extracts unique planned slot recipes strictly for the active week', () => {
    const recipeMap = new Map(weekData.recipes.map((r) => [r.id, r]));
    const grid = buildInitialWeekGrid(weekData);
    const breakfasts = extractPlannedRecipesForSlot(grid, recipeMap, 'breakfast');
    expect(breakfasts.length).toBeGreaterThan(0);
    expect(breakfasts.length).toBeLessThanOrEqual(7);
    expect(new Set(breakfasts.map((r) => r.id)).size).toBe(breakfasts.length);
  });

  it('never places blocked recipes into current week, next week, or rolled-over weeks', () => {
    // Pick recipes that would otherwise be selected first in default current & next weeks
    const baseline = reconcileTwoWeeksState(getDefaultPersistedState(), weekData, {
      currentWeekId: '2026-W49',
      nextWeekId: '2026-W50',
    });
    const blockedIds = [
      baseline.weeks['2026-W49'].plannedIds[0],
      baseline.weeks['2026-W49'].weekGrid[0].breakfast,
      baseline.weeks['2026-W50'].plannedIds[0],
      baseline.weeks['2026-W50'].weekGrid[0].lunch,
      baseline.weeks['2026-W50'].weekGrid[0].snack,
    ];
    const blockedSet = new Set(blockedIds);

    // Fresh initialization with existing blockedIds (e.g. legacy v1 upgrade)
    const stateWithBlocks = {
      ...getDefaultPersistedState(),
      blockedIds,
    };
    const reconciled = reconcileTwoWeeksState(stateWithBlocks, weekData, {
      currentWeekId: '2026-W49',
      nextWeekId: '2026-W50',
    });

    for (const weekId of ['2026-W49', '2026-W50']) {
      const w = reconciled.weeks[weekId];
      for (const id of w.plannedIds) {
        expect(blockedSet.has(id)).toBe(false);
        expect(id).toBeTruthy();
      }
      for (const day of w.weekGrid) {
        expect(blockedSet.has(day.breakfast)).toBe(false);
        expect(blockedSet.has(day.lunch)).toBe(false);
        expect(blockedSet.has(day.snack)).toBe(false);
        expect(blockedSet.has(day.dinner)).toBe(false);
      }
    }

    // Stale persisted week that already had a blocked dish in an unlocked slot is healed on load
    const polluted = {
      ...reconciled,
      weeks: {
        ...reconciled.weeks,
        '2026-W50': {
          ...reconciled.weeks['2026-W50'],
          plannedIds: [
            blockedIds[2],
            ...reconciled.weeks['2026-W50'].plannedIds.slice(1),
          ],
          weekGrid: reconciled.weeks['2026-W50'].weekGrid.map((d, idx) =>
            idx === 0 ? { ...d, dinner: blockedIds[2], snack: blockedIds[4] } : d,
          ),
        },
      },
    };
    const healed = reconcileTwoWeeksState(polluted, weekData, {
      currentWeekId: '2026-W49',
      nextWeekId: '2026-W50',
    });
    expect(blockedSet.has(healed.weeks['2026-W50'].plannedIds[0])).toBe(false);
    expect(blockedSet.has(healed.weeks['2026-W50'].weekGrid[0].dinner)).toBe(false);
    expect(blockedSet.has(healed.weeks['2026-W50'].weekGrid[0].snack)).toBe(false);

    // Rollover into W51 also excludes all blockedIds
    const rolled = reconcileTwoWeeksState(healed, weekData, {
      currentWeekId: '2026-W50',
      nextWeekId: '2026-W51',
    });
    for (const day of rolled.weeks['2026-W51'].weekGrid) {
      expect(blockedSet.has(day.breakfast)).toBe(false);
      expect(blockedSet.has(day.lunch)).toBe(false);
      expect(blockedSet.has(day.snack)).toBe(false);
      expect(blockedSet.has(day.dinner)).toBe(false);
    }
  });

  it('never falls back to blocked recipes even if every recipe in a slot is blocked', () => {
    const allIds = weekData.recipes.map((r) => r.id);
    const plan = buildDistinctInitialWeekPlan(weekData, undefined, {
      blockedIds: allIds,
    });
    expect(plan.plannedIds.every((id) => id === '')).toBe(true);
    expect(
      plan.weekGrid.every(
        (d) => d.breakfast === '' && d.lunch === '' && d.snack === '' && d.dinner === '',
      ),
    ).toBe(true);
  });

  it('never duplicates meals within a week across initial grid, distinct plan, or blocked purge even when primary slot pools are heavily blocked', () => {
    const grid = buildInitialWeekGrid(weekData);
    const gridIds = grid.flatMap((d) => [d.breakfast, d.lunch, d.snack, d.dinner]);
    expect(gridIds.every(Boolean)).toBe(true);
    expect(new Set(gridIds).size).toBe(28);

    // Block all but 3 lunch recipes so lunch must pull from dinner fallback pool without duplicating any dinner
    const allLunches = weekData.recipes.filter((r) => r.meal_slot === 'lunch');
    const allBreakfasts = weekData.recipes.filter((r) => r.meal_slot === 'breakfast');
    const blockedMany = [
      ...allLunches.slice(3).map((r) => r.id),
      ...allBreakfasts.slice(3).map((r) => r.id),
    ];

    const distinctPlan = buildDistinctInitialWeekPlan(weekData, undefined, {
      blockedIds: blockedMany,
    });
    const nonEmptyDistinct = distinctPlan.weekGrid.flatMap((d) =>
      [d.breakfast, d.lunch, d.snack, d.dinner].filter(Boolean),
    );
    expect(nonEmptyDistinct.length).toBe(28);
    expect(new Set(nonEmptyDistinct).size).toBe(28);

    // Block two meals in an existing valid week and purge -> still 28 unique meals with zero duplicates
    const baseState = reconcileTwoWeeksState(getDefaultPersistedState(), weekData, {
      currentWeekId: '2026-W49',
      nextWeekId: '2026-W50',
    });
    const w49 = baseState.weeks['2026-W49'];
    const purged = purgeBlockedFromWeekPlan(w49, weekData, {
      blockedIds: [
        w49.weekGrid[1].dinner,
        w49.weekGrid[3].lunch,
        w49.weekGrid[2].breakfast,
        ...blockedMany,
      ],
    });
    const purgedIds = purged.weekGrid.flatMap((d) =>
      [d.breakfast, d.lunch, d.snack, d.dinner].filter(Boolean),
    );
    expect(purgedIds.length).toBe(28);
    expect(new Set(purgedIds).size).toBe(28);
  });

  it('persists, sanitizes, and rolls over batchDoses per week cleanly', () => {
    const sanitized = sanitizeWeekPlanState('2026-W50', {
      batchDoses: {
        'creme-abobora-curgete-requeijao': 2,
        'banana-oat-baby-muffins': 99,
        'bad-zero': 0,
        'bad-nan': Number.NaN,
      },
    });
    expect(sanitized.batchDoses).toEqual({
      'creme-abobora-curgete-requeijao': 2,
      'banana-oat-baby-muffins': 4,
      'bad-zero': 1,
    });

    const parsed = parsePersistedState(
      JSON.stringify({
        activeWeek: 'next',
        weeks: {
          '2026-W50': {
            weekId: '2026-W50',
            plannedIds: weekData.planned_ids,
            weekGrid: buildInitialWeekGrid(weekData),
            batchDoses: { 'creme-abobora-curgete-requeijao': 2 },
          },
        },
      }),
    );
    expect(parsed.weeks['2026-W50'].batchDoses).toEqual({
      'creme-abobora-curgete-requeijao': 2,
    });

    const rolled = reconcileTwoWeeksState(parsed, weekData, {
      currentWeekId: '2026-W50',
      nextWeekId: '2026-W51',
    });
    expect(rolled.weeks['2026-W50'].batchDoses).toEqual({
      'creme-abobora-curgete-requeijao': 2,
    });
    expect(rolled.weeks['2026-W51'].batchDoses).toEqual({});
  });
});
