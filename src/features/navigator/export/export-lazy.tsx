/** The export code (one chunk) is loaded the first time a student asks for a picture (step 8.6 A2). */
import { lazy, Suspense } from 'react';
import type { PictureRequest } from './export-host';

const Host = /* @__PURE__ */ lazy(() => import('./export-host'));

export const ExportPicture = (props: PictureRequest) => (
  <Suspense fallback={null}>
    <Host {...props} />
  </Suspense>
);
