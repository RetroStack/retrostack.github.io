import type { IconProps } from "./IconProps";

export function TurboIcon({ className }: IconProps) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className={className}>
      <polygon points="8,0 3,8 7,8 6,14 11,6 7,6" fill="currentColor" />
    </svg>
  );
}
