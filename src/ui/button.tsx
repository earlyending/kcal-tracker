import type { ComponentProps } from 'react';
import { Link } from 'react-router';
import { buttonVariants, type ButtonVariantProps } from './buttonVariants';
import { cn } from './cn';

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
