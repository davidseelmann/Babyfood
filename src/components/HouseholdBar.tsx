import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ChevronDown, Minus, Plus, X } from 'lucide-react';
import {
  ALLERGEN_KEYS,
  ALLERGEN_LABELS,
  BRACKET_KEYS,
  BRACKET_META,
} from '../lib/constants';
import { formatIsoWeekRangePt } from '../lib/formatters';
import type {
  Allergen,
  BracketKey,
  HouseholdConfig,
  WeekSlotKey,
} from '../types/recipe';

interface HouseholdBarProps {
  household: HouseholdConfig;
  activeWeek: WeekSlotKey;
  currentWeekId: string;
  nextWeekId: string;
  showWeekSwitcher?: boolean;
  onSelectWeek: (week: WeekSlotKey) => void;
  onSetAdults: (count: number) => void;
  onToggleBracket: (bracket: BracketKey) => void;
  onToggleAllergen: (allergen: Allergen) => void;
}

export function HouseholdBar({
  household,
  activeWeek,
  currentWeekId,
  nextWeekId,
  showWeekSwitcher = true,
  onSelectWeek,
  onSetAdults,
  onToggleBracket,
  onToggleAllergen,
}: HouseholdBarProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [dragY, setDragY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sheetOpen]);

  const orderedActiveBrackets = BRACKET_KEYS.filter((k) =>
    household.activeBrackets.includes(k),
  );
  const excludedCount = household.excludedAllergens.length;
  const currentRangeLabel = formatIsoWeekRangePt(currentWeekId);
  const nextRangeLabel = formatIsoWeekRangePt(nextWeekId);
  const activeWeekTitle =
    activeWeek === 'next' ? 'Próxima semana' : 'Esta semana';
  const activeRangeLabel =
    activeWeek === 'next' ? nextRangeLabel : currentRangeLabel;

  const summaryBracketText =
    orderedActiveBrackets.length === 0
      ? 'Adultos'
      : orderedActiveBrackets.length === 1
        ? BRACKET_META[orderedActiveBrackets[0]].shortLabel
        : `${BRACKET_META[orderedActiveBrackets[0]].shortLabel} +${orderedActiveBrackets.length - 1}`;

  const handleSheetPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.clientY;
  };

  const handleSheetPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    if (dy > 0) setDragY(dy);
  };

  const handleSheetPointerUp = () => {
    if (dragY > 64) setSheetOpen(false);
    setDragY(0);
    dragStartYRef.current = null;
  };

  return (
    <>
      <header
        data-testid="app-sticky-header"
        className={`sticky top-0 z-30 border-b border-[#E3DDD1] bg-[#F7F4EE]/95 pt-[env(safe-area-inset-top)] backdrop-blur-md transition-shadow duration-200 ${
          scrolled ? 'shadow-[0_2px_12px_rgba(25,30,26,0.06)]' : ''
        }`}
      >
        <div className="mx-auto max-w-md px-4">
          {/* Editorial Wordmark + Household Trigger */}
          <div className="flex min-h-[52px] items-center justify-between gap-2">
            <h1 className="font-display text-[21px] font-semibold tracking-tight text-[#191E1A]">
              MesaPequena
            </h1>

            <button
              type="button"
              data-testid="household-sheet-trigger"
              onClick={() => setSheetOpen(true)}
              aria-expanded={sheetOpen}
              aria-label={`Configurar agregado familiar e alergénios (${activeWeekTitle})`}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-[#E3DDD1] bg-[#FCFBF8] px-3 text-xs font-semibold text-[#191E1A] transition-colors hover:bg-[#EFEAE0] active:scale-[0.98]"
            >
              {excludedCount > 0 && (
                <span
                  aria-label={`${excludedCount} alergénios excluídos`}
                  className="h-2 w-2 shrink-0 rounded-full bg-[#B84323]"
                />
              )}
              <span className="tabular-nums whitespace-nowrap">
                {household.adults}A · {summaryBracketText}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[#555E56]" />
            </button>
          </div>

          {/* Hairline Two-Week Switcher (shown on Plan & Shop tabs only) */}
          {showWeekSwitcher && (
            <div
              role="tablist"
              aria-label="Selecionar semana"
              data-testid="week-switcher"
              className="grid grid-cols-2 border-t border-[#E3DDD1]/75"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeWeek === 'current'}
                data-testid="week-switch-current"
                onClick={() => onSelectWeek('current')}
                className={`relative flex min-h-[46px] flex-col items-center justify-center px-2 py-1 text-center transition-colors ${
                  activeWeek === 'current'
                    ? 'text-[#191E1A]'
                    : 'text-[#555E56] hover:text-[#191E1A]'
                }`}
              >
                <span className="text-[12px] font-bold leading-tight">
                  Esta semana
                </span>
                {currentRangeLabel && (
                  <span
                    data-testid={
                      activeWeek === 'current' ? 'header-week-range' : undefined
                    }
                    className={`tabular-nums mt-0.5 text-[11px] font-medium leading-tight ${
                      activeWeek === 'current'
                        ? 'text-[#26593E]'
                        : 'text-[#707870]'
                    }`}
                  >
                    {currentRangeLabel}
                  </span>
                )}
                {activeWeek === 'current' && (
                  <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-[#26593E]" />
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeWeek === 'next'}
                data-testid="week-switch-next"
                onClick={() => onSelectWeek('next')}
                className={`relative flex min-h-[46px] flex-col items-center justify-center px-2 py-1 text-center transition-colors ${
                  activeWeek === 'next'
                    ? 'text-[#191E1A]'
                    : 'text-[#555E56] hover:text-[#191E1A]'
                }`}
              >
                <span className="text-[12px] font-bold leading-tight">
                  Próx. semana
                </span>
                {nextRangeLabel && (
                  <span
                    data-testid={
                      activeWeek === 'next' ? 'header-week-range' : undefined
                    }
                    className={`tabular-nums mt-0.5 text-[11px] font-medium leading-tight ${
                      activeWeek === 'next'
                        ? 'text-[#B84323]'
                        : 'text-[#707870]'
                    }`}
                  >
                    {nextRangeLabel}
                  </span>
                )}
                {activeWeek === 'next' && (
                  <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-[#B84323]" />
                )}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Household & Allergens Bottom Sheet */}
      {sheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Configuração do Agregado Familiar e Alergénios"
          data-testid="household-bottom-sheet"
          onClick={() => setSheetOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#191E1A]/45 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
              transition: dragY === 0 ? 'transform 180ms ease-out' : undefined,
            }}
            className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[24px] bg-[#FCFBF8] px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-8px_32px_rgba(25,30,26,0.18)]"
          >
            {/* Drag Handle */}
            <div
              onPointerDown={handleSheetPointerDown}
              onPointerMove={handleSheetPointerMove}
              onPointerUp={handleSheetPointerUp}
              onPointerCancel={handleSheetPointerUp}
              className="mx-auto mb-2 flex w-full cursor-grab justify-center py-1 touch-none"
            >
              <span className="h-1 w-10 rounded-full bg-[#CEC5B4]" />
            </div>

            {/* Sheet Header */}
            <div className="flex items-start justify-between gap-2 pb-4">
              <div>
                <p
                  data-testid="household-sheet-week-badge"
                  className={`text-[11px] font-bold uppercase tracking-[0.1em] ${
                    activeWeek === 'next' ? 'text-[#B84323]' : 'text-[#26593E]'
                  }`}
                >
                  {activeWeekTitle} · {activeRangeLabel}
                </p>
                <h2 className="font-display mt-0.5 text-[22px] font-semibold leading-tight text-[#191E1A]">
                  Agregado e Alergénios
                </h2>
              </div>

              <button
                type="button"
                data-testid="close-household-sheet-btn"
                onClick={() => setSheetOpen(false)}
                aria-label="Fechar painel do agregado"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#555E56] transition-colors hover:bg-[#EFEAE0] hover:text-[#191E1A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Adults Row (flattened, hairline bounded) */}
            <div className="flex items-center justify-between border-t border-[#E3DDD1] py-4">
              <span className="text-[15px] font-semibold text-[#191E1A]">
                Adultos
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSetAdults(household.adults - 1)}
                  disabled={household.adults <= 1}
                  aria-label="Diminuir adultos"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E3DDD1] bg-[#F7F4EE] text-[#191E1A] transition-colors hover:bg-[#EFEAE0] disabled:opacity-30"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span
                  data-testid="adults-count"
                  className="tabular-nums w-9 text-center text-base font-bold text-[#191E1A]"
                >
                  {household.adults}
                </span>
                <button
                  type="button"
                  onClick={() => onSetAdults(household.adults + 1)}
                  disabled={household.adults >= 4}
                  aria-label="Aumentar adultos"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E3DDD1] bg-[#F7F4EE] text-[#191E1A] transition-colors hover:bg-[#EFEAE0] disabled:opacity-30"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Child Age Brackets — Single 5-up row at 360px & 390px */}
            <div className="border-t border-[#E3DDD1] py-4">
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#555E56]">
                Idades das Crianças
              </p>
              <div
                className="grid grid-cols-5 gap-1.5"
                role="group"
                aria-label="Faixas etárias das crianças"
              >
                {BRACKET_KEYS.map((key) => {
                  const active = household.activeBrackets.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      data-testid={`bracket-pill-${key}`}
                      aria-pressed={active}
                      onClick={() => onToggleBracket(key)}
                      className={`flex min-h-[44px] items-center justify-center rounded-xl px-1 text-xs font-bold transition-colors ${
                        active
                          ? 'bg-[#26593E] text-white'
                          : 'border border-[#E3DDD1] bg-[#F7F4EE] text-[#555E56] hover:bg-[#EFEAE0]'
                      }`}
                    >
                      {BRACKET_META[key].shortLabel}
                    </button>
                  );
                })}
              </div>

              {orderedActiveBrackets.length > 0 && (
                <div className="mt-3 space-y-1.5 border-l-2 border-[#26593E]/45 pl-3">
                  {orderedActiveBrackets.map((key) => (
                    <p
                      key={key}
                      className="text-xs leading-snug text-[#555E56]"
                    >
                      <strong className="font-semibold text-[#191E1A]">
                        {BRACKET_META[key].label}:
                      </strong>{' '}
                      {BRACKET_META[key].summary}
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* Allergen Exclusions */}
            <div className="border-t border-[#E3DDD1] py-4">
              <div className="mb-2.5 flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#555E56]">
                  Excluir Alergénios
                </p>
                {excludedCount > 0 && (
                  <span className="tabular-nums text-xs font-bold text-[#B84323]">
                    {excludedCount} {excludedCount === 1 ? 'ativo' : 'ativos'}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {ALLERGEN_KEYS.map((allergen) => {
                  const excluded =
                    household.excludedAllergens.includes(allergen);
                  return (
                    <button
                      key={allergen}
                      type="button"
                      data-testid={`allergen-toggle-${allergen}`}
                      aria-pressed={excluded}
                      onClick={() => onToggleAllergen(allergen)}
                      className={`min-h-[44px] rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                        excluded
                          ? 'bg-[#B84323] text-white'
                          : 'border border-[#E3DDD1] bg-[#F7F4EE] text-[#191E1A] hover:bg-[#EFEAE0]'
                      }`}
                    >
                      {ALLERGEN_LABELS[allergen]}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#26593E] text-sm font-bold text-white transition-colors hover:bg-[#1D4630] active:scale-[0.99]"
            >
              Concluir
            </button>
          </div>
        </div>
      )}
    </>
  );
}
