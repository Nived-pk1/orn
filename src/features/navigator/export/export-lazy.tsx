/**
 * The export code (one chunk) is loaded the first time a student asks for a picture (step 8.6 A2). When it cannot be loaded the dialog
 * says so with Retry and the page stays as it was (8.7b D).
 */
import { useEffect, useState, type ComponentType } from 'react';
import { Button, Dialog } from '@/ui/primitives';
import type { PictureRequest } from './export-host';

type Loaded = { readonly Host: ComponentType<PictureRequest> } | { readonly why: string };

export function ExportPicture(props: PictureRequest) {
  const [loaded, setLoaded] = useState<Loaded | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    import('./export-host').then(
      (module) => live && setLoaded({ Host: module.default }),
      (error: unknown) => live && setLoaded({ why: error instanceof Error ? error.message : String(error) }),
    );
    return () => {
      live = false;
    };
  }, [attempt]);
  if (loaded === undefined) return null;
  if ('Host' in loaded) return <loaded.Host {...props} />;
  return (
    <Dialog
      open
      onClose={props.onClose}
      title="Export picture"
      footer={
        <>
          <Button onClick={props.onClose}>Close</Button>
          <Button
            variant="primary"
            onClick={() => {
              setLoaded(undefined);
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </Button>
        </>
      }
    >
      <p role="alert">{`Export picture could not be loaded (${loaded.why}). Check the connection and try again, or reload the page; nothing was changed.`}</p>
    </Dialog>
  );
}
