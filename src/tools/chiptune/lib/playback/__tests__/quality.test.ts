import {
  DEFAULT_QUALITY,
  EXPORT_QUALITY,
  QUALITY_DESCRIPTIONS,
  QUALITY_LABELS,
  QUALITY_TIERS,
  readQualityPreference,
  writeQualityPreference,
} from "../quality";
import { CHIPTUNE_STORAGE_KEY_QUALITY } from "@/tools/chiptune/lib/storage/keys";

function memoryStorage(seed: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(seed));
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => map.delete(key),
    setItem: (key: string, value: string) => map.set(key, value),
  } as Storage;
}

describe("quality preference", () => {
  it("defaults to accurate, the tier the plan sizes playback around", () => {
    expect(readQualityPreference(memoryStorage())).toBe("accurate");
    expect(DEFAULT_QUALITY).toBe("accurate");
  });

  it("round-trips a stored choice", () => {
    const storage = memoryStorage();
    writeQualityPreference("fast", storage);

    expect(storage.getItem(CHIPTUNE_STORAGE_KEY_QUALITY)).toBe("fast");
    expect(readQualityPreference(storage)).toBe("fast");
  });

  it("falls back rather than trusting a value someone else wrote", () => {
    expect(readQualityPreference(memoryStorage({ [CHIPTUNE_STORAGE_KEY_QUALITY]: "ludicrous" }))).toBe("accurate");
  });

  it("survives a storage that throws, since playback must not depend on it", () => {
    const hostile = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    } as unknown as Storage;

    expect(readQualityPreference(hostile)).toBe("accurate");
    expect(() => writeQualityPreference("fast", hostile)).not.toThrow();
  });

  it("exports at maximum whatever playback is set to", () => {
    expect(EXPORT_QUALITY).toBe("maximum");
  });

  it("labels and describes every tier, so the setting is never a bare enum", () => {
    for (const tier of QUALITY_TIERS) {
      expect(QUALITY_LABELS[tier]).toBeTruthy();
      expect(QUALITY_DESCRIPTIONS[tier]).toBeTruthy();
    }
  });
});
