import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { memo, type ReactNode } from 'react';

/**
 * What stands in the sheet stays as it was while the sheet fades out. The screens forget the record at once,
 * the empty sheet then fell down to the height of its title before it was gone.
 */
const WhileOpen = memo(
  ({ children }: { open: boolean; children: ReactNode }) => children,
  (_, next) => !next.open,
);
WhileOpen.displayName = 'WhileOpen';

/**
 * iOS-like bottom sheet (Radix Dialog): details over the screen, closes on the overlay,
 * the «×» button or Escape. Flat surface with a hairline, no shadow (DESIGN.md «Elevation»).
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Short line under the title (also read by screen readers) */
  description?: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content
          className="surface-card data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-4 fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[85dvh] max-w-lg overflow-y-auto rounded-t-xl border-b-0 px-4 pt-4"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}
        >
          <WhileOpen open={open}>
            <div className="mb-3 flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <Dialog.Title className="text-lg font-semibold break-words">{title}</Dialog.Title>
                {description ? (
                  <Dialog.Description className="text-muted text-sm">
                    {description}
                  </Dialog.Description>
                ) : (
                  <Dialog.Description className="sr-only">{title}</Dialog.Description>
                )}
              </div>
              <Dialog.Close
                aria-label="Закрыть"
                className="text-muted active:bg-raised -mt-1.5 -mr-1.5 inline-flex size-11 shrink-0 items-center justify-center rounded-full"
              >
                <X className="size-5" aria-hidden="true" />
              </Dialog.Close>
            </div>
            {children}
          </WhileOpen>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
