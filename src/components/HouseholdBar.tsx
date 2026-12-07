import { useEffect, useState } from 'react';
import { ChevronDown, Minus, Plus, ShieldAlert } from 'lucide-react';
import {
  ALLERGEN_KEYS,
  ALLERGEN_LABELS,
  BRACKET_KEYS,
  BRACKET_META,
} from '../lib/constants';
import { formatIsoWeekRangePt } from '../lib/formatters';
import { BottomSheet } from './BottomSheet';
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
  hideHeader?: boolean;
  sheetOpen?: boolean;
  onSheetOpenChange?: (open: boolean) => void;
  onSetAdults: (count: number) => void;
  onToggleBracket: (bracket: BracketKey) => void;
  onToggleAllergen: (allergen: Allergen) => void;
}

export function HouseholdBar({
  household,
  activeWeek,
  currentWeekId,
  nextWeekId,
  hideHeader = false,
  sheetOpen: controlledOpen,
  onSheetOpenChange,
  onSetAdults,
  onToggleBracket,
  onToggleAllergen,
}: HouseholdBarProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const sheetOpen = controlledOpen ?? internalOpen;
  const setSheetOpen = (open: boolean) => {
    if (onSheetOpenChange) {
      onSheetOpenChange(open);
    } else {
      setInternalOpen(open);
    }
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  return (
    <>
      {!hideHeader && (
        <header
          data-testid="app-sticky-header"
          className={`sticky top-0 z-30 border-b border-hairline bg-canvas pt-[env(safe-area-inset-top)] transition-shadow duration-150 ${
            scrolled ? 'shadow-[0_2px_10px_rgba(25,25,23,0.06)]' : ''
          }`}
        >
          <div className="mx-auto flex min-h-[52px] max-w-md items-center justify-between gap-2 px-4">
            <h1 className="font-display text-[21px] font-bold tracking-tight text-ink">
              MesaPequena
            </h1>

            <button
              type="button"
              data-testid="household-sheet-trigger"
              onClick={() => setSheetOpen(true)}
              aria-expanded={sheetOpen}
              aria-label={`Configurar agregado familiar e alergénios (${activeWeekTitle})`}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-subtle px-3.5 text-[13px] font-semibold text-ink transition-colors hover:bg-hairline active:scale-[0.98]"
            >
              {excludedCount > 0 && (
                <ShieldAlert
                  aria-label={`${excludedCount} alergénios excluídos`}
                  className="h-3.5 w-3.5 shrink-0 text-signal-danger"
                />
              )}
              <span className="tabular-nums whitespace-nowrap">
                {household.adults}A · {summaryBracketText}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-ink-secondary" />
            </button>
          </div>
        </header>
      )}

      {/* Household & Allergens Bottom Sheet */}
      {sheetOpen && (
        <BottomSheet
          ariaLabel="Configuração do Agregado Familiar e Alergénios"
          testId="household-bottom-sheet"
          eyebrow={`${activeWeekTitle} · ${activeRangeLabel}`}
          eyebrowTestId="household-sheet-week-badge"
          eyebrowClassName={
            activeWeek === 'next' ? 'text-signal-danger' : 'text-accent'
          }
          title="Agregado e Alergénios"
          closeTestId="close-household-sheet-btn"
          closeAriaLabel="Fechar painel do agregado"
          onClose={() => setSheetOpen(false)}
        >
          {/* Adults Stepper Row */}
          <div className="flex items-center justify-between border-t border-hairline py-3.5">
            <span className="text-[15px] font-semibold text-ink">Adultos</span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSetAdults(household.adults - 1)}
                disabled={household.adults <= 1}
                aria-label="Diminuir adultos"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-ink transition-colors hover:bg-hairline disabled:opacity-30"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span
                data-testid="adults-count"
                className="tabular-nums w-9 text-center text-base font-bold text-ink"
              >
                {household.adults}
              </span>
              <button
                type="button"
                onClick={() => onSetAdults(household.adults + 1)}
                disabled={household.adults >= 4}
                aria-label="Aumentar adultos"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-ink transition-colors hover:bg-hairline disabled:opacity-30"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Child Age Brackets — Single-row friendly at 360px */}
          <div className="border-t border-hairline py-3.5">
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary">
              Idades das Crianças
            </p>
            <div
              className="flex flex-wrap gap-1.5"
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
                    className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl px-2.5 text-[13px] font-bold transition-colors ${
                      active
                        ? 'bg-accent text-white'
                        : 'bg-subtle text-ink-secondary hover:bg-hairline'
                    }`}
                  >
                    {BRACKET_META[key].shortLabel}
                  </button>
                );
              })}
            </div>

            {orderedActiveBrackets.length > 0 && (
              <div className="mt-3 space-y-1.5 border-l-2 border-accent/55 pl-3">
                {orderedActiveBrackets.map((key) => (
                  <p key={key} className="text-[13px] leading-snug text-ink-secondary">
                    <strong className="font-semibold text-ink">
                      {BRACKET_META[key].label}:
                    </strong>{' '}
                    {BRACKET_META[key].summary}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Allergen Exclusions */}
          <div className="border-t border-hairline py-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary">
                Excluir Alergénios
              </p>
              {excludedCount > 0 && (
                <span className="tabular-nums text-[13px] font-bold text-signal-danger">
                  {excludedCount} {excludedCount === 1 ? 'ativo' : 'ativos'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ALLERGEN_KEYS.map((allergen) => {
                const excluded = household.excludedAllergens.includes(allergen);
                return (
                  <button
                    key={allergen}
                    type="button"
                    data-testid={`allergen-toggle-${allergen}`}
                    aria-pressed={excluded}
                    onClick={() => onToggleAllergen(allergen)}
                    className={`min-h-[44px] rounded-xl px-3 text-[13px] font-semibold transition-colors ${
                      excluded
                        ? 'bg-signal-danger text-white'
                        : 'bg-subtle text-ink hover:bg-hairline'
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
            className="mt-2 flex min-h-[48px] w-full items-center justify-center rounded-xl bg-accent text-[15px] font-bold text-white transition-colors hover:bg-accent-hover active:scale-[0.99]"
          >
            Concluir
          </button>
        </BottomSheet>
      )}
    </>
  );
}
