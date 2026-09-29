/** @jest-environment node */
import { existsSync } from "node:fs";
import path from "node:path";
import { CATALOG_SLUGS } from "@/resources/catalog/lib/data/slugs";
import {
  CENTRAL_REPOSITORY,
  KEY_CHIPS,
  PROJECT_LINK_GROUPS,
  REFERENCE_LINKS,
  REFERENCE_REPOSITORY,
  SITE_TOOLS,
  externalLinks,
} from "@/systems/trs80-model-i/lib/links";

/**
 * Every link in the central repository's README (github.com/RetroStack/TRS-80-Model-I), as
 * it spells them. Its malformed "here" link is given the target it was meant to have. Its
 * LICENSE link is not here, because that file does not exist.
 */
const CENTRAL_README_LINKS = [
  "https://www.github.com/RetroStack/TRS-80-Model-I-A-E1",
  "https://www.github.com/RetroStack/TRS-80-Model-I-D-E1",
  "https://www.github.com/RetroStack/TRS-80-Model-I-E-E1",
  "https://www.github.com/RetroStack/TRS-80-Model-I-G-E1",
  "https://www.github.com/RetroStack/TRS-80-Model-I-Jap20-E1",
  "https://www.github.com/RetroStack/TRS-80-Model-I-Jap50-E1",
  "https://github.com/RetroStack/TRS-80-Model-I-Keyboard-ALPS",
  "https://github.com/RetroStack/TRS-80-Model-I-Keyboard-MX",
  "https://github.com/RetroStack/TRS-80-Model-I-Keyboard-Adapter",
  "https://github.com/RetroStack/TRS-80_Model-I_Mini-Monitor",
  "https://github.com/RetroStack/TRS-80-Model-I-Power-Supply-New",
  "https://github.com/RetroStack/TRS-80-Model-I-Power-Supply",
  "https://www.github.com/RetroStack/TRS-80-Model-I-Parts",
  "https://github.com/RetroStack/TRS-80-Model-I-XRX-III",
  "https://github.com/RetroStack/TRS-80-Model-I-System-ROMs",
  "https://github.com/RetroStack/TRS-80-Model-I-Expansion-Interface-Rev-D",
  "https://github.com/RetroStack/Mini-Amplifier",
  "https://github.com/RetroStack/TRS-80-USB-Keyboard",
  "https://github.com/RetroStack/2332_2364-ROM_Adapter",
  "https://github.com/RetroStack/MCM776x_CharGen_Adapter",
  "https://github.com/RetroStack/Character_Generator_ROMs",
  "https://github.com/RetroStack/Character_Generator_ROMs/tree/main/TRS-80%20Model%201",
  "https://www.patreon.com/RetroStack",
];

/** One spelling per address: GitHub's www host redirects to the bare one. */
const normalise = (url: string) => url.replace("://www.github.com/", "://github.com/").replace(/\/$/, "");

const urls = (links: readonly { url: string }[]) => links.map((link) => normalise(link.url));

describe("the page's external links", () => {
  it("are all https, each shown once", () => {
    const all = urls(externalLinks());
    for (const url of all) expect(new URL(url).protocol).toBe("https:");
    expect(new Set(all).size).toBe(all.length);
  });

  it("are every working link of the central repository's README, and nothing else, in its project groups", () => {
    const projects = urls(PROJECT_LINK_GROUPS.flatMap((group) => group.links));
    expect(new Set(projects)).toEqual(new Set(CENTRAL_README_LINKS.map(normalise)));
    expect(projects).toHaveLength(23);
  });

  it("link the central repository itself, but not the licence file it lacks", () => {
    const all = urls(externalLinks());
    expect(all).toContain(CENTRAL_REPOSITORY.url);
    expect(all.filter((url) => url.startsWith(`${CENTRAL_REPOSITORY.url}/`))).toEqual([]);
  });

  it("keep the README's case clearance warning with both adapters that sit under the lid", () => {
    const noted = PROJECT_LINK_GROUPS.flatMap((group) => group.links).filter((link) => link.note);
    expect(noted.map((link) => link.label)).toEqual(["2332 & 2364 ROM Adapter", "Character Generator Adapter"]);
    for (const link of noted) expect(link.note).toMatch(/low-profile DIP switch/);
  });

  it("point the reference's documents into its repository", () => {
    const [repository, ...documents] = REFERENCE_LINKS;
    expect(repository).toBe(REFERENCE_REPOSITORY);
    for (const document of documents) expect(document.url.startsWith(`${REFERENCE_REPOSITORY.url}/blob/main/`)).toBe(true);
  });
});

describe("the links into this site", () => {
  it("each open one of its pages", () => {
    for (const tool of SITE_TOOLS) {
      expect(existsSync(path.join(process.cwd(), "src/app", tool.href, "page.tsx"))).toBe(true);
    }
  });

  it("name only chips the component catalogue has a page for", () => {
    for (const chip of KEY_CHIPS) {
      expect(CATALOG_SLUGS.has(chip.slug)).toBe(true);
      expect(chip.href).toBe(`/resources/components/${chip.slug}`);
    }
  });
});
