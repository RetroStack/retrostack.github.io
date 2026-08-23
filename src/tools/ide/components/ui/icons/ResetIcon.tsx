import type { IconProps } from "./IconProps";

export function ResetIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className={className}>
      <path
        d="M2,7 A5,5 0 1,1 4.5,11.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <polygon points="0.5,6 4.5,6 2.5,9.5" fill="currentColor" />
    </svg>
  );
}
