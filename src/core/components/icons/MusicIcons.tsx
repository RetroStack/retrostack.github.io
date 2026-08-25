/**
 * Music Icons
 *
 * Icons for music and audio contexts — notes, waveforms and transport.
 *
 * @module components/ui/icons/MusicIcons
 */
import { IconProps, getIconClass } from "./types";

/**
 * Beamed eighth notes — the general "this is music" mark.
 */
export function MusicNoteIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" strokeWidth={1.5} />
      <circle cx="18" cy="16" r="3" strokeWidth={1.5} />
    </svg>
  );
}

/**
 * Square wave — the shape both supported chips actually produce.
 */
export function WaveformIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M2 16V8h5v8h5V8h5v8h5"
      />
    </svg>
  );
}
