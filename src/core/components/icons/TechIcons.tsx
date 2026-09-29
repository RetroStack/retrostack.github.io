/**
 * Tech Icons
 *
 * Icons for technical/programming contexts like chips, terminals, and code.
 *
 * @module components/ui/icons/TechIcons
 */
import { IconProps, getIconClass } from "./types";

/**
 * Chip/ROM icon for binary data
 */
export function ChipIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7" />
    </svg>
  );
}

/**
 * Link/chain icon for linked items
 */
export function LinkIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="currentColor" viewBox="0 0 24 24" {...props}>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  );
}

/**
 * Terminal icon - command prompt/terminal window
 */
export function TerminalIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

/**
 * Microchip icon - for embedded/microcontroller contexts
 */
export function MicrochipIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
    </svg>
  );
}

/**
 * Code brackets icon - for code/programming contexts
 */
export function CodeIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
    </svg>
  );
}

/**
 * Circuit board icon - a board with traces and pads, for PCB and KiCad projects
 */
export function CircuitBoardIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <rect x="3" y="3" width="18" height="18" rx="2" strokeWidth={1.5} />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8.5 7.5h3l3.5 3.5v5.5M8.5 12v4.5M17 7.5v1" />
      <circle cx="7.5" cy="7.5" r="1" strokeWidth={1.5} />
      <circle cx="17" cy="10" r="1" strokeWidth={1.5} />
      <circle cx="15" cy="17.5" r="1" strokeWidth={1.5} />
      <circle cx="8.5" cy="17.5" r="1" strokeWidth={1.5} />
    </svg>
  );
}
