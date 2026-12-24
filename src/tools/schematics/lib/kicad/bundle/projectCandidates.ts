import type { ProjectFolder } from "@/tools/schematics/lib/kicad/bundle/prepareBundleInput";
import { dirOf, resolvePath } from "@/tools/schematics/lib/kicad/common/paths";

/** One KiCad project found among the files: a .kicad_pro and the folder around it. */
export interface ProjectCandidate {
  /** The .kicad_pro's path among the files, which names this project to the import worker. */
  path: string;
  /** The .kicad_pro's name without extension. */
  name: string;
  /** Where the .kicad_pro sits, relative to the top of the zip or folder; "" at the top. */
  dir: string;
  folder: ProjectFolder;
}

const baseOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/**
 * Every .kicad_pro among the files, each with its folder as the importer sees
 * one. In lowercase, as KiCad writes it: the importer finds a project's files
 * by their lowercase extensions, so a .KICAD_PRO was a choice that could only
 * fail.
 */
export function projectCandidates(texts: ReadonlyMap<string, string>): ProjectCandidate[] {
  const paths = [...texts.keys()];
  return paths
    .filter((path) => path.endsWith(".kicad_pro"))
    .sort((a, b) => a.localeCompare(b))
    .map((pro) => {
      const dir = dirOf(pro);
      return {
        path: pro,
        name: baseOf(pro).replace(/\.kicad_pro$/, ""),
        dir,
        folder: {
          names: paths.filter((path) => dirOf(path) === dir).map(baseOf),
          read: (path: string) => {
            const full = resolvePath(dir, path);
            return full === undefined ? undefined : texts.get(full);
          },
        },
      };
    });
}
