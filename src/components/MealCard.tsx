import { Ban, Lock, Plus, RefreshCw, ShieldAlert, Unlock } from 'lucide-react';
import { ALLERGEN_LABELS, BRACKET_META, DAY_LABELS } from '../lib/constants';
import { resolveAssetUrl } from '../lib/storage';
import type { Allergen, BracketKey, FirstFoodItem, Recipe } from '../types/recipe';

interface MealCardProps {
  recipe: Recipe;
  dayIndex: number;
  isToday?: boolean;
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
  isToday = false,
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
      className="border-b border-hairline pb-5"
    >
      {/* Day + Time Header above photo */}
      <div className="mb-2 flex items-center justify-between">
        <div
          className={`flex items-center gap-2 ${
            isToday ? 'border-l-2 border-accent pl-2.5' : ''
          }`}
        >
          <span className="font-display text-[20px] font-bold text-ink">
            {dayLabel}
          </span>
          {isToday && (
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-accent">
              Hoje
            </span>
          )}
        </div>
        <span className="tabular-nums text-[13px] font-medium text-ink-muted">
          {totalMinutes} min
        </span>
      </div>

      {/* Tappable Photo + Title */}
      <button
        type="button"
        onClick={onOpenCook}
        className="group block w-full text-left focus:outline-none"
      >
        <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl border border-hairline/70 bg-subtle">
          <img
            src={resolveAssetUrl(recipe.image_url)}
            alt={recipe.title}
            loading={dayIndex < 2 ? 'eager' : 'lazy'}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
          />
        </div>

        <h2 className="font-display mt-3 text-[19px] font-bold leading-snug text-ink">
          {recipe.title}
        </h2>

        {(bracketSummary || showBabyNewFoods) && (
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[13px] leading-relaxed text-ink-secondary">
            {bracketSummary && <span>Adaptado: {bracketSummary}</span>}
            {showBabyNewFoods && (
              <span className="font-semibold text-accent">
                Novo: {untriedFoods.slice(0, 2).map((f) => f.name).join(', ')}
                {untriedFoods.length > 2 ? ` +${untriedFoods.length - 2}` : ''}
              </span>
            )}
          </div>
        )}

        {matchingAllergens.length > 0 && (
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-signal-danger">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            Contém {matchingAllergens.map((a) => ALLERGEN_LABELS[a]).join(', ')}
          </p>
        )}
      </button>

      {/* Flattened 44px Action Strip */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="-ml-2 flex items-center gap-0.5">
          {onOpenPicker && (
            <button
              type="button"
              onClick={onOpenPicker}
              disabled={isLocked}
              aria-label={`Escolher jantar de ${dayLabel}`}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-accent transition-colors hover:bg-subtle disabled:opacity-35"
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
                  ? 'bg-signal-danger text-white'
                  : 'text-ink-secondary hover:bg-subtle'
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
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold transition-colors ${
              isLocked
                ? 'bg-ink text-white'
                : 'text-ink-secondary hover:bg-subtle hover:text-ink'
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
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-accent-soft px-3.5 text-[13px] font-semibold text-accent transition-colors hover:bg-hairline disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Trocar
          </button>
        </div>
      </div>
    </article>
  );
}
