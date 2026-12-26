/**
 * Root Buttons Components
 *
 * @module components/layout/RootButtons
 */
"use client";

import { ThemeButton, type ThemeButtonProps } from "@/layout/menu/ThemeButton";
import { InstallAppButton } from "@/layout/menu/InstallAppButton";
import { IssueButton } from "@/layout/menu/IssueButton";

export function RootButtons({ themeMenuAlign }: { themeMenuAlign?: ThemeButtonProps["menuAlign"] }) {
  return (
    <>
      <ThemeButton menuAlign={themeMenuAlign} />

      {/* Separator */}
      <div className="w-px h-5 bg-retro-grid/50 mx-1" />

      <InstallAppButton />

      <IssueButton />
    </>
  );
}
