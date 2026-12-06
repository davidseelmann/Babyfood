import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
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
import { formatStepText } from '../lib/formatters';
import {
  formatCountdown,
  parseStepTimers,
  playTimerChime,
} from '../lib/stepTimers';
import type { Recipe } from '../types/recipe';

interface HandsFreeCookModalProps {
  recipe: Recipe;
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

export function HandsFreeCookModal({ recipe, onClose }: HandsFreeCookModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [timers, setTimers] = useState<Record<string, TimerState>>({});
  const [voiceActive, setVoiceActive] = useState(false);
  const [lastVoiceCmd, setLastVoiceCmd] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const steps = recipe.steps;
  const currentStep = steps[stepIdx] ?? steps[0];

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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Modo Mãos Livres na Cozinha"
      data-testid="hands-free-modal"
      className="fixed inset-0 z-50 flex flex-col bg-[#121613] text-[#F5F2EB]"
    >
      {/* Top Bar — strictly 44x44px hit targets */}
      <div className="flex items-center justify-between gap-2 border-b border-white/12 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <div className="min-w-0">
          <p className="tabular-nums text-[11px] font-bold uppercase tracking-[0.1em] text-[#9AC9AE]">
            Passo {stepIdx + 1} de {steps.length}
          </p>
          <h2 className="truncate text-sm font-semibold text-white">{recipe.title}</h2>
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
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition-colors ${
              voiceActive
                ? 'bg-[#B84323] text-white'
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

      {/* Hairline Progress Segments */}
      <div className="flex gap-1 px-4 pt-2.5">
        {steps.map((s, idx) => (
          <div
            key={s.order}
            className={`h-1 flex-1 rounded-full transition-colors ${
              idx <= stepIdx ? 'bg-[#6CC190]' : 'bg-white/15'
            }`}
          />
        ))}
      </div>

      {/* High-Contrast Step Body */}
      <div className="flex flex-1 flex-col justify-center overflow-y-auto px-5 py-6">
        {currentStep.is_seasoning_split_point && (
          <div
            data-testid="hands-free-split-banner"
            className="mb-5 border-l-4 border-[#FF9B7D] bg-[#B84323] px-4 py-3 text-white"
          >
            <p className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.08em]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              Ponto de Separação — Reserve a dose do bebé antes de salgar!
            </p>
          </div>
        )}

        <p
          data-testid="hands-free-step-text"
          className="font-display text-[26px] font-semibold leading-[1.3] text-[#F5F2EB] sm:text-[30px]"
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
                      ? 'border-[#FF9B7D] bg-[#B84323] text-white'
                      : state.running
                        ? 'border-[#6CC190] bg-[#26593E] text-white'
                        : 'border-white/20 bg-white/8 text-white'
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
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-white/80">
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
          <p className="mt-4 text-xs text-white/60">
            Ouvido: &ldquo;{lastVoiceCmd}&rdquo;
          </p>
        )}
      </div>

      {/* Oversized Bottom Controls */}
      <div className="grid grid-cols-2 gap-3 border-t border-white/12 bg-[#191E1A] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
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
            className="flex min-h-[58px] items-center justify-center gap-2 rounded-xl bg-[#26593E] px-4 text-base font-bold text-white transition-colors hover:bg-[#31704E]"
          >
            Seguinte
            <ChevronRight className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            data-testid="hands-free-done-btn"
            onClick={onClose}
            className="flex min-h-[58px] items-center justify-center gap-2 rounded-xl bg-[#B84323] px-4 text-base font-bold text-white"
          >
            Concluir
          </button>
        )}
      </div>
    </div>
  );
}
