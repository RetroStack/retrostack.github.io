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
import { ShareIcon, SpinnerIcon } from "@/components/ui/icons/UIIcons";
import { CopyIcon } from "@/components/ui/icons/ActionIcons";
import { ErrorIcon, WarningIcon } from "@/components/ui/icons/StatusIcons";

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
          <ShareIcon className="w-6 h-6 text-retro-cyan" />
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
                <ErrorIcon className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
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
                    <WarningIcon className="w-4 h-4 text-retro-amber flex-shrink-0 mt-0.5" />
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
                    <CopyIcon className="w-4 h-4" />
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
              <SpinnerIcon className="w-8 h-8 text-retro-cyan animate-spin" />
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
