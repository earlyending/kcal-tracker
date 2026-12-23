import type { ReactNode } from 'react';
import { buttonVariants } from './buttonVariants';
import { cn } from './cn';
import type { Icon } from './icon';

/** A button that opens the picker of the phone: «Файлы», the photos, the camera. */
export function FileButton({
  children,
  icon: Icon,
  accept,
  onPick,
}: {
  children: ReactNode;
  icon: Icon;
  accept: string;
  onPick: (file: File | undefined) => void;
}) {
  return (
    <label
      className={cn(
        buttonVariants({ variant: 'outline', block: true }),
        'has-focus-visible:outline-ring relative h-auto min-w-0 cursor-pointer py-2 text-center whitespace-normal has-focus-visible:outline-2',
      )}
    >
      <Icon aria-hidden="true" />
      {children}
      <input
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          onPick(e.target.files?.[0]);
          e.target.value = ''; // the same file can be picked again
        }}
      />
    </label>
  );
}
