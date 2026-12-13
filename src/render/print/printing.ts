/**
 * Printing (step 8.6 B). A page that shows only part of itself on screen (a virtualised list, a drawing made when it comes near, a map
 * sized to its window) is told when it is about to be printed, by the print events or the print media, at once: the browser takes the
 * page right after. A drawing cannot be made inside that event, so Ctrl+P (Cmd+P) first tells the page, waits until nothing in `main`
 * is pending (at most 15 s), and only then opens the print dialog. The browser's own Print menu cannot be made to wait. Whenever the page
 * is taken with drawings still on their way, it carries one line that says so (8.7b), besides the words in each box.
 */
import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';

const LOOK_MS = 100;
const MAX_LOOKS = 150;

interface Watcher {
  readonly on: () => void;
  readonly off: () => void;
}

const watchers = new Set<Watcher>();
let printing = false;
let timer: number | undefined;
let stop: (() => void) | undefined;

function set(next: boolean): void {
  if (next === printing) return;
  printing = next;
  for (const watcher of [...watchers]) (next ? watcher.on : watcher.off)();
}

const pending = (): boolean => document.querySelector('main [data-pending]') !== null || [...document.querySelectorAll<HTMLImageElement>('main img')].some((img) => !img.complete);

export const LOADING_NOTE = 'Some drawings are still loading';
let note: HTMLElement | undefined;
let noting: number | undefined;

function unsay(): void {
  window.clearTimeout(noting);
  noting = undefined;
  note?.remove();
  note = undefined;
}

/** Puts the line at the top of the page while drawings are pending, and takes it away when they have arrived (looked at again, bounded). */
function say(looks = 0): void {
  window.clearTimeout(noting);
  const main = document.querySelector('main');
  if (main === null || !pending()) return unsay();
  if (note === undefined) {
    note = document.createElement('p');
    note.setAttribute('data-print-note', '');
    note.textContent = LOADING_NOTE;
  }
  main.prepend(note);
  if (looks < MAX_LOOKS) noting = window.setTimeout(say, LOOK_MS, looks + 1);
}

/** Two calm looks in a row, or the bound, then the dialog. */
function printWhenDrawn(looks: number, calm: number): void {
  const still = pending() ? 0 : calm + 1;
  if (still >= 2 || looks >= MAX_LOOKS) {
    timer = undefined;
    window.print();
  } else timer = window.setTimeout(printWhenDrawn, LOOK_MS, looks + 1, still);
}

function listen(): () => void {
  // Between `beforeprint` and `afterprint` only `afterprint` ends it: the media's "not print" of an earlier printout can arrive late, inside the
  // next one, and the page would be taken back to the screen list just as it is captured (step 9.10).
  let announced = false;
  const start = (): void => {
    set(true);
    say();
  };
  const end = (): void => {
    unsay();
    set(false);
  };
  // `beforeprint` is the last moment before the page is taken, from the menu and from window.print() alike
  const before = (): void => {
    announced = true;
    start();
  };
  const after = (): void => {
    announced = false;
    end();
  };
  const media = window.matchMedia?.('print');
  const change = (event: { readonly matches: boolean }): void => {
    if (event.matches) start();
    else if (!announced) end();
  };
  const key = (event: KeyboardEvent): void => {
    if (event.key.toLowerCase() !== 'p' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (timer !== undefined) return;
    set(true);
    timer = window.setTimeout(printWhenDrawn, LOOK_MS, 1, 0);
  };
  window.addEventListener('beforeprint', before);
  window.addEventListener('afterprint', after);
  window.addEventListener('keydown', key);
  media?.addEventListener('change', change);
  return () => {
    window.removeEventListener('beforeprint', before);
    window.removeEventListener('afterprint', after);
    window.removeEventListener('keydown', key);
    media?.removeEventListener('change', change);
    window.clearTimeout(timer);
    timer = undefined;
    unsay();
    printing = false;
  };
}

/** `on` when printing starts, `off` when it ends; answers the unsubscribe. The window is listened to only while somebody watches. */
export function watchPrint(on: () => void, off: () => void): () => void {
  const watcher: Watcher = { on, off };
  watchers.add(watcher);
  stop ??= listen();
  return () => {
    watchers.delete(watcher);
    if (watchers.size > 0) return;
    stop?.();
    stop = undefined;
  };
}

/** True while the page is being printed. `before` runs just before the page changes for it (to keep the reader's place). */
export function usePrinting(before?: () => void): boolean {
  const [on, setOn] = useState(false);
  useLayoutEffect(
    () =>
      watchPrint(
        () => {
          before?.();
          flushSync(() => setOn(true));
        },
        () => setOn(false),
      ),
    [before],
  );
  return on;
}
