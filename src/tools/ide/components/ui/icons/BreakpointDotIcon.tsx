import type { IconProps } from "./IconProps";

export function BreakpointDotIcon({ className, fill }: IconProps & { fill: string }) {
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" className={className}>
      <circle cx="4" cy="4" r="4" fill={fill} />
    </svg>
  );
}
