/**
 * iOS Install Instructions Modal
 *
 * Shows step-by-step instructions for installing the PWA on iOS devices
 * using the browser's "Add to Home Screen" feature.
 *
 * iOS does not support the beforeinstallprompt API, so users must
 * manually add the app to their home screen via the browser's share menu.
 *
 * @module components/ui/IOSInstallModal
 */
"use client";

import { Modal, ModalHeader, ModalContent } from "@/core/components/Modal";
import { ShareIcon } from "@/core/components/icons/ActionIcons";

export interface IOSInstallModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal should close */
  onClose: () => void;
}

/**
 * Modal with instructions for installing the PWA on iOS devices
 *
 * @example
 * ```tsx
 * <IOSInstallModal isOpen={showModal} onClose={() => setShowModal(false)} />
 * ```
 */
export function IOSInstallModal({ isOpen, onClose }: IOSInstallModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm" ariaLabel="Install RetroStack on iOS">
      <ModalHeader onClose={onClose} showCloseButton>
        <h2 className="text-lg font-medium text-white">Install RetroStack</h2>
      </ModalHeader>
      <ModalContent>
        <p className="text-gray-400 mb-4">To install RetroStack on your iOS device:</p>
        <ol className="space-y-4 text-gray-300">
          <li className="flex items-start gap-3">
            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-retro-cyan/20 text-retro-cyan text-sm flex items-center justify-center">
              1
            </span>
            <span>
              Tap the{" "}
              <strong className="text-retro-cyan">
                Share
                <ShareIcon className="inline w-5 h-5 ml-1 -mt-0.5" />
              </strong>{" "}
              button of your browser
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-retro-cyan/20 text-retro-cyan text-sm flex items-center justify-center">
              2
            </span>
            <span>
              Scroll down and tap <strong className="text-retro-cyan">Add to Home Screen</strong>
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-retro-cyan/20 text-retro-cyan text-sm flex items-center justify-center">
              3
            </span>
            <span>
              Tap <strong className="text-retro-cyan">Add</strong> in the top right
            </span>
          </li>
        </ol>
        <p className="text-gray-400 text-sm mt-4">The app will be added to your home screen and can be used offline.</p>
      </ModalContent>
    </Modal>
  );
}
