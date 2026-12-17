import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Baby,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ListChecks,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Timer,
  Volume2,
  X,
} from 'lucide-react';
import { BRACKET_KEYS, BRACKET_META } from '../lib/constants';
import { formatStepText } from '../lib/formatters';
import {
  getRecipeBatchMultiplier,
  getRecipeEffectiveScaleFactor,
  roundMetricQuantity,
} from '../lib/groceryAggregator';
import { formatKitchenQuantity } from '../lib/kitchenMeasures';
import {
  formatCountdown,
  parseStepTimers,
  playTimerChime,
} from '../lib/stepTimers';
import type { HouseholdConfig, Recipe } from '../types/recipe';

interface HandsFreeCookModalProps {
  recipe: Recipe;
  household?: HouseholdConfig;
  batchMultiplier?: number;
  onSetBatchDoses?: (doses: number) => void;
  onClose: () => void;
}

interface TimerState {
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  finished: boolean;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function HandsFreeCookModal({
  recipe,
  household,
  batchMultiplier,
  onSetBatchDoses,
  onClose,
}: HandsFreeCookModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [timers, setTimers] = useState<Record<string, TimerState>>({});
  const [voiceActive, setVoiceActive] = useState(false);
  const [lastVoiceCmd, setLastVoiceCmd] = useState<string | null>(null);
  const [openDrawer, setOpenDrawer] = useState<'none' | 'ingredients' | 'cuts'>('none');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const steps = recipe.steps;
  const currentStep = steps[stepIdx] ?? steps[0];
  const activeBatch = batchMultiplier ?? getRecipeBatchMultiplier(recipe);
  const scaleFactor = household
    ? getRecipeEffectiveScaleFactor(household, recipe, activeBatch)
    : activeBatch;

  const activeBrackets = useMemo(() => {
    const raw = household?.activeBrackets ?? ['6_9m', '2_4y'];
    const ordered = BRACKET_KEYS.filter((k) => raw.includes(k));
    return ordered.length > 0 ? ordered : (['6_9m'] as const);
  }, [household]);

  const speechCtor = useMemo(() => {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    return w.SpeechRecognition || w.webkitSpeechRecognition || null;
  }, []);

  const parsedTimers = useMemo(() => {
    if (!currentStep) return [];
    return parseStepTimers(currentStep.text, currentStep.order);
  }, [currentStep]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    if (parsedTimers.length === 0) return;
    setTimers((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const t of parsedTimers) {
        if (!next[t.id]) {
          next[t.id] = {
            totalSeconds: t.seconds,
            remainingSeconds: t.seconds,
            running: false,
            finished: false,
          };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [parsedTimers]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setTimers((prev) => {
        const keys = Object.keys(prev);
        let anyRunning = false;
        const next: Record<string, TimerState> = { ...prev };

        for (const k of keys) {
          const item = prev[k];
          if (item.running && item.remainingSeconds > 0) {
            anyRunning = true;
            const updated = item.remainingSeconds - 1;
            const justFinished = updated === 0;
            if (justFinished) {
              playTimerChime();
            }
            next[k] = {
              ...item,
              remainingSeconds: updated,
              running: !justFinished,
              finished: justFinished,
            };
          }
        }
        return anyRunning ? next : prev;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  const toggleTimer = useCallback((id: string, defaultSeconds: number) => {
    setTimers((prev) => {
      const curr = prev[id] ?? {
        totalSeconds: defaultSeconds,
        remainingSeconds: defaultSeconds,
        running: false,
        finished: false,
      };
      const resetIfDone =
        curr.remainingSeconds === 0 ? curr.totalSeconds : curr.remainingSeconds;
      return {
        ...prev,
        [id]: {
          ...curr,
          remainingSeconds: resetIfDone,
          running: !curr.running,
          finished: false,
        },
      };
    });
  }, []);

  const resetTimer = useCallback((id: string, defaultSeconds: number) => {
    setTimers((prev) => ({
      ...prev,
      [id]: {
        totalSeconds: defaultSeconds,
        remainingSeconds: defaultSeconds,
        running: false,
        finished: false,
      },
    }));
  }, []);

  const speakCurrentStep = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !currentStep) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(
        `Passo ${currentStep.order}. ${currentStep.text}`,
      );
      utter.lang = 'pt-PT';
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis failures
    }
  }, [currentStep]);

  const goNext = useCallback(() => {
    setStepIdx((i) => Math.min(steps.length - 1, i + 1));
  }, [steps.length]);

  const goPrev = useCallback(() => {
    setStepIdx((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    if (!voiceActive || !speechCtor) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      return;
    }

    const rec = new speechCtor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'pt-PT';
    rec.onresult = (event) => {
      const lastResult = event.results[event.results.length - 1];
      const transcript = (lastResult?.[0]?.transcript ?? '').toLowerCase().trim();
      setLastVoiceCmd(transcript);

      if (transcript.includes('seguinte') || transcript.includes('próximo') || transcript.includes('next')) {
        goNext();
      } else if (
        transcript.includes('anterior') ||
        transcript.includes('voltar') ||
        transcript.includes('back') ||
        transcript.includes('previous')
      ) {
        goPrev();
      } else if (transcript.includes('repetir') || transcript.includes('repeat')) {
        speakCurrentStep();
      } else if (
        (transcript.includes('iniciar temporizador') ||
          transcript.includes('começar temporizador') ||
          transcript.includes('start timer')) &&
        parsedTimers[0]
      ) {
        toggleTimer(parsedTimers[0].id, parsedTimers[0].seconds);
      }
    };
    rec.onerror = () => setVoiceActive(false);
    rec.onend = () => {
      if (voiceActive) {
        try {
          rec.start();
        } catch {
          setVoiceActive(false);
        }
      }
    };

    try {
      rec.start();
      recognitionRef.current = rec;
    } catch {
      setVoiceActive(false);
    }

    return () => {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    };
  }, [voiceActive, speechCtor, goNext, goPrev, speakCurrentStep, parsedTimers, toggleTimer]);

  if (!currentStep) return null;

  const ingredientsOpen = openDrawer === 'ingredients';
  const cutsOpen = openDrawer === 'cuts';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Modo Mãos Livres na Cozinha"
      data-testid="hands-free-modal"
      className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-kitchen-bg text-kitchen-ink"
    >
      {/* Top Bar — strictly >= 44x44px hit targets */}
      <div className="flex items-center justify-between gap-2 border-b border-white/12 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <div className="min-w-0">
          <p className="tabular-nums text-[12px] font-bold uppercase tracking-[0.08em] text-kitchen-accent-light">
            Passo {stepIdx + 1} de {steps.length}
          </p>
          <h2 className="truncate text-[14px] font-semibold text-white">
            {recipe.title}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={speakCurrentStep}
            aria-label="Ler passo em voz alta"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <Volume2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            data-testid="voice-control-toggle"
            onClick={() => speechCtor && setVoiceActive((v) => !v)}
            disabled={!speechCtor}
            aria-pressed={voiceActive}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-[12px] font-bold transition-colors ${
              voiceActive
                ? 'bg-signal-danger text-white'
                : 'bg-white/10 text-white/90 disabled:opacity-45'
            }`}
          >
            {voiceActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            <span>
              {!speechCtor ? 'Voz N/D' : voiceActive ? 'A ouvir' : 'Voz'}
            </span>
          </button>

          <button
            type="button"
            data-testid="close-hands-free-btn"
            onClick={onClose}
            aria-label="Sair do Modo Mãos Livres"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Progress Segments + Dual Peek Toggles (Ingredients + Baby Cuts) */}
      <div className="px-4 pt-2.5">
        <div className="flex gap-1">
          {steps.map((s, idx) => (
            <div
              key={s.order}
              className={`h-1 flex-1 rounded-full transition-colors ${
                idx <= stepIdx ? 'bg-kitchen-accent-light' : 'bg-white/15'
              }`}
            />
          ))}
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="hands-free-ingredients-toggle"
            onClick={() =>
              setOpenDrawer((prev) =>
                prev === 'ingredients' ? 'none' : 'ingredients',
              )
            }
            aria-expanded={ingredientsOpen}
            className={`flex min-h-[44px] items-center justify-between rounded-xl px-3 text-[13px] font-semibold transition-colors ${
              ingredientsOpen
                ? 'bg-kitchen-accent text-white'
                : 'bg-kitchen-surface text-white/90 hover:bg-white/15'
            }`}
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
              <ListChecks className="h-4 w-4 shrink-0 text-kitchen-accent-light" />
              <span className="truncate">
                Ingredientes ({recipe.ingredients.length})
              </span>
            </span>
            {ingredientsOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </button>

          <button
            type="button"
            data-testid="hands-free-cuts-toggle"
            onClick={() =>
              setOpenDrawer((prev) => (prev === 'cuts' ? 'none' : 'cuts'))
            }
            aria-expanded={cutsOpen}
            className={`flex min-h-[44px] items-center justify-between rounded-xl px-3 text-[13px] font-semibold transition-colors ${
              cutsOpen
                ? 'bg-kitchen-accent text-white'
                : 'bg-kitchen-surface text-white/90 hover:bg-white/15'
            }`}
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
              <Baby className="h-4 w-4 shrink-0 text-kitchen-accent-light" />
              <span className="truncate">Corte Bebé</span>
            </span>
            {cutsOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </button>
        </div>

        {ingredientsOpen && (
          <ul
            data-testid="hands-free-ingredients-list"
            className="mt-2 mb-1 max-h-[52dvh] divide-y divide-white/10 overflow-y-auto overscroll-contain rounded-xl border border-white/12 bg-kitchen-surface px-3.5 py-1.5"
          >
            {onSetBatchDoses ? (
              <li
                data-testid="hands-free-batch-selector"
                className="flex items-center justify-between gap-2 py-2"
              >
                <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-kitchen-accent-light">
                  Doses família
                </span>
                <div
                  role="group"
                  aria-label="Escolher número de doses familiares"
                  className="grid grid-cols-4 gap-1 rounded-lg bg-black/30 p-0.5"
                >
                  {[1, 2, 3, 4].map((doses) => {
                    const active = activeBatch === doses;
                    return (
                      <button
                        key={doses}
                        type="button"
                        data-testid={`hands-free-batch-${doses}x`}
                        onClick={() => onSetBatchDoses(doses)}
                        aria-pressed={active}
                        className={`tabular-nums min-h-[36px] min-w-[38px] rounded-md px-1.5 text-[12px] font-bold transition-colors ${
                          active
                            ? 'bg-kitchen-accent text-white'
                            : 'text-white/75 hover:text-white'
                        }`}
                      >
                        {doses}×
                      </button>
                    );
                  })}
                </div>
              </li>
            ) : (
              activeBatch > 1 && (
                <li className="py-1.5 text-[11px] font-bold uppercase tracking-[0.07em] text-kitchen-accent-light">
                  {activeBatch} doses família
                </li>
              )
            )}
            {recipe.ingredients.map((ing) => {
              const scaledQty = roundMetricQuantity(
                ing.quantity * scaleFactor,
                ing.unit,
              );
              const measure = formatKitchenQuantity(
                ing.canonical_id,
                scaledQty,
                ing.unit,
              );
              return (
                <li
                  key={ing.canonical_id}
                  className="flex items-center justify-between gap-3 py-1.5 text-[14px]"
                >
                  <span className="text-white/90">{ing.name}</span>
                  <div className="shrink-0 text-right">
                    <span className="tabular-nums block font-bold text-kitchen-accent-light">
                      {measure.primary}
                    </span>
                    {measure.metricHint && (
                      <span className="tabular-nums block text-[11px] font-medium text-white/60">
                        {measure.metricHint}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {cutsOpen && (
          <div
            data-testid="hands-free-cuts-list"
            className="mt-2 mb-1 max-h-[52dvh] divide-y divide-white/10 overflow-y-auto overscroll-contain rounded-xl border border-white/12 bg-kitchen-surface px-3.5 py-2"
          >
            {activeBrackets.map((key) => {
              const ad = recipe.age_adaptations[key];
              return (
                <div key={key} className="py-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-kitchen-accent-light">
                    {BRACKET_META[key].label}
                  </p>
                  <p className="mt-0.5 text-[14px] font-medium leading-snug text-white">
                    {ad.cut_and_texture}
                  </p>
                  <p className="mt-0.5 text-[12px] text-white/75">
                    {ad.serving_note}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* High-Contrast Kitchen Step Body */}
      <div
        className={`flex flex-1 flex-col overflow-y-auto px-5 py-6 ${
          openDrawer !== 'none' ? 'justify-start pt-4' : 'justify-center'
        }`}
      >
        {currentStep.is_seasoning_split_point && (
          <div
            data-testid="hands-free-split-banner"
            className="mb-5 rounded-r-xl border-l-4 border-white/70 bg-signal-danger px-4 py-3 text-white"
          >
            <p className="flex items-center gap-2 text-[12px] font-extrabold uppercase tracking-[0.07em]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Ponto de Separação — Reserve a dose do bebé antes de salgar!
            </p>
          </div>
        )}

        <p
          data-testid="hands-free-step-text"
          className="text-[24px] font-semibold leading-[1.35] text-kitchen-ink sm:text-[27px]"
        >
          {formatStepText(currentStep)}
        </p>

        {/* Inline Countdown Timers */}
        {parsedTimers.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-3">
            {parsedTimers.map((t) => {
              const state = timers[t.id] ?? {
                totalSeconds: t.seconds,
                remainingSeconds: t.seconds,
                running: false,
                finished: false,
              };
              return (
                <div
                  key={t.id}
                  data-testid={`step-timer-${t.id}`}
                  className={`flex min-h-[56px] items-center gap-2 rounded-xl border px-3 py-1.5 ${
                    state.finished
                      ? 'border-white/50 bg-signal-danger text-white'
                      : state.running
                        ? 'border-kitchen-accent-light bg-kitchen-accent text-white'
                        : 'border-white/20 bg-kitchen-surface text-white'
                  }`}
                >
                  <button
                    type="button"
                    data-testid={`step-timer-toggle-${t.id}`}
                    onClick={() => toggleTimer(t.id, t.seconds)}
                    className="flex min-h-[48px] items-center gap-2.5 pr-1 text-left"
                  >
                    {state.running ? (
                      <Pause className="h-5 w-5 shrink-0" />
                    ) : (
                      <Play className="h-5 w-5 shrink-0" />
                    )}
                    <div>
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-white/80">
                        <Timer className="mr-1 inline h-3 w-3" />
                        {t.label}
                      </span>
                      <span
                        data-testid={`step-timer-display-${t.id}`}
                        className="tabular-nums text-xl font-bold leading-none"
                      >
                        {formatCountdown(state.remainingSeconds)}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => resetTimer(t.id, t.seconds)}
                    aria-label={`Reiniciar temporizador ${t.label}`}
                    className="flex h-11 w-11 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/40"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {lastVoiceCmd && (
          <p className="mt-4 text-[13px] text-white/70">
            Ouvido: &ldquo;{lastVoiceCmd}&rdquo;
          </p>
        )}
      </div>

      {/* Oversized Bottom Controls (>= 58px height) */}
      <div className="grid grid-cols-2 gap-3 border-t border-white/12 bg-kitchen-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          data-testid="hands-free-prev-btn"
          onClick={goPrev}
          disabled={stepIdx === 0}
          className="flex min-h-[58px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/8 px-4 text-base font-bold text-white transition-colors hover:bg-white/15 disabled:opacity-35"
        >
          <ChevronLeft className="h-5 w-5" />
          Anterior
        </button>

        {stepIdx < steps.length - 1 ? (
          <button
            type="button"
            data-testid="hands-free-next-btn"
            onClick={goNext}
            className="flex min-h-[58px] items-center justify-center gap-2 rounded-xl bg-kitchen-accent px-4 text-base font-bold text-white transition-colors hover:bg-accent"
          >
            Seguinte
            <ChevronRight className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            data-testid="hands-free-done-btn"
            onClick={onClose}
            className="flex min-h-[58px] items-center justify-center gap-2 rounded-xl bg-signal-danger px-4 text-base font-bold text-white"
          >
            Concluir
          </button>
        )}
      </div>
    </div>
  );
}
