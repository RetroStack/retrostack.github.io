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
 * Can render as a button or anchor via the href prop.
 *
 * @module components/ui/Button
 */
import { ButtonHTMLAttributes, forwardRef } from "react";

type ButtonVariant = "pink" | "cyan" | "violet" | "amber" | "ghost";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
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

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = "", variant = "pink", size = "md", children, href, disabled, ...props }, ref) => {
    const baseStyles = "inline-flex items-center justify-center font-ui font-semibold uppercase tracking-wider rounded transition-all duration-300";
    const disabledStyles = disabled ? "opacity-40 cursor-not-allowed" : "";
    const styles = `${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${disabledStyles} ${className}`;

    if (href) {
      return (
        <a href={href} className={styles}>
          {children}
        </a>
      );
    }

    return (
      <button ref={ref} className={styles} disabled={disabled} {...props}>
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
