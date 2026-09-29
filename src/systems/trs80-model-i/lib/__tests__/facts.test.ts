import { AT_A_GLANCE, REFERENCE_ATTRIBUTION, SUBSYSTEMS } from "@/systems/trs80-model-i/lib/facts";
import { externalLinks, type ExternalLink } from "@/systems/trs80-model-i/lib/links";
import { IO_PORTS, MEMORY_MAP } from "@/systems/trs80-model-i/lib/memoryMap";
import { REVISIONS, US_REVISION_DIFFERENCES, US_REVISION_DIFFERENCES_SOURCE } from "@/systems/trs80-model-i/lib/revisions";

const cited: ExternalLink[] = [
  ...[...AT_A_GLANCE, ...SUBSYSTEMS, ...MEMORY_MAP, ...IO_PORTS, ...REVISIONS].flatMap((claim) => claim.sources),
  US_REVISION_DIFFERENCES_SOURCE,
  ...REFERENCE_ATTRIBUTION.links,
];

describe("the page's facts", () => {
  it("each cite at least one source", () => {
    for (const claim of [...AT_A_GLANCE, ...SUBSYSTEMS, ...MEMORY_MAP, ...IO_PORTS, ...REVISIONS]) {
      expect(claim.sources.length).toBeGreaterThan(0);
    }
  });

  it("cite only sources the links section lists, so every citation can be followed from the page", () => {
    const listed = new Set(externalLinks().map((link) => link.url));
    for (const source of cited) expect(listed).toContain(source.url);
  });

  it("credit the RS-232 card's designer, whose rebuild the serial facts are read from", () => {
    const serial = SUBSYSTEMS.find((subsystem) => subsystem.title === "RS-232")!;
    expect(serial.credit).toMatch(/Roger Murley \/ BYTESHiFT/);
  });

  it("carry the reference's copyright notice with its licence", () => {
    expect(REFERENCE_ATTRIBUTION.text).toMatch(/Copyright \(c\) 2026 RetroStack \(Marcel Erz\)/);
    expect(REFERENCE_ATTRIBUTION.links.map((link) => link.url)).toContain("https://github.com/RetroStack/TRS-80-Model-I-Info/blob/main/LICENSE");
  });
});

describe("the US revision differences", () => {
  it("are the nine the reference asserts complete, each with a value for every board", () => {
    expect(US_REVISION_DIFFERENCES).toHaveLength(9);
    for (const difference of US_REVISION_DIFFERENCES) {
      for (const value of [difference.revA, difference.revDE, difference.revG]) expect(value).not.toBe("");
    }
    expect(new Set(US_REVISION_DIFFERENCES.map((difference) => difference.what)).size).toBe(9);
  });
});
