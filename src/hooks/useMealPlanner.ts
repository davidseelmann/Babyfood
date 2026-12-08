import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FIRST_FOODS_CATALOG,
  getRecipeMatchingFirstFoods,
} from '../lib/firstFoods';
import { formatIsoWeekRangePt } from '../lib/formatters';
import { aggregateGroceries } from '../lib/groceryAggregator';
import {
  scoreDiversityPenalty,
  selectDiverseSlotIds,
  type WeekPlanEntry,
} from '../lib/mealDiversity';
import { scorePerishabilityDayFit } from '../lib/perishability';
import {
  createCustomRecipeFromInput,
  scoreRecipeAlignment,
} from '../lib/preferences';
import { getSeasonForWeek, scoreSeasonality } from '../lib/seasonality';
import { decodeCheckedBitmask, decodeShareHash } from '../lib/shareSync';
import {
  getDefaultWeekPlanState,
  loadPersistedState,
  resolveAssetUrl,
  savePersistedState,
  type PersistedState,
} from '../lib/storage';
import {
  buildInitialWeekGrid,
  extractPlannedRecipesForSlot,
  getRecipesBySlot,
  getTwoWeekWindow,
  reconcileTwoWeeksState,
  type TwoWeekWindow,
} from '../lib/weeks';
import type {
  Aisle,
  Allergen,
  BracketKey,
  DayPlan,
  FirstFoodCategory,
  FirstFoodItem,
  MealSlotType,
  Recipe,
  TriedFoodReaction,
  WeekData,
  WeekPlanState,
  WeekSlotKey,
} from '../types/recipe';

function collectWeekEntries(
  weekGrid: DayPlan[],
  plannedIds: string[],
  recipeMap: Map<string, Recipe>,
  exclude?: { dayIndex: number; slot: MealSlotType },
): WeekPlanEntry[] {
  const entries: WeekPlanEntry[] = [];
  const slots: MealSlotType[] = ['dinner', 'lunch', 'breakfast', 'snack'];
  weekGrid.forEach((day, dayIndex) => {
    for (const slot of slots) {
      if (exclude && exclude.dayIndex === dayIndex && exclude.slot === slot) {
        continue;
      }
      const id =
        slot === 'dinner' ? (plannedIds[dayIndex] ?? day.dinner) : day[slot];
      if (!id) continue;
      const recipe = recipeMap.get(id);
      if (recipe) {
        entries.push({ recipe, slot, dayIndex });
      }
    }
  });
  return entries;
}

export function useMealPlanner() {
  const [weekWindow, setWeekWindow] = useState<TwoWeekWindow>(() =>
    getTwoWeekWindow(),
  );
  const [weekData, setWeekData] = useState<WeekData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [state, setState] = useState<PersistedState>(() => loadPersistedState());

  useEffect(() => {
    savePersistedState(state);
  }, [state]);

  // Keep the rolling 2-week window live whenever the calendar week advances
  useEffect(() => {
    const checkRollover = () => {
      const live = getTwoWeekWindow();
      setWeekWindow((prev) => {
        if (
          prev.currentWeekId === live.currentWeekId &&
          prev.nextWeekId === live.nextWeekId
        ) {
          return prev;
        }
        return live;
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkRollover();
      }
    };

    window.addEventListener('focus', checkRollover);
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(checkRollover, 60 * 60 * 1000);

    return () => {
      window.removeEventListener('focus', checkRollover);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, []);

  // Reconcile both weeks if weekWindow rolls over after initial load
  useEffect(() => {
    if (!weekData) return;
    setState((prev) => {
      if (
        prev.weeks[weekWindow.currentWeekId] &&
        prev.weeks[weekWindow.nextWeekId] &&
        Object.keys(prev.weeks).length === 2
      ) {
        return prev;
      }
      return reconcileTwoWeeksState(prev, weekData, weekWindow);
    });
  }, [weekData, weekWindow]);

  useEffect(() => {
    let cancelled = false;
    async function fetchWeek() {
      try {
        const res = await fetch(resolveAssetUrl('data/week-current.json'));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as WeekData;
        if (cancelled) return;

        const liveWindow = getTwoWeekWindow();
        setWeekWindow(liveWindow);
        setWeekData(data);

        const shared =
          typeof window !== 'undefined'
            ? decodeShareHash(window.location.hash)
            : null;

        setState((prev) => {
          const reconciled = reconcileTwoWeeksState(prev, data, liveWindow);
          const validIds = new Set([
            ...data.recipes.map((r) => r.id),
            ...reconciled.customRecipes.map((r) => r.id),
          ]);

          // Hydrate ONLY the shared week (either current or next) without touching the other week
          const matchedWeekKey: WeekSlotKey | null =
            shared?.w === liveWindow.currentWeekId
              ? 'current'
              : shared?.w === liveWindow.nextWeekId
                ? 'next'
                : null;

          if (shared && matchedWeekKey) {
            const targetWeekId =
              matchedWeekKey === 'next'
                ? liveWindow.nextWeekId
                : liveWindow.currentWeekId;
            const localMap = new Map(
              [...data.recipes, ...reconciled.customRecipes].map((r) => [
                r.id,
                r,
              ]),
            );
            const sharedPlanned = shared.p.filter(
              (id) => id === '' || validIds.has(id),
            );
            const fallbackGrid =
              reconciled.weeks[targetWeekId]?.weekGrid ??
              buildInitialWeekGrid(data);
            const nextGrid =
              shared.g.length === 7
                ? shared.g.map((day, idx) => ({
                    breakfast:
                      day.breakfast === '' || validIds.has(day.breakfast)
                        ? day.breakfast
                        : (fallbackGrid[idx]?.breakfast ?? ''),
                    lunch:
                      day.lunch === '' || validIds.has(day.lunch)
                        ? day.lunch
                        : (fallbackGrid[idx]?.lunch ?? ''),
                    snack:
                      day.snack === '' || validIds.has(day.snack)
                        ? day.snack
                        : (fallbackGrid[idx]?.snack ?? ''),
                    dinner:
                      day.dinner === '' || validIds.has(day.dinner)
                        ? day.dinner
                        : (fallbackGrid[idx]?.dinner ?? ''),
                  }))
                : fallbackGrid;
            const nextPlanned =
              sharedPlanned.length === 7
                ? sharedPlanned
                : nextGrid.map((d) => d.dinner);

            // Recompute active recipes in enabled slots to decode checked grocery bitmask
            const activeRecipes: Recipe[] = [];
            nextGrid.forEach((day, idx) => {
              if (shared.s.dinner) {
                const d = localMap.get(nextPlanned[idx] ?? day.dinner);
                if (d) activeRecipes.push(d);
              }
              if (shared.s.breakfast) {
                const b = localMap.get(day.breakfast);
                if (b) activeRecipes.push(b);
              }
              if (shared.s.lunch) {
                const l = localMap.get(day.lunch);
                if (l) activeRecipes.push(l);
              }
              if (shared.s.snack) {
                const s = localMap.get(day.snack);
                if (s) activeRecipes.push(s);
              }
            });
            const sharedGroceryItems = aggregateGroceries(
              activeRecipes,
              shared.h,
            );
            const checkedMap = decodeCheckedBitmask(
              shared.k,
              sharedGroceryItems,
            );

            const existingWeek =
              reconciled.weeks[targetWeekId] ??
              getDefaultWeekPlanState(targetWeekId, shared.h);

            return {
              ...reconciled,
              activeWeek: matchedWeekKey,
              weeks: {
                ...reconciled.weeks,
                [targetWeekId]: {
                  ...existingWeek,
                  weekId: targetWeekId,
                  household: shared.h,
                  enabledSlots: shared.s,
                  weekGrid: nextGrid,
                  plannedIds: nextPlanned,
                  customItems: shared.c,
                  checkedGroceries: checkedMap,
                  lockedIndices: [],
                  selectedCookRecipeId: nextPlanned.find(Boolean) ?? null,
                },
              },
            };
          }

          return reconciled;
        });

        if (shared) {
          if (shared.w === liveWindow.currentWeekId) {
            const range = formatIsoWeekRangePt(liveWindow.currentWeekId);
            setSyncNotice(
              `Ementa e lista de compras de esta semana sincronizadas (${range})`,
            );
          } else if (shared.w === liveWindow.nextWeekId) {
            const range = formatIsoWeekRangePt(liveWindow.nextWeekId);
            setSyncNotice(
              `Ementa e lista de compras da próxima semana sincronizadas (${range})`,
            );
          } else {
            const sharedRange = formatIsoWeekRangePt(shared.w) || shared.w;
            const currentRange = formatIsoWeekRangePt(liveWindow.currentWeekId);
            setSyncNotice(
              `O link partilhado era de ${sharedRange}; carregada a semana atual (${currentRange})`,
            );
          }
          window.history.replaceState(
            null,
            '',
            `${window.location.pathname}${window.location.search}`,
          );
        }

        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Erro ao carregar a ementa semanal',
          );
          setLoading(false);
        }
      }
    }
    fetchWeek();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeWeekKey: WeekSlotKey = state.activeWeek;
  const activeWeekId =
    activeWeekKey === 'next'
      ? weekWindow.nextWeekId
      : weekWindow.currentWeekId;
  const activeSeason = useMemo(
    () => getSeasonForWeek(activeWeekId),
    [activeWeekId],
  );

  const activeWeekState: WeekPlanState = useMemo(() => {
    return (
      state.weeks[activeWeekId] ?? getDefaultWeekPlanState(activeWeekId)
    );
  }, [state.weeks, activeWeekId]);

  const updateActiveWeek = useCallback(
    (updater: (week: WeekPlanState, prev: PersistedState) => WeekPlanState) => {
      setState((prev) => {
        const targetWeekId =
          prev.activeWeek === 'next'
            ? weekWindow.nextWeekId
            : weekWindow.currentWeekId;
        const current =
          prev.weeks[targetWeekId] ?? getDefaultWeekPlanState(targetWeekId);
        const updated = updater(current, prev);
        if (updated === current) return prev;
        return {
          ...prev,
          weeks: {
            ...prev.weeks,
            [targetWeekId]: updated,
          },
        };
      });
    },
    [weekWindow.currentWeekId, weekWindow.nextWeekId],
  );

  const setActiveWeek = useCallback((week: WeekSlotKey) => {
    setState((prev) => {
      if (prev.activeWeek === week) return prev;
      return { ...prev, activeWeek: week };
    });
  }, []);

  const selectCookRecipe = useCallback(
    (recipeId: string | null) => {
      updateActiveWeek((week) =>
        week.selectedCookRecipeId === recipeId
          ? week
          : { ...week, selectedCookRecipeId: recipeId },
      );
    },
    [updateActiveWeek],
  );

  const allRecipes = useMemo(() => {
    return [...state.customRecipes, ...(weekData?.recipes ?? [])];
  }, [state.customRecipes, weekData]);

  const recipeMap = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of allRecipes) {
      map.set(r.id, r);
    }
    return map;
  }, [allRecipes]);

  const weeklyBreakfasts = useMemo(() => {
    return extractPlannedRecipesForSlot(
      activeWeekState.weekGrid,
      recipeMap,
      'breakfast',
    );
  }, [activeWeekState.weekGrid, recipeMap]);

  const weeklyLunches = useMemo(() => {
    return extractPlannedRecipesForSlot(
      activeWeekState.weekGrid,
      recipeMap,
      'lunch',
    );
  }, [activeWeekState.weekGrid, recipeMap]);

  const weeklySnacks = useMemo(() => {
    return extractPlannedRecipesForSlot(
      activeWeekState.weekGrid,
      recipeMap,
      'snack',
    );
  }, [activeWeekState.weekGrid, recipeMap]);

  const plannedRecipes = useMemo(() => {
    return activeWeekState.plannedIds
      .map((id) => recipeMap.get(id))
      .filter((r): r is Recipe => Boolean(r));
  }, [activeWeekState.plannedIds, recipeMap]);

  // Aggregate groceries strictly across currently enabled slots of the active week
  const activeSlotRecipes = useMemo(() => {
    const list: Recipe[] = [];
    const grid = activeWeekState.weekGrid;
    const enabled = activeWeekState.enabledSlots;

    if (grid.length === 7) {
      grid.forEach((day, idx) => {
        if (enabled.dinner) {
          const d = recipeMap.get(activeWeekState.plannedIds[idx] ?? day.dinner);
          if (d) list.push(d);
        }
        if (enabled.breakfast) {
          const b = recipeMap.get(day.breakfast);
          if (b) list.push(b);
        }
        if (enabled.lunch) {
          const l = recipeMap.get(day.lunch);
          if (l) list.push(l);
        }
        if (enabled.snack) {
          const s = recipeMap.get(day.snack);
          if (s) list.push(s);
        }
      });
    } else if (enabled.dinner) {
      list.push(...plannedRecipes);
    }

    return list;
  }, [
    activeWeekState.weekGrid,
    activeWeekState.enabledSlots,
    activeWeekState.plannedIds,
    recipeMap,
    plannedRecipes,
  ]);

  const groceryItems = useMemo(() => {
    return aggregateGroceries(activeSlotRecipes, activeWeekState.household);
  }, [activeSlotRecipes, activeWeekState.household]);

  const isRecipeSafeForHousehold = useCallback(
    (recipe: Recipe, excludedAllergens: Allergen[]) => {
      if (excludedAllergens.length === 0) return true;
      return !recipe.allergens.some((a) => excludedAllergens.includes(a));
    },
    [],
  );

  const isRecipeSafe = useCallback(
    (recipe: Recipe) =>
      isRecipeSafeForHousehold(
        recipe,
        activeWeekState.household.excludedAllergens,
      ),
    [isRecipeSafeForHousehold, activeWeekState.household.excludedAllergens],
  );

  const setAdults = useCallback(
    (adults: number) => {
      const clamped = Math.max(1, Math.min(4, adults));
      updateActiveWeek((week) => ({
        ...week,
        household: { ...week.household, adults: clamped },
      }));
    },
    [updateActiveWeek],
  );

  const toggleBracket = useCallback(
    (bracket: BracketKey) => {
      updateActiveWeek((week) => {
        const exists = week.household.activeBrackets.includes(bracket);
        const next = exists
          ? week.household.activeBrackets.filter((b) => b !== bracket)
          : [...week.household.activeBrackets, bracket];
        return {
          ...week,
          household: { ...week.household, activeBrackets: next },
        };
      });
    },
    [updateActiveWeek],
  );

  const toggleAllergen = useCallback(
    (allergen: Allergen) => {
      updateActiveWeek((week) => {
        const exists = week.household.excludedAllergens.includes(allergen);
        const next = exists
          ? week.household.excludedAllergens.filter((a) => a !== allergen)
          : [...week.household.excludedAllergens, allergen];
        return {
          ...week,
          household: { ...week.household, excludedAllergens: next },
        };
      });
    },
    [updateActiveWeek],
  );

  const toggleSlotEnabled = useCallback(
    (slot: MealSlotType) => {
      updateActiveWeek((week) => {
        const nextSlots = {
          ...week.enabledSlots,
          [slot]: !week.enabledSlots[slot],
        };
        // Keep at least one slot enabled so the plan is never blank
        if (
          !nextSlots.breakfast &&
          !nextSlots.lunch &&
          !nextSlots.snack &&
          !nextSlots.dinner
        ) {
          return week;
        }
        return {
          ...week,
          enabledSlots: nextSlots,
        };
      });
    },
    [updateActiveWeek],
  );

  const toggleLock = useCallback(
    (dayIndex: number) => {
      updateActiveWeek((week) => {
        const exists = week.lockedIndices.includes(dayIndex);
        const next = exists
          ? week.lockedIndices.filter((i) => i !== dayIndex)
          : [...week.lockedIndices, dayIndex];
        return { ...week, lockedIndices: next };
      });
    },
    [updateActiveWeek],
  );

  const getSlotPool = useCallback(
    (slot: MealSlotType): Recipe[] => {
      const customFor = (s: MealSlotType) =>
        state.customRecipes.filter((r) => r.meal_slot === s);

      if (!weekData) {
        return slot === 'breakfast' || slot === 'snack'
          ? [...customFor('breakfast'), ...customFor('snack')]
          : [...customFor('dinner'), ...customFor('lunch')];
      }
      if (slot === 'breakfast' || slot === 'snack') {
        return [
          ...customFor('breakfast'),
          ...customFor('snack'),
          ...getRecipesBySlot(weekData, 'breakfast'),
          ...getRecipesBySlot(weekData, 'snack'),
        ];
      }
      return [
        ...customFor('dinner'),
        ...customFor('lunch'),
        ...getRecipesBySlot(weekData, 'dinner'),
        ...getRecipesBySlot(weekData, 'lunch'),
      ];
    },
    [weekData, state.customRecipes],
  );

  const getPickerOptionsForSlot = useCallback(
    (slot: MealSlotType): Recipe[] => {
      const pool = getSlotPool(slot);
      const blockedSet = new Set(state.blockedIds);

      return pool
        .filter((r) => !blockedSet.has(r.id))
        .sort((a, b) => {
          const scoreB =
            scoreRecipeAlignment(
              b,
              state.favoriteIds,
              state.blockedIds,
              recipeMap,
            ) +
            scoreSeasonality(b, activeSeason) * 0.5;
          const scoreA =
            scoreRecipeAlignment(
              a,
              state.favoriteIds,
              state.blockedIds,
              recipeMap,
            ) +
            scoreSeasonality(a, activeSeason) * 0.5;
          const alignDiff = scoreB - scoreA;
          if (alignDiff !== 0) return alignDiff;
          const safeDiff = Number(isRecipeSafe(b)) - Number(isRecipeSafe(a));
          if (safeDiff !== 0) return safeDiff;
          return a.title.localeCompare(b.title);
        });
    },
    [
      getSlotPool,
      state.blockedIds,
      state.favoriteIds,
      recipeMap,
      isRecipeSafe,
      activeSeason,
    ],
  );

  const clearSlot = useCallback(
    (dayIndex: number, slot: MealSlotType) => {
      updateActiveWeek((week) => {
        if (week.lockedIndices.includes(dayIndex)) return week;
        const nextGrid = week.weekGrid.map((day, idx) =>
          idx === dayIndex ? { ...day, [slot]: '' } : day,
        );
        const nextPlanned =
          slot === 'dinner'
            ? week.plannedIds.map((id, idx) => (idx === dayIndex ? '' : id))
            : week.plannedIds;
        return { ...week, weekGrid: nextGrid, plannedIds: nextPlanned };
      });
    },
    [updateActiveWeek],
  );

  const assignSlotMeal = useCallback(
    (dayIndex: number, slot: MealSlotType, recipeId: string) => {
      updateActiveWeek((week) => {
        if (week.lockedIndices.includes(dayIndex)) return week;
        const nextGrid = week.weekGrid.map((day, idx) =>
          idx === dayIndex ? { ...day, [slot]: recipeId } : day,
        );
        const nextPlanned =
          slot === 'dinner'
            ? week.plannedIds.map((id, idx) =>
                idx === dayIndex ? recipeId : id,
              )
            : week.plannedIds;
        return { ...week, weekGrid: nextGrid, plannedIds: nextPlanned };
      });
    },
    [updateActiveWeek],
  );

  const addRandomSlotMeal = useCallback(
    (dayIndex: number, slot: MealSlotType) => {
      if (!weekData) return;
      updateActiveWeek((week, prev) => {
        if (week.lockedIndices.includes(dayIndex)) return week;
        const pool = getSlotPool(slot);
        const blockedSet = new Set(prev.blockedIds);
        const nonBlocked = pool.filter(
          (r) =>
            !blockedSet.has(r.id) &&
            isRecipeSafeForHousehold(r, week.household.excludedAllergens),
        );
        const fallback = pool.filter((r) => !blockedSet.has(r.id));
        const finalPool = nonBlocked.length > 0 ? nonBlocked : fallback;
        if (finalPool.length === 0) return week;

        const existingEntries = collectWeekEntries(
          week.weekGrid,
          week.plannedIds,
          recipeMap,
          { dayIndex, slot },
        );

        const scored = finalPool
          .map((r) => ({
            recipe: r,
            score:
              scoreRecipeAlignment(
                r,
                prev.favoriteIds,
                prev.blockedIds,
                recipeMap,
              ) +
              scoreDiversityPenalty(r, existingEntries, slot, dayIndex) +
              scoreSeasonality(r, activeSeason) +
              scorePerishabilityDayFit(r, dayIndex),
          }))
          .sort((a, b) => b.score - a.score);

        // Sample among top diverse tier so random clicks feel fresh without repeating rare ingredients
        const topCutoff = scored[0].score - 4;
        const topTier = scored.filter((item) => item.score >= topCutoff);
        const picked =
          topTier[Math.floor(Math.random() * topTier.length)].recipe;

        const nextGrid = week.weekGrid.map((day, idx) =>
          idx === dayIndex ? { ...day, [slot]: picked.id } : day,
        );
        const nextPlanned =
          slot === 'dinner'
            ? week.plannedIds.map((id, idx) =>
                idx === dayIndex ? picked.id : id,
              )
            : week.plannedIds;
        return { ...week, weekGrid: nextGrid, plannedIds: nextPlanned };
      });
    },
    [
      weekData,
      updateActiveWeek,
      getSlotPool,
      isRecipeSafeForHousehold,
      recipeMap,
      activeSeason,
    ],
  );

  const swapMeal = useCallback(
    (dayIndex: number) => {
      if (!weekData) return;
      updateActiveWeek((week, prev) => {
        if (week.lockedIndices.includes(dayIndex)) return week;
        const currentId = week.plannedIds[dayIndex];
        const inPlan = new Set(week.plannedIds);
        const blockedSet = new Set(prev.blockedIds);
        const dinnerPool = getSlotPool('dinner').filter(
          (r) => !blockedSet.has(r.id),
        );
        const safeBench = dinnerPool.filter(
          (r) =>
            !inPlan.has(r.id) &&
            isRecipeSafeForHousehold(r, week.household.excludedAllergens),
        );
        const anyBench = dinnerPool.filter((r) => !inPlan.has(r.id));
        const existingEntries = collectWeekEntries(
          week.weekGrid,
          week.plannedIds,
          recipeMap,
          { dayIndex, slot: 'dinner' },
        );
        const pool = (safeBench.length > 0 ? safeBench : anyBench).sort(
          (a, b) => {
            const scoreB =
              scoreRecipeAlignment(
                b,
                prev.favoriteIds,
                prev.blockedIds,
                recipeMap,
              ) +
              scoreDiversityPenalty(b, existingEntries, 'dinner', dayIndex) +
              scoreSeasonality(b, activeSeason) +
              scorePerishabilityDayFit(b, dayIndex);
            const scoreA =
              scoreRecipeAlignment(
                a,
                prev.favoriteIds,
                prev.blockedIds,
                recipeMap,
              ) +
              scoreDiversityPenalty(a, existingEntries, 'dinner', dayIndex) +
              scoreSeasonality(a, activeSeason) +
              scorePerishabilityDayFit(a, dayIndex);
            return scoreB - scoreA;
          },
        );

        if (pool.length === 0) return week;

        const candidate = pool.find((r) => r.id !== currentId) ?? pool[0];

        const nextPlanned = [...week.plannedIds];
        nextPlanned[dayIndex] = candidate.id;
        const nextGrid = week.weekGrid.map((d, idx) =>
          idx === dayIndex ? { ...d, dinner: candidate.id } : d,
        );
        return { ...week, plannedIds: nextPlanned, weekGrid: nextGrid };
      });
    },
    [
      weekData,
      updateActiveWeek,
      getSlotPool,
      isRecipeSafeForHousehold,
      recipeMap,
      activeSeason,
    ],
  );

  const shuffleUnlocked = useCallback(() => {
    if (!weekData) return;
    updateActiveWeek((week, prev) => {
      const lockedSet = new Set(week.lockedIndices);
      const blockedSet = new Set(prev.blockedIds);
      const dinnerPool = getSlotPool('dinner').filter(
        (r) => !blockedSet.has(r.id),
      );
      const safePool = dinnerPool.filter((r) =>
        isRecipeSafeForHousehold(r, week.household.excludedAllergens),
      );
      const finalPool = safePool.length > 0 ? safePool : dinnerPool;

      const lockedByDay = new Map<number, Recipe>();
      const otherSlotEntries: WeekPlanEntry[] = [];
      week.weekGrid.forEach((day, idx) => {
        if (lockedSet.has(idx)) {
          const dRecipe = recipeMap.get(week.plannedIds[idx] ?? day.dinner);
          if (dRecipe) lockedByDay.set(idx, dRecipe);
        }
        (['lunch', 'breakfast', 'snack'] as MealSlotType[]).forEach((slot) => {
          const r = day[slot] ? recipeMap.get(day[slot]) : undefined;
          if (r) otherSlotEntries.push({ recipe: r, slot, dayIndex: idx });
        });
      });

      const { ids: nextPlanned } = selectDiverseSlotIds({
        pool: finalPool,
        slot: 'dinner',
        count: 7,
        existingEntries: otherSlotEntries,
        lockedByDay,
        scoreBase: (r) =>
          scoreRecipeAlignment(
            r,
            prev.favoriteIds,
            prev.blockedIds,
            recipeMap,
          ),
        jitter: 4,
        season: activeSeason,
        prioritizePerishablesEarly: true,
      });

      const resolvedPlanned = week.plannedIds.map((oldId, idx) =>
        lockedSet.has(idx)
          ? oldId
          : nextPlanned[idx] || (blockedSet.has(oldId) ? '' : oldId),
      );

      const nextGrid = week.weekGrid.map((d, idx) => ({
        ...d,
        dinner: resolvedPlanned[idx] ?? d.dinner,
      }));

      return { ...week, plannedIds: resolvedPlanned, weekGrid: nextGrid };
    });
  }, [
    weekData,
    updateActiveWeek,
    getSlotPool,
    isRecipeSafeForHousehold,
    recipeMap,
    activeSeason,
  ]);

  const reSimulateSlot = useCallback(
    (dayIndex: number, slot: MealSlotType) => {
      if (!weekData) return;
      updateActiveWeek((week, prev) => {
        // Lock Day protects ALL slots on that day
        if (week.lockedIndices.includes(dayIndex)) return week;

        const pool = getSlotPool(slot);
        if (pool.length === 0) return week;
        const currentId =
          week.weekGrid[dayIndex]?.[slot] ?? week.plannedIds[dayIndex];

        const blockedSet = new Set(prev.blockedIds);
        const eligible = pool.filter(
          (r) =>
            r.id !== currentId &&
            !blockedSet.has(r.id) &&
            isRecipeSafeForHousehold(r, week.household.excludedAllergens),
        );
        const fallback = pool.filter(
          (r) => r.id !== currentId && !blockedSet.has(r.id),
        );
        const candidates = eligible.length > 0 ? eligible : fallback;
        if (candidates.length === 0) return week;

        const existingEntries = collectWeekEntries(
          week.weekGrid,
          week.plannedIds,
          recipeMap,
          { dayIndex, slot },
        );

        const scored = candidates
          .map((r) => ({
            recipe: r,
            score:
              scoreRecipeAlignment(
                r,
                prev.favoriteIds,
                prev.blockedIds,
                recipeMap,
              ) +
              scoreDiversityPenalty(r, existingEntries, slot, dayIndex) +
              scoreSeasonality(r, activeSeason) +
              scorePerishabilityDayFit(r, dayIndex),
          }))
          .sort((a, b) => b.score - a.score);

        // Pick from top diverse options within 3.5 pts of best score so repeated taps explore new dishes
        const topCutoff = scored[0].score - 3.5;
        const topTier = scored.filter((item) => item.score >= topCutoff);
        const picked =
          topTier[Math.floor(Math.random() * topTier.length)].recipe;

        const nextGrid = week.weekGrid.map((day, idx) =>
          idx === dayIndex ? { ...day, [slot]: picked.id } : day,
        );
        const nextPlanned =
          slot === 'dinner'
            ? week.plannedIds.map((id, idx) =>
                idx === dayIndex ? picked.id : id,
              )
            : week.plannedIds;

        return { ...week, weekGrid: nextGrid, plannedIds: nextPlanned };
      });
    },
    [
      weekData,
      updateActiveWeek,
      getSlotPool,
      recipeMap,
      isRecipeSafeForHousehold,
      activeSeason,
    ],
  );

  const reSimulateWeek = useCallback(() => {
    if (!weekData) return;
    updateActiveWeek((week, prev) => {
      const lockedSet = new Set(week.lockedIndices);
      const blockedSet = new Set(prev.blockedIds);

      const getCandidatePool = (slot: MealSlotType): Recipe[] => {
        const pool = getSlotPool(slot);
        const nonBlockedSafe = pool.filter(
          (r) =>
            !blockedSet.has(r.id) &&
            isRecipeSafeForHousehold(r, week.household.excludedAllergens),
        );
        if (nonBlockedSafe.length > 0) return nonBlockedSafe;
        return pool.filter((r) => !blockedSet.has(r.id));
      };

      const scoreBase = (r: Recipe) =>
        scoreRecipeAlignment(r, prev.favoriteIds, prev.blockedIds, recipeMap);

      // Build locked maps across all 4 slots first so locked days anchor ingredient budgets
      const lockedEntries: WeekPlanEntry[] = [];
      const lockedMapBySlot: Record<MealSlotType, Map<number, Recipe>> = {
        dinner: new Map(),
        lunch: new Map(),
        breakfast: new Map(),
        snack: new Map(),
      };

      week.weekGrid.forEach((day, idx) => {
        if (!lockedSet.has(idx)) return;
        (['dinner', 'lunch', 'breakfast', 'snack'] as MealSlotType[]).forEach(
          (slot) => {
            const id =
              slot === 'dinner'
                ? (week.plannedIds[idx] ?? day.dinner)
                : day[slot];
            const recipe = id ? recipeMap.get(id) : undefined;
            if (recipe) {
              lockedMapBySlot[slot].set(idx, recipe);
              lockedEntries.push({ recipe, slot, dayIndex: idx });
            }
          },
        );
      });

      // Plan sequentially (dinner -> lunch -> breakfast -> snack) so rare proteins and sweet_potato stay diverse week-wide
      let accumulated: WeekPlanEntry[] = [];

      const dinnersRes = selectDiverseSlotIds({
        pool: getCandidatePool('dinner'),
        slot: 'dinner',
        count: 7,
        existingEntries: lockedEntries.filter((e) => e.slot !== 'dinner'),
        lockedByDay: lockedMapBySlot.dinner,
        scoreBase,
        jitter: 4,
        season: activeSeason,
        prioritizePerishablesEarly: true,
      });
      accumulated = dinnersRes.entries;

      const lunchesRes = selectDiverseSlotIds({
        pool: getCandidatePool('lunch'),
        slot: 'lunch',
        count: 7,
        existingEntries: accumulated.filter((e) => e.slot !== 'lunch'),
        lockedByDay: lockedMapBySlot.lunch,
        scoreBase,
        jitter: 4,
        season: activeSeason,
        prioritizePerishablesEarly: true,
      });
      accumulated = lunchesRes.entries;

      const breakfastsRes = selectDiverseSlotIds({
        pool: getCandidatePool('breakfast'),
        slot: 'breakfast',
        count: 7,
        existingEntries: accumulated.filter((e) => e.slot !== 'breakfast'),
        lockedByDay: lockedMapBySlot.breakfast,
        scoreBase,
        jitter: 4,
        season: activeSeason,
        prioritizePerishablesEarly: true,
      });
      accumulated = breakfastsRes.entries;

      const snacksRes = selectDiverseSlotIds({
        pool: getCandidatePool('snack'),
        slot: 'snack',
        count: 7,
        existingEntries: accumulated.filter((e) => e.slot !== 'snack'),
        lockedByDay: lockedMapBySlot.snack,
        scoreBase,
        jitter: 4,
        season: activeSeason,
        prioritizePerishablesEarly: true,
      });

      const resolveUnlocked = (nextId: string, oldId: string) =>
        nextId || (blockedSet.has(oldId) ? '' : oldId);

      const nextGrid = week.weekGrid.map((oldDay, idx) => ({
        breakfast: lockedSet.has(idx)
          ? oldDay.breakfast
          : resolveUnlocked(breakfastsRes.ids[idx], oldDay.breakfast),
        lunch: lockedSet.has(idx)
          ? oldDay.lunch
          : resolveUnlocked(lunchesRes.ids[idx], oldDay.lunch),
        snack: lockedSet.has(idx)
          ? oldDay.snack
          : resolveUnlocked(snacksRes.ids[idx], oldDay.snack),
        dinner: lockedSet.has(idx)
          ? week.plannedIds[idx] || oldDay.dinner
          : resolveUnlocked(
              dinnersRes.ids[idx],
              week.plannedIds[idx] || oldDay.dinner,
            ),
      }));

      return {
        ...week,
        weekGrid: nextGrid,
        plannedIds: nextGrid.map((d) => d.dinner),
      };
    });
  }, [
    weekData,
    updateActiveWeek,
    getSlotPool,
    isRecipeSafeForHousehold,
    recipeMap,
    activeSeason,
  ]);

  const toggleFavorite = useCallback((recipeId: string) => {
    setState((prev) => {
      const exists = prev.favoriteIds.includes(recipeId);
      const nextFav = exists
        ? prev.favoriteIds.filter((id) => id !== recipeId)
        : [...prev.favoriteIds, recipeId];
      const nextBlocked = exists
        ? prev.blockedIds
        : prev.blockedIds.filter((id) => id !== recipeId);
      return { ...prev, favoriteIds: nextFav, blockedIds: nextBlocked };
    });
  }, []);

  const toggleBlocked = useCallback((recipeId: string) => {
    setState((prev) => {
      const exists = prev.blockedIds.includes(recipeId);
      const nextBlocked = exists
        ? prev.blockedIds.filter((id) => id !== recipeId)
        : [...prev.blockedIds, recipeId];
      const nextFav = exists
        ? prev.favoriteIds
        : prev.favoriteIds.filter((id) => id !== recipeId);
      return { ...prev, blockedIds: nextBlocked, favoriteIds: nextFav };
    });
  }, []);

  const toggleGroceryItem = useCallback(
    (key: string) => {
      updateActiveWeek((week) => ({
        ...week,
        checkedGroceries: {
          ...week.checkedGroceries,
          [key]: !week.checkedGroceries[key],
        },
      }));
    },
    [updateActiveWeek],
  );

  const clearCheckedGroceries = useCallback(() => {
    updateActiveWeek((week) => ({
      ...week,
      checkedGroceries: {},
      customItems: week.customItems.filter((item) => !item.checked),
    }));
  }, [updateActiveWeek]);

  const setHidePantryStaples = useCallback(
    (hide: boolean) => {
      updateActiveWeek((week) => ({ ...week, hidePantryStaples: hide }));
    },
    [updateActiveWeek],
  );

  const addCustomItem = useCallback(
    (name: string, aisle: Aisle = 'Pantry') => {
      const trimmed = name.trim();
      if (!trimmed) return;
      updateActiveWeek((week) => ({
        ...week,
        customItems: [
          ...week.customItems,
          {
            id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: trimmed,
            aisle,
            checked: false,
          },
        ],
      }));
    },
    [updateActiveWeek],
  );

  const toggleCustomItem = useCallback(
    (id: string) => {
      updateActiveWeek((week) => ({
        ...week,
        customItems: week.customItems.map((item) =>
          item.id === id ? { ...item, checked: !item.checked } : item,
        ),
      }));
    },
    [updateActiveWeek],
  );

  const removeCustomItem = useCallback(
    (id: string) => {
      updateActiveWeek((week) => ({
        ...week,
        customItems: week.customItems.filter((item) => item.id !== id),
      }));
    },
    [updateActiveWeek],
  );

  const togglePrepIngredient = useCallback(
    (recipeId: string, canonicalId: string) => {
      updateActiveWeek((week) => {
        const recipeMapChecked = week.prepChecked[recipeId] ?? {};
        return {
          ...week,
          prepChecked: {
            ...week.prepChecked,
            [recipeId]: {
              ...recipeMapChecked,
              [canonicalId]: !recipeMapChecked[canonicalId],
            },
          },
        };
      });
    },
    [updateActiveWeek],
  );

  const toggleCookStep = useCallback(
    (recipeId: string, stepOrder: number) => {
      updateActiveWeek((week) => {
        const recipeSteps = week.stepsChecked[recipeId] ?? {};
        return {
          ...week,
          stepsChecked: {
            ...week.stepsChecked,
            [recipeId]: {
              ...recipeSteps,
              [stepOrder]: !recipeSteps[stepOrder],
            },
          },
        };
      });
    },
    [updateActiveWeek],
  );

  const getUntriedFoodsInRecipe = useCallback(
    (recipe: Recipe): FirstFoodItem[] => {
      return getRecipeMatchingFirstFoods(recipe).filter(
        (food) => !state.triedFoods[food.id],
      );
    },
    [state.triedFoods],
  );

  const toggleFirstFood = useCallback((foodId: string) => {
    setState((prev) => {
      const next = { ...prev.triedFoods };
      if (next[foodId]) {
        delete next[foodId];
      } else {
        next[foodId] = {
          triedAt: new Date().toISOString().slice(0, 10),
          exposures: 1,
        };
      }
      return { ...prev, triedFoods: next };
    });
  }, []);

  const incrementFoodExposure = useCallback((foodId: string) => {
    setState((prev) => {
      const existing = prev.triedFoods[foodId];
      const currentExp = existing?.exposures ?? 0;
      const nextExp = currentExp >= 3 ? 1 : currentExp + 1;
      return {
        ...prev,
        triedFoods: {
          ...prev.triedFoods,
          [foodId]: {
            triedAt: existing?.triedAt ?? new Date().toISOString().slice(0, 10),
            reaction: existing?.reaction,
            exposures: nextExp,
          },
        },
      };
    });
  }, []);

  const markRecipeFoodsTried = useCallback((recipe: Recipe) => {
    const matches = getRecipeMatchingFirstFoods(recipe);
    if (matches.length === 0) return;

    const today = new Date().toISOString().slice(0, 10);
    setState((prev) => {
      const next = { ...prev.triedFoods };
      for (const food of matches) {
        const existing = next[food.id];
        if (!existing) {
          next[food.id] = { triedAt: today, exposures: 1 };
        } else if (food.allergen && (existing.exposures ?? 1) < 3) {
          next[food.id] = {
            ...existing,
            exposures: (existing.exposures ?? 1) + 1,
          };
        }
      }
      return { ...prev, triedFoods: next };
    });
  }, []);

  const setFirstFoodReaction = useCallback(
    (foodId: string, reaction: TriedFoodReaction) => {
      setState((prev) => {
        const existing = prev.triedFoods[foodId] ?? {
          triedAt: new Date().toISOString().slice(0, 10),
          exposures: 1,
        };
        return {
          ...prev,
          triedFoods: {
            ...prev.triedFoods,
            [foodId]: {
              ...existing,
              reaction: existing.reaction === reaction ? undefined : reaction,
            },
          },
        };
      });
    },
    [],
  );

  const addCustomFirstFood = useCallback(
    (name: string, category: FirstFoodCategory) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const id = `custom_food_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setState((prev) => ({
        ...prev,
        customFirstFoods: [
          ...prev.customFirstFoods,
          { id, name: trimmed, category },
        ],
      }));
    },
    [],
  );

  const removeCustomFirstFood = useCallback((id: string) => {
    setState((prev) => {
      const nextTried = { ...prev.triedFoods };
      delete nextTried[id];
      return {
        ...prev,
        customFirstFoods: prev.customFirstFoods.filter((f) => f.id !== id),
        triedFoods: nextTried,
      };
    });
  }, []);

  const addCustomRecipe = useCallback(
    (input: {
      title: string;
      slot: MealSlotType;
      prepMinutes: number;
      cookMinutes: number;
      ingredientsText: string;
      toddlerNote: string;
    }): Recipe => {
      const created = createCustomRecipeFromInput(input);
      setState((prev) => ({
        ...prev,
        customRecipes: [created, ...prev.customRecipes],
      }));
      return created;
    },
    [],
  );

  const dismissSyncNotice = useCallback(() => {
    setSyncNotice(null);
  }, []);

  const totalCatalogFoodsCount =
    FIRST_FOODS_CATALOG.length + state.customFirstFoods.length;

  return {
    loading,
    error,
    syncNotice,
    dismissSyncNotice,
    weekData,
    allRecipes,
    state,
    activeWeekKey,
    activeWeekId,
    currentWeekId: weekWindow.currentWeekId,
    nextWeekId: weekWindow.nextWeekId,
    activeWeekState,
    setActiveWeek,
    selectCookRecipe,
    plannedRecipes,
    weeklyBreakfasts,
    weeklyLunches,
    weeklySnacks,
    activeSlotRecipes,
    groceryItems,
    recipeMap,
    totalCatalogFoodsCount,
    isRecipeSafe,
    setAdults,
    toggleBracket,
    toggleAllergen,
    toggleSlotEnabled,
    toggleLock,
    swapMeal,
    shuffleUnlocked,
    reSimulateSlot,
    reSimulateWeek,
    clearSlot,
    assignSlotMeal,
    addRandomSlotMeal,
    addCustomRecipe,
    getPickerOptionsForSlot,
    toggleFavorite,
    toggleBlocked,
    toggleGroceryItem,
    clearCheckedGroceries,
    setHidePantryStaples,
    addCustomItem,
    toggleCustomItem,
    removeCustomItem,
    togglePrepIngredient,
    toggleCookStep,
    getUntriedFoodsInRecipe,
    toggleFirstFood,
    incrementFoodExposure,
    markRecipeFoodsTried,
    setFirstFoodReaction,
    addCustomFirstFood,
    removeCustomFirstFood,
  };
}
