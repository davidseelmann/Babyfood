import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronUp,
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
import type {
  Aisle,
  CustomGroceryItem,
  GroceryItem,
  WeekSlotKey,
} from '../types/recipe';

interface ShopViewProps {
  activeWeek: WeekSlotKey;
  activeWeekId: string;
  items: GroceryItem[];
  checkedGroceries: Record<string, boolean>;
  hidePantryStaples: boolean;
  customItems: CustomGroceryItem[];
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
  items,
  checkedGroceries,
  hidePantryStaples,
  customItems,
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
  const [addFormOpen, setAddFormOpen] = useState(false);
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
    setBatchSheetOpen(false);
  }, [activeWeekId]);

  useEffect(() => {
    if (!batchSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBatchSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [batchSheetOpen]);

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    onAddCustomItem(customName, customAisle);
    setCustomName('');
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

  return (
    <section className="mx-auto max-w-md px-4 pt-3 pb-36">
      <span data-testid="shop-week-context" className="sr-only">
        {weekTitleLabel} · {weekRangeLabel}
      </span>

      {/* Open Editorial Header */}
      <div className="flex items-end justify-between gap-3 pb-3">
        <div className="min-w-0">
          <h2 className="font-display text-[26px] font-semibold leading-none text-[#191E1A]">
            Compras
          </h2>
          <p className="tabular-nums mt-1.5 text-xs font-medium text-[#555E56]">
            Faltam {totalCount - checkedCount} de {totalCount} artigos
          </p>
        </div>

        <button
          type="button"
          data-testid="shop-share-btn"
          onClick={onOpenShare}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E3DDD1] bg-[#FCFBF8] px-3.5 text-xs font-semibold text-[#191E1A] transition-colors hover:bg-[#EFEAE0]"
        >
          <Share2 className="h-4 w-4 text-[#26593E]" />
          <span>Partilhar</span>
        </button>
      </div>

      {/* Single 44px Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-y border-[#E3DDD1] py-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="toggle-pantry-btn"
            onClick={() => onSetHidePantry(!hidePantryStaples)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold transition-colors ${
              hidePantryStaples
                ? 'bg-[#E6EFE9] text-[#26593E]'
                : 'text-[#555E56] hover:bg-[#EFEAE0]'
            }`}
          >
            {hidePantryStaples ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            <span>
              {hidePantryStaples ? `Despensa (${pantryCount})` : 'Ocultar despensa'}
            </span>
          </button>

          {checkedCount > 0 && (
            <button
              type="button"
              onClick={onClearChecked}
              className="min-h-[44px] whitespace-nowrap rounded-xl px-2.5 text-xs font-semibold text-[#555E56] transition-colors hover:bg-[#EFEAE0] hover:text-[#191E1A]"
            >
              Desmarcar ({checkedCount})
            </button>
          )}
        </div>

        <button
          type="button"
          data-testid="toggle-custom-item-btn"
          onClick={() => setAddFormOpen((v) => !v)}
          aria-expanded={addFormOpen}
          className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-semibold transition-colors ${
            addFormOpen
              ? 'bg-[#191E1A] text-white'
              : 'text-[#26593E] hover:bg-[#EFEAE0]'
          }`}
        >
          {addFormOpen ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              Fechar
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              Extra
            </>
          )}
        </button>
      </div>

      {/* Collapsible Ergonomic Custom Item Form (zero 360px cramping) */}
      {addFormOpen && (
        <form
          onSubmit={handleSubmit}
          data-testid="shop-custom-item-form"
          className="space-y-2.5 border-b border-[#E3DDD1] py-3"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Adicionar artigo extra…"
              aria-label="Nome do artigo personalizado"
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-[#E3DDD1] bg-[#FCFBF8] px-3.5 text-sm text-[#191E1A] placeholder:text-[#707870] focus:border-[#26593E] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Adicionar artigo"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#26593E] text-white hover:bg-[#1D4630]"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <div
            role="radiogroup"
            aria-label="Corredor do artigo"
            className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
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
                  className={`min-h-[44px] shrink-0 rounded-xl px-3 text-xs font-semibold transition-colors ${
                    selected
                      ? 'bg-[#26593E] text-white'
                      : 'border border-[#E3DDD1] bg-[#FCFBF8] text-[#555E56]'
                  }`}
                >
                  {AISLE_LABELS[aisle]}
                </button>
              );
            })}
          </div>
        </form>
      )}

      {/* Aisle Ledger Groups directly on Open Canvas */}
      {aisleGroups.length === 0 ? (
        <div className="py-12 text-center">
          <p className="font-display text-lg font-medium text-[#191E1A]">
            Lista vazia
          </p>
          <p className="mt-1 text-xs text-[#555E56]">
            {hidePantryStaples && pantryCount > 0
              ? 'Os ingredientes restantes são artigos de despensa.'
              : 'Planeie refeições na Ementa ou adicione um artigo extra.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6 pt-4">
          {aisleGroups.map(({ aisle, recipeItems, aisleCustom }) => (
            <div key={aisle}>
              <div className="flex items-baseline justify-between border-b border-[#E3DDD1] pb-1.5">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#555E56]">
                  {AISLE_LABELS[aisle]}
                </h3>
                <span className="tabular-nums text-xs font-medium text-[#707870]">
                  {recipeItems.length + aisleCustom.length}
                </span>
              </div>

              <ul className="divide-y divide-[#E3DDD1]/85">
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
                        className={`flex min-h-[52px] w-full items-center gap-3 py-2.5 text-left transition-opacity active:bg-[#EFEAE0]/50 ${
                          checked ? 'opacity-50' : ''
                        }`}
                      >
                        <span
                          className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border transition-colors ${
                            checked
                              ? 'border-[#26593E] bg-[#26593E] text-white'
                              : 'border-[#CEC5B4] bg-[#FCFBF8]'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                        </span>

                        <div className="min-w-0 flex-1">
                          <span
                            className={`block truncate text-[15px] font-medium ${
                              checked
                                ? 'text-[#707870] line-through'
                                : 'text-[#191E1A]'
                            }`}
                          >
                            {item.name}
                          </span>
                          <span className="block truncate text-[11px] text-[#707870]">
                            {item.meals.length}{' '}
                            {item.meals.length === 1 ? 'refeição' : 'refeições'}
                            {item.is_pantry_staple ? ' · Despensa' : ''}
                          </span>
                        </div>

                        <span
                          data-testid={`grocery-qty-${item.canonical_id}`}
                          className={`tabular-nums shrink-0 text-[14px] font-bold ${
                            checked
                              ? 'text-[#707870] line-through'
                              : 'text-[#26593E]'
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
                      className="flex min-h-[52px] min-w-0 flex-1 items-center gap-3 py-2.5 text-left active:bg-[#EFEAE0]/50"
                    >
                      <span
                        className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border transition-colors ${
                          item.checked
                            ? 'border-[#26593E] bg-[#26593E] text-white'
                            : 'border-[#CEC5B4] bg-[#FCFBF8]'
                        }`}
                      >
                        {item.checked && (
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-[15px] font-medium ${
                            item.checked
                              ? 'text-[#707870] line-through'
                              : 'text-[#191E1A]'
                          }`}
                        >
                          {item.name}
                        </span>
                        <span className="block text-[11px] font-medium text-[#B84323]">
                          Extra
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveCustomItem(item.id)}
                      aria-label={`Remover ${item.name}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#707870] transition-colors hover:bg-[#FAECE6] hover:text-[#B84323]"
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

      {/* Docked Continente Thumb Bar */}
      <div className="fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-30 border-t border-[#E3DDD1] bg-[#F7F4EE]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center gap-2 px-4 py-2">
          {continenteHandoff.isBatched ? (
            <button
              type="button"
              data-testid="continente-batches-trigger"
              onClick={() => setBatchSheetOpen(true)}
              className="inline-flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl bg-[#B84323] px-4 text-xs font-bold text-white transition-colors hover:bg-[#9D371B] active:scale-[0.99]"
            >
              <span className="inline-flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 shrink-0" />
                <span>
                  Enviar p/ Continente · {continenteHandoff.batches.length} lotes
                </span>
              </span>
              <span className="tabular-nums rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">
                {sentBatchesCount > 0
                  ? `${sentBatchesCount}/${continenteHandoff.batches.length}`
                  : continenteHandoff.itemCount}
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                data-testid="send-continente-btn"
                disabled={continenteHandoff.itemCount === 0}
                onClick={handleSendToContinente}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#B84323] px-4 text-xs font-bold text-white transition-colors hover:bg-[#9D371B] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ShoppingCart className="h-4 w-4 shrink-0" />
                <span>Enviar p/ Continente</span>
                {continenteHandoff.itemCount > 0 && (
                  <span className="tabular-nums rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">
                    {continenteHandoff.itemCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                data-testid="copy-continente-prompt-btn"
                disabled={continenteHandoff.itemCount === 0}
                onClick={handleCopyContinentePrompt}
                aria-label="Copiar prompt para o Continente"
                title="Copiar prompt"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E3DDD1] bg-[#F7F4EE] text-[#191E1A] transition-colors hover:bg-[#EFEAE0] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {copiedKey === 'single' ? (
                  <Check className="h-4 w-4 text-[#26593E]" strokeWidth={2.5} />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Native Continente Batches Bottom Sheet */}
      {batchSheetOpen && continenteHandoff.isBatched && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enviar para o Continente por lotes"
          data-testid="continente-batch-bar"
          onClick={() => setBatchSheetOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#191E1A]/45 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82dvh] w-full max-w-md overflow-y-auto rounded-t-[24px] bg-[#FCFBF8] px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-8px_32px_rgba(25,30,26,0.18)]"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#CEC5B4]" />

            <div className="flex items-start justify-between gap-2 pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#B84323]">
                  Continente Online · {continenteHandoff.itemCount} artigos
                </p>
                <h3 className="font-display mt-0.5 text-[22px] font-semibold text-[#191E1A]">
                  Enviar em {continenteHandoff.batches.length} lotes
                </h3>
                {sentBatchesCount > 0 && (
                  <p
                    data-testid="continente-batches-sent-count"
                    className="tabular-nums mt-1 text-xs font-bold text-[#26593E]"
                  >
                    {sentBatchesCount}/{continenteHandoff.batches.length}{' '}
                    {sentBatchesCount === 1 ? 'lote enviado' : 'lotes enviados'}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setBatchSheetOpen(false)}
                aria-label="Fechar lotes do Continente"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#555E56] hover:bg-[#EFEAE0] hover:text-[#191E1A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col gap-2 border-t border-[#E3DDD1] pt-3">
              {continenteHandoff.batches.map((batch) => {
                const isSent = Boolean(sentBatchPrompts[batch.prompt]);
                const copyBtnKey = `batch-${batch.batchIndex}`;
                const isCopied = copiedKey === copyBtnKey;

                return (
                  <div
                    key={`${batch.batchIndex}-${batch.batchTotal}`}
                    className="flex items-center gap-2"
                  >
                    <button
                      type="button"
                      data-testid={`send-continente-batch-${batch.batchIndex}`}
                      data-sent={isSent ? 'true' : 'false'}
                      onClick={() => handleSendBatchToContinente(batch)}
                      className={`inline-flex min-h-[48px] min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3.5 text-xs font-bold transition-colors ${
                        isSent
                          ? 'border border-[#26593E]/30 bg-[#E6EFE9] text-[#26593E]'
                          : 'bg-[#B84323] text-white hover:bg-[#9D371B]'
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        {isSent ? (
                          <Check className="h-4 w-4 shrink-0" strokeWidth={2.5} />
                        ) : (
                          <ShoppingCart className="h-4 w-4 shrink-0" />
                        )}
                        <span className="truncate">
                          Lote {batch.batchIndex}/{batch.batchTotal} · {batch.label} (
                          {batch.itemCount})
                        </span>
                      </span>
                      {isSent && (
                        <span className="shrink-0 text-[11px] font-bold">
                          Enviado
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid={`copy-continente-batch-${batch.batchIndex}`}
                      onClick={() => handleCopyBatchPrompt(batch)}
                      aria-label={`Copiar lote ${batch.batchIndex} de ${batch.batchTotal} para o Continente`}
                      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E3DDD1] bg-[#F7F4EE] text-[#191E1A] hover:bg-[#EFEAE0]"
                    >
                      {isCopied ? (
                        <Check className="h-4 w-4 text-[#26593E]" strokeWidth={2.5} />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          data-testid="continente-toast"
          className="fixed bottom-[calc(126px+env(safe-area-inset-bottom))] left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
        >
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#191E1A] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(25,30,26,0.28)]">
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
