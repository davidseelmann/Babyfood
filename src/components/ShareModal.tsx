import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy } from 'lucide-react';
import { formatIsoWeekRangePt } from '../lib/formatters';
import { BottomSheet } from './BottomSheet';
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
    let cancelled = false;
    QRCode.toString(shareUrl, {
      type: 'svg',
      margin: 1,
      width: 210,
      color: {
        dark: '#0E1A2B',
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
    <BottomSheet
      ariaLabel={`Partilhar ementa e lista de compras de ${weekTitle} com parceiro`}
      testId="share-modal"
      eyebrow={`${weekTitle} · ${weekRange}`}
      eyebrowTestId="share-modal-week-label"
      eyebrowClassName={
        activeWeek === 'next' ? 'text-signal-danger' : 'text-accent'
      }
      title="Partilhar com Parceiro"
      closeAriaLabel="Fechar janela de partilha"
      onClose={onClose}
    >
      <div className="flex flex-col items-center border-y border-hairline py-5">
        {svgMarkup ? (
          <div
            data-testid="share-qr-svg"
            className="overflow-hidden rounded-2xl bg-white p-1"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : (
          <div className="flex h-[210px] w-[210px] items-center justify-center rounded-2xl bg-subtle text-[13px] text-ink-secondary">
            A gerar código QR…
          </div>
        )}
        <p className="mt-3 max-w-xs text-center text-[13px] leading-relaxed text-ink-secondary">
          Sincroniza apenas <strong className="text-ink">{weekTitle.toLowerCase()}</strong> ({weekRange}).
        </p>
      </div>

      <div className="space-y-2.5 pt-4">
        <button
          type="button"
          data-testid="copy-share-link-btn"
          onClick={handleCopy}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[15px] font-bold text-white transition-colors hover:bg-accent-hover"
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

        <p className="truncate px-1 font-mono text-[12px] text-ink-muted">
          {shareUrl}
        </p>
      </div>
    </BottomSheet>
  );
}
