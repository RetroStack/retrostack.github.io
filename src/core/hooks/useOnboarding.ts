/**
 * Onboarding Tour Hook
 *
 * Manages multi-step onboarding tours with localStorage persistence.
 * Tracks whether tours have been completed or dismissed, and auto-starts
 * for first-time users.
 *
 * Features:
 * - Step-by-step navigation (next/prev)
 * - Skip/dismiss with "don't show again"
 * - Reset to show tour again
 * - Optional element targeting for highlighting
 *
 * Supports dependency injection for testing via IKeyValueStorage.
 *
 * @module hooks/useOnboarding
 */
"use client";

import { useState, useEffect, useCallback } from "react";
import { isRecord } from "@/core/lib/guards";
import { IKeyValueStorage, createLocalStorageWrapper, trySetItem } from "@/core/lib/storage/interfaces";

/**
 * The pictures a step of a tour can show, by what each stands for. The tour
 * draws them (`OnboardingTour`): a step's file is data and names one.
 */
export type OnboardingIcon =
  | "monitor"
  | "library"
  | "upload"
  | "edit"
  | "bytes"
  | "navigate"
  | "transform"
  | "layers"
  | "select"
  | "search"
  | "inspect"
  | "verify"
  | "characters"
  | "history"
  | "save"
  | "export"
  | "screen"
  | "help"
  | "done";

/**
 * A single step in the onboarding tour
 */
export interface OnboardingStep {
  /** Unique step ID */
  id: string;
  /** Step title */
  title: string;
  /** Step description */
  description: string;
  /** The step's picture. A step without one shows none. */
  icon?: OnboardingIcon;
}

/**
 * Onboarding state stored in localStorage
 */
interface OnboardingState {
  /** Whether the tour has been completed */
  completed: boolean;
  /** Whether the user dismissed the tour */
  dismissed: boolean;
  /** When the state was last updated */
  updatedAt: number;
}

/** Default localStorage wrapper for SSR-safe storage */
const defaultStorage = createLocalStorageWrapper();

/**
 * Get the default onboarding state
 */
function getDefaultState(): OnboardingState {
  return {
    completed: false,
    dismissed: false,
    updatedAt: Date.now(),
  };
}

/**
 * Load onboarding state from storage
 */
function loadState(storage: IKeyValueStorage, storageKey: string): OnboardingState {
  try {
    const stored = storage.getItem(storageKey);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (isOnboardingState(parsed)) return parsed;
    }
  } catch {
    // Ignore errors
  }
  return getDefaultState();
}

/**
 * Whether what storage held is a tour's state: both answers there, and each a
 * yes or a no. Anything else is a first visit. (A stored `null` is valid JSON
 * and crashed the page that mounted the tour.)
 */
function isOnboardingState(value: unknown): value is OnboardingState {
  return isRecord(value) && typeof value.completed === "boolean" && typeof value.dismissed === "boolean";
}

/**
 * Save onboarding state to storage
 */
function saveState(storage: IKeyValueStorage, storageKey: string, state: OnboardingState): void {
  trySetItem(storage, storageKey, JSON.stringify(state));
}

export interface UseOnboardingOptions {
  /** Steps for the tour */
  steps: OnboardingStep[];
  /** Whether the tour is enabled */
  enabled?: boolean;
  /** Optional storage implementation for dependency injection (defaults to localStorage) */
  storage?: IKeyValueStorage;
  /** Storage key for persisting onboarding state */
  storageKey: string;
}

export interface UseOnboardingResult {
  /** Whether the tour is currently active */
  isActive: boolean;
  /** Current step index */
  currentStep: number;
  /** Current step data */
  currentStepData: OnboardingStep | null;
  /** Total number of steps */
  totalSteps: number;
  /** Whether this is the first step */
  isFirstStep: boolean;
  /** Whether this is the last step */
  isLastStep: boolean;
  /** Start the tour */
  start: () => void;
  /** Go to next step */
  next: () => void;
  /** Go to previous step */
  prev: () => void;
  /** Skip/dismiss the tour */
  skip: () => void;
  /** Complete the tour */
  complete: () => void;
  /** Reset the tour (show again on next visit) */
  reset: () => void;
  /** Whether the tour has been completed */
  hasCompleted: boolean;
  /** Whether the user has dismissed the tour */
  hasDismissed: boolean;
  /** Whether to show the tour automatically (first visit) */
  shouldShowAutomatically: boolean;
}

/**
 * Hook for managing the onboarding tour
 *
 * @param options - Configuration including steps and optional storage
 */
export function useOnboarding(options: UseOnboardingOptions): UseOnboardingResult {
  const { steps, enabled = true, storage = defaultStorage, storageKey } = options;

  const [isActive, setIsActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [state, setState] = useState<OnboardingState>(getDefaultState);
  const [mounted, setMounted] = useState(false);

  // Load state from storage on mount
  useEffect(() => {
    const loaded = loadState(storage, storageKey);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- SSR-safe hydration from localStorage
    setState(loaded);
    setMounted(true);
  }, [storage, storageKey]);

  // Auto-start for first-time users
  useEffect(() => {
    if (mounted && enabled && !state.completed && !state.dismissed && steps.length > 0) {
      // Small delay to let the UI settle
      const timer = setTimeout(() => {
        setIsActive(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [mounted, enabled, state.completed, state.dismissed, steps.length]);

  // Start the tour
  const start = useCallback(() => {
    setCurrentStep(0);
    setIsActive(true);
  }, []);

  // Go to next step
  const next = useCallback(() => {
    if (currentStep < steps.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      // Complete on last step
      setIsActive(false);
      const newState: OnboardingState = {
        completed: true,
        dismissed: false,
        updatedAt: Date.now(),
      };
      setState(newState);
      saveState(storage, storageKey, newState);
    }
  }, [currentStep, steps.length, storage, storageKey]);

  // Go to previous step
  const prev = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  }, [currentStep]);

  // Skip/dismiss the tour
  const skip = useCallback(() => {
    setIsActive(false);
    const newState: OnboardingState = {
      completed: false,
      dismissed: true,
      updatedAt: Date.now(),
    };
    setState(newState);
    saveState(storage, storageKey, newState);
  }, [storage, storageKey]);

  // Complete the tour
  const complete = useCallback(() => {
    setIsActive(false);
    const newState: OnboardingState = {
      completed: true,
      dismissed: false,
      updatedAt: Date.now(),
    };
    setState(newState);
    saveState(storage, storageKey, newState);
  }, [storage, storageKey]);

  // Reset the tour
  const reset = useCallback(() => {
    setCurrentStep(0);
    const newState = getDefaultState();
    setState(newState);
    saveState(storage, storageKey, newState);
  }, [storage, storageKey]);

  return {
    isActive,
    currentStep,
    currentStepData: steps[currentStep] || null,
    totalSteps: steps.length,
    isFirstStep: currentStep === 0,
    isLastStep: currentStep === steps.length - 1,
    start,
    next,
    prev,
    skip,
    complete,
    reset,
    hasCompleted: state.completed,
    hasDismissed: state.dismissed,
    shouldShowAutomatically: !state.completed && !state.dismissed,
  };
}
