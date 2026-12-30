import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';
const classes = (variant: Variant, className = '') => `btn btn-${variant} ${className}`.trim();

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean };

/**
 * Defaults to type="button" so that it never submits a form by accident.
 * While busy it ignores clicks but is not disabled, because a disabled button loses the keyboard focus.
 */
export function Button({ variant = 'secondary', busy = false, className, type = 'button', onClick, children, ...rest }: ButtonProps) {
  return (
    <button {...rest} type={type} className={classes(variant, className)} aria-disabled={busy || undefined} aria-busy={busy || undefined} onClick={busy ? (event) => event.preventDefault() : onClick}>
      {busy && <span className="spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function LinkButton({ variant = 'secondary', className, ...rest }: LinkProps & { variant?: Variant }) {
  return <Link {...rest} className={classes(variant, className)} />;
}

export function ExternalButton({ variant = 'secondary', className, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant }) {
  return <a {...rest} target="_blank" rel="noopener noreferrer" className={classes(variant, className)} />;
}
