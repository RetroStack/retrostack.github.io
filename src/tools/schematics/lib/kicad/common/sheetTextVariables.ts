import type { TitleBlock } from "@/tools/schematics/lib/kicad/common/kicadTypes";
import type { VariableResolver } from "@/tools/schematics/lib/kicad/common/kicadText";

/** What a text on one sheet instance can refer to, whether it is drawn or netlisted. */
export interface SheetTextVariables {
  titleBlock: TitleBlock;
  pageNumber: string;
  sheetCount: number;
  sheetName: string;
  /** Human-readable path: "/" for the root sheet, "/Sub/" below it. */
  sheetPath: string;
  /** The KiCad project's name, for `${PROJECTNAME}`. */
  projectName?: string;
  project?: Record<string, string>;
}

/**
 * The variables of a sheet instance that are the same on every run: its name,
 * path and page, the project's name, its title block, then the project's own. The netlist and the
 * drawing both resolve through this, so a label is netlisted as it is drawn.
 * The date and KiCad's version are left to the drawing (`sheetVariableResolver`):
 * in a net's name they would change a bundle from one run to the next.
 */
export function sheetTextResolver(vars: SheetTextVariables): VariableResolver {
  const fixed: Record<string, string | undefined> = {
    "#": vars.pageNumber,
    "##": String(vars.sheetCount),
    SHEETNAME: vars.sheetName,
    SHEETPATH: vars.sheetPath,
    // Known to no resolver before, so it was written out as it stands.
    PROJECTNAME: vars.projectName,
    ISSUE_DATE: vars.titleBlock.date ?? "",
    REVISION: vars.titleBlock.rev ?? "",
    TITLE: vars.titleBlock.title ?? "",
    COMPANY: vars.titleBlock.company ?? "",
  };
  return (name) => {
    if (fixed[name] !== undefined) return fixed[name];
    const comment = /^COMMENT([1-9])$/.exec(name);
    if (comment) return vars.titleBlock.comments[Number(comment[1])] ?? "";
    return vars.project?.[name];
  };
}
