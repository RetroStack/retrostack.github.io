/** @jest-environment jsdom */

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
import * as ArrowIcons from "../ArrowIcons";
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
  ArrowIcons,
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
