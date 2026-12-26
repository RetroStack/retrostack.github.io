/**
 * @jest-environment node
 *
 * The IDE's storage names, byte for byte. A browser that has used the IDE holds
 * its programs, projects, layouts and ROMs under them, so a changed character
 * here is lost work there. The localStorage names are the site's now; the ones
 * the standalone app used are moved to them (see adoption.test.tsx), and the
 * database keeps the name it has always had.
 */
import {
  IDE_DB_NAME,
  IDE_LAYOUT_KEY_PATTERN,
  IDE_LEGACY_STORAGE_PREFIX,
  IDE_STORAGE_PREFIX,
  IDE_STORAGE_KEY_DISPLAY_SETTINGS,
  IDE_STORAGE_KEY_LAYOUT_CONFIGS,
  IDE_STORAGE_KEY_PERIPHERALS,
  IDE_STORAGE_KEY_PROJECTS,
  IDE_STORAGE_KEY_SETTINGS,
  IDE_STORAGE_PREFIX_SAVED,
  ideBasicSourceKey,
  ideLayoutKey,
  ideLayoutStashKey,
  ideSourceKey,
} from "../keys";
import { LAYOUT_STORAGE_KEY, LAYOUT_VERSION } from "@/tools/ide/lib/default-layout";

describe("the IDE's storage names", () => {
  it("keeps the database's name, and names the fixed keys as the site does", () => {
    expect(IDE_DB_NAME).toBe("retro-asm-ide");
    expect(IDE_LEGACY_STORAGE_PREFIX).toBe("retro-asm-ide:");
    expect(IDE_STORAGE_PREFIX).toBe("retrostack-ide-");
    expect(IDE_STORAGE_KEY_SETTINGS).toBe("retrostack-ide-settings");
    expect(IDE_STORAGE_KEY_PROJECTS).toBe("retrostack-ide-projects");
    expect(IDE_STORAGE_KEY_PERIPHERALS).toBe("retrostack-ide-peripherals");
    expect(IDE_STORAGE_KEY_DISPLAY_SETTINGS).toBe("retrostack-ide-display-settings");
    expect(IDE_STORAGE_KEY_LAYOUT_CONFIGS).toBe("retrostack-ide-layout-configs");
    expect(IDE_STORAGE_PREFIX_SAVED).toBe("retrostack-ide-saved:");
  });

  it("keys a machine's two programs by its id", () => {
    expect(ideSourceKey("trs80-model1")).toBe("retrostack-ide-source:trs80-model1");
    expect(ideBasicSourceKey("trs80-model1")).toBe("retrostack-ide-basic-source:trs80-model1");
  });

  it("carries the layout version in the layout's key and in the stash's", () => {
    expect(ideLayoutKey(4)).toBe("retrostack-ide-layout:v4");
    expect(ideLayoutStashKey(4)).toBe("retrostack-ide-layout-stash:v4");
    expect(LAYOUT_STORAGE_KEY).toBe(`retrostack-ide-layout:v${LAYOUT_VERSION}`);
  });

  it("recognises a layout of any version and the old version stamp, and nothing else", () => {
    for (const key of ["retrostack-ide-layout", "retrostack-ide-layout-version", "retrostack-ide-layout:v1", "retrostack-ide-layout:v12"]) {
      expect(IDE_LAYOUT_KEY_PATTERN.test(key)).toBe(true);
    }
    for (const key of [
      "retrostack-ide-layout-configs",
      "retrostack-ide-layout-stash:v4",
      "retrostack-ide-layout:v",
      "retrostack-ide-layout:v4:x",
      "x-retrostack-ide-layout:v4",
      "retrostack-ide-projects",
    ]) {
      expect(IDE_LAYOUT_KEY_PATTERN.test(key)).toBe(false);
    }
  });
});
