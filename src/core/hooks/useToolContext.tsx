/**
 * Tool Context and Unified Hooks
 *
 * Provides React context for tool configuration and unified hooks
 * that automatically use the correct tool-specific settings.
 *
 * This eliminates the need for duplicate wrapper hooks in each tool
 * by reading configuration from context.
 *
 * @module core/hooks/useToolContext
 *
 * @example
 * // In tool layout:
 * import { toolConfig } from "@/tools/character-editor/lib/toolConfig";
 *
 * <ToolProvider config={toolConfig}>
 *   <EditorPage />
 * </ToolProvider>
 *
 * // In tool components:
 * const tipsOverlay = useToolTipsOverlay();
 * const corruption = useToolDatabaseCorruption();
 */
"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ToolConfig } from "@/core/lib/toolConfig/types";
import {
  useTipsOverlay as useTipsOverlayBase,
  type UseTipsOverlayOptions as BaseTipsOverlayOptions,
  type UseTipsOverlayResult,
} from "@/core/hooks/useTipsOverlay";
import {
  useDatabaseCorruption as useDatabaseCorruptionBase,
  type UseDatabaseCorruptionResult,
} from "@/core/hooks/useDatabaseCorruption";
import {
  useEditorReturn as useEditorReturnBase,
  type UseEditorReturnResult,
} from "@/core/hooks/useEditorReturn";
import {
  useOnboarding as useOnboardingBase,
  type OnboardingStep,
  type UseOnboardingResult,
} from "@/core/hooks/useOnboarding";

// =============================================================================
// Context
// =============================================================================

const ToolContext = createContext<ToolConfig | null>(null);

/**
 * Provider component for tool configuration context
 */
export interface ToolProviderProps {
  /** Tool configuration */
  config: ToolConfig;
  /** Child components */
  children: ReactNode;
}

/**
 * Provides tool configuration to descendant components
 *
 * @example
 * ```tsx
 * import { characterEditorConfig } from "@/tools/character-editor/lib/toolConfig";
 *
 * function CharacterEditorLayout({ children }) {
 *   return (
 *     <ToolProvider config={characterEditorConfig}>
 *       {children}
 *     </ToolProvider>
 *   );
 * }
 * ```
 */
export function ToolProvider({ config, children }: ToolProviderProps) {
  return <ToolContext.Provider value={config}>{children}</ToolContext.Provider>;
}

/**
 * Get the current tool configuration from context
 *
 * @throws Error if used outside of ToolProvider
 * @returns Current tool configuration
 */
export function useToolConfig(): ToolConfig {
  const config = useContext(ToolContext);
  if (!config) {
    throw new Error("useToolConfig must be used within a ToolProvider");
  }
  return config;
}

/**
 * Get the current tool configuration from context, or null if not in a ToolProvider
 *
 * @returns Current tool configuration or null
 */
export function useOptionalToolConfig(): ToolConfig | null {
  return useContext(ToolContext);
}

// =============================================================================
// Unified Hooks
// =============================================================================

/**
 * Options for useToolTipsOverlay
 */
export interface UseToolTipsOverlayOptions {
  /** Whether the feature is enabled */
  enabled?: boolean;
  /** Optional storage implementation for dependency injection */
  storage?: BaseTipsOverlayOptions["storage"];
}

/**
 * Tips overlay hook that automatically uses the tool's storage key
 *
 * Must be used within a ToolProvider.
 *
 * @param options - Configuration options
 * @returns Tips overlay state and controls
 *
 * @example
 * ```tsx
 * const tips = useToolTipsOverlay({ enabled: true });
 * tips.open();
 * ```
 */
export function useToolTipsOverlay(options: UseToolTipsOverlayOptions = {}): UseTipsOverlayResult {
  const config = useToolConfig();
  return useTipsOverlayBase({
    storageKey: config.storage.tipsOverlay,
    enabled: options.enabled,
    storage: options.storage,
  });
}

/**
 * Database corruption hook that automatically uses the tool's handlers
 *
 * Must be used within a ToolProvider.
 *
 * @returns Database corruption state
 *
 * @example
 * ```tsx
 * const { isCorrupted, error } = useToolDatabaseCorruption();
 * if (isCorrupted) {
 *   // Show corruption warning
 * }
 * ```
 */
export function useToolDatabaseCorruption(): UseDatabaseCorruptionResult {
  const config = useToolConfig();
  return useDatabaseCorruptionBase({
    onDatabaseCorruption: config.databaseHandlers.onDatabaseCorruption,
    getDatabaseCorruptionState: config.databaseHandlers.getDatabaseCorruptionState,
  });
}

/**
 * Options for useToolEditorReturn
 */
export interface UseToolEditorReturnOptions {
  /** Override the default back label */
  defaultBackLabel?: string;
}

/**
 * Editor return navigation hook that automatically uses the tool's paths
 *
 * Must be used within a ToolProvider.
 *
 * @param options - Optional configuration
 * @returns Navigation helpers
 *
 * @example
 * ```tsx
 * const { backUrl, backLabel } = useToolEditorReturn();
 * return <Link href={backUrl}>{backLabel}</Link>;
 * ```
 */
export function useToolEditorReturn(options: UseToolEditorReturnOptions = {}): UseEditorReturnResult {
  const config = useToolConfig();
  return useEditorReturnBase({
    defaultBackUrl: config.navigation.basePath,
    defaultBackLabel: options.defaultBackLabel,
    editPagePath: config.navigation.editPath,
  });
}

/**
 * Options for useToolOnboarding
 */
export interface UseToolOnboardingOptions {
  /** Steps for the tour */
  steps: OnboardingStep[];
  /** Whether the tour is enabled */
  enabled?: boolean;
  /** Optional storage implementation for dependency injection */
  storage?: BaseTipsOverlayOptions["storage"];
}

/**
 * Onboarding hook that automatically uses the tool's onboarding storage key.
 *
 * Must be used within a ToolProvider.
 */
export function useToolOnboarding(options: UseToolOnboardingOptions): UseOnboardingResult {
  const config = useToolConfig();
  return useOnboardingBase({
    steps: options.steps,
    enabled: options.enabled,
    storage: options.storage,
    storageKey: config.storage.onboarding,
  });
}
