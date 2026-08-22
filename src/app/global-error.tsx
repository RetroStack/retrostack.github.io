/**
 * Root Error Boundary
 *
 * Replaces the root layout when the layout itself fails to render, so the
 * site shows this instead of a blank document. It carries its own <html> and
 * <body> and inline styles because nothing from the layout - global CSS
 * included - is available here.
 *
 * @module app/global-error
 */
"use client";

export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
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
          <h1 style={{ color: "#ff2a6d", fontSize: "1.125rem", margin: "0 0 0.5rem" }}>RetroStack could not start</h1>
          <p style={{ color: "#9ca3af", fontSize: "0.875rem", margin: "0 0 1rem" }}>
            The page failed before it could render. Your saved data is not affected.
          </p>
          {error.message && (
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
          <button
            type="button"
            onClick={() => retry()}
            style={{
              padding: "0.5rem 1rem",
              border: "1px solid #00f5ff",
              borderRadius: "0.25rem",
              background: "transparent",
              color: "#00f5ff",
              cursor: "pointer",
              font: "inherit",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
