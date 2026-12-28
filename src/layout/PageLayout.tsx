/**
 * Standard Page Layout Component
 *
 * Layout wrapper for standard scrollable pages (library, hub, form pages).
 * Provides consistent structure with header, page title section, main content area,
 * and optional footer.
 *
 * Use Cases:
 * - Library/listing pages
 * - Hub pages (e.g., import method selection)
 * - Form pages (e.g., add new item)
 *
 * For full-height tool interfaces that shouldn't scroll, use ToolLayout instead.
 *
 * @module components/layout/PageLayout
 */
"use client";

import Link from "next/link";
import { Header } from "@/layout/views/Header";
import { Footer } from "@/layout/views/Footer";
import { Container } from "@/core/components/Container";
import { NeonText } from "@/core/components/NeonText";
import { ChevronLeftIcon } from "@/core/components/icons/NavigationIcons";

interface PageLayoutProps {
  /** Page title */
  title: string;
  /** Title color for NeonText (follows hierarchy: pink=root, cyan=tool, amber=sub-page, violet=deep sub-page) */
  titleColor?: "pink" | "cyan" | "amber" | "violet";
  /** Optional description below title */
  description?: string;
  /** Back link URL */
  backUrl: string;
  /** Back link text */
  backText?: string;
  /** Action buttons in header (right side on desktop, below title on mobile) */
  headerActions?: React.ReactNode;
  /** Main page content */
  children: React.ReactNode;
  /** Container size */
  containerSize?: "narrow" | "default" | "wide" | "full";
  /** Show footer (default: true) */
  showFooter?: boolean;
  /** Additional className for main element */
  className?: string;
}

/**
 * Standard page layout with consistent header pattern
 *
 * @example
 * ```tsx
 * <PageLayout
 *   title="Character ROM Editor"
 *   titleColor="cyan"
 *   description="Design and edit character sets"
 *   backUrl="/tools"
 *   backText="Back to Tools"
 *   headerActions={<Button>Add</Button>}
 * >
 *   {page content}
 * </PageLayout>
 * ```
 */
export function PageLayout({
  title,
  titleColor = "cyan",
  description,
  backUrl,
  backText = "Back",
  headerActions,
  children,
  containerSize = "default",
  showFooter = true,
  className = "",
}: PageLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col safe-top">
      {/* Off the printed page, and no box of its own on the screen. */}
      <div className="contents print:hidden">
        <Header />
      </div>

      <main id="main-content" className={`flex-1 bg-retro-dark pt-24 pb-12 ${className}`}>
        <Container size={containerSize}>
          {/* Page header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <Link
                href={backUrl}
                className="text-xs text-gray-400 hover:text-retro-cyan transition-colors mb-2 inline-flex items-center gap-1"
              >
                <ChevronLeftIcon className="w-3 h-3" />
                {backText}
              </Link>
              <h1 className="text-2xl sm:text-3xl font-display">
                <NeonText color={titleColor}>{title}</NeonText>
              </h1>
              {description && <p className="text-sm text-gray-400 mt-2">{description}</p>}
            </div>

            {headerActions && <div className="flex gap-2">{headerActions}</div>}
          </div>

          {/* Main content */}
          {children}
        </Container>
      </main>

      {showFooter && (
        <div className="contents print:hidden">
          <Footer />
        </div>
      )}
    </div>
  );
}

PageLayout.displayName = "PageLayout";
