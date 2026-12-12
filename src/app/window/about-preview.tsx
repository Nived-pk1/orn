/**
 * "About this preview" (release preview, part 2): one dialog, opened from the File menu and from the first-run screen. The text is the
 * agreed notice, word for word; the version line is injected at build time (vite.config.ts `define`), so it needs no request.
 */
import { createContext, useContext } from 'react';
import { Button, Dialog } from '@/ui/primitives';

/** Who holds the copyright: the only place the name is written. */
const OWNER = 'Ponap';

export const ABOUT_TEXT =
  'Organic chemistry reactions, mechanisms and syllabus scopes for board and entrance exams. ' +
  'Preview version. Made by a student for exam revision. The chemistry has NOT been checked by an expert yet and may contain mistakes: check anything important against your textbook, and tell the person who shared this link if something looks wrong. ' +
  'Everything you do stays on this device: nothing is sent anywhere, there are no accounts and no tracking. ' +
  `Your data lives in this browser only; use File > Export to keep a copy. © 2026 ${OWNER}. All rights reserved.`;

/** Credits for vendored assets (step 8.4d): the icons follow Lucide (ISC licence, text in public/icons/LICENSE.txt). Kept apart from the agreed notice above. */
export const ABOUT_CREDITS = 'Icons: Lucide (ISC licence).';

export const aboutVersionLine = (): string => `Version ${__ORN_VERSION__} (${__ORN_COMMIT__})`;

/** Opens the dialog from places that do not own it (the first-run screen). Without a provider the link is not offered. */
export const AboutOpenContext = createContext<(() => void) | undefined>(undefined);
export const useAboutOpen = (): (() => void) | undefined => useContext(AboutOpenContext);

export function AboutDialog(props: { readonly open: boolean; readonly onClose: () => void }) {
  return (
    <Dialog
      open={props.open}
      onClose={props.onClose}
      title="About this preview"
      footer={<Button onClick={props.onClose}>Close</Button>}
    >
      <p>{ABOUT_TEXT}</p>
      <p>{ABOUT_CREDITS}</p>
      <p>{aboutVersionLine()}</p>
    </Dialog>
  );
}
