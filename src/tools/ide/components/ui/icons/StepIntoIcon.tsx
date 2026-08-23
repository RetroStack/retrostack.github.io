import type { IconProps } from "./IconProps";

export function StepIntoIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" className={className}>
      <polygon points="7,8 3,4 11,4" />
      <rect x="5.5" y="0" width="3" height="4" />
      <rect x="3" y="11" width="8" height="2" />
    </svg>
  );
}
