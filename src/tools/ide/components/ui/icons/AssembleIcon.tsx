import type { IconProps } from "./IconProps";

export function AssembleIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className={className}>
      <g transform="rotate(-45 7 7)">
        <rect x="2.5" y="0" width="9" height="4.5" rx="1" fill="currentColor" />
        <rect x="5.5" y="4" width="3" height="10" rx="0.5" fill="currentColor" />
      </g>
    </svg>
  );
}
