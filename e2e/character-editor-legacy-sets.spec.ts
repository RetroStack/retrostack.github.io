import { expect, test, type Page } from "@playwright/test";
import { libraryEditButtons, waitForLibrary } from "./support/characterEditor";
import { suppressFirstRunOverlays } from "./support/firstRunOverlays";
import { gotoSettled, reloadSettled, settle } from "./support/settle";

/**
 * A returning user's character sets.
 *
 * The deployed build keeps sets in the `character-editor-sets` object store of
 * the shared database (version 9; version 6 for a browser that has not visited
 * since the release before). Today's library reads the virtual filesystem, so
 * these sets have to be adopted on the first visit after the upgrade. This
 * builds the database the way those releases left it, in a real browser, and
 * opens the library on top of it.
 */

const SET_NAME = "Returning user's PET";

interface LegacySeed {
  version: number;
  name: string;
}

/** Runs in the page: create the old database, with one set, one snapshot and an unsaved autosave. */
async function seedLegacyDatabase({ version, name }: LegacySeed): Promise<void> {
  const config = { width: 8, height: 8, padding: "right", bitDirection: "msb", byteOrder: "big" };
  const bytes = btoa(String.fromCharCode(...new Array(16).fill(0x7e)));

  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("retrostack-web", version);
    request.onupgradeneeded = () => {
      const sets = request.result.createObjectStore("character-editor-sets", { keyPath: "metadata.id" });
      sets.createIndex("by-name", "metadata.name", { unique: false });
      sets.createIndex("by-updated", "metadata.updatedAt", { unique: false });
      const snapshots = request.result.createObjectStore("character-editor-snapshots", { keyPath: "id" });
      snapshots.createIndex("by-character-set", "characterSetId", { unique: false });
      snapshots.createIndex("by-created", "createdAt", { unique: false });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(["character-editor-sets", "character-editor-snapshots"], "readwrite");
    transaction.objectStore("character-editor-sets").put({
      metadata: {
        id: "legacy-set-1",
        name,
        description: "Saved before the upgrade",
        source: "yourself",
        manufacturer: "Commodore",
        system: "PET",
        chip: "",
        locale: "",
        createdAt: 1_700_000_000_000,
        updatedAt: 1_700_000_100_000,
        isBuiltIn: false,
        isPinned: true,
      },
      config,
      binaryData: bytes,
      sizeKey: "8x8",
    });
    transaction.objectStore("character-editor-snapshots").put({
      id: "legacy-snapshot-1",
      characterSetId: "legacy-set-1",
      name: "Before the upgrade",
      createdAt: 1_700_000_050_000,
      binaryData: bytes,
      config,
      characterCount: 2,
    });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();

  localStorage.setItem(
    "retrostack-character-editor-autosave",
    JSON.stringify({ characterSetId: "legacy-set-1", binaryData: bytes, config, selectedIndex: 0, timestamp: 1_700_000_200_000, isDirty: true }),
  );
}

/** Runs in the page: what the old stores and the autosave slot hold now. */
async function readLegacyState(): Promise<{ sets: string[]; snapshotOwners: string[]; autosaveOwner: string | null }> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("retrostack-web");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const all = <T,>(store: string) =>
    new Promise<T[]>((resolve, reject) => {
      const request = db.transaction(store, "readonly").objectStore(store).getAll();
      request.onsuccess = () => resolve(request.result as T[]);
      request.onerror = () => reject(request.error);
    });
  const sets = await all<{ metadata: { id: string } }>("character-editor-sets");
  const snapshots = await all<{ characterSetId: string }>("character-editor-snapshots");
  db.close();
  const autosave = JSON.parse(localStorage.getItem("retrostack-character-editor-autosave") ?? "null") as { entityId?: string } | null;
  return {
    sets: sets.map((set) => set.metadata.id),
    snapshotOwners: snapshots.map((snapshot) => snapshot.characterSetId),
    autosaveOwner: autosave?.entityId ?? null,
  };
}

async function searchLibraryFor(page: Page, name: string): Promise<void> {
  await page.locator('input[placeholder*="Search"]').first().fill(name);
  await settle(page);
}

test.describe("character sets saved by an earlier release", () => {
  for (const version of [6, 9]) {
    test(`a set saved under database v${version} is in the library after the upgrade, once, with its snapshot`, async ({ page }) => {
      await suppressFirstRunOverlays(page);
      // A same-origin document that runs none of the app, so the old database
      // can be built before today's code opens it.
      await page.goto("/manifest.json");
      await page.evaluate(seedLegacyDatabase, { version, name: SET_NAME });

      await gotoSettled(page, "/tools/character-rom-editor");
      await waitForLibrary(page);
      await searchLibraryFor(page, SET_NAME);

      await expect(page.getByText(SET_NAME, { exact: true }).first()).toBeVisible();
      await expect(libraryEditButtons(page)).toHaveCount(1);

      // It opens, under the id the filesystem gave it.
      await libraryEditButtons(page).first().click();
      await page.waitForURL(/\/edit\/?\?id=/, { timeout: 30_000 });
      const adoptedId = new URL(page.url()).searchParams.get("id");
      expect(adoptedId).toBeTruthy();
      expect(adoptedId).not.toBe("legacy-set-1");

      // Its snapshot and its unsaved session followed it; the old record is still there.
      expect(await page.evaluate(readLegacyState)).toEqual({
        sets: ["legacy-set-1"],
        snapshotOwners: [adoptedId],
        autosaveOwner: adoptedId,
      });

      // A second visit adopts nothing more.
      await gotoSettled(page, "/tools/character-rom-editor");
      await waitForLibrary(page);
      await reloadSettled(page);
      await waitForLibrary(page);
      await searchLibraryFor(page, SET_NAME);
      await expect(libraryEditButtons(page)).toHaveCount(1);
    });
  }
});
