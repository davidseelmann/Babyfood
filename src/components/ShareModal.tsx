import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, X } from 'lucide-react';
import { formatIsoWeekRangePt } from '../lib/formatters';
import type { WeekSlotKey } from '../types/recipe';

interface ShareModalProps {
  shareUrl: string;
  activeWeek: WeekSlotKey;
  activeWeekId: string;
  onClose: () => void;
}

export function ShareModal({
  shareUrl,
  activeWeek,
  activeWeekId,
  onClose,
}: ShareModalProps) {
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const weekTitle = activeWeek === 'next' ? 'Próxima semana' : 'Esta semana';
  const weekRange = formatIsoWeekRangePt(activeWeekId);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(shareUrl, {
      type: 'svg',
      margin: 1,
      width: 210,
      color: {
        dark: '#191E1A',
        light: '#FFFFFF',
      },
    })
      .then((svg) => {
        if (!cancelled) setSvgMarkup(svg);
      })
      .catch(() => {
        if (!cancelled) setSvgMarkup('');
      });
    return () => {
      cancelled = true;
    };
  }, [shareUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Partilhar ementa e lista de compras de ${weekTitle} com parceiro`}
      data-testid="share-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#191E1A]/50 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-[24px] bg-[#FCFBF8] px-4 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_32px_rgba(25,30,26,0.2)] sm:max-w-sm sm:rounded-3xl sm:pb-5"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#CEC5B4] sm:hidden" />

        <div className="flex items-start justify-between gap-2 pb-4">
          <div>
            <p
              data-testid="share-modal-week-label"
              className={`text-[11px] font-bold uppercase tracking-[0.1em] ${
                activeWeek === 'next' ? 'text-[#B84323]' : 'text-[#26593E]'
              }`}
            >
              {weekTitle} · {weekRange}
            </p>
            <h2 className="font-display mt-0.5 text-[22px] font-semibold leading-tight text-[#191E1A]">
              Partilhar com Parceiro
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de partilha"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#555E56] hover:bg-[#EFEAE0] hover:text-[#191E1A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col items-center border-y border-[#E3DDD1] py-5">
          {svgMarkup ? (
            <div
              data-testid="share-qr-svg"
              className="overflow-hidden rounded-2xl border border-[#E3DDD1] bg-white p-2.5"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          ) : (
            <div className="flex h-[210px] w-[210px] items-center justify-center rounded-2xl border border-[#E3DDD1] bg-white text-xs text-[#555E56]">
              A gerar código QR…
            </div>
          )}
          <p className="mt-3 max-w-xs text-center text-xs leading-relaxed text-[#555E56]">
            Sincroniza apenas <strong className="text-[#191E1A]">{weekTitle.toLowerCase()}</strong> ({weekRange}).
          </p>
        </div>

        <div className="space-y-2.5 pt-4">
          <button
            type="button"
            data-testid="copy-share-link-btn"
            onClick={handleCopy}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#26593E] px-4 text-sm font-bold text-white transition-colors hover:bg-[#1D4630]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" />
                Link Copiado!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copiar Link de Partilha
              </>
            )}
          </button>

          <p className="truncate px-1 text-[10px] font-mono text-[#707870]">
            {shareUrl}
          </p>
        </div>
      </div>
    </div>
  );
}
