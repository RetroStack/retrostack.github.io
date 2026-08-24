"use client";

import type { MouseEvent } from "react";

/**
 * "Skip to main content" - the first focusable element on every route, so
 * keyboard users bypass the header's logo, navigation and controls
 * (WCAG 2.4.1). Targets #main-content, which the shared layouts set, and
 * falls back to the page's first <main> for routes that compose their own.
 */
export function SkipLink() {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const target =
      document.getElementById("main-content") ?? document.querySelector<HTMLElement>("main");
    if (!target) return;
    event.preventDefault();
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus();
    target.scrollIntoView();
  };

  return (
    <a href="#main-content" className="skip-link" onClick={handleClick}>
      Skip to main content
    </a>
  );
}
