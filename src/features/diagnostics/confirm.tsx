/** The named question before an action that changes or deletes stored data (step 9.9): what it is, what happens, and whether it can be undone. */
import { Button, Dialog } from '@/ui/primitives';

export interface Ask {
  readonly title: string;
  readonly words: string;
  /** The button that does it, named for what it does. */
  readonly action: string;
  readonly run: () => void;
}

export function Confirm(props: { readonly ask: Ask | undefined; readonly onClose: () => void }) {
  const { ask, onClose } = props;
  return (
    <Dialog
      open={ask !== undefined}
      onClose={onClose}
      title={ask?.title ?? ''}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              onClose();
              ask?.run();
            }}
          >
            {ask?.action}
          </Button>
        </>
      }
    >
      <p>{ask?.words}</p>
    </Dialog>
  );
}
