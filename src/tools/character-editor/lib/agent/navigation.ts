/**
 * Where `charrom_go_to` goes, from every Character ROM Editor page that serves it.
 *
 * @module tools/character-editor/lib/agent/navigation
 */

import { navigateAfterCall } from "@/core/agent/lib/navigation";
import type { CHARROM_PAGES } from "@/tools/character-editor/lib/agent/specs";
import { CHARACTER_EDITOR_PATH } from "@/tools/character-editor/lib/library/setActions";

/** The binding every Character ROM Editor page gives `charrom_go_to`: it returns where it is going, then goes. */
export function charromGoToBinding(push: (href: string) => void) {
  return ({ page }: { page: (typeof CHARROM_PAGES)[number] }) => {
    const path = page === "library" ? "" : page.startsWith("import-") ? `import/${page.slice("import-".length)}/` : `${page}/`;
    return navigateAfterCall(push, `${CHARACTER_EDITOR_PATH}/${path}`);
  };
}
