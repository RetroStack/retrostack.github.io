import type { IconProps } from "./IconProps";

export function InspectIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className={className}>
      <path d="M1,7 Q4,2 7,2 Q10,2 13,7 Q10,12 7,12 Q4,12 1,7 Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="7" cy="7" r="2.2" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="7" cy="7" r="0.8" fill="currentColor" />
    </svg>
  );
}
