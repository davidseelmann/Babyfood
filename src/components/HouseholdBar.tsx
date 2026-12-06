import { useEffect, useState } from 'react';
import { ChevronDown, Minus, Plus } from 'lucide-react';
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
  showWeekSwitcher?: boolean;
  onSelectWeek: (week: WeekSlotKey) => void;
  onSetAdults: (count: number) => void;
  onToggleBracket: (bracket: BracketKey) => void;
  onToggleAllergen: (allergen: Allergen) => void;
}

function AzulejoTileMark() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="h-5 w-5 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <rect x="1.5" y="1.5" width="7.5" height="7.5" rx="1.8" className="fill-accent" />
      <rect x="11" y="1.5" width="7.5" height="7.5" rx="1.8" className="fill-accent/25" />
      <rect x="1.5" y="11" width="7.5" height="7.5" rx="1.8" className="fill-accent/25" />
      <rect x="11" y="11" width="7.5" height="7.5" rx="1.8" className="fill-accent" />
    </svg>
  );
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
      <header
        data-testid="app-sticky-header"
        className={`sticky top-0 z-30 border-b border-hairline bg-canvas pt-[env(safe-area-inset-top)] transition-shadow duration-150 ${
          scrolled ? 'shadow-[0_2px_10px_rgba(14,26,43,0.06)]' : ''
        }`}
      >
        <div className="mx-auto max-w-md px-4">
          {/* Brand Wordmark + Tonal Household Trigger */}
          <div className="flex min-h-[52px] items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AzulejoTileMark />
              <h1 className="font-display text-[20px] font-bold tracking-tight text-ink">
                MesaPequena
              </h1>
            </div>

            <button
              type="button"
              data-testid="household-sheet-trigger"
              onClick={() => setSheetOpen(true)}
              aria-expanded={sheetOpen}
              aria-label={`Configurar agregado familiar e alergénios (${activeWeekTitle})`}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-subtle px-3.5 text-[13px] font-semibold text-ink transition-colors hover:bg-hairline active:scale-[0.98]"
            >
              {excludedCount > 0 && (
                <span
                  aria-label={`${excludedCount} alergénios excluídos`}
                  className="h-2 w-2 shrink-0 rounded-full bg-signal-danger"
                />
              )}
              <span className="tabular-nums whitespace-nowrap">
                {household.adults}A · {summaryBracketText}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-ink-secondary" />
            </button>
          </div>

          {/* Hairline Two-Week Switcher (shown on Plan & Shop tabs only) */}
          {showWeekSwitcher && (
            <div
              role="tablist"
              aria-label="Selecionar semana"
              data-testid="week-switcher"
              className="grid grid-cols-2 border-t border-hairline"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeWeek === 'current'}
                data-testid="week-switch-current"
                onClick={() => onSelectWeek('current')}
                className={`relative flex min-h-[46px] flex-col items-center justify-center px-2 py-1 text-center transition-colors ${
                  activeWeek === 'current'
                    ? 'text-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <span className="text-[13px] font-bold leading-tight">
                  Esta semana
                </span>
                {currentRangeLabel && (
                  <span
                    data-testid={
                      activeWeek === 'current' ? 'header-week-range' : undefined
                    }
                    className={`tabular-nums mt-0.5 text-[12px] font-medium leading-tight ${
                      activeWeek === 'current' ? 'text-accent' : 'text-ink-muted'
                    }`}
                  >
                    {currentRangeLabel}
                  </span>
                )}
                {activeWeek === 'current' && (
                  <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-accent" />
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
                    ? 'text-ink'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <span className="text-[13px] font-bold leading-tight">
                  Próx. semana
                </span>
                {nextRangeLabel && (
                  <span
                    data-testid={
                      activeWeek === 'next' ? 'header-week-range' : undefined
                    }
                    className={`tabular-nums mt-0.5 text-[12px] font-medium leading-tight ${
                      activeWeek === 'next'
                        ? 'text-signal-danger'
                        : 'text-ink-muted'
                    }`}
                  >
                    {nextRangeLabel}
                  </span>
                )}
                {activeWeek === 'next' && (
                  <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-signal-danger" />
                )}
              </button>
            </div>
          )}
        </div>
      </header>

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
          <div className="flex items-center justify-between border-t border-hairline py-4">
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

          {/* Child Age Brackets — Responsive wrap at 360px & 390px */}
          <div className="border-t border-hairline py-4">
            <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary">
              Idades das Crianças
            </p>
            <div
              className="flex flex-wrap gap-2"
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
                    className={`flex min-h-[44px] items-center justify-center rounded-xl px-3.5 text-[13px] font-bold transition-colors ${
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
          <div className="border-t border-hairline py-4">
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
            <div className="flex flex-wrap gap-2">
              {ALLERGEN_KEYS.map((allergen) => {
                const excluded = household.excludedAllergens.includes(allergen);
                return (
                  <button
                    key={allergen}
                    type="button"
                    data-testid={`allergen-toggle-${allergen}`}
                    aria-pressed={excluded}
                    onClick={() => onToggleAllergen(allergen)}
                    className={`min-h-[44px] rounded-xl px-3.5 text-[13px] font-semibold transition-colors ${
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
