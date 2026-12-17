import { DropdownMenu } from 'radix-ui';
import { Ellipsis } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from './cn';

/**
 * shadcn/ui-style «⋯» menu (Radix DropdownMenu): opens above other content, closes on outside tap,
 * keyboard accessible. Items are role="menuitem".
 */
export function Menu({
  label,
  children,
  trigger,
}: {
  /** Accessible name of the «⋯» button */
  label: string;
  children: ReactNode;
  trigger?: ReactNode;
}) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        {trigger ?? (
          <button
            type="button"
            aria-label={label}
            className="text-muted active:bg-surface-2 data-[state=open]:bg-surface-2 data-[state=open]:text-text inline-flex size-11 items-center justify-center rounded-lg"
          >
            <Ellipsis className="size-5" aria-hidden="true" />
          </button>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          collisionPadding={12}
          className="glass data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 z-50 min-w-56 rounded-2xl p-1.5 shadow-2xl shadow-black/60 shadow-black/40"
        >
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const itemClass = (destructive?: boolean) =>
  cn(
    'flex min-h-11 cursor-default items-center gap-3 rounded-xl px-3 text-[15px] outline-none select-none data-[highlighted]:bg-white/[0.07] [&_svg]:size-4 [&_svg]:shrink-0',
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

export function MenuSeparator() {
  return <DropdownMenu.Separator className="-mx-1.5 my-1.5 h-px bg-white/[0.07]" />;
}
