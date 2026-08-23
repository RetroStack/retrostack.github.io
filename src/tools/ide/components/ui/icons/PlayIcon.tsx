import type { IconProps } from "./IconProps";

export function PlayIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" className={className}>
      <polygon points="3,1 12,7 3,13" />
    </svg>
  );
}
