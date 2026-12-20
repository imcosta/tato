// Sharing a drawing from the adult's screen (D-56). On a tablet or phone the
// system's own sheet opens (messages, mail, photos...); anywhere else the PNG is
// downloaded. Nothing is sent by the game itself: the adult chooses where it goes.

export type ShareResult = 'shared' | 'downloaded' | 'cancelled';

const pad = (n: number): string => String(n).padStart(2, '0');

/** "2026-12-19", in the device's own time zone (the day the child drew). */
function dayOf(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The file name of each drawing, in the order of `created`: tato-2026-12-19.png,
 * and when a day has several, the later ones get -2, -3... by the order they were drawn.
 */
export function drawingFileNames(created: readonly number[]): string[] {
  const order = created.map((ms, index) => ({ ms, index })).sort((a, b) => a.ms - b.ms || a.index - b.index);
  const seen = new Map<string, number>();
  const names: string[] = new Array(created.length);
  for (const { ms, index } of order) {
    const day = dayOf(ms);
    const n = (seen.get(day) ?? 0) + 1;
    seen.set(day, n);
    names[index] = n === 1 ? `tato-${day}.png` : `tato-${day}-${n}.png`;
  }
  return names;
}

/** Saves the file through the browser's download, as an <a download> on an object URL that is revoked afterwards. */
function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  // Not at once: some browsers cancel a download whose URL is gone before it started.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Shares the picture. IMPORTANT: call it straight from the touch handler with the
 * Blob already in memory. `navigator.share` only works while the touch still counts
 * as a user gesture, so nothing may be awaited before it (this function does not).
 */
export async function shareDrawing(blob: Blob, name: string): Promise<ShareResult> {
  const file = new File([blob], name, { type: 'image/png' });
  if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      // Closing the sheet is not an error.
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Any other refusal (the gesture expired, the app is missing): the file still reaches the adult.
    }
  }
  download(file);
  return 'downloaded';
}
