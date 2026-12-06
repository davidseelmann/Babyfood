import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  Cookie,
  Dices,
  LayoutGrid,
  List,
  Plus,
  Share2,
  Shuffle,
  SlidersHorizontal,
  Sun,
  Sunrise,
  UtensilsCrossed,
} from 'lucide-react';
import { BRACKET_META, DAY_LABELS } from '../lib/constants';
import { formatIsoWeekRangePt } from '../lib/formatters';
import { resolveAssetUrl } from '../lib/storage';
import { MealCard } from './MealCard';
import { WeekGridView } from './WeekGridView';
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

const SLOT_PILLS: Array<{
  slot: MealSlotType;
  label: string;
  icon: typeof Sunrise;
}> = [
  { slot: 'breakfast', label: 'Peq.-almoços', icon: Sunrise },
  { slot: 'lunch', label: 'Almoços', icon: Sun },
  { slot: 'snack', label: 'Lanches', icon: Cookie },
  { slot: 'dinner', label: 'Jantares', icon: UtensilsCrossed },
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
      <div className="flex items-baseline justify-between border-b border-[#E3DDD1] pb-2">
        <h3 className="font-display text-[19px] font-semibold text-[#191E1A]">
          {title}
        </h3>
        <span className="tabular-nums text-xs font-medium text-[#707870]">
          {items.length}
        </span>
      </div>

      <div className="divide-y divide-[#E3DDD1]/85">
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
              className="flex min-h-[72px] w-full items-center gap-3 py-3 text-left transition-colors active:bg-[#EFEAE0]/60"
            >
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#EFEAE0] ring-1 ring-inset ring-[#E3DDD1]">
                <img
                  src={resolveAssetUrl(item.image_url)}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#707870]">
                  {badgeLabel} · <span className="tabular-nums">{totalMinutes} min</span>
                </p>
                <h4 className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug text-[#191E1A]">
                  {item.title}
                </h4>
                {(bracketLine || showBabyNewFoods) && (
                  <p className="mt-0.5 truncate text-xs text-[#555E56]">
                    {bracketLine}
                    {bracketLine && showBabyNewFoods ? ' · ' : ''}
                    {showBabyNewFoods && (
                      <span className="font-medium text-[#26593E]">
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

  const activeSlotsCount = Object.values(enabledSlots).filter(Boolean).length;
  const prefsCount = favoriteIds.length + blockedIds.length;
  const weekRangeLabel = formatIsoWeekRangePt(activeWeekId);
  const weekTitleLabel =
    activeWeek === 'next' ? 'Próxima semana' : 'Esta semana';

  useEffect(() => {
    setSlotsMenuOpen(false);
  }, [activeWeekId]);

  useEffect(() => {
    if (!slotsMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSlotsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slotsMenuOpen]);

  return (
    <section className="mx-auto max-w-md px-4 pt-2 pb-36">
      <span data-testid="plan-week-context" className="sr-only">
        {weekTitleLabel} · {weekRangeLabel}
      </span>

      {/* Single 44px Utility Strip */}
      <div className="flex items-center justify-between gap-1 border-b border-[#E3DDD1] pb-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            data-testid="meal-slots-toggle-bar"
            onClick={() => setSlotsMenuOpen((v) => !v)}
            aria-expanded={slotsMenuOpen}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold transition-colors ${
              slotsMenuOpen || activeSlotsCount > 1
                ? 'bg-[#E6EFE9] text-[#26593E]'
                : 'text-[#191E1A] hover:bg-[#EFEAE0]'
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

          <button
            type="button"
            data-testid="open-preferences-btn"
            onClick={onOpenPreferences}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[#555E56] transition-colors hover:bg-[#EFEAE0] hover:text-[#191E1A]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Preferências</span>
            {prefsCount > 0 && (
              <span className="tabular-nums text-[11px] font-bold text-[#26593E]">
                ({prefsCount})
              </span>
            )}
          </button>
        </div>

        <div
          role="group"
          aria-label="Modo de visualização"
          className="flex shrink-0 items-center gap-0.5"
        >
          <button
            type="button"
            data-testid="view-mode-week"
            onClick={() => setViewMode('week')}
            aria-label="Vista Semanal"
            aria-pressed={viewMode === 'week'}
            className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
              viewMode === 'week'
                ? 'bg-[#EFEAE0] text-[#191E1A]'
                : 'text-[#707870] hover:text-[#191E1A]'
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
            className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
              viewMode === 'cards'
                ? 'bg-[#EFEAE0] text-[#191E1A]'
                : 'text-[#707870] hover:text-[#191E1A]'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Inline Collapsible Meal Slots Selector (zero backdrop traps) */}
      {slotsMenuOpen && (
        <div
          role="region"
          aria-label="Selecionar refeições visíveis"
          data-testid="meal-slots-popover"
          className="border-b border-[#E3DDD1] bg-[#EFEAE0]/55 px-1 py-3"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#555E56]">
              Refeições na ementa
            </span>
            <span className="text-[11px] font-medium text-[#707870]">
              Mínimo 1 ativa
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {SLOT_PILLS.map(({ slot, label, icon: Icon }) => {
              const active = enabledSlots[slot];
              return (
                <button
                  key={slot}
                  type="button"
                  data-testid={`slot-toggle-${slot}`}
                  aria-pressed={active}
                  onClick={() => onToggleSlotEnabled(slot)}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#26593E] text-white'
                      : 'border border-[#E3DDD1] bg-[#FCFBF8] text-[#555E56] hover:bg-[#EFEAE0]'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </span>
                  {active && <Check className="h-3.5 w-3.5" strokeWidth={2.6} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="pt-4">
        {viewMode === 'week' ? (
          <WeekGridView
            weekGrid={weekGrid}
            enabledSlots={enabledSlots}
            recipeMap={recipeMap}
            lockedIndices={lockedIndices}
            blockedIds={blockedIds}
            onOpenCook={onOpenCook}
            onReSimulateSlot={onReSimulateSlot}
            onClearSlot={onClearSlot}
            onAddRandomSlot={onAddRandomSlot}
            onOpenPicker={onOpenPicker}
            onToggleLock={onToggleLock}
            onToggleBlocked={onToggleBlocked}
          />
        ) : (
          <>
            {enabledSlots.dinner && (
              <div className="flex flex-col gap-6">
                {weekGrid.map((day, idx) => {
                  const recipe = day.dinner ? recipeMap.get(day.dinner) : undefined;
                  if (!recipe) {
                    return (
                      <div
                        key={`empty-card-${idx}`}
                        className="flex items-center justify-between border-b border-[#E3DDD1] pb-5"
                      >
                        <div>
                          <span className="font-display text-lg font-semibold text-[#191E1A]">
                            {DAY_LABELS[idx]}
                          </span>
                          <p className="text-xs text-[#707870]">
                            Sem jantar planeado
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenPicker(idx, 'dinner')}
                            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E3DDD1] text-[#26593E] hover:bg-[#EFEAE0]"
                            aria-label={`Escolher jantar de ${DAY_LABELS[idx]}`}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onAddRandomSlot(idx, 'dinner')}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#26593E] px-3.5 text-xs font-semibold text-white"
                          >
                            <Dices className="h-3.5 w-3.5" />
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
                      isLocked={lockedIndices.includes(idx)}
                      isBlocked={blockedIds.includes(recipe.id)}
                      activeBrackets={activeBrackets}
                      excludedAllergens={excludedAllergens}
                      untriedFoods={getUntriedFoodsInRecipe(recipe)}
                      onOpenCook={() => onOpenCook(recipe.id)}
                      onToggleLock={() => onToggleLock(idx)}
                      onSwap={() => onSwapMeal(idx)}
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

      {/* Docked Thumb-Zone Action Bar */}
      <div className="fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-30 border-t border-[#E3DDD1] bg-[#F7F4EE]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center gap-2 px-4 py-2">
          <button
            type="button"
            data-testid="plan-share-btn"
            onClick={onOpenShare}
            aria-label="Partilhar ementa"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#E3DDD1] bg-[#F7F4EE] px-3.5 text-xs font-semibold text-[#191E1A] transition-colors hover:bg-[#EFEAE0] active:scale-[0.98]"
          >
            <Share2 className="h-4 w-4 text-[#26593E]" />
            <span>Partilhar</span>
          </button>

          <button
            type="button"
            data-testid="shuffle-unlocked-btn"
            onClick={viewMode === 'week' ? onReSimulateWeek : onShuffleUnlocked}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#26593E] px-4 text-xs font-bold text-white transition-colors hover:bg-[#1D4630] active:scale-[0.99]"
          >
            <Shuffle className="h-4 w-4" />
            <span>{viewMode === 'week' ? 'Re-simular semana' : 'Baralhar jantares'}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
