import { DEFAULT_HOUSEHOLD } from './constants';
import { selectDiverseSlotIds, type WeekPlanEntry } from './mealDiversity';
import { scoreRecipeAlignment } from './preferences';
import { getSeasonForWeek, type Season } from './seasonality';
import {
  cloneHousehold,
  getDefaultWeekPlanState,
  type PersistedState,
} from './storage';
import type {
  Allergen,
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

export interface WeekGenerationOptions {
  blockedIds?: string[];
  favoriteIds?: string[];
  excludedAllergens?: Allergen[];
  customRecipes?: Recipe[];
  season?: Season;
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

function isAllergenSafe(recipe: Recipe, excludedAllergens: Allergen[]): boolean {
  if (excludedAllergens.length === 0) return true;
  return !recipe.allergens.some((a) => excludedAllergens.includes(a));
}

/**
 * Builds a strictly non-blocked candidate pool for a slot (preferring allergen-safe
 * recipes, falling back to non-blocked recipes only — NEVER returning blocked recipes).
 */
function getEligibleSlotPool(
  data: WeekData,
  slot: MealSlotType,
  blockedSet: Set<string>,
  excludedAllergens: Allergen[],
  customRecipes: Recipe[] = [],
  usedIds?: Set<string>,
): Recipe[] {
  const customFor = (s: MealSlotType) =>
    customRecipes.filter((r) => r.meal_slot === s);

  const primary = [...customFor(slot), ...getRecipesBySlot(data, slot)];
  const secondary =
    slot === 'dinner'
      ? [...customFor('lunch'), ...getRecipesBySlot(data, 'lunch')]
      : slot === 'lunch'
        ? [...customFor('dinner'), ...getRecipesBySlot(data, 'dinner')]
        : slot === 'breakfast'
          ? [...customFor('snack'), ...getRecipesBySlot(data, 'snack')]
          : [...customFor('breakfast'), ...getRecipesBySlot(data, 'breakfast')];

  const dedupeEligible = (list: Recipe[], onlySafe: boolean): Recipe[] => {
    const seen = new Set<string>();
    const out: Recipe[] = [];
    for (const r of list) {
      if (seen.has(r.id)) continue;
      if (blockedSet.has(r.id)) continue;
      if (usedIds?.has(r.id)) continue;
      if (onlySafe && !isAllergenSafe(r, excludedAllergens)) continue;
      seen.add(r.id);
      out.push(r);
    }
    return out;
  };

  const primarySafe = dedupeEligible(primary, true);
  if (primarySafe.length >= 7) return primarySafe;

  const combinedSafe = dedupeEligible([...primary, ...secondary], true);
  if (combinedSafe.length > 0) return combinedSafe;

  return dedupeEligible([...primary, ...secondary], false);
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
  const dPool = pickSlotList(data.planned_ids, 'dinner');

  const usedIds = new Set<string>();
  const takeSevenUnique = (pool: Recipe[]): string[] => {
    const picked: string[] = [];
    for (const r of pool) {
      if (picked.length >= 7) break;
      if (!r.id || usedIds.has(r.id)) continue;
      usedIds.add(r.id);
      picked.push(r.id);
    }
    while (picked.length < 7) {
      picked.push('');
    }
    return picked;
  };

  const dIds = takeSevenUnique(dPool);
  const lIds = takeSevenUnique(lPool);
  const bIds = takeSevenUnique(bPool);
  const sIds = takeSevenUnique(sPool);

  return Array.from({ length: 7 }, (_, idx) => ({
    breakfast: bIds[idx],
    lunch: lIds[idx],
    snack: sIds[idx],
    dinner: dIds[idx],
  }));
}

/**
 * Replaces any blocked recipe IDs in unlocked days of a 7-day plan with diverse,
 * strictly non-blocked replacements while keeping all unblocked & locked slots intact.
 */
export function purgeBlockedFromWeekPlan(
  week: WeekPlanState,
  data: WeekData,
  options: WeekGenerationOptions = {},
): WeekPlanState {
  const blockedIds = options.blockedIds ?? [];
  if (blockedIds.length === 0) return week;

  const blockedSet = new Set(blockedIds);
  const lockedSet = new Set(week.lockedIndices);
  const favoriteIds = options.favoriteIds ?? [];
  const excludedAllergens =
    options.excludedAllergens ?? week.household.excludedAllergens;
  const customRecipes = options.customRecipes ?? [];

  const hasBlockedUnlocked = week.weekGrid.some((day, idx) => {
    if (lockedSet.has(idx)) return false;
    const dinnerId = week.plannedIds[idx] ?? day.dinner;
    return (
      blockedSet.has(dinnerId) ||
      blockedSet.has(day.lunch) ||
      blockedSet.has(day.breakfast) ||
      blockedSet.has(day.snack)
    );
  });
  if (!hasBlockedUnlocked) return week;

  const allRecipes = [...customRecipes, ...data.recipes];
  const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));
  const scoreBase = (r: Recipe) =>
    scoreRecipeAlignment(r, favoriteIds, blockedIds, recipeMap);

  const slots: MealSlotType[] = ['dinner', 'lunch', 'breakfast', 'snack'];
  const anchoredBySlot: Record<MealSlotType, Map<number, Recipe>> = {
    dinner: new Map(),
    lunch: new Map(),
    breakfast: new Map(),
    snack: new Map(),
  };
  const anchoredEntries: WeekPlanEntry[] = [];

  week.weekGrid.forEach((day, idx) => {
    for (const slot of slots) {
      const id = slot === 'dinner' ? (week.plannedIds[idx] ?? day.dinner) : day[slot];
      if (!id) continue;
      if (lockedSet.has(idx) || !blockedSet.has(id)) {
        const recipe = recipeMap.get(id);
        if (recipe) {
          anchoredBySlot[slot].set(idx, recipe);
          anchoredEntries.push({ recipe, slot, dayIndex: idx });
        }
      }
    }
  });

  let accumulated: WeekPlanEntry[] = [...anchoredEntries];
  const resolvedBySlot: Record<MealSlotType, string[]> = {
    dinner: [],
    lunch: [],
    breakfast: [],
    snack: [],
  };
  const season = options.season ?? getSeasonForWeek(week.weekId);

  for (const slot of slots) {
    const usedIds = new Set(accumulated.map((e) => e.recipe.id));
    const pool = getEligibleSlotPool(
      data,
      slot,
      blockedSet,
      excludedAllergens,
      customRecipes,
      usedIds,
    );
    const res = selectDiverseSlotIds({
      pool,
      slot,
      count: 7,
      existingEntries: accumulated.filter((e) => e.slot !== slot),
      lockedByDay: anchoredBySlot[slot],
      scoreBase,
      jitter: 0,
      season,
      prioritizePerishablesEarly: true,
    });
    resolvedBySlot[slot] = res.ids;
    accumulated = res.entries;
  }

  const nextGrid: DayPlan[] = week.weekGrid.map((oldDay, idx) => {
    const keepOrReplace = (slot: MealSlotType, oldId: string) => {
      if (lockedSet.has(idx)) return oldId;
      if (!oldId) return '';
      if (!blockedSet.has(oldId)) return oldId;
      return resolvedBySlot[slot][idx] || '';
    };
    return {
      breakfast: keepOrReplace('breakfast', oldDay.breakfast),
      lunch: keepOrReplace('lunch', oldDay.lunch),
      snack: keepOrReplace('snack', oldDay.snack),
      dinner: keepOrReplace('dinner', week.plannedIds[idx] ?? oldDay.dinner),
    };
  });

  const nextPlannedIds = nextGrid.map((d) => d.dinner);
  const nextSelectedCook =
    week.selectedCookRecipeId && blockedSet.has(week.selectedCookRecipeId)
      ? (nextPlannedIds.find(Boolean) ?? null)
      : week.selectedCookRecipeId;

  return {
    ...week,
    weekGrid: nextGrid,
    plannedIds: nextPlannedIds,
    selectedCookRecipeId: nextSelectedCook,
  };
}

/**
 * Deterministically builds a balanced, diverse 7-day plan across all 4 slots
 * that strictly excludes blocked recipes, respects favorites & allergen exclusions,
 * never repeats a recipe within the week, and avoids repeating recipes from `avoidPlan`
 * (so current week & next week start completely distinct whenever the catalog has enough recipes).
 */
export function buildDistinctInitialWeekPlan(
  data: WeekData,
  avoidPlan?: { weekGrid: DayPlan[]; plannedIds: string[] },
  options: WeekGenerationOptions = {},
): { plannedIds: string[]; weekGrid: DayPlan[] } {
  const blockedIds = options.blockedIds ?? [];
  const favoriteIds = options.favoriteIds ?? [];
  const excludedAllergens = options.excludedAllergens ?? [];
  const customRecipes = options.customRecipes ?? [];
  const season = options.season ?? getSeasonForWeek(data.week_id);

  const blockedSet = new Set(blockedIds);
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

  const allRecipes = [...customRecipes, ...data.recipes];
  const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));

  const scoreBase = (r: Recipe) =>
    scoreRecipeAlignment(r, favoriteIds, blockedIds, recipeMap) +
    (avoidIds.has(r.id) ? -250 : 0);

  let accumulated: WeekPlanEntry[] = [];

  const dinnerPool = getEligibleSlotPool(
    data,
    'dinner',
    blockedSet,
    excludedAllergens,
    customRecipes,
    new Set(accumulated.map((e) => e.recipe.id)),
  );
  const dinnersRes = selectDiverseSlotIds({
    pool: dinnerPool,
    slot: 'dinner',
    count: 7,
    existingEntries: accumulated,
    scoreBase,
    jitter: 0,
    season,
    prioritizePerishablesEarly: true,
  });
  accumulated = dinnersRes.entries;

  const lunchPool = getEligibleSlotPool(
    data,
    'lunch',
    blockedSet,
    excludedAllergens,
    customRecipes,
    new Set(accumulated.map((e) => e.recipe.id)),
  );
  const lunchesRes = selectDiverseSlotIds({
    pool: lunchPool,
    slot: 'lunch',
    count: 7,
    existingEntries: accumulated,
    scoreBase,
    jitter: 0,
    season,
    prioritizePerishablesEarly: true,
  });
  accumulated = lunchesRes.entries;

  const breakfastPool = getEligibleSlotPool(
    data,
    'breakfast',
    blockedSet,
    excludedAllergens,
    customRecipes,
    new Set(accumulated.map((e) => e.recipe.id)),
  );
  const breakfastsRes = selectDiverseSlotIds({
    pool: breakfastPool,
    slot: 'breakfast',
    count: 7,
    existingEntries: accumulated,
    scoreBase,
    jitter: 0,
    season,
    prioritizePerishablesEarly: true,
  });
  accumulated = breakfastsRes.entries;

  const snackPool = getEligibleSlotPool(
    data,
    'snack',
    blockedSet,
    excludedAllergens,
    customRecipes,
    new Set(accumulated.map((e) => e.recipe.id)),
  );
  const snacksRes = selectDiverseSlotIds({
    pool: snackPool,
    slot: 'snack',
    count: 7,
    existingEntries: accumulated,
    scoreBase,
    jitter: 0,
    season,
    prioritizePerishablesEarly: true,
  });

  const plannedIds = dinnersRes.ids.map((id) =>
    id && !blockedSet.has(id) ? id : '',
  );
  const weekGrid: DayPlan[] = Array.from({ length: 7 }, (_, idx) => ({
    breakfast:
      breakfastsRes.ids[idx] && !blockedSet.has(breakfastsRes.ids[idx])
        ? breakfastsRes.ids[idx]
        : '',
    lunch:
      lunchesRes.ids[idx] && !blockedSet.has(lunchesRes.ids[idx])
        ? lunchesRes.ids[idx]
        : '',
    snack:
      snacksRes.ids[idx] && !blockedSet.has(snacksRes.ids[idx])
        ? snacksRes.ids[idx]
        : '',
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
 * - Strictly excludes `prev.blockedIds` from newly initialized weeks and purges
 *   any stale blocked dishes from unlocked slots.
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
  const currentSeason = getSeasonForWeek(currentWeekId);
  const nextSeason = getSeasonForWeek(nextWeekId);
  const dataSeason = getSeasonForWeek(data.week_id);

  const existingCurrent = prev.weeks[currentWeekId];
  const baseCurrent: WeekPlanState = isWeekPlanValid(existingCurrent, validIds)
    ? { ...existingCurrent, weekId: currentWeekId }
    : currentSeason === dataSeason
      ? {
          ...getDefaultWeekPlanState(currentWeekId, seedHousehold),
          plannedIds: [...data.planned_ids],
          weekGrid: buildInitialWeekGrid(data),
        }
      : {
          ...getDefaultWeekPlanState(currentWeekId, seedHousehold),
          ...buildDistinctInitialWeekPlan(data, undefined, {
            blockedIds: prev.blockedIds,
            favoriteIds: prev.favoriteIds,
            excludedAllergens: seedHousehold.excludedAllergens,
            customRecipes: prev.customRecipes,
            season: currentSeason,
          }),
        };

  const resolvedCurrent = purgeBlockedFromWeekPlan(baseCurrent, data, {
    blockedIds: prev.blockedIds,
    favoriteIds: prev.favoriteIds,
    excludedAllergens: baseCurrent.household.excludedAllergens,
    customRecipes: prev.customRecipes,
    season: currentSeason,
  });

  const existingNext = prev.weeks[nextWeekId];
  const baseNext: WeekPlanState = isWeekPlanValid(existingNext, validIds)
    ? { ...existingNext, weekId: nextWeekId }
    : {
        ...getDefaultWeekPlanState(nextWeekId, resolvedCurrent.household),
        ...buildDistinctInitialWeekPlan(
          data,
          {
            weekGrid: resolvedCurrent.weekGrid,
            plannedIds: resolvedCurrent.plannedIds,
          },
          {
            blockedIds: prev.blockedIds,
            favoriteIds: prev.favoriteIds,
            excludedAllergens: resolvedCurrent.household.excludedAllergens,
            customRecipes: prev.customRecipes,
            season: nextSeason,
          },
        ),
      };

  const resolvedNext = purgeBlockedFromWeekPlan(baseNext, data, {
    blockedIds: prev.blockedIds,
    favoriteIds: prev.favoriteIds,
    excludedAllergens: baseNext.household.excludedAllergens,
    customRecipes: prev.customRecipes,
    season: nextSeason,
  });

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
