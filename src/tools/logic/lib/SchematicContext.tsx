"use client";

/**
 * SchematicContext
 *
 * Provides the schematic state to the component tree as eight slice contexts
 * (see SchematicSlices in useSchematicState). A component subscribes to the
 * slices it reads - useSchematicMode(), useSchematicDocument(), ... - and
 * re-renders only when one of those slices changes.
 */

import { createContext, useContext, type ReactNode } from "react";
import {
  useSchematicState,
  type UseSchematicStateOptions,
  type SchematicSlices,
  type SchematicModeSlice,
  type SchematicRuntimeSlice,
  type SchematicDocumentSlice,
  type SchematicSelectionSlice,
  type SchematicInteractionSlice,
  type SchematicActionsSlice,
  type SchematicDebugSlice,
  type SchematicFileSlice,
} from "@/tools/logic/hooks/useSchematicState";
import type { SchematicData } from "@/tools/logic/lib/types";

const ModeContext = createContext<SchematicModeSlice | null>(null);
const RuntimeContext = createContext<SchematicRuntimeSlice | null>(null);
const DocumentContext = createContext<SchematicDocumentSlice | null>(null);
const SelectionContext = createContext<SchematicSelectionSlice | null>(null);
const InteractionContext = createContext<SchematicInteractionSlice | null>(null);
const ActionsContext = createContext<SchematicActionsSlice | null>(null);
const DebugContext = createContext<SchematicDebugSlice | null>(null);
const FileContext = createContext<SchematicFileSlice | null>(null);

export interface SchematicProviderProps {
  children: ReactNode;
  schematicData: SchematicData;
  options?: UseSchematicStateOptions;
}

/**
 * SchematicProvider component
 *
 * Owns the schematic state and provides every slice of it.
 */
export function SchematicProvider({ children, schematicData, options }: SchematicProviderProps) {
  const slices = useSchematicState(schematicData, options);

  return (
    <ModeContext.Provider value={slices.mode}>
      <RuntimeContext.Provider value={slices.runtime}>
        <DocumentContext.Provider value={slices.document}>
          <SelectionContext.Provider value={slices.selection}>
            <InteractionContext.Provider value={slices.interaction}>
              <ActionsContext.Provider value={slices.actions}>
                <DebugContext.Provider value={slices.debug}>
                  <FileContext.Provider value={slices.file}>
                    {children}
                  </FileContext.Provider>
                </DebugContext.Provider>
              </ActionsContext.Provider>
            </InteractionContext.Provider>
          </SelectionContext.Provider>
        </DocumentContext.Provider>
      </RuntimeContext.Provider>
    </ModeContext.Provider>
  );
}

function useSlice<T>(context: React.Context<T | null>, name: string): T {
  const value = useContext(context);
  if (!value) {
    throw new Error(`${name} must be used within a SchematicProvider`);
  }
  return value;
}

export function useSchematicMode(): SchematicModeSlice {
  return useSlice(ModeContext, "useSchematicMode");
}

export function useSchematicRuntime(): SchematicRuntimeSlice {
  return useSlice(RuntimeContext, "useSchematicRuntime");
}

export function useSchematicDocument(): SchematicDocumentSlice {
  return useSlice(DocumentContext, "useSchematicDocument");
}

export function useSchematicSelection(): SchematicSelectionSlice {
  return useSlice(SelectionContext, "useSchematicSelection");
}

export function useSchematicInteraction(): SchematicInteractionSlice {
  return useSlice(InteractionContext, "useSchematicInteraction");
}

export function useSchematicActions(): SchematicActionsSlice {
  return useSlice(ActionsContext, "useSchematicActions");
}

export function useSchematicDebug(): SchematicDebugSlice {
  return useSlice(DebugContext, "useSchematicDebug");
}

export function useSchematicFile(): SchematicFileSlice {
  return useSlice(FileContext, "useSchematicFile");
}
