import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import { ideStorage } from "@/tools/ide/lib/storage/adoption";
import { IDE_STORAGE_KEY_DISPLAY_SETTINGS } from "@/tools/ide/lib/storage/keys";
import { reportStorageFailure } from "@/tools/ide/lib/storage-report";
import { STORAGE_OK, storageFailure } from "@/core/lib/storage/storageErrors";

export type PhosphorType = "green" | "amber" | "white";

export interface DisplayPreset {
  name: string;
  crtEffects: boolean;
  screenScale: number;
  phosphorType: PhosphorType;
}

export const BUILT_IN_PRESETS: DisplayPreset[] = [
  { name: "Authentic", crtEffects: true, screenScale: 2, phosphorType: "green" },
  { name: "Amber CRT", crtEffects: true, screenScale: 2, phosphorType: "amber" },
  { name: "Modern", crtEffects: false, screenScale: 3, phosphorType: "white" },
];

interface DisplayState {
  crtEffects: boolean;
  screenScale: number;
  fullSpeed: boolean;
  phosphorType: PhosphorType;
  fontSize: number;
  /** Whether an emulated screen's text is read to a screen reader. Off unless asked for: it is a whole screen, again whenever it changes. */
  screenReaderText: boolean;
  setCrtEffects: (v: boolean) => void;
  setScreenScale: (v: number) => void;
  setFullSpeed: (v: boolean) => void;
  setPhosphorType: (v: PhosphorType) => void;
  setFontSize: (v: number) => void;
  setScreenReaderText: (v: boolean) => void;
  applyPreset: (preset: DisplayPreset) => void;
}

/**
 * The browser's store, with a write that reports and does not throw. The
 * persist middleware calls a bare `setItem`, so a full store threw out of
 * whichever setter had been called: out of a click on the CRT switch. The
 * setting holds for the visit either way; this says it was not kept.
 */
function reportingStorage(store: Storage): StateStorage {
  const CONTEXT = "your display settings";
  return {
    getItem: (name) => store.getItem(name),
    setItem: (name, value) => {
      try {
        store.setItem(name, value);
        // A write that worked forgets the failure before it, so the next one is said again.
        reportStorageFailure(STORAGE_OK, CONTEXT);
      } catch (e) {
        reportStorageFailure(storageFailure(e), CONTEXT, { plural: true });
      }
    },
    removeItem: (name) => store.removeItem(name),
  };
}

/** Every other key in the app carries this prefix; this one did not, so it collided with
 *  any other app served from the same origin. */
const DISPLAY_STORAGE_KEY = IDE_STORAGE_KEY_DISPLAY_SETTINGS;
export const useDisplayStore = create<DisplayState>()(
  persist(
    (set) => ({
      crtEffects: true,
      screenScale: 2,
      fullSpeed: false,
      phosphorType: "green",
      fontSize: 14,
      screenReaderText: false,
      setCrtEffects: (crtEffects) => set({ crtEffects }),
      setScreenScale: (screenScale) => set({ screenScale }),
      setFullSpeed: (fullSpeed) => set({ fullSpeed }),
      setPhosphorType: (phosphorType) => set({ phosphorType }),
      setFontSize: (fontSize) => set({ fontSize }),
      setScreenReaderText: (screenReaderText) => set({ screenReaderText }),
      applyPreset: (preset) => set({
        crtEffects: preset.crtEffects,
        screenScale: preset.screenScale,
        phosphorType: preset.phosphorType,
      }),
    }),
    {
      name: DISPLAY_STORAGE_KEY,
      version: 1,
      // Required, not optional: zustand DISCARDS persisted state whose version does not
      // match when no migrate is supplied. Only a version this build knows passes through:
      // v0 → v1 changed the storage key, not the shape. A record from a version it has
      // never seen — a rollback after a future change — gets the defaults, not a blind cast.
      migrate: (persisted, version) =>
        version === 0 ? (persisted as Partial<DisplayState>) : ({} as Partial<DisplayState>),
      storage: createJSONStorage(() => reportingStorage(ideStorage())),
      partialize: (state) => ({
        crtEffects: state.crtEffects,
        screenScale: state.screenScale,
        phosphorType: state.phosphorType,
        fontSize: state.fontSize,
        screenReaderText: state.screenReaderText,
      }),
    },
  ),
);
