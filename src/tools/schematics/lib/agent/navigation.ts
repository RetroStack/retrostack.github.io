/**
 * Where `kicad_go_to` goes, from every KiCad Viewer page that serves it.
 *
 * @module tools/schematics/lib/agent/navigation
 */

import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { SCHEMATICS_IMPORT_PATH, SCHEMATICS_PATH } from "@/tools/schematics/lib/library/projectItems";

const PAGES = { library: `${SCHEMATICS_PATH}/`, import: SCHEMATICS_IMPORT_PATH } as const;

/** The binding every KiCad page gives `kicad_go_to`: it returns where it is going, then goes. */
export function kicadGoToBinding(push: (href: string) => void) {
  return ({ page }: { page: keyof typeof PAGES }) => navigateAfterCall(push, PAGES[page]);
}
