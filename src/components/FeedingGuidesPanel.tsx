import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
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
      <div className="mt-2.5 border-l-[3px] border-[#B84323] bg-[#FAECE6]/75 py-2.5 pr-3 pl-3.5 text-[#671E0B]">
        <p className="flex items-center gap-1.5 text-xs font-extrabold">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B84323]" />
          {callout.title}
        </p>
        <p className="mt-1 text-xs leading-relaxed">{callout.text}</p>
      </div>
    );
  }
  if (callout.tone === 'tip') {
    return (
      <div className="mt-2.5 border-l-[3px] border-[#26593E] bg-[#E6EFE9]/75 py-2.5 pr-3 pl-3.5 text-[#1D4630]">
        <p className="flex items-center gap-1.5 text-xs font-extrabold">
          <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#26593E]" />
          {callout.title}
        </p>
        <p className="mt-1 text-xs leading-relaxed">{callout.text}</p>
      </div>
    );
  }
  return (
    <div className="mt-2.5 border-l-[3px] border-[#CEC5B4] bg-[#EFEAE0]/65 py-2.5 pr-3 pl-3.5 text-[#191E1A]">
      <p className="flex items-center gap-1.5 text-xs font-extrabold">
        <Info className="h-3.5 w-3.5 shrink-0 text-[#555E56]" />
        {callout.title}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-[#555E56]">{callout.text}</p>
    </div>
  );
}

export function FeedingGuidesPanel() {
  const [category, setCategory] = useState<GuideFilter>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string>(FEEDING_GUIDES[0].id);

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
      {/* Search Input + 44px Category Filter Strip */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#707870]" />
          <input
            type="search"
            data-testid="guides-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar nos guias (ex. mel, ferro, uvas)…"
            aria-label="Pesquisar nos guias de alimentação"
            className="min-h-[44px] w-full rounded-xl border border-[#E3DDD1] bg-[#FCFBF8] pr-3.5 pl-10 text-sm text-[#191E1A] placeholder:text-[#707870] focus:border-[#26593E] focus:outline-none"
          />
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            data-testid="guide-filter-all"
            onClick={() => setCategory('all')}
            className={`min-h-[44px] shrink-0 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
              category === 'all'
                ? 'bg-[#26593E] text-white'
                : 'text-[#555E56] hover:bg-[#EFEAE0]'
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
                className={`min-h-[44px] shrink-0 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#26593E] text-white'
                    : 'text-[#555E56] hover:bg-[#EFEAE0]'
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
        <div className="border-t border-[#E3DDD1] py-10 text-center">
          <p className="text-sm font-medium text-[#555E56]">
            Nenhum guia corresponde à pesquisa.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
            }}
            className="mt-3 inline-flex min-h-[44px] items-center rounded-xl border border-[#E3DDD1] px-4 text-xs font-semibold text-[#26593E] hover:bg-[#EFEAE0]"
          >
            Limpar pesquisa
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E3DDD1] border-t border-[#E3DDD1]">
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
                    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#26593E]">
                      {GUIDE_CATEGORY_LABELS[guide.category]} · {guide.ageRange} ·{' '}
                      <span className="tabular-nums text-[#707870]">
                        {guide.readMinutes} min
                      </span>
                    </p>
                    <h3 className="font-display mt-1 text-[18px] font-semibold leading-snug text-[#191E1A]">
                      {guide.title.replace(/90-90-90/g, '90\u201190\u201190').replace(/ & /g, ' e ')}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#555E56]">
                      {guide.subtitle}
                    </p>
                  </div>

                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#555E56]">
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
                    <p className="text-xs leading-relaxed text-[#191E1A]">
                      {guide.summary}
                    </p>

                    {/* Key Takeaways */}
                    <div className="border-y border-[#E3DDD1] py-3.5">
                      <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#26593E]">
                        Pontos-Chave
                      </p>
                      <ul className="space-y-2">
                        {guide.keyTakeaways.map((point, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-xs leading-relaxed text-[#191E1A]"
                          >
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#26593E]" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Visual Cut-Shape Progression */}
                    {guide.cutShapes && guide.cutShapes.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#555E56]">
                          Referência Visual de Cortes
                        </p>
                        <div className="divide-y divide-[#E3DDD1]">
                          {guide.cutShapes.map((item) => (
                            <div
                              key={item.shape}
                              className="flex items-start gap-3 py-2.5"
                            >
                              <CutShapeDiagram shape={item.shape} />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-[#191E1A]">
                                  {item.ageLabel}
                                </p>
                                <p className="mt-0.5 text-[11px] leading-relaxed text-[#555E56]">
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
                      <div className="overflow-hidden rounded-xl border border-[#E3DDD1]">
                        <div className="grid grid-cols-2 bg-[#EFEAE0] text-[11px] font-bold text-[#191E1A]">
                          <div className="border-r border-[#E3DDD1] px-3 py-2">
                            {guide.comparisonTable.leftHeader}
                          </div>
                          <div className="px-3 py-2">
                            {guide.comparisonTable.rightHeader}
                          </div>
                        </div>
                        <div className="divide-y divide-[#E3DDD1]">
                          {guide.comparisonTable.rows.map((row, idx) => (
                            <div key={idx} className="bg-[#FCFBF8]">
                              <p className="bg-[#F7F4EE] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#555E56]">
                                {row.topic}
                              </p>
                              <div className="grid grid-cols-2 text-[11px] leading-relaxed text-[#191E1A]">
                                <div className="border-r border-[#E3DDD1] px-3 py-2">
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
                          <h4 className="text-[13px] font-bold text-[#191E1A]">
                            {section.heading}
                          </h4>
                          <p className="text-xs leading-relaxed text-[#555E56]">
                            {section.body}
                          </p>
                          {section.bullets && section.bullets.length > 0 && (
                            <ul className="space-y-1.5 pl-1">
                              {section.bullets.map((b, bIdx) => (
                                <li
                                  key={bIdx}
                                  className="flex items-start gap-2 text-xs leading-relaxed text-[#191E1A]"
                                >
                                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#26593E]" />
                                  <span>{b}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                          {section.callout && <CalloutBox callout={section.callout} />}
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-[#E3DDD1] pt-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#707870]">
                        Fontes de Referência
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#555E56]">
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
