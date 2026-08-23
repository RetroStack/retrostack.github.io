import type { IconProps } from "./IconProps";

export function ScreenIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className={className}>
      <rect x="1" y="1" width="12" height="9" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <line x1="5" y1="12" x2="9" y2="12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="7" y1="10" x2="7" y2="12" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}
