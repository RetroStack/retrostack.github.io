"use client";

/**
 * The recovery copy of the sheet in the editor.
 *
 * The editor kept a sheet nowhere but on the page, so a crash or a closed tab
 * lost it. While the sheet has unsaved work a copy of it, the document Save
 * would write, goes to the browser's storage; the next visit offers it, and
 * saving the sheet, or replacing it by New or Open, deletes it.
 *
 * For the editor only. A showcase demo opens on a circuit the site holds.
 */

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useAutoSaveBase, type AutoSaveDataBase } from "@/core/hooks/useAutoSaveBase";
import { errorMessage } from "@/core/lib/errors";
import { isRecord } from "@/core/lib/guards";
import type { IKeyValueStorage } from "@/core/lib/storage/interfaces";
import { recoveryCopyNotSavedNotice, recoveryFailureNotice } from "@/tools/logic/lib/notices";
import { parseSavedSchematic } from "@/tools/logic/lib/saved-schematic";
import { useSchematicFile } from "@/tools/logic/lib/SchematicContext";
import { LOGIC_STORAGE_KEY_AUTOSAVE } from "@/tools/logic/lib/storage/keys";
import type { SavedSchematic } from "@/tools/logic/lib/types";

/** The editor holds one sheet, which has no id of its own. */
const SHEET = "sheet";

export interface SchematicAutoSaveData extends AutoSaveDataBase {
  /** The sheet as Save would write it: a circuit, at power-on values. */
  document: SavedSchematic;
}

export interface UseSchematicAutoSaveOptions {
  /** Where the copy is kept. Defaults to the browser's localStorage. */
  kvStorage?: IKeyValueStorage;
}

export interface UseSchematicAutoSaveReturn {
  /** Whether a previous visit left a sheet unsaved. */
  hasRecoveryData: boolean;
  /** When that copy was written. */
  lastEdited: number | null;
  /** Put that sheet in the editor, as unsaved work that Undo takes back. */
  recover: () => void;
  /** Delete the copy. */
  discard: () => void;
}

const isRecoveryCopy = (data: SchematicAutoSaveData, entityId: string) => data.entityId === entityId && data.isDirty && isRecord(data.document);

export function useSchematicAutoSave({ kvStorage }: UseSchematicAutoSaveOptions = {}): UseSchematicAutoSaveReturn {
  const { captureDocument, recoverDocument, isDirty, showNotice } = useSchematicFile();

  const createSaveData = useCallback(
    (): SchematicAutoSaveData => ({ entityId: SHEET, document: captureDocument(), timestamp: Date.now(), isDirty }),
    [captureDocument, isDirty],
  );
  const base = useAutoSaveBase<SchematicAutoSaveData>({
    entityId: SHEET,
    isDirty,
    storageKey: LOGIC_STORAGE_KEY_AUTOSAVE,
    createSaveData,
    validateRecoveryData: isRecoveryCopy,
    kvStorage,
  });

  // Saved, or replaced by New or Open: the copy is of work that is kept, or
  // was given up. Only when unsaved work ends, never as the page opens: the
  // copy of the last visit is what is being offered then.
  const { clearAutoSave } = base;
  const wasDirty = useRef(false);
  useEffect(() => {
    if (wasDirty.current && !isDirty) clearAutoSave();
    wasDirty.current = isDirty;
  }, [isDirty, clearAutoSave]);

  // Said once for each run of failures: the copy is written unattended, and a
  // full store left the editor looking as if the work were being kept.
  const told = useRef(false);
  useEffect(() => {
    if (base.saveFailed && !told.current) showNotice(recoveryCopyNotSavedNotice());
    told.current = base.saveFailed;
  }, [base.saveFailed, showNotice]);

  const { recover: take, discard } = base;
  const recover = useCallback(() => {
    const data = take();
    if (!data) return;
    try {
      // Read as a file is: the copy has been in the browser's storage, and
      // the runtime is not handed what the reader would refuse.
      const parsed = parseSavedSchematic(JSON.stringify(data.document));
      if (!parsed.success) throw new Error(parsed.error);
      recoverDocument(parsed.data.document);
    } catch (error) {
      // A copy that cannot be put back is no use, and would be offered again.
      discard();
      showNotice(recoveryFailureNotice(errorMessage(error)));
    }
  }, [take, discard, recoverDocument, showNotice]);

  return useMemo(
    () => ({ hasRecoveryData: base.hasRecoveryData, lastEdited: base.recoveryData?.timestamp ?? null, recover, discard }),
    [base.hasRecoveryData, base.recoveryData, recover, discard],
  );
}
