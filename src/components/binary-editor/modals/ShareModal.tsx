/**
 * Binary Editor - Share Modal
 *
 * Modal for sharing binary data via URL.
 * Features:
 * - URL generation with compression
 * - Size warnings for large files
 * - Copy to clipboard
 * - QR code (for small data)
 *
 * @module components/binary-editor/modals/ShareModal
 */
"use client";

import { useCallback, useMemo } from "react";
import {
  Modal,
  ModalHeader,
  ModalContent,
  ModalFooter,
} from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import {
  encodeBinaryData,
  createShareUrl,
  canShare,
  getUrlLengthStatus,
  formatFileSize,
  MAX_RECOMMENDED_URL_LENGTH,
  MAX_URL_LENGTH,
} from "@/lib/binary-editor/storage/sharing";
import { useToast } from "@/hooks/useToast";

export interface ShareModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal closes */
  onClose: () => void;
  /** Document name */
  name: string;
  /** Binary data to share */
  data: Uint8Array;
  /** Optional description */
  description?: string;
}

/**
 * Share modal for creating shareable URLs
 */
export function ShareModal({
  isOpen,
  onClose,
  name,
  data,
  description,
}: ShareModalProps) {
  const { showToast } = useToast();

  // Check if data can be shared
  const shareability = useMemo(() => canShare(data.length), [data.length]);

  // Generate share URL using useMemo (computed on each render when modal is open)
  const shareResult = useMemo(() => {
    if (!isOpen) return { url: null, error: null };

    if (!shareability.canShare) {
      return { url: null, error: shareability.message };
    }

    try {
      const encoded = encodeBinaryData(name, data, description || "");
      const url = createShareUrl(encoded);

      // Check actual URL length
      const status = getUrlLengthStatus(url);
      if (status === "error") {
        return { url: null, error: "Generated URL exceeds maximum length. Please export the file instead." };
      }

      return { url, error: null };
    } catch (e) {
      return { url: null, error: e instanceof Error ? e.message : "Failed to generate share URL" };
    }
  }, [isOpen, name, data, description, shareability]);

  const shareUrl = shareResult.url;
  const error = shareResult.error;

  // Get URL status
  const urlStatus = useMemo(() => {
    if (!shareUrl) return null;
    return getUrlLengthStatus(shareUrl);
  }, [shareUrl]);

  // Copy URL to clipboard
  const handleCopy = useCallback(async () => {
    if (!shareUrl) return;

    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("URL copied to clipboard", "success");
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement("textarea");
      textarea.value = shareUrl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      showToast("URL copied to clipboard", "success");
    }
  }, [shareUrl, showToast]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md" ariaLabel="Share">
      <ModalHeader onClose={onClose} showCloseButton>
        <div className="flex items-center gap-3">
          <svg
            className="w-6 h-6 text-retro-cyan"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
            />
          </svg>
          <div>
            <h2 className="text-lg font-semibold text-white">Share</h2>
            <p className="text-xs text-gray-400">{formatFileSize(data.length)}</p>
          </div>
        </div>
      </ModalHeader>

      <ModalContent>
        <div className="space-y-4">
          {/* Error state */}
          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
              <div className="flex items-start gap-3">
                <svg
                  className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
                <div>
                  <p className="text-sm text-red-400">{error}</p>
                  <p className="text-xs text-gray-500 mt-2">
                    For large files, use Export to download the file and share it directly.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Success state with URL */}
          {shareUrl && (
            <>
              {/* Warning for long URLs */}
              {urlStatus === "warning" && (
                <div className="p-3 bg-retro-amber/10 border border-retro-amber/30 rounded-lg">
                  <div className="flex items-start gap-2">
                    <svg
                      className="w-4 h-4 text-retro-amber flex-shrink-0 mt-0.5"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <p className="text-xs text-retro-amber">
                      URL is {shareUrl.length.toLocaleString()} characters.
                      Some platforms may not support URLs this long.
                    </p>
                  </div>
                </div>
              )}

              {/* URL display */}
              <div>
                <label className="block text-sm text-gray-400 mb-1">
                  Share URL
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={shareUrl}
                    readOnly
                    className="w-full bg-retro-dark border border-retro-grid/50 rounded px-3 py-2 pr-10 text-sm text-white font-mono focus:outline-none focus:border-retro-cyan"
                    onClick={(e) => (e.target as HTMLInputElement).select()}
                  />
                  <button
                    onClick={handleCopy}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-retro-cyan transition-colors"
                    title="Copy to clipboard"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                      />
                    </svg>
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {shareUrl.length.toLocaleString()} characters
                  {urlStatus === "ok" && (
                    <span className="text-green-400 ml-2">(within limits)</span>
                  )}
                </p>
              </div>

              {/* Info */}
              <div className="p-3 bg-retro-cyan/5 border border-retro-cyan/20 rounded-lg">
                <p className="text-xs text-gray-400">
                  Anyone with this link can view the binary data.
                  The data is compressed and encoded in the URL itself - no server storage is used.
                </p>
              </div>

              {/* URL length guide */}
              <div className="text-xs text-gray-500 space-y-1">
                <p>URL length limits:</p>
                <ul className="ml-4 list-disc">
                  <li>
                    <span className="text-green-400">&lt; {MAX_RECOMMENDED_URL_LENGTH.toLocaleString()}</span>
                    {" "}characters: Works everywhere
                  </li>
                  <li>
                    <span className="text-retro-amber">{MAX_RECOMMENDED_URL_LENGTH.toLocaleString()} - {MAX_URL_LENGTH.toLocaleString()}</span>
                    {" "}characters: May not work on all platforms
                  </li>
                  <li>
                    <span className="text-red-400">&gt; {MAX_URL_LENGTH.toLocaleString()}</span>
                    {" "}characters: Not supported
                  </li>
                </ul>
              </div>
            </>
          )}

          {/* Loading state - shown briefly while computing, but with useMemo it's instant */}
          {!shareUrl && !error && isOpen && (
            <div className="flex items-center justify-center py-8">
              <svg
                className="w-8 h-8 text-retro-cyan animate-spin"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            </div>
          )}
        </div>
      </ModalContent>

      <ModalFooter>
        <div className="flex justify-between items-center w-full">
          <p className="text-xs text-gray-500">
            {shareability.status === "ok" && "Ready to share"}
            {shareability.status === "warning" && "File may be too large"}
            {shareability.status === "error" && "File too large to share"}
          </p>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
            {shareUrl && (
              <Button variant="cyan" onClick={handleCopy}>
                Copy URL
              </Button>
            )}
          </div>
        </div>
      </ModalFooter>
    </Modal>
  );
}
