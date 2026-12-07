import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Info,
  Lightbulb,
  Search,
} from 'lucide-react';
import { FEEDING_GUIDES, GUIDE_CATEGORY_LABELS } from '../lib/feedingGuides';
import { CutShapeDiagram } from './CutShapeDiagram';
import type { FeedingGuide, GuideCategory } from '../types/recipe';

type GuideFilter = 'all' | GuideCategory;

const CATEGORY_ORDER: GuideCategory[] = [
  'seguranca',
  'progressao',
  'nutricao',
  'cozinha',
];

function CalloutBox({
  callout,
}: {
  callout: NonNullable<FeedingGuide['sections'][number]['callout']>;
}) {
  if (callout.tone === 'warning') {
    return (
      <div className="mt-2.5 rounded-r-xl border-l-[3px] border-signal-danger bg-signal-danger-soft py-2.5 pr-3 pl-3.5 text-signal-danger-ink">
        <p className="flex items-center gap-1.5 text-[13px] font-extrabold">
          <AlertTriangle className="h-4 w-4 shrink-0 text-signal-danger" />
          {callout.title}
        </p>
        <p className="mt-1 text-[14px] leading-relaxed">{callout.text}</p>
      </div>
    );
  }
  if (callout.tone === 'tip') {
    return (
      <div className="mt-2.5 rounded-r-xl border-l-[3px] border-accent bg-accent-soft py-2.5 pr-3 pl-3.5 text-ink">
        <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-accent">
          <Lightbulb className="h-4 w-4 shrink-0" />
          {callout.title}
        </p>
        <p className="mt-1 text-[14px] leading-relaxed">{callout.text}</p>
      </div>
    );
  }
  return (
    <div className="mt-2.5 rounded-r-xl border-l-[3px] border-border-strong bg-subtle py-2.5 pr-3 pl-3.5 text-ink">
      <p className="flex items-center gap-1.5 text-[13px] font-extrabold">
        <Info className="h-4 w-4 shrink-0 text-ink-secondary" />
        {callout.title}
      </p>
      <p className="mt-1 text-[14px] leading-relaxed text-ink-secondary">
        {callout.text}
      </p>
    </div>
  );
}

export function FeedingGuidesPanel() {
  const [category, setCategory] = useState<GuideFilter>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string>('');

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FEEDING_GUIDES.filter((g) => {
      if (category !== 'all' && g.category !== category) return false;
      if (!q) return true;
      const haystack = [
        g.title,
        g.subtitle,
        g.summary,
        ...g.keyTakeaways,
        ...g.sections.flatMap((s) => [s.heading, s.body, ...(s.bullets ?? [])]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [category, query]);

  return (
    <div data-testid="feeding-guides-panel" className="space-y-3">
      {/* Search Input (>=16px) + Single-Row Scrollable Category Filter Strip */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            data-testid="guides-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar guias (mel, ferro, uvas…)"
            aria-label="Pesquisar nos guias de alimentação"
            className="min-h-[48px] w-full rounded-xl border border-border-strong bg-elevated pr-3.5 pl-10 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>

        <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5">
          <button
            type="button"
            data-testid="guide-filter-all"
            onClick={() => setCategory('all')}
            className={`min-h-[44px] shrink-0 rounded-xl px-3.5 text-[13px] font-semibold transition-colors ${
              category === 'all'
                ? 'bg-accent text-white'
                : 'bg-subtle text-ink-secondary hover:bg-hairline'
            }`}
          >
            Todos ({FEEDING_GUIDES.length})
          </button>
          {CATEGORY_ORDER.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                data-testid={`guide-filter-${cat}`}
                onClick={() => setCategory(cat)}
                className={`min-h-[44px] shrink-0 rounded-xl px-3.5 text-[13px] font-semibold transition-colors ${
                  active
                    ? 'bg-accent text-white'
                    : 'bg-subtle text-ink-secondary hover:bg-hairline'
                }`}
              >
                {GUIDE_CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Editorial Hairline Accordion List */}
      {filteredGuides.length === 0 ? (
        <div className="border-t border-hairline py-10 text-center">
          <p className="text-[15px] font-medium text-ink-secondary">
            Nenhum guia corresponde à pesquisa.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-xl bg-subtle px-4 text-[13px] font-bold text-accent hover:bg-hairline"
          >
            Limpar pesquisa
          </button>
        </div>
      ) : (
        <div className="divide-y divide-hairline border-t border-hairline">
          {filteredGuides.map((guide) => {
            const isOpen = expandedId === guide.id;
            return (
              <article
                key={guide.id}
                data-testid={`feeding-guide-card-${guide.id}`}
              >
                <button
                  type="button"
                  data-testid={`feeding-guide-toggle-${guide.id}`}
                  onClick={() => setExpandedId(isOpen ? '' : guide.id)}
                  aria-expanded={isOpen}
                  className="flex min-h-[72px] w-full items-start justify-between gap-2 py-4 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.07em] text-accent">
                      {GUIDE_CATEGORY_LABELS[guide.category]} · {guide.ageRange} ·{' '}
                      <span className="tabular-nums text-ink-muted">
                        {guide.readMinutes} min
                      </span>
                    </p>
                    <h3 className="font-display mt-1 text-[19px] font-bold leading-snug text-ink">
                      {guide.title
                        .replace(/90-90-90/g, '90\u201190\u201190')
                        .replace(/ & /g, ' e ')}
                    </h3>
                    <p className="mt-1 text-[14px] leading-relaxed text-ink-secondary">
                      {guide.subtitle}
                    </p>
                  </div>

                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-secondary">
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div
                    data-testid={`feeding-guide-body-${guide.id}`}
                    className="space-y-4 pb-5"
                  >
                    <p className="text-[15px] leading-relaxed text-ink">
                      {guide.summary}
                    </p>

                    {/* Key Takeaways with clean editorial tabular numbers */}
                    <div className="border-y border-hairline py-3.5">
                      <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
                        Pontos-Chave
                      </p>
                      <ul className="space-y-2.5">
                        {guide.keyTakeaways.map((point, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 text-[15px] leading-relaxed text-ink"
                          >
                            <span className="font-display tabular-nums mt-0.5 shrink-0 text-[13px] font-bold text-accent">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Visual Cut-Shape Progression */}
                    {guide.cutShapes && guide.cutShapes.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-secondary">
                          Referência Visual de Cortes
                        </p>
                        <div className="divide-y divide-hairline">
                          {guide.cutShapes.map((item) => (
                            <div
                              key={item.shape}
                              className="flex items-start gap-3 py-2.5"
                            >
                              <CutShapeDiagram shape={item.shape} />
                              <div className="min-w-0 flex-1">
                                <p className="text-[14px] font-bold text-ink">
                                  {item.ageLabel}
                                </p>
                                <p className="mt-0.5 text-[13px] leading-relaxed text-ink-secondary">
                                  {item.examples}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Comparison Table */}
                    {guide.comparisonTable && (
                      <div className="overflow-hidden rounded-xl border border-hairline">
                        <div className="grid grid-cols-2 bg-subtle text-[12px] font-bold text-ink">
                          <div className="border-r border-hairline px-3 py-2">
                            {guide.comparisonTable.leftHeader}
                          </div>
                          <div className="px-3 py-2">
                            {guide.comparisonTable.rightHeader}
                          </div>
                        </div>
                        <div className="divide-y divide-hairline">
                          {guide.comparisonTable.rows.map((row, idx) => (
                            <div key={idx} className="bg-elevated">
                              <p className="bg-canvas px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-ink-secondary">
                                {row.topic}
                              </p>
                              <div className="grid grid-cols-2 text-[13px] leading-relaxed text-ink">
                                <div className="border-r border-hairline px-3 py-2">
                                  {row.left}
                                </div>
                                <div className="px-3 py-2">{row.right}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Detailed Sections */}
                    <div className="space-y-4">
                      {guide.sections.map((section, idx) => (
                        <div key={idx} className="space-y-1.5">
                          <h4 className="text-[16px] font-bold text-ink">
                            {section.heading}
                          </h4>
                          <p className="text-[15px] leading-relaxed text-ink-secondary">
                            {section.body}
                          </p>
                          {section.bullets && section.bullets.length > 0 && (
                            <ul className="space-y-1.5 pl-1">
                              {section.bullets.map((b, bIdx) => (
                                <li
                                  key={bIdx}
                                  className="flex items-start gap-2.5 text-[15px] leading-relaxed text-ink"
                                >
                                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                                  <span>{b}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                          {section.callout && <CalloutBox callout={section.callout} />}
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-hairline pt-2.5">
                      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                        Fontes de Referência
                      </p>
                      <p className="mt-0.5 text-[13px] leading-relaxed text-ink-secondary">
                        {guide.sources.join(' · ')}
                      </p>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
