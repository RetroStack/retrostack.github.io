import type { IconProps } from "./IconProps";

export function KeyboardIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className={className}>
      <rect x="0.5" y="3" width="13" height="8" rx="1" stroke="currentColor" strokeWidth="1.2" />
      <line x1="3" y1="5.5" x2="5" y2="5.5" stroke="currentColor" strokeWidth="0.8" />
      <line x1="6" y1="5.5" x2="8" y2="5.5" stroke="currentColor" strokeWidth="0.8" />
      <line x1="9" y1="5.5" x2="11" y2="5.5" stroke="currentColor" strokeWidth="0.8" />
      <line x1="4" y1="7.5" x2="10" y2="7.5" stroke="currentColor" strokeWidth="0.8" />
      <line x1="3" y1="9.5" x2="5" y2="9.5" stroke="currentColor" strokeWidth="0.8" />
      <line x1="9" y1="9.5" x2="11" y2="9.5" stroke="currentColor" strokeWidth="0.8" />
    </svg>
  );
}
