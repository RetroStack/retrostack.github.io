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
import { Header } from "@/layout/views/Header";
import { Footer } from "@/layout/views/Footer";
import { Container } from "@/core/components/Container";
import { NeonText } from "@/core/components/NeonText";
import { ImportStepIndicator } from "@/core/components/wizard/ImportStepIndicator";
import { ChevronLeftIcon } from "@/core/components/icons/NavigationIcons";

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
  /** The back link's hover colour: pink where it leads to the Binary ROM Editor */
  backAccent?: "cyan" | "pink";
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
  backAccent = "cyan",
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
              className={`text-xs text-gray-400 ${backAccent === "pink" ? "hover:text-retro-pink" : "hover:text-retro-cyan"} transition-colors mb-2 inline-flex items-center gap-1`}
            >
              <ChevronLeftIcon className="w-3 h-3" />
              {backText}
            </Link>
            <h1 className="text-2xl sm:text-3xl font-display">
              <NeonText color="amber">{title}</NeonText>
            </h1>
            {subtitle && <p className="text-sm text-gray-400 mt-2">{subtitle}</p>}
          </div>

          {/* Step indicator */}
          <ImportStepIndicator currentStep={currentStep} totalSteps={effectiveTotalSteps} labels={stepLabels} />

          {/* Step content */}
          <div className={`${maxContentWidth} mx-auto`}>{children}</div>
        </Container>
      </main>

      <Footer />
    </div>
  );
}
