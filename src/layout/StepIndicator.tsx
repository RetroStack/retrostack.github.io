/**
 * Generic Step Indicator Component
 *
 * A visual step indicator for multi-step wizards.
 * Shows numbered circles connected by lines with:
 * - Current step highlighted in accent color
 * - Completed steps with checkmarks
 * - Future steps grayed out
 * - Optional clickable steps for navigation
 *
 * It is a list named "Progress": each step is named ("Step 2: Configure,
 * done"), which a checkmark alone is not, and the step the wizard is on is
 * marked. Where the labels have no room, a line under the row says which
 * step of how many this is.
 *
 * @module layout/StepIndicator
 */
"use client";

import { CheckmarkIcon } from "@/core/components/icons/StatusIcons";

export interface StepIndicatorProps {
  /** Current step (1-based) */
  currentStep: number;
  /** Total number of steps */
  totalSteps: number;
  /** Step labels */
  labels: string[];
  /** Accent color for active state */
  accentColor?: "cyan" | "pink" | "amber" | "violet";
  /** Whether steps are clickable for navigation */
  clickable?: boolean;
  /** Callback when a step is clicked (only if clickable=true) */
  onStepClick?: (step: number) => void;
  /** Whether to allow clicking future steps */
  allowFutureSteps?: boolean;
}

const colorClasses = {
  cyan: {
    active: "bg-retro-cyan text-retro-dark",
    complete: "bg-retro-cyan/30 text-retro-cyan",
    completeLine: "bg-retro-cyan/50",
    activeText: "text-retro-cyan",
    hoverComplete: "hover:bg-retro-cyan/40",
    hoverActive: "hover:bg-retro-cyan/90",
  },
  pink: {
    active: "bg-retro-pink text-retro-dark",
    complete: "bg-retro-pink/30 text-retro-pink",
    completeLine: "bg-retro-pink/50",
    activeText: "text-retro-pink",
    hoverComplete: "hover:bg-retro-pink/40",
    hoverActive: "hover:bg-retro-pink/90",
  },
  amber: {
    active: "bg-retro-amber text-retro-dark",
    complete: "bg-retro-amber/30 text-retro-amber-text",
    completeLine: "bg-retro-amber/50",
    activeText: "text-retro-amber-text",
    hoverComplete: "hover:bg-retro-amber/40",
    hoverActive: "hover:bg-retro-amber/90",
  },
  violet: {
    active: "bg-retro-violet text-retro-dark",
    complete: "bg-retro-violet/30 text-retro-violet-text",
    completeLine: "bg-retro-violet/50",
    activeText: "text-retro-violet-text",
    hoverComplete: "hover:bg-retro-violet/40",
    hoverActive: "hover:bg-retro-violet/90",
  },
};

/**
 * Generic step indicator for wizard flows
 *
 * @example
 * ```tsx
 * <StepIndicator
 *   currentStep={2}
 *   totalSteps={4}
 *   labels={["Select", "Configure", "Preview", "Export"]}
 *   accentColor="cyan"
 *   clickable
 *   onStepClick={(step) => setCurrentStep(step)}
 * />
 * ```
 */
export function StepIndicator({
  currentStep,
  totalSteps,
  labels,
  accentColor = "cyan",
  clickable = false,
  onStepClick,
  allowFutureSteps = false,
}: StepIndicatorProps) {
  const colors = colorClasses[accentColor];

  const handleStepClick = (step: number) => {
    if (!clickable || !onStepClick) return;

    const isComplete = step < currentStep;
    const isCurrent = step === currentStep;
    const isFuture = step > currentStep;

    // Only allow clicking completed steps, current step, or future steps if allowed
    if (isComplete || isCurrent || (isFuture && allowFutureSteps)) {
      onStepClick(step);
    }
  };

  return (
    <div className="mb-8">
      <ol aria-label="Progress" className="flex items-center justify-center gap-2">
        {Array.from({ length: totalSteps }, (_, i) => {
          const step = i + 1;
          const isActive = step === currentStep;
          const isComplete = step < currentStep;
          const isFuture = step > currentStep;
          const isClickable = clickable && (isComplete || isActive || (isFuture && allowFutureSteps));
          const name = `Step ${step}: ${labels[i]}${isComplete ? ", done" : ""}`;
          const circle = `
            flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium
            transition-colors
            ${isActive ? colors.active : isComplete ? colors.complete : "bg-retro-grid/30 text-gray-400"}
          `;
          const mark = isComplete ? <CheckmarkIcon className="w-4 h-4" /> : step;

          return (
            <li key={step} className="flex items-center" aria-current={isActive ? "step" : undefined}>
              {/* Step circle: a button where steps can be clicked, and not a button that can never be pressed where they cannot */}
              {clickable ? (
                <button
                  type="button"
                  aria-label={name}
                  onClick={() => handleStepClick(step)}
                  disabled={!isClickable}
                  className={`
                    ${circle}
                    ${isClickable ? "cursor-pointer" : "cursor-default"}
                    ${isClickable && isComplete ? colors.hoverComplete : ""}
                    ${isClickable && isActive ? colors.hoverActive : ""}
                    disabled:cursor-default
                  `}
                >
                  {mark}
                </button>
              ) : (
                <>
                  <span aria-hidden="true" className={circle}>
                    {mark}
                  </span>
                  <span className="sr-only">{name}</span>
                </>
              )}

              {/* Label: the step's name is told above, so this one is for the eye */}
              <span
                aria-hidden="true"
                className={`
                  ml-2 text-sm hidden sm:inline
                  ${isActive ? colors.activeText : isComplete ? "text-gray-400" : "text-gray-400"}
                  ${isClickable ? "cursor-pointer" : ""}
                `}
                onClick={() => isClickable && handleStepClick(step)}
              >
                {labels[i]}
              </span>

              {/* Connector line */}
              {step < totalSteps && (
                <div
                  className={`
                    w-8 sm:w-12 h-0.5 mx-2 sm:mx-4
                    ${isComplete ? colors.completeLine : "bg-retro-grid/30"}
                  `}
                />
              )}
            </li>
          );
        })}
      </ol>
      {/* Below `sm` the labels are hidden, and the row is numbers and checkmarks. */}
      <p aria-hidden="true" className="sm:hidden mt-2 text-center text-xs text-gray-400">
        Step {currentStep} of {totalSteps}
      </p>
    </div>
  );
}

StepIndicator.displayName = "StepIndicator";
