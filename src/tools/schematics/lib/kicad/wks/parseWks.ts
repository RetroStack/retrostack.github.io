import type { HJustify, Vec2, VJustify } from "@/tools/schematics/lib/kicad/common/KicadTypes";
import { parseSexpr, type SNode } from "@/tools/schematics/lib/kicad/sexpr/parseSexpr";

export type WksCorner = "ltcorner" | "lbcorner" | "rbcorner" | "rtcorner";

/** A point measured from one of the page-margin corners towards the opposite one. */
export interface WksCoord {
  x: number;
  y: number;
  corner: WksCorner;
}

interface WksRepeat {
  repeat: number;
  /** Offset added for each repetition, in the anchor corner's direction. */
  increment: Vec2;
  pages: "all" | "first" | "subsequent";
}

export type WksItem =
  | (WksRepeat & { kind: "line" | "rect"; start: WksCoord; end: WksCoord; lineWidth: number })
  | (WksRepeat & {
      kind: "text";
      /** Text with KiCad's legacy `%X` codes converted to `${VAR}` references. */
      text: string;
      pos: WksCoord;
      /** Glyph size (x, y); 0 on an axis means the setup default. */
      size: Vec2;
      lineWidth: number;
      bold: boolean;
      italic: boolean;
      hJustify: HJustify;
      vJustify: VJustify;
      rotation: number;
      labelIncrement: number;
      /** Box the text is shrunk to fit into (`maxlen`, `maxheight`); 0 means unconstrained. */
      maxSize: Vec2;
    })
  | (WksRepeat & { kind: "polygon"; pos: WksCoord; rotation: number; lineWidth: number; outlines: Vec2[][] });

export interface DrawingSheet {
  textSize: Vec2;
  lineWidth: number;
  textLineWidth: number;
  margins: { left: number; right: number; top: number; bottom: number };
  items: WksItem[];
  /** Tokens that are not drawn (bitmaps), with counts. */
  skipped: Record<string, number>;
}

const LEGACY_CODES: Record<string, string> = {
  D: "ISSUE_DATE",
  R: "REVISION",
  K: "KICAD_VERSION",
  Z: "PAPER",
  S: "#",
  N: "##",
  F: "FILENAME",
  L: "LAYER",
  P: "SHEETPATH",
  Y: "COMPANY",
  T: "TITLE",
};

/** KiCad's `convertLegacyVariableRefs`, applied to every drawing-sheet text. */
export function convertLegacyCodes(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch !== "%") {
      out += ch;
      continue;
    }
    const code = text[++i];
    if (code === undefined) break;
    if (code === "%") out += "%";
    else if (code === "C") {
      const digit = text[++i];
      if (digit !== undefined && digit >= "0" && digit <= "8") out += `\${COMMENT${Number(digit) + 1}}`;
    } else if (LEGACY_CODES[code]) out += `\${${LEGACY_CODES[code]}}`;
  }
  return out;
}

function parseCoord(node: SNode | undefined, fallback: WksCorner = "rbcorner"): WksCoord {
  const corner = node?.atoms().find((a): a is WksCorner => a === "ltcorner" || a === "lbcorner" || a === "rbcorner" || a === "rtcorner");
  return { x: node?.num(0) ?? 0, y: node?.num(1) ?? 0, corner: corner ?? fallback };
}

function parseRepeat(node: SNode): WksRepeat {
  const option = node.child("option");
  return {
    repeat: Math.max(1, Math.min(100, node.childNum("repeat") ?? 1)),
    increment: [node.childNum("incrx") ?? 0, node.childNum("incry") ?? 0],
    pages: option?.hasAtom("page1only") ? "first" : option?.hasAtom("notonpage1") ? "subsequent" : "all",
  };
}

function parseText(node: SNode): WksItem {
  const font = node.child("font");
  const size = font?.child("size");
  let hJustify: HJustify = "left";
  let vJustify: VJustify = "center";
  for (const value of node.child("justify")?.atoms() ?? []) {
    if (value === "center") [hJustify, vJustify] = ["center", "center"];
    else if (value === "left" || value === "right") hJustify = value;
    else if (value === "top" || value === "bottom") vJustify = value;
  }
  return {
    kind: "text",
    ...parseRepeat(node),
    text: convertLegacyCodes(node.str(0) ?? ""),
    pos: parseCoord(node.child("pos")),
    size: [size?.num(0) ?? 0, size?.num(1) ?? 0],
    lineWidth: font?.childNum("linewidth") ?? 0,
    bold: font?.flag("bold") ?? false,
    italic: font?.flag("italic") ?? false,
    hJustify,
    vJustify,
    rotation: node.childNum("rotate") ?? 0,
    labelIncrement: node.childNum("incrlabel") ?? 1,
    maxSize: [node.childNum("maxlen") ?? 0, node.childNum("maxheight") ?? 0],
  };
}

/** Parses a `.kicad_wks` drawing sheet (current `kicad_wks` and legacy `page_layout` files). */
export function parseWks(text: string): DrawingSheet {
  const root = parseSexpr(text);
  const setup = root.child("setup");
  const sheet: DrawingSheet = {
    textSize: [setup?.child("textsize")?.num(0) ?? 1.5, setup?.child("textsize")?.num(1) ?? 1.5],
    lineWidth: setup?.childNum("linewidth") ?? 0,
    textLineWidth: setup?.childNum("textlinewidth") ?? 0,
    margins: {
      left: setup?.childNum("left_margin") ?? 10,
      right: setup?.childNum("right_margin") ?? 10,
      top: setup?.childNum("top_margin") ?? 10,
      bottom: setup?.childNum("bottom_margin") ?? 10,
    },
    items: [],
    skipped: {},
  };
  for (const node of root.children()) {
    switch (node.head) {
      case "line":
      case "rect":
        sheet.items.push({
          kind: node.head,
          ...parseRepeat(node),
          start: parseCoord(node.child("start")),
          end: parseCoord(node.child("end")),
          lineWidth: node.childNum("linewidth") ?? 0,
        });
        break;
      case "tbtext":
        sheet.items.push(parseText(node));
        break;
      case "polygon":
        sheet.items.push({
          kind: "polygon",
          ...parseRepeat(node),
          pos: parseCoord(node.child("pos")),
          rotation: node.childNum("rotate") ?? 0,
          lineWidth: node.childNum("linewidth") ?? 0,
          outlines: node.children("pts").map((pts) => pts.children("xy").map((xy): Vec2 => [xy.num(0) ?? 0, xy.num(1) ?? 0])),
        });
        break;
      case "bitmap":
        sheet.skipped.bitmap = (sheet.skipped.bitmap ?? 0) + 1;
        break;
    }
  }
  return sheet;
}
