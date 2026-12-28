/**
 * Placeholder Page Component
 *
 * A reusable "coming soon" page template for features not yet implemented.
 * Displays:
 * - Optional icon
 * - Page title with NeonText styling
 * - Description text
 * - Optional list of enabled sub-page links, flat or grouped into headed
 *   sections (pass `groupOrder` plus sub-pages carrying a `group`)
 * - Animated "Coming Soon" badge (when no sub-pages)
 * - Back navigation link
 *
 * Use this component to create placeholder pages for planned features
 * that maintain consistent styling with the rest of the site.
 *
 * @module layout/PlaceholderPage
 *
 * @example
 * ```tsx
 * <PlaceholderPage
 *   title="Binary ROM Editor"
 *   description="Edit and analyze binary ROM files."
 *   backLink="/tools"
 *   backLabel="Back to Tools"
 * />
 * ```
 */
import Link from "next/link";
import { Header } from "@/layout/views/Header";
import { Footer } from "@/layout/views/Footer";
import { Container } from "@/core/components/Container";
import { NeonText } from "@/core/components/NeonText";
import type { ToolGroup } from "@/core/lib/constants";
import { groupNavChildren } from "@/core/lib/navGroups";

interface SubPageLink {
  label: string;
  href: string;
  description: string;
  /** Optional grouping key; pair with `groupOrder` to render headed sections. */
  group?: ToolGroup;
}

interface PlaceholderPageProps {
  title: string;
  description: string;
  backLink: string;
  backLabel: string;
  /** The title's color: pink for a root page (the default), amber for a page under one. */
  titleColor?: "pink" | "cyan" | "amber" | "violet";
  icon?: React.ReactNode;
  subPages?: SubPageLink[];
  /**
   * Group ids in display order. Supplying this - and sub-pages that carry a
   * `group` - swaps the single flat grid for one headed section per group.
   * A dozen undifferentiated cards gave a reader no way in. A sub-page with no
   * group, or one this order does not list, follows the groups under no
   * heading: it is never dropped.
   */
  groupOrder?: readonly ToolGroup[];
  /** Display label per group id. */
  groupLabels?: Partial<Record<ToolGroup, string>>;
}

export function PlaceholderPage({
  title,
  description,
  backLink,
  backLabel,
  titleColor = "pink",
  icon,
  subPages,
  groupOrder,
  groupLabels,
}: PlaceholderPageProps) {
  const hasSubPages = subPages && subPages.length > 0;

  // Only the grouped branch is new: the flat branch below is left exactly as it
  // was, so every other caller - all of them under full-page visual
  // baselines - renders byte-identically.
  const groups =
    hasSubPages && groupOrder && subPages.some((page) => page.group !== undefined)
      ? groupNavChildren(subPages, groupOrder)
      : null;

  const renderCard = (page: SubPageLink) => (
    <Link key={page.href} href={page.href} className="card-retro p-4 sm:p-6 hover-glow-cyan group block text-left">
      <h3 className="font-ui text-base sm:text-lg text-white mb-2 group-hover:text-retro-cyan transition-colors duration-300">
        {page.label}
      </h3>
      <p className="text-gray-400 text-xs sm:text-sm">{page.description}</p>
    </Link>
  );

  return (
    <>
      <Header />
      <main className="min-h-screen pt-24 pb-20">
        <Container className="flex flex-col items-center justify-center min-h-[60vh] text-center">
          {/* Icon */}
          {icon && <div className="text-retro-violet mb-8">{icon}</div>}

          {/* Title */}
          <NeonText as="h1" color={titleColor} className="font-display text-xl sm:text-2xl md:text-3xl mb-4">
            {title}
          </NeonText>

          {/* Description */}
          <p className="text-gray-400 max-w-lg mb-8">{description}</p>

          {/* Grouped sections, flat sub-page grid, or Coming Soon Badge */}
          {groups ? (
            <div className="w-full max-w-5xl mb-12 space-y-10 sm:space-y-12">
              {groups.map((section) => (
                <section key={section.group ?? "ungrouped"} className="text-left">
                  {section.group !== null && (
                    <h2 className="font-ui text-xs sm:text-sm uppercase tracking-wider text-retro-cyan mb-3 sm:mb-4">
                      {groupLabels?.[section.group] ?? section.group}
                    </h2>
                  )}
                  {/* Fixed columns rather than auto-fit: auto-fit collapses the
                      empty tracks, which would blow a one-member group up into a
                      single full-bleed card next to normal ones. */}
                  <div className="grid gap-4 sm:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                    {section.items.map(renderCard)}
                  </div>
                </section>
              ))}
            </div>
          ) : hasSubPages ? (
            <div
              className="grid gap-4 sm:gap-6 w-full max-w-2xl mb-12"
              style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(250px, 100%), 1fr))" }}
            >
              {subPages.map(renderCard)}
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-retro-violet/50 bg-retro-purple/20 mb-12">
              <span className="w-2 h-2 rounded-full bg-retro-cyan animate-pulse" />
              <span className="text-retro-cyan text-sm font-ui uppercase tracking-wider">Coming Soon</span>
            </div>
          )}

          {/* Back Link */}
          <Link
            href={backLink}
            className="text-retro-cyan hover:text-retro-pink transition-colors font-ui text-sm uppercase tracking-wider inline-flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            {backLabel}
          </Link>
        </Container>
      </main>
      <Footer />
    </>
  );
}
