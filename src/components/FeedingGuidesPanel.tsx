import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Info,
  Lightbulb,
  Search,
  ShieldCheck,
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
      <div className="mt-2.5 rounded-xl bg-[#FDF0EB] p-3 text-[#7A2A10]">
        <p className="flex items-center gap-1.5 text-xs font-extrabold">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#D96B43]" />
          {callout.title}
        </p>
        <p className="mt-1 text-xs leading-relaxed">{callout.text}</p>
      </div>
    );
  }
  if (callout.tone === 'tip') {
    return (
      <div className="mt-2.5 rounded-xl bg-[#E8F2EC] p-3 text-[#1F4E36]">
        <p className="flex items-center gap-1.5 text-xs font-extrabold">
          <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#2F6F4E]" />
          {callout.title}
        </p>
        <p className="mt-1 text-xs leading-relaxed">{callout.text}</p>
      </div>
    );
  }
  return (
    <div className="mt-2.5 rounded-xl bg-[#F2EFE9] p-3 text-[#37423C]">
      <p className="flex items-center gap-1.5 text-xs font-extrabold">
        <Info className="h-3.5 w-3.5 shrink-0 text-[#5C6862]" />
        {callout.title}
      </p>
      <p className="mt-1 text-xs leading-relaxed">{callout.text}</p>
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
      {/* Intro Banner */}
      <div className="rounded-2xl bg-[#E8F2EC]/75 p-4 shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2F6F4E] text-white">
            <BookOpen className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-extrabold text-[#1C2420]">
              Guias Completos de Alimentação
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#44594E]">
              {FEEDING_GUIDES.length} guias práticos e detalhados baseados nas orientações da DGS Portugal, ESPGHAN e Solid Starts — da postura segura às técnicas de chef sem sal.
            </p>
          </div>
        </div>
      </div>

      {/* Search + Category Filter Pills */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8A948E]" />
          <input
            type="search"
            data-testid="guides-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar nos guias (ex. mel, ferro, uvas, alergénios)…"
            aria-label="Pesquisar nos guias de alimentação"
            className="min-h-[42px] w-full rounded-2xl bg-white pr-3.5 pl-10 text-xs font-medium text-[#1C2420] shadow-[0_2px_10px_rgba(0,0,0,0.04)] placeholder:text-[#8A948E] focus:outline-2 focus:outline-[#2F6F4E]"
          />
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            data-testid="guide-filter-all"
            onClick={() => setCategory('all')}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              category === 'all'
                ? 'bg-[#1C2420] text-white'
                : 'bg-[#F2EFE9] text-[#5C6862] hover:bg-[#E7E2D8]'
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
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#1C2420] text-white'
                    : 'bg-[#F2EFE9] text-[#5C6862] hover:bg-[#E7E2D8]'
                }`}
              >
                {GUIDE_CATEGORY_LABELS[cat]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Guides Accordion List */}
      {filteredGuides.length === 0 ? (
        <div className="rounded-2xl bg-white p-6 text-center text-xs text-[#5C6862] shadow-[0_2px_10px_rgba(0,0,0,0.04)]">
          Nenhum guia corresponde à pesquisa. Tente outro termo (ex. ferro, sal, corte, engasgamento).
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredGuides.map((guide) => {
            const isOpen = expandedId === guide.id;
            return (
              <article
                key={guide.id}
                data-testid={`feeding-guide-card-${guide.id}`}
                className="overflow-hidden rounded-2xl bg-white shadow-[0_2px_10px_rgba(0,0,0,0.04)]"
              >
                <button
                  type="button"
                  data-testid={`feeding-guide-toggle-${guide.id}`}
                  onClick={() => setExpandedId(isOpen ? '' : guide.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-start justify-between gap-3 p-4 text-left transition-colors hover:bg-[#FAF8F5]/70"
                >
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#E8F2EC] px-2.5 py-0.5 text-[10px] font-bold text-[#2F6F4E]">
                        {GUIDE_CATEGORY_LABELS[guide.category]}
                      </span>
                      <span className="rounded-full bg-[#F2EFE9] px-2 py-0.5 text-[10px] font-semibold text-[#5C6862]">
                        {guide.ageRange}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#8A948E]">
                        <Clock className="h-3 w-3" />
                        {guide.readMinutes} min
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold leading-snug text-[#1C2420]">
                      {guide.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#5C6862]">
                      {guide.subtitle}
                    </p>
                  </div>

                  <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F2EFE9] text-[#5C6862]">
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
                    className="space-y-4 border-t border-[#F2EFE9] px-4 pt-3.5 pb-4"
                  >
                    {/* Summary */}
                    <p className="text-xs leading-relaxed text-[#37423C]">
                      {guide.summary}
                    </p>

                    {/* Key Takeaways */}
                    <div className="rounded-xl bg-[#FAF8F5] p-3.5">
                      <p className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#2F6F4E]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Pontos-Chave
                      </p>
                      <ul className="space-y-1.5">
                        {guide.keyTakeaways.map((point, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-xs leading-relaxed text-[#1C2420]"
                          >
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2F6F4E]" />
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Visual Cut-Shape Progression Cards (if present) */}
                    {guide.cutShapes && guide.cutShapes.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#5C6862]">
                          Referência Visual de Cortes
                        </p>
                        <div className="grid grid-cols-1 gap-2">
                          {guide.cutShapes.map((item) => (
                            <div
                              key={item.shape}
                              className="flex items-start gap-3 rounded-xl border border-[#F2EFE9] bg-[#FAF8F5]/60 p-2.5"
                            >
                              <CutShapeDiagram shape={item.shape} />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-[#1C2420]">
                                  {item.ageLabel}
                                </p>
                                <p className="mt-0.5 text-[11px] leading-relaxed text-[#5C6862]">
                                  {item.examples}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Comparison Table (if present) */}
                    {guide.comparisonTable && (
                      <div className="overflow-hidden rounded-xl border border-[#ECE7DE]">
                        <div className="grid grid-cols-2 bg-[#F2EFE9] text-[11px] font-extrabold text-[#1C2420]">
                          <div className="border-r border-[#E3DDD2] px-3 py-2">
                            {guide.comparisonTable.leftHeader}
                          </div>
                          <div className="px-3 py-2">
                            {guide.comparisonTable.rightHeader}
                          </div>
                        </div>
                        <div className="divide-y divide-[#F2EFE9]">
                          {guide.comparisonTable.rows.map((row, idx) => (
                            <div key={idx} className="bg-white">
                              <p className="bg-[#FAF8F5] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#5C6862]">
                                {row.topic}
                              </p>
                              <div className="grid grid-cols-2 text-[11px] leading-relaxed text-[#1C2420]">
                                <div className="border-r border-[#F2EFE9] px-3 py-2">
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
                    <div className="space-y-3.5">
                      {guide.sections.map((section, idx) => (
                        <div key={idx} className="space-y-1.5">
                          <h4 className="text-xs font-extrabold text-[#1C2420]">
                            {section.heading}
                          </h4>
                          <p className="text-xs leading-relaxed text-[#425048]">
                            {section.body}
                          </p>
                          {section.bullets && section.bullets.length > 0 && (
                            <ul className="space-y-1.5 pl-1">
                              {section.bullets.map((b, bIdx) => (
                                <li
                                  key={bIdx}
                                  className="flex items-start gap-2 text-xs leading-relaxed text-[#37423C]"
                                >
                                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2F6F4E]" />
                                  <span>{b}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                          {section.callout && <CalloutBox callout={section.callout} />}
                        </div>
                      ))}
                    </div>

                    {/* Authoritative Sources Footer */}
                    <div className="border-t border-[#F2EFE9] pt-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A948E]">
                        Fontes de Referência
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[#5C6862]">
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
