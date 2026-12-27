import {
  EXAMPLES,
  getExampleByName,
  getExamplesByGalType,
  isOwnDesign,
} from "@/tools/gal/lib/examples";
import { jedecFileName, pldFileName } from "@/tools/gal/lib/files";
import { compile } from "@/tools/gal/lib/compiler/compile";
import { GAL_STORAGE_KEY_SOURCE } from "@/tools/gal/lib/storage/keys";

/**
 * The bundled examples are the first thing most users compile, and the tool
 * loads one of them when storage is empty or unreadable. An example that stops
 * compiling is therefore a broken first run, and nothing was checking that
 * they still do.
 */

describe("EXAMPLES", () => {
  it("ships examples for users to start from", () => {
    expect(EXAMPLES.length).toBeGreaterThan(0);
  });

  it.each(EXAMPLES.map((example) => [example.name, example] as const))(
    "compiles %s cleanly",
    (_name, example) => {
      // The cheapest guard there is against an example rotting: the compiler
      // is the same one the page runs.
      const result = compile(example.code);
      if (!result.success) {
        throw new Error(
          `${example.name} failed to compile: ` +
            result.errors.map((error) => `${error.line}: ${error.message}`).join("; ")
        );
      }
      expect(result.success).toBe(true);
    }
  );

  it.each(EXAMPLES.map((example) => [example.name, example] as const))(
    "compiles %s as the device it claims to be",
    (_name, example) => {
      const result = compile(example.code);
      expect(result.success && result.galType).toBe(example.galType);
    }
  );

  it("spells the prose under DESCRIPTION, and calls a suffix a suffix", () => {
    const prose = EXAMPLES.map((example) => example.code.slice(example.code.search(/^DESCRIPTION/m))).join("\n");

    expect(prose).not.toMatch(/optinal|\ba output\b|postfix/);
    expect(prose).toContain("preset are optional.");
  });

  it("names every example", () => {
    expect(EXAMPLES.every((example) => example.name.trim().length > 0)).toBe(true);
  });

  it("describes every example, since the name alone picks nothing", () => {
    expect(EXAMPLES.every((example) => example.description.trim().length > 0)).toBe(true);
  });

  it("gives every example a distinct name, which is how they are looked up", () => {
    const names = EXAMPLES.map((example) => example.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("starts every example's source with its device type", () => {
    for (const example of EXAMPLES) {
      expect(example.code.split("\n")[0].trim()).toBe(example.galType);
    }
  });
});

describe("getExampleByName", () => {
  it("finds an example by its exact name", () => {
    const [first] = EXAMPLES;
    expect(getExampleByName(first.name)).toBe(first);
  });

  it("returns nothing for a name no example carries", () => {
    expect(getExampleByName("Not An Example")).toBeUndefined();
  });

  it("does not match on a different case", () => {
    const [first] = EXAMPLES;
    expect(getExampleByName(first.name.toLowerCase())).toBeUndefined();
  });
});

describe("getExamplesByGalType", () => {
  it("returns only the examples for the requested device", () => {
    const [first] = EXAMPLES;
    const matches = getExamplesByGalType(first.galType);
    expect(matches.length).toBeGreaterThan(0);
    expect(matches.every((example) => example.galType === first.galType)).toBe(true);
  });

  it("returns nothing for a device with no examples", () => {
    expect(getExamplesByGalType("GAL99V99")).toEqual([]);
  });

  it("accounts for every example across the device types it covers", () => {
    const types = new Set(EXAMPLES.map((example) => example.galType));
    const collected = [...types].flatMap((type) => getExamplesByGalType(type));
    expect(collected).toHaveLength(EXAMPLES.length);
  });
});

describe("storage keys", () => {
  it("follows the retrostack-<tool>-<setting> convention", () => {
    expect(GAL_STORAGE_KEY_SOURCE).toBe("retrostack-gal-source");
  });
});

/*
 * The page keeps one copy of the source, so replacing it loses a design
 * only where that copy cannot be had again.
 */
describe("isOwnDesign", () => {
  it("is false of an example as it is bundled and of an empty editor, and true of anything else", () => {
    for (const example of EXAMPLES) expect(isOwnDesign(example.code)).toBe(false);
    expect(isOwnDesign("")).toBe(false);
    expect(isOwnDesign("  \n\t")).toBe(false);
    expect(isOwnDesign(`${EXAMPLES[0].code} `)).toBe(true);
    expect(isOwnDesign("GAL16V8\nMine")).toBe(true);
  });
});

describe("the names of what the page saves", () => {
  it("names a source after its device, as the JEDEC file is, and by a name of its own without one", () => {
    expect(pldFileName("GAL22V10")).toBe("gal22v10.pld");
    expect(pldFileName(undefined)).toBe("source.pld");
    expect(jedecFileName("GAL22V10")).toBe("gal22v10.jed");
  });
});

