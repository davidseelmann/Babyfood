import { BRACKET_KEYS, BRACKET_META } from '../lib/constants';
import { inferCutShape } from '../lib/cutShape';
import { CutShapeDiagram } from './CutShapeDiagram';
import type { AgeAdaptation, BracketKey } from '../types/recipe';

interface ChildPrepCardProps {
  activeBrackets: BracketKey[];
  adaptations: Record<BracketKey, AgeAdaptation>;
}

const PARENT_SALT_TAG: Record<BracketKey, string> = {
  '6_9m': 'Sem sal',
  '9_12m': 'Sem sal',
  '12_24m': 'Sal mínimo',
  '2_4y': 'Prato infantil',
  '4y_plus': 'Prato familiar',
};

export function ChildPrepCard({ activeBrackets, adaptations }: ChildPrepCardProps) {
  const orderedActive = BRACKET_KEYS.filter((k) => activeBrackets.includes(k));

  return (
    <div
      data-testid="dynamic-child-prep-card"
      id="cook-section-prep"
      className="scroll-mt-16 rounded-2xl bg-subtle/65 px-4 py-3.5"
    >
      <div className="border-b border-hairline pb-2">
        <h3 className="font-display text-[19px] font-bold text-ink">
          Preparação e Corte por Idade
        </h3>
      </div>

      {orderedActive.length === 0 ? (
        <p className="pt-3 text-[14px] leading-relaxed text-ink-secondary">
          Nenhuma idade selecionada. Toque no agregado familiar acima para escolher as faixas etárias (ex. 6–9m ou 2–4a).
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
                className="flex items-start gap-3.5 py-3.5 last:pb-1"
              >
                <CutShapeDiagram shape={cutShape} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-accent">
                      {BRACKET_META[key].label}
                    </span>
                    <span
                      className={`text-[11px] font-bold ${
                        key === '6_9m' || key === '9_12m'
                          ? 'text-signal-danger'
                          : 'text-ink-muted'
                      }`}
                    >
                      {PARENT_SALT_TAG[key]}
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
