import { checkSchema } from "@/core/agent/lib/schema";
import { servesTools, SITE_PREFIX, SITE_TOOLS, sitePages, siteNavigate } from "@/core/agent/lib/siteTools";
import { checkToolName, firstSentence, MAX_FIRST_SENTENCE_LENGTH } from "@/core/agent/lib/types";
import { NAV_ITEMS, type NavItem } from "@/core/lib/constants";

const tools = NAV_ITEMS.find((item) => item.href === "/tools")?.children ?? [];

describe("agent prefixes in the navigation", () => {
  it("gives every enabled tool one", () => {
    expect(tools.filter((tool) => tool.enabled && !tool.agentPrefix).map((tool) => tool.label)).toEqual([]);
  });

  it("keeps them unique, well formed and clear of the site tools' prefix", () => {
    const prefixes = tools.flatMap((tool) => (tool.agentPrefix ? [tool.agentPrefix] : []));
    expect(new Set(prefixes).size).toBe(prefixes.length);
    expect(prefixes).not.toContain(SITE_PREFIX);
    for (const prefix of prefixes) expect(checkToolName(`${prefix}_list`, prefix)).toEqual([]);
  });
});

describe("sitePages", () => {
  it("lists enabled pages in navigation order, with tools' prefixes", () => {
    const items: NavItem[] = [
      { label: "Home", href: "/", enabled: true },
      {
        label: "Tools",
        href: "/tools",
        enabled: true,
        children: [
          { label: "GAL", href: "/tools/gal", description: "Assemble GALs", enabled: true, agentPrefix: "gal" },
          { label: "Soon", href: "/tools/soon", description: "Not yet", enabled: false },
        ],
      },
      { label: "Hidden", href: "/hidden", enabled: false, children: [{ label: "X", href: "/hidden/x", description: "x", enabled: true }] },
    ];
    expect(sitePages(items)).toEqual([
      { route: "/", label: "Home", description: "The front page", section: "Home" },
      { route: "/tools", label: "Tools", description: "Overview of Tools", section: "Tools" },
      { route: "/tools/gal", label: "GAL", description: "Assemble GALs", section: "Tools", agentPrefix: "gal" },
    ]);
  });

  it("offers every enabled page, and nothing else, as a route to navigate to", () => {
    const routes = siteNavigate.inputSchema.properties.route;
    expect(routes.type === "string" && routes.enum).toEqual(sitePages().map((page) => page.route));
    expect(sitePages().map((page) => page.route)).toEqual(expect.arrayContaining(["/", "/tools", "/tools/gal", "/tools/logic/devices"]));
  });
});

describe("the site tools", () => {
  it("follow the naming, description and schema rules every tool does", () => {
    for (const spec of SITE_TOOLS) {
      expect(checkToolName(spec.name, SITE_PREFIX)).toEqual([]);
      expect(firstSentence(spec.description).length).toBeLessThanOrEqual(MAX_FIRST_SENTENCE_LENGTH);
      expect(checkSchema(spec.inputSchema)).toEqual([]);
    }
  });
});

describe("site_get_diagnostics", () => {
  it("is a read of the browser, whose answer carries text the site did not write", () => {
    const spec = SITE_TOOLS.find((tool) => tool.name === "site_get_diagnostics")!;

    expect(spec.effect).toBe("read");
    // The user agent is the browser's own words.
    expect(spec.untrustedOutput).toBe(true);
    expect(spec.inputSchema.properties).toEqual({});
  });
});

describe("servesTools", () => {
  it("expects tools on tool pages, not on the hub or the rest of the site", () => {
    expect(servesTools("/tools/ide")).toBe(true);
    expect(servesTools("/tools")).toBe(false);
    expect(servesTools("/systems")).toBe(false);
  });
});
