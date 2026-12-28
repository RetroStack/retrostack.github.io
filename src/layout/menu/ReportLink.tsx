"use client";

import type { ReactNode } from "react";
import { useBugReportHref } from "@/layout/menu/hooks/useBugReportHref";
import { NewTabLink } from "@/core/components/NewTabLink";

/**
 * A link in a page's text to the bug report form, filled in for that page as
 * the header's bug button fills it in.
 */
export function ReportLink({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <NewTabLink href={useBugReportHref()} className={className}>
      {children}
    </NewTabLink>
  );
}
