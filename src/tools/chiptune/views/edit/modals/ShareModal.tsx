"use client";

import { useMemo, useRef, useState } from "react";
import { useCopyFeedback } from "@/core/hooks/useCopyFeedback";
import { formatShortcutHint, useIsMac } from "@/core/hooks/useKeyboardShortcuts";

import { Button } from "@/core/components/Button";
import { Modal, ModalContent, ModalHeader } from "@/core/components/Modal";
import { MAX_URL_LENGTH } from "@/core/lib/storage/sharingUtils";
import { shareLinkFor } from "@/tools/chiptune/lib/export/songFile";
import { CHIPTUNE_BASE_PATH } from "@/tools/chiptune/lib/toolConfig";
import type { Song } from "@/tools/chiptune/lib/types";

export interface ShareModalProps {
  song: Song;
  isOpen: boolean;
  onClose: () => void;
  /** Save the song as a file: offered when it is too large for a link. */
  onSaveFile?: () => void;
}

/** Where a share link opens. */
export const SHARE_PATH = `${CHIPTUNE_BASE_PATH}/shared/`;

/**
 * A link that contains the whole song.
 *
 * There is no share endpoint to post to, so the URL *is* the storage — which
 * means it has a hard ceiling, and the length has to be shown before someone
 * sends a link that a chat app will silently truncate.
 */
export function ShareModal({ song, isOpen, onClose, onSaveFile }: ShareModalProps) {
  // "Copied" is said of a copy that was made; a refusal had no handler at all.
  const { state: copyState, message: copyMessage, copy } = useCopyFeedback();
  const onMac = useIsMac();
  const linkRef = useRef<HTMLTextAreaElement>(null);
  /**
   * Why the last copy was refused, kept with the link it was of. The button
   * goes back to "Copy link" after a moment; the reason stays until the copy
   * works, the song changes or the dialog is closed, which is long enough to
   * read it and to copy the link by hand.
   */
  const [refused, setRefused] = useState<{ url: string; message: string } | null>(null);

  const encoded = useMemo(() => {
    if (!isOpen) return null;
    const origin = typeof window === "undefined" ? "" : window.location.origin;
    return shareLinkFor(song, origin, SHARE_PATH);
  }, [song, isOpen]);

  const tooBig = encoded?.tooBig ?? false;

  const copyLink = async (url: string) => {
    const copied = await copy(url);
    if (copied) {
      setRefused(null);
      return;
    }
    setRefused({ url, message: "The browser did not copy the link." });
    // Selected, so that the keyboard's own copy takes it.
    linkRef.current?.focus();
    linkRef.current?.select();
  };

  const close = () => {
    setRefused(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={close} size="lg">
      <ModalHeader onClose={close} showCloseButton>
        Share this song
      </ModalHeader>
      <ModalContent className="flex flex-col gap-3">
        <p className="text-xs text-gray-400">
          The whole song travels inside the link. Nothing is uploaded, and the link keeps working offline.
        </p>

        {encoded && (
          <>
            <textarea
              ref={linkRef}
              readOnly
              value={encoded.url}
              rows={4}
              onFocus={(event) => event.currentTarget.select()}
              className="w-full px-3 py-2 bg-retro-dark border border-retro-grid/50 rounded font-mono text-[10px] text-gray-300 break-all focus:outline-none focus:border-retro-cyan"
              aria-label="Share link"
            />

            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className={tooBig ? "text-red-400" : encoded.status === "warning" ? "text-retro-amber" : "text-gray-400"}>
                {encoded.url.length.toLocaleString()} characters
                {encoded.status === "warning" && " — long, but most browsers accept it"}
                {tooBig && ` — over the ${MAX_URL_LENGTH.toLocaleString()} character limit`}
              </span>

              <Button
                onClick={() => void copyLink(encoded.url)}
                variant="cyan"
                disabled={tooBig}
                title={copyState === "failed" ? (copyMessage ?? undefined) : undefined}
              >
                {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy Failed" : "Copy link"}
              </Button>
            </div>

            {refused?.url === encoded.url && (
              <p role="alert" className="text-xs text-red-400">
                {copyMessage ?? refused.message} The link is selected: copy it with {formatShortcutHint("Ctrl+C", onMac)}.
              </p>
            )}

            {tooBig && (
              <div className="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400 flex flex-wrap items-center justify-between gap-2">
                <p>This song is too large to fit in a link. Save it as a file instead and send that.</p>
                {onSaveFile && (
                  <Button onClick={onSaveFile} variant="cyan">
                    Save as File
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
