import { DEFAULT_HOUSEHOLD } from './constants';
import { selectDiverseSlotIds, type WeekPlanEntry } from './mealDiversity';
import {
  cloneHousehold,
  getDefaultWeekPlanState,
  type PersistedState,
} from './storage';
import type {
  DayPlan,
  HouseholdConfig,
  MealSlotType,
  Recipe,
  WeekData,
  WeekPlanState,
} from '../types/recipe';

const ISO_WEEK_RE = /^(\d{4})-W(\d{2})$/;

export interface TwoWeekWindow {
  currentWeekId: string;
  nextWeekId: string;
}

export function isValidIsoWeekId(weekId: string): boolean {
  const match = weekId.match(ISO_WEEK_RE);
  if (!match) return false;
  const week = Number(match[2]);
  return Number.isFinite(week) && week >= 1 && week <= 53;
}

/**
 * Returns the ISO 8601 week identifier (e.g. "2026-W49") for a local calendar Date.
 */
export function getIsoWeekId(date: Date = new Date()): string {
  const utc = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const dayNum = utc.getUTCDay() || 7; // 1 = Monday .. 7 = Sunday
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Returns the UTC Monday Date for an ISO week ID ("YYYY-Www").
 */
export function getIsoWeekMondayUtc(weekId: string): Date | null {
  const match = weekId.match(ISO_WEEK_RE);
  if (!match) return null;
  const year = Number(match[1]);
  const week = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(week) || week < 1 || week > 53) {
    return null;
  }
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(Date.UTC(year, 0, 4 - (jan4Day - 1)));
  return new Date(week1Monday.getTime() + (week - 1) * 7 * 86_400_000);
}

/**
 * Advances (or rewinds) an ISO week ID by `deltaWeeks` calendar weeks,
 * properly handling 52-week and 53-week ISO years.
 */
export function addIsoWeeks(weekId: string, deltaWeeks: number): string {
  const monday = getIsoWeekMondayUtc(weekId);
  if (!monday) return weekId;
  const target = new Date(monday.getTime() + deltaWeeks * 7 * 86_400_000);
  // Compute ISO week directly from the UTC date components of target
  const utc = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), target.getUTCDate()),
  );
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Computes the active rolling two-week window: current ISO week and next ISO week.
 */
export function getTwoWeekWindow(now: Date = new Date()): TwoWeekWindow {
  const currentWeekId = getIsoWeekId(now);
  const nextWeekId = addIsoWeeks(currentWeekId, 1);
  return { currentWeekId, nextWeekId };
}

export function getRecipesBySlot(data: WeekData, slot: MealSlotType): Recipe[] {
  const byProp = data.recipes.filter((r) => r.meal_slot === slot);
  if (byProp.length > 0) return byProp;

  if (slot === 'breakfast') {
    const ids = new Set(data.breakfast_ids ?? []);
    return data.recipes.filter((r) => ids.has(r.id));
  }
  if (slot === 'lunch') {
    const ids = new Set(data.lunch_ids ?? []);
    return data.recipes.filter((r) => ids.has(r.id));
  }
  if (slot === 'snack') {
    const ids = new Set(data.snack_ids ?? []);
    return data.recipes.filter((r) => ids.has(r.id));
  }
  const nonDinner = new Set([
    ...(data.breakfast_ids ?? []),
    ...(data.lunch_ids ?? []),
    ...(data.snack_ids ?? []),
  ]);
  return data.recipes.filter((r) => !nonDinner.has(r.id));
}

export function buildInitialWeekGrid(data: WeekData): DayPlan[] {
  const byId = new Map(data.recipes.map((r) => [r.id, r]));
  const pickSlotList = (
    slotIds: string[] | undefined,
    slot: MealSlotType,
  ): Recipe[] => {
    const ordered = (slotIds ?? [])
      .map((id) => byId.get(id))
      .filter((r): r is Recipe => Boolean(r));
    if (ordered.length > 0) return ordered;
    return getRecipesBySlot(data, slot);
  };

  const bPool = pickSlotList(data.breakfast_ids, 'breakfast');
  const lPool = pickSlotList(data.lunch_ids, 'lunch');
  const sPool = pickSlotList(data.snack_ids, 'snack');
  const dIds = data.planned_ids ?? [];

  return Array.from({ length: 7 }, (_, idx) => ({
    breakfast: bPool[idx % Math.max(1, bPool.length)]?.id ?? dIds[idx] ?? '',
    lunch: lPool[idx % Math.max(1, lPool.length)]?.id ?? dIds[idx] ?? '',
    snack: sPool[idx % Math.max(1, sPool.length)]?.id ?? dIds[idx] ?? '',
    dinner: dIds[idx] ?? '',
  }));
}

/**
 * Deterministically builds a balanced, diverse 7-day plan across all 4 slots
 * that avoids repeating recipes from `avoidPlan` (so current week & next week
 * start completely distinct whenever the catalog has enough recipes).
 */
export function buildDistinctInitialWeekPlan(
  data: WeekData,
  avoidPlan?: { weekGrid: DayPlan[]; plannedIds: string[] },
): { plannedIds: string[]; weekGrid: DayPlan[] } {
  const avoidIds = new Set<string>();
  if (avoidPlan) {
    for (const id of avoidPlan.plannedIds) {
      if (id) avoidIds.add(id);
    }
    for (const day of avoidPlan.weekGrid) {
      if (day.breakfast) avoidIds.add(day.breakfast);
      if (day.lunch) avoidIds.add(day.lunch);
      if (day.snack) avoidIds.add(day.snack);
      if (day.dinner) avoidIds.add(day.dinner);
    }
  }

  const scoreBase = (r: Recipe) => (avoidIds.has(r.id) ? -250 : 0);

  const dinnerPool = getRecipesBySlot(data, 'dinner');
  const lunchPool = getRecipesBySlot(data, 'lunch');
  const breakfastPool = getRecipesBySlot(data, 'breakfast');
  const snackPool = getRecipesBySlot(data, 'snack');

  let accumulated: WeekPlanEntry[] = [];

  const dinnersRes = selectDiverseSlotIds({
    pool: dinnerPool.length > 0 ? dinnerPool : data.recipes,
    slot: 'dinner',
    count: 7,
    existingEntries: accumulated,
    scoreBase,
    jitter: 0,
  });
  accumulated = dinnersRes.entries;

  const lunchesRes = selectDiverseSlotIds({
    pool: lunchPool.length > 0 ? lunchPool : dinnerPool,
    slot: 'lunch',
    count: 7,
    existingEntries: accumulated,
    scoreBase,
    jitter: 0,
  });
  accumulated = lunchesRes.entries;

  const breakfastsRes = selectDiverseSlotIds({
    pool: breakfastPool.length > 0 ? breakfastPool : data.recipes,
    slot: 'breakfast',
    count: 7,
    existingEntries: accumulated,
    scoreBase,
    jitter: 0,
  });
  accumulated = breakfastsRes.entries;

  const snacksRes = selectDiverseSlotIds({
    pool: snackPool.length > 0 ? snackPool : breakfastPool,
    slot: 'snack',
    count: 7,
    existingEntries: accumulated,
    scoreBase,
    jitter: 0,
  });

  const plannedIds = dinnersRes.ids.map(
    (id, idx) => id || data.planned_ids[idx] || '',
  );
  const weekGrid: DayPlan[] = Array.from({ length: 7 }, (_, idx) => ({
    breakfast: breakfastsRes.ids[idx] || '',
    lunch: lunchesRes.ids[idx] || '',
    snack: snacksRes.ids[idx] || '',
    dinner: plannedIds[idx] || '',
  }));

  return { plannedIds, weekGrid };
}

export function isWeekPlanValid(
  week: WeekPlanState | undefined,
  validIds: Set<string>,
): week is WeekPlanState {
  if (!week) return false;
  const hasValidPlan =
    week.plannedIds.length === 7 &&
    week.plannedIds.every((id) => id === '' || validIds.has(id));
  const hasValidGrid =
    week.weekGrid.length === 7 &&
    week.weekGrid.every(
      (d) =>
        (d.breakfast === '' || validIds.has(d.breakfast)) &&
        (d.lunch === '' || validIds.has(d.lunch)) &&
        (d.snack === '' || validIds.has(d.snack)) &&
        (d.dinner === '' || validIds.has(d.dinner)),
    );
  return hasValidPlan && hasValidGrid;
}

function pickSeedHousehold(
  prev: PersistedState,
  currentWeekId: string,
): HouseholdConfig {
  if (prev.weeks[currentWeekId]?.household) {
    return cloneHousehold(prev.weeks[currentWeekId].household);
  }
  const isoKeys = Object.keys(prev.weeks)
    .filter((k) => isValidIsoWeekId(k))
    .sort();
  if (isoKeys.length > 0) {
    return cloneHousehold(prev.weeks[isoKeys[isoKeys.length - 1]].household);
  }
  const anyExisting = Object.values(prev.weeks)[0];
  if (anyExisting?.household) {
    return cloneHousehold(anyExisting.household);
  }
  return cloneHousehold(DEFAULT_HOUSEHOLD);
}

/**
 * Reconciles persisted state against the live two-week window (current + next).
 * - Preserves existing valid weeks (so a planned next week seamlessly rolls into
 *   current week when Monday arrives, with zero loss of edits, groceries, or progress).
 * - Initializes any missing week with a distinct, diverse 7-day plan.
 * - Prunes expired weeks outside the active two-week window.
 */
export function reconcileTwoWeeksState(
  prev: PersistedState,
  data: WeekData,
  window: TwoWeekWindow,
): PersistedState {
  const { currentWeekId, nextWeekId } = window;
  const validIds = new Set([
    ...data.recipes.map((r) => r.id),
    ...prev.customRecipes.map((r) => r.id),
  ]);

  const seedHousehold = pickSeedHousehold(prev, currentWeekId);

  const existingCurrent = prev.weeks[currentWeekId];
  const resolvedCurrent: WeekPlanState = isWeekPlanValid(existingCurrent, validIds)
    ? { ...existingCurrent, weekId: currentWeekId }
    : {
        ...getDefaultWeekPlanState(currentWeekId, seedHousehold),
        plannedIds: [...data.planned_ids],
        weekGrid: buildInitialWeekGrid(data),
      };

  const existingNext = prev.weeks[nextWeekId];
  const resolvedNext: WeekPlanState = isWeekPlanValid(existingNext, validIds)
    ? { ...existingNext, weekId: nextWeekId }
    : {
        ...getDefaultWeekPlanState(nextWeekId, resolvedCurrent.household),
        ...buildDistinctInitialWeekPlan(data, {
          weekGrid: resolvedCurrent.weekGrid,
          plannedIds: resolvedCurrent.plannedIds,
        }),
      };

  return {
    ...prev,
    weeks: {
      [currentWeekId]: resolvedCurrent,
      [nextWeekId]: resolvedNext,
    },
  };
}

/**
 * Extracts unique planned recipes for a given slot from an active week's grid,
 * preserving day order (Mon..Sun).
 */
export function extractPlannedRecipesForSlot(
  weekGrid: DayPlan[],
  recipeMap: Map<string, Recipe>,
  slot: MealSlotType,
): Recipe[] {
  const seen = new Set<string>();
  const result: Recipe[] = [];
  for (const day of weekGrid) {
    const id = day[slot];
    if (!id || seen.has(id)) continue;
    const recipe = recipeMap.get(id);
    if (recipe) {
      seen.add(id);
      result.push(recipe);
    }
  }
  return result;
}
