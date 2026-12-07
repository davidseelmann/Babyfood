import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Plus,
  Share2,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { AISLE_LABELS, AISLE_ORDER } from '../lib/constants';
import { copyTextToClipboard } from '../lib/clipboard';
import {
  prepareContinenteHandoff,
  type ContinenteHandoffBatch,
} from '../lib/continenteHandoff';
import { formatIsoWeekRangePt } from '../lib/formatters';
import { formatQuantity, groupGroceriesByAisle } from '../lib/groceryAggregator';
import { BottomSheet } from './BottomSheet';
import { WeekSwitcher } from './WeekSwitcher';
import type {
  Aisle,
  CustomGroceryItem,
  GroceryItem,
  WeekSlotKey,
} from '../types/recipe';

interface ShopViewProps {
  activeWeek: WeekSlotKey;
  activeWeekId: string;
  currentWeekId: string;
  nextWeekId: string;
  items: GroceryItem[];
  checkedGroceries: Record<string, boolean>;
  hidePantryStaples: boolean;
  customItems: CustomGroceryItem[];
  onSelectWeek: (week: WeekSlotKey) => void;
  onToggleItem: (key: string) => void;
  onClearChecked: () => void;
  onSetHidePantry: (hide: boolean) => void;
  onAddCustomItem: (name: string, aisle: Aisle) => void;
  onToggleCustomItem: (id: string) => void;
  onRemoveCustomItem: (id: string) => void;
  onOpenShare: () => void;
}

export function ShopView({
  activeWeek,
  activeWeekId,
  currentWeekId,
  nextWeekId,
  items,
  checkedGroceries,
  hidePantryStaples,
  customItems,
  onSelectWeek,
  onToggleItem,
  onClearChecked,
  onSetHidePantry,
  onAddCustomItem,
  onToggleCustomItem,
  onRemoveCustomItem,
  onOpenShare,
}: ShopViewProps) {
  const [customName, setCustomName] = useState('');
  const [customAisle, setCustomAisle] = useState<Aisle>('Produce');
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [batchSheetOpen, setBatchSheetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sentBatchPromptsByWeek, setSentBatchPromptsByWeek] = useState<
    Record<string, Record<string, boolean>>
  >({});
  const toastTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const sentBatchPrompts = sentBatchPromptsByWeek[activeWeekId] ?? {};
  const weekRangeLabel = formatIsoWeekRangePt(activeWeekId);
  const weekTitleLabel =
    activeWeek === 'next' ? 'Próxima semana' : 'Esta semana';

  useEffect(() => {
    setCustomName('');
    setCopiedKey(null);
    setToastMessage(null);
    setAddSheetOpen(false);
    setBatchSheetOpen(false);
  }, [activeWeekId]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 4500);
  };

  const pantryCount = useMemo(
    () => items.filter((i) => i.is_pantry_staple).length,
    [items],
  );

  const visibleItems = useMemo(
    () => (hidePantryStaples ? items.filter((i) => !i.is_pantry_staple) : items),
    [items, hidePantryStaples],
  );

  const continenteHandoff = useMemo(
    () =>
      prepareContinenteHandoff(
        items,
        checkedGroceries,
        customItems,
        hidePantryStaples,
      ),
    [items, checkedGroceries, customItems, hidePantryStaples],
  );

  const aisleGroups = useMemo(() => {
    const baseGroups = groupGroceriesByAisle(visibleItems);
    const byAisle = new Map(baseGroups.map((g) => [g.aisle, g.items]));

    return AISLE_ORDER.map((aisle) => {
      const recipeItems = [...(byAisle.get(aisle) ?? [])].sort((a, b) => {
        const aChecked = Boolean(checkedGroceries[a.key]);
        const bChecked = Boolean(checkedGroceries[b.key]);
        if (aChecked !== bChecked) return aChecked ? 1 : -1;
        return a.name.localeCompare(b.name);
      });

      const aisleCustom = customItems
        .filter((c) => c.aisle === aisle)
        .sort((a, b) => Number(a.checked) - Number(b.checked));

      return { aisle, recipeItems, aisleCustom };
    }).filter((g) => g.recipeItems.length > 0 || g.aisleCustom.length > 0);
  }, [visibleItems, customItems, checkedGroceries]);

  const checkedCount =
    visibleItems.filter((i) => checkedGroceries[i.key]).length +
    customItems.filter((c) => c.checked).length;

  const totalCount = visibleItems.length + customItems.length;
  const remainingCount = Math.max(0, totalCount - checkedCount);
  const donePct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onAddCustomItem(customName, customAisle);
    setCustomName('');
    setAddSheetOpen(false);
  };

  const markCopiedKey = (key: string) => {
    setCopiedKey(key);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopiedKey(null);
      copiedTimerRef.current = null;
    }, 2000);
  };

  const handleSendToContinente = () => {
    if (continenteHandoff.itemCount === 0) {
      showToast('Não há artigos por comprar.');
      return;
    }

    copyTextToClipboard(continenteHandoff.prompt);
    window.open(continenteHandoff.url, '_blank', 'noopener,noreferrer');
    showToast(
      continenteHandoff.urlTruncated
        ? 'Lista grande copiada — cola no ChatGPT para enviar ao Continente.'
        : 'Lista copiada — a abrir ChatGPT. Cola se a mensagem não vier preenchida.',
    );
  };

  const handleCopyContinentePrompt = () => {
    if (continenteHandoff.itemCount === 0) {
      showToast('Não há artigos por comprar.');
      return;
    }

    copyTextToClipboard(continenteHandoff.prompt);
    markCopiedKey('single');
    showToast('Prompt copiado — pronto para colar no ChatGPT.');
  };

  const handleSendBatchToContinente = (batch: ContinenteHandoffBatch) => {
    copyTextToClipboard(batch.prompt);
    window.open(batch.url, '_blank', 'noopener,noreferrer');
    setSentBatchPromptsByWeek((prev) => ({
      ...prev,
      [activeWeekId]: {
        ...(prev[activeWeekId] ?? {}),
        [batch.prompt]: true,
      },
    }));
    showToast(
      batch.urlTruncated
        ? `Lote ${batch.batchIndex}/${batch.batchTotal} copiado — cola no ChatGPT para enviar ao Continente.`
        : `Lote ${batch.batchIndex}/${batch.batchTotal} copiado — a abrir ChatGPT. Cola se a mensagem não vier preenchida.`,
    );
  };

  const handleCopyBatchPrompt = (batch: ContinenteHandoffBatch) => {
    copyTextToClipboard(batch.prompt);
    markCopiedKey(`batch-${batch.batchIndex}`);
    showToast(
      `Lote ${batch.batchIndex}/${batch.batchTotal} copiado — pronto para colar no ChatGPT.`,
    );
  };

  const sentBatchesCount = continenteHandoff.isBatched
    ? continenteHandoff.batches.filter((b) => Boolean(sentBatchPrompts[b.prompt]))
        .length
    : 0;

  const firstUnsentIdx = continenteHandoff.isBatched
    ? continenteHandoff.batches.findIndex((b) => !sentBatchPrompts[b.prompt])
    : -1;

  return (
    <section className="mx-auto max-w-md px-4 pt-0.5 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
      <span data-testid="shop-week-context" className="sr-only">
        {weekTitleLabel} · {weekRangeLabel}
      </span>

      <WeekSwitcher
        activeWeek={activeWeek}
        currentWeekId={currentWeekId}
        nextWeekId={nextWeekId}
        onSelectWeek={onSelectWeek}
      />

      {/* Market Ledger Header: Progress + Continente CTA + Share */}
      <div className="flex items-center justify-between gap-3 py-3">
        <div className="min-w-0 flex-1">
          <p className="tabular-nums truncate text-[15px] font-bold text-ink">
            {remainingCount === 0 && totalCount > 0
              ? 'Lista concluída!'
              : `Faltam ${remainingCount} de ${totalCount}`}
          </p>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-hairline">
            <div
              className="h-full rounded-full bg-accent transition-all duration-200"
              style={{ width: `${donePct}%` }}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {continenteHandoff.isBatched ? (
            <button
              type="button"
              data-testid="continente-batches-trigger"
              onClick={() => setBatchSheetOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-signal-danger px-3 text-[13px] font-bold text-white transition-colors hover:bg-signal-danger-hover active:scale-[0.98]"
            >
              <ShoppingCart className="h-4 w-4 shrink-0" />
              <span className="tabular-nums whitespace-nowrap">
                Continente ({continenteHandoff.batches.length})
              </span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="send-continente-btn"
              disabled={continenteHandoff.itemCount === 0}
              onClick={handleSendToContinente}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-signal-danger px-3 text-[13px] font-bold text-white transition-colors hover:bg-signal-danger-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ShoppingCart className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Continente</span>
            </button>
          )}

          <button
            type="button"
            data-testid="shop-share-btn"
            onClick={onOpenShare}
            aria-label="Partilhar lista de compras"
            title="Partilhar lista"
            className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
          >
            <Share2 className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>

      {/* Single 44px Utility Bar */}
      <div className="flex items-center justify-between gap-1 border-y border-hairline py-1">
        <div className="flex min-w-0 items-center gap-0.5">
          <button
            type="button"
            data-testid="toggle-pantry-btn"
            onClick={() => onSetHidePantry(!hidePantryStaples)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-[13px] font-semibold transition-colors ${
              hidePantryStaples
                ? 'bg-accent-soft text-accent'
                : 'text-ink-secondary hover:bg-subtle'
            }`}
          >
            {hidePantryStaples ? (
              <EyeOff className="h-4 w-4 shrink-0" />
            ) : (
              <Eye className="h-4 w-4 shrink-0" />
            )}
            <span>
              {hidePantryStaples ? `Despensa (${pantryCount})` : 'Ocultar despensa'}
            </span>
          </button>

          {checkedCount > 0 && (
            <button
              type="button"
              onClick={onClearChecked}
              className="min-h-[44px] whitespace-nowrap rounded-xl px-2.5 text-[13px] font-semibold text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
            >
              Limpar ({checkedCount})
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          {!continenteHandoff.isBatched && continenteHandoff.itemCount > 0 && (
            <button
              type="button"
              data-testid="copy-continente-prompt-btn"
              onClick={handleCopyContinentePrompt}
              aria-label="Copiar prompt para o Continente"
              title="Copiar prompt"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
            >
              {copiedKey === 'single' ? (
                <Check className="h-4 w-4 text-signal-ok" strokeWidth={2.5} />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
          )}

          <button
            type="button"
            data-testid="toggle-custom-item-btn"
            onClick={() => setAddSheetOpen(true)}
            aria-expanded={addSheetOpen}
            className="-mr-1.5 inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl px-3 text-[13px] font-bold text-accent transition-colors hover:bg-accent-soft"
          >
            <Plus className="h-4 w-4" />
            Extra
          </button>
        </div>
      </div>

      {/* Aisle Ledger Groups directly on Open Canvas */}
      {aisleGroups.length === 0 ? (
        <div className="py-12 text-center">
          <p className="font-display text-lg font-bold text-ink">Lista vazia</p>
          <p className="mt-1 text-[14px] text-ink-secondary">
            {hidePantryStaples && pantryCount > 0
              ? 'Os ingredientes restantes são artigos de despensa.'
              : 'Planeie refeições na Ementa ou adicione um artigo extra.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-5 pt-4">
          {aisleGroups.map(({ aisle, recipeItems, aisleCustom }) => (
            <div key={aisle}>
              <div className="flex items-baseline justify-between border-b border-hairline pb-1.5">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.09em] text-ink-secondary">
                  {AISLE_LABELS[aisle]}
                </h3>
                <span className="tabular-nums text-[12px] font-semibold text-ink-muted">
                  {recipeItems.length + aisleCustom.length}
                </span>
              </div>

              <ul className="divide-y divide-hairline">
                {recipeItems.map((item) => {
                  const checked = Boolean(checkedGroceries[item.key]);
                  return (
                    <li
                      key={item.key}
                      data-testid={`grocery-row-${item.canonical_id}`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleItem(item.key)}
                        aria-pressed={checked}
                        className={`flex min-h-[52px] w-full items-center gap-3 py-2.5 text-left transition-opacity active:bg-subtle/60 ${
                          checked ? 'opacity-50' : ''
                        }`}
                      >
                        <span
                          className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border transition-colors ${
                            checked
                              ? 'border-accent bg-accent text-white'
                              : 'border-border-strong bg-elevated'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                        </span>

                        <div className="min-w-0 flex-1">
                          <span
                            className={`block text-[15px] font-medium leading-snug ${
                              checked ? 'text-ink-muted line-through' : 'text-ink'
                            }`}
                          >
                            {item.name}
                          </span>
                          <span className="mt-0.5 block text-[12px] text-ink-muted">
                            {item.meals.length}{' '}
                            {item.meals.length === 1 ? 'refeição' : 'refeições'}
                            {item.is_pantry_staple ? ' · Despensa' : ''}
                          </span>
                        </div>

                        <span
                          data-testid={`grocery-qty-${item.canonical_id}`}
                          className={`tabular-nums shrink-0 text-[14px] font-bold ${
                            checked ? 'text-ink-muted line-through' : 'text-accent'
                          }`}
                        >
                          {formatQuantity(item.quantity, item.unit)}
                        </span>
                      </button>
                    </li>
                  );
                })}

                {aisleCustom.map((item) => (
                  <li
                    key={item.id}
                    className={`flex min-h-[52px] items-center gap-1 ${
                      item.checked ? 'opacity-50' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleCustomItem(item.id)}
                      aria-pressed={item.checked}
                      className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 py-2.5 text-left active:bg-subtle/60"
                    >
                      <span
                        className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border transition-colors ${
                          item.checked
                            ? 'border-accent bg-accent text-white'
                            : 'border-border-strong bg-elevated'
                        }`}
                      >
                        {item.checked && (
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`block text-[15px] font-medium leading-snug ${
                            item.checked ? 'text-ink-muted line-through' : 'text-ink'
                          }`}
                        >
                          {item.name}
                        </span>
                        <span className="block text-[12px] font-semibold text-signal-danger">
                          Extra
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveCustomItem(item.id)}
                      aria-label={`Remover ${item.name}`}
                      className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-signal-danger-soft hover:text-signal-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Scroll-end Continente Handoff Action */}
      {continenteHandoff.itemCount > 0 && (
        <div className="mt-6 border-t border-hairline pt-4">
          {continenteHandoff.isBatched ? (
            <button
              type="button"
              onClick={() => setBatchSheetOpen(true)}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-signal-danger px-4 text-[14px] font-bold text-white transition-colors hover:bg-signal-danger-hover active:scale-[0.99]"
            >
              <ShoppingCart className="h-4 w-4 shrink-0" />
              <span>
                Enviar p/ Continente ({continenteHandoff.batches.length} lotes ·{' '}
                {continenteHandoff.itemCount} artigos)
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSendToContinente}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-signal-danger px-4 text-[14px] font-bold text-white transition-colors hover:bg-signal-danger-hover active:scale-[0.99]"
            >
              <ShoppingCart className="h-4 w-4 shrink-0" />
              <span>
                Enviar p/ Continente ({continenteHandoff.itemCount} artigos)
              </span>
            </button>
          )}
        </div>
      )}

      {/* Add Custom Grocery Item Bottom Sheet */}
      {addSheetOpen && (
        <BottomSheet
          ariaLabel="Adicionar artigo extra"
          eyebrow="Lista de compras"
          title="Adicionar artigo extra"
          closeAriaLabel="Fechar formulário de artigo extra"
          onClose={() => setAddSheetOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            data-testid="shop-custom-item-form"
            className="space-y-4 border-t border-hairline pt-4"
          >
            <div>
              <label
                htmlFor="shop-custom-name"
                className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary"
              >
                Artigo
              </label>
              <input
                id="shop-custom-name"
                type="text"
                autoFocus
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Ex. Fraldas T4, Água mineral…"
                aria-label="Nome do artigo personalizado"
                className="min-h-[48px] w-full rounded-xl border border-border-strong bg-canvas px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary">
                Corredor
              </p>
              <div
                role="radiogroup"
                aria-label="Corredor do artigo"
                className="grid grid-cols-2 gap-2"
              >
                {AISLE_ORDER.map((aisle) => {
                  const selected = customAisle === aisle;
                  return (
                    <button
                      key={aisle}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setCustomAisle(aisle)}
                      className={`min-h-[44px] rounded-xl px-3 text-[13px] font-semibold transition-colors ${
                        selected
                          ? 'bg-accent text-white'
                          : 'bg-subtle text-ink-secondary hover:bg-hairline'
                      }`}
                    >
                      {AISLE_LABELS[aisle]}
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
              Adicionar à lista
            </button>
          </form>
        </BottomSheet>
      )}

      {/* Guided Continente Batches Queue Bottom Sheet */}
      {batchSheetOpen && continenteHandoff.isBatched && (
        <BottomSheet
          ariaLabel="Enviar para o Continente por lotes"
          testId="continente-batch-bar"
          eyebrow={`Continente Online · ${continenteHandoff.itemCount} artigos`}
          eyebrowClassName="text-signal-danger"
          title={`Enviar em ${continenteHandoff.batches.length} lotes`}
          closeAriaLabel="Fechar lotes do Continente"
          maxHeightClass="max-h-[82dvh]"
          onClose={() => setBatchSheetOpen(false)}
        >
          {sentBatchesCount > 0 && (
            <p
              data-testid="continente-batches-sent-count"
              className="tabular-nums mb-2 text-[13px] font-bold text-signal-ok"
            >
              {sentBatchesCount}/{continenteHandoff.batches.length}{' '}
              {sentBatchesCount === 1 ? 'lote enviado' : 'lotes enviados'}
            </p>
          )}

          <div className="divide-y divide-hairline border-t border-hairline">
            {continenteHandoff.batches.map((batch, idx) => {
              const isSent = Boolean(sentBatchPrompts[batch.prompt]);
              const isNextUp = idx === firstUnsentIdx;
              const copyBtnKey = `batch-${batch.batchIndex}`;
              const isCopied = copiedKey === copyBtnKey;

              return (
                <div
                  key={`${batch.batchIndex}-${batch.batchTotal}`}
                  className="flex min-h-[60px] items-center justify-between gap-2 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`tabular-nums text-[11px] font-bold uppercase tracking-[0.07em] ${
                        isSent
                          ? 'text-signal-ok'
                          : isNextUp
                            ? 'text-signal-danger'
                            : 'text-ink-muted'
                      }`}
                    >
                      Lote {batch.batchIndex}/{batch.batchTotal} · {batch.itemCount}{' '}
                      artigos
                    </p>
                    <p className="truncate text-[14px] font-semibold text-ink">
                      {batch.label}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      data-testid={`send-continente-batch-${batch.batchIndex}`}
                      data-sent={isSent ? 'true' : 'false'}
                      onClick={() => handleSendBatchToContinente(batch)}
                      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-bold transition-colors ${
                        isSent
                          ? 'bg-signal-ok-soft text-signal-ok'
                          : isNextUp
                            ? 'bg-signal-danger text-white hover:bg-signal-danger-hover'
                            : 'bg-subtle text-ink hover:bg-hairline'
                      }`}
                    >
                      {isSent ? (
                        <>
                          <Check className="h-4 w-4" strokeWidth={2.5} />
                          Enviado
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="h-4 w-4" />
                          Enviar
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid={`copy-continente-batch-${batch.batchIndex}`}
                      onClick={() => handleCopyBatchPrompt(batch)}
                      aria-label={`Copiar lote ${batch.batchIndex} de ${batch.batchTotal} para o Continente`}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
                    >
                      {isCopied ? (
                        <Check className="h-4 w-4 text-signal-ok" strokeWidth={2.5} />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </BottomSheet>
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          data-testid="continente-toast"
          className="fixed bottom-[calc(74px+env(safe-area-inset-bottom))] left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
        >
          <div className="flex items-center justify-between gap-2 rounded-xl bg-ink px-4 py-2 text-[13px] font-semibold text-white shadow-[0_8px_24px_rgba(25,25,23,0.28)]">
            <span className="py-1">{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="Fechar notificação"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
