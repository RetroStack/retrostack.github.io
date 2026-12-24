/**
 * Button Component
 *
 * Primary action button with neon glow effects. Supports multiple
 * color variants and sizes matching the retro aesthetic.
 *
 * Variants:
 * - pink: Primary actions (submit, confirm)
 * - cyan: Secondary actions
 * - violet: Tertiary actions
 * - ghost: Text-only, no background
 *
 * Can render as a button or anchor via the href prop. The anchor takes what
 * the button would: the rest of the props (a handler, an accessible name, a
 * title) and the ref.
 *
 * @module components/ui/Button
 */
import { ButtonHTMLAttributes, forwardRef, useCallback } from "react";

type ButtonVariant = "pink" | "cyan" | "violet" | "amber" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

/** The element a Button is drawn as: a button, or a link when it has an href. */
type ButtonElement = HTMLButtonElement | HTMLAnchorElement;

// Handlers are typed for an element of either kind, since either may receive them.
interface ButtonProps extends ButtonHTMLAttributes<HTMLElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  href?: string;
}

const variantStyles: Record<ButtonVariant, string> = {
  pink: "btn-neon btn-neon-pink",
  cyan: "btn-neon btn-neon-cyan",
  violet: "btn-neon btn-neon-violet",
  amber: "btn-neon btn-neon-amber",
  ghost: "bg-transparent text-retro-cyan hover:text-retro-pink transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-retro-cyan focus-visible:outline-offset-2",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
  lg: "px-6 py-3 text-base",
};

export const Button = forwardRef<ButtonElement, ButtonProps>(
  ({ className = "", variant = "pink", size = "md", children, href, disabled, ...props }, ref) => {
    // The caller's ref is for whichever element this is drawn as, so it is handed on through a callback.
    const setRef = useCallback(
      (node: ButtonElement | null) => {
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      },
      [ref]
    );

    const baseStyles = "inline-flex items-center justify-center font-ui font-semibold uppercase tracking-wider rounded transition-all duration-300";
    const disabledStyles = disabled ? "opacity-40 cursor-not-allowed" : "";
    const styles = `${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${disabledStyles} ${className}`;

    if (href) {
      return (
        <a ref={setRef} href={href} className={styles} {...props}>
          {children}
        </a>
      );
    }

    return (
      <button ref={setRef} className={styles} disabled={disabled} {...props}>
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
