/**
 * The status bar's standing word that auto-save is not keeping up. The toast
 * that announces it goes away; this stays for as long as it is true.
 */
"use client";

export interface AutoSaveFailedBadgeProps {
  /** What the bar says, briefly */
  label: string;
  /** The whole of it, on hover and for screen readers */
  detail: string;
}

export function AutoSaveFailedBadge({ label, detail }: AutoSaveFailedBadgeProps) {
  return (
    <span role="status" title={detail} aria-label={detail} className="text-status-warn whitespace-nowrap">
      {label}
    </span>
  );
}
