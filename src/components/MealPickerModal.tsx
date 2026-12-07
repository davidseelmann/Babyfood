import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Ban, Heart, Plus, Search, X } from 'lucide-react';
import { getRecipeAppliances } from '../lib/appliances';
import { DAY_LABELS } from '../lib/constants';
import { resolveAssetUrl } from '../lib/storage';
import type { Allergen, ApplianceId, MealSlotType, Recipe } from '../types/recipe';

interface MealPickerModalProps {
  dayIndex: number;
  slot: MealSlotType;
  recipes: Recipe[];
  favoriteIds: string[];
  excludedAllergens: Allergen[];
  currentRecipeId?: string;
  onSelectRecipe: (recipeId: string) => void;
  onToggleFavorite: (recipeId: string) => void;
  onToggleBlocked: (recipeId: string) => void;
  onAddCustomRecipe: (input: {
    title: string;
    slot: MealSlotType;
    prepMinutes: number;
    cookMinutes: number;
    ingredientsText: string;
    toddlerNote: string;
  }) => Recipe;
  onClose: () => void;
}

type PickerFilter =
  | 'all'
  | 'elaborate'
  | 'favorites'
  | 'quick'
  | 'allergen_safe'
  | ApplianceId;

const SLOT_LABELS: Record<MealSlotType, string> = {
  breakfast: 'Pequeno-almoço',
  snack: 'Lanche',
  lunch: 'Almoço',
  dinner: 'Jantar',
};

const COMPACT_APPLIANCE_TAG: Record<ApplianceId, string> = {
  'ninja-foodi-power': 'Foodi',
  'ninja-crispi-pro-xl': 'Crispi',
};

export function MealPickerModal({
  dayIndex,
  slot,
  recipes,
  favoriteIds,
  excludedAllergens,
  currentRecipeId,
  onSelectRecipe,
  onToggleFavorite,
  onToggleBlocked,
  onAddCustomRecipe,
  onClose,
}: MealPickerModalProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PickerFilter>('all');
  const [showCustomForm, setShowCustomForm] = useState(false);

  const [customTitle, setCustomTitle] = useState('');
  const [customPrepMins, setCustomPrepMins] = useState('10');
  const [customCookMins, setCustomCookMins] = useState('15');
  const [customIngredients, setCustomIngredients] = useState('');
  const [customNote, setCustomNote] = useState('');

  const dayLabel = DAY_LABELS[dayIndex] ?? `Dia ${dayIndex + 1}`;
  const favSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes.filter((r) => {
      if (q) {
        const matchesTitle = r.title.toLowerCase().includes(q);
        const matchesIng = r.ingredients.some((i) =>
          i.name.toLowerCase().includes(q),
        );
        if (!matchesTitle && !matchesIng) return false;
      }
      if (filter === 'elaborate') {
        const isElaborate =
          r.difficulty === 'elaborada' || r.steps.length >= 7;
        if (!isElaborate) return false;
      }
      if (filter === 'favorites' && !favSet.has(r.id)) return false;
      if (filter === 'quick' && r.prep_minutes + r.cook_minutes > 25) return false;
      if (filter === 'allergen_safe') {
        if (excludedAllergens.length > 0) {
          if (r.allergens.some((a) => excludedAllergens.includes(a))) return false;
        } else if (r.allergens.length > 0) {
          return false;
        }
      }
      if (
        (filter === 'ninja-foodi-power' || filter === 'ninja-crispi-pro-xl') &&
        !getRecipeAppliances(r).includes(filter)
      ) {
        return false;
      }
      return true;
    });
  }, [recipes, query, filter, favSet, excludedAllergens]);

  const handleCreateCustom = (e: FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const created = onAddCustomRecipe({
      title: customTitle,
      slot,
      prepMinutes: Number(customPrepMins) || 10,
      cookMinutes: Number(customCookMins) || 15,
      ingredientsText: customIngredients,
      toddlerNote: customNote,
    });
    onSelectRecipe(created.id);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Escolher ${slot} para ${dayLabel}`}
      data-testid="meal-picker-modal"
      className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-canvas"
    >
      {/* Header */}
      <div className="border-b border-hairline bg-elevated px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
              {dayLabel}
            </p>
            <h2 className="font-display text-[20px] font-bold leading-tight text-ink">
              Escolher {SLOT_LABELS[slot]}
            </h2>
          </div>

          <button
            type="button"
            data-testid="close-meal-picker-btn"
            onClick={onClose}
            aria-label="Fechar seletor de refeição"
            className="-mr-1.5 flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:bg-subtle hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Search (>=16px) & Filter Strip */}
      <div className="border-b border-hairline bg-elevated px-4 py-2.5">
        <div className="mx-auto max-w-md space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                data-testid="picker-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Pesquisar receita…"
                aria-label="Pesquisar receitas"
                className="min-h-[48px] w-full rounded-xl border border-border-strong bg-canvas pr-3 pl-10 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <button
              type="button"
              data-testid="toggle-custom-recipe-form-btn"
              onClick={() => setShowCustomForm((v) => !v)}
              className={`inline-flex min-h-[48px] shrink-0 items-center gap-1 rounded-xl px-3.5 text-[13px] font-bold transition-colors ${
                showCustomForm
                  ? 'bg-ink text-white'
                  : 'bg-accent-soft text-accent hover:bg-hairline'
              }`}
            >
              <Plus className="h-4 w-4" />
              Própria
            </button>
          </div>

          <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5">
            {(
              [
                { key: 'all', label: `Todas (${recipes.length})` },
                { key: 'elaborate', label: 'Elaboradas' },
                { key: 'favorites', label: 'Favoritas' },
                { key: 'ninja-crispi-pro-xl', label: 'Crispi Pro XL' },
                { key: 'ninja-foodi-power', label: 'Foodi Power' },
                { key: 'quick', label: '≤ 25 min' },
                { key: 'allergen_safe', label: 'Sem Alergénios' },
              ] as Array<{ key: PickerFilter; label: string }>
            ).map((chip) => {
              const active = filter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  data-testid={`picker-filter-${chip.key}`}
                  onClick={() => setFilter(chip.key)}
                  className={`min-h-[44px] shrink-0 rounded-xl px-3 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-accent text-white'
                      : 'bg-subtle text-ink-secondary hover:bg-hairline'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Scrollable Open-Canvas List */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md">
          {showCustomForm && (
            <form
              onSubmit={handleCreateCustom}
              data-testid="custom-recipe-form"
              className="mb-4 space-y-3 border-b border-hairline pb-4"
            >
              <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
                Nova Receita da Família
              </h3>
              <input
                type="text"
                required
                data-testid="custom-recipe-title-input"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Nome do prato (ex. Sopa de Feijão Verde)"
                className="min-h-[48px] w-full rounded-xl border border-border-strong bg-elevated px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.07em] text-ink-secondary">
                    Prep (min)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={customPrepMins}
                    onChange={(e) => setCustomPrepMins(e.target.value)}
                    aria-label="Minutos de preparação"
                    className="min-h-[48px] w-full rounded-xl border border-border-strong bg-elevated px-3.5 text-base text-ink focus:border-accent focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.07em] text-ink-secondary">
                    Cozedura (min)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={customCookMins}
                    onChange={(e) => setCustomCookMins(e.target.value)}
                    aria-label="Minutos de cozedura"
                    className="min-h-[48px] w-full rounded-xl border border-border-strong bg-elevated px-3.5 text-base text-ink focus:border-accent focus:outline-none"
                  />
                </label>
              </div>
              <input
                type="text"
                value={customIngredients}
                onChange={(e) => setCustomIngredients(e.target.value)}
                placeholder="Ingredientes (ex. Feijão-verde, Batata, Azeite)"
                className="min-h-[48px] w-full rounded-xl border border-border-strong bg-elevated px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Nota de corte para bebé/criança (opcional)"
                className="min-h-[48px] w-full rounded-xl border border-border-strong bg-elevated px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                data-testid="submit-custom-recipe-btn"
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-accent text-[15px] font-bold text-white transition-colors hover:bg-accent-hover"
              >
                Guardar e Usar Neste Dia
              </button>
            </form>
          )}

          {filteredRecipes.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-[15px] text-ink-secondary">
                {recipes.length === 0
                  ? 'Todas as receitas deste tipo de refeição estão bloqueadas. Desbloqueie uma receita em Preferências.'
                  : 'Nenhuma receita corresponde à pesquisa ou filtro selecionado.'}
              </p>
              {recipes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setFilter('all');
                  }}
                  className="mt-3 inline-flex min-h-[44px] items-center rounded-xl bg-subtle px-4 text-[13px] font-bold text-accent hover:bg-hairline"
                >
                  Limpar filtros
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {filteredRecipes.map((recipe) => {
                const isFav = favSet.has(recipe.id);
                const isCurrent = recipe.id === currentRecipeId;
                const totalMins = recipe.prep_minutes + recipe.cook_minutes;
                const applianceTags = getRecipeAppliances(recipe).map(
                  (a) => COMPACT_APPLIANCE_TAG[a],
                );

                return (
                  <div
                    key={recipe.id}
                    className={`flex min-h-[76px] items-center gap-1 py-2 transition-colors ${
                      isCurrent ? '-mx-2 rounded-xl bg-accent-soft px-2' : ''
                    }`}
                  >
                    <button
                      type="button"
                      data-testid={`picker-option-${recipe.id}`}
                      onClick={() => onSelectRecipe(recipe.id)}
                      className="flex min-h-[60px] min-w-0 flex-1 items-center gap-2.5 rounded-xl text-left transition-colors active:bg-subtle/60"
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
                        {(isFav ||
                          isCurrent ||
                          recipe.difficulty === 'elaborada' ||
                          recipe.id.startsWith('custom-') ||
                          applianceTags.length > 0) && (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold">
                            {isFav && (
                              <span
                                data-testid={`picker-fav-badge-${recipe.id}`}
                                className="inline-flex items-center gap-1 text-signal-danger"
                              >
                                <Heart className="h-3 w-3" fill="currentColor" />
                                Favorita
                              </span>
                            )}
                            {isCurrent && <span className="text-accent">Atual</span>}
                            {recipe.difficulty === 'elaborada' && (
                              <span className="text-signal-warn">Elaborada</span>
                            )}
                            {recipe.id.startsWith('custom-') && (
                              <span className="text-accent">Própria</span>
                            )}
                            {applianceTags.length > 0 && (
                              <span className="text-ink-muted">
                                {applianceTags.join(' · ')}
                              </span>
                            )}
                          </div>
                        )}

                        <h3 className="mt-0.5 line-clamp-2 text-[14.5px] font-semibold leading-[1.3] text-ink">
                          {recipe.title}
                        </h3>

                        <p className="tabular-nums mt-0.5 text-[12.5px] font-medium text-ink-muted">
                          {totalMins} min · {recipe.steps.length} passos
                        </p>
                      </div>
                    </button>

                    {/* Borderless 44x44px actions bled right */}
                    <div className="-mr-2 flex shrink-0 items-center">
                      <button
                        type="button"
                        data-testid={`picker-fav-btn-${recipe.id}`}
                        onClick={() => onToggleFavorite(recipe.id)}
                        aria-pressed={isFav}
                        aria-label={
                          isFav
                            ? `Remover ${recipe.title} das favoritas`
                            : `Adicionar ${recipe.title} às favoritas`
                        }
                        title={
                          isFav ? 'Remover das favoritas' : 'Adicionar às favoritas'
                        }
                        className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                          isFav
                            ? 'bg-signal-danger-soft text-signal-danger hover:bg-signal-danger/15'
                            : 'text-ink-secondary hover:bg-subtle hover:text-signal-danger'
                        }`}
                      >
                        <Heart
                          className="h-4 w-4"
                          fill={isFav ? 'currentColor' : 'none'}
                        />
                      </button>

                      <button
                        type="button"
                        data-testid={`picker-block-btn-${recipe.id}`}
                        onClick={() => onToggleBlocked(recipe.id)}
                        aria-label={`Bloquear ${recipe.title}`}
                        title="Bloquear receita"
                        className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-signal-danger-soft hover:text-signal-danger"
                      >
                        <Ban className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
