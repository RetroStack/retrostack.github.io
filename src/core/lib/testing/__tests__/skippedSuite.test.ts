/** @jest-environment node */
import { announceSkippedSuite } from "../skippedSuite";

describe("announceSkippedSuite", () => {
  const actions = process.env.GITHUB_ACTIONS;
  let warn: jest.SpyInstance;
  let stdout: jest.SpyInstance;

  beforeEach(() => {
    warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    stdout = jest.spyOn(process.stdout, "write").mockImplementation(() => true);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    if (actions === undefined) delete process.env.GITHUB_ACTIONS;
    else process.env.GITHUB_ACTIONS = actions;
  });

  it("warns on the console, naming the suite and what is missing", () => {
    delete process.env.GITHUB_ACTIONS;

    announceSkippedSuite("TRS-80 boot", "public/roms/level2.rom is absent");

    expect(warn).toHaveBeenCalledWith("[skipped] TRS-80 boot DID NOT RUN: public/roms/level2.rom is absent");
    expect(stdout).not.toHaveBeenCalled();
  });

  it("raises a warning annotation in GitHub Actions, on one line", () => {
    process.env.GITHUB_ACTIONS = "true";

    announceSkippedSuite("KiCad goldens", "2 projects have no sources:\n  - a\n  - b");

    expect(stdout).toHaveBeenCalledWith(
      "::warning title=Suite skipped::KiCad goldens DID NOT RUN: 2 projects have no sources: - a - b\n",
    );
  });
});
