/**
 * Bug reports
 *
 * One address for "report a bug": the project's bug report form, with what
 * the site already knows filled in. A report then says which tool, which page
 * and which build it is about without the reporter having to find out.
 *
 * The form is `.github/ISSUE_TEMPLATE/bug-report.yml`, and GitHub fills a
 * field from the query parameter named after the field's `id`. Its "Affected
 * Tool" field is a dropdown, which takes a value only if it is one of its
 * options to the letter: the options are the navigation's tool labels, and a
 * test holds the two together.
 *
 * @module core/lib/support/issueUrl
 */
import { NAV_ITEMS, SITE_CONFIG } from "@/core/lib/constants";

/** The build this bundle came from: a short commit id, or "dev" where none was given. */
export const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

/** The form's option for a page that belongs to no tool. */
export const SITE_OPTION = "Website/Navigation";

/** The tools a report can name: the navigation's, by label. */
export function reportableTools(): { label: string; href: string }[] {
  return NAV_ITEMS.find((item) => item.href === "/tools")?.children ?? [];
}

/**
 * The form's option for a page: the tool whose route holds it, or the site
 * itself. The longest route wins, so the Device Showcase under the Logic
 * Simulator's route is itself.
 */
export function reportToolFor(pathname: string): string {
  const holding = reportableTools()
    .filter((tool) => pathname === tool.href || pathname.startsWith(`${tool.href}/`))
    .sort((a, b) => b.href.length - a.href.length);
  return holding[0]?.label ?? SITE_OPTION;
}

export interface BugReportDetails {
  /** One of the form's "Affected Tool" options: see `reportToolFor`. */
  tool?: string;
  /** The page's address. */
  url?: string;
  browser?: string;
  build?: string;
}

/** The bug report form's address, with the given fields filled in. */
export function bugReportUrl(details: BugReportDetails = {}): string {
  const params = new URLSearchParams({ template: "bug-report.yml" });
  for (const field of ["tool", "url", "browser", "build"] as const) {
    const value = details[field];
    if (value) params.set(field, value);
  }
  return `${SITE_CONFIG.repository}/issues/new?${params.toString()}`;
}
