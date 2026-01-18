/**
 * Generic Wizard Layout Component
 *
 * Common layout wrapper for multi-step wizards.
 * Provides consistent header, footer, step indicator, and navigation.
 * Supports optional sidebar for persistent preview content.
 *
 * @module components/ui/wizard/WizardLayout
 */

import { ReactNode } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Container } from "@/components/ui/Container";
import { NeonText } from "@/components/effects/NeonText";
import { PullUpDrawer } from "@/components/ui/PullUpDrawer";
import { StepIndicator, StepIndicatorProps } from "./StepIndicator";
import { ChevronLeftIcon } from "@/components/ui/icons/NavigationIcons";

export interface WizardLayoutProps {
  /** Page title */
  title: string;
  /** Title color for NeonText */
  titleColor?: "pink" | "cyan" | "amber" | "violet";
  /** Current wizard step (1-based) */
  currentStep: number;
  /** Total number of steps */
  totalSteps?: number;
  /** Labels for each step */
  stepLabels: string[];
  /** URL for the back link */
  backUrl: string;
  /** Text for the back link */
  backText?: string;
  /** Optional subtitle */
  subtitle?: string;
  /** Main content */
  children: ReactNode;
  /** Container size */
  containerSize?: "narrow" | "default" | "wide" | "full";
  /** Maximum width for main content (when no sidebar) */
  maxContentWidth?: string;
  /** Optional sidebar content (for persistent preview) */
  sidebar?: ReactNode;
  /** Sidebar position */
  sidebarPosition?: "left" | "right";
  /** Whether sidebar is visible (useful for conditional display per step) */
  showSidebar?: boolean;
  /** Step indicator accent color */
  stepAccentColor?: StepIndicatorProps["accentColor"];
  /** Whether steps are clickable */
  clickableSteps?: boolean;
  /** Callback when step is clicked (if clickable) */
  onStepClick?: (step: number) => void;
  /** Whether to allow clicking future steps */
  allowFutureSteps?: boolean;
  /** Label for mobile pull-up drawer */
  mobileDrawerLabel?: string;
  /** Label color for mobile pull-up drawer */
  mobileDrawerLabelColor?: "default" | "amber" | "cyan" | "pink";
  /** Content for mobile drawer (defaults to sidebar if not provided) */
  mobileDrawerContent?: ReactNode;
}

/**
 * Layout wrapper for multi-step wizard pages.
 *
 * @example Basic wizard without sidebar
 * ```tsx
 * <WizardLayout
 *   title="Export Wizard"
 *   titleColor="amber"
 *   currentStep={step}
 *   stepLabels={["Select", "Configure", "Preview", "Export"]}
 *   backUrl="/tools/character-rom-editor"
 * >
 *   <StepContent />
 * </WizardLayout>
 * ```
 *
 * @example With preview sidebar
 * ```tsx
 * <WizardLayout
 *   title="Export Wizard"
 *   currentStep={step}
 *   stepLabels={["Select", "Configure", "Preview", "Export"]}
 *   backUrl="/tools/character-rom-editor"
 *   sidebar={<PreviewPanel />}
 *   showSidebar={step >= 3}
 * >
 *   <StepContent />
 * </WizardLayout>
 * ```
 */
export function WizardLayout({
  title,
  titleColor = "amber",
  currentStep,
  totalSteps,
  stepLabels,
  backUrl,
  backText = "Back",
  subtitle,
  children,
  containerSize = "default",
  maxContentWidth = "max-w-2xl",
  sidebar,
  sidebarPosition = "right",
  showSidebar = true,
  stepAccentColor = "cyan",
  clickableSteps = false,
  onStepClick,
  allowFutureSteps = false,
  mobileDrawerLabel = "Preview",
  mobileDrawerLabelColor = "default",
  mobileDrawerContent,
}: WizardLayoutProps) {
  const effectiveTotalSteps = totalSteps ?? stepLabels.length;
  const hasSidebar = sidebar && showSidebar;

  return (
    <div className="min-h-screen flex flex-col safe-top">
      <Header />

      <main className={`flex-1 bg-retro-dark pt-24 pb-12 ${hasSidebar ? "pb-20 lg:pb-12" : ""}`}>
        <Container size={hasSidebar ? "wide" : containerSize}>
          {/* Page header */}
          <div className="mb-6">
            <Link
              href={backUrl}
              className="text-xs text-gray-500 hover:text-retro-cyan transition-colors mb-2 inline-flex items-center gap-1"
            >
              <ChevronLeftIcon className="w-3 h-3" />
              {backText}
            </Link>
            <h1 className="text-2xl sm:text-3xl font-display">
              <NeonText color={titleColor}>{title}</NeonText>
            </h1>
            {subtitle && (
              <p className="text-sm text-gray-400 mt-2">{subtitle}</p>
            )}
          </div>

          {/* Step indicator */}
          <StepIndicator
            currentStep={currentStep}
            totalSteps={effectiveTotalSteps}
            labels={stepLabels}
            accentColor={stepAccentColor}
            clickable={clickableSteps}
            onStepClick={onStepClick}
            allowFutureSteps={allowFutureSteps}
          />

          {/* Content area with optional sidebar */}
          {hasSidebar ? (
            <div
              className={`flex gap-6 w-fit mx-auto ${sidebarPosition === "left" ? "flex-row-reverse" : ""}`}
            >
              {/* Main content - constrained width */}
              <div className={`${maxContentWidth}`}>{children}</div>

              {/* Sidebar */}
              <div className="w-80 flex-shrink-0 hidden lg:block">{sidebar}</div>
            </div>
          ) : (
            <div className={`${maxContentWidth} mx-auto`}>{children}</div>
          )}
        </Container>
      </main>

      <Footer />

      {/* Mobile pull-up drawer for sidebar content */}
      {hasSidebar && (
        <PullUpDrawer label={mobileDrawerLabel} labelColor={mobileDrawerLabelColor} visible={showSidebar}>
          {mobileDrawerContent ?? sidebar}
        </PullUpDrawer>
      )}
    </div>
  );
}

WizardLayout.displayName = "WizardLayout";
