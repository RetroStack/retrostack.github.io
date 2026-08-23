import type { IconProps } from "./IconProps";

export function RamIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className={className}>
      <rect x="1" y="3" width="12" height="8" rx="1" stroke="currentColor" strokeWidth="1.3" />
      <line x1="3" y1="11" x2="3" y2="13.5" stroke="currentColor" strokeWidth="1.2" />
      <line x1="5" y1="11" x2="5" y2="13.5" stroke="currentColor" strokeWidth="1.2" />
      <line x1="7" y1="11" x2="7" y2="13.5" stroke="currentColor" strokeWidth="1.2" />
      <line x1="9" y1="11" x2="9" y2="13.5" stroke="currentColor" strokeWidth="1.2" />
      <line x1="11" y1="11" x2="11" y2="13.5" stroke="currentColor" strokeWidth="1.2" />
      <rect x="3" y="5" width="3" height="3" stroke="currentColor" strokeWidth="0.8" />
      <rect x="8" y="5" width="3" height="3" stroke="currentColor" strokeWidth="0.8" />
    </svg>
  );
}
