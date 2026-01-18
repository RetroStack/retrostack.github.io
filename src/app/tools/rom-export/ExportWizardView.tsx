"use client";

import { useCallback } from "react";
import Link from "next/link";
import { WizardLayout } from "@/components/ui/wizard/WizardLayout";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";
import { useExportWizard } from "@/hooks/character-editor/useExportWizard";
import { RomSelectionStep } from "./steps/RomSelectionStep";
import { FormatSelectionStep } from "./steps/FormatSelectionStep";
import { FormatOptionsStep } from "./steps/FormatOptionsStep";
import { PreviewDownloadStep } from "./steps/PreviewDownloadStep";
import { ExportPreviewSidebar } from "./components/ExportPreviewSidebar";
import { MobilePreviewDrawer } from "./components/MobilePreviewDrawer";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons/NavigationIcons";

/**
 * Export Wizard main view component
 *
 * A 4-step wizard for exporting character sets in various formats:
 * 1. Select ROMs - Choose and order character sets
 * 2. Choose Format - Select export format (Binary, Code, PNG, etc.)
 * 3. Configure Options - Format-specific settings
 * 4. Preview & Download - Review and export
 */
export function ExportWizardView() {
  const wizard = useExportWizard({
    onExportComplete: () => {
      // Could navigate away or show success state
    },
  });

  const {
    loading,
    error,
    currentStep,
    stepLabels,
    goNext,
    goBack,
    goToStep,
    canGoNext,
    canGoBack,
    roms,
  } = wizard;

  // Handle step click for navigation
  const handleStepClick = useCallback((step: number) => {
    if (step >= 1 && step <= 4) {
      goToStep(step as 1 | 2 | 3 | 4);
    }
  }, [goToStep]);

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-retro-dark">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-gray-400">Loading character sets...</span>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen flex flex-col safe-top">
        <Header />
        <main className="flex-1 flex items-center justify-center bg-retro-dark">
          <div className="flex flex-col items-center gap-4 text-center">
            <svg className="w-16 h-16 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <h2 className="text-lg font-medium text-red-400">{error}</h2>
            <Link
              href="/tools/character-rom-editor"
              className="text-sm text-retro-cyan hover:text-retro-pink transition-colors"
            >
              Back to Character Editor
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Get step title
  const getStepTitle = () => {
    switch (currentStep) {
      case 1:
        return "Select Character Sets";
      case 2:
        return "Choose Export Format";
      case 3:
        return "Configure Options";
      case 4:
        return "Preview & Download";
      default:
        return "Export Wizard";
    }
  };

  // Get step subtitle
  const getStepSubtitle = () => {
    switch (currentStep) {
      case 1:
        return roms.length === 0
          ? "Add character sets from your library to export"
          : `${roms.length} character set${roms.length !== 1 ? "s" : ""} selected`;
      case 2:
        return "Select the format for your export";
      case 3:
        return "Configure format-specific options";
      case 4:
        return "Review and download your export";
      default:
        return "";
    }
  };

  // Show sidebar on steps 3 and 4
  const showSidebar = currentStep >= 3 && roms.length > 0;

  // Render step content
  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return <RomSelectionStep wizard={wizard} />;
      case 2:
        return <FormatSelectionStep wizard={wizard} />;
      case 3:
        return <FormatOptionsStep wizard={wizard} />;
      case 4:
        return <PreviewDownloadStep wizard={wizard} />;
      default:
        return null;
    }
  };

  // Render navigation buttons
  const renderNavigation = () => (
    <div className="mt-8 flex justify-between items-center">
      <Button
        variant="ghost"
        onClick={goBack}
        disabled={!canGoBack}
        className={!canGoBack ? "invisible" : ""}
      >
        <ChevronLeftIcon className="w-4 h-4 mr-1" />
        Back
      </Button>

      {currentStep < 4 ? (
        <Button
          variant="cyan"
          onClick={goNext}
          disabled={!canGoNext}
        >
          Next
          <ChevronRightIcon className="w-4 h-4 ml-1" />
        </Button>
      ) : (
        <Button
          variant="pink"
          onClick={wizard.executeExport}
          disabled={wizard.exporting || !wizard.filename}
        >
          {wizard.exporting ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
              Exporting...
            </>
          ) : (
            <>
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              Download
            </>
          )}
        </Button>
      )}
    </div>
  );

  return (
    <WizardLayout
      title={getStepTitle()}
      titleColor="amber"
      currentStep={currentStep}
      stepLabels={stepLabels}
      backUrl="/tools/character-rom-editor"
      backText="Back to Character Editor"
      subtitle={getStepSubtitle()}
      stepAccentColor="cyan"
      clickableSteps
      onStepClick={handleStepClick}
      sidebar={showSidebar ? <ExportPreviewSidebar wizard={wizard} /> : undefined}
      mobileDrawerContent={showSidebar ? <MobilePreviewDrawer wizard={wizard} /> : undefined}
      showSidebar={showSidebar}
      sidebarPosition="right"
    >
      {renderStepContent()}
      {renderNavigation()}
    </WizardLayout>
  );
}
