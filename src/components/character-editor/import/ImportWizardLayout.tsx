/**
 * Import Wizard Layout Component
 *
 * Common layout wrapper for character set import wizards.
 * Provides consistent header, footer, step indicator, and navigation.
 *
 * @module components/character-editor/import/ImportWizardLayout
 */

import { ReactNode } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Container } from "@/components/ui/Container";
import { NeonText } from "@/components/effects/NeonText";
import { ImportStepIndicator } from "./ImportStepIndicator";
import { ChevronLeftIcon } from "@/components/ui/icons/NavigationIcons";

export interface ImportWizardLayoutProps {
  /** Page title */
  title: string;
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
  /** Child content */
  children: ReactNode;
  /** Container size */
  containerSize?: "narrow" | "default" | "wide" | "full";
  /** Maximum width for content */
  maxContentWidth?: string;
}

/**
 * Layout wrapper for import wizard pages.
 *
 * @example
 * ```tsx
 * <ImportWizardLayout
 *   title="Import Binary ROM"
 *   currentStep={step}
 *   stepLabels={["Upload", "Metadata", "Configure"]}
 *   backUrl={importHubUrl}
 * >
 *   {step === 1 && <Step1Content />}
 *   {step === 2 && <Step2Content />}
 *   {step === 3 && <Step3Content />}
 * </ImportWizardLayout>
 * ```
 */
export function ImportWizardLayout({
  title,
  currentStep,
  totalSteps,
  stepLabels,
  backUrl,
  backText = "Back to Import",
  subtitle,
  children,
  containerSize = "default",
  maxContentWidth = "max-w-2xl",
}: ImportWizardLayoutProps) {
  const effectiveTotalSteps = totalSteps ?? stepLabels.length;

  return (
    <div className="min-h-screen flex flex-col safe-top">
      <Header />

      <main className="flex-1 bg-retro-dark pt-24 pb-12">
        <Container size={containerSize}>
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
              <NeonText color="amber">{title}</NeonText>
            </h1>
            {subtitle && (
              <p className="text-sm text-gray-400 mt-2">{subtitle}</p>
            )}
          </div>

          {/* Step indicator */}
          <ImportStepIndicator
            currentStep={currentStep}
            totalSteps={effectiveTotalSteps}
            labels={stepLabels}
          />

          {/* Step content */}
          <div className={`${maxContentWidth} mx-auto`}>{children}</div>
        </Container>
      </main>

      <Footer />
    </div>
  );
}
