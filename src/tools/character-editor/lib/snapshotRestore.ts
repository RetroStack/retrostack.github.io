/**
 * What restoring a snapshot does to the open set.
 *
 * A snapshot keeps the dimensions the set had when it was taken, and the set
 * may have been resized since. So the two ways to restore differ in more than
 * how many characters they touch:
 *
 * - every character: the set goes back to the snapshot, dimensions included;
 * - some characters: they go into the set as it is now, resized to it when
 *   the snapshot was taken at another size.
 *
 * Kept apart from the page so the rule can be tested without rendering it.
 */
import { resizeCharacter } from "@/tools/character-editor/lib/transforms";
import type { Character, CharacterSetConfig } from "@/tools/character-editor/lib/types";

/** A snapshot as it comes back from storage: its characters, and the dimensions it was taken at. */
export interface RestoredSnapshot {
  characters: Character[];
  config: CharacterSetConfig;
}

export type SnapshotRestorePlan =
  | {
      kind: "full";
      /** The set as the snapshot has it. */
      state: RestoredSnapshot;
      applied: number;
    }
  | {
      kind: "partial";
      /** The snapshot's characters, indexed as the snapshot is; the chosen ones at the set's size. */
      characters: Character[];
      /** The chosen positions that exist in the set. */
      indices: Set<number>;
      applied: number;
      /** Chosen positions past the end of the set, which have nowhere to go. */
      skipped: number;
      /** The size the snapshot was taken at, when the chosen characters had to be resized. */
      resizedFrom: { width: number; height: number } | null;
    };

export function planSnapshotRestore(
  snapshot: RestoredSnapshot,
  chosen: ReadonlySet<number>,
  current: RestoredSnapshot,
): SnapshotRestorePlan {
  const inSnapshot = [...chosen].filter((index) => index >= 0 && index < snapshot.characters.length);

  if (inSnapshot.length === snapshot.characters.length) {
    return { kind: "full", state: snapshot, applied: snapshot.characters.length };
  }

  const indices = new Set(inSnapshot.filter((index) => index < current.characters.length).sort((a, b) => a - b));
  const { width, height } = current.config;
  const differs = snapshot.config.width !== width || snapshot.config.height !== height;
  return {
    kind: "partial",
    // From the top left, where a glyph's first row and first bit are.
    characters: differs
      ? snapshot.characters.map((character, index) =>
          indices.has(index) ? resizeCharacter(character, width, height, "tl") : character,
        )
      : snapshot.characters,
    indices,
    applied: indices.size,
    skipped: inSnapshot.length - indices.size,
    resizedFrom: differs && indices.size > 0 ? { width: snapshot.config.width, height: snapshot.config.height } : null,
  };
}

/** A restore as whoever asked for it is told: how many characters went in, and what did not go in as it was. */
export function describeRestore(plan: SnapshotRestorePlan): { characters: number; resizedFrom?: string; skipped?: number } {
  if (plan.kind === "full") return { characters: plan.applied };
  return {
    characters: plan.applied,
    ...(plan.resizedFrom && { resizedFrom: `${plan.resizedFrom.width}x${plan.resizedFrom.height}` }),
    ...(plan.skipped > 0 && { skipped: plan.skipped }),
  };
}
