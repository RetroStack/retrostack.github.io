import type { IconProps } from "./IconProps";

export function StepOverIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" className={className}>
      <path d="M2,8 A4,5 0 0,1 12,6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <polygon points="9,4 15,4 12,9" />
      <rect x="2" y="12" width="10" height="2" />
    </svg>
  );
}
