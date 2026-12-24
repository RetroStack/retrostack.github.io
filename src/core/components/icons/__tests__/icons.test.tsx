/**
 * Every icon, at every size.
 *
 * `icons/` was at 68 % statements but **14 % branches**, and the branches are
 * all one function: `getIconClass`, which resolves a `size` prop, a `className`
 * override, or neither. An icon that ignores its size prop renders at the
 * default 20px inside a 44px touch target, which is exactly the kind of defect
 * nobody files and everybody sees.
 *
 * The sweep imports each module as a namespace rather than naming ~135 icons,
 * so a new icon is covered the day it is added instead of the day someone
 * remembers to list it here.
 */
import { render } from "@testing-library/react";
import type { ComponentType } from "react";
import * as ActionIcons from "../ActionIcons";
import * as DrawingIcons from "../DrawingIcons";
import * as EditorIcons from "../EditorIcons";
import * as FileIcons from "../FileIcons";
import * as MusicIcons from "../MusicIcons";
import * as NavigationIcons from "../NavigationIcons";
import * as OnboardingIcons from "../OnboardingIcons";
import * as StatusIcons from "../StatusIcons";
import * as TechIcons from "../TechIcons";
import * as TransformIcons from "../TransformIcons";
import * as UIIcons from "../UIIcons";
import * as ViewIcons from "../ViewIcons";
import { DEFAULT_ICON_CLASS, ICON_SIZE_CLASSES, getIconClass } from "../types";
import type { IconProps } from "../types";

const MODULES: Record<string, Record<string, unknown>> = {
  ActionIcons,
  DrawingIcons,
  EditorIcons,
  FileIcons,
  MusicIcons,
  NavigationIcons,
  OnboardingIcons,
  StatusIcons,
  TechIcons,
  TransformIcons,
  UIIcons,
  ViewIcons,
};

function iconsIn(module: Record<string, unknown>): [string, ComponentType<IconProps>][] {
  return Object.entries(module).filter(([name]) => name.endsWith("Icon")) as [
    string,
    ComponentType<IconProps>,
  ][];
}

describe("getIconClass", () => {
  it("uses the default size when it is told nothing", () => {
    expect(getIconClass()).toBe(DEFAULT_ICON_CLASS);
  });

  it("maps each named size to its class", () => {
    for (const size of ["sm", "md", "lg", "xl"] as const) {
      expect(getIconClass(size)).toBe(ICON_SIZE_CLASSES[size]);
    }
  });

  it("lets an explicit className win over the size", () => {
    // The override has to beat `size`, not merge with it — two conflicting
    // width classes leave the winner to stylesheet order.
    expect(getIconClass("xl", "w-3 h-3 text-retro-pink")).toBe("w-3 h-3 text-retro-pink");
    expect(getIconClass(undefined, "w-3 h-3")).toBe("w-3 h-3");
  });
});

describe.each(Object.entries(MODULES))("%s", (moduleName, module) => {
  const icons = iconsIn(module);

  it("exports at least one icon", () => {
    expect(icons.length).toBeGreaterThan(0);
  });

  it.each(icons)("%s renders an svg at each size, and honours a className", (_name, Icon) => {
    for (const size of ["sm", "md", "lg", "xl"] as const) {
      const { container, unmount } = render(<Icon size={size} />);
      const svg = container.querySelector("svg")!;

      expect(svg).toBeInTheDocument();
      expect(svg.getAttribute("class")).toBe(ICON_SIZE_CLASSES[size]);
      unmount();
    }

    const bare = render(<Icon />);
    expect(bare.container.querySelector("svg")!.getAttribute("class")).toBe(DEFAULT_ICON_CLASS);
    bare.unmount();

    const styled = render(<Icon className="w-3 h-3" aria-label="an icon" />);
    const svg = styled.container.querySelector("svg")!;
    expect(svg.getAttribute("class")).toBe("w-3 h-3");
    // The rest of the SVG props have to reach the element, or an icon can
    // never be labelled or given a test id.
    expect(svg).toHaveAttribute("aria-label", "an icon");
    styled.unmount();
  });
});

describe("the icons with a variant of their own", () => {
  it("fills PinOutlineIcon only when it is pinned", () => {
    const outline = render(<StatusIcons.PinOutlineIcon />);
    expect(outline.container.querySelector("svg")).toHaveAttribute("fill", "none");
    outline.unmount();

    const filled = render(<StatusIcons.PinOutlineIcon filled />);
    expect(filled.container.querySelector("svg")).toHaveAttribute("fill", "currentColor");
  });
});

/*
 * One name, one picture. `SaveIcon` was a floppy disk in one module and a tray
 * with an arrow in two others, `DownloadIcon` that same tray in one and an
 * arrow into a bracket in another, and the onboarding module drew a lightbulb,
 * a pencil and the tray over again. Which one a file got depended on the path
 * it imported from.
 */
describe("the icon names", () => {
  it("each belong to one module", () => {
    const owners = new Map<string, string[]>();
    for (const [moduleName, module] of Object.entries(MODULES)) {
      // The barrel hands on what the other modules own.
      if (moduleName === "UIIcons") continue;
      for (const [name] of iconsIn(module)) owners.set(name, [...(owners.get(name) ?? []), moduleName]);
    }

    const shared = [...owners].filter(([, modules]) => modules.length > 1).map(([name, modules]) => `${name}: ${modules.join(", ")}`);
    expect(shared).toEqual([]);
  });

  it("say what the picture is where two pictures could be meant: a floppy to save, a tray or a bracket to download", () => {
    const paths = (Icon: ComponentType<IconProps>) => {
      const { container, unmount } = render(<Icon />);
      const drawn = [...container.querySelectorAll("path")].map((path) => path.getAttribute("d"));
      unmount();
      return drawn;
    };

    // The floppy's outline has the cut corner; the tray is open at the top with the arrow coming in; the bracket lies under it.
    expect(paths(FileIcons.SaveIcon)[0]).toBe("M5 5a2 2 0 012-2h10l4 4v12a2 2 0 01-2 2H7a2 2 0 01-2-2V5z");
    expect(paths(FileIcons.TrayDownloadIcon)).toEqual(["M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"]);
    expect(paths(ActionIcons.DownloadIcon)).toEqual(["M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"]);
  });
});

/*
 * A tour or a card of tips draws some icons with a finer line than a toolbar
 * does. That was done by keeping a second copy of the icon; the icon takes
 * the width now.
 */
describe("the icons drawn at two weights", () => {
  const weights = (icon: React.ReactElement) => {
    const { container, unmount } = render(icon);
    const widths = [...container.querySelectorAll("path")].map((path) => path.getAttribute("stroke-width"));
    unmount();
    return widths;
  };

  it.each([
    ["LightbulbIcon", ActionIcons.LightbulbIcon, "2"],
    ["MetadataIcon", EditorIcons.MetadataIcon, "2"],
    ["TrayDownloadIcon", FileIcons.TrayDownloadIcon, "1.5"],
    // Pages drew these by hand at another weight than the icon's; they use the icon now.
    ["GearIcon", EditorIcons.GearIcon, "2"],
    ["CompareIcon", ViewIcons.CompareIcon, "2"],
    ["CheckmarkStrokeIcon", StatusIcons.CheckmarkStrokeIcon, "1.5"],
    ["ErrorIcon", StatusIcons.ErrorIcon, "1.5"],
    ["FileIcon", FileIcons.FileIcon, "1.5"],
    ["FileWithLinesIcon", FileIcons.FileWithLinesIcon, "1.5"],
    ["ExportIcon", FileIcons.ExportIcon, "1.5"],
  ] as const)("%s keeps its own weight when it is given none, and takes the one it is given", (_name, Icon, own) => {
    const lines = weights(<Icon />).length;
    expect(lines).toBeGreaterThan(0);
    expect(weights(<Icon />)).toEqual(Array(lines).fill(own));
    expect(weights(<Icon strokeWidth={1.5} />)).toEqual(Array(lines).fill("1.5"));
    expect(weights(<Icon strokeWidth={3} />)).toEqual(Array(lines).fill("3"));
  });

  it("puts the weight on the line it draws, not on the svg around it", () => {
    const { container } = render(<ActionIcons.LightbulbIcon strokeWidth={1.5} />);

    expect(container.querySelector("svg")).not.toHaveAttribute("stroke-width");
  });
});
