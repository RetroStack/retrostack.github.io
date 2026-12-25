/**
 * Where `binrom_go_to` goes, from every Binary ROM Editor page that serves it.
 *
 * @module tools/binary-editor/lib/agent/navigation
 */

import { navigateAfterCall } from "@/core/agent/lib/navigation";
import type { BINROM_PAGES } from "@/tools/binary-editor/lib/agent/specs";
import { BINARY_EDITOR_PATH } from "@/tools/binary-editor/lib/library/documentActions";

type Page = (typeof BINROM_PAGES)[number];

/** The binding every Binary ROM Editor page gives `binrom_go_to`: it returns where it is going, then goes. */
export function binromGoToBinding(push: (href: string) => void) {
  return ({ page }: { page: Page }) => navigateAfterCall(push, page === "library" ? `${BINARY_EDITOR_PATH}/` : `${BINARY_EDITOR_PATH}/${page}/`);
}
