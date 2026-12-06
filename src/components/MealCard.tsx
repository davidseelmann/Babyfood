import { Ban, Lock, Plus, RefreshCw, ShieldAlert, Unlock } from 'lucide-react';
import { ALLERGEN_LABELS, BRACKET_META, DAY_LABELS } from '../lib/constants';
import { resolveAssetUrl } from '../lib/storage';
import type { Allergen, BracketKey, FirstFoodItem, Recipe } from '../types/recipe';

interface MealCardProps {
  recipe: Recipe;
  dayIndex: number;
  isLocked: boolean;
  isBlocked?: boolean;
  activeBrackets: BracketKey[];
  excludedAllergens: Allergen[];
  untriedFoods?: FirstFoodItem[];
  onOpenCook: () => void;
  onToggleLock: () => void;
  onSwap: () => void;
  onOpenPicker?: () => void;
  onToggleBlocked?: () => void;
}

export function MealCard({
  recipe,
  dayIndex,
  isLocked,
  isBlocked = false,
  activeBrackets,
  excludedAllergens,
  untriedFoods = [],
  onOpenCook,
  onToggleLock,
  onSwap,
  onOpenPicker,
  onToggleBlocked,
}: MealCardProps) {
  const totalMinutes = recipe.prep_minutes + recipe.cook_minutes;
  const matchingAllergens = recipe.allergens.filter((a) =>
    excludedAllergens.includes(a),
  );
  const dayLabel = DAY_LABELS[dayIndex] ?? `Dia ${dayIndex + 1}`;
  const showBabyNewFoods =
    untriedFoods.length > 0 &&
    (activeBrackets.includes('6_9m') || activeBrackets.includes('9_12m'));

  const bracketSummary = activeBrackets
    .map((key) => BRACKET_META[key].shortLabel)
    .join(', ');

  return (
    <article
      data-testid={`meal-card-${dayIndex}`}
      className="border-b border-[#E3DDD1] pb-5"
    >
      {/* Editorial Day + Time Header above photo (zero photo overlays) */}
      <div className="mb-2 flex items-baseline justify-between">
        <span className="font-display text-[20px] font-semibold text-[#191E1A]">
          {dayLabel}
        </span>
        <span className="tabular-nums text-xs font-medium text-[#707870]">
          {totalMinutes} min
        </span>
      </div>

      {/* Tappable Photo + Editorial Title */}
      <button
        type="button"
        onClick={onOpenCook}
        className="group block w-full text-left focus:outline-none"
      >
        <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#EFEAE0] ring-1 ring-inset ring-[#E3DDD1]">
          <img
            src={resolveAssetUrl(recipe.image_url)}
            alt={recipe.title}
            loading={dayIndex < 2 ? 'eager' : 'lazy'}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
          />
        </div>

        <h2 className="font-display mt-3 text-[19px] font-semibold leading-snug text-[#191E1A]">
          {recipe.title}
        </h2>

        {(bracketSummary || showBabyNewFoods) && (
          <p className="mt-1 text-xs leading-relaxed text-[#555E56]">
            {bracketSummary && <span>Adaptado: {bracketSummary}</span>}
            {bracketSummary && showBabyNewFoods ? ' · ' : ''}
            {showBabyNewFoods && (
              <span className="font-semibold text-[#26593E]">
                Novo: {untriedFoods.slice(0, 2).map((f) => f.name).join(', ')}
                {untriedFoods.length > 2 ? ` +${untriedFoods.length - 2}` : ''}
              </span>
            )}
          </p>
        )}

        {matchingAllergens.length > 0 && (
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#B84323]">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            Contém {matchingAllergens.map((a) => ALLERGEN_LABELS[a]).join(', ')}
          </p>
        )}
      </button>

      {/* Clean 44px Action Strip */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex items-center">
          {onOpenPicker && (
            <button
              type="button"
              onClick={onOpenPicker}
              disabled={isLocked}
              aria-label={`Escolher jantar de ${dayLabel}`}
              className="-ml-2 flex h-11 w-11 items-center justify-center rounded-xl text-[#26593E] transition-colors hover:bg-[#EFEAE0] disabled:opacity-35"
            >
              <Plus className="h-4 w-4" />
            </button>
          )}
          {onToggleBlocked && (
            <button
              type="button"
              onClick={onToggleBlocked}
              aria-pressed={isBlocked}
              aria-label={`Bloquear ${recipe.title}`}
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                isBlocked
                  ? 'bg-[#B84323] text-white'
                  : 'text-[#555E56] hover:bg-[#EFEAE0]'
              }`}
            >
              <Ban className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid={`lock-btn-${dayIndex}`}
            onClick={onToggleLock}
            aria-pressed={isLocked}
            aria-label={isLocked ? `Desbloquear ${dayLabel}` : `Bloquear ${dayLabel}`}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
              isLocked
                ? 'bg-[#191E1A] text-white'
                : 'border border-[#E3DDD1] text-[#555E56] hover:bg-[#EFEAE0]'
            }`}
          >
            {isLocked ? (
              <>
                <Lock className="h-3.5 w-3.5" />
                Bloqueado
              </>
            ) : (
              <>
                <Unlock className="h-3.5 w-3.5" />
                Bloquear
              </>
            )}
          </button>

          <button
            type="button"
            data-testid={`swap-btn-${dayIndex}`}
            onClick={onSwap}
            disabled={isLocked}
            aria-label={`Trocar refeição de ${dayLabel}`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#E6EFE9] px-3.5 text-xs font-semibold text-[#26593E] transition-colors hover:bg-[#D5E6DC] disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Trocar
          </button>
        </div>
      </div>
    </article>
  );
}
