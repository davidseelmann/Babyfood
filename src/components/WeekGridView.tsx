import { useState, type PointerEvent } from 'react';
import {
  Ban,
  Dices,
  Eraser,
  ListPlus,
  Lock,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Unlock,
} from 'lucide-react';
import { DAY_LABELS } from '../lib/constants';
import { getRecipePerishability } from '../lib/perishability';
import { resolveAssetUrl } from '../lib/storage';
import { BottomSheet } from './BottomSheet';
import type { DayPlan, EnabledSlots, MealSlotType, Recipe } from '../types/recipe';

interface WeekGridViewProps {
  weekGrid: DayPlan[];
  enabledSlots: EnabledSlots;
  recipeMap: Map<string, Recipe>;
  lockedIndices: number[];
  blockedIds: string[];
  todayIndex?: number;
  onOpenCook: (recipeId: string) => void;
  onReSimulateSlot: (dayIndex: number, slot: MealSlotType) => void;
  onClearSlot: (dayIndex: number, slot: MealSlotType) => void;
  onAddRandomSlot: (dayIndex: number, slot: MealSlotType) => void;
  onOpenPicker: (dayIndex: number, slot: MealSlotType) => void;
  onToggleLock: (dayIndex: number) => void;
  onToggleBlocked: (recipeId: string) => void;
}

const SLOT_META: Array<{
  slot: MealSlotType;
  label: string;
}> = [
  { slot: 'breakfast', label: 'Pequeno-almoço' },
  { slot: 'lunch', label: 'Almoço' },
  { slot: 'snack', label: 'Lanche' },
  { slot: 'dinner', label: 'Jantar' },
];

const SWIPE_THRESHOLD_PX = 56;

interface ActiveMenuTarget {
  dayIdx: number;
  dayLabel: string;
  slot: MealSlotType;
  slotLabel: string;
  recipe: Recipe;
  isLocked: boolean;
  isBlocked: boolean;
}

interface SwipeableSlotRowProps {
  dayIdx: number;
  dayLabel: string;
  slot: MealSlotType;
  label: string;
  showSlotLabel: boolean;
  recipe: Recipe | undefined;
  isLocked: boolean;
  isBlocked: boolean;
  onOpenCook: (recipeId: string) => void;
  onClearSlot: () => void;
  onAddRandomSlot: () => void;
  onOpenPicker: () => void;
  onReSimulateSlot: () => void;
  onOpenMenu: () => void;
}

function SwipeableSlotRow({
  dayIdx,
  dayLabel,
  slot,
  label,
  showSlotLabel,
  recipe,
  isLocked,
  isBlocked,
  onOpenCook,
  onClearSlot,
  onAddRandomSlot,
  onOpenPicker,
  onReSimulateSlot,
  onOpenMenu,
}: SwipeableSlotRowProps) {
  const [dragX, setDragX] = useState(0);
  const [startX, setStartX] = useState<number | null>(null);

  const handlePointerDown = (e: PointerEvent<HTMLLIElement>) => {
    if (isLocked || !recipe) return;
    if ((e.target as HTMLElement).closest('button[data-slot-action="true"]')) {
      return;
    }
    setStartX(e.clientX);
  };

  const handlePointerMove = (e: PointerEvent<HTMLLIElement>) => {
    if (startX === null || isLocked) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 6) {
      setDragX(Math.max(-110, Math.min(110, dx)));
    }
  };

  const finishSwipe = () => {
    if (startX === null) return;
    setStartX(null);
    if (Math.abs(dragX) >= SWIPE_THRESHOLD_PX && !isLocked && recipe) {
      setDragX(0);
      onClearSlot();
    } else {
      setDragX(0);
    }
  };

  if (!recipe) {
    return (
      <li
        data-testid={`empty-slot-${dayIdx}-${slot}`}
        className="flex min-h-[60px] items-center justify-between gap-2 py-2"
      >
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold uppercase tracking-[0.07em] text-ink-muted">
            {label}
          </span>
          <span className="block text-[14px] text-ink-muted">
            Sem refeição planeada
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            data-testid={`choose-btn-${dayIdx}-${slot}`}
            onClick={onOpenPicker}
            disabled={isLocked}
            aria-label={`Escolher ${label} de ${dayLabel}`}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-accent transition-colors hover:bg-subtle disabled:opacity-35"
          >
            <Plus className="h-4 w-4" />
          </button>

          <button
            type="button"
            data-testid={`add-random-btn-${dayIdx}-${slot}`}
            onClick={onAddRandomSlot}
            disabled={isLocked}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent px-3.5 text-[13px] font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-35"
          >
            <Dices className="h-4 w-4" />
            Aleatório
          </button>
        </div>
      </li>
    );
  }

  const totalMinutes = recipe.prep_minutes + recipe.cook_minutes;

  return (
    <li
      data-testid={`week-slot-${dayIdx}-${slot}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishSwipe}
      onPointerCancel={finishSwipe}
      style={{ touchAction: 'pan-y' }}
      className="relative overflow-hidden select-none"
    >
      {Math.abs(dragX) > 10 && (
        <div className="absolute inset-0 flex items-center justify-between bg-signal-danger-soft px-3 text-[13px] font-bold text-signal-danger-ink">
          <span>Largue para limpar</span>
          <span>Largue para limpar</span>
        </div>
      )}

      <div
        style={{
          transform: dragX !== 0 ? `translateX(${dragX}px)` : undefined,
          transition: dragX === 0 ? 'transform 160ms ease-out' : undefined,
        }}
        className="relative flex items-center gap-1 bg-canvas py-2"
      >
        <button
          type="button"
          onClick={() => onOpenCook(recipe.id)}
          className="flex min-h-[56px] min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <div className="h-[52px] w-[52px] shrink-0 overflow-hidden rounded-xl border border-hairline/70 bg-subtle">
            <img
              src={resolveAssetUrl(recipe.image_url)}
              alt={recipe.title}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1">
            {showSlotLabel && (
              <span className="block text-[11px] font-bold uppercase tracking-[0.06em] text-ink-muted">
                {label} · <span className="tabular-nums">{totalMinutes} min</span>
              </span>
            )}
            <span
              data-testid={`week-slot-title-${dayIdx}-${slot}`}
              className={`line-clamp-2 text-[14.5px] font-semibold leading-[1.3] ${
                isBlocked ? 'text-signal-danger line-through' : 'text-ink'
              }`}
            >
              {recipe.title}
            </span>
            {!showSlotLabel && (
              <span className="tabular-nums mt-0.5 block text-[12.5px] font-medium text-ink-muted">
                {totalMinutes} min
              </span>
            )}
          </div>
        </button>

        {/* Borderless 44x44px hit targets bled right so titles breathe at 360px */}
        <div className="-mr-2 flex shrink-0 items-center">
          <button
            type="button"
            data-slot-action="true"
            data-testid={`resim-btn-${dayIdx}-${slot}`}
            onClick={onReSimulateSlot}
            disabled={isLocked}
            aria-label={`Trocar ${label} de ${dayLabel}`}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-accent transition-colors hover:bg-subtle active:bg-subtle disabled:opacity-30"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            data-slot-action="true"
            data-testid={`menu-btn-${dayIdx}-${slot}`}
            onClick={onOpenMenu}
            aria-label={`Opções para ${recipe.title}`}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-subtle hover:text-ink active:bg-subtle"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>
      </div>
    </li>
  );
}

export function WeekGridView({
  weekGrid,
  enabledSlots,
  recipeMap,
  lockedIndices,
  blockedIds,
  todayIndex = -1,
  onOpenCook,
  onReSimulateSlot,
  onClearSlot,
  onAddRandomSlot,
  onOpenPicker,
  onToggleLock,
  onToggleBlocked,
}: WeekGridViewProps) {
  const activeSlotMeta = SLOT_META.filter((s) => enabledSlots[s.slot]);
  const showSlotLabel = activeSlotMeta.length > 1;
  const [menuTarget, setMenuTarget] = useState<ActiveMenuTarget | null>(null);

  return (
    <>
      <div data-testid="week-grid-view" className="flex flex-col gap-4">
        {weekGrid.map((dayPlan, dayIdx) => {
          const dayLabel = DAY_LABELS[dayIdx] ?? `Dia ${dayIdx + 1}`;
          const isLocked = lockedIndices.includes(dayIdx);
          const isToday = dayIdx === todayIndex;
          const hasHighPerishability =
            dayIdx <= 2 &&
            activeSlotMeta.some(({ slot }) => {
              const id = dayPlan[slot];
              const r = id ? recipeMap.get(id) : undefined;
              return r ? getRecipePerishability(r).tier === 'high' : false;
            });

          return (
            <section key={dayIdx} data-testid={`week-day-card-${dayIdx}`}>
              <div
                className={`flex items-center justify-between border-b border-hairline pb-0.5 ${
                  isToday ? 'border-l-2 border-l-accent pl-2.5' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-[19px] font-bold text-ink">
                    {dayLabel}
                  </h3>
                  {isToday && (
                    <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-accent">
                      Hoje
                    </span>
                  )}
                  {hasHighPerishability && (
                    <span
                      data-testid={`fresh-day-badge-${dayIdx}`}
                      className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-semibold text-ink-secondary"
                    >
                      Frescos
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  data-testid={`lock-day-btn-${dayIdx}`}
                  onClick={() => onToggleLock(dayIdx)}
                  aria-pressed={isLocked}
                  aria-label={isLocked ? `Desbloquear ${dayLabel}` : `Bloquear ${dayLabel}`}
                  className={`-mr-1.5 inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-[13px] font-semibold transition-colors ${
                    isLocked
                      ? 'bg-ink text-white'
                      : 'text-ink-muted hover:bg-subtle hover:text-ink'
                  }`}
                >
                  {isLocked ? (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      <span>Bloqueado</span>
                    </>
                  ) : (
                    <Unlock className="h-4 w-4" />
                  )}
                </button>
              </div>

              <ul className="divide-y divide-hairline">
                {activeSlotMeta.map(({ slot, label }) => {
                  const recipeId = dayPlan[slot];
                  const recipe = recipeId ? recipeMap.get(recipeId) : undefined;
                  const isBlocked = recipe ? blockedIds.includes(recipe.id) : false;

                  return (
                    <SwipeableSlotRow
                      key={slot}
                      dayIdx={dayIdx}
                      dayLabel={dayLabel}
                      slot={slot}
                      label={label}
                      showSlotLabel={showSlotLabel}
                      recipe={recipe}
                      isLocked={isLocked}
                      isBlocked={isBlocked}
                      onOpenCook={onOpenCook}
                      onClearSlot={() => onClearSlot(dayIdx, slot)}
                      onAddRandomSlot={() => onAddRandomSlot(dayIdx, slot)}
                      onOpenPicker={() => onOpenPicker(dayIdx, slot)}
                      onReSimulateSlot={() => onReSimulateSlot(dayIdx, slot)}
                      onOpenMenu={() => {
                        if (!recipe) return;
                        setMenuTarget({
                          dayIdx,
                          dayLabel,
                          slot,
                          slotLabel: label,
                          recipe,
                          isLocked,
                          isBlocked,
                        });
                      }}
                    />
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      {/* Native Meal Slot Action Sheet */}
      {menuTarget && (
        <BottomSheet
          ariaLabel={`Ações para ${menuTarget.recipe.title}`}
          testId="meal-action-sheet"
          closeAriaLabel="Fechar ações"
          onClose={() => setMenuTarget(null)}
          headerSlot={
            <div className="flex items-center gap-3">
              <img
                src={resolveAssetUrl(menuTarget.recipe.image_url)}
                alt={menuTarget.recipe.title}
                className="h-14 w-14 shrink-0 rounded-xl border border-hairline/70 bg-subtle object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
                  {menuTarget.dayLabel} · {menuTarget.slotLabel}
                </p>
                <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">
                  {menuTarget.recipe.title}
                </h3>
              </div>
            </div>
          }
        >
          <div className="divide-y divide-hairline border-t border-hairline">
            <button
              type="button"
              data-testid={`choose-btn-${menuTarget.dayIdx}-${menuTarget.slot}`}
              disabled={menuTarget.isLocked}
              onClick={() => {
                const { dayIdx, slot } = menuTarget;
                setMenuTarget(null);
                onOpenPicker(dayIdx, slot);
              }}
              className="flex min-h-[52px] w-full items-center gap-3 text-left text-[15px] font-semibold text-ink transition-colors active:bg-subtle disabled:opacity-40"
            >
              <ListPlus className="h-4 w-4 text-accent" />
              <span>Escolher outra opção</span>
            </button>

            <button
              type="button"
              data-testid={`block-btn-${menuTarget.dayIdx}-${menuTarget.slot}`}
              onClick={() => {
                const { recipe } = menuTarget;
                setMenuTarget(null);
                onToggleBlocked(recipe.id);
              }}
              className="flex min-h-[52px] w-full items-center gap-3 text-left text-[15px] font-semibold text-ink transition-colors active:bg-subtle"
            >
              <Ban className="h-4 w-4 text-signal-danger" />
              <span>
                {menuTarget.isBlocked ? 'Desbloquear receita' : 'Bloquear receita'}
              </span>
            </button>

            <button
              type="button"
              data-testid={`clear-btn-${menuTarget.dayIdx}-${menuTarget.slot}`}
              disabled={menuTarget.isLocked}
              onClick={() => {
                const { dayIdx, slot } = menuTarget;
                setMenuTarget(null);
                onClearSlot(dayIdx, slot);
              }}
              className="flex min-h-[52px] w-full items-center gap-3 text-left text-[15px] font-semibold text-signal-danger transition-colors active:bg-signal-danger-soft disabled:opacity-40"
            >
              <Eraser className="h-4 w-4" />
              <span>Limpar refeição</span>
            </button>
          </div>
        </BottomSheet>
      )}
    </>
  );
}
