"use client";

import { useCallback, useId, useRef } from "react";
import { Button } from "@/core/components/Button";
import { useFocusTrap } from "@/core/hooks/useFocusTrap";
import type { OnboardingIcon, OnboardingStep } from "@/core/hooks/useOnboarding";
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
import { CharacterRomGridIcon, MetadataIcon } from "@/core/components/icons/EditorIcons";
import { TrayDownloadIcon, UploadIcon } from "@/core/components/icons/FileIcons";
import { CheckmarkStrokeIcon, ClockIcon, InfoIcon, ShieldCheckIcon } from "@/core/components/icons/StatusIcons";
import { CodeIcon } from "@/core/components/icons/TechIcons";
import { SearchIcon } from "@/core/components/icons/ViewIcons";
import type { IconProps } from "@/core/components/icons/types";

/**
 * Each picture a step can name: its icon, and the color of its frame and of
 * its ink. The colors are the pictures' own and tell one step from the next;
 * they are not the site's status colors.
 */
const STEP_PICTURES: Record<OnboardingIcon, { Icon: (props: IconProps) => React.ReactElement; frame: string; ink: string; strokeWidth?: number }> = {
  monitor: { Icon: MonitorIcon, frame: "bg-retro-cyan/10 border-retro-cyan/30", ink: "text-retro-cyan" },
  library: { Icon: LibraryIcon, frame: "bg-retro-pink/10 border-retro-pink/30", ink: "text-retro-pink" },
  upload: { Icon: UploadIcon, frame: "bg-retro-violet/10 border-retro-violet/30", ink: "text-retro-violet" },
  edit: { Icon: MetadataIcon, frame: "bg-green-500/10 border-green-500/30", ink: "text-green-400", strokeWidth: 1.5 },
  bytes: { Icon: CodeIcon, frame: "bg-green-500/10 border-green-500/30", ink: "text-green-400" },
  navigate: { Icon: NavigationIcon, frame: "bg-sky-500/10 border-sky-500/30", ink: "text-sky-400" },
  transform: { Icon: TransformIcon, frame: "bg-orange-500/10 border-orange-500/30", ink: "text-orange-400" },
  layers: { Icon: LayersIcon, frame: "bg-teal-500/10 border-teal-500/30", ink: "text-teal-400" },
  select: { Icon: GridSelectIcon, frame: "bg-indigo-500/10 border-indigo-500/30", ink: "text-indigo-400" },
  search: { Icon: SearchIcon, frame: "bg-teal-500/10 border-teal-500/30", ink: "text-teal-400" },
  inspect: { Icon: InfoIcon, frame: "bg-blue-500/10 border-blue-500/30", ink: "text-blue-400" },
  verify: { Icon: ShieldCheckIcon, frame: "bg-emerald-500/10 border-emerald-500/30", ink: "text-emerald-400" },
  characters: { Icon: CharacterRomGridIcon, frame: "bg-purple-500/10 border-purple-500/30", ink: "text-purple-400" },
  history: { Icon: ClockIcon, frame: "bg-amber-500/10 border-amber-500/30", ink: "text-amber-400" },
  save: { Icon: TrayDownloadIcon, frame: "bg-emerald-500/10 border-emerald-500/30", ink: "text-emerald-400" },
  export: { Icon: ExportDocIcon, frame: "bg-purple-500/10 border-purple-500/30", ink: "text-purple-400" },
  screen: { Icon: MonitorIcon, frame: "bg-amber-500/10 border-amber-500/30", ink: "text-amber-400" },
  help: { Icon: LightbulbIcon, frame: "bg-blue-500/10 border-blue-500/30", ink: "text-blue-400", strokeWidth: 1.5 },
  done: { Icon: CheckmarkStrokeIcon, frame: "bg-retro-cyan/10 border-retro-cyan/30", ink: "text-retro-cyan" },
};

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
  const picture = currentStep.icon ? STEP_PICTURES[currentStep.icon] : null;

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

          {/* Icon/illustration: the step's own, not one chosen by how far through the tour it is */}
          <div className="flex justify-center my-6">
            {picture && (
              <div className={`w-20 h-20 rounded-full border flex items-center justify-center ${picture.frame}`}>
                <picture.Icon strokeWidth={picture.strokeWidth} className={`w-10 h-10 ${picture.ink}`} />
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
        /* The class is this component's own, so the stylesheet's list of animations to stop does not name it. */
        @media (prefers-reduced-motion: reduce) {
          .animate-fade-in {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}
