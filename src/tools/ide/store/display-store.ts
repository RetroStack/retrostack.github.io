import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { IDE_STORAGE_KEY_DISPLAY_SETTINGS } from "@/tools/ide/lib/storage/keys";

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
  setCrtEffects: (v: boolean) => void;
  setScreenScale: (v: number) => void;
  setFullSpeed: (v: boolean) => void;
  setPhosphorType: (v: PhosphorType) => void;
  setFontSize: (v: number) => void;
  applyPreset: (preset: DisplayPreset) => void;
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
      setCrtEffects: (crtEffects) => set({ crtEffects }),
      setScreenScale: (screenScale) => set({ screenScale }),
      setFullSpeed: (fullSpeed) => set({ fullSpeed }),
      setPhosphorType: (phosphorType) => set({ phosphorType }),
      setFontSize: (fontSize) => set({ fontSize }),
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
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        crtEffects: state.crtEffects,
        screenScale: state.screenScale,
        phosphorType: state.phosphorType,
        fontSize: state.fontSize,
      }),
    },
  ),
);
