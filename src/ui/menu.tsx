import { DropdownMenu } from 'radix-ui';
import { Ellipsis } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { cn } from './cn';

/**
 * «⋯» menu (Radix DropdownMenu): opens above other content, closes on outside tap,
 * keyboard accessible. Items are role="menuitem".
 *
 * It opens on a press, not on a touch: Radix opens on `pointerdown`, so a finger that starts to scroll the page
 * from the button would open it too. While it is open a sheet covers the page: the tap that closes the menu
 * never presses what lies under it.
 */
export function Menu({
  label,
  children,
  trigger,
  align = 'end',
  alignOffset,
}: {
  /** Accessible name of the «⋯» button */
  label: string;
  children: ReactNode;
  trigger?: ReactNode;
  align?: 'start' | 'end';
  /** Distance from that edge of the button, px */
  alignOffset?: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <DropdownMenu.Root modal={false} open={open} onOpenChange={setOpen}>
      {open &&
        createPortal(
          <div
            data-no-day-swipe=""
            className="fixed inset-0 z-50"
            onClick={() => setOpen(false)}
          />,
          document.body,
        )}
      <DropdownMenu.Trigger
        asChild
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => setOpen((was) => !was)}
      >
        {trigger ?? (
          <button
            type="button"
            aria-label={label}
            className="text-muted active:bg-raised data-[state=open]:bg-raised data-[state=open]:text-text inline-flex size-11 items-center justify-center rounded-full"
          >
            <Ellipsis className="size-5" aria-hidden="true" />
          </button>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          alignOffset={alignOffset}
          sideOffset={4}
          collisionPadding={12}
          data-no-day-swipe=""
          onPointerDownOutside={(e) => e.preventDefault()} // the sheet closes it, on the press
          className="floating data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 z-50 max-w-[min(20rem,calc(100vw-24px))] min-w-56 rounded-xl p-1"
        >
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const itemClass = (destructive?: boolean) =>
  cn(
    'flex min-h-11 cursor-default items-center gap-3 rounded-md px-3 text-body outline-none select-none data-[highlighted]:bg-edge [&_svg]:size-5 [&_svg]:shrink-0',
    destructive ? 'text-danger [&_svg]:text-danger' : 'text-text [&_svg]:text-muted',
  );

export function MenuItem({
  children,
  onSelect,
  icon,
  destructive,
}: {
  children: ReactNode;
  onSelect: () => void;
  icon?: ReactNode;
  destructive?: boolean;
}) {
  return (
    <DropdownMenu.Item className={itemClass(destructive)} onSelect={onSelect}>
      {icon}
      {children}
    </DropdownMenu.Item>
  );
}

export function MenuLink({
  children,
  to,
  icon,
}: {
  children: ReactNode;
  to: string;
  icon?: ReactNode;
}) {
  return (
    <DropdownMenu.Item asChild className={itemClass()}>
      <Link to={to}>
        {icon}
        {children}
      </Link>
    </DropdownMenu.Item>
  );
}

/** A quiet line at the top of a menu; it cannot be pressed. */
export function MenuNote({ children }: { children: ReactNode }) {
  return (
    <DropdownMenu.Label className="text-note text-muted border-edge -mx-1 mb-1 border-b px-4 pt-2 pb-2.5 text-pretty">
      {children}
    </DropdownMenu.Label>
  );
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className="bg-edge -mx-1 my-1 h-px" />;
}
