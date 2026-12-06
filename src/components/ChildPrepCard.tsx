import { BRACKET_KEYS, BRACKET_META } from '../lib/constants';
import { inferCutShape } from '../lib/cutShape';
import { CutShapeDiagram } from './CutShapeDiagram';
import type { AgeAdaptation, BracketKey } from '../types/recipe';

interface ChildPrepCardProps {
  activeBrackets: BracketKey[];
  adaptations: Record<BracketKey, AgeAdaptation>;
}

export function ChildPrepCard({ activeBrackets, adaptations }: ChildPrepCardProps) {
  const orderedActive = BRACKET_KEYS.filter((k) => activeBrackets.includes(k));

  return (
    <div data-testid="dynamic-child-prep-card" id="cook-section-prep" className="scroll-mt-16 pt-1">
      <div className="border-b border-hairline pb-1.5">
        <h3 className="font-display text-[19px] font-bold text-ink">
          Preparação e Corte por Idade
        </h3>
      </div>

      {orderedActive.length === 0 ? (
        <p className="py-3 text-[14px] leading-relaxed text-ink-secondary">
          Nenhuma idade selecionada. Toque no agregado familiar no topo para escolher as faixas etárias (ex. 6–9m ou 2–4a).
        </p>
      ) : (
        <div className="divide-y divide-hairline">
          {orderedActive.map((key) => {
            const ad = adaptations[key];
            const cutShape = inferCutShape(ad, key);

            return (
              <div
                key={key}
                data-testid={`child-prep-bracket-${key}`}
                className="flex items-start gap-3.5 py-3.5"
              >
                <CutShapeDiagram shape={cutShape} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-accent">
                      {BRACKET_META[key].label}
                    </span>
                    <span className="tabular-nums text-[12px] font-semibold text-ink-muted">
                      {BRACKET_META[key].weight}× dose
                    </span>
                  </div>

                  <p className="mt-1 text-[15px] font-medium leading-snug text-ink">
                    {ad.cut_and_texture}
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">
                    <strong className="font-semibold text-accent">Nota:</strong>{' '}
                    {ad.serving_note}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
