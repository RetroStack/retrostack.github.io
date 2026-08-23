import type { IconProps } from "./IconProps";

export function CrtIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className={className}>
      <rect x="1" y="1" width="12" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <line x1="5" y1="12" x2="9" y2="12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="7" y1="10" x2="7" y2="12" stroke="currentColor" strokeWidth="1.5" />
      <line x1="3" y1="4" x2="11" y2="4" stroke="currentColor" strokeWidth="0.5" opacity="0.5" />
      <line x1="3" y1="6" x2="11" y2="6" stroke="currentColor" strokeWidth="0.5" opacity="0.5" />
      <line x1="3" y1="8" x2="11" y2="8" stroke="currentColor" strokeWidth="0.5" opacity="0.5" />
    </svg>
  );
}
