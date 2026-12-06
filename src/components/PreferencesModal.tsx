import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Heart, RotateCcw, X } from 'lucide-react';
import { buildPreferencesProfile } from '../lib/preferences';
import { resolveAssetUrl } from '../lib/storage';
import type { Recipe } from '../types/recipe';

interface PreferencesModalProps {
  allRecipes: Recipe[];
  recipeMap: Map<string, Recipe>;
  favoriteIds: string[];
  blockedIds: string[];
  onToggleFavorite: (recipeId: string) => void;
  onToggleBlocked: (recipeId: string) => void;
  onOpenCook: (recipeId: string) => void;
  onClose: () => void;
}

const SLOT_BADGES: Record<string, string> = {
  dinner: 'Jantar',
  lunch: 'Almoço',
  breakfast: 'Peq.-almoço',
  snack: 'Lanche',
};

export function PreferencesModal({
  allRecipes,
  recipeMap,
  favoriteIds,
  blockedIds,
  onToggleFavorite,
  onToggleBlocked,
  onOpenCook,
  onClose,
}: PreferencesModalProps) {
  const [tab, setTab] = useState<'blocked' | 'favorites'>(
    blockedIds.length > 0 ? 'blocked' : 'favorites',
  );
  const [copiedJson, setCopiedJson] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const favoriteRecipes = useMemo(
    () =>
      favoriteIds
        .map((id) => recipeMap.get(id))
        .filter((r): r is Recipe => Boolean(r)),
    [favoriteIds, recipeMap],
  );

  const blockedRecipes = useMemo(
    () =>
      blockedIds
        .map((id) => recipeMap.get(id))
        .filter((r): r is Recipe => Boolean(r)),
    [blockedIds, recipeMap],
  );

  const items = tab === 'blocked' ? blockedRecipes : favoriteRecipes;

  const handleExportPreferences = async () => {
    const profile = buildPreferencesProfile(favoriteIds, blockedIds, recipeMap);
    try {
      await navigator.clipboard.writeText(JSON.stringify(profile, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 2500);
    } catch {
      setCopiedJson(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gerir receitas favoritas e bloqueadas"
      data-testid="preferences-modal"
      className="fixed inset-0 z-50 flex flex-col bg-[#F7F4EE]"
    >
      <div className="border-b border-[#E3DDD1] bg-[#FCFBF8] px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <div>
            <p className="tabular-nums text-[11px] font-bold uppercase tracking-[0.1em] text-[#26593E]">
              {allRecipes.length} receitas no catálogo
            </p>
            <h2 className="font-display text-[20px] font-semibold leading-tight text-[#191E1A]">
              Favoritas e Bloqueadas
            </h2>
          </div>

          <button
            type="button"
            data-testid="close-preferences-modal"
            onClick={onClose}
            aria-label="Fechar preferências"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#555E56] hover:bg-[#EFEAE0] hover:text-[#191E1A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Borderless Hairline Tabs */}
      <div className="border-b border-[#E3DDD1] bg-[#FCFBF8]">
        <div className="mx-auto grid max-w-md grid-cols-2 px-4">
          <button
            type="button"
            data-testid="prefs-tab-blocked"
            onClick={() => setTab('blocked')}
            className={`relative min-h-[46px] text-xs font-bold transition-colors ${
              tab === 'blocked' ? 'text-[#B84323]' : 'text-[#555E56]'
            }`}
          >
            Bloqueadas ({blockedRecipes.length})
            {tab === 'blocked' && (
              <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-[#B84323]" />
            )}
          </button>
          <button
            type="button"
            data-testid="prefs-tab-favorites"
            onClick={() => setTab('favorites')}
            className={`relative min-h-[46px] text-xs font-bold transition-colors ${
              tab === 'favorites' ? 'text-[#26593E]' : 'text-[#555E56]'
            }`}
          >
            Favoritas ({favoriteRecipes.length})
            {tab === 'favorites' && (
              <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-[#26593E]" />
            )}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md">
          {(favoriteIds.length > 0 || blockedIds.length > 0) && (
            <div className="border-b border-[#E3DDD1] py-2.5">
              <button
                type="button"
                data-testid="export-preferences-btn"
                onClick={handleExportPreferences}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E3DDD1] bg-[#FCFBF8] px-3.5 text-xs font-semibold text-[#26593E] hover:bg-[#EFEAE0]"
              >
                {copiedJson ? (
                  <>
                    <Check className="h-4 w-4" />
                    Preferências copiadas!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copiar Preferências (JSON)
                  </>
                )}
              </button>
            </div>
          )}

          {items.length === 0 ? (
            <div className="py-12 text-center text-xs leading-relaxed text-[#555E56]">
              {tab === 'blocked'
                ? 'Nenhuma receita bloqueada. Pode bloquear pratos no menu de opções da Ementa.'
                : 'Ainda sem favoritas. Abra uma receita em Cozinhar e toque em Favorito.'}
            </div>
          ) : (
            <div className="divide-y divide-[#E3DDD1]">
              {items.map((recipe) => (
                <div
                  key={recipe.id}
                  data-testid={`prefs-row-${recipe.id}`}
                  className="flex min-h-[76px] items-center gap-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCook(recipe.id);
                    }}
                    className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <img
                      src={resolveAssetUrl(recipe.image_url)}
                      alt={recipe.title}
                      className="h-14 w-14 shrink-0 rounded-xl bg-[#EFEAE0] object-cover ring-1 ring-inset ring-[#E3DDD1]"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#26593E]">
                        {SLOT_BADGES[recipe.meal_slot ?? 'dinner'] ?? 'Refeição'}
                      </span>
                      <h3 className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug text-[#191E1A]">
                        {recipe.title}
                      </h3>
                    </div>
                  </button>

                  {tab === 'blocked' ? (
                    <button
                      type="button"
                      data-testid={`unblock-btn-${recipe.id}`}
                      onClick={() => onToggleBlocked(recipe.id)}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#C5DBC9] bg-[#E6EFE9] px-3 text-xs font-bold text-[#26593E] hover:bg-[#D5E6DC]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Desbloquear
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-testid={`unfav-btn-${recipe.id}`}
                      onClick={() => onToggleFavorite(recipe.id)}
                      aria-label={`Remover ${recipe.title} das favoritas`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAECE6] text-[#B84323]"
                    >
                      <Heart className="h-4 w-4" fill="currentColor" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
