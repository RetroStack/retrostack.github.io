import { expect, type Page } from "@playwright/test";
import {
  ROM_HANDOFF_SESSION_KEY_PENDING_FILE,
  ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME,
} from "@/core/lib/storage/keys";
import { gotoSettled } from "./settle";

/** A repeating 0x00..0xFF ramp: fixed content, and each of the first 256 cells shows its own offset. */
export function rampBytes(length = 256): Uint8Array {
  const data = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) data[i] = i % 256;
  return data;
}

/**
 * Open the binary editor with a document already loaded, the way the library
 * hands one over: two sessionStorage keys the edit page reads once and removes.
 *
 * Whichever page instance runs that load first consumes the file. Writing the
 * keys into an open edit page and reloading - what every spec but the visual
 * one used to do - gave the page before the reload two chances to eat it, and
 * the reloaded page then showed "No file loaded". Under the full matrix that
 * happened often enough to matter, and until the specs asserted on the
 * document it passed unnoticed.
 *
 * Seeding through `addInitScript` puts the keys in place before any page
 * script runs, with one navigation and so no second instance to race. The
 * script runs again on every later navigation of this page, so it leaves a
 * marker and seeds once per tab: a test that comes back to the editor must
 * not import the file a second time.
 *
 * Resolves once the grid has data. Hex and ASCII cells carry `data-offset` and
 * exist only then; 30s is the bound for a cold route compile, not a delay.
 */
export async function openBinaryEditorWithBytes(page: Page, bytes: Uint8Array, name = "test-file.bin"): Promise<void> {
  await page.addInitScript(
    ({ data, fileName, keys, marker }) => {
      try {
        if (sessionStorage.getItem(marker)) return;
        sessionStorage.setItem(marker, "1");
        sessionStorage.setItem(keys.file, data);
        sessionStorage.setItem(keys.name, fileName);
      } catch {
        // The document then never loads, and the wait below fails on the
        // missing grid: a visible failure, which is the right one.
      }
    },
    {
      data: Buffer.from(bytes).toString("base64"),
      fileName: name,
      keys: { file: ROM_HANDOFF_SESSION_KEY_PENDING_FILE, name: ROM_HANDOFF_SESSION_KEY_PENDING_FILENAME },
      marker: "e2e-binary-editor-seeded",
    },
  );

  await gotoSettled(page, "/tools/binary-rom-editor/edit");
  await expect(page.locator("[data-offset]").first()).toBeVisible({ timeout: 30_000 });
}
