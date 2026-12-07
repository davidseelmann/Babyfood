import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Plus,
  ShieldAlert,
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
import { BottomSheet } from './BottomSheet';
import { FeedingGuidesPanel } from './FeedingGuidesPanel';
import type {
  Allergen,
  CustomFirstFood,
  DayPlan,
  FirstFoodCategory,
  MealSlotType,
  Recipe,
  TriedFoodEntry,
  TriedFoodReaction,
} from '../types/recipe';

type FilterMode = 'all' | 'to_try' | 'in_plan' | 'tried' | 'allergens';
type IntroSection = 'foods' | 'guides';

export interface FirstFoodsViewProps {
  plannedRecipes: Recipe[];
  weekGrid?: DayPlan[];
  triedFoods: Record<string, TriedFoodEntry>;
  customFirstFoods: CustomFirstFood[];
  onToggleFood: (foodId: string) => void;
  onIncrementExposure: (foodId: string) => void;
  onSetReaction: (foodId: string, reaction: TriedFoodReaction) => void;
  onAddCustomFood: (name: string, category: FirstFoodCategory) => void;
  onRemoveCustomFood: (id: string) => void;
  onOpenCook: (recipeId: string) => void;
}

const ALLERGEN_SHORT_LABELS: Record<Allergen, string> = {
  dairy: 'Leite',
  egg: 'Ovo',
  peanut: 'Amendoim',
  tree_nut: 'Fr. Secos',
  fish: 'Peixe',
  shellfish: 'Marisco',
  soy: 'Soja',
  wheat: 'Trigo',
  sesame: 'Sésamo',
};

const SLOT_SHORT_LABELS: Record<MealSlotType, string> = {
  breakfast: 'Peq.-alm.',
  lunch: 'Almoço',
  snack: 'Lanche',
  dinner: 'Jantar',
};

const REACTION_OPTIONS: Array<{
  key: TriedFoodReaction;
  label: string;
  activeClass: string;
}> = [
  { key: 'loved', label: 'Adorou', activeClass: 'bg-signal-ok text-white' },
  { key: 'neutral', label: 'Aceitou', activeClass: 'bg-ink-secondary text-white' },
  { key: 'watch', label: 'Vigiar', activeClass: 'bg-signal-danger text-white' },
];

export function FirstFoodsView({
  plannedRecipes,
  weekGrid,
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
  const [allergensOpen, setAllergensOpen] = useState(false);
  const [expandedFoodIds, setExpandedFoodIds] = useState<Record<string, boolean>>({});
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] =
    useState<FirstFoodCategory>('Fruits');
  const [exportedReport, setExportedReport] = useState(false);

  const toggleFoodGuide = (foodId: string) => {
    setExpandedFoodIds((prev) => ({ ...prev, [foodId]: !prev[foodId] }));
  };

  const foodPlanMatches = useMemo(() => {
    const map = new Map<string, Array<{ label: string; recipeId: string }>>();
    const recipeById = new Map(plannedRecipes.map((r) => [r.id, r]));

    const entries: Array<{ recipe: Recipe; label: string }> = [];
    const seenKeys = new Set<string>();

    if (weekGrid && weekGrid.length === 7) {
      const slotOrder: MealSlotType[] = ['dinner', 'lunch', 'breakfast', 'snack'];
      weekGrid.forEach((day, dayIdx) => {
        const dayShort = DAY_LABELS[dayIdx] ?? `D${dayIdx + 1}`;
        for (const slot of slotOrder) {
          const rid = day[slot];
          if (!rid) continue;
          const recipe = recipeById.get(rid);
          if (!recipe) continue;
          const key = `${rid}::${dayIdx}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          const label =
            slot === 'dinner'
              ? dayShort
              : `${dayShort} · ${SLOT_SHORT_LABELS[slot]}`;
          entries.push({ recipe, label });
        }
      });
    } else {
      plannedRecipes.forEach((recipe, idx) => {
        if (seenKeys.has(recipe.id)) return;
        seenKeys.add(recipe.id);
        const label =
          idx < 7
            ? DAY_LABELS[idx]
            : SLOT_SHORT_LABELS[recipe.meal_slot ?? 'dinner'];
        entries.push({ recipe, label });
      });
    }

    for (const food of FIRST_FOODS_CATALOG) {
      const matches: Array<{ label: string; recipeId: string }> = [];
      const seenRecipeForFood = new Set<string>();
      for (const { recipe, label } of entries) {
        if (seenRecipeForFood.has(recipe.id)) continue;
        const hasMatch = recipe.ingredients.some((ing) =>
          food.canonicalIds.includes(ing.canonical_id),
        );
        if (hasMatch) {
          seenRecipeForFood.add(recipe.id);
          matches.push({ label, recipeId: recipe.id });
        }
      }
      if (matches.length > 0) {
        map.set(food.id, matches.slice(0, 3));
      }
    }
    return map;
  }, [plannedRecipes, weekGrid]);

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
    setAddSheetOpen(false);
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
    <section className="mx-auto max-w-md px-4 pt-0.5 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
      {/* Borderless Hairline Sub-Tabs */}
      <div className="grid grid-cols-2 border-b border-hairline">
        <button
          type="button"
          data-testid="intro-subtab-foods"
          onClick={() => setSection('foods')}
          aria-pressed={section === 'foods'}
          className={`relative inline-flex min-h-[46px] items-center justify-center text-[13px] font-bold transition-colors ${
            section === 'foods' ? 'text-ink' : 'text-ink-muted hover:text-ink'
          }`}
        >
          100 Alimentos
          {section === 'foods' && (
            <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-accent" />
          )}
        </button>

        <button
          type="button"
          data-testid="intro-subtab-guides"
          onClick={() => setSection('guides')}
          aria-pressed={section === 'guides'}
          className={`relative inline-flex min-h-[46px] items-center justify-center text-[13px] font-bold transition-colors ${
            section === 'guides' ? 'text-ink' : 'text-ink-muted hover:text-ink'
          }`}
        >
          Guias ({FEEDING_GUIDES.length})
          {section === 'guides' && (
            <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-accent" />
          )}
        </button>
      </div>

      {section === 'guides' ? (
        <div className="pt-3.5">
          <FeedingGuidesPanel />
        </div>
      ) : (
        <>
          {/* Compact Editorial Progress Header */}
          <div className="border-b border-hairline py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="font-display tabular-nums text-[30px] font-bold leading-none text-ink">
                    {progressPct}%
                  </span>
                  <span className="tabular-nums text-[14px] font-semibold text-ink">
                    {triedCount}/{totalCount} provados
                  </span>
                </div>
                <p
                  data-testid="first-foods-progress"
                  className="tabular-nums mt-1 text-[12.5px] font-medium text-accent"
                >
                  {untriedInPlanCount > 0
                    ? `${untriedInPlanCount} por provar na ementa desta semana`
                    : `${triedAllergensCount}/9 alergénios introduzidos`}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  data-testid="export-first-foods-btn"
                  onClick={handleExportSummary}
                  aria-label={exportedReport ? 'Resumo copiado' : 'Exportar registo'}
                  title={exportedReport ? 'Copiado' : 'Exportar registo'}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
                >
                  {exportedReport ? (
                    <Check className="h-4 w-4 text-signal-ok" strokeWidth={2.5} />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  data-testid="toggle-custom-food-btn"
                  onClick={() => setAddSheetOpen(true)}
                  aria-expanded={addSheetOpen}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-accent-soft px-3 text-[13px] font-bold text-accent transition-colors hover:bg-hairline"
                >
                  <Plus className="h-4 w-4" />
                  Novo
                </button>
              </div>
            </div>

            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-hairline">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Collapsible 9-Allergen Disclosure Strip */}
            <div className="mt-2">
              <button
                type="button"
                data-testid="allergen-tracker-toggle"
                onClick={() => setAllergensOpen((v) => !v)}
                aria-expanded={allergensOpen}
                className="-mx-2 flex min-h-[44px] w-[calc(100%+1rem)] items-center justify-between gap-2 rounded-xl px-2 text-left transition-colors hover:bg-subtle/60"
              >
                <span className="min-w-0 truncate text-[13px] font-semibold text-ink-secondary">
                  <strong className="tabular-nums text-ink">
                    9 Alergénios: {triedAllergensCount}/9
                  </strong>
                  {followUpAllergens.length > 0 && (
                    <span className="text-signal-danger">
                      {' '}
                      · Repetir:{' '}
                      {followUpAllergens
                        .map(
                          (a) =>
                            `${ALLERGEN_SHORT_LABELS[a]} ${allergenExposures[a]}/3`,
                        )
                        .join(', ')}
                    </span>
                  )}
                </span>
                {allergensOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-ink-secondary" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-ink-secondary" />
                )}
              </button>

              {allergensOpen && (
                <div className="mt-2 border-t border-hairline pt-2.5">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary">
                      Exposição aos 9 Alergénios
                    </span>
                    <span className="text-[12px] font-medium text-ink-muted">
                      Meta: 3 doses
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-x-3 gap-y-2">
                    {TOP_9_ALLERGENS.map((allergen) => {
                      const count = allergenExposures[allergen];
                      const stateColor =
                        count >= 3
                          ? 'text-signal-ok'
                          : count > 0
                            ? 'text-signal-danger'
                            : 'text-ink-secondary';

                      return (
                        <div
                          key={allergen}
                          data-testid={`allergen-exposure-${allergen}`}
                          className="flex items-center justify-between gap-1 text-[13px]"
                        >
                          <span className={`truncate font-medium ${stateColor}`}>
                            {ALLERGEN_SHORT_LABELS[allergen]}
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
                      className="mt-3 rounded-r-xl border-l-[3px] border-signal-danger bg-signal-danger-soft px-3 py-2 text-[13px] font-semibold text-signal-danger-ink"
                    >
                      Repetir (2.ª/3.ª dose):{' '}
                      {followUpAllergens
                        .map(
                          (a) =>
                            `${ALLERGEN_SHORT_LABELS[a]} (${allergenExposures[a]}/3)`,
                        )
                        .join(' · ')}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Single-Row Horizontally Scrollable Filter Strip */}
          <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto border-b border-hairline px-4 py-2">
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
                  className={`min-h-[44px] shrink-0 rounded-xl px-3.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-accent text-white'
                      : 'bg-subtle text-ink-secondary hover:bg-hairline'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Category Lists directly on Open Canvas */}
          {categoriesWithItems.length === 0 ? (
            <div className="py-12 text-center text-[14px] text-ink-secondary">
              Ainda não existem alimentos para este filtro.
            </div>
          ) : (
            <div className="flex flex-col gap-5 pt-4">
              {categoriesWithItems.map(({ category, catalogItems, customItems }) => (
                <div key={category}>
                  <div className="flex items-baseline justify-between border-b border-hairline pb-1.5">
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.09em] text-ink-secondary">
                      {FIRST_FOOD_CATEGORY_LABELS[category]}
                    </h3>
                    <span className="tabular-nums text-[12px] font-semibold text-ink-muted">
                      {catalogItems.length + customItems.length}
                    </span>
                  </div>

                  <ul className="divide-y divide-hairline">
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
                                    ? 'border-signal-ok bg-signal-ok text-white'
                                    : 'border-border-strong bg-elevated'
                                }`}
                              >
                                {isTried && (
                                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                                )}
                              </span>
                            </button>

                            {/* Entire food content + chevron taps open the detailed cut guide */}
                            <button
                              type="button"
                              data-testid={`first-food-guide-btn-${food.id}`}
                              onClick={() => toggleFoodGuide(food.id)}
                              aria-expanded={isGuideOpen}
                              aria-label={`Detalhes de ${food.name}`}
                              className="-mr-1 flex min-h-[44px] min-w-0 flex-1 items-start justify-between gap-2 pt-2 text-left"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                  <span
                                    className={`text-[15px] font-semibold leading-snug ${
                                      isTried ? 'text-signal-ok' : 'text-ink'
                                    }`}
                                  >
                                    {food.name}
                                  </span>
                                  {food.ptName && food.ptName !== food.name && (
                                    <span className="text-[13px] text-ink-muted">
                                      ({food.ptName})
                                    </span>
                                  )}
                                </div>

                                {(food.allergen || foodGuide.chokingRisk === 'high') && (
                                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] font-semibold">
                                    {food.allergen && (
                                      <span className="inline-flex items-center gap-1 text-signal-danger">
                                        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                                        {ALLERGEN_LABELS[food.allergen]}
                                      </span>
                                    )}
                                    {foodGuide.chokingRisk === 'high' && (
                                      <span className="inline-flex items-center gap-1 text-signal-warn">
                                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                        Corte seguro
                                      </span>
                                    )}
                                  </p>
                                )}

                                <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">
                                  <strong className="font-semibold text-ink">
                                    6–9m:{' '}
                                  </strong>
                                  {food.prep6m}
                                </p>
                              </div>

                              <span className="flex h-7 w-7 shrink-0 items-center justify-center text-ink-secondary">
                                {isGuideOpen ? (
                                  <ChevronUp className="h-4 w-4" />
                                ) : (
                                  <ChevronDown className="h-4 w-4" />
                                )}
                              </span>
                            </button>
                          </div>

                          {isGuideOpen && (
                            <div
                              data-testid={`first-food-guide-detail-${food.id}`}
                              className="mt-2 ml-9 space-y-2 border-l-2 border-hairline pl-3.5 text-[13px]"
                            >
                              <p className="leading-relaxed text-ink">
                                <strong className="font-bold text-accent">
                                  9–12m:{' '}
                                </strong>
                                {foodGuide.prep9m}
                              </p>
                              <p className="leading-relaxed text-ink">
                                <strong className="font-bold text-accent">
                                  12m+:{' '}
                                </strong>
                                {foodGuide.prep12m}
                              </p>
                              <p className="leading-relaxed text-ink-secondary">
                                <strong className="font-bold text-ink">
                                  Nutrição:{' '}
                                </strong>
                                {foodGuide.nutritionTip}
                              </p>
                              {foodGuide.chokingNote && (
                                <p className="rounded-r-lg border-l-2 border-signal-danger bg-signal-danger-soft py-1.5 pr-2 pl-2.5 text-[13px] font-medium leading-relaxed text-signal-danger-ink">
                                  <strong>Segurança: </strong>
                                  {foodGuide.chokingNote}
                                </p>
                              )}
                              {foodGuide.pairings.length > 0 && (
                                <p className="text-[13px] text-ink-secondary">
                                  <strong className="font-semibold text-ink">
                                    Combina com:{' '}
                                  </strong>
                                  {foodGuide.pairings.join(', ')}
                                </p>
                              )}
                            </div>
                          )}

                          {planDays && planDays.length > 0 && (
                            <div className="mt-1 ml-9 flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 text-[12px] font-medium text-ink-secondary">
                                <CalendarCheck className="h-3.5 w-3.5 text-accent" />
                                Na ementa:
                              </span>
                              {(isGuideOpen ? planDays : planDays.slice(0, 1)).map(
                                (m, idx) => (
                                  <button
                                    key={`${m.recipeId}-${idx}`}
                                    type="button"
                                    onClick={() => onOpenCook(m.recipeId)}
                                    className="inline-flex min-h-[44px] items-center rounded-xl px-2 text-[12px] font-bold text-accent transition-colors hover:bg-accent-soft"
                                  >
                                    {m.label} →
                                  </button>
                                ),
                              )}
                              {!isGuideOpen && planDays.length > 1 && (
                                <span className="tabular-nums text-[12px] font-medium text-ink-muted">
                                  +{planDays.length - 1} na semana
                                </span>
                              )}
                            </div>
                          )}

                          {isTried && (
                            <div className="mt-1.5 ml-9 flex flex-wrap items-center gap-2">
                              <div
                                role="group"
                                aria-label={`Reação a ${food.name}`}
                                className="inline-flex items-center rounded-xl bg-subtle p-0.5"
                              >
                                {REACTION_OPTIONS.map((opt) => (
                                  <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => onSetReaction(food.id, opt.key)}
                                    aria-pressed={entry?.reaction === opt.key}
                                    className={`min-h-[44px] rounded-[10px] px-2.5 text-[12px] font-semibold transition-colors ${
                                      entry?.reaction === opt.key
                                        ? opt.activeClass
                                        : 'text-ink-secondary hover:text-ink'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>

                              {food.allergen && (
                                <button
                                  type="button"
                                  data-testid={`exposure-btn-${food.id}`}
                                  onClick={() => onIncrementExposure(food.id)}
                                  className="tabular-nums min-h-[44px] rounded-xl bg-accent-soft px-3 text-[12px] font-bold text-accent hover:bg-hairline"
                                >
                                  Dia {exposures}/3 +
                                </button>
                              )}

                              <span className="ml-auto text-[12px] text-ink-muted">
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
                                  ? 'border-signal-ok bg-signal-ok text-white'
                                  : 'border-border-strong bg-elevated'
                              }`}
                            >
                              {isTried && (
                                <Check className="h-3.5 w-3.5" strokeWidth={3} />
                              )}
                            </span>
                          </button>
                          <span className="flex-1 text-[15px] font-medium text-ink">
                            {item.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveCustomFood(item.id)}
                            aria-label={`Remover ${item.name}`}
                            className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-muted hover:bg-signal-danger-soft hover:text-signal-danger"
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

      {/* Add Custom Food Bottom Sheet */}
      {addSheetOpen && (
        <BottomSheet
          ariaLabel="Adicionar alimento personalizado"
          eyebrow="100 Alimentos"
          title="Adicionar alimento"
          closeAriaLabel="Fechar formulário de alimento"
          onClose={() => setAddSheetOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            className="space-y-4 border-t border-hairline pt-4"
          >
            <div>
              <label
                htmlFor="custom-food-name"
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary"
              >
                Alimento
              </label>
              <input
                id="custom-food-name"
                type="text"
                autoFocus
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Ex. Papaia da Madeira, Tremoço…"
                aria-label="Nome do alimento personalizado"
                className="min-h-[48px] w-full rounded-xl border border-border-strong bg-canvas px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary">
                Categoria
              </p>
              <div
                role="radiogroup"
                aria-label="Categoria do alimento personalizado"
                className="grid grid-cols-2 gap-2"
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
                      className={`min-h-[44px] rounded-xl px-3 text-[13px] font-semibold transition-colors ${
                        selected
                          ? 'bg-accent text-white'
                          : 'bg-subtle text-ink-secondary hover:bg-hairline'
                      }`}
                    >
                      {FIRST_FOOD_CATEGORY_LABELS[cat]}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={!customName.trim()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-accent text-[15px] font-bold text-white transition-colors hover:bg-accent-hover disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              Guardar alimento
            </button>
          </form>
        </BottomSheet>
      )}
    </section>
  );
}
