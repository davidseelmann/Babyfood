import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Heart,
  PlayCircle,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import {
  APPLIANCE_META,
  getAppliancePrepTip,
  getRecipeAppliances,
} from '../lib/appliances';
import { BRACKET_KEYS, BRACKET_META, DAY_LABELS } from '../lib/constants';
import { formatIsoWeekRangePt, formatStepText } from '../lib/formatters';
import {
  getRecipeBatchMultiplier,
  getRecipeEffectiveScaleFactor,
  roundMetricQuantity,
} from '../lib/groceryAggregator';
import { formatKitchenQuantity } from '../lib/kitchenMeasures';
import { resolveAssetUrl } from '../lib/storage';
import { useWakeLock } from '../hooks/useWakeLock';
import { ChildPrepCard } from './ChildPrepCard';
import { HandsFreeCookModal } from './HandsFreeCookModal';
import type {
  FirstFoodItem,
  HouseholdConfig,
  Recipe,
  RecipeDifficulty,
  WeekSlotKey,
} from '../types/recipe';

const DIFFICULTY_LABELS: Record<RecipeDifficulty, string> = {
  simples: 'Simples',
  media: 'Média',
  elaborada: 'Elaborada',
};

interface CookViewProps {
  activeWeek: WeekSlotKey;
  activeWeekId: string;
  recipe: Recipe;
  plannedRecipes: Recipe[];
  household: HouseholdConfig;
  prepChecked: Record<string, boolean>;
  stepsChecked: Record<number, boolean>;
  untriedFoods: FirstFoodItem[];
  isFavorite: boolean;
  savedBatchDoses?: number;
  onSetBatchDoses: (doses: number) => void;
  onToggleFavorite: (recipeId: string) => void;
  onSelectRecipe: (recipeId: string) => void;
  onTogglePrepIngredient: (canonicalId: string) => void;
  onToggleCookStep: (stepOrder: number) => void;
  onMarkMealFoodsTried: (recipe: Recipe) => void;
  onOpenHousehold?: () => void;
  onBackToPlan: () => void;
}

export function CookView({
  activeWeek,
  activeWeekId,
  recipe,
  plannedRecipes,
  household,
  prepChecked,
  stepsChecked,
  untriedFoods,
  isFavorite,
  savedBatchDoses,
  onSetBatchDoses,
  onToggleFavorite,
  onSelectRecipe,
  onTogglePrepIngredient,
  onToggleCookStep,
  onMarkMealFoodsTried,
  onOpenHousehold,
  onBackToPlan,
}: CookViewProps) {
  const wakeLock = useWakeLock();
  const [handsFreeOpen, setHandsFreeOpen] = useState(false);
  const [cookToast, setCookToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const defaultBatchDoses = getRecipeBatchMultiplier(recipe);
  const batchDoses = savedBatchDoses ?? defaultBatchDoses;

  useEffect(() => {
    setHandsFreeOpen(false);
  }, [activeWeekId]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    setCookToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setCookToast(null);
      toastTimerRef.current = null;
    }, 2400);
  };

  const handleToggleWakeLock = async () => {
    const result = await wakeLock.toggle();
    if (result === 'activated') {
      showToast('Ecrã sempre ligado');
    } else if (result === 'deactivated') {
      showToast('Ecrã sempre ligado desativado');
    } else if (result === 'unsupported') {
      showToast('Ecrã sempre ligado não suportado neste navegador');
    } else {
      showToast('Não foi possível manter o ecrã ligado');
    }
  };

  const scaleFactor = getRecipeEffectiveScaleFactor(
    household,
    recipe,
    batchDoses,
  );
  const showBabyNewFoods =
    untriedFoods.length > 0 &&
    (household.activeBrackets.includes('6_9m') ||
      household.activeBrackets.includes('9_12m'));
  const weekRangeLabel = formatIsoWeekRangePt(activeWeekId);
  const appliances = getRecipeAppliances(recipe);

  const orderedBrackets = BRACKET_KEYS.filter((k) =>
    household.activeBrackets.includes(k),
  );
  const householdSummary =
    orderedBrackets.length === 0
      ? `${household.adults}A · Adultos`
      : `${household.adults}A · ${orderedBrackets
          .map((k) => BRACKET_META[k].shortLabel)
          .join(', ')}`;

  const jumpTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section className="mx-auto max-w-md pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
      <span data-testid="cook-week-context" className="sr-only">
        {activeWeek === 'next' ? 'Próx.' : 'Atual'} · {weekRangeLabel}
      </span>

      {/* Dedicated 52px Sticky Kitchen Top Bar (replaces global brand header + bottom bar) */}
      <header className="sticky top-0 z-30 border-b border-hairline bg-canvas pt-[env(safe-area-inset-top)]">
        <div className="flex min-h-[52px] items-center justify-between gap-2 px-4">
          <button
            type="button"
            onClick={onBackToPlan}
            aria-label="Voltar à Ementa"
            className="-ml-2 inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl px-2 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Ementa</span>
          </button>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              data-testid="cook-favorite-btn"
              onClick={() => onToggleFavorite(recipe.id)}
              aria-pressed={isFavorite}
              aria-label={
                isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'
              }
              title={isFavorite ? 'Remover favorito' : 'Marcar favorito'}
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                isFavorite
                  ? 'bg-signal-danger-soft text-signal-danger'
                  : 'text-ink-secondary hover:bg-subtle hover:text-ink'
              }`}
            >
              <Heart className="h-[18px] w-[18px]" fill={isFavorite ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              data-testid="wake-lock-btn"
              onClick={handleToggleWakeLock}
              aria-pressed={wakeLock.isActive}
              aria-label={
                wakeLock.isActive
                  ? 'Desativar ecrã sempre ligado'
                  : 'Manter ecrã ligado'
              }
              title={wakeLock.isActive ? 'Ecrã ligado' : 'Manter ecrã ligado'}
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                wakeLock.isActive
                  ? 'bg-accent text-white'
                  : 'text-ink-secondary hover:bg-subtle hover:text-ink'
              } ${!wakeLock.isSupported ? 'opacity-50' : ''}`}
            >
              <Sun className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              data-testid="hands-free-launch-btn"
              onClick={() => setHandsFreeOpen(true)}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-ink px-3 text-[13px] font-bold text-white transition-colors hover:bg-ink-secondary active:scale-[0.98]"
            >
              <PlayCircle className="h-4 w-4 text-kitchen-accent-light" />
              <span className="whitespace-nowrap">Mãos livres</span>
            </button>
          </div>
        </div>
      </header>

      {/* Slim Day Switcher Strip */}
      {plannedRecipes.length > 0 && (
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-hairline bg-canvas px-4 py-1">
          {plannedRecipes.map((r, idx) => {
            const active = r.id === recipe.id;
            return (
              <button
                key={`${idx}-${r.id}`}
                type="button"
                onClick={() => onSelectRecipe(r.id)}
                className={`min-h-[44px] min-w-[44px] shrink-0 rounded-xl px-2 text-[13px] font-semibold transition-colors ${
                  active
                    ? 'bg-accent text-white'
                    : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                }`}
              >
                {DAY_LABELS[idx] ?? `D${idx + 1}`}
              </button>
            );
          })}
        </div>
      )}

      {/* Compact Editorial Dish Hero (keeps ChildPrepCard clearly visible above the fold) */}
      <div className="border-b border-hairline px-4 pt-3.5 pb-1">
        <div className="flex items-start gap-3">
          <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl border border-hairline/70 bg-subtle">
            <img
              src={resolveAssetUrl(recipe.image_url)}
              alt={recipe.title}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium text-ink-secondary">
              <span className="tabular-nums font-bold text-ink">
                {recipe.prep_minutes + recipe.cook_minutes} min
              </span>
              <span>·</span>
              <span className="tabular-nums">
                {recipe.prep_minutes}m + {recipe.cook_minutes}m
              </span>
              {recipe.difficulty && (
                <>
                  <span>·</span>
                  <span
                    data-testid="cook-difficulty-badge"
                    className="font-bold text-accent"
                  >
                    {DIFFICULTY_LABELS[recipe.difficulty]}
                  </span>
                </>
              )}
              {batchDoses > 1 && (
                <>
                  <span>·</span>
                  <span
                    data-testid="cook-batch-badge"
                    className="tabular-nums font-bold text-accent"
                  >
                    {batchDoses} doses família
                  </span>
                </>
              )}
            </div>

            <h2 className="font-display mt-1 text-[19px] font-bold leading-snug text-ink">
              {recipe.title}
            </h2>
          </div>
        </div>

        {onOpenHousehold && (
          <button
            type="button"
            data-testid="cook-household-trigger"
            onClick={onOpenHousehold}
            className="-ml-2 mt-0.5 inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2 text-[13px] font-semibold text-accent transition-colors hover:bg-subtle"
          >
            <span className="tabular-nums">Para {householdSummary}</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* 3-Button Quick Section Jump Strip */}
      <div className="grid grid-cols-3 border-b border-hairline bg-subtle/40 px-2">
        <button
          type="button"
          onClick={() => jumpTo('cook-section-prep')}
          className="min-h-[44px] text-[13px] font-semibold text-ink-secondary transition-colors hover:text-accent"
        >
          Corte por idade
        </button>
        <button
          type="button"
          onClick={() => jumpTo('cook-section-ingredients')}
          className="min-h-[44px] text-[13px] font-semibold text-ink-secondary transition-colors hover:text-accent"
        >
          Ingredientes
        </button>
        <button
          type="button"
          onClick={() => jumpTo('cook-section-steps')}
          className="min-h-[44px] text-[13px] font-semibold text-ink-secondary transition-colors hover:text-accent"
        >
          Passos ({recipe.steps.length})
        </button>
      </div>

      {/* Kitchen-First Content Flow: Baby Cuts -> New Foods -> Ingredients -> Steps -> Notes */}
      <div className="flex flex-col gap-6 px-4 pt-4">
        <ChildPrepCard
          activeBrackets={household.activeBrackets}
          adaptations={recipe.age_adaptations}
        />

        {showBabyNewFoods && (
          <div
            data-testid="cook-new-foods-banner"
            className="flex items-center justify-between gap-3 rounded-r-xl border-l-[3px] border-accent bg-accent-soft/75 py-2.5 pr-3 pl-3.5"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-accent">
                Novos alimentos para provar
              </p>
              <p className="mt-0.5 line-clamp-2 text-[13px] font-medium text-ink">
                {untriedFoods.map((f) => f.name).join(', ')}
              </p>
            </div>
            <button
              type="button"
              data-testid="mark-meal-foods-tried-btn"
              onClick={() => onMarkMealFoodsTried(recipe)}
              className="min-h-[44px] shrink-0 rounded-xl bg-accent px-3.5 text-[13px] font-bold text-white transition-colors hover:bg-accent-hover"
            >
              Marcar provados
            </button>
          </div>
        )}

        {/* Scaled Ingredients Ledger */}
        <div id="cook-section-ingredients" className="scroll-mt-16">
          <div className="flex items-baseline justify-between gap-2 border-b border-hairline pb-1.5">
            <h3 className="font-display text-[19px] font-bold text-ink">
              Ingredientes
            </h3>
            <span
              data-testid="cook-scale-summary"
              className="tabular-nums text-[13px] font-medium text-ink-muted"
            >
              {batchDoses > 1
                ? `${batchDoses} doses família (${scaleFactor.toFixed(1)}×)`
                : `${scaleFactor.toFixed(2)}× receita`}
            </span>
          </div>

          {(defaultBatchDoses > 1 || batchDoses > 1) && (
            <div
              data-testid="cook-batch-selector"
              className="mt-2.5 flex items-center justify-between gap-3 border-b border-hairline pb-2.5"
            >
              <span className="text-[13px] font-semibold text-ink-secondary">
                Doses família
              </span>
              <div
                role="group"
                aria-label="Escolher número de doses familiares"
                className="grid grid-cols-4 rounded-xl bg-subtle p-0.5"
              >
                {[1, 2, 3, 4].map((doses) => {
                  const active = batchDoses === doses;
                  return (
                    <button
                      key={doses}
                      type="button"
                      data-testid={`cook-batch-${doses}x`}
                      onClick={() => onSetBatchDoses(doses)}
                      aria-pressed={active}
                      className={`tabular-nums min-h-[44px] min-w-[44px] rounded-[10px] px-2 text-[13px] font-bold transition-colors ${
                        active
                          ? 'bg-elevated text-accent shadow-xs'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {doses}×
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <ul className="divide-y divide-hairline">
            {recipe.ingredients.map((ing) => {
              const checked = Boolean(prepChecked[ing.canonical_id]);
              const scaledQty = roundMetricQuantity(
                ing.quantity * scaleFactor,
                ing.unit,
              );
              const measure = formatKitchenQuantity(
                ing.canonical_id,
                scaledQty,
                ing.unit,
              );
              return (
                <li
                  key={ing.canonical_id}
                  data-testid={`cook-ingredient-${ing.canonical_id}`}
                >
                  <button
                    type="button"
                    onClick={() => onTogglePrepIngredient(ing.canonical_id)}
                    aria-pressed={checked}
                    className={`flex min-h-[52px] w-full items-center justify-between gap-3 py-2.5 text-left transition-opacity active:bg-subtle/60 ${
                      checked ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border transition-colors ${
                          checked
                            ? 'border-accent bg-accent text-white'
                            : 'border-border-strong bg-elevated'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <span
                        className={`text-[15px] font-medium leading-snug ${
                          checked ? 'text-ink-muted line-through' : 'text-ink'
                        }`}
                      >
                        {ing.name}
                      </span>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`tabular-nums block text-[14px] font-bold ${
                          checked ? 'text-ink-muted line-through' : 'text-accent'
                        }`}
                      >
                        {measure.primary}
                      </span>
                      {measure.metricHint && (
                        <span className="tabular-nums block text-[11px] font-medium text-ink-muted">
                          {measure.metricHint}
                        </span>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Open-Canvas Preparation Steps */}
        <div id="cook-section-steps" className="scroll-mt-16">
          <div className="flex items-baseline justify-between border-b border-hairline pb-1.5">
            <h3 className="font-display text-[19px] font-bold text-ink">
              Preparação
            </h3>
            <span className="tabular-nums text-[13px] font-medium text-ink-muted">
              {recipe.steps.length} passos
            </span>
          </div>

          <div className="divide-y divide-hairline">
            {recipe.steps.map((step) => {
              const done = Boolean(stepsChecked[step.order]);
              const displayText = formatStepText(step);

              if (step.is_seasoning_split_point) {
                return (
                  <button
                    key={step.order}
                    type="button"
                    data-testid="seasoning-split-banner"
                    onClick={() => onToggleCookStep(step.order)}
                    aria-pressed={done}
                    className={`my-2 w-full rounded-r-xl border-l-[3px] border-signal-danger bg-signal-danger-soft px-3.5 py-3.5 text-left transition-opacity ${
                      done ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="mb-1.5 flex items-center gap-2">
                      <span className="font-display tabular-nums text-base font-bold text-signal-danger">
                        {String(step.order).padStart(2, '0')}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-signal-danger">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Ponto de Separação do Sal
                      </span>
                    </div>
                    <p
                      className={`text-[15px] font-semibold leading-relaxed text-signal-danger-ink ${
                        done ? 'line-through' : ''
                      }`}
                    >
                      {displayText}
                    </p>
                  </button>
                );
              }

              return (
                <button
                  key={step.order}
                  type="button"
                  data-testid={`cook-step-${step.order}`}
                  onClick={() => onToggleCookStep(step.order)}
                  aria-pressed={done}
                  className={`flex min-h-[56px] w-full items-start gap-3 py-3.5 text-left transition-opacity active:bg-subtle/60 ${
                    done ? 'opacity-50' : ''
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors ${
                      done
                        ? 'bg-accent text-white'
                        : 'font-display tabular-nums text-accent'
                    }`}
                  >
                    {done ? (
                      <Check className="h-4 w-4" strokeWidth={3} />
                    ) : (
                      String(step.order).padStart(2, '0')
                    )}
                  </span>
                  <p
                    className={`text-[15px] leading-relaxed ${
                      done ? 'text-ink-muted line-through' : 'text-ink'
                    }`}
                  >
                    {displayText}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quiet Editorial Notes below steps */}
        {(recipe.chef_tip || appliances.length > 0) && (
          <div className="space-y-4 border-t border-hairline pt-4">
            {recipe.chef_tip && (
              <div
                data-testid="cook-chef-tip"
                className="border-l-2 border-border-strong pl-3.5"
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary">
                  Dica de Chef e Conservação
                </p>
                <p className="mt-1 text-[14px] leading-relaxed text-ink-secondary">
                  {recipe.chef_tip}
                </p>
              </div>
            )}

            {appliances.length > 0 && (
              <div
                data-testid="cook-appliance-tips"
                className="border-l-2 border-accent/50 pl-3.5"
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
                  Preparação Ninja (
                  {appliances.map((id) => APPLIANCE_META[id].shortLabel).join(' · ')})
                </p>
                <div className="mt-1 space-y-1.5">
                  {appliances.map((appId) => (
                    <p
                      key={appId}
                      className="text-[14px] leading-relaxed text-ink-secondary"
                    >
                      <strong className="font-semibold text-ink">
                        {APPLIANCE_META[appId].shortLabel}:{' '}
                      </strong>
                      {getAppliancePrepTip(recipe, appId)}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {handsFreeOpen && (
        <HandsFreeCookModal
          recipe={recipe}
          household={household}
          batchMultiplier={batchDoses}
          onClose={() => setHandsFreeOpen(false)}
        />
      )}

      {cookToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="cook-feedback-toast"
          className="pointer-events-none fixed inset-x-0 bottom-[calc(74px+env(safe-area-inset-bottom))] z-40 flex justify-center px-4"
        >
          <div className="rounded-full bg-ink px-4 py-2 text-[13px] font-semibold text-white shadow-md">
            {cookToast}
          </div>
        </div>
      )}
    </section>
  );
}
