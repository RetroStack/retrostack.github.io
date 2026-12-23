/**
 * The prefilled bug report address, and the form it fills.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NAV_ITEMS, SITE_CONFIG } from "@/core/lib/constants";
import { bugReportUrl, reportableTools, reportToolFor, SITE_OPTION } from "../issueUrl";

const FORM = readFileSync(join(process.cwd(), ".github/ISSUE_TEMPLATE/bug-report.yml"), "utf8");

/** The `id`s of the form's fields, in order. */
const fieldIds = () => [...FORM.matchAll(/^ {4}id: (\S+)$/gm)].map((match) => match[1]);

/** The options of the form's dropdown with this id. */
function optionsOf(id: string): string[] {
  const field = FORM.split(/^ {2}- type: /m).find((block) => new RegExp(`^ {4}id: ${id}$`, "m").test(block));
  if (!field) throw new Error(`The form has no field "${id}"`);
  const list = field.split(/^ {6}options:\n/m)[1] ?? "";
  const options: string[] = [];
  for (const line of list.split("\n")) {
    const option = /^ {8}- (.+)$/.exec(line);
    if (!option) break;
    options.push(option[1]);
  }
  return options;
}

describe("bugReportUrl", () => {
  it("opens the project's bug report form", () => {
    const url = new URL(bugReportUrl());

    expect(`${url.origin}${url.pathname}`).toBe(`${SITE_CONFIG.repository}/issues/new`);
    expect(url.searchParams.get("template")).toBe("bug-report.yml");
    expect([...url.searchParams.keys()]).toEqual(["template"]);
  });

  it("fills in the tool, the page, the browser and the build", () => {
    const url = new URL(
      bugReportUrl({
        tool: "Logic Simulator",
        url: "https://retrostack.org/tools/logic/",
        browser: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15",
        build: "3a4f3c6",
      }),
    );

    expect(url.searchParams.get("tool")).toBe("Logic Simulator");
    expect(url.searchParams.get("url")).toBe("https://retrostack.org/tools/logic/");
    expect(url.searchParams.get("browser")).toBe("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15");
    expect(url.searchParams.get("build")).toBe("3a4f3c6");
  });

  it("leaves out what it was not told", () => {
    const url = new URL(bugReportUrl({ tool: "Files", browser: "" }));

    expect([...url.searchParams.keys()]).toEqual(["template", "tool"]);
  });

  it("names only fields the form has, by their ids", () => {
    const url = new URL(bugReportUrl({ tool: "Files", url: "https://x/", browser: "b", build: "c" }));
    const ids = fieldIds();

    for (const key of url.searchParams.keys()) {
      if (key !== "template") expect(ids).toContain(key);
    }
  });
});

describe("reportToolFor", () => {
  it("names the tool whose route holds the page", () => {
    expect(reportToolFor("/tools/character-rom-editor/edit/")).toBe("Character ROM Editor");
    expect(reportToolFor("/tools/chiptune-studio")).toBe("Chiptune Studio");
    expect(reportToolFor("/tools/schematics/trs80-model-i/")).toBe("KiCad Viewer");
  });

  it("takes the longest route, so a tool under another tool's route is itself", () => {
    expect(reportToolFor("/tools/logic/")).toBe("Logic Simulator");
    expect(reportToolFor("/tools/logic/devices/")).toBe("Device Showcase");
  });

  it("does not take a route that merely starts the same", () => {
    // /tools/ide is not the tool of a page under /tools/idea.
    expect(reportToolFor("/tools/idea/")).toBe(SITE_OPTION);
  });

  it("names the site for a page that belongs to no tool", () => {
    expect(reportToolFor("/")).toBe(SITE_OPTION);
    expect(reportToolFor("/tools/")).toBe(SITE_OPTION);
    expect(reportToolFor("/resources/datasheets/")).toBe(SITE_OPTION);
  });
});

describe("the bug report form", () => {
  it("offers every tool of the navigation by its label, and the site itself", () => {
    // A dropdown is filled in only by a value that is one of its options to the letter.
    const options = optionsOf("tool");
    const tools = NAV_ITEMS.find((item) => item.href === "/tools")!.children!;
    expect(tools.length).toBeGreaterThan(10);

    for (const tool of reportableTools()) expect(options).toContain(tool.label);
    expect(options).toContain(SITE_OPTION);
    expect(reportableTools().map((tool) => tool.label)).toEqual(tools.map((tool) => tool.label));
  });

  it("offers no tool the site does not have", () => {
    const known = new Set([...reportableTools().map((tool) => tool.label), SITE_OPTION, "Other"]);

    expect(optionsOf("tool").filter((option) => !known.has(option))).toEqual([]);
  });

  it("has a field for the page and one for the build", () => {
    expect(fieldIds()).toEqual(expect.arrayContaining(["tool", "url", "browser", "build"]));
  });
});
