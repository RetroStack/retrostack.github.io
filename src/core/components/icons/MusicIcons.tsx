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

export function PlayIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="currentColor" viewBox="0 0 24 24" {...props}>
      <path d="M7 4.5v15a1 1 0 0 0 1.53.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5Z" />
    </svg>
  );
}

export function StopIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="currentColor" viewBox="0 0 24 24" {...props}>
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
    </svg>
  );
}

export function PauseIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="currentColor" viewBox="0 0 24 24" {...props}>
      <rect x="6.5" y="5" width="4" height="14" rx="1" />
      <rect x="13.5" y="5" width="4" height="14" rx="1" />
    </svg>
  );
}

/** Return-to-start, the transport's rewind. */
export function SkipBackIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="currentColor" viewBox="0 0 24 24" {...props}>
      <rect x="5" y="5" width="2.5" height="14" rx="1" />
      <path d="M20 5.5v13a1 1 0 0 1-1.55.83l-9.5-6.5a1 1 0 0 1 0-1.66l9.5-6.5A1 1 0 0 1 20 5.5Z" />
    </svg>
  );
}

/** Loop arrows, for repeat-until-stopped. */
export function LoopIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M4 9a4 4 0 0 1 4-4h11m0 0-3-3m3 3-3 3M20 15a4 4 0 0 1-4 4H5m0 0 3 3m-3-3 3-3"
      />
    </svg>
  );
}

/** Metronome, for the click track. */
export function MetronomeIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 3h6l4 18H5L9 3Z" />
      <path strokeLinecap="round" strokeWidth={1.5} d="m16 6-6 11" />
    </svg>
  );
}

/** A drum, for the step-sequencer mode. */
export function DrumIcon({ className, size, ...props }: IconProps) {
  return (
    <svg className={getIconClass(size, className)} fill="none" stroke="currentColor" viewBox="0 0 24 24" {...props}>
      <ellipse cx="12" cy="8" rx="8" ry="3.5" strokeWidth={1.5} />
      <path strokeLinecap="round" strokeWidth={1.5} d="M4 8v8c0 1.9 3.6 3.5 8 3.5s8-1.6 8-3.5V8" />
      <path strokeLinecap="round" strokeWidth={1.3} d="m6.5 10.5 11 5m0-5-11 5" />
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
