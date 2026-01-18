/**
 * Root Buttons Components
 *
 * @module components/layout/RootButtons
 */
"use client";

import { ThemeButton } from "@/components/layout/menu/ThemeButton";
import { InstallAppButton } from "@/components/layout/menu/InstallAppButton";
import { IssueButton } from "@/components/layout/menu/IssueButton";

export function RootButtons() {
  return (
    <>
      <ThemeButton />

      {/* Separator */}
      <div className="w-px h-5 bg-retro-grid/50 mx-1" />

      <InstallAppButton />

      <IssueButton />
    </>
  );
}
