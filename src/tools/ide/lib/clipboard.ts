/**
 * Clipboard access with feature detection and error reporting.
 *
 * `navigator.clipboard` is undefined outside a secure context — serving this app over
 * plain HTTP on a LAN address is a realistic setup for a local emulator, and the bare
 * calls this replaces threw a TypeError inside the click handler. Even in a secure
 * context a write can reject (document not focused, permission denied), and none of the
 * call sites had a .catch, so the failure surfaced only as an unhandled rejection while
 * the UI claimed success.
 */

import { useToastStore } from "@/tools/ide/store/toast-store";

function unavailableMessage(): string {
  return typeof window !== "undefined" && !window.isSecureContext
    ? "Clipboard access needs a secure context (https:// or localhost)."
    : "Clipboard access is unavailable in this browser.";
}

/**
 * Copy text, reporting success or failure to the user.
 * @param successMessage shown as a toast when the copy lands; omit for silent success.
 */
export async function copyToClipboard(
  text: string,
  successMessage?: string,
): Promise<boolean> {
  const toast = useToastStore.getState();

  if (!navigator.clipboard?.writeText) {
    toast.addToast(unavailableMessage(), "error");
    return false;
  }

  try {
    await navigator.clipboard.writeText(text);
    if (successMessage) toast.addToast(successMessage, "success");
    return true;
  } catch (e) {
    toast.addToast(
      `Could not copy to clipboard: ${e instanceof Error ? e.message : String(e)}`,
      "error",
    );
    return false;
  }
}

/** Read text from the clipboard, or null if unavailable/denied. */
export async function readFromClipboard(): Promise<string | null> {
  const toast = useToastStore.getState();

  if (!navigator.clipboard?.readText) {
    toast.addToast(unavailableMessage(), "error");
    return null;
  }

  try {
    return await navigator.clipboard.readText();
  } catch (e) {
    toast.addToast(
      `Could not read from clipboard: ${e instanceof Error ? e.message : String(e)}`,
      "error",
    );
    return null;
  }
}
