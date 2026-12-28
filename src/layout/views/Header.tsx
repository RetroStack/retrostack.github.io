/**
 * Site Header Component
 *
 * Fixed header with glassmorphism effect on scroll. Contains:
 * - RetroStack logo with neon flicker effect
 * - Desktop navigation (hidden below `lg`)
 * - The on-device assistant's launcher, where it is offered
 * - Theme toggle and bug report link
 * - Hamburger menu trigger (hidden from `lg` up)
 *
 * The navigation and the menu button are both always drawn, and the
 * stylesheet shows one of them. Choosing in script left the page as built,
 * which has no screen to measure, with the desktop navigation alone: a phone
 * had no menu button until the script ran.
 *
 * @module components/layout/Header
 */
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Navigation } from "@/layout/menu/Navigation";
import { MobileMenu, HamburgerButton } from "@/layout/menu/MobileMenu";
import { Container } from "@/core/components/Container";
import { SITE_CONFIG } from "@/core/lib/constants";
import { useIsSmallScreen } from "@/core/hooks/useMediaQuery";
import { RootButtons } from "@/layout/menu/RootButtons";
import { AssistantLauncher } from "@/core/agent/assistant/components/AssistantLauncher";

interface HeaderProps {
  /** Optional tool name to display next to the logo (e.g., "Character ROM Editor") */
  toolName?: string;
  /** Optional shorter tool name for small screens (e.g., "Char ROM Editor") */
  toolNameShort?: string;
}

export function Header({ toolName, toolNameShort }: HeaderProps = {}) {
  const isSmallScreen = useIsSmallScreen();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Use short name on small screens if available, otherwise fall back to full name
  const displayToolName = isSmallScreen && toolNameShort ? toolNameShort : toolName;
  const [scrolled, setScrolled] = useState(false); // Track if page is scrolled for glass effect

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 safe-top safe-x ${
          scrolled ? "glass-dark" : "bg-transparent"
        }`}
        style={{ height: "var(--header-height)" }}
      >
        <Container className="h-full">
          <div className="flex items-center justify-between h-full gap-2">
            {/* Logo and optional tool name */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <Link href="/" className="flex items-center gap-2 sm:gap-3 group flex-shrink-0">
                <div className="relative w-8 h-8 sm:w-10 sm:h-10 overflow-hidden flex-shrink-0">
                  <Image
                    src="/images/logo.png"
                    alt={SITE_CONFIG.name}
                    width={40}
                    height={40}
                    className="object-contain"
                    priority
                  />
                </div>
                <span className="hidden sm:inline font-display text-[10px] sm:text-xs lg:text-sm group-hover:opacity-80 transition-opacity duration-300 neon-pink">
                  {/* RetroStack with selective letter flicker */}
                  <span>R</span>
                  <span>e</span>
                  <span>t</span>
                  <span className="neon-flicker-fast">r</span>
                  <span>o</span>
                  <span className="neon-flicker-slow">S</span>
                  <span>t</span>
                  <span className="neon-flicker-medium">a</span>
                  <span>c</span>
                  <span>k</span>
                </span>
              </Link>

              {/* Tool name - shown when in a tool, truncates if space is limited */}
              {displayToolName && (
                <>
                  <span className="text-retro-grid/50 flex-shrink-0">/</span>
                  {/* Wrapper with negative margin to compensate for glow padding */}
                  <span className="min-w-0 -my-2 -mx-3">
                    {/* Inner span with padding for glow, truncation for overflow */}
                    <span
                      className="block font-display text-xs sm:text-xs lg:text-sm py-2 px-3 overflow-hidden text-ellipsis whitespace-nowrap neon-cyan"
                      title={displayToolName}
                    >
                      {displayToolName}
                    </span>
                  </span>
                </>
              )}
            </div>

            {/* Desktop Navigation: its own `hidden lg:flex` keeps it off a small screen */}
            <Navigation />

            {/* Assistant, Theme toggle, Install App, Bug Report, and Mobile Menu Button */}
            <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
              <AssistantLauncher />
              <RootButtons />

              {/* Its own `lg:hidden` keeps it off a wide screen */}
              <HamburgerButton onClick={() => setMobileMenuOpen(true)} />
            </div>
          </div>
        </Container>
      </header>

      {/* Mobile Menu. Not on a wide screen at all: open, it locks the page's scrolling. */}
      {isSmallScreen && <MobileMenu isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />}
    </>
  );
}
