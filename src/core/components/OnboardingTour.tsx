"use client";

import { useCallback, useId, useRef } from "react";
import { Button } from "@/core/components/Button";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";
import { OnboardingStep } from "@/core/hooks/useOnboarding";
import {
  MonitorIcon,
  LibraryIcon,
  NavigationIcon,
  LayersIcon,
  TransformIcon,
  GridSelectIcon,
  ExportDocIcon,
} from "@/core/components/icons/OnboardingIcons";
import { LightbulbIcon } from "@/core/components/icons/ActionIcons";
import { MetadataIcon } from "@/core/components/icons/EditorIcons";
import { TrayDownloadIcon, UploadIcon } from "@/core/components/icons/FileIcons";
import { CheckmarkStrokeIcon } from "@/core/components/icons/StatusIcons";

export interface OnboardingTourProps {
  /** Whether the tour is active */
  isActive: boolean;
  /** Current step data */
  currentStep: OnboardingStep | null;
  /** Current step index (0-based) */
  stepIndex: number;
  /** Total number of steps */
  totalSteps: number;
  /** Whether this is the first step */
  isFirstStep: boolean;
  /** Whether this is the last step */
  isLastStep: boolean;
  /** Go to next step */
  onNext: () => void;
  /** Go to previous step */
  onPrev: () => void;
  /** Skip the tour */
  onSkip: () => void;
}

/**
 * Onboarding tour overlay component
 */
export function OnboardingTour({
  isActive,
  currentStep,
  stepIndex,
  totalSteps,
  isFirstStep,
  isLastStep,
  onNext,
  onPrev,
  onSkip,
}: OnboardingTourProps) {
  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        onSkip();
      } else if (e.key === "Enter" && e.target !== e.currentTarget) {
        // Enter on one of the tour's buttons is that button's own key. Taken
        // here as well, Enter on Next went on two steps.
        return;
      } else if (e.key === "ArrowRight" || e.key === "Enter") {
        onNext();
      } else if (e.key === "ArrowLeft") {
        onPrev();
      }
    },
    [onNext, onPrev, onSkip],
  );

  /*
   * The tour is a dialog over the page. The focus goes into it when it opens,
   * stays in it, and goes back to what opened it when it ends: without that
   * its keys did nothing until it was clicked, and Tab and the page's
   * shortcuts went on working behind it. The focus starts on Next and not on
   * Skip Tour, which comes first: Enter straight away would end the tour.
   */
  const titleId = useId();
  const nextRef = useRef<HTMLButtonElement>(null);
  const tourRef = useFocusTrap<HTMLDivElement>({ isActive: isActive && currentStep !== null, initialFocusRef: nextRef });

  if (!isActive || !currentStep) return null;

  return (
    <div
      ref={tourRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onSkip} />

      {/* Tour card */}
      <div className="relative w-full max-w-md bg-retro-navy border border-retro-cyan/50 rounded-lg shadow-2xl overflow-hidden animate-fade-in">
        {/* Progress indicator */}
        <div className="flex gap-1 p-2 bg-retro-dark/30">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className={`flex-1 h-1 rounded-full transition-colors ${
                i <= stepIndex ? "bg-retro-cyan" : "bg-retro-grid"
              }`}
            />
          ))}
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Step number */}
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs text-retro-cyan font-medium uppercase tracking-wide">
              Step {stepIndex + 1} of {totalSteps}
            </span>
            <button onClick={onSkip} className="text-xs text-gray-400 hover:text-white transition-colors">
              Skip Tour
            </button>
          </div>

          {/* Title */}
          <h2 id={titleId} className="text-xl font-medium text-white mb-3">
            {currentStep.title}
          </h2>

          {/* Description */}
          <p className="text-gray-300 leading-relaxed">{currentStep.description}</p>

          {/* Icon/illustration */}
          <div className="flex justify-center my-6">
            {/* Step 0: Welcome - Monitor icon */}
            {stepIndex === 0 && (
              <div className="w-20 h-20 rounded-full bg-retro-cyan/10 border border-retro-cyan/30 flex items-center justify-center">
                <MonitorIcon className="w-10 h-10 text-retro-cyan" />
              </div>
            )}
            {/* Step 1: Library - Archive/collection icon */}
            {stepIndex === 1 && (
              <div className="w-20 h-20 rounded-full bg-retro-pink/10 border border-retro-pink/30 flex items-center justify-center">
                <LibraryIcon className="w-10 h-10 text-retro-pink" />
              </div>
            )}
            {/* Step 2: Import - Upload icon */}
            {stepIndex === 2 && (
              <div className="w-20 h-20 rounded-full bg-retro-violet/10 border border-retro-violet/30 flex items-center justify-center">
                <UploadIcon className="w-10 h-10 text-retro-violet" />
              </div>
            )}
            {/* Step 3: Editor - Pencil/edit icon */}
            {stepIndex === 3 && (
              <div className="w-20 h-20 rounded-full bg-green-500/10 border border-green-500/30 flex items-center justify-center">
                <MetadataIcon strokeWidth={1.5} className="w-10 h-10 text-green-400" />
              </div>
            )}
            {/* Step 4: Navigation - Arrows/compass icon */}
            {stepIndex === 4 && (
              <div className="w-20 h-20 rounded-full bg-sky-500/10 border border-sky-500/30 flex items-center justify-center">
                <NavigationIcon className="w-10 h-10 text-sky-400" />
              </div>
            )}
            {/* Step 5: Transforms - Rotate/transform icon */}
            {stepIndex === 5 && (
              <div className="w-20 h-20 rounded-full bg-orange-500/10 border border-orange-500/30 flex items-center justify-center">
                <TransformIcon className="w-10 h-10 text-orange-400" />
              </div>
            )}
            {/* Step 6: Overlays - Layers icon */}
            {stepIndex === 6 && (
              <div className="w-20 h-20 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center">
                <LayersIcon className="w-10 h-10 text-teal-400" />
              </div>
            )}
            {/* Step 7: Multi-Select - Grid selection icon */}
            {stepIndex === 7 && (
              <div className="w-20 h-20 rounded-full bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center">
                <GridSelectIcon className="w-10 h-10 text-indigo-400" />
              </div>
            )}
            {/* Step 8: Saving - Save/clock icon */}
            {stepIndex === 8 && (
              <div className="w-20 h-20 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center">
                <TrayDownloadIcon className="w-10 h-10 text-emerald-400" />
              </div>
            )}
            {/* Step 9: Export - Download/export icon */}
            {stepIndex === 9 && (
              <div className="w-20 h-20 rounded-full bg-purple-500/10 border border-purple-500/30 flex items-center justify-center">
                <ExportDocIcon className="w-10 h-10 text-purple-400" />
              </div>
            )}
            {/* Step 10: CRT Effects - Monitor/display icon */}
            {stepIndex === 10 && (
              <div className="w-20 h-20 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center">
                <MonitorIcon className="w-10 h-10 text-amber-400" />
              </div>
            )}
            {/* Step 11: Help - Question mark/lightbulb icon */}
            {stepIndex === 11 && (
              <div className="w-20 h-20 rounded-full bg-blue-500/10 border border-blue-500/30 flex items-center justify-center">
                <LightbulbIcon strokeWidth={1.5} className="w-10 h-10 text-blue-400" />
              </div>
            )}
            {/* Step 12: Done - Checkmark icon */}
            {stepIndex === 12 && (
              <div className="w-20 h-20 rounded-full bg-retro-cyan/10 border border-retro-cyan/30 flex items-center justify-center">
                <CheckmarkStrokeIcon className="w-10 h-10 text-retro-cyan" />
              </div>
            )}
          </div>
        </div>

        {/* Navigation buttons */}
        <div className="flex items-center justify-between p-4 border-t border-retro-grid/30 bg-retro-dark/30">
          <Button onClick={onPrev} disabled={isFirstStep} variant="ghost" size="sm">
            Previous
          </Button>
          <Button ref={nextRef} onClick={onNext} variant="cyan" size="sm">
            {isLastStep ? "Get Started" : "Next"}
          </Button>
        </div>
      </div>

      <style jsx>{`
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        .animate-fade-in {
          animation: fade-in 0.2s ease-out;
        }
      `}</style>
    </div>
  );
}
