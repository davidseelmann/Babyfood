import { formatIsoWeekRangePt } from '../lib/formatters';
import type { WeekSlotKey } from '../types/recipe';

interface WeekSwitcherProps {
  activeWeek: WeekSlotKey;
  currentWeekId: string;
  nextWeekId: string;
  onSelectWeek: (week: WeekSlotKey) => void;
}

export function WeekSwitcher({
  activeWeek,
  currentWeekId,
  nextWeekId,
  onSelectWeek,
}: WeekSwitcherProps) {
  const currentRangeLabel = formatIsoWeekRangePt(currentWeekId);
  const nextRangeLabel = formatIsoWeekRangePt(nextWeekId);

  return (
    <div
      role="tablist"
      aria-label="Selecionar semana"
      data-testid="week-switcher"
      className="grid grid-cols-2 border-b border-hairline"
    >
      <button
        type="button"
        role="tab"
        aria-selected={activeWeek === 'current'}
        data-testid="week-switch-current"
        onClick={() => onSelectWeek('current')}
        className={`relative flex min-h-[48px] flex-col items-center justify-center px-2 py-1.5 text-center transition-colors ${
          activeWeek === 'current'
            ? 'text-ink'
            : 'text-ink-muted hover:text-ink'
        }`}
      >
        <span className="text-[13px] font-bold leading-tight">Esta semana</span>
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
          <span className="absolute inset-x-6 bottom-0 h-[2px] rounded-full bg-accent" />
        )}
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeWeek === 'next'}
        data-testid="week-switch-next"
        onClick={() => onSelectWeek('next')}
        className={`relative flex min-h-[48px] flex-col items-center justify-center px-2 py-1.5 text-center transition-colors ${
          activeWeek === 'next' ? 'text-ink' : 'text-ink-muted hover:text-ink'
        }`}
      >
        <span className="text-[13px] font-bold leading-tight">Próx. semana</span>
        {nextRangeLabel && (
          <span
            data-testid={activeWeek === 'next' ? 'header-week-range' : undefined}
            className={`tabular-nums mt-0.5 text-[12px] font-medium leading-tight ${
              activeWeek === 'next' ? 'text-signal-danger' : 'text-ink-muted'
            }`}
          >
            {nextRangeLabel}
          </span>
        )}
        {activeWeek === 'next' && (
          <span className="absolute inset-x-6 bottom-0 h-[2px] rounded-full bg-signal-danger" />
        )}
      </button>
    </div>
  );
}
