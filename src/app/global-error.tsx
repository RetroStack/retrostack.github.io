/**
 * Root Error Boundary
 *
 * Replaces the root layout when the layout itself fails to render, so the
 * site shows this instead of a blank document. It carries its own <html> and
 * <body> and inline styles because nothing from the layout - global CSS
 * included - is available here. For the same reason its reload, its way
 * home and its bug report are written out here and not shared with
 * `ErrorFallback`, whose components and classes need what failed.
 *
 * @module app/global-error
 */
"use client";

import { LoggedFailure } from "@/core/components/LoggedFailure";
import { BUILD_ID, bugReportUrl } from "@/core/lib/support/issueUrl";
import { isStaleBuildError } from "@/core/lib/support/staleBuild";

const BUTTON = {
  padding: "0.5rem 1rem",
  border: "1px solid #00f5ff",
  borderRadius: "0.25rem",
  background: "transparent",
  color: "#00f5ff",
  cursor: "pointer",
  font: "inherit",
} as const;
const LINK = { color: "#00f5ff", fontSize: "0.875rem" } as const;

export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const updated = isStaleBuildError(error);
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0a1a",
          color: "#e5e7eb",
          fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        }}
      >
        <div
          style={{
            maxWidth: "32rem",
            padding: "1.5rem",
            border: "1px solid rgba(255, 42, 109, 0.4)",
            borderRadius: "0.5rem",
            background: "#1a1a3e",
            textAlign: "center",
          }}
        >
          <LoggedFailure error={error} what="RetroStack failed to start" />
          <h1 style={{ color: "#ff2a6d", fontSize: "1.125rem", margin: "0 0 0.5rem" }}>{updated ? "RetroStack Was Updated" : "RetroStack Could Not Start"}</h1>
          <p style={{ color: "#9ca3af", fontSize: "0.875rem", margin: "0 0 1rem" }}>
            {updated
              ? "A new version arrived while this page was open, and a part of the old one it needed is gone. Reload to get the new version. Your saved data is not affected."
              : "The page failed before it could render. Your saved data is not affected."}
          </p>
          {!updated && error.message && (
            <pre
              style={{
                textAlign: "left",
                fontSize: "0.75rem",
                color: "#6b7280",
                background: "rgba(10, 10, 26, 0.6)",
                borderRadius: "0.25rem",
                padding: "0.75rem",
                margin: "0 0 1rem",
                whiteSpace: "pre-wrap",
                overflowX: "auto",
              }}
            >
              {error.message}
            </pre>
          )}
          <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
            {/* A retry asks for the same missing file again: after an update only the reload helps. */}
            {!updated && (
              <button type="button" onClick={() => retry()} style={BUTTON}>
                Try Again
              </button>
            )}
            <button type="button" onClick={() => window.location.reload()} style={BUTTON}>
              Reload Page
            </button>
          </div>
          <p style={{ display: "flex", gap: "1.25rem", justifyContent: "center", margin: "1rem 0 0" }}>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full page load is the point: the root layout has failed, and the router with it */}
            <a href="/" style={LINK}>
              Home
            </a>
            <a href={bugReportUrl({ build: BUILD_ID })} target="_blank" rel="noopener noreferrer" style={LINK}>
              Report a Bug
            </a>
          </p>
        </div>
      </body>
    </html>
  );
}
