import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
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
import { DAY_LABELS } from '../lib/constants';
import { formatIsoWeekRangePt, formatStepText } from '../lib/formatters';
import {
  formatQuantity,
  getRecipeScaleFactor,
  roundMetricQuantity,
} from '../lib/groceryAggregator';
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
  onToggleFavorite: (recipeId: string) => void;
  onSelectRecipe: (recipeId: string) => void;
  onTogglePrepIngredient: (canonicalId: string) => void;
  onToggleCookStep: (stepOrder: number) => void;
  onMarkMealFoodsTried: (recipe: Recipe) => void;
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
  onToggleFavorite,
  onSelectRecipe,
  onTogglePrepIngredient,
  onToggleCookStep,
  onMarkMealFoodsTried,
  onBackToPlan,
}: CookViewProps) {
  const wakeLock = useWakeLock();
  const [handsFreeOpen, setHandsFreeOpen] = useState(false);

  useEffect(() => {
    setHandsFreeOpen(false);
  }, [activeWeekId]);

  const scaleFactor = getRecipeScaleFactor(household, recipe.base_servings);
  const showBabyNewFoods =
    untriedFoods.length > 0 &&
    (household.activeBrackets.includes('6_9m') ||
      household.activeBrackets.includes('9_12m'));
  const weekRangeLabel = formatIsoWeekRangePt(activeWeekId);
  const appliances = getRecipeAppliances(recipe);

  return (
    <section className="mx-auto max-w-md pb-36">
      <span data-testid="cook-week-context" className="sr-only">
        {activeWeek === 'next' ? 'Próx.' : 'Atual'} · {weekRangeLabel}
      </span>

      {/* Slim 44px Meal Switcher Strip */}
      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-[#E3DDD1] bg-[#F7F4EE] px-4 py-1">
        <button
          type="button"
          onClick={onBackToPlan}
          aria-label="Voltar à Ementa"
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl pr-2.5 text-xs font-semibold text-[#191E1A] transition-colors hover:bg-[#EFEAE0]"
        >
          <ArrowLeft className="h-4 w-4" />
          Ementa
        </button>

        <span className="h-4 w-px shrink-0 bg-[#E3DDD1]" aria-hidden="true" />

        {plannedRecipes.map((r, idx) => {
          const active = r.id === recipe.id;
          return (
            <button
              key={`${idx}-${r.id}`}
              type="button"
              onClick={() => onSelectRecipe(r.id)}
              className={`min-h-[44px] min-w-[44px] shrink-0 rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#26593E] text-white'
                  : 'text-[#555E56] hover:bg-[#EFEAE0] hover:text-[#191E1A]'
              }`}
            >
              {DAY_LABELS[idx] ?? `D${idx + 1}`}
            </button>
          );
        })}
      </div>

      {/* Clean Dish Photo (zero overlaid text) */}
      <div className="aspect-[16/10] w-full overflow-hidden border-b border-[#E3DDD1] bg-[#EFEAE0]">
        <img
          src={resolveAssetUrl(recipe.image_url)}
          alt={recipe.title}
          className="h-full w-full object-cover"
        />
      </div>

      {/* High-Contrast Title, Timing & Utility Row on Open Canvas */}
      <div className="border-b border-[#E3DDD1] px-4 pt-3.5 pb-1.5">
        <div className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#555E56]">
          <span className="tabular-nums font-semibold text-[#191E1A]">
            {recipe.prep_minutes + recipe.cook_minutes} min
          </span>
          <span>·</span>
          <span className="tabular-nums">
            Prep {recipe.prep_minutes}m / Coz. {recipe.cook_minutes}m
          </span>
          {recipe.difficulty && (
            <>
              <span>·</span>
              <span
                data-testid="cook-difficulty-badge"
                className="font-semibold text-[#26593E]"
              >
                {DIFFICULTY_LABELS[recipe.difficulty]}
              </span>
            </>
          )}
        </div>

        <h2 className="font-display text-[23px] font-semibold leading-tight text-[#191E1A]">
          {recipe.title}
        </h2>

        <div className="mt-2 flex items-center justify-between gap-2">
          <button
            type="button"
            data-testid="cook-favorite-btn"
            onClick={() => onToggleFavorite(recipe.id)}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
            className={`-ml-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
              isFavorite
                ? 'bg-[#FAECE6] text-[#B84323]'
                : 'text-[#191E1A] hover:bg-[#EFEAE0]'
            }`}
          >
            <Heart className="h-4 w-4" fill={isFavorite ? 'currentColor' : 'none'} />
            Favorito
          </button>

          <button
            type="button"
            data-testid="wake-lock-btn"
            onClick={wakeLock.toggle}
            disabled={!wakeLock.isSupported}
            aria-pressed={wakeLock.isActive}
            className={`-mr-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-colors ${
              wakeLock.isActive
                ? 'bg-[#E6EFE9] text-[#26593E]'
                : 'text-[#191E1A] hover:bg-[#EFEAE0]'
            } disabled:opacity-60`}
          >
            <Sun className="h-4 w-4" />
            {wakeLock.isActive ? 'Ecrã ligado' : 'Manter ecrã ligado'}
          </button>
        </div>
      </div>

      {/* Kitchen-First Content Flow: New Foods -> Baby Cuts -> Ingredients -> Steps -> Notes */}
      <div className="flex flex-col gap-6 px-4 pt-4">
        {showBabyNewFoods && (
          <div
            data-testid="cook-new-foods-banner"
            className="flex items-center justify-between gap-3 border-l-[3px] border-[#26593E] bg-[#E6EFE9]/60 py-2.5 pr-3 pl-3.5"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#26593E]">
                Novos alimentos para provar
              </p>
              <p className="mt-0.5 line-clamp-2 text-xs font-medium text-[#191E1A]">
                {untriedFoods.map((f) => f.name).join(', ')}
              </p>
            </div>
            <button
              type="button"
              data-testid="mark-meal-foods-tried-btn"
              onClick={() => onMarkMealFoodsTried(recipe)}
              className="min-h-[44px] shrink-0 rounded-xl bg-[#26593E] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#1D4630]"
            >
              Marcar provados
            </button>
          </div>
        )}

        <ChildPrepCard
          activeBrackets={household.activeBrackets}
          adaptations={recipe.age_adaptations}
        />

        {/* Scaled Ingredients Ledger */}
        <div>
          <div className="flex items-baseline justify-between border-b border-[#E3DDD1] pb-1.5">
            <h3 className="font-display text-[19px] font-semibold text-[#191E1A]">
              Ingredientes
            </h3>
            <span className="tabular-nums text-xs font-medium text-[#707870]">
              {scaleFactor.toFixed(2)}× receita
            </span>
          </div>

          <ul className="divide-y divide-[#E3DDD1]/85">
            {recipe.ingredients.map((ing) => {
              const checked = Boolean(prepChecked[ing.canonical_id]);
              const scaledQty = roundMetricQuantity(
                ing.quantity * scaleFactor,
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
                    className={`flex min-h-[52px] w-full items-center justify-between gap-3 py-2.5 text-left transition-opacity active:bg-[#EFEAE0]/50 ${
                      checked ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border transition-colors ${
                          checked
                            ? 'border-[#26593E] bg-[#26593E] text-white'
                            : 'border-[#CEC5B4] bg-[#FCFBF8]'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <span
                        className={`text-[15px] font-medium leading-snug ${
                          checked ? 'text-[#707870] line-through' : 'text-[#191E1A]'
                        }`}
                      >
                        {ing.name}
                      </span>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 text-[14px] font-bold ${
                        checked ? 'text-[#707870] line-through' : 'text-[#26593E]'
                      }`}
                    >
                      {formatQuantity(scaledQty, ing.unit)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Open-Canvas Preparation Steps */}
        <div>
          <div className="flex items-baseline justify-between border-b border-[#E3DDD1] pb-1.5">
            <h3 className="font-display text-[19px] font-semibold text-[#191E1A]">
              Preparação
            </h3>
            <span className="tabular-nums text-xs font-medium text-[#707870]">
              {recipe.steps.length} passos
            </span>
          </div>

          <div className="divide-y divide-[#E3DDD1]/85">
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
                    className={`my-2 w-full border-l-[3px] border-[#B84323] bg-[#FAECE6] px-3.5 py-3.5 text-left transition-opacity ${
                      done ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="mb-1.5 flex items-center gap-2">
                      <span className="font-display tabular-nums text-base font-semibold text-[#B84323]">
                        {String(step.order).padStart(2, '0')}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#B84323]">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Ponto de Separação do Sal
                      </span>
                    </div>
                    <p
                      className={`text-[15px] font-semibold leading-relaxed text-[#671E0B] ${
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
                  className={`flex min-h-[56px] w-full items-start gap-3 py-3.5 text-left transition-opacity active:bg-[#EFEAE0]/50 ${
                    done ? 'opacity-50' : ''
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                      done
                        ? 'bg-[#26593E] text-white'
                        : 'font-display tabular-nums text-[#26593E]'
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
                      done ? 'text-[#707870] line-through' : 'text-[#191E1A]'
                    }`}
                  >
                    {displayText}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quiet Editorial Notes below steps (Chef Tip & Appliances) */}
        {(recipe.chef_tip || appliances.length > 0) && (
          <div className="space-y-4 border-t border-[#E3DDD1] pt-4">
            {recipe.chef_tip && (
              <div
                data-testid="cook-chef-tip"
                className="border-l-2 border-[#CEC5B4] pl-3.5"
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#555E56]">
                  Dica de Chef &amp; Conservação
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#555E56]">
                  {recipe.chef_tip}
                </p>
              </div>
            )}

            {appliances.length > 0 && (
              <div
                data-testid="cook-appliance-tips"
                className="border-l-2 border-[#26593E]/45 pl-3.5"
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#26593E]">
                  Preparação Ninja ({appliances.map((id) => APPLIANCE_META[id].shortLabel).join(' · ')})
                </p>
                <div className="mt-1 space-y-1.5">
                  {appliances.map((appId) => (
                    <p key={appId} className="text-xs leading-relaxed text-[#555E56]">
                      <strong className="font-semibold text-[#191E1A]">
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

      {/* Docked Thumb-Zone Hands-Free CTA */}
      <div className="fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-30 border-t border-[#E3DDD1] bg-[#F7F4EE]/95 backdrop-blur-md">
        <div className="mx-auto max-w-md px-4 py-2">
          <button
            type="button"
            data-testid="hands-free-launch-btn"
            onClick={() => setHandsFreeOpen(true)}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#191E1A] px-4 text-sm font-bold text-white transition-colors hover:bg-[#2B332D] active:scale-[0.99]"
          >
            <PlayCircle className="h-4 w-4 text-[#9AC9AE]" />
            <span>Modo Mãos Livres</span>
          </button>
        </div>
      </div>

      {handsFreeOpen && (
        <HandsFreeCookModal
          recipe={recipe}
          onClose={() => setHandsFreeOpen(false)}
        />
      )}
    </section>
  );
}
