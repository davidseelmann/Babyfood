import { useEffect, useRef, useState, type PointerEvent } from 'react';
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
  X,
} from 'lucide-react';
import { DAY_LABELS } from '../lib/constants';
import { resolveAssetUrl } from '../lib/storage';
import type { DayPlan, EnabledSlots, MealSlotType, Recipe } from '../types/recipe';

interface WeekGridViewProps {
  weekGrid: DayPlan[];
  enabledSlots: EnabledSlots;
  recipeMap: Map<string, Recipe>;
  lockedIndices: number[];
  blockedIds: string[];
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
  const startXRef = useRef<number | null>(null);
  const draggingRef = useRef(false);

  const handlePointerDown = (e: PointerEvent<HTMLLIElement>) => {
    if (isLocked || !recipe) return;
    if ((e.target as HTMLElement).closest('button[data-slot-action="true"]')) {
      return;
    }
    startXRef.current = e.clientX;
    draggingRef.current = true;
  };

  const handlePointerMove = (e: PointerEvent<HTMLLIElement>) => {
    if (!draggingRef.current || startXRef.current === null || isLocked) return;
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) > 6) {
      setDragX(Math.max(-110, Math.min(110, dx)));
    }
  };

  const finishSwipe = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    startXRef.current = null;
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
        className="flex min-h-[64px] items-center justify-between gap-2 py-2.5"
      >
        <div className="min-w-0 flex-1">
          <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#707870]">
            {label}
          </span>
          <span className="block text-sm text-[#707870]">
            Sem refeição planeada
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-testid={`choose-btn-${dayIdx}-${slot}`}
            onClick={onOpenPicker}
            disabled={isLocked}
            aria-label={`Escolher ${label} de ${dayLabel}`}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E3DDD1] text-[#26593E] transition-colors hover:bg-[#EFEAE0] disabled:opacity-35"
          >
            <Plus className="h-4 w-4" />
          </button>

          <button
            type="button"
            data-testid={`add-random-btn-${dayIdx}-${slot}`}
            onClick={onAddRandomSlot}
            disabled={isLocked}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#26593E] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1D4630] disabled:opacity-35"
          >
            <Dices className="h-3.5 w-3.5" />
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
        <div className="absolute inset-0 flex items-center justify-between bg-[#FAECE6] px-3 text-xs font-bold text-[#671E0B]">
          <span>Largue para limpar</span>
          <span>Largue para limpar</span>
        </div>
      )}

      <div
        style={{
          transform: dragX !== 0 ? `translateX(${dragX}px)` : undefined,
          transition: dragX === 0 ? 'transform 160ms ease-out' : undefined,
        }}
        className="relative flex items-center gap-2 bg-[#F7F4EE] py-2.5"
      >
        <button
          type="button"
          onClick={() => onOpenCook(recipe.id)}
          className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 text-left"
        >
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#EFEAE0] ring-1 ring-inset ring-[#E3DDD1]">
            <img
              src={resolveAssetUrl(recipe.image_url)}
              alt={recipe.title}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1">
            {showSlotLabel && (
              <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#707870]">
                {label}
              </span>
            )}
            <span
              data-testid={`week-slot-title-${dayIdx}-${slot}`}
              className={`line-clamp-2 text-[15px] font-semibold leading-snug ${
                isBlocked ? 'text-[#B84323] line-through' : 'text-[#191E1A]'
              }`}
            >
              {recipe.title}
            </span>
            <span className="tabular-nums mt-0.5 block text-xs text-[#707870]">
              {totalMinutes} min
            </span>
          </div>
        </button>

        {/* Clean bare icon actions inside 44x44px hit boxes */}
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            data-slot-action="true"
            data-testid={`resim-btn-${dayIdx}-${slot}`}
            onClick={onReSimulateSlot}
            disabled={isLocked}
            aria-label={`Trocar ${label} de ${dayLabel}`}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#26593E] transition-colors hover:bg-[#EFEAE0] active:bg-[#EFEAE0] disabled:opacity-30"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            data-slot-action="true"
            data-testid={`menu-btn-${dayIdx}-${slot}`}
            onClick={onOpenMenu}
            aria-label={`Opções para ${recipe.title}`}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#555E56] transition-colors hover:bg-[#EFEAE0] hover:text-[#191E1A] active:bg-[#EFEAE0]"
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

  useEffect(() => {
    if (!menuTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuTarget]);

  return (
    <>
      <div data-testid="week-grid-view" className="flex flex-col gap-6">
        {weekGrid.map((dayPlan, dayIdx) => {
          const dayLabel = DAY_LABELS[dayIdx] ?? `Dia ${dayIdx + 1}`;
          const isLocked = lockedIndices.includes(dayIdx);

          return (
            <section key={dayIdx} data-testid={`week-day-card-${dayIdx}`}>
              {/* Open-canvas Day Ledger Header */}
              <div className="flex items-center justify-between border-b border-[#E3DDD1] pb-1">
                <h3 className="font-display text-[20px] font-semibold text-[#191E1A]">
                  {dayLabel}
                </h3>

                <button
                  type="button"
                  data-testid={`lock-day-btn-${dayIdx}`}
                  onClick={() => onToggleLock(dayIdx)}
                  aria-pressed={isLocked}
                  aria-label={isLocked ? `Desbloquear ${dayLabel}` : `Bloquear ${dayLabel}`}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                    isLocked
                      ? 'bg-[#191E1A] text-white'
                      : 'text-[#707870] hover:bg-[#EFEAE0] hover:text-[#191E1A]'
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

              <ul className="divide-y divide-[#E3DDD1]/85">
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Ações para ${menuTarget.recipe.title}`}
          data-testid="meal-action-sheet"
          onClick={() => setMenuTarget(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#191E1A]/45 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[24px] bg-[#FCFBF8] px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-8px_32px_rgba(25,30,26,0.18)]"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#CEC5B4]" />

            <div className="flex items-center gap-3 pb-4">
              <img
                src={resolveAssetUrl(menuTarget.recipe.image_url)}
                alt={menuTarget.recipe.title}
                className="h-14 w-14 shrink-0 rounded-xl bg-[#EFEAE0] object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#26593E]">
                  {menuTarget.dayLabel} · {menuTarget.slotLabel}
                </p>
                <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-[#191E1A]">
                  {menuTarget.recipe.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMenuTarget(null)}
                aria-label="Fechar ações"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#555E56] hover:bg-[#EFEAE0] hover:text-[#191E1A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="divide-y divide-[#E3DDD1] border-t border-[#E3DDD1]">
              <button
                type="button"
                data-testid={`choose-btn-${menuTarget.dayIdx}-${menuTarget.slot}`}
                disabled={menuTarget.isLocked}
                onClick={() => {
                  const { dayIdx, slot } = menuTarget;
                  setMenuTarget(null);
                  onOpenPicker(dayIdx, slot);
                }}
                className="flex min-h-[52px] w-full items-center gap-3 text-left text-[15px] font-semibold text-[#191E1A] transition-colors active:bg-[#EFEAE0] disabled:opacity-40"
              >
                <ListPlus className="h-4 w-4 text-[#26593E]" />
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
                className="flex min-h-[52px] w-full items-center gap-3 text-left text-[15px] font-semibold text-[#191E1A] transition-colors active:bg-[#EFEAE0]"
              >
                <Ban className="h-4 w-4 text-[#B84323]" />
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
                className="flex min-h-[52px] w-full items-center gap-3 text-left text-[15px] font-semibold text-[#B84323] transition-colors active:bg-[#FAECE6] disabled:opacity-40"
              >
                <Eraser className="h-4 w-4" />
                <span>Limpar refeição</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
