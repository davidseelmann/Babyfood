import { DEFAULT_ENABLED_SLOTS, DEFAULT_HOUSEHOLD } from './constants';
import type {
  CustomFirstFood,
  CustomGroceryItem,
  DayPlan,
  EnabledSlots,
  HouseholdConfig,
  Recipe,
  TriedFoodEntry,
  WeekPlanState,
  WeekSlotKey,
} from '../types/recipe';

export const STORAGE_KEY = 'littletable_planner_v1';

export interface PersistedState {
  activeWeek: WeekSlotKey;
  weeks: Record<string, WeekPlanState>;
  triedFoods: Record<string, TriedFoodEntry>;
  customFirstFoods: CustomFirstFood[];
  favoriteIds: string[];
  blockedIds: string[];
  customRecipes: Recipe[];
}

interface LegacyFlatState {
  weekId?: string | null;
  household?: Partial<HouseholdConfig>;
  enabledSlots?: Partial<EnabledSlots>;
  plannedIds?: string[];
  weekGrid?: DayPlan[];
  lockedIndices?: number[];
  checkedGroceries?: Record<string, boolean>;
  hidePantryStaples?: boolean;
  customItems?: CustomGroceryItem[];
  prepChecked?: Record<string, Record<string, boolean>>;
  stepsChecked?: Record<string, Record<number, boolean>>;
}

export function resolveAssetUrl(relativePath: string): string {
  if (/^(https?:|data:|blob:)/i.test(relativePath)) {
    return relativePath;
  }
  const meta = import.meta as { env?: { BASE_URL?: string } };
  const base = meta.env?.BASE_URL || './';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = relativePath.replace(/^\/+/, '');
  return `${cleanBase}${cleanPath}`;
}

export function cloneHousehold(
  household: HouseholdConfig = DEFAULT_HOUSEHOLD,
): HouseholdConfig {
  return {
    adults: Math.max(1, Math.min(4, household.adults)),
    activeBrackets: [...household.activeBrackets],
    excludedAllergens: [...household.excludedAllergens],
  };
}

export function sanitizeHousehold(
  raw?: Partial<HouseholdConfig> | null,
  fallback: HouseholdConfig = DEFAULT_HOUSEHOLD,
): HouseholdConfig {
  return {
    adults:
      typeof raw?.adults === 'number'
        ? Math.max(1, Math.min(4, raw.adults))
        : fallback.adults,
    activeBrackets: Array.isArray(raw?.activeBrackets)
      ? [...raw.activeBrackets]
      : [...fallback.activeBrackets],
    excludedAllergens: Array.isArray(raw?.excludedAllergens)
      ? [...raw.excludedAllergens]
      : [...fallback.excludedAllergens],
  };
}

export function sanitizeEnabledSlots(
  raw?: Partial<EnabledSlots> | null,
  fallback: EnabledSlots = DEFAULT_ENABLED_SLOTS,
): EnabledSlots {
  const slots: EnabledSlots = {
    breakfast: Boolean(raw?.breakfast ?? fallback.breakfast),
    lunch: Boolean(raw?.lunch ?? fallback.lunch),
    snack: Boolean(raw?.snack ?? fallback.snack),
    dinner: Boolean(raw?.dinner ?? fallback.dinner),
  };
  if (!slots.breakfast && !slots.lunch && !slots.snack && !slots.dinner) {
    return { ...fallback };
  }
  return slots;
}

export function sanitizeBatchDoses(
  raw?: Record<string, number> | null,
): Record<string, number> {
  const result: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return result;
  }
  for (const [recipeId, value] of Object.entries(raw)) {
    if (typeof recipeId !== 'string' || !recipeId) continue;
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    const clamped = Math.max(1, Math.min(4, Math.round(value)));
    result[recipeId] = clamped;
  }
  return result;
}

export function getDefaultWeekPlanState(
  weekId: string,
  household: HouseholdConfig = DEFAULT_HOUSEHOLD,
): WeekPlanState {
  return {
    weekId,
    household: cloneHousehold(household),
    enabledSlots: { ...DEFAULT_ENABLED_SLOTS },
    plannedIds: [],
    weekGrid: [],
    lockedIndices: [],
    checkedGroceries: {},
    hidePantryStaples: true,
    customItems: [],
    prepChecked: {},
    stepsChecked: {},
    selectedCookRecipeId: null,
    batchDoses: {},
  };
}

export function sanitizeWeekPlanState(
  weekId: string,
  raw?: Partial<WeekPlanState> | null,
): WeekPlanState {
  const defaults = getDefaultWeekPlanState(weekId);
  return {
    weekId: typeof raw?.weekId === 'string' && raw.weekId ? raw.weekId : weekId,
    household: sanitizeHousehold(raw?.household, defaults.household),
    enabledSlots: sanitizeEnabledSlots(raw?.enabledSlots, defaults.enabledSlots),
    plannedIds: Array.isArray(raw?.plannedIds) ? raw.plannedIds : [],
    weekGrid: Array.isArray(raw?.weekGrid) ? raw.weekGrid : [],
    lockedIndices: Array.isArray(raw?.lockedIndices)
      ? raw.lockedIndices.filter((i) => typeof i === 'number' && i >= 0 && i < 7)
      : [],
    checkedGroceries:
      raw?.checkedGroceries && typeof raw.checkedGroceries === 'object'
        ? raw.checkedGroceries
        : {},
    hidePantryStaples:
      typeof raw?.hidePantryStaples === 'boolean'
        ? raw.hidePantryStaples
        : defaults.hidePantryStaples,
    customItems: Array.isArray(raw?.customItems) ? raw.customItems : [],
    prepChecked:
      raw?.prepChecked && typeof raw.prepChecked === 'object'
        ? raw.prepChecked
        : {},
    stepsChecked:
      raw?.stepsChecked && typeof raw.stepsChecked === 'object'
        ? raw.stepsChecked
        : {},
    selectedCookRecipeId:
      typeof raw?.selectedCookRecipeId === 'string'
        ? raw.selectedCookRecipeId
        : null,
    batchDoses: sanitizeBatchDoses(raw?.batchDoses),
  };
}

export function getDefaultPersistedState(): PersistedState {
  return {
    activeWeek: 'current',
    weeks: {},
    triedFoods: {},
    customFirstFoods: [],
    favoriteIds: [],
    blockedIds: [],
    customRecipes: [],
  };
}

export function parsePersistedState(raw: string | null): PersistedState {
  try {
    if (!raw) return getDefaultPersistedState();
    const parsed = JSON.parse(raw) as Partial<PersistedState> & LegacyFlatState;
    const activeWeek: WeekSlotKey =
      parsed.activeWeek === 'next' ? 'next' : 'current';

    const weeks: Record<string, WeekPlanState> = {};

    if (parsed.weeks && typeof parsed.weeks === 'object') {
      for (const [key, entry] of Object.entries(parsed.weeks)) {
        if (!key || !entry || typeof entry !== 'object') continue;
        weeks[key] = sanitizeWeekPlanState(key, entry);
      }
    } else if (
      typeof parsed.weekId === 'string' ||
      parsed.household ||
      Array.isArray(parsed.plannedIds) ||
      Array.isArray(parsed.weekGrid)
    ) {
      // Seamless migration from single-week v1 localStorage format
      const legacyKey =
        typeof parsed.weekId === 'string' && parsed.weekId
          ? parsed.weekId
          : '__legacy__';
      weeks[legacyKey] = sanitizeWeekPlanState(legacyKey, {
        weekId: legacyKey,
        household: sanitizeHousehold(parsed.household),
        enabledSlots: sanitizeEnabledSlots(parsed.enabledSlots),
        plannedIds: parsed.plannedIds,
        weekGrid: parsed.weekGrid,
        lockedIndices: parsed.lockedIndices,
        checkedGroceries: parsed.checkedGroceries,
        hidePantryStaples: parsed.hidePantryStaples,
        customItems: parsed.customItems,
        prepChecked: parsed.prepChecked,
        stepsChecked: parsed.stepsChecked,
        selectedCookRecipeId: null,
      });
    }

    return {
      activeWeek,
      weeks,
      triedFoods:
        parsed.triedFoods && typeof parsed.triedFoods === 'object'
          ? parsed.triedFoods
          : {},
      customFirstFoods: Array.isArray(parsed.customFirstFoods)
        ? parsed.customFirstFoods
        : [],
      favoriteIds: Array.isArray(parsed.favoriteIds) ? parsed.favoriteIds : [],
      blockedIds: Array.isArray(parsed.blockedIds) ? parsed.blockedIds : [],
      customRecipes: Array.isArray(parsed.customRecipes) ? parsed.customRecipes : [],
    };
  } catch {
    return getDefaultPersistedState();
  }
}

interface BrowserStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getBrowserStorage(): BrowserStorageLike | null {
  const g = globalThis as { localStorage?: BrowserStorageLike };
  return g.localStorage ?? null;
}

export function loadPersistedState(): PersistedState {
  try {
    const storage = getBrowserStorage();
    return parsePersistedState(storage ? storage.getItem(STORAGE_KEY) : null);
  } catch {
    return getDefaultPersistedState();
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    const storage = getBrowserStorage();
    storage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / private mode storage errors
  }
}
