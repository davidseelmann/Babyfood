import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Dices,
  LayoutGrid,
  List,
  Plus,
  Share2,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react';
import { BRACKET_META, DAY_LABELS } from '../lib/constants';
import { formatIsoWeekRangePt } from '../lib/formatters';
import { getSeasonForWeek, SEASON_META } from '../lib/seasonality';
import { resolveAssetUrl } from '../lib/storage';
import { MealCard } from './MealCard';
import { WeekGridView } from './WeekGridView';
import { WeekSwitcher } from './WeekSwitcher';
import type {
  Allergen,
  BracketKey,
  DayPlan,
  EnabledSlots,
  FirstFoodItem,
  MealSlotType,
  Recipe,
  WeekSlotKey,
} from '../types/recipe';

interface PlanViewProps {
  activeWeek: WeekSlotKey;
  activeWeekId: string;
  currentWeekId: string;
  nextWeekId: string;
  weekGrid: DayPlan[];
  enabledSlots: EnabledSlots;
  recipeMap: Map<string, Recipe>;
  weeklyBreakfasts: Recipe[];
  weeklyLunches: Recipe[];
  weeklySnacks: Recipe[];
  lockedIndices: number[];
  favoriteIds: string[];
  blockedIds: string[];
  activeBrackets: BracketKey[];
  excludedAllergens: Allergen[];
  getUntriedFoodsInRecipe: (recipe: Recipe) => FirstFoodItem[];
  onSelectWeek: (week: WeekSlotKey) => void;
  onOpenCook: (recipeId: string) => void;
  onToggleLock: (dayIndex: number) => void;
  onSwapMeal: (dayIndex: number) => void;
  onShuffleUnlocked: () => void;
  onReSimulateSlot: (dayIndex: number, slot: MealSlotType) => void;
  onReSimulateWeek: () => void;
  onClearSlot: (dayIndex: number, slot: MealSlotType) => void;
  onAddRandomSlot: (dayIndex: number, slot: MealSlotType) => void;
  onOpenPicker: (dayIndex: number, slot: MealSlotType) => void;
  onToggleBlocked: (recipeId: string) => void;
  onToggleSlotEnabled: (slot: MealSlotType) => void;
  onOpenShare: () => void;
  onOpenPreferences: () => void;
}

const SLOT_OPTIONS: Array<{
  slot: MealSlotType;
  label: string;
}> = [
  { slot: 'breakfast', label: 'Peq.-almoços' },
  { slot: 'lunch', label: 'Almoços' },
  { slot: 'snack', label: 'Lanches' },
  { slot: 'dinner', label: 'Jantares' },
];

interface CompactSideSectionProps {
  title: string;
  badgeLabel: string;
  testId: string;
  items: Recipe[];
  activeBrackets: BracketKey[];
  getUntriedFoodsInRecipe: (recipe: Recipe) => FirstFoodItem[];
  onOpenCook: (recipeId: string) => void;
}

function CompactSideSection({
  title,
  badgeLabel,
  testId,
  items,
  activeBrackets,
  getUntriedFoodsInRecipe,
  onOpenCook,
}: CompactSideSectionProps) {
  if (items.length === 0) return null;

  return (
    <div className="mt-7" data-testid={testId}>
      <div className="flex items-baseline justify-between border-b border-hairline pb-2">
        <h3 className="font-display text-[19px] font-bold text-ink">{title}</h3>
        <span className="tabular-nums text-[13px] font-semibold text-ink-muted">
          {items.length}
        </span>
      </div>

      <div className="divide-y divide-hairline">
        {items.map((item) => {
          const totalMinutes = item.prep_minutes + item.cook_minutes;
          const untried = getUntriedFoodsInRecipe(item);
          const showBabyNewFoods =
            untried.length > 0 &&
            (activeBrackets.includes('6_9m') || activeBrackets.includes('9_12m'));

          const bracketLine = activeBrackets
            .slice(0, 2)
            .map((key) => BRACKET_META[key].shortLabel)
            .join(', ');

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenCook(item.id)}
              className="flex min-h-[72px] w-full items-center gap-3 py-3 text-left transition-colors active:bg-subtle/60"
            >
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-hairline/70 bg-subtle">
                <img
                  src={resolveAssetUrl(item.image_url)}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-ink-muted">
                  {badgeLabel} ·{' '}
                  <span className="tabular-nums">{totalMinutes} min</span>
                </p>
                <h4 className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug text-ink">
                  {item.title}
                </h4>
                {(bracketLine || showBabyNewFoods) && (
                  <p className="mt-0.5 truncate text-[13px] text-ink-secondary">
                    {bracketLine}
                    {bracketLine && showBabyNewFoods ? ' · ' : ''}
                    {showBabyNewFoods && (
                      <span className="font-semibold text-accent">
                        Novo: {untried[0].name}
                      </span>
                    )}
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PlanView({
  activeWeek,
  activeWeekId,
  currentWeekId,
  nextWeekId,
  weekGrid,
  enabledSlots,
  recipeMap,
  weeklyBreakfasts,
  weeklyLunches,
  weeklySnacks,
  lockedIndices,
  favoriteIds,
  blockedIds,
  activeBrackets,
  excludedAllergens,
  getUntriedFoodsInRecipe,
  onSelectWeek,
  onOpenCook,
  onToggleLock,
  onSwapMeal,
  onShuffleUnlocked,
  onReSimulateSlot,
  onReSimulateWeek,
  onClearSlot,
  onAddRandomSlot,
  onOpenPicker,
  onToggleBlocked,
  onToggleSlotEnabled,
  onOpenShare,
  onOpenPreferences,
}: PlanViewProps) {
  const [viewMode, setViewMode] = useState<'week' | 'cards'>('week');
  const [slotsMenuOpen, setSlotsMenuOpen] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const activeSlotsCount = Object.values(enabledSlots).filter(Boolean).length;
  const prefsCount = favoriteIds.length + blockedIds.length;
  const weekRangeLabel = formatIsoWeekRangePt(activeWeekId);
  const weekTitleLabel =
    activeWeek === 'next' ? 'Próxima semana' : 'Esta semana';
  const todayIndex =
    activeWeek === 'current' ? (new Date().getDay() + 6) % 7 : -1;

  const todayRecipe =
    todayIndex >= 0
      ? (() => {
          const day = weekGrid[todayIndex];
          if (!day) return undefined;
          const slotPriority: MealSlotType[] = ['dinner', 'lunch', 'breakfast', 'snack'];
          for (const slot of slotPriority) {
            if (enabledSlots[slot] && day[slot]) {
              const found = recipeMap.get(day[slot]);
              if (found) return found;
            }
          }
          return day.dinner ? recipeMap.get(day.dinner) : undefined;
        })()
      : undefined;

  const showToast = (msg: string) => {
    setFeedbackToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setFeedbackToast(null);
      toastTimerRef.current = null;
    }, 2200);
  };

  useEffect(() => {
    setSlotsMenuOpen(false);
  }, [activeWeekId]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!slotsMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSlotsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slotsMenuOpen]);

  return (
    <section className="mx-auto max-w-md px-4 pt-0.5 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
      <span data-testid="plan-week-context" className="sr-only">
        {weekTitleLabel} · {weekRangeLabel}
      </span>

      <WeekSwitcher
        activeWeek={activeWeek}
        currentWeekId={currentWeekId}
        nextWeekId={nextWeekId}
        onSelectWeek={onSelectWeek}
      />

      {/* Single 44px Utility Strip — engineered for zero truncation at 360px */}
      <div className="flex items-center justify-between gap-2 border-b border-hairline py-1.5">
        <button
          type="button"
          data-testid="meal-slots-toggle-bar"
          onClick={() => setSlotsMenuOpen((v) => !v)}
          aria-expanded={slotsMenuOpen}
          className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl px-2.5 text-[13px] font-semibold transition-colors ${
            slotsMenuOpen || activeSlotsCount > 1
              ? 'bg-accent-soft text-accent'
              : 'text-ink hover:bg-subtle'
          }`}
        >
          <span className="tabular-nums whitespace-nowrap">
            Refeições {activeSlotsCount}/4
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${
              slotsMenuOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            data-testid="open-preferences-btn"
            onClick={onOpenPreferences}
            aria-label={
              prefsCount > 0
                ? `Preferências (${prefsCount} definidas)`
                : 'Preferências: Favoritas e Bloqueadas'
            }
            title="Favoritas e Bloqueadas"
            className="relative flex h-11 w-11 items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
          >
            <SlidersHorizontal className="h-[18px] w-[18px]" />
            {prefsCount > 0 && (
              <span className="tabular-nums absolute top-1 right-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold leading-none text-white ring-2 ring-canvas">
                {prefsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="plan-share-btn"
            onClick={onOpenShare}
            aria-label="Partilhar ementa"
            title="Partilhar ementa"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
          >
            <Share2 className="h-[18px] w-[18px]" />
          </button>

          <div
            role="group"
            aria-label="Modo de visualização"
            className="flex shrink-0 items-center rounded-xl bg-subtle p-0.5"
          >
            <button
              type="button"
              data-testid="view-mode-week"
              onClick={() => setViewMode('week')}
              aria-label="Vista Semanal"
              aria-pressed={viewMode === 'week'}
              className={`flex h-[42px] w-[42px] min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] transition-colors ${
                viewMode === 'week'
                  ? 'bg-elevated text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              data-testid="view-mode-cards"
              onClick={() => setViewMode('cards')}
              aria-label="Vista em Cartões"
              aria-pressed={viewMode === 'cards'}
              className={`flex h-[42px] w-[42px] min-h-[44px] min-w-[44px] items-center justify-center rounded-[10px] transition-colors ${
                viewMode === 'cards'
                  ? 'bg-elevated text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Collapsible Meal Slots Selector */}
      {slotsMenuOpen && (
        <div
          role="region"
          aria-label="Selecionar refeições visíveis"
          data-testid="meal-slots-popover"
          className="border-b border-hairline bg-subtle/60 px-1 py-3"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary">
              Refeições na ementa
            </span>
            <span className="text-[12px] font-medium text-ink-muted">
              Mínimo 1 ativa
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {SLOT_OPTIONS.map(({ slot, label }) => {
              const active = enabledSlots[slot];
              return (
                <button
                  key={slot}
                  type="button"
                  data-testid={`slot-toggle-${slot}`}
                  aria-pressed={active}
                  onClick={() => onToggleSlotEnabled(slot)}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-accent text-white'
                      : 'bg-elevated text-ink-secondary hover:bg-hairline/60'
                  }`}
                >
                  <span>{label}</span>
                  {active && <Check className="h-4 w-4" strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Season & Fresh-Start Weekly Notice */}
      <div
        data-testid="plan-season-banner"
        className="flex items-center justify-between gap-2 border-b border-hairline py-1.5 text-[12px] font-medium text-ink-secondary"
      >
        <span className="truncate">
          Época:{' '}
          <strong className="font-semibold text-ink">
            {SEASON_META[getSeasonForWeek(activeWeekId)].label}
          </strong>
        </span>
        <span className="shrink-0 whitespace-nowrap text-ink-muted">
          Frescos em Seg–Qua
        </span>
      </div>

      {/* 1-Tap Today Focus Shortcut shown only when Today is below the fold (Tue–Sun) */}
      {todayRecipe && todayIndex > 0 && (
        <button
          type="button"
          data-testid="plan-today-shortcut"
          onClick={() => onOpenCook(todayRecipe.id)}
          className="flex min-h-[48px] w-full items-center justify-between gap-2 border-b border-hairline py-2 text-left transition-colors hover:bg-subtle/60"
        >
          <span className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-bold text-accent">
              Hoje · {DAY_LABELS[todayIndex]}
            </span>
            <span className="truncate text-[14px] font-semibold text-ink">
              {todayRecipe.title}
            </span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-accent" />
        </button>
      )}

      <div className="pt-3.5">
        {viewMode === 'week' ? (
          <WeekGridView
            weekGrid={weekGrid}
            enabledSlots={enabledSlots}
            recipeMap={recipeMap}
            lockedIndices={lockedIndices}
            blockedIds={blockedIds}
            todayIndex={todayIndex}
            onOpenCook={onOpenCook}
            onReSimulateSlot={(dayIdx, slot) => {
              onReSimulateSlot(dayIdx, slot);
              showToast(`Refeição de ${DAY_LABELS[dayIdx]} atualizada`);
            }}
            onClearSlot={onClearSlot}
            onAddRandomSlot={(dayIdx, slot) => {
              onAddRandomSlot(dayIdx, slot);
              showToast(`Refeição adicionada a ${DAY_LABELS[dayIdx]}`);
            }}
            onOpenPicker={onOpenPicker}
            onToggleLock={onToggleLock}
            onToggleBlocked={toggleBlockedHandler(onToggleBlocked, showToast)}
          />
        ) : (
          <>
            {enabledSlots.dinner && (
              <div className="flex flex-col gap-6">
                {weekGrid.map((day, idx) => {
                  const recipe = day.dinner ? recipeMap.get(day.dinner) : undefined;
                  const isToday = idx === todayIndex;
                  if (!recipe) {
                    return (
                      <div
                        key={`empty-card-${idx}`}
                        className="flex items-center justify-between border-b border-hairline pb-5"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-display text-[19px] font-bold text-ink">
                              {DAY_LABELS[idx]}
                            </span>
                            {isToday && (
                              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-accent">
                                Hoje
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[13px] text-ink-muted">
                            Sem jantar planeado
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenPicker(idx, 'dinner')}
                            className="flex h-11 w-11 items-center justify-center rounded-xl text-accent transition-colors hover:bg-subtle"
                            aria-label={`Escolher jantar de ${DAY_LABELS[idx]}`}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onAddRandomSlot(idx, 'dinner');
                              showToast(`Jantar de ${DAY_LABELS[idx]} preenchido`);
                            }}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[13px] font-bold text-white transition-colors hover:bg-accent-hover"
                          >
                            <Dices className="h-4 w-4" />
                            Aleatório
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <MealCard
                      key={`${idx}-${recipe.id}`}
                      recipe={recipe}
                      dayIndex={idx}
                      isToday={isToday}
                      isLocked={lockedIndices.includes(idx)}
                      isBlocked={blockedIds.includes(recipe.id)}
                      activeBrackets={activeBrackets}
                      excludedAllergens={excludedAllergens}
                      untriedFoods={getUntriedFoodsInRecipe(recipe)}
                      onOpenCook={() => onOpenCook(recipe.id)}
                      onToggleLock={() => onToggleLock(idx)}
                      onSwap={() => {
                        onSwapMeal(idx);
                        showToast(`Jantar de ${DAY_LABELS[idx]} trocado`);
                      }}
                      onOpenPicker={() => onOpenPicker(idx, 'dinner')}
                      onToggleBlocked={() => onToggleBlocked(recipe.id)}
                    />
                  );
                })}
              </div>
            )}

            {enabledSlots.breakfast && (
              <CompactSideSection
                title="Pequenos-almoços"
                badgeLabel="Peq.-almoço"
                testId="weekly-breakfasts-section"
                items={weeklyBreakfasts}
                activeBrackets={activeBrackets}
                getUntriedFoodsInRecipe={getUntriedFoodsInRecipe}
                onOpenCook={onOpenCook}
              />
            )}

            {enabledSlots.lunch && (
              <CompactSideSection
                title="Almoços"
                badgeLabel="Almoço"
                testId="weekly-lunches-section"
                items={weeklyLunches}
                activeBrackets={activeBrackets}
                getUntriedFoodsInRecipe={getUntriedFoodsInRecipe}
                onOpenCook={onOpenCook}
              />
            )}

            {enabledSlots.snack && (
              <CompactSideSection
                title="Lanches"
                badgeLabel="Lanche"
                testId="weekly-snacks-section"
                items={weeklySnacks}
                activeBrackets={activeBrackets}
                getUntriedFoodsInRecipe={getUntriedFoodsInRecipe}
                onOpenCook={onOpenCook}
              />
            )}
          </>
        )}
      </div>

      {/* Scroll-end Primary Week Action */}
      <div className="mt-6 border-t border-hairline pt-4">
        <button
          type="button"
          data-testid="shuffle-unlocked-btn"
          onClick={() => {
            if (viewMode === 'week') {
              onReSimulateWeek();
              showToast('Semana re-simulada');
            } else {
              onShuffleUnlocked();
              showToast('Jantares baralhados');
            }
          }}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[14px] font-bold text-white transition-colors hover:bg-accent-hover active:scale-[0.99]"
        >
          <Shuffle className="h-4 w-4" />
          <span>
            {viewMode === 'week' ? 'Re-simular semana' : 'Baralhar jantares'}
          </span>
        </button>
      </div>

      {feedbackToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="plan-feedback-toast"
          className="pointer-events-none fixed inset-x-0 bottom-[calc(74px+env(safe-area-inset-bottom))] z-40 flex justify-center px-4"
        >
          <div className="rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-white shadow-md">
            {feedbackToast}
          </div>
        </div>
      )}
    </section>
  );
}

function toggleBlockedHandler(
  onToggleBlocked: (recipeId: string) => void,
  showToast: (msg: string) => void,
) {
  return (recipeId: string) => {
    onToggleBlocked(recipeId);
    showToast('Preferência atualizada');
  };
}
