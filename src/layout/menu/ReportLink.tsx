"use client";

import type { ReactNode } from "react";
import { useBugReportHref } from "@/layout/menu/hooks/useBugReportHref";

/**
 * A link in a page's text to the bug report form, filled in for that page as
 * the header's bug button fills it in.
 */
export function ReportLink({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <a href={useBugReportHref()} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}
