/**
 * @jest-environment node
 *
 * The IDE's storage names, byte for byte. A browser that has used the IDE holds
 * its programs, projects, layouts and ROMs under them, so a changed character
 * here is lost work there.
 */
import {
  IDE_DB_NAME,
  IDE_LAYOUT_KEY_PATTERN,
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
  it("keeps the database and the fixed keys the standalone app used", () => {
    expect(IDE_DB_NAME).toBe("retro-asm-ide");
    expect(IDE_STORAGE_KEY_SETTINGS).toBe("retro-asm-ide:settings");
    expect(IDE_STORAGE_KEY_PROJECTS).toBe("retro-asm-ide:projects");
    expect(IDE_STORAGE_KEY_PERIPHERALS).toBe("retro-asm-ide:peripherals");
    expect(IDE_STORAGE_KEY_DISPLAY_SETTINGS).toBe("retro-asm-ide:display-settings");
    expect(IDE_STORAGE_KEY_LAYOUT_CONFIGS).toBe("retro-asm-ide:layout-configs");
    expect(IDE_STORAGE_PREFIX_SAVED).toBe("retro-asm-ide:saved:");
  });

  it("keys a machine's two programs by its id", () => {
    expect(ideSourceKey("trs80-model1")).toBe("retro-asm-ide:source:trs80-model1");
    expect(ideBasicSourceKey("trs80-model1")).toBe("retro-asm-ide:basic-source:trs80-model1");
  });

  it("carries the layout version in the layout's key and in the stash's", () => {
    expect(ideLayoutKey(4)).toBe("retro-asm-ide:layout:v4");
    expect(ideLayoutStashKey(4)).toBe("retro-asm-ide:layout-stash:v4");
    expect(LAYOUT_STORAGE_KEY).toBe(`retro-asm-ide:layout:v${LAYOUT_VERSION}`);
  });

  it("recognises a layout of any version and the old version stamp, and nothing else", () => {
    for (const key of ["retro-asm-ide:layout", "retro-asm-ide:layout-version", "retro-asm-ide:layout:v1", "retro-asm-ide:layout:v12"]) {
      expect(IDE_LAYOUT_KEY_PATTERN.test(key)).toBe(true);
    }
    for (const key of [
      "retro-asm-ide:layout-configs",
      "retro-asm-ide:layout-stash:v4",
      "retro-asm-ide:layout:v",
      "retro-asm-ide:layout:v4:x",
      "x-retro-asm-ide:layout:v4",
      "retro-asm-ide:projects",
    ]) {
      expect(IDE_LAYOUT_KEY_PATTERN.test(key)).toBe(false);
    }
  });
});
