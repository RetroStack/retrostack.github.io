"use client";

/**
 * NoticeBanner
 *
 * A dismissible bar under the toolbars for messages the user must see: a
 * file that could not be opened, a wire the runtime refused. An error or a
 * warning is an alert; an "info" notice (a snapshot was opened, a run stopped
 * at a breakpoint) is a status, said when the screen reader is next free.
 * Renders nothing when there is no notice.
 */

import { memo } from "react";
import type { EditorNotice } from "@/tools/logic/lib/types";

export interface NoticeBannerProps {
  notice: EditorNotice | null;
  onDismiss: () => void;
}

const COLORS: Record<EditorNotice["kind"], { background: string; border: string; text: string }> = {
  // Tinted against the panel behind them rather than fixed dark fills, so the
  // banners keep their weight in either theme.
  error: {
    background: "color-mix(in srgb, var(--status-error) 15%, transparent)",
    border: "color-mix(in srgb, var(--status-error) 50%, transparent)",
    text: "var(--status-error)",
  },
  warning: {
    background: "color-mix(in srgb, var(--status-warn) 15%, transparent)",
    border: "color-mix(in srgb, var(--status-warn) 50%, transparent)",
    text: "var(--status-warn)",
  },
  info: {
    background: "color-mix(in srgb, var(--status-info) 15%, transparent)",
    border: "color-mix(in srgb, var(--status-info) 50%, transparent)",
    text: "var(--status-info)",
  },
};

function NoticeBannerImpl({ notice, onDismiss }: NoticeBannerProps) {
  if (!notice) return null;
  const colors = COLORS[notice.kind];

  return (
    <div
      role={notice.kind === "info" ? "status" : "alert"}
      style={{
        display: "flex",
        alignItems: "baseline",
        gap: 8,
        padding: "6px 12px",
        backgroundColor: colors.background,
        borderBottom: `1px solid ${colors.border}`,
        color: colors.text,
        fontSize: 13,
        flexShrink: 0,
      }}
    >
      <strong>{notice.title}</strong>
      {notice.detail && <span style={{ opacity: 0.9, flex: 1, minWidth: 0 }}>{notice.detail}</span>}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notice"
        style={{
          marginLeft: "auto",
          background: "transparent",
          border: "none",
          color: "inherit",
          cursor: "pointer",
          fontSize: 16,
          lineHeight: 1,
          padding: "0 4px",
        }}
      >
        ×
      </button>
    </div>
  );
}

export const NoticeBanner = memo(NoticeBannerImpl);
NoticeBanner.displayName = "NoticeBanner";
