/**
 * Tests for URL Serialization of Export Wizard State
 */

import {
  serializeFormatOptions,
  deserializeFormatOptions,
  serializeFormatOptionsToObject,
  deserializeFormatOptionsFromObject,
  buildWizardUrl,
  parseWizardFullUrl,
  type WizardUrlFullState,
} from "../urlSerialization";
import type {
  BinaryFormatOptions,
  FormatOptions,
  SourceCodeFormatOptions,
  PngFormatOptions,
  ReferenceSheetFormatOptions,
  JsonFormatOptions,
} from "../wizardTypes";
import { isValidFormat } from "../wizardTypes";
import { getDefaultLayoutOptions, type LayoutOptions, type SlotLayoutOptions } from "../multiTypes";

describe("serializeFormatOptionsToObject / deserializeFormatOptionsFromObject", () => {
  describe("Binary format", () => {
    it("should round-trip binary format with pack layout", () => {
      const options: BinaryFormatOptions = {
        format: "binary",
        padding: "right",
        bitDirection: "msb",
        byteOrder: "big",
        layoutOptions: {
          mode: "pack",
          padToPowerOf2: false,
          fillerByte: 0,
        },
      };

      const serialized = serializeFormatOptionsToObject(options);
      const deserialized = deserializeFormatOptionsFromObject(serialized);

      expect(deserialized).not.toBeNull();
      expect(deserialized?.format).toBe("binary");
      const binary = deserialized as BinaryFormatOptions;
      expect(binary.padding).toBe("right");
      expect(binary.bitDirection).toBe("msb");
      expect(binary.byteOrder).toBe("big");
      expect(binary.layoutOptions.mode).toBe("pack");
    });

    it("should round-trip binary format with slot layout", () => {
      const options: BinaryFormatOptions = {
        format: "binary",
        padding: "left",
        bitDirection: "lsb",
        byteOrder: "little",
        layoutOptions: {
          mode: "slot",
          slotSize: 4096,
          addressingDirection: "msb",
          invertAddressBits: true,
          fillerByte: 0xff,
          baseAddress: 0x8000,
        } satisfies SlotLayoutOptions,
      };

      const serialized = serializeFormatOptionsToObject(options);
      const deserialized = deserializeFormatOptionsFromObject(serialized);

      expect(deserialized).not.toBeNull();
      const binary = deserialized as BinaryFormatOptions;
      expect(binary.padding).toBe("left");
      expect(binary.bitDirection).toBe("lsb");
      expect(binary.byteOrder).toBe("little");

      const layout = binary.layoutOptions as SlotLayoutOptions;
      expect(layout.mode).toBe("slot");
      expect(layout.slotSize).toBe(4096);
      expect(layout.addressingDirection).toBe("msb");
      expect(layout.invertAddressBits).toBe(true);
      expect(layout.fillerByte).toBe(0xff);
      expect(layout.baseAddress).toBe(0x8000);
    });

    it("should round-trip all layout modes", () => {
      const modes = [
        { mode: "pack" as const, padToPowerOf2: true, fillerByte: 0x55 },
        {
          mode: "page-aligned" as const,
          pageSize: 512,
          fillerByte: 0,
          minimumTotalSize: 2048,
        },
        {
          mode: "banked" as const,
          bankSize: 8192,
          headerFormat: "detailed" as const,
          addressingDirection: "lsb" as const,
          fillerByte: 0,
        },
        {
          mode: "interleaved" as const,
          unit: "word" as const,
          padShorter: false,
          fillerByte: 0,
          swapByteOrder: true,
        },
        {
          mode: "mirrored" as const,
          targetSize: 8192,
          truncateToTarget: true,
          fillerByte: 0,
        },
        {
          mode: "split" as const,
          wordSize: 32 as const,
          byteOrder: "low-first" as const,
          outputSeparateFiles: true,
          oddSizeHandling: "pad" as const,
          fillerByte: 0xaa,
        },
      ];

      for (const layoutOptions of modes) {
        const options: BinaryFormatOptions = {
          format: "binary",
          padding: "right",
          bitDirection: "msb",
          byteOrder: "big",
          layoutOptions: layoutOptions as BinaryFormatOptions["layoutOptions"],
        };

        const serialized = serializeFormatOptionsToObject(options);
        const deserialized = deserializeFormatOptionsFromObject(serialized);

        expect(deserialized).not.toBeNull();
        const binary = deserialized as BinaryFormatOptions;
        expect(binary.layoutOptions.mode).toBe(layoutOptions.mode);
      }
    });
  });

  describe("Source code format", () => {
    it("should round-trip source code format with c-header", () => {
      const options: SourceCodeFormatOptions = {
        format: "source-code",
        language: "c-header",
        padding: "right",
        bitDirection: "msb",
        byteOrder: "big",
        cHeaderOptions: {
          arrayName: "MY_CHARSET",
          includeGuards: true,
          includeComments: false,
          bytesPerLine: 16,
        },
        assemblyOptions: {
          labelName: "charset",
          directive: ".byte",
          useHex: true,
          includeComments: true,
          bytesPerLine: 8,
        },
        multiRomOutput: "combined",
      };

      const serialized = serializeFormatOptionsToObject(options);
      const deserialized = deserializeFormatOptionsFromObject(serialized);

      expect(deserialized).not.toBeNull();
      const sourceCode = deserialized as SourceCodeFormatOptions;
      expect(sourceCode.language).toBe("c-header");
      expect(sourceCode.cHeaderOptions.arrayName).toBe("MY_CHARSET");
      expect(sourceCode.cHeaderOptions.includeGuards).toBe(true);
      expect(sourceCode.cHeaderOptions.includeComments).toBe(false);
      expect(sourceCode.cHeaderOptions.bytesPerLine).toBe(16);
      expect(sourceCode.multiRomOutput).toBe("combined");
    });

    it("should round-trip source code format with assembly", () => {
      const options: SourceCodeFormatOptions = {
        format: "source-code",
        language: "assembly",
        padding: "left",
        bitDirection: "lsb",
        byteOrder: "little",
        cHeaderOptions: {
          arrayName: "CHARSET",
          includeGuards: true,
          includeComments: true,
          bytesPerLine: 8,
        },
        assemblyOptions: {
          labelName: "custom_font",
          directive: "DC.B",
          useHex: false,
          includeComments: false,
          bytesPerLine: 4,
        },
        multiRomOutput: "separate-zip",
      };

      const serialized = serializeFormatOptionsToObject(options);
      const deserialized = deserializeFormatOptionsFromObject(serialized);

      expect(deserialized).not.toBeNull();
      const sourceCode = deserialized as SourceCodeFormatOptions;
      expect(sourceCode.language).toBe("assembly");
      expect(sourceCode.assemblyOptions.labelName).toBe("custom_font");
      expect(sourceCode.assemblyOptions.directive).toBe("DC.B");
      expect(sourceCode.assemblyOptions.useHex).toBe(false);
      expect(sourceCode.assemblyOptions.includeComments).toBe(false);
      expect(sourceCode.assemblyOptions.bytesPerLine).toBe(4);
      expect(sourceCode.multiRomOutput).toBe("separate-zip");
    });
  });

  describe("PNG format", () => {
    it("should round-trip PNG format with defaults", () => {
      const options: PngFormatOptions = {
        format: "png",
        pngOptions: {
          columns: 16,
          scale: 4,
          showGrid: true,
          gridColor: "#4a4a4a",
          foregroundColor: "#ffffff",
          backgroundColor: "#000000",
          transparent: false,
          scanlines: false,
          scanlinesIntensity: 50,
          bloom: false,
          bloomIntensity: 40,
        },
        multiRomOutput: "combined",
      };

      const serialized = serializeFormatOptionsToObject(options);
      const deserialized = deserializeFormatOptionsFromObject(serialized);

      expect(deserialized).not.toBeNull();
      const png = deserialized as PngFormatOptions;
      expect(png.pngOptions.columns).toBe(16);
      expect(png.pngOptions.scale).toBe(4);
      expect(png.pngOptions.showGrid).toBe(true);
      expect(png.multiRomOutput).toBe("combined");
    });

    it("should round-trip PNG format with custom options", () => {
      const options: PngFormatOptions = {
        format: "png",
        pngOptions: {
          columns: 32,
          scale: 2,
          showGrid: false,
          gridColor: "#ff0000",
          foregroundColor: "#00ff00",
          backgroundColor: "#0000ff",
          transparent: true,
          scanlines: true,
          scanlinesIntensity: 75,
          bloom: true,
          bloomIntensity: 60,
        },
        multiRomOutput: "separate-zip",
      };

      const serialized = serializeFormatOptionsToObject(options);
      const deserialized = deserializeFormatOptionsFromObject(serialized);

      expect(deserialized).not.toBeNull();
      const png = deserialized as PngFormatOptions;
      expect(png.pngOptions.columns).toBe(32);
      expect(png.pngOptions.scale).toBe(2);
      expect(png.pngOptions.showGrid).toBe(false);
      expect(png.pngOptions.gridColor).toBe("#ff0000");
      expect(png.pngOptions.transparent).toBe(true);
      expect(png.pngOptions.scanlines).toBe(true);
      expect(png.pngOptions.scanlinesIntensity).toBe(75);
      expect(png.pngOptions.bloom).toBe(true);
      expect(png.pngOptions.bloomIntensity).toBe(60);
      expect(png.multiRomOutput).toBe("separate-zip");
    });
  });

  describe("Reference sheet format", () => {
    it("should round-trip reference sheet format with defaults", () => {
      const options: ReferenceSheetFormatOptions = {
        format: "reference-sheet",
        referenceSheetOptions: {
          outputFormat: "png",
          columns: 16,
          scale: 4,
          layout: "grid",
          showHex: true,
          showDecimal: false,
          showOctal: false,
          showBinary: false,
          showAscii: true,
          showNonPrintableAscii: false,
          showGroupLabel: true,
          foregroundColor: "#ffffff",
          backgroundColor: "#000000",
          sheetBackgroundColor: "#1a1a2e",
          labelColor: "#888888",
          title: "My Charset",
          showTitle: true,
          titleColor: "#ffffff",
          groupLabelColor: "#ffffff",
          hexColor: "#888888",
          decimalColor: "#888888",
          octalColor: "#888888",
          binaryColor: "#888888",
          asciiColor: "#ffffff",
          nonPrintableAsciiColor: "#666666",
          scanlines: false,
          scanlinesIntensity: 50,
          bloom: false,
          bloomIntensity: 40,
        },
      };

      const serialized = serializeFormatOptionsToObject(options);
      const deserialized = deserializeFormatOptionsFromObject(serialized);

      expect(deserialized).not.toBeNull();
      const refSheet = deserialized as ReferenceSheetFormatOptions;
      expect(refSheet.referenceSheetOptions.outputFormat).toBe("png");
      expect(refSheet.referenceSheetOptions.columns).toBe(16);
      expect(refSheet.referenceSheetOptions.title).toBe("My Charset");
      expect(refSheet.referenceSheetOptions.showHex).toBe(true);
      expect(refSheet.referenceSheetOptions.showAscii).toBe(true);
    });

    it("should round-trip reference sheet format with PDF and custom colors", () => {
      const options: ReferenceSheetFormatOptions = {
        format: "reference-sheet",
        referenceSheetOptions: {
          outputFormat: "pdf",
          columns: 8,
          scale: 2,
          layout: "table",
          showHex: false,
          showDecimal: true,
          showOctal: true,
          showBinary: true,
          showAscii: false,
          showNonPrintableAscii: true,
          showGroupLabel: false,
          foregroundColor: "#00ff00",
          backgroundColor: "#000000",
          sheetBackgroundColor: "#222222",
          labelColor: "#aaaaaa",
          title: "Custom Title",
          showTitle: false,
          titleColor: "#ff0000",
          groupLabelColor: "#00ff00",
          hexColor: "#0000ff",
          decimalColor: "#ff00ff",
          octalColor: "#00ffff",
          binaryColor: "#ffff00",
          asciiColor: "#ffffff",
          nonPrintableAsciiColor: "#999999",
          scanlines: true,
          scanlinesIntensity: 80,
          bloom: true,
          bloomIntensity: 50,
        },
      };

      const serialized = serializeFormatOptionsToObject(options);
      const deserialized = deserializeFormatOptionsFromObject(serialized);

      expect(deserialized).not.toBeNull();
      const refSheet = deserialized as ReferenceSheetFormatOptions;
      expect(refSheet.referenceSheetOptions.outputFormat).toBe("pdf");
      expect(refSheet.referenceSheetOptions.layout).toBe("table");
      expect(refSheet.referenceSheetOptions.showHex).toBe(false);
      expect(refSheet.referenceSheetOptions.showDecimal).toBe(true);
      expect(refSheet.referenceSheetOptions.showNonPrintableAscii).toBe(true);
      expect(refSheet.referenceSheetOptions.sheetBackgroundColor).toBe(
        "#222222"
      );
      expect(refSheet.referenceSheetOptions.scanlines).toBe(true);
    });
  });

  describe("JSON format", () => {
    it("should round-trip JSON format with defaults", () => {
      const options: JsonFormatOptions = {
        format: "json",
        prettyPrint: true,
        includePixelData: true,
        includeMetadata: true,
        includeConfig: true,
      };

      const serialized = serializeFormatOptionsToObject(options);
      const deserialized = deserializeFormatOptionsFromObject(serialized);

      expect(deserialized).not.toBeNull();
      const json = deserialized as JsonFormatOptions;
      expect(json.prettyPrint).toBe(true);
      expect(json.includePixelData).toBe(true);
      expect(json.includeMetadata).toBe(true);
      expect(json.includeConfig).toBe(true);
    });

    it("should round-trip JSON format with all false", () => {
      const options: JsonFormatOptions = {
        format: "json",
        prettyPrint: false,
        includePixelData: false,
        includeMetadata: false,
        includeConfig: false,
      };

      const serialized = serializeFormatOptionsToObject(options);
      const deserialized = deserializeFormatOptionsFromObject(serialized);

      expect(deserialized).not.toBeNull();
      const json = deserialized as JsonFormatOptions;
      expect(json.prettyPrint).toBe(false);
      expect(json.includePixelData).toBe(false);
      expect(json.includeMetadata).toBe(false);
      expect(json.includeConfig).toBe(false);
    });
  });
});

describe("the font formats' options in a link", () => {
  it.each<[string, FormatOptions]>([
    ["a PSF font with a Unicode table", { format: "psf", unicodeTable: true }],
    ["a PSF font without one", { format: "psf", unicodeTable: false }],
    ["a BDF font and its name", { format: "bdf", fontName: "My Font 8x16" }],
    ["a BDF font with no name of its own", { format: "bdf", fontName: "" }],
  ])("come back as they went in: %s", (_what, options) => {
    expect(deserializeFormatOptionsFromObject(serializeFormatOptionsToObject(options))).toEqual(options);
  });

  // A link is text anyone can write: the name is cut to what the field takes, and anything but a string is no name.
  it("take a font name of a sane length, and nothing that is not text", () => {
    const linked = (fontName: unknown) => deserializeFormatOptionsFromObject({ ...serializeFormatOptionsToObject({ format: "bdf", fontName: "x" }), fn: fontName });

    expect(linked("y".repeat(500))).toEqual({ format: "bdf", fontName: "y".repeat(100) });
    expect(linked(42)).toEqual({ format: "bdf", fontName: "" });
  });

  it("are accepted as formats a link may name", () => {
    expect([isValidFormat("psf"), isValidFormat("bdf"), isValidFormat("ttf")]).toEqual([true, true, false]);
  });
});

describe("serializeFormatOptions / deserializeFormatOptions (compression)", () => {
  it("should compress and decompress binary format options", () => {
    const options: BinaryFormatOptions = {
      format: "binary",
      padding: "right",
      bitDirection: "msb",
      byteOrder: "big",
      layoutOptions: {
        mode: "pack",
        padToPowerOf2: true,
        fillerByte: 0xff,
      },
    };

    const encoded = serializeFormatOptions(options);
    expect(encoded).toBeTruthy();
    expect(typeof encoded).toBe("string");

    const decoded = deserializeFormatOptions(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.format).toBe("binary");
    const binary = decoded as BinaryFormatOptions;
    expect(binary.layoutOptions.mode).toBe("pack");
  });

  it("should produce URL-safe output", () => {
    const options: SourceCodeFormatOptions = {
      format: "source-code",
      language: "c-header",
      padding: "right",
      bitDirection: "msb",
      byteOrder: "big",
      cHeaderOptions: {
        arrayName: "TEST_CHARSET",
        includeGuards: true,
        includeComments: true,
        bytesPerLine: 8,
      },
      assemblyOptions: {
        labelName: "test",
        directive: ".byte",
        useHex: true,
        includeComments: true,
        bytesPerLine: 8,
      },
      multiRomOutput: "combined",
    };

    const encoded = serializeFormatOptions(options);

    // Should not contain characters that need URL encoding
    expect(encoded).not.toContain("+");
    expect(encoded).not.toContain("/");
    expect(encoded).not.toContain("=");
    // Should only contain base64url characters
    expect(encoded).toMatch(/^[A-Za-z0-9_-]*$/);
  });

  it("should return null for invalid encoded data", () => {
    expect(deserializeFormatOptions("invalid")).toBeNull();
    expect(deserializeFormatOptions("")).toBeNull();
  });
});

describe("buildWizardUrl / parseWizardFullUrl", () => {
  it("should build URL with basic state", () => {
    const state: WizardUrlFullState = {
      ids: ["abc123", "def456"],
      format: "binary",
      step: 3,
      source: "character-rom-editor",
    };

    const url = buildWizardUrl(state, "/tools/rom-export");

    expect(url).toContain("/tools/rom-export");
    expect(url).toContain("ids=abc123%2Cdef456");
    expect(url).toContain("format=binary");
    expect(url).toContain("step=3");
    expect(url).toContain("source=character-rom-editor");
  });

  it("should include filename in URL", () => {
    const state: WizardUrlFullState = {
      ids: ["abc123"],
      format: "binary",
      filename: "my-export.bin",
    };

    const url = buildWizardUrl(state, "/tools/rom-export");

    expect(url).toContain("fn=my-export.bin");
  });

  it("should include format options as hash", () => {
    const state: WizardUrlFullState = {
      ids: ["abc123"],
      format: "binary",
      formatOptions: {
        format: "binary",
        padding: "left",
        bitDirection: "lsb",
        byteOrder: "little",
        layoutOptions: {
          mode: "pack",
          fillerByte: 0,
        },
      },
    };

    const url = buildWizardUrl(state, "/tools/rom-export");

    expect(url).toContain("#");
    const hashPart = url.split("#")[1];
    expect(hashPart).toBeTruthy();
    expect(hashPart.length).toBeGreaterThan(0);
  });

  it("should parse URL with all fields", () => {
    const originalState: WizardUrlFullState = {
      ids: ["abc123", "def456"],
      format: "source-code",
      step: 2,
      source: "binary-rom-editor",
      filename: "test.h",
      formatOptions: {
        format: "source-code",
        language: "c-header",
        padding: "right",
        bitDirection: "msb",
        byteOrder: "big",
        cHeaderOptions: {
          arrayName: "FONT",
          includeGuards: true,
          includeComments: true,
          bytesPerLine: 8,
        },
        assemblyOptions: {
          labelName: "font",
          directive: ".byte",
          useHex: true,
          includeComments: true,
          bytesPerLine: 8,
        },
        multiRomOutput: "combined",
      },
    };

    const url = buildWizardUrl(originalState, "/tools/rom-export");

    // Parse it back
    const urlObj = new URL(url, "https://example.com");
    const hash = urlObj.hash.slice(1);
    const parsed = parseWizardFullUrl(urlObj.searchParams, hash);

    expect(parsed.ids).toEqual(["abc123", "def456"]);
    expect(parsed.format).toBe("source-code");
    expect(parsed.step).toBe(2);
    expect(parsed.source).toBe("binary-rom-editor");
    expect(parsed.filename).toBe("test.h");
    expect(parsed.formatOptions).not.toBeNull();
    expect(parsed.formatOptions?.format).toBe("source-code");
  });

  it("drops a format or a source it does not recognise rather than trusting the URL", () => {
    const parsed = parseWizardFullUrl(new URLSearchParams("ids=a,b&format=bitmap&source=elsewhere"), "");

    expect(parsed).toEqual({ ids: ["a", "b"] });
  });

  it("should handle empty state", () => {
    const state: WizardUrlFullState = {};

    const url = buildWizardUrl(state, "/tools/rom-export");

    expect(url).toBe("/tools/rom-export");
  });

  it("should not include step=1 in URL", () => {
    const state: WizardUrlFullState = {
      ids: ["abc123"],
      step: 1,
    };

    const url = buildWizardUrl(state, "/tools/rom-export");

    expect(url).not.toContain("step=");
  });

  it("should round-trip complex format options", () => {
    const formatOptions: ReferenceSheetFormatOptions = {
      format: "reference-sheet",
      referenceSheetOptions: {
        outputFormat: "pdf",
        columns: 32,
        scale: 2,
        layout: "table",
        showHex: true,
        showDecimal: true,
        showOctal: false,
        showBinary: false,
        showAscii: true,
        showNonPrintableAscii: false,
        showGroupLabel: true,
        foregroundColor: "#00ff00",
        backgroundColor: "#111111",
        sheetBackgroundColor: "#222222",
        labelColor: "#333333",
        title: "Test Sheet",
        showTitle: true,
        titleColor: "#444444",
        groupLabelColor: "#555555",
        hexColor: "#666666",
        decimalColor: "#777777",
        octalColor: "#888888",
        binaryColor: "#999999",
        asciiColor: "#aaaaaa",
        nonPrintableAsciiColor: "#bbbbbb",
        scanlines: true,
        scanlinesIntensity: 60,
        bloom: true,
        bloomIntensity: 30,
      },
    };

    const state: WizardUrlFullState = {
      ids: ["test"],
      format: "reference-sheet",
      formatOptions,
    };

    const url = buildWizardUrl(state, "/tools/rom-export");
    const urlObj = new URL(url, "https://example.com");
    const parsed = parseWizardFullUrl(
      urlObj.searchParams,
      urlObj.hash.slice(1)
    );

    expect(parsed.formatOptions).not.toBeNull();
    const refSheet = parsed.formatOptions as ReferenceSheetFormatOptions;
    expect(refSheet.referenceSheetOptions.outputFormat).toBe("pdf");
    expect(refSheet.referenceSheetOptions.columns).toBe(32);
    expect(refSheet.referenceSheetOptions.layout).toBe("table");
    expect(refSheet.referenceSheetOptions.foregroundColor).toBe("#00ff00");
    expect(refSheet.referenceSheetOptions.title).toBe("Test Sheet");
    expect(refSheet.referenceSheetOptions.scanlines).toBe(true);
    expect(refSheet.referenceSheetOptions.scanlinesIntensity).toBe(60);
  });
});

describe("URL size optimization", () => {
  it("should produce reasonably sized URLs", () => {
    const state: WizardUrlFullState = {
      ids: ["abc123", "def456", "ghi789"],
      format: "binary",
      step: 3,
      source: "character-rom-editor",
      filename: "my-multi-rom-export.bin",
      formatOptions: {
        format: "binary",
        padding: "right",
        bitDirection: "msb",
        byteOrder: "big",
        layoutOptions: {
          mode: "slot",
          slotSize: 4096,
          addressingDirection: "lsb",
          invertAddressBits: true,
          fillerByte: 0xff,
          baseAddress: 0xc000,
        } satisfies SlotLayoutOptions,
      },
    };

    const url = buildWizardUrl(state, "/tools/rom-export");

    // URL should be reasonably compact (under 500 chars for typical usage)
    expect(url.length).toBeLessThan(500);
  });

  it("should use compact keys for common values", () => {
    const options: BinaryFormatOptions = {
      format: "binary",
      padding: "right",
      bitDirection: "msb",
      byteOrder: "big",
      layoutOptions: {
        mode: "pack",
        fillerByte: 0,
      },
    };

    const serialized = serializeFormatOptionsToObject(options);

    // Should use compact keys
    expect(serialized).toHaveProperty("f"); // format
    expect(serialized).toHaveProperty("p"); // padding
    expect(serialized).toHaveProperty("bd"); // bitDirection
    expect(serialized).toHaveProperty("bo"); // byteOrder
    expect(serialized).toHaveProperty("lo"); // layoutOptions
  });
});

describe("values arriving through the URL hash", () => {
  const pngOptions: PngFormatOptions = {
    format: "png",
    pngOptions: {
      columns: 16,
      scale: 4,
      showGrid: true,
      gridColor: "#4a4a4a",
      foregroundColor: "#ffffff",
      backgroundColor: "#000000",
      transparent: false,
      scanlines: false,
      scanlinesIntensity: 50,
      bloom: false,
      bloomIntensity: 40,
    },
    multiRomOutput: "combined",
  };

  function pngWith(overrides: Record<string, unknown>): PngFormatOptions {
    const serialized = serializeFormatOptionsToObject(pngOptions);
    const po = { ...((serialized.po as Record<string, unknown>) ?? {}), ...overrides };
    return deserializeFormatOptionsFromObject({ ...serialized, po }) as PngFormatOptions;
  }

  // Neither was read by anything, so neither was checked. Both are now: one is the size of an allocation.
  it("holds a link's minimum size and base address to what an image and an address can be", () => {
    const binary: BinaryFormatOptions = { format: "binary", padding: "right", bitDirection: "msb", byteOrder: "big", layoutOptions: getDefaultLayoutOptions("page-aligned") };
    const from = (layout: Record<string, unknown>) => {
      const serialized = serializeFormatOptionsToObject(binary);
      const lo = { ...((serialized.lo as Record<string, unknown>) ?? {}), ...layout };
      return (deserializeFormatOptionsFromObject({ ...serialized, lo }) as BinaryFormatOptions).layoutOptions;
    };

    expect(from({ mts: 4096, ba: 0xc000 })).toMatchObject({ mode: "page-aligned", minimumTotalSize: 4096, baseAddress: 0xc000 });
    expect(from({ mts: 1e15, ba: 1e15 })).toMatchObject({ minimumTotalSize: 64 * 1024 * 1024, baseAddress: 0xffffffff });
    expect(from({ mts: -5, ba: -5 })).toMatchObject({ minimumTotalSize: 1, baseAddress: 0 });
    const garbled = from({ mts: "big", ba: { toString: () => "1" } });
    expect([garbled.mode === "page-aligned" && garbled.minimumTotalSize, garbled.mode === "page-aligned" && garbled.baseAddress]).toEqual([undefined, undefined]);
  });

  it("clamps a zero or negative column count so the PNG grid loop terminates", () => {
    expect(pngWith({ c: 0 }).pngOptions.columns).toBeGreaterThanOrEqual(1);
    expect(pngWith({ c: -7 }).pngOptions.columns).toBeGreaterThanOrEqual(1);
  });

  it("clamps absurd scales and column counts instead of allocating whatever the hash says", () => {
    expect(pngWith({ c: 1e9 }).pngOptions.columns).toBeLessThanOrEqual(1024);
    expect(pngWith({ s: 0 }).pngOptions.scale).toBeGreaterThanOrEqual(1);
    expect(pngWith({ s: 1e6 }).pngOptions.scale).toBeLessThanOrEqual(64);
  });

  it("falls back to defaults for non-numeric values", () => {
    const png = pngWith({ c: "sixteen", s: null });
    expect(png.pngOptions.columns).toBe(16);
    expect(png.pngOptions.scale).toBe(4);
  });

  it("keeps intensities within 0-100", () => {
    const png = pngWith({ si: 400, bi: -3 });
    expect(png.pngOptions.scanlinesIntensity).toBe(100);
    expect(png.pngOptions.bloomIntensity).toBe(0);
  });

  it("round-trips a deliberately emptied reference-sheet title", () => {
    const options: ReferenceSheetFormatOptions = {
      format: "reference-sheet",
      referenceSheetOptions: {
        outputFormat: "png",
        columns: 16,
        scale: 4,
        layout: "grid",
        showHex: true,
        showDecimal: false,
        showOctal: false,
        showBinary: false,
        showAscii: true,
        showNonPrintableAscii: false,
        showGroupLabel: true,
        foregroundColor: "#ffffff",
        backgroundColor: "#000000",
        sheetBackgroundColor: "#1a1a2e",
        labelColor: "#888888",
        title: "",
        showTitle: true,
        titleColor: "#ffffff",
        groupLabelColor: "#ffffff",
        hexColor: "#888888",
        decimalColor: "#888888",
        octalColor: "#888888",
        binaryColor: "#888888",
        asciiColor: "#ffffff",
        nonPrintableAsciiColor: "#666666",
        scanlines: false,
        scanlinesIntensity: 50,
        bloom: false,
        bloomIntensity: 40,
      },
    };

    const restored = deserializeFormatOptions(serializeFormatOptions(options)) as ReferenceSheetFormatOptions;

    expect(restored.referenceSheetOptions.title).toBe("");
  });

  it("still parses links minted before the envelope carried a version", () => {
    const serialized = serializeFormatOptionsToObject(pngOptions);
    delete serialized.v;
    expect(deserializeFormatOptionsFromObject(serialized)).not.toBeNull();
  });

  it("refuses an envelope from a format version it does not know", () => {
    const serialized = serializeFormatOptionsToObject(pngOptions);
    expect(deserializeFormatOptionsFromObject({ ...serialized, v: 999 })).toBeNull();
  });
});

/*
 * A link carries the layout's sizes, and they were read as they came: a slot
 * size of -5, of nothing, or of a word went into the layout and from there
 * into a length of bytes.
 */
describe("layout sizes arriving through the URL hash", () => {
  const binary = (layoutOptions: LayoutOptions): BinaryFormatOptions => ({ format: "binary", padding: "right", bitDirection: "msb", byteOrder: "big", layoutOptions });
  /** The layout a link gives once `overrides` replace its compact values. */
  const layoutWith = (from: LayoutOptions, overrides: Record<string, unknown>) => {
    const serialized = serializeFormatOptionsToObject(binary(from));
    const lo = { ...((serialized.lo as Record<string, unknown>) ?? {}), ...overrides };
    return (deserializeFormatOptionsFromObject({ ...serialized, lo }) as BinaryFormatOptions).layoutOptions as unknown as Record<string, number>;
  };
  const LIMIT = 64 * 1024 * 1024;

  it.each([
    ["slot", "ss", "slotSize", 2048],
    ["page-aligned", "pg", "pageSize", 256],
    ["banked", "bs", "bankSize", 16384],
    ["mirrored", "ts", "targetSize", 4096],
  ] as const)("holds a %s layout's size to at least a byte and at most 64 MB, and to the default when it is no number", (mode, key, field, fallback) => {
    const from = getDefaultLayoutOptions(mode, 4096);

    expect(layoutWith(from, { [key]: -5 })[field]).toBe(1);
    expect(layoutWith(from, { [key]: 0 })[field]).toBe(1);
    expect(layoutWith(from, { [key]: 1e12 })[field]).toBe(LIMIT);
    expect(layoutWith(from, { [key]: 1000.7 })[field]).toBe(1000);
    expect(layoutWith(from, { [key]: "wide" })[field]).toBe(fallback);
    expect(layoutWith(from, { [key]: null })[field]).toBe(fallback);
  });

  it("keeps the filler to one byte", () => {
    const from = getDefaultLayoutOptions("slot");

    expect(layoutWith(from, { fb: 300 }).fillerByte).toBe(255);
    expect(layoutWith(from, { fb: -1 }).fillerByte).toBe(0);
    expect(layoutWith(from, { fb: "ff" }).fillerByte).toBe(0);
    expect(layoutWith(from, { fb: 0xea }).fillerByte).toBe(0xea);
  });

  it("leaves a size a link gives within the limits as it is", () => {
    expect(layoutWith(getDefaultLayoutOptions("slot"), { ss: 4096 }).slotSize).toBe(4096);
  });
});

