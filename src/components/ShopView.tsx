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
    <section className="mx-auto max-w-md px-4 pt-3 pb-24">
      <div className="mb-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold tracking-tight text-[#1C2420]">
              Lista de Compras
            </h2>
            <p
              data-testid="shop-week-context"
              className={`mt-0.5 text-[11px] font-bold ${
                activeWeek === 'next' ? 'text-[#B84C27]' : 'text-[#2F6F4E]'
              }`}
            >
              {weekTitleLabel} · {weekRangeLabel}
            </p>
            <p className="tabular-nums text-xs text-[#5C6862]">
              Faltam {totalCount - checkedCount} de {totalCount} artigos
            </p>
          </div>

          <button
            type="button"
            data-testid="shop-share-btn"
            onClick={onOpenShare}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#2F6F4E] px-3.5 text-xs font-bold text-white shadow-[0_2px_8px_rgba(47,111,78,0.22)] hover:bg-[#25593E]"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Partilhar</span>
          </button>
        </div>

        {/* Send to Continente Online action bar */}
        {continenteHandoff.isBatched ? (
          <div
            data-testid="continente-batch-bar"
            className="space-y-1.5 rounded-2xl bg-white p-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <span className="text-[11px] font-bold text-[#5C6862]">
                Enviar p/ Continente em {continenteHandoff.batches.length} lotes
              </span>
              {sentBatchesCount > 0 && (
                <span
                  data-testid="continente-batches-sent-count"
                  className="tabular-nums rounded-full bg-[#E8F2EC] px-2 py-0.5 text-[10px] font-bold text-[#2F6F4E]"
                >
                  {sentBatchesCount}/{continenteHandoff.batches.length}{' '}
                  {sentBatchesCount === 1 ? 'enviado' : 'enviados'}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              {continenteHandoff.batches.map((batch) => {
                const isSent = Boolean(sentBatchPrompts[batch.prompt]);
                const copyBtnKey = `batch-${batch.batchIndex}`;
                const isCopied = copiedKey === copyBtnKey;

                return (
                  <div
                    key={`${batch.batchIndex}-${batch.batchTotal}`}
                    className="flex items-center gap-1.5"
                  >
                    <button
                      type="button"
                      data-testid={`send-continente-batch-${batch.batchIndex}`}
                      data-sent={isSent ? 'true' : 'false'}
                      onClick={() => handleSendBatchToContinente(batch)}
                      className={`inline-flex min-h-[40px] min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3 text-xs font-bold transition-colors ${
                        isSent
                          ? 'bg-[#E8F2EC] text-[#2F6F4E] ring-1 ring-[#2F6F4E]/25 hover:bg-[#DCECE3]'
                          : 'bg-[#D96B43] text-white shadow-[0_2px_8px_rgba(217,107,67,0.22)] hover:bg-[#C05934]'
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        {isSent ? (
                          <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                        ) : (
                          <ShoppingCart className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span className="truncate">
                          Continente {batch.batchIndex}/{batch.batchTotal} ({batch.itemCount})
                        </span>
                        <span
                          className={`hidden truncate text-[11px] font-semibold sm:inline ${
                            isSent ? 'text-[#2F6F4E]/75' : 'text-white/80'
                          }`}
                        >
                          · {batch.label}
                        </span>
                      </span>

                      {isSent && (
                        <span className="shrink-0 rounded-full bg-[#2F6F4E]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#2F6F4E]">
                          Enviado
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      data-testid={`copy-continente-batch-${batch.batchIndex}`}
                      onClick={() => handleCopyBatchPrompt(batch)}
                      aria-label={`Copiar lote ${batch.batchIndex} de ${batch.batchTotal} para o Continente`}
                      title={`Copiar lote ${batch.batchIndex}/${batch.batchTotal}`}
                      className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl bg-[#F2EFE9] text-[#5C6862] transition-colors hover:bg-[#E7E2D8] hover:text-[#1C2420]"
                    >
                      {isCopied ? (
                        <Check className="h-4 w-4 text-[#2F6F4E]" strokeWidth={2.5} />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="send-continente-btn"
              disabled={continenteHandoff.itemCount === 0}
              onClick={handleSendToContinente}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#D96B43] px-4 text-xs font-bold text-white shadow-[0_2px_8px_rgba(217,107,67,0.22)] transition-colors hover:bg-[#C05934] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ShoppingCart className="h-4 w-4 shrink-0" />
              <span>Enviar p/ Continente</span>
              {continenteHandoff.itemCount > 0 && (
                <span className="tabular-nums rounded-full bg-white/20 px-1.5 py-0.5 text-[11px] font-bold">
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
              className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-2xl bg-[#F2EFE9] text-[#5C6862] transition-colors hover:bg-[#E7E2D8] hover:text-[#1C2420] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {copiedKey === 'single' ? (
                <Check className="h-4 w-4 text-[#2F6F4E]" strokeWidth={2.5} />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="toggle-pantry-btn"
            onClick={() => onSetHidePantry(!hidePantryStaples)}
            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors ${
              hidePantryStaples
                ? 'bg-[#E8F2EC] text-[#2F6F4E]'
                : 'bg-[#F2EFE9] text-[#5C6862] hover:bg-[#E7E2D8]'
            }`}
          >
            {hidePantryStaples ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            <span>
              {hidePantryStaples ? `Mostrar Despensa (${pantryCount})` : 'Ocultar Despensa'}
            </span>
          </button>

          {checkedCount > 0 && (
            <button
              type="button"
              onClick={onClearChecked}
              className="h-8 whitespace-nowrap rounded-full bg-[#F2EFE9] px-3 text-xs font-semibold text-[#5C6862] hover:bg-[#E7E2D8]"
            >
              Desmarcar ({checkedCount})
            </button>
          )}
        </div>
      </div>

      {/* Add custom item form */}
      <form
        onSubmit={handleSubmit}
        className="mb-3 flex items-center gap-1.5 rounded-2xl bg-white p-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
      >
        <input
          type="text"
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
          placeholder="Adicionar artigo…"
          aria-label="Nome do artigo personalizado"
          className="min-h-[40px] min-w-0 flex-1 rounded-xl bg-[#FAF8F5] px-3 text-sm text-[#1C2420] placeholder:text-[#8A948E] focus:outline-2 focus:outline-[#2F6F4E]"
        />
        <select
          value={customAisle}
          onChange={(e) => setCustomAisle(e.target.value as Aisle)}
          aria-label="Corredor do artigo"
          className="min-h-[40px] max-w-[136px] truncate rounded-xl bg-[#FAF8F5] px-2 text-xs font-semibold text-[#5C6862] focus:outline-2 focus:outline-[#2F6F4E]"
        >
          {AISLE_ORDER.map((aisle) => (
            <option key={aisle} value={aisle}>
              {AISLE_LABELS[aisle]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          aria-label="Adicionar artigo"
          className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl bg-[#2F6F4E] text-white hover:bg-[#25593E]"
        >
          <Plus className="h-4 w-4" />
        </button>
      </form>

      {/* Aisle groups */}
      <div className="flex flex-col gap-3">
        {aisleGroups.map(({ aisle, recipeItems, aisleCustom }) => (
          <div
            key={aisle}
            className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
          >
            <div className="flex items-center justify-between bg-[#FAF8F5]/65 px-4 py-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#5C6862]">
                {AISLE_LABELS[aisle]}
              </h3>
              <span className="tabular-nums text-[11px] font-semibold text-[#8A948E]">
                {recipeItems.length + aisleCustom.length}
              </span>
            </div>

            <ul className="divide-y divide-[#F2EFE9]/80">
              {recipeItems.map((item) => {
                const checked = Boolean(checkedGroceries[item.key]);
                return (
                  <li key={item.key} data-testid={`grocery-row-${item.canonical_id}`}>
                    <button
                      type="button"
                      onClick={() => onToggleItem(item.key)}
                      aria-pressed={checked}
                      className={`flex min-h-[48px] w-full items-center gap-3 px-4 py-2.5 text-left transition-all hover:bg-[#FAF8F5] ${
                        checked ? 'opacity-55' : ''
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition-colors ${
                          checked
                            ? 'bg-[#2F6F4E] text-white'
                            : 'bg-[#F2EFE9] ring-1 ring-[#D6CFC2]'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`truncate text-sm font-semibold ${
                              checked
                                ? 'text-[#8A948E] line-through'
                                : 'text-[#1C2420]'
                            }`}
                          >
                            {item.name}
                          </span>
                          {item.is_pantry_staple && (
                            <span className="shrink-0 rounded-full bg-[#F2EFE9] px-2 py-0.5 text-[10px] font-medium text-[#5C6862]">
                              Despensa
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-[#8A948E]">
                          {item.meals.length} {item.meals.length === 1 ? 'refeição' : 'refeições'}
                        </p>
                      </div>

                      <span
                        data-testid={`grocery-qty-${item.canonical_id}`}
                        className={`tabular-nums shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          checked
                            ? 'bg-[#F2EFE9] text-[#8A948E] line-through'
                            : 'bg-[#E8F2EC] text-[#2F6F4E]'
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
                  className={`flex min-h-[48px] items-center ${item.checked ? 'opacity-55' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleCustomItem(item.id)}
                    aria-pressed={item.checked}
                    className="flex min-h-[48px] flex-1 items-center gap-3 px-4 py-2.5 text-left hover:bg-[#FAF8F5]"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition-colors ${
                        item.checked
                          ? 'bg-[#2F6F4E] text-white'
                          : 'bg-[#F2EFE9] ring-1 ring-[#D6CFC2]'
                      }`}
                    >
                      {item.checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </span>
                    <span
                      className={`text-sm font-semibold ${
                        item.checked ? 'text-[#8A948E] line-through' : 'text-[#1C2420]'
                      }`}
                    >
                      {item.name}
                    </span>
                    <span className="rounded-full bg-[#FDF0EB] px-2 py-0.5 text-[10px] font-medium text-[#B84C27]">
                      Extra
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveCustomItem(item.id)}
                    aria-label={`Remover ${item.name}`}
                    className="mr-2 flex h-9 w-9 items-center justify-center rounded-xl text-[#8A948E] hover:bg-[#F2EFE9] hover:text-[#B84C27]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          data-testid="continente-toast"
          className="fixed bottom-20 left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
        >
          <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-[#1C2420] px-4 py-3 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(28,36,32,0.28)]">
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="Fechar notificação"
              className="shrink-0 rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
