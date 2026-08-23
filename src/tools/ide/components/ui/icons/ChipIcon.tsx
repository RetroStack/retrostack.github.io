import type { IconProps } from "./IconProps";

export function ChipIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className={className}>
      <rect x="3" y="3" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <line x1="5" y1="0.5" x2="5" y2="3" stroke="currentColor" strokeWidth="1.2" />
      <line x1="7" y1="0.5" x2="7" y2="3" stroke="currentColor" strokeWidth="1.2" />
      <line x1="9" y1="0.5" x2="9" y2="3" stroke="currentColor" strokeWidth="1.2" />
      <line x1="5" y1="11" x2="5" y2="13.5" stroke="currentColor" strokeWidth="1.2" />
      <line x1="7" y1="11" x2="7" y2="13.5" stroke="currentColor" strokeWidth="1.2" />
      <line x1="9" y1="11" x2="9" y2="13.5" stroke="currentColor" strokeWidth="1.2" />
      <line x1="0.5" y1="5" x2="3" y2="5" stroke="currentColor" strokeWidth="1.2" />
      <line x1="0.5" y1="9" x2="3" y2="9" stroke="currentColor" strokeWidth="1.2" />
      <line x1="11" y1="5" x2="13.5" y2="5" stroke="currentColor" strokeWidth="1.2" />
      <line x1="11" y1="9" x2="13.5" y2="9" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
