import type { IconProps } from "./IconProps";

export function TrackPCIcon({ className }: IconProps) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className={className}>
      <circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="6" cy="6" r="2" stroke="currentColor" strokeWidth="1" />
      <circle cx="6" cy="6" r="0.5" fill="currentColor" />
      <line x1="6" y1="0" x2="6" y2="2.5" stroke="currentColor" strokeWidth="0.8" />
      <line x1="6" y1="9.5" x2="6" y2="12" stroke="currentColor" strokeWidth="0.8" />
      <line x1="0" y1="6" x2="2.5" y2="6" stroke="currentColor" strokeWidth="0.8" />
      <line x1="9.5" y1="6" x2="12" y2="6" stroke="currentColor" strokeWidth="0.8" />
    </svg>
  );
}
