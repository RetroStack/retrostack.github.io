"use client";

import { formatCount } from "@/core/lib/utils/formatting";
import { useCallback } from "react";
import Link from "next/link";
import { WizardLayout } from "@/layout/WizardLayout";
import { Header } from "@/layout/views/Header";
import { Footer } from "@/layout/views/Footer";
import { Button } from "@/core/components/Button";
import { useExportWizard } from "@/tools/character-editor/hooks/useExportWizard";
import { RomSelectionStep } from "@/tools/character-editor/views/rom-export/steps/RomSelectionStep";
import { FormatSelectionStep } from "@/tools/character-editor/views/rom-export/steps/FormatSelectionStep";
import { FormatOptionsStep } from "@/tools/character-editor/views/rom-export/steps/FormatOptionsStep";
import { PreviewDownloadStep } from "@/tools/character-editor/views/rom-export/steps/PreviewDownloadStep";
import { ExportPreviewSidebar } from "@/tools/character-editor/views/rom-export/components/ExportPreviewSidebar";
import { MobilePreviewDrawer } from "@/tools/character-editor/views/rom-export/components/MobilePreviewDrawer";
import { ChevronLeftIcon, ChevronRightIcon } from "@/core/components/icons/NavigationIcons";
import { useRomExportAgentTools } from "./useRomExportAgentTools";
import { ExportIcon } from "@/core/components/icons/FileIcons";
import { ErrorIcon } from "@/core/components/icons/StatusIcons";
import { formatWords } from "@/tools/character-editor/lib/export/wizardTypes";

/**
 * Export Wizard main view component
 *
 * A 4-step wizard for exporting ROMs in various formats:
 * 1. Select ROMs - Choose and order ROMs
 * 2. Choose Format - Select export format (Binary, Code, PNG, etc.)
 * 3. Configure Options - Format-specific settings
 * 4. Preview & Download - Review and export
 */
export function Page() {
  const wizard = useExportWizard();

  useRomExportAgentTools(wizard);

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
    backNavigation,
    exportFormat,
  } = wizard;

  // Handle step click for navigation
  const handleStepClick = useCallback(
    (step: number) => {
      if (step >= 1 && step <= 4) {
        goToStep(step as 1 | 2 | 3 | 4);
      }
    },
    [goToStep],
  );

  // Loading state
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-retro-dark">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-2 border-retro-cyan border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-gray-400">Loading ROMs...</span>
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
            <ErrorIcon className="w-16 h-16 text-red-400" />
            <h2 className="text-lg font-medium text-red-400">{error}</h2>
            {/* Back to the tool the wizard was opened from, as its own Back link goes. */}
            <Link href={backNavigation.url} className="text-sm text-retro-cyan hover:text-retro-pink transition-colors">
              {backNavigation.text}
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Tool title (static - step context comes from the step indicator)
  const toolTitle = "ROM Export";

  // Get step subtitle (shows current state, not instructions)
  const getStepSubtitle = () => {
    const romCount = `${formatCount(roms.length, "ROM")} selected`;
    switch (currentStep) {
      case 1:
        return roms.length === 0 ? "No ROMs selected" : romCount;
      case 2:
        return romCount;
      case 3:
        return `${romCount} · ${formatWords(exportFormat)}`;
      case 4:
        return `${romCount} · ${formatWords(exportFormat)}`;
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
      <Button variant="ghost" onClick={goBack} disabled={!canGoBack} className={!canGoBack ? "invisible" : ""}>
        <ChevronLeftIcon className="w-4 h-4 mr-1" />
        Back
      </Button>

      {currentStep < 4 ? (
        <Button variant="cyan" onClick={goNext} disabled={!canGoNext}>
          Next
          <ChevronRightIcon className="w-4 h-4 ml-1" />
        </Button>
      ) : (
        <Button variant="pink" onClick={wizard.executeExport} disabled={wizard.exporting || !wizard.filename}>
          {wizard.exporting ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
              Exporting...
            </>
          ) : (
            <>
              <ExportIcon strokeWidth={2} className="w-4 h-4 mr-2" />
              Download
            </>
          )}
        </Button>
      )}
    </div>
  );

  return (
    <WizardLayout
      title={toolTitle}
      titleColor="cyan"
      currentStep={currentStep}
      stepLabels={stepLabels}
      backUrl={backNavigation.url}
      backText={backNavigation.text}
      subtitle={getStepSubtitle()}
      stepAccentColor="cyan"
      clickableSteps
      onStepClick={handleStepClick}
      sidebar={showSidebar ? <ExportPreviewSidebar wizard={wizard} /> : undefined}
      mobileDrawerContent={showSidebar ? <MobilePreviewDrawer wizard={wizard} /> : undefined}
      mobileDrawerLabelColor="amber"
      showSidebar={showSidebar}
      sidebarPosition="right"
    >
      {renderStepContent()}
      {renderNavigation()}
    </WizardLayout>
  );
}
