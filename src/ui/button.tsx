import { Plus } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonVariants, type ButtonVariantProps } from './buttonVariants';
import { cn } from './cn';
import type { Icon } from './icon';

export function Button({
  className,
  variant,
  size,
  block,
  type = 'button',
  ...props
}: ComponentProps<'button'> & ButtonVariantProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, block }), className)}
      {...props}
    />
  );
}

/** A router link that looks like a button. */
export function ButtonLink({
  className,
  variant,
  size,
  block,
  ...props
}: ComponentProps<typeof Link> & ButtonVariantProps) {
  return <Link className={cn(buttonVariants({ variant, size, block }), className)} {...props} />;
}

/** The one daily action of a screen, under its answer: grey, as wide as the page, with a blue plus. */
export function WideButton({
  children,
  icon: Icon = Plus,
  to,
  onClick,
  disabled,
}: {
  children: ReactNode;
  icon?: Icon;
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const content = (
    <>
      <Icon className="text-accent size-5" aria-hidden="true" />
      {children}
    </>
  );
  return to === undefined ? (
    <Button block className="leading-tight whitespace-normal" onClick={onClick} disabled={disabled}>
      {content}
    </Button>
  ) : (
    <ButtonLink block className="leading-tight whitespace-normal" to={to} onClick={onClick}>
      {content}
    </ButtonLink>
  );
}
