import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Heart, Plus, Search, X } from 'lucide-react';
import { APPLIANCE_META, getRecipeAppliances } from '../lib/appliances';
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

export function MealPickerModal({
  dayIndex,
  slot,
  recipes,
  favoriteIds,
  excludedAllergens,
  currentRecipeId,
  onSelectRecipe,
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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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
      className="fixed inset-0 z-50 flex flex-col bg-[#F7F4EE]"
    >
      {/* Header */}
      <div className="border-b border-[#E3DDD1] bg-[#FCFBF8] px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#26593E]">
              {dayLabel}
            </p>
            <h2 className="font-display text-[20px] font-semibold leading-tight text-[#191E1A]">
              Escolher {SLOT_LABELS[slot]}
            </h2>
          </div>

          <button
            type="button"
            data-testid="close-meal-picker-btn"
            onClick={onClose}
            aria-label="Fechar seletor de refeição"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#555E56] hover:bg-[#EFEAE0] hover:text-[#191E1A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Search & Filter Strip */}
      <div className="border-b border-[#E3DDD1] bg-[#FCFBF8] px-4 py-2.5">
        <div className="mx-auto max-w-md space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#707870]" />
              <input
                type="search"
                data-testid="picker-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Pesquisar receita…"
                aria-label="Pesquisar receitas"
                className="min-h-[44px] w-full rounded-xl border border-[#E3DDD1] bg-[#F7F4EE] pr-3 pl-10 text-sm text-[#191E1A] placeholder:text-[#707870] focus:border-[#26593E] focus:outline-none"
              />
            </div>

            <button
              type="button"
              data-testid="toggle-custom-recipe-form-btn"
              onClick={() => setShowCustomForm((v) => !v)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                showCustomForm
                  ? 'bg-[#191E1A] text-white'
                  : 'border border-[#C5DBC9] bg-[#E6EFE9] text-[#26593E]'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              Própria
            </button>
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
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
                  className={`min-h-[44px] shrink-0 rounded-xl px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#26593E] text-white'
                      : 'text-[#555E56] hover:bg-[#EFEAE0]'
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
      <div className="flex-1 overflow-y-auto px-4 py-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md">
          {showCustomForm && (
            <form
              onSubmit={handleCreateCustom}
              data-testid="custom-recipe-form"
              className="mb-4 space-y-2.5 border-b border-[#E3DDD1] pb-4"
            >
              <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#26593E]">
                Nova Receita da Família
              </h3>
              <input
                type="text"
                required
                data-testid="custom-recipe-title-input"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Nome do prato (ex. Sopa de Feijão Verde)"
                className="min-h-[44px] w-full rounded-xl border border-[#E3DDD1] bg-[#FCFBF8] px-3.5 text-sm text-[#191E1A] placeholder:text-[#707870] focus:border-[#26593E] focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.08em] text-[#555E56]">
                    Prep (min)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={customPrepMins}
                    onChange={(e) => setCustomPrepMins(e.target.value)}
                    aria-label="Minutos de preparação"
                    className="min-h-[44px] w-full rounded-xl border border-[#E3DDD1] bg-[#FCFBF8] px-3.5 text-sm text-[#191E1A]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.08em] text-[#555E56]">
                    Cozedura (min)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={customCookMins}
                    onChange={(e) => setCustomCookMins(e.target.value)}
                    aria-label="Minutos de cozedura"
                    className="min-h-[44px] w-full rounded-xl border border-[#E3DDD1] bg-[#FCFBF8] px-3.5 text-sm text-[#191E1A]"
                  />
                </label>
              </div>
              <input
                type="text"
                value={customIngredients}
                onChange={(e) => setCustomIngredients(e.target.value)}
                placeholder="Ingredientes (ex. Feijão-verde, Batata, Azeite)"
                className="min-h-[44px] w-full rounded-xl border border-[#E3DDD1] bg-[#FCFBF8] px-3.5 text-sm text-[#191E1A] placeholder:text-[#707870]"
              />
              <input
                type="text"
                value={customNote}
                onChange={(e) => setCustomNote(e.target.value)}
                placeholder="Nota de corte para bebé/criança (opcional)"
                className="min-h-[44px] w-full rounded-xl border border-[#E3DDD1] bg-[#FCFBF8] px-3.5 text-sm text-[#191E1A] placeholder:text-[#707870]"
              />
              <button
                type="submit"
                data-testid="submit-custom-recipe-btn"
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#26593E] text-sm font-bold text-white hover:bg-[#1D4630]"
              >
                Guardar e Usar Neste Dia
              </button>
            </form>
          )}

          {filteredRecipes.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#555E56]">
              {recipes.length === 0
                ? 'Todas as receitas deste tipo de refeição estão bloqueadas. Desbloqueie uma receita em Preferências.'
                : 'Nenhuma receita corresponde à pesquisa ou filtro selecionado.'}
            </div>
          ) : (
            <div className="divide-y divide-[#E3DDD1]">
              {filteredRecipes.map((recipe) => {
                const isFav = favSet.has(recipe.id);
                const isCurrent = recipe.id === currentRecipeId;
                const totalMins = recipe.prep_minutes + recipe.cook_minutes;
                const appliances = getRecipeAppliances(recipe)
                  .map((a) => APPLIANCE_META[a].shortLabel)
                  .join(', ');

                return (
                  <button
                    key={recipe.id}
                    type="button"
                    data-testid={`picker-option-${recipe.id}`}
                    onClick={() => onSelectRecipe(recipe.id)}
                    className={`flex min-h-[80px] w-full items-center gap-3 py-3 text-left transition-colors ${
                      isCurrent
                        ? 'bg-[#E6EFE9]/60 px-2 -mx-2 rounded-xl'
                        : 'active:bg-[#EFEAE0]/60'
                    }`}
                  >
                    <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-[#EFEAE0] ring-1 ring-inset ring-[#E3DDD1]">
                      <img
                        src={resolveAssetUrl(recipe.image_url)}
                        alt={recipe.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold">
                        {isFav && (
                          <span
                            data-testid={`picker-fav-badge-${recipe.id}`}
                            className="inline-flex items-center gap-1 text-[#B84323]"
                          >
                            <Heart className="h-3 w-3" fill="currentColor" />
                            Favorita
                          </span>
                        )}
                        {isCurrent && (
                          <span className="font-bold text-[#26593E]">Atual</span>
                        )}
                        {recipe.difficulty === 'elaborada' && (
                          <span className="text-[#8D5000]">Elaborada</span>
                        )}
                        {recipe.id.startsWith('custom-') && (
                          <span className="text-[#26593E]">Própria</span>
                        )}
                      </div>

                      <h3 className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug text-[#191E1A]">
                        {recipe.title}
                      </h3>

                      <p className="tabular-nums mt-0.5 truncate text-xs text-[#707870]">
                        {totalMins} min · {recipe.steps.length} passos
                        {appliances ? ` · ${appliances}` : ''}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
