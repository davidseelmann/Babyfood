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
      className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-canvas"
    >
      <div className="border-b border-hairline bg-elevated px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2">
          <h2 className="font-display text-[20px] font-bold leading-tight text-ink">
            Favoritas e Bloqueadas
          </h2>

          <button
            type="button"
            data-testid="close-preferences-modal"
            onClick={onClose}
            aria-label="Fechar preferências"
            className="-mr-1.5 flex h-11 w-11 items-center justify-center rounded-full text-ink-secondary hover:bg-subtle hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Borderless Hairline Tabs */}
      <div className="border-b border-hairline bg-elevated">
        <div className="mx-auto grid max-w-md grid-cols-2 px-4">
          <button
            type="button"
            data-testid="prefs-tab-blocked"
            onClick={() => setTab('blocked')}
            className={`relative min-h-[46px] text-[13px] font-bold transition-colors ${
              tab === 'blocked' ? 'text-signal-danger' : 'text-ink-muted'
            }`}
          >
            Bloqueadas ({blockedRecipes.length})
            {tab === 'blocked' && (
              <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-signal-danger" />
            )}
          </button>
          <button
            type="button"
            data-testid="prefs-tab-favorites"
            onClick={() => setTab('favorites')}
            className={`relative min-h-[46px] text-[13px] font-bold transition-colors ${
              tab === 'favorites' ? 'text-accent' : 'text-ink-muted'
            }`}
          >
            Favoritas ({favoriteRecipes.length})
            {tab === 'favorites' && (
              <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-accent" />
            )}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md">
          {items.length > 0 && (
            <div className="border-b border-hairline py-2.5">
              <button
                type="button"
                data-testid="export-preferences-btn"
                onClick={handleExportPreferences}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-subtle px-3.5 text-[13px] font-semibold text-accent hover:bg-hairline"
              >
                {copiedJson ? (
                  <>
                    <Check className="h-4 w-4 text-signal-ok" />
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
            <div className="py-12 text-center text-[14px] leading-relaxed text-ink-secondary">
              {tab === 'blocked'
                ? 'Nenhuma receita bloqueada. Pode bloquear pratos no menu de opções da Ementa.'
                : 'Ainda sem favoritas. Abra uma receita em Cozinhar e toque em Favorito.'}
            </div>
          ) : (
            <div className="divide-y divide-hairline">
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
                      className="h-[52px] w-[52px] shrink-0 rounded-xl border border-hairline/70 bg-subtle object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <span className="block text-[11px] font-bold uppercase tracking-[0.07em] text-accent">
                        {SLOT_BADGES[recipe.meal_slot ?? 'dinner'] ?? 'Refeição'}
                      </span>
                      <h3 className="mt-0.5 line-clamp-2 text-[14.5px] font-semibold leading-snug text-ink">
                        {recipe.title}
                      </h3>
                    </div>
                  </button>

                  {tab === 'blocked' ? (
                    <button
                      type="button"
                      data-testid={`unblock-btn-${recipe.id}`}
                      onClick={() => onToggleBlocked(recipe.id)}
                      className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-accent-soft px-3 text-[13px] font-bold text-accent hover:bg-hairline"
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
                      className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-signal-danger hover:bg-signal-danger-soft"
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
