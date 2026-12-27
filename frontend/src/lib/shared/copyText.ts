/** Puts `text` on the clipboard, and throws if the browser does not. Call it from a click. */
export async function copyText(text: string) {
  // Browsers offer `navigator.clipboard` only on HTTPS and localhost.
  if (window.isSecureContext) return navigator.clipboard.writeText(text);
  copyByCommand(text);
}

/**
 * The older way, for plain http. It fills the copy event itself, so it needs no selected field,
 * which a dialog's focus trap could take away.
 */
function copyByCommand(text: string) {
  // Widened, or TypeScript takes it for `false` below: it can't see the listener run.
  let filled = false as boolean;
  function fill(event: ClipboardEvent) {
    if (!event.clipboardData) return;
    event.clipboardData.setData('text/plain', text);
    event.preventDefault();
    filled = true;
  }

  document.addEventListener('copy', fill);
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- nothing newer works on plain http
  const copied = document.execCommand('copy');
  document.removeEventListener('copy', fill);

  if (!copied || !filled) throw new Error('The browser did not copy.');
}
