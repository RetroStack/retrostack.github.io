/**
 * Shortcut Registry
 *
 * Factory function for creating a shortcut registry that binds
 * shortcut definitions to handler functions.
 *
 * This pattern allows shortcut definitions to be defined separately
 * from their handlers, enabling:
 * - Static shortcut definitions that can be reused
 * - Dynamic handler binding at runtime
 * - Type-safe handler mapping
 *
 * @module core/lib/keyboardShortcuts/registry
 *
 * @example
 * const shortcuts = [
 *   { id: "save", key: "s", ctrl: true, label: "Save", category: "file" },
 *   { id: "undo", key: "z", ctrl: true, label: "Undo", category: "edit" },
 * ];
 *
 * const registry = createShortcutRegistry(shortcuts);
 * const boundShortcuts = registry.bindHandlers({
 *   save: handleSave,
 *   undo: handleUndo,
 * });
 */

import type { ShortcutDefinition, BoundShortcut, ShortcutHandlers, ShortcutCategory } from "./types";

/**
 * Shortcut registry interface
 */
export interface ShortcutRegistry<T extends ShortcutDefinition = ShortcutDefinition> {
  /** All shortcut definitions in the registry */
  definitions: readonly T[];

  /**
   * Bind handlers to shortcuts
   * Returns only shortcuts that have handlers defined
   */
  bindHandlers(handlers: ShortcutHandlers): BoundShortcut[];

  /**
   * Get shortcuts grouped by category
   */
  getByCategory(): Record<ShortcutCategory, T[]>;

  /**
   * Get a shortcut definition by ID
   */
  getById(id: string): T | undefined;
}

/**
 * Create a shortcut registry from an array of definitions
 *
 * @param definitions - Array of shortcut definitions
 * @returns Registry with methods for binding handlers and querying shortcuts
 *
 * @example
 * ```typescript
 * // Define shortcuts statically
 * const EDITOR_SHORTCUTS = [
 *   { id: "save", key: "s", ctrl: true, label: "Save", category: "file" },
 * ];
 *
 * // Create registry
 * const registry = createShortcutRegistry(EDITOR_SHORTCUTS);
 *
 * // Bind handlers in component
 * function Editor() {
 *   const shortcuts = registry.bindHandlers({
 *     save: handleSave,
 *   });
 *
 *   useKeyboardShortcutsBase({
 *     shortcuts,
 *     getAction: (s) => s.action,
 *   });
 * }
 * ```
 */
export function createShortcutRegistry<T extends ShortcutDefinition>(
  definitions: readonly T[]
): ShortcutRegistry<T> {
  // Create index by ID for fast lookup
  const byId = new Map<string, T>();
  for (const def of definitions) {
    byId.set(def.id, def);
  }

  // Pre-compute category groups
  const byCategory = new Map<ShortcutCategory, T[]>();
  for (const def of definitions) {
    const category = def.category;
    if (!byCategory.has(category)) {
      byCategory.set(category, []);
    }
    byCategory.get(category)!.push(def);
  }

  return {
    definitions,

    bindHandlers(handlers: ShortcutHandlers): BoundShortcut[] {
      const bound: BoundShortcut[] = [];
      for (const def of definitions) {
        const handler = handlers[def.id];
        if (handler) {
          bound.push({
            ...def,
            action: handler,
          });
        }
      }
      return bound;
    },

    getByCategory(): Record<ShortcutCategory, T[]> {
      const result: Partial<Record<ShortcutCategory, T[]>> = {};
      for (const [category, shortcuts] of byCategory) {
        result[category] = shortcuts;
      }
      return result as Record<ShortcutCategory, T[]>;
    },

    getById(id: string): T | undefined {
      return byId.get(id);
    },
  };
}

/**
 * Merge multiple shortcut registries into one
 *
 * @param registries - Registries to merge
 * @returns Combined registry with all definitions
 */
export function mergeRegistries<T extends ShortcutDefinition>(
  ...registries: ShortcutRegistry<T>[]
): ShortcutRegistry<T> {
  const allDefinitions: T[] = [];
  for (const registry of registries) {
    allDefinitions.push(...registry.definitions);
  }
  return createShortcutRegistry(allDefinitions);
}
