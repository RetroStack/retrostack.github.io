/**
 * Install App Button
 *
 * Button that appears when the app can be installed as a PWA.
 * - On supported browsers: triggers native install prompt
 * - On iOS: shows modal with Add to Home Screen instructions
 * - Hidden when already installed or not installable
 *
 * @module components/ui/InstallAppButton
 */
"use client";

import { useState } from "react";
import { useInstallPrompt } from "@/layout/menu/hooks/useInstallPrompt";
import { Tooltip } from "@/core/components/Tooltip";
import { IOSInstallModal } from "@/layout/menu/IOSInstallModal";
import { DownloadIcon } from "@/core/components/icons/ActionIcons";

export interface InstallAppButtonProps {
  /** Additional CSS classes */
  className?: string;
}

/**
 * Button to trigger PWA installation
 *
 * @example
 * ```tsx
 * <InstallAppButton className="hidden sm:block" />
 * ```
 */
export function InstallAppButton({ className = "" }: InstallAppButtonProps) {
  const { canInstall, isIOS, promptInstall, mounted } = useInstallPrompt();
  const [showIOSModal, setShowIOSModal] = useState(false);

  // Don't render until mounted to avoid hydration mismatch
  if (!mounted || !canInstall) {
    return null;
  }

  const handleClick = async () => {
    if (isIOS) {
      setShowIOSModal(true);
    } else {
      await promptInstall();
    }
  };

  return (
    <>
      <Tooltip content="Install app" position="bottom">
        <button
          onClick={handleClick}
          className={`p-2 rounded-lg transition-colors hover:bg-retro-grid/20 ${className}`}
          aria-label="Install RetroStack app"
        >
          <DownloadIcon className="w-5 h-5 text-text-secondary hover:text-retro-cyan transition-colors" />
        </button>
      </Tooltip>

      <IOSInstallModal isOpen={showIOSModal} onClose={() => setShowIOSModal(false)} />
    </>
  );
}
