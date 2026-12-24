import { fileSlug } from "../names";

describe("fileSlug", () => {
  it("lowers the case and puts one separator for each run of anything else", () => {
    expect(fileSlug("TRS-80 Model 1 - CG 2", "-")).toBe("trs-80-model-1-cg-2");
    expect(fileSlug("TRS-80 Model 1 - CG 2", "_")).toBe("trs_80_model_1_cg_2");
  });

  it("has no separator at either end", () => {
    expect(fileSlug("  (C64) Upper!  ", "_")).toBe("c64_upper");
    expect(fileSlug("--Apple II--", "-")).toBe("apple-ii");
  });

  it("keeps a separator of the other kind out of the name too", () => {
    // An underscore is not a letter or a digit: in a dashed name it becomes a dash.
    expect(fileSlug("my_set", "-")).toBe("my-set");
    expect(fileSlug("my-set", "_")).toBe("my_set");
  });

  it("is the fallback for a name that leaves nothing", () => {
    expect(fileSlug("日本語", "_", "charset")).toBe("charset");
    expect(fileSlug("!!!", "-", "export")).toBe("export");
    expect(fileSlug("", "_", "charset")).toBe("charset");
  });

  it("is empty without a fallback, for the caller to decide", () => {
    expect(fileSlug("日本語", "-")).toBe("");
  });

  it("keeps the letters and digits of a name with other scripts in it", () => {
    expect(fileSlug("Ünïcode 8x8", "_")).toBe("n_code_8x8");
  });
});
