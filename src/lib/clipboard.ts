/**
 * Hidden-textarea `document.execCommand('copy')` fallback for browsers or
 * contexts where the async Clipboard API is unavailable or rejected.
 */
export function copyTextToClipboardFallback(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false;

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';

  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, text.length);

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return copied;
}

/**
 * Initiates a clipboard copy without awaiting so the caller stays inside the
 * synchronous user-click gesture (required to avoid mobile popup blockers).
 */
export function copyTextToClipboard(text: string): void {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    void navigator.clipboard.writeText(text).catch(() => {
      copyTextToClipboardFallback(text);
    });
    return;
  }

  copyTextToClipboardFallback(text);
}
