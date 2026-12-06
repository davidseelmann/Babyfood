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
    <div data-testid="dynamic-child-prep-card" className="pt-1">
      <div className="border-b border-[#E3DDD1] pb-1.5">
        <h3 className="font-display text-[19px] font-semibold text-[#191E1A]">
          Preparação e Corte por Idade
        </h3>
      </div>

      {orderedActive.length === 0 ? (
        <p className="py-3 text-xs leading-relaxed text-[#555E56]">
          Nenhuma idade selecionada. Toque no agregado familiar no topo para escolher as faixas etárias (ex. 6–9m ou 2–4a).
        </p>
      ) : (
        <div className="divide-y divide-[#E3DDD1]">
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
                    <span className="text-xs font-bold uppercase tracking-[0.06em] text-[#26593E]">
                      {BRACKET_META[key].label}
                    </span>
                    <span className="tabular-nums text-[11px] font-medium text-[#707870]">
                      {BRACKET_META[key].weight}× dose
                    </span>
                  </div>

                  <p className="mt-1 text-[13px] font-medium leading-relaxed text-[#191E1A]">
                    {ad.cut_and_texture}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#555E56]">
                    <strong className="font-semibold text-[#26593E]">Nota:</strong>{' '}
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
