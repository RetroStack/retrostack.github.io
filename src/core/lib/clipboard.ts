/**
 * Clipboard
 *
 * Copying text, and saying truthfully whether it was copied.
 *
 * `navigator.clipboard` is missing outside a secure context (the site served
 * over plain HTTP from another machine), and where it exists a write can
 * still be refused: the document is not focused, or permission is denied.
 * The older `document.execCommand("copy")` works in some of those cases, and
 * says whether it did. Buttons across the tools showed "Copied" without
 * waiting for the write, or after a fallback whose answer nobody read.
 *
 * `copyText` tries the clipboard, then the fallback, and reports what
 * happened. It shows nothing itself: the caller decides how to say it.
 *
 * @module core/lib/clipboard
 */

/** Why the clipboard could not be used. */
export type ClipboardFailure = "insecure" | "unavailable" | "refused";

export type CopyResult = { ok: true } | { ok: false; reason: ClipboardFailure; message: string };
export type ReadResult = { ok: true; text: string } | { ok: false; reason: ClipboardFailure; message: string };

const MESSAGES: Record<ClipboardFailure, string> = {
  insecure: "Clipboard access needs a secure context (https:// or localhost).",
  unavailable: "Clipboard access is unavailable in this browser.",
  refused: "The browser refused access to the clipboard.",
};

/** Why there is no clipboard here, when there is none. */
function missing(): ClipboardFailure {
  return typeof window !== "undefined" && !window.isSecureContext ? "insecure" : "unavailable";
}

const failure = (reason: ClipboardFailure): { ok: false; reason: ClipboardFailure; message: string } => ({
  ok: false,
  reason,
  message: MESSAGES[reason],
});

/** The way that predates the clipboard API: select a field holding the text and ask the document to copy. */
function copyBySelection(text: string): boolean {
  if (typeof document === "undefined" || typeof document.execCommand !== "function") return false;
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  try {
    field.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(field);
  }
}

/** Copy text. `ok` is true only when it reached the clipboard. */
export async function copyText(text: string): Promise<CopyResult> {
  const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
  if (clipboard?.writeText) {
    try {
      await clipboard.writeText(text);
      return { ok: true };
    } catch {
      return copyBySelection(text) ? { ok: true } : failure("refused");
    }
  }
  return copyBySelection(text) ? { ok: true } : failure(missing());
}

/** Read the clipboard's text. There is no fallback for reading: the user pastes instead. */
export async function readText(): Promise<ReadResult> {
  const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
  if (!clipboard?.readText) return failure(missing());
  try {
    return { ok: true, text: await clipboard.readText() };
  } catch {
    return failure("refused");
  }
}
