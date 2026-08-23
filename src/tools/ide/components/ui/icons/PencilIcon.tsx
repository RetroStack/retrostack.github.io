import type { IconProps } from "./IconProps";

export function PencilIcon({ className }: IconProps) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className={className}>
      <path d="M7,1.5 L10.5,5 L4,11.5 H0.5 V8 Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
      <line x1="5.5" y1="3" x2="9" y2="6.5" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}
