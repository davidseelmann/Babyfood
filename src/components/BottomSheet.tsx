import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface BottomSheetProps {
  ariaLabel: string;
  testId?: string;
  eyebrow?: string;
  eyebrowTestId?: string;
  eyebrowClassName?: string;
  title?: string;
  headerSlot?: ReactNode;
  closeTestId?: string;
  closeAriaLabel?: string;
  maxHeightClass?: string;
  onClose: () => void;
  children: ReactNode;
}

export function BottomSheet({
  ariaLabel,
  testId,
  eyebrow,
  eyebrowTestId,
  eyebrowClassName = 'text-accent',
  title,
  headerSlot,
  closeTestId,
  closeAriaLabel = 'Fechar painel',
  maxHeightClass = 'max-h-[88dvh]',
  onClose,
  children,
}: BottomSheetProps) {
  const [dragY, setDragY] = useState(0);
  const dragStartYRef = useRef<number | null>(null);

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

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = e.clientY;
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = e.clientY - dragStartYRef.current;
    if (dy > 0) setDragY(dy);
  };

  const handlePointerUp = () => {
    if (dragY > 64) onClose();
    setDragY(0);
    dragStartYRef.current = null;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      data-testid={testId}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragY === 0 ? 'transform 160ms ease-out' : undefined,
        }}
        className={`${maxHeightClass} w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[24px] border-t border-hairline bg-elevated px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-12px_36px_rgba(25,25,23,0.16)]`}
      >
        <div className="sticky top-0 z-10 -mx-4 bg-elevated px-4 pt-2">
          {/* Drag Handle */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="mx-auto mb-1.5 flex w-full cursor-grab justify-center py-1.5 touch-none"
          >
            <span className="h-1 w-10 rounded-full bg-border-strong" />
          </div>

          {/* Sheet Header */}
          <div className="flex items-start justify-between gap-2 pb-3">
            {headerSlot ? (
              <div className="min-w-0 flex-1">{headerSlot}</div>
            ) : (
              <div className="min-w-0 flex-1">
                {eyebrow && (
                  <p
                    data-testid={eyebrowTestId}
                    className={`text-[11px] font-bold uppercase tracking-[0.08em] ${eyebrowClassName}`}
                  >
                    {eyebrow}
                  </p>
                )}
                {title && (
                  <h2 className="font-display mt-0.5 text-[22px] font-bold leading-tight text-ink">
                    {title}
                  </h2>
                )}
              </div>
            )}

            <button
              type="button"
              data-testid={closeTestId}
              onClick={onClose}
              aria-label={closeAriaLabel}
              className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {children}
      </div>
    </div>
  );
}
