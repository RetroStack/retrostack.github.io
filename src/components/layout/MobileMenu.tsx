/**
 * Mobile Menu Components
 *
 * Full-screen slide-in menu for mobile/small tablet viewports.
 * Triggered by HamburgerButton in the header.
 *
 * Features:
 * - Accordion-style expandable sections
 * - Body scroll lock when open
 * - Escape key to close
 * - Theme toggle in header
 * - Social links in footer
 *
 * @module components/layout/MobileMenu
 */
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { NAV_ITEMS, SOCIAL_LINKS } from "@/lib/constants";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { InstallAppButton } from "@/components/ui/InstallAppButton";
import { CloseIcon } from "@/components/ui/icons/ActionIcons";

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MobileMenu({ isOpen, onClose }: MobileMenuProps) {
  const [expandedItem, setExpandedItem] = useState<string | null>(null);

  // Prevent body scroll when menu is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-retro-dark/80 backdrop-blur-sm z-40 lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Menu Panel - adaptive width based on viewport */}
      <div
        className="fixed top-0 right-0 h-full z-50 lg:hidden overflow-y-auto
          w-[85vw] max-w-[320px] sm:w-80 sm:max-w-[380px]
          bg-retro-navy safe-top safe-right safe-bottom
          shadow-xl shadow-retro-purple/30"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
      >
        {/* Close button, theme toggle, install app, and bug report */}
        <div className="p-3 sm:p-4 border-b border-retro-grid flex justify-between items-center">
          <div className="flex items-center gap-1">
            <ThemeToggle />
            {/* Separator */}
            <div className="w-px h-5 bg-retro-grid/50 mx-1" />
            <InstallAppButton />
            <a
              href="https://github.com/RetroStack/retrostack.github.io/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="touch-target flex items-center justify-center p-2 rounded-lg transition-colors hover:bg-retro-grid/20"
              aria-label="Report a bug"
            >
              <svg
                className="w-5 h-5 text-text-secondary hover:text-retro-pink transition-colors"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8c-2.21 0-4 1.79-4 4v4c0 2.21 1.79 4 4 4s4-1.79 4-4v-4c0-2.21-1.79-4-4-4z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8V6m0 0c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-6 6H4m2 4H4m16-4h-2m2 4h-2M7 10l-2-2m12 2l2-2M7 18l-2 2m12-2l2 2"
                />
              </svg>
            </a>
          </div>
          <button
            onClick={onClose}
            className="touch-target flex items-center justify-center text-retro-pink hover:text-retro-cyan transition-colors rounded-md hover:bg-retro-purple/30"
            aria-label="Close menu"
          >
            <CloseIcon className="w-6 h-6" />
          </button>
        </div>

        <nav className="p-3 sm:p-4" aria-label="Main navigation">
          {NAV_ITEMS.filter((item) => item.enabled).map((item) => {
            // Filter children to only show enabled ones
            const enabledChildren = item.children?.filter((child) => child.enabled);
            const hasEnabledChildren = enabledChildren && enabledChildren.length > 0;

            return (
              <div key={item.label} className="border-b border-retro-grid/50">
                {hasEnabledChildren ? (
                  <>
                    <button
                      onClick={() => setExpandedItem(expandedItem === item.label ? null : item.label)}
                      className="w-full flex items-center justify-between touch-target font-ui text-sm uppercase tracking-wider text-gray-300 hover:text-retro-cyan transition-colors"
                      aria-expanded={expandedItem === item.label}
                    >
                      {item.label}
                      <span
                        className={`text-retro-cyan transition-transform duration-200 ${
                          expandedItem === item.label ? "rotate-180" : ""
                        }`}
                      >
                        ▼
                      </span>
                    </button>

                    {expandedItem === item.label && (
                      <div className="pb-3 pl-4 space-y-1">
                        {enabledChildren.map((child) => (
                          <Link
                            key={child.href}
                            href={child.href}
                            onClick={onClose}
                            className="block touch-target flex items-center text-sm text-gray-400 hover:text-retro-cyan transition-colors"
                          >
                            {child.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className="block touch-target flex items-center font-ui text-sm uppercase tracking-wider text-gray-300 hover:text-retro-cyan transition-colors"
                  >
                    {item.label}
                  </Link>
                )}
              </div>
            );
          })}
        </nav>

        {/* Social Links */}
        <div className="p-3 sm:p-4 mt-4 border-t border-retro-grid/30">
          <div className="flex gap-2">
            <a
              href={SOCIAL_LINKS.github}
              target="_blank"
              rel="noopener noreferrer"
              className="touch-target flex items-center justify-center text-gray-400 hover:text-retro-cyan transition-colors rounded-md hover:bg-retro-purple/30"
              aria-label="GitHub"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
              </svg>
            </a>
            <a
              href={SOCIAL_LINKS.patreon}
              target="_blank"
              rel="noopener noreferrer"
              className="touch-target flex items-center justify-center text-gray-400 hover:text-retro-pink transition-colors rounded-md hover:bg-retro-purple/30"
              aria-label="Support on Patreon"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M15.386.524c-4.764 0-8.64 3.876-8.64 8.64 0 4.75 3.876 8.613 8.64 8.613 4.75 0 8.614-3.864 8.614-8.613C24 4.4 20.136.524 15.386.524M.003 23.537h4.22V.524H.003" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </>
  );
}

interface HamburgerButtonProps {
  onClick: () => void;
}

export function HamburgerButton({ onClick }: HamburgerButtonProps) {
  return (
    <button
      onClick={onClick}
      className="lg:hidden touch-target flex items-center justify-center text-gray-300 hover:text-retro-cyan transition-colors rounded-md hover:bg-retro-purple/30"
      aria-label="Open menu"
      aria-haspopup="dialog"
    >
      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
  );
}
