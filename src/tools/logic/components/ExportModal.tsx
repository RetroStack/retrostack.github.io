"use client";

/**
 * ExportModal Component
 *
 * Modal dialog for exporting the schematic to PNG, SVG, or PDF format.
 * Provides format-specific options like scale, padding, and page size.
 */

import { memo, useState, useCallback, useEffect, useId } from "react";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";
import { SingleSelectDropdown } from "@/core/components/SingleSelectDropdown";
import { useSchematicExport } from "@/tools/logic/hooks/useSchematicExport";
import { useContentBounds } from "@/tools/logic/hooks/useContentBounds";
import type { ExportFormat, ExportOptions } from "@/tools/logic/lib/types";
import { DESTRUCTIVE_TINT, ON_FILL_COLOR } from "@/tools/logic/lib/constants";
import { errorMessage } from "@/core/lib/errors";

export interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialFormat?: ExportFormat;
  /** The live canvas SVG to export. */
  getSvg: () => SVGSVGElement | null;
}

/**
 * ExportModal component
 */
const SCALE_OPTIONS = [
  { value: 1, label: "1x" },
  { value: 2, label: "2x" },
  { value: 4, label: "4x" },
];

/** Two paper sizes, then the one that is not a paper size. */
const PAGE_SIZE_OPTIONS = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "Letter" },
  { value: "custom", label: "Fit to Content" },
];

function ExportModalComponent({ isOpen, onClose, initialFormat = "png", getSvg }: ExportModalProps) {
  const getContentBounds = useContentBounds();
  const { exportPNG, exportSVG, exportPDF, isExporting } = useSchematicExport({ getSvg, getContentBounds });
  const [error, setError] = useState<string | null>(null);
  // The dialog stays mounted while it is closed: the failure of one visit
  // was still there at the next, though the sheet had something to export by then.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen);
    setError(null);
  }

  const [format, setFormat] = useState<ExportFormat>(initialFormat);
  const [padding, setPadding] = useState(20);
  const [scale, setScale] = useState(2);
  const [pixelsPerMm, setPixelsPerMm] = useState(3.78); // ~96 DPI
  const [pageSize, setPageSize] = useState<"a4" | "letter" | "custom">("a4");

  // Follow the format the toolbar opened the modal with
  useEffect(() => {
    setFormat(initialFormat);
  }, [initialFormat]);

  const handleExport = useCallback(async () => {
    const options: ExportOptions = {
      format,
      padding,
      scale,
      pixelsPerMm,
      pageSize,
    };

    setError(null);
    try {
      switch (format) {
        case "png":
          await exportPNG(options);
          break;
        case "svg":
          await exportSVG(options);
          break;
        case "pdf":
          await exportPDF(options);
          break;
      }
      onClose();
    } catch (cause) {
      setError(errorMessage(cause));
    }
  }, [format, padding, scale, pixelsPerMm, pageSize, exportPNG, exportSVG, exportPDF, onClose]);

  const titleId = useId();
  // Tab stays inside while it is open, and the focus goes back to what opened it.
  const panelRef = useFocusTrap<HTMLDivElement>({ isActive: isOpen });
  /** Escape closes the dialog, and is kept from the page behind it; an open list inside has the key first. */
  const closeOnEscape = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape") return;
    if ((event.target as Element).closest('[role="listbox"], [role="menu"], [aria-expanded="true"]')) return;
    event.stopPropagation();
    onClose();
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={titleId} style={styles.modal} onClick={(e) => e.stopPropagation()} onKeyDown={closeOnEscape}>
        <div style={styles.header}>
          <h2 id={titleId} style={styles.title}>Export Schematic</h2>
          <button style={styles.closeButton} onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>

        <div style={styles.content}>
          {/* Format Selection */}
          <div style={styles.field} role="group" aria-labelledby={`${titleId}-format`}>
            <span id={`${titleId}-format`} style={styles.label}>Format</span>
            <div style={styles.formatButtons}>
              <button
                aria-pressed={format === "png"}
                style={{
                  ...styles.formatButton,
                  ...(format === "png" ? styles.formatButtonActive : {}),
                }}
                onClick={() => setFormat("png")}
              >
                PNG
              </button>
              <button
                aria-pressed={format === "svg"}
                style={{
                  ...styles.formatButton,
                  ...(format === "svg" ? styles.formatButtonActive : {}),
                }}
                onClick={() => setFormat("svg")}
              >
                SVG
              </button>
              <button
                aria-pressed={format === "pdf"}
                style={{
                  ...styles.formatButton,
                  ...(format === "pdf" ? styles.formatButtonActive : {}),
                }}
                onClick={() => setFormat("pdf")}
              >
                PDF
              </button>
            </div>
          </div>

          {/* Padding */}
          <div style={styles.field}>
            <label htmlFor={`${titleId}-padding`} style={styles.label}>Padding (px)</label>
            <input
              id={`${titleId}-padding`}
              type="number"
              value={padding}
              onChange={(e) => setPadding(Math.max(0, parseInt(e.target.value) || 0))}
              style={styles.input}
              min={0}
              max={200}
            />
          </div>

          {/* PNG-specific: Scale */}
          {format === "png" && (
            <div style={styles.field}>
              <span style={styles.label}>Scale Factor</span>
              <SingleSelectDropdown
                value={scale}
                onChange={setScale}
                options={SCALE_OPTIONS}
                numericSort
                ariaLabel="Export scale"
                className="w-full"
              />
            </div>
          )}

          {/* PDF-specific options */}
          {format === "pdf" && (
            <>
              <div style={styles.field}>
                <label htmlFor={`${titleId}-density`} style={styles.label}>Pixels per mm</label>
                <input
                  id={`${titleId}-density`}
                  type="number"
                  value={pixelsPerMm}
                  onChange={(e) => setPixelsPerMm(Math.max(0.1, parseFloat(e.target.value) || 3.78))}
                  style={styles.input}
                  min={0.1}
                  step={0.1}
                />
              </div>
              <div style={styles.field}>
                <span style={styles.label}>Page Size</span>
                <SingleSelectDropdown
                  value={pageSize}
                  onChange={(value) => setPageSize(value as "a4" | "letter" | "custom")}
                  options={PAGE_SIZE_OPTIONS}
                  preserveOrder
                  ariaLabel="Page size"
                  className="w-full"
                />
              </div>
            </>
          )}
        </div>

        {error && (
          <div role="alert" style={styles.error}>
            Export failed: {error}
          </div>
        )}

        <div style={styles.footer}>
          <button style={styles.cancelButton} onClick={onClose}>
            Cancel
          </button>
          <button
            style={styles.exportButton}
            onClick={handleExport}
            disabled={isExporting}
          >
            {isExporting ? "Exporting..." : "Export"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Modal styles */
const styles = {
  overlay: {
    position: "fixed" as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
  },
  modal: {
    backgroundColor: "var(--surface-secondary)",
    borderRadius: 8,
    border: "1px solid var(--border-default)",
    width: 400,
    maxWidth: "90vw",
    boxShadow: "0 4px 20px rgba(0, 0, 0, 0.5)",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "16px 20px",
    borderBottom: "1px solid var(--border-default)",
  },
  title: {
    margin: 0,
    fontSize: 18,
    fontWeight: 600,
    color: "var(--text-primary)",
  },
  closeButton: {
    background: "none",
    border: "none",
    color: "var(--text-secondary)",
    fontSize: 24,
    cursor: "pointer",
    padding: 0,
    lineHeight: 1,
  },
  content: {
    padding: 20,
  },
  field: {
    marginBottom: 16,
  },
  label: {
    display: "block",
    marginBottom: 6,
    fontSize: 14,
    color: "var(--text-secondary)",
  },
  formatButtons: {
    display: "flex",
    gap: 8,
  },
  formatButton: {
    flex: 1,
    padding: "8px 16px",
    backgroundColor: "var(--border-default)",
    color: "var(--text-primary)",
    // Longhands, not `border: "1px solid var(--border-strong)"`. The active variant overrides
    // `borderColor` alone, and React logs "Updating a style property during
    // rerender when a conflicting property is set" on every format switch when
    // one of the pair is a shorthand.
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "var(--border-strong)",
    borderRadius: 6,
    cursor: "pointer",
    fontSize: 14,
    transition: "background-color 0.15s",
  },
  formatButtonActive: {
    backgroundColor: "var(--retro-cyan)",
    borderColor: "var(--retro-cyan)",
    color: ON_FILL_COLOR,
  },
  input: {
    width: "100%",
    padding: "8px 12px",
    backgroundColor: "var(--retro-dark)",
    color: "var(--text-primary)",
    border: "1px solid var(--border-default)",
    borderRadius: 6,
    fontSize: 14,
  },
  error: {
    margin: "0 20px",
    padding: "8px 12px",
    borderRadius: 4,
    backgroundColor: DESTRUCTIVE_TINT,
    color: "var(--status-error)",
    fontSize: 13,
  },
  footer: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 12,
    padding: "16px 20px",
    borderTop: "1px solid var(--border-default)",
  },
  cancelButton: {
    padding: "8px 16px",
    backgroundColor: "var(--border-default)",
    color: "var(--text-primary)",
    border: "1px solid var(--border-strong)",
    borderRadius: 6,
    cursor: "pointer",
    fontSize: 14,
  },
  exportButton: {
    padding: "8px 16px",
    backgroundColor: "var(--retro-cyan)",
    color: ON_FILL_COLOR,
    border: "none",
    borderRadius: 6,
    cursor: "pointer",
    fontSize: 14,
  },
};

export const ExportModal = memo(ExportModalComponent);
ExportModal.displayName = "ExportModal";
