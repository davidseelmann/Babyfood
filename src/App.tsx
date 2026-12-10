import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCw, X } from 'lucide-react';
import { BottomNav, type TabKey } from './components/BottomNav';
import { CookView } from './components/CookView';
import { FirstFoodsView } from './components/FirstFoodsView';
import { HouseholdBar } from './components/HouseholdBar';
import { MealPickerModal } from './components/MealPickerModal';
import { PlanView } from './components/PlanView';
import { PreferencesModal } from './components/PreferencesModal';
import { ShareModal } from './components/ShareModal';
import { ShopView } from './components/ShopView';
import { useMealPlanner } from './hooks/useMealPlanner';
import { buildShareUrl } from './lib/shareSync';
import type { MealSlotType } from './types/recipe';

export function App() {
  const {
    loading,
    error,
    syncNotice,
    dismissSyncNotice,
    weekData,
    allRecipes,
    state,
    activeWeekKey,
    activeWeekId,
    currentWeekId,
    nextWeekId,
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
    setRecipeBatchDoses,
    getUntriedFoodsInRecipe,
    toggleFirstFood,
    incrementFoodExposure,
    markRecipeFoodsTried,
    setFirstFoodReaction,
    addCustomFirstFood,
    removeCustomFirstFood,
  } = useMealPlanner();

  const [activeTab, setActiveTab] = useState<TabKey>('plan');
  const [householdSheetOpen, setHouseholdSheetOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<{
    dayIndex: number;
    slot: MealSlotType;
  } | null>(null);

  useEffect(() => {
    setPickerTarget(null);
  }, [activeWeekId]);

  const activeCookRecipe = useMemo(() => {
    const selectedId = activeWeekState.selectedCookRecipeId;
    if (selectedId) {
      const found =
        plannedRecipes.find((r) => r.id === selectedId) ??
        recipeMap.get(selectedId);
      if (found) return found;
    }
    const unblockedFallback = allRecipes.find(
      (r) => !state.blockedIds.includes(r.id),
    );
    return (
      plannedRecipes[0] ??
      activeSlotRecipes[0] ??
      unblockedFallback ??
      allRecipes[0] ??
      null
    );
  }, [
    activeWeekState.selectedCookRecipeId,
    plannedRecipes,
    activeSlotRecipes,
    recipeMap,
    allRecipes,
    state.blockedIds,
  ]);

  const remainingShopCount = useMemo(() => {
    const visibleItems = activeWeekState.hidePantryStaples
      ? groceryItems.filter((i) => !i.is_pantry_staple)
      : groceryItems;
    const uncheckedRecipe = visibleItems.filter(
      (i) => !activeWeekState.checkedGroceries[i.key],
    ).length;
    const uncheckedCustom = activeWeekState.customItems.filter(
      (c) => !c.checked,
    ).length;
    return uncheckedRecipe + uncheckedCustom;
  }, [
    groceryItems,
    activeWeekState.hidePantryStaples,
    activeWeekState.checkedGroceries,
    activeWeekState.customItems,
  ]);

  const shareUrl = useMemo(() => {
    if (!shareModalOpen || !weekData || typeof window === 'undefined') return '';
    return buildShareUrl(window.location.href, {
      weekId: activeWeekId,
      household: activeWeekState.household,
      enabledSlots: activeWeekState.enabledSlots,
      weekGrid: activeWeekState.weekGrid,
      plannedIds: activeWeekState.plannedIds,
      customItems: activeWeekState.customItems,
      groceryItems,
      checkedGroceries: activeWeekState.checkedGroceries,
      batchDoses: activeWeekState.batchDoses,
    });
  }, [
    shareModalOpen,
    weekData,
    activeWeekId,
    activeWeekState.household,
    activeWeekState.enabledSlots,
    activeWeekState.weekGrid,
    activeWeekState.plannedIds,
    activeWeekState.customItems,
    groceryItems,
    activeWeekState.checkedGroceries,
    activeWeekState.batchDoses,
  ]);

  const handleOpenCook = (recipeId: string) => {
    selectCookRecipe(recipeId);
    setActiveTab('cook');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleSelectTab = (tab: TabKey) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-canvas px-6 text-center">
        <p className="font-display text-2xl font-bold text-ink">MesaPequena</p>
        <div className="mt-4 h-1 w-28 overflow-hidden rounded-full bg-hairline">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-accent" />
        </div>
        <p className="mt-3 text-[13px] font-medium text-ink-secondary">
          A preparar a ementa da semana…
        </p>
      </div>
    );
  }

  if (error || !weekData) {
    const rawError = error ?? 'Ficheiro de ementa em falta';
    const friendlyError =
      /failed to fetch|networkerror|load failed|http \d+/i.test(rawError)
        ? 'Verifique a ligação à internet e tente novamente.'
        : rawError;

    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-canvas px-6 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-signal-danger">
          Ligação indisponível
        </p>
        <h1 className="font-display mt-2 max-w-xs text-2xl font-bold leading-tight text-ink">
          Não foi possível carregar a ementa
        </h1>
        <p className="mt-2 max-w-xs text-[15px] text-ink-secondary">
          {friendlyError}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent px-6 text-[15px] font-bold text-white transition-colors hover:bg-accent-hover active:scale-[0.98]"
        >
          <RotateCw className="h-4 w-4" />
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink">
      <HouseholdBar
        household={activeWeekState.household}
        activeWeek={activeWeekKey}
        currentWeekId={currentWeekId}
        nextWeekId={nextWeekId}
        hideHeader={activeTab === 'cook'}
        sheetOpen={householdSheetOpen}
        onSheetOpenChange={setHouseholdSheetOpen}
        onSetAdults={setAdults}
        onToggleBracket={toggleBracket}
        onToggleAllergen={toggleAllergen}
      />

      {syncNotice && (
        <div
          data-testid="sync-notice-banner"
          className="border-b border-signal-ok/25 bg-signal-ok-soft"
        >
          <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-4 py-1.5 text-[13px] font-semibold text-signal-ok">
            <span className="flex items-center gap-2 py-1">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {syncNotice}
            </span>
            <button
              type="button"
              onClick={dismissSyncNotice}
              aria-label="Fechar aviso de sincronização"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-signal-ok hover:bg-white/60"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main>
        {activeTab === 'plan' && (
          <PlanView
            activeWeek={activeWeekKey}
            activeWeekId={activeWeekId}
            currentWeekId={currentWeekId}
            nextWeekId={nextWeekId}
            weekGrid={activeWeekState.weekGrid}
            enabledSlots={activeWeekState.enabledSlots}
            recipeMap={recipeMap}
            weeklyBreakfasts={weeklyBreakfasts}
            weeklyLunches={weeklyLunches}
            weeklySnacks={weeklySnacks}
            lockedIndices={activeWeekState.lockedIndices}
            favoriteIds={state.favoriteIds}
            blockedIds={state.blockedIds}
            activeBrackets={activeWeekState.household.activeBrackets}
            excludedAllergens={activeWeekState.household.excludedAllergens}
            getUntriedFoodsInRecipe={getUntriedFoodsInRecipe}
            onSelectWeek={setActiveWeek}
            onOpenCook={handleOpenCook}
            onToggleLock={toggleLock}
            onSwapMeal={swapMeal}
            onShuffleUnlocked={shuffleUnlocked}
            onReSimulateSlot={reSimulateSlot}
            onReSimulateWeek={reSimulateWeek}
            onClearSlot={clearSlot}
            onAddRandomSlot={addRandomSlotMeal}
            onOpenPicker={(dayIndex, slot) => setPickerTarget({ dayIndex, slot })}
            onToggleBlocked={toggleBlocked}
            onToggleSlotEnabled={toggleSlotEnabled}
            onOpenShare={() => setShareModalOpen(true)}
            onOpenPreferences={() => setPreferencesModalOpen(true)}
          />
        )}

        {activeTab === 'shop' && (
          <ShopView
            activeWeek={activeWeekKey}
            activeWeekId={activeWeekId}
            currentWeekId={currentWeekId}
            nextWeekId={nextWeekId}
            items={groceryItems}
            checkedGroceries={activeWeekState.checkedGroceries}
            hidePantryStaples={activeWeekState.hidePantryStaples}
            customItems={activeWeekState.customItems}
            onSelectWeek={setActiveWeek}
            onToggleItem={toggleGroceryItem}
            onClearChecked={clearCheckedGroceries}
            onSetHidePantry={setHidePantryStaples}
            onAddCustomItem={addCustomItem}
            onToggleCustomItem={toggleCustomItem}
            onRemoveCustomItem={removeCustomItem}
            onOpenShare={() => setShareModalOpen(true)}
          />
        )}

        {activeTab === 'cook' && activeCookRecipe && (
          <CookView
            activeWeek={activeWeekKey}
            activeWeekId={activeWeekId}
            recipe={activeCookRecipe}
            plannedRecipes={plannedRecipes}
            household={activeWeekState.household}
            prepChecked={activeWeekState.prepChecked[activeCookRecipe.id] ?? {}}
            stepsChecked={activeWeekState.stepsChecked[activeCookRecipe.id] ?? {}}
            untriedFoods={getUntriedFoodsInRecipe(activeCookRecipe)}
            isFavorite={state.favoriteIds.includes(activeCookRecipe.id)}
            savedBatchDoses={activeWeekState.batchDoses[activeCookRecipe.id]}
            onSetBatchDoses={(doses) =>
              setRecipeBatchDoses(activeCookRecipe.id, doses)
            }
            onToggleFavorite={toggleFavorite}
            onSelectRecipe={selectCookRecipe}
            onTogglePrepIngredient={(cid) =>
              togglePrepIngredient(activeCookRecipe.id, cid)
            }
            onToggleCookStep={(stepOrder) =>
              toggleCookStep(activeCookRecipe.id, stepOrder)
            }
            onMarkMealFoodsTried={markRecipeFoodsTried}
            onOpenHousehold={() => setHouseholdSheetOpen(true)}
            onBackToPlan={() => handleSelectTab('plan')}
          />
        )}

        {activeTab === 'intro' && (
          <FirstFoodsView
            plannedRecipes={activeSlotRecipes}
            weekGrid={activeWeekState.weekGrid}
            triedFoods={state.triedFoods}
            customFirstFoods={state.customFirstFoods}
            onToggleFood={toggleFirstFood}
            onIncrementExposure={incrementFoodExposure}
            onSetReaction={setFirstFoodReaction}
            onAddCustomFood={addCustomFirstFood}
            onRemoveCustomFood={removeCustomFirstFood}
            onOpenCook={handleOpenCook}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        remainingShopCount={remainingShopCount}
      />

      {pickerTarget && (
        <MealPickerModal
          dayIndex={pickerTarget.dayIndex}
          slot={pickerTarget.slot}
          recipes={getPickerOptionsForSlot(pickerTarget.slot)}
          favoriteIds={state.favoriteIds}
          excludedAllergens={activeWeekState.household.excludedAllergens}
          currentRecipeId={
            activeWeekState.weekGrid[pickerTarget.dayIndex]?.[pickerTarget.slot]
          }
          onSelectRecipe={(recipeId) => {
            assignSlotMeal(pickerTarget.dayIndex, pickerTarget.slot, recipeId);
            setPickerTarget(null);
          }}
          onToggleFavorite={toggleFavorite}
          onToggleBlocked={toggleBlocked}
          onAddCustomRecipe={addCustomRecipe}
          onClose={() => setPickerTarget(null)}
        />
      )}

      {preferencesModalOpen && (
        <PreferencesModal
          allRecipes={allRecipes}
          recipeMap={recipeMap}
          favoriteIds={state.favoriteIds}
          blockedIds={state.blockedIds}
          onToggleFavorite={toggleFavorite}
          onToggleBlocked={toggleBlocked}
          onOpenCook={handleOpenCook}
          onClose={() => setPreferencesModalOpen(false)}
        />
      )}

      {shareModalOpen && shareUrl && (
        <ShareModal
          shareUrl={shareUrl}
          activeWeek={activeWeekKey}
          activeWeekId={activeWeekId}
          onClose={() => setShareModalOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
