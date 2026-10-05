/**
 * Where `kicad_go_to` goes, from every KiCad Viewer page that serves it.
 *
 * @module tools/schematics/lib/agent/navigation
 */

import { navigateAfterCall } from "@/core/agent/lib/navigation";

const PAGES = { library: "/tools/schematics/", import: "/tools/schematics/import/" } as const;

/** The binding every KiCad page gives `kicad_go_to`: it returns where it is going, then goes. */
export function kicadGoToBinding(push: (href: string) => void) {
  return ({ page }: { page: keyof typeof PAGES }) => navigateAfterCall(push, PAGES[page]);
}
