import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Plus,
  ShieldAlert,
  Sprout,
  Trash2,
} from 'lucide-react';
import { ALLERGEN_LABELS, DAY_LABELS, FIRST_FOOD_CATEGORY_LABELS } from '../lib/constants';
import { FEEDING_GUIDES } from '../lib/feedingGuides';
import {
  FIRST_FOODS_CATALOG,
  FIRST_FOOD_CATEGORIES,
  TOP_9_ALLERGENS,
  getTriedAllergenExposures,
} from '../lib/firstFoods';
import { getDetailedFirstFoodGuide } from '../lib/firstFoodsGuides';
import { FeedingGuidesPanel } from './FeedingGuidesPanel';
import type {
  CustomFirstFood,
  FirstFoodCategory,
  Recipe,
  TriedFoodEntry,
  TriedFoodReaction,
} from '../types/recipe';

type FilterMode = 'all' | 'to_try' | 'in_plan' | 'tried' | 'allergens';
type IntroSection = 'foods' | 'guides';

export interface FirstFoodsViewProps {
  plannedRecipes: Recipe[];
  triedFoods: Record<string, TriedFoodEntry>;
  customFirstFoods: CustomFirstFood[];
  onToggleFood: (foodId: string) => void;
  onIncrementExposure: (foodId: string) => void;
  onSetReaction: (foodId: string, reaction: TriedFoodReaction) => void;
  onAddCustomFood: (name: string, category: FirstFoodCategory) => void;
  onRemoveCustomFood: (id: string) => void;
  onOpenCook: (recipeId: string) => void;
}

const REACTION_OPTIONS: Array<{
  key: TriedFoodReaction;
  label: string;
  activeClass: string;
}> = [
  { key: 'loved', label: 'Adorou', activeClass: 'bg-[#26593E] text-white' },
  { key: 'neutral', label: 'Aceitou', activeClass: 'bg-[#555E56] text-white' },
  { key: 'watch', label: 'Vigiar', activeClass: 'bg-[#B84323] text-white' },
];

export function FirstFoodsView({
  plannedRecipes,
  triedFoods,
  customFirstFoods,
  onToggleFood,
  onIncrementExposure,
  onSetReaction,
  onAddCustomFood,
  onRemoveCustomFood,
  onOpenCook,
}: FirstFoodsViewProps) {
  const [section, setSection] = useState<IntroSection>('foods');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [expandedFoodIds, setExpandedFoodIds] = useState<Record<string, boolean>>({});
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] =
    useState<FirstFoodCategory>('Fruits');
  const [exportedReport, setExportedReport] = useState(false);

  const toggleFoodGuide = (foodId: string) => {
    setExpandedFoodIds((prev) => ({ ...prev, [foodId]: !prev[foodId] }));
  };

  const foodPlanMatches = useMemo(() => {
    const map = new Map<string, Array<{ label: string; recipeId: string }>>();
    const uniqueRecipes: Array<{ recipe: Recipe; dayIdx: number }> = [];
    const seenRecipeIds = new Set<string>();

    plannedRecipes.forEach((recipe, idx) => {
      if (seenRecipeIds.has(recipe.id)) return;
      seenRecipeIds.add(recipe.id);
      uniqueRecipes.push({ recipe, dayIdx: idx });
    });

    for (const food of FIRST_FOODS_CATALOG) {
      const matches: Array<{ label: string; recipeId: string }> = [];
      for (const { recipe, dayIdx } of uniqueRecipes) {
        const hasMatch = recipe.ingredients.some((ing) =>
          food.canonicalIds.includes(ing.canonical_id),
        );
        if (hasMatch) {
          const label =
            dayIdx < 7
              ? DAY_LABELS[dayIdx]
              : recipe.meal_slot === 'breakfast'
                ? 'Peq.-almoço'
                : recipe.meal_slot === 'lunch'
                  ? 'Almoço'
                  : recipe.meal_slot === 'snack'
                    ? 'Lanche'
                    : 'Refeição';
          matches.push({ label, recipeId: recipe.id });
        }
      }
      if (matches.length > 0) {
        map.set(food.id, matches.slice(0, 4));
      }
    }
    return map;
  }, [plannedRecipes]);

  const allergenExposures = useMemo(
    () => getTriedAllergenExposures(triedFoods),
    [triedFoods],
  );
  const triedAllergensCount = TOP_9_ALLERGENS.filter(
    (a) => allergenExposures[a] > 0,
  ).length;
  const followUpAllergens = TOP_9_ALLERGENS.filter(
    (a) => allergenExposures[a] > 0 && allergenExposures[a] < 3,
  );

  const totalCount = FIRST_FOODS_CATALOG.length + customFirstFoods.length;
  const triedCount =
    FIRST_FOODS_CATALOG.filter((f) => Boolean(triedFoods[f.id])).length +
    customFirstFoods.filter((c) => Boolean(triedFoods[c.id])).length;

  const untriedInPlanCount = FIRST_FOODS_CATALOG.filter(
    (f) => !triedFoods[f.id] && foodPlanMatches.has(f.id),
  ).length;

  const progressPct = totalCount > 0 ? Math.round((triedCount / totalCount) * 100) : 0;

  const handleExportSummary = async () => {
    const triedNames = FIRST_FOODS_CATALOG.filter((f) => Boolean(triedFoods[f.id])).map(
      (f) => {
        const entry = triedFoods[f.id];
        const react =
          entry.reaction === 'loved'
            ? 'Adorou'
            : entry.reaction === 'watch'
              ? 'Vigiar'
              : entry.reaction === 'neutral'
                ? 'Aceitou'
                : '';
        return `- ${f.name} (${entry.triedAt}${react ? `, ${react}` : ''})`;
      },
    );
    const customNames = customFirstFoods
      .filter((c) => Boolean(triedFoods[c.id]))
      .map((c) => `- ${c.name} (${triedFoods[c.id].triedAt})`);
    const allergenLines = TOP_9_ALLERGENS.map(
      (a) => `- ${ALLERGEN_LABELS[a]}: ${allergenExposures[a]}/3 exposições`,
    );

    const summary = [
      `MesaPequena — Registo de Introdução Alimentar (${new Date().toISOString().slice(0, 10)})`,
      `Total provados: ${triedCount}/${totalCount}`,
      ``,
      `9 Principais Alergénios:`,
      ...allergenLines,
      ``,
      `Alimentos já provados:`,
      ...triedNames,
      ...customNames,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setExportedReport(true);
      window.setTimeout(() => setExportedReport(false), 2500);
    } catch {
      setExportedReport(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onAddCustomFood(customName, customCategory);
    setCustomName('');
  };

  const categoriesWithItems = useMemo(() => {
    return FIRST_FOOD_CATEGORIES.map((category) => {
      const catalogItems = FIRST_FOODS_CATALOG.filter((food) => {
        if (food.category !== category) return false;
        const isTried = Boolean(triedFoods[food.id]);
        if (filter === 'to_try') return !isTried;
        if (filter === 'tried') return isTried;
        if (filter === 'in_plan') return foodPlanMatches.has(food.id) && !isTried;
        if (filter === 'allergens') return Boolean(food.allergen);
        return true;
      });

      const customItems = customFirstFoods.filter((c) => {
        if (c.category !== category) return false;
        const isTried = Boolean(triedFoods[c.id]);
        if (filter === 'to_try') return !isTried;
        if (filter === 'tried') return isTried;
        if (filter === 'in_plan' || filter === 'allergens') return false;
        return true;
      });

      return { category, catalogItems, customItems };
    }).filter((g) => g.catalogItems.length > 0 || g.customItems.length > 0);
  }, [filter, triedFoods, customFirstFoods, foodPlanMatches]);

  return (
    <section className="mx-auto max-w-md px-4 pt-1 pb-24">
      {/* Borderless Hairline Sub-Tabs */}
      <div className="grid grid-cols-2 border-b border-[#E3DDD1]">
        <button
          type="button"
          data-testid="intro-subtab-foods"
          onClick={() => setSection('foods')}
          aria-pressed={section === 'foods'}
          className={`relative inline-flex min-h-[46px] items-center justify-center gap-1.5 text-xs font-bold transition-colors ${
            section === 'foods'
              ? 'text-[#191E1A]'
              : 'text-[#555E56] hover:text-[#191E1A]'
          }`}
        >
          <Sprout className="h-4 w-4 text-[#26593E]" />
          100 Alimentos
          {section === 'foods' && (
            <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-[#26593E]" />
          )}
        </button>

        <button
          type="button"
          data-testid="intro-subtab-guides"
          onClick={() => setSection('guides')}
          aria-pressed={section === 'guides'}
          className={`relative inline-flex min-h-[46px] items-center justify-center gap-1.5 text-xs font-bold transition-colors ${
            section === 'guides'
              ? 'text-[#191E1A]'
              : 'text-[#555E56] hover:text-[#191E1A]'
          }`}
        >
          <BookOpen className="h-4 w-4 text-[#26593E]" />
          Guias ({FEEDING_GUIDES.length})
          {section === 'guides' && (
            <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-[#26593E]" />
          )}
        </button>
      </div>

      {section === 'guides' ? (
        <div className="pt-4">
          <FeedingGuidesPanel />
        </div>
      ) : (
        <>
          {/* Open Editorial Progress Header (zero nested boxes) */}
          <div className="border-b border-[#E3DDD1] py-4">
            <div className="flex items-end justify-between gap-2">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-display tabular-nums text-[34px] font-semibold leading-none text-[#191E1A]">
                    {progressPct}%
                  </span>
                  <span className="text-xs font-medium text-[#707870]">
                    concluído
                  </span>
                </div>
                <p
                  data-testid="first-foods-progress"
                  className="tabular-nums mt-1.5 text-xs font-semibold text-[#26593E]"
                >
                  Alimentos: {triedCount}/{totalCount} · Alergénios:{' '}
                  {triedAllergensCount}/9
                  {untriedInPlanCount > 0
                    ? ` · ${untriedInPlanCount} na ementa`
                    : ''}
                </p>
              </div>

              <button
                type="button"
                data-testid="export-first-foods-btn"
                onClick={handleExportSummary}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E3DDD1] bg-[#FCFBF8] px-3 text-xs font-semibold text-[#26593E] transition-colors hover:bg-[#EFEAE0]"
              >
                {exportedReport ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Exportar
                  </>
                )}
              </button>
            </div>

            <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#E3DDD1]">
              <div
                className="h-full rounded-full bg-[#26593E] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Compact 9-Allergen Typographic Grid */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#555E56]">
                  9 Principais Alergénios
                </span>
                <span className="text-[11px] font-medium text-[#707870]">
                  3 exposições
                </span>
              </div>

              <div className="grid grid-cols-3 gap-x-3 gap-y-2">
                {TOP_9_ALLERGENS.map((allergen) => {
                  const count = allergenExposures[allergen];
                  const stateColor =
                    count >= 3
                      ? 'text-[#26593E]'
                      : count > 0
                        ? 'text-[#B84323]'
                        : 'text-[#555E56]';

                  return (
                    <div
                      key={allergen}
                      data-testid={`allergen-exposure-${allergen}`}
                      className="flex items-center justify-between gap-1 text-xs"
                    >
                      <span className={`truncate font-medium ${stateColor}`}>
                        {ALLERGEN_LABELS[allergen].split(' ')[0]}
                      </span>
                      <span className={`tabular-nums shrink-0 font-bold ${stateColor}`}>
                        {count}/3
                      </span>
                    </div>
                  );
                })}
              </div>

              {followUpAllergens.length > 0 && (
                <p
                  data-testid="allergen-followup-reminder"
                  className="mt-3 border-l-[3px] border-[#B84323] bg-[#FAECE6]/70 px-3 py-1.5 text-xs font-semibold text-[#671E0B]"
                >
                  Repetir (2.ª/3.ª dose):{' '}
                  {followUpAllergens
                    .map(
                      (a) =>
                        `${ALLERGEN_LABELS[a].split(' ')[0]} (${allergenExposures[a]}/3)`,
                    )
                    .join(' · ')}
                </p>
              )}
            </div>
          </div>

          {/* Filter Strip + Collapsible +Alimento Trigger */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-[#E3DDD1] py-2">
            <button
              type="button"
              data-testid="toggle-custom-food-btn"
              onClick={() => setAddFormOpen((v) => !v)}
              aria-expanded={addFormOpen}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-bold transition-colors ${
                addFormOpen
                  ? 'bg-[#191E1A] text-white'
                  : 'border border-[#E3DDD1] bg-[#FCFBF8] text-[#26593E]'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              Alimento
            </button>

            {(
              [
                { key: 'all', label: `Todos (${totalCount})` },
                { key: 'to_try', label: 'Por Provar' },
                { key: 'in_plan', label: `Na Ementa (${untriedInPlanCount})` },
                { key: 'tried', label: 'Provados' },
                { key: 'allergens', label: 'Alergénios' },
              ] as Array<{ key: FilterMode; label: string }>
            ).map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  data-testid={`first-foods-filter-${tab.key}`}
                  onClick={() => setFilter(tab.key)}
                  className={`min-h-[44px] shrink-0 rounded-xl px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#26593E] text-white'
                      : 'text-[#555E56] hover:bg-[#EFEAE0]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Collapsible Add Custom Food Form */}
          {addFormOpen && (
            <form
              onSubmit={handleSubmit}
              className="space-y-2.5 border-b border-[#E3DDD1] py-3"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Adicionar alimento personalizado…"
                  aria-label="Nome do alimento personalizado"
                  className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#E3DDD1] bg-[#FCFBF8] px-3.5 text-sm text-[#191E1A] placeholder:text-[#707870] focus:border-[#26593E] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Adicionar alimento personalizado"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#26593E] text-white hover:bg-[#1D4630]"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>

              <div
                role="radiogroup"
                aria-label="Categoria do alimento personalizado"
                className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
              >
                {FIRST_FOOD_CATEGORIES.map((cat) => {
                  const selected = customCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setCustomCategory(cat)}
                      className={`min-h-[44px] shrink-0 rounded-xl px-3 text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-[#26593E] text-white'
                          : 'border border-[#E3DDD1] bg-[#FCFBF8] text-[#555E56]'
                      }`}
                    >
                      {FIRST_FOOD_CATEGORY_LABELS[cat]}
                    </button>
                  );
                })}
              </div>
            </form>
          )}

          {/* Category Lists directly on Open Canvas */}
          {categoriesWithItems.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#555E56]">
              Ainda não existem alimentos para este filtro.
            </div>
          ) : (
            <div className="flex flex-col gap-6 pt-4">
              {categoriesWithItems.map(({ category, catalogItems, customItems }) => (
                <div key={category}>
                  <div className="flex items-baseline justify-between border-b border-[#E3DDD1] pb-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#555E56]">
                      {FIRST_FOOD_CATEGORY_LABELS[category]}
                    </h3>
                    <span className="tabular-nums text-xs font-medium text-[#707870]">
                      {catalogItems.length + customItems.length}
                    </span>
                  </div>

                  <ul className="divide-y divide-[#E3DDD1]/85">
                    {catalogItems.map((food) => {
                      const entry = triedFoods[food.id];
                      const isTried = Boolean(entry);
                      const planDays = foodPlanMatches.get(food.id);
                      const exposures = entry?.exposures ?? (isTried ? 1 : 0);
                      const foodGuide = getDetailedFirstFoodGuide(food);
                      const isGuideOpen = Boolean(expandedFoodIds[food.id]);

                      return (
                        <li
                          key={food.id}
                          data-testid={`first-food-row-${food.id}`}
                          className="py-2.5"
                        >
                          <div className="flex items-start gap-1">
                            {/* 44x44px hit box around 22x22px checkbox */}
                            <button
                              type="button"
                              data-testid={`first-food-toggle-${food.id}`}
                              onClick={() => onToggleFood(food.id)}
                              aria-pressed={isTried}
                              aria-label={`Marcar ${food.name} como ${isTried ? 'não provado' : 'provado'}`}
                              className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                            >
                              <span
                                className={`flex h-[22px] w-[22px] items-center justify-center rounded-md border transition-colors ${
                                  isTried
                                    ? 'border-[#26593E] bg-[#26593E] text-white'
                                    : 'border-[#CEC5B4] bg-[#FCFBF8]'
                                }`}
                              >
                                {isTried && (
                                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                                )}
                              </span>
                            </button>

                            <div className="min-w-0 flex-1 pt-2">
                              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                <span
                                  className={`text-[15px] font-semibold leading-snug ${
                                    isTried ? 'text-[#26593E]' : 'text-[#191E1A]'
                                  }`}
                                >
                                  {food.name}
                                </span>
                                {food.ptName && food.ptName !== food.name && (
                                  <span className="text-xs text-[#707870]">
                                    ({food.ptName})
                                  </span>
                                )}
                              </div>

                              {(food.allergen || foodGuide.chokingRisk === 'high') && (
                                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                                  {food.allergen && (
                                    <span className="inline-flex items-center gap-1 text-[#B84323]">
                                      <ShieldAlert className="h-3 w-3 shrink-0" />
                                      {ALLERGEN_LABELS[food.allergen]}
                                    </span>
                                  )}
                                  {foodGuide.chokingRisk === 'high' && (
                                    <span className="inline-flex items-center gap-1 text-[#8D5000]">
                                      <AlertTriangle className="h-3 w-3 shrink-0" />
                                      Corte seguro
                                    </span>
                                  )}
                                </p>
                              )}

                              <p className="mt-1 text-xs leading-relaxed text-[#555E56]">
                                <strong className="font-semibold text-[#191E1A]">
                                  6–9m:{' '}
                                </strong>
                                {food.prep6m}
                              </p>
                            </div>

                            {/* 44x44px Guide Disclosure Chevron */}
                            <button
                              type="button"
                              data-testid={`first-food-guide-btn-${food.id}`}
                              onClick={() => toggleFoodGuide(food.id)}
                              aria-expanded={isGuideOpen}
                              aria-label={`Detalhes de ${food.name}`}
                              className="-mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#555E56] transition-colors hover:bg-[#EFEAE0] hover:text-[#191E1A]"
                            >
                              {isGuideOpen ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </button>
                          </div>

                          {isGuideOpen && (
                            <div
                              data-testid={`first-food-guide-detail-${food.id}`}
                              className="mt-1.5 ml-9 space-y-2 border-l-2 border-[#E3DDD1] pl-3.5 text-xs"
                            >
                              <p className="leading-relaxed text-[#191E1A]">
                                <strong className="font-bold text-[#26593E]">9–12m: </strong>
                                {foodGuide.prep9m}
                              </p>
                              <p className="leading-relaxed text-[#191E1A]">
                                <strong className="font-bold text-[#26593E]">12m+: </strong>
                                {foodGuide.prep12m}
                              </p>
                              <p className="leading-relaxed text-[#555E56]">
                                <strong className="font-bold text-[#191E1A]">
                                  Nutrição:{' '}
                                </strong>
                                {foodGuide.nutritionTip}
                              </p>
                              {foodGuide.chokingNote && (
                                <p className="border-l-2 border-[#B84323] bg-[#FAECE6]/70 py-1 pr-2 pl-2.5 text-[11px] font-medium leading-relaxed text-[#671E0B]">
                                  <strong>Segurança: </strong>
                                  {foodGuide.chokingNote}
                                </p>
                              )}
                              {foodGuide.pairings.length > 0 && (
                                <p className="text-[11px] text-[#555E56]">
                                  <strong className="font-semibold text-[#191E1A]">
                                    Combina com:{' '}
                                  </strong>
                                  {foodGuide.pairings.join(', ')}
                                </p>
                              )}
                            </div>
                          )}

                          {planDays && planDays.length > 0 && (
                            <div className="mt-2 ml-9 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#555E56]">
                                <CalendarCheck className="h-3.5 w-3.5 text-[#26593E]" />
                                Na ementa:
                              </span>
                              {planDays.map((m, idx) => (
                                <button
                                  key={`${m.recipeId}-${idx}`}
                                  type="button"
                                  onClick={() => onOpenCook(m.recipeId)}
                                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#D5E2D8] px-3 text-xs font-semibold text-[#26593E] transition-colors hover:bg-[#E6EFE9]"
                                >
                                  {m.label} →
                                </button>
                              ))}
                            </div>
                          )}

                          {isTried && (
                            <div className="mt-2 ml-9 flex flex-wrap items-center gap-1.5">
                              {REACTION_OPTIONS.map((opt) => (
                                <button
                                  key={opt.key}
                                  type="button"
                                  onClick={() => onSetReaction(food.id, opt.key)}
                                  className={`min-h-[44px] rounded-xl px-3 text-xs font-semibold transition-colors ${
                                    entry?.reaction === opt.key
                                      ? opt.activeClass
                                      : 'border border-[#E3DDD1] bg-[#FCFBF8] text-[#555E56]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}

                              {food.allergen && (
                                <button
                                  type="button"
                                  data-testid={`exposure-btn-${food.id}`}
                                  onClick={() => onIncrementExposure(food.id)}
                                  className="tabular-nums min-h-[44px] rounded-xl border border-[#C5DBC9] bg-[#E6EFE9] px-3 text-xs font-bold text-[#26593E]"
                                >
                                  Dia {exposures}/3 +
                                </button>
                              )}

                              <span className="ml-auto text-[11px] text-[#707870]">
                                {entry?.triedAt}
                              </span>
                            </div>
                          )}
                        </li>
                      );
                    })}

                    {customItems.map((item) => {
                      const entry = triedFoods[item.id];
                      const isTried = Boolean(entry);
                      return (
                        <li
                          key={item.id}
                          className="flex min-h-[52px] items-center gap-1 py-1.5"
                        >
                          <button
                            type="button"
                            onClick={() => onToggleFood(item.id)}
                            aria-pressed={isTried}
                            aria-label={`Marcar ${item.name} como ${isTried ? 'não provado' : 'provado'}`}
                            className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                          >
                            <span
                              className={`flex h-[22px] w-[22px] items-center justify-center rounded-md border ${
                                isTried
                                  ? 'border-[#26593E] bg-[#26593E] text-white'
                                  : 'border-[#CEC5B4] bg-[#FCFBF8]'
                              }`}
                            >
                              {isTried && (
                                <Check className="h-3.5 w-3.5" strokeWidth={3} />
                              )}
                            </span>
                          </button>
                          <span className="flex-1 text-[15px] font-medium text-[#191E1A]">
                            {item.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveCustomFood(item.id)}
                            aria-label={`Remover ${item.name}`}
                            className="flex h-11 w-11 items-center justify-center rounded-xl text-[#707870] hover:bg-[#FAECE6] hover:text-[#B84323]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
