/**
 * The editor's agent tools for the open set as a document: saving, its
 * details, duplicating and deleting it, the history, snapshots, notes,
 * sharing, and the recovery question. Each runs the page handler its button
 * or dialog runs, without the navigation that follows; a call that leaves
 * returns where it is going.
 *
 * The library's set tools serve here too, on the open set alone.
 *
 * @module tools/character-editor/views/edit/useDocumentAgentTools
 */

import { useLayoutEffect, useRef } from "react";
import { useAgentTools } from "@/core/agent/hooks/useAgentTools";
import { deleteQuestion, quoteName } from "@/core/agent/lib/confirmText";
import { navigateAfterCall } from "@/core/agent/lib/navigation";
import { AgentToolError, type AgentCallContext } from "@/core/agent/lib/registry";
import { EDIT_DOCUMENT_SPECS } from "@/tools/character-editor/lib/agent/specs";
import { CHARACTER_EDITOR_PATH, editHref, exportHref, metadataFromEdit } from "@/tools/character-editor/lib/library/setActions";
import { shareLink } from "@/tools/character-editor/lib/storage/sharing";
import { openSet, type EditAgentState } from "@/tools/character-editor/views/edit/agentState";

export function useDocumentAgentTools(state: EditAgentState): void {
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });

  /** Whether this call's restore was put to the user, so a restore of every character found only later is refused. */
  const asked = useRef(false);

  const unavailable = (what: string): never => {
    throw new AgentToolError("unavailable", `Could not ${what}.`);
  };

  /** The open set, when a library call names it by id or exact name; the editor acts on no other. */
  const named = (ref: string) => {
    const set = openSet(latest.current);
    if (set.metadata.id !== ref && set.metadata.name.trim().toLowerCase() !== ref.trim().toLowerCase()) {
      throw new AgentToolError("conflict", `"${ref}" is not the open set, "${set.metadata.name}"; change other sets from the library (charrom_go_to).`);
    }
    return set;
  };
  const isOpenSet = (ref: string) => {
    const set = latest.current.characterSet;
    return !!set && (set.metadata.id === ref || set.metadata.name.trim().toLowerCase() === ref.trim().toLowerCase());
  };

  const loaded = (ctx: AgentCallContext, list: "snapshots" | "notes") => {
    openSet(latest.current);
    return ctx.waitFor(() => !latest.current[list].loading, { what: `the ${list}` });
  };
  const snapshot = (ref: string) => {
    const { snapshots } = latest.current.snapshots;
    const byId = snapshots.find((entry) => entry.id === ref);
    const byName = snapshots.filter((entry) => entry.name.trim().toLowerCase() === ref.trim().toLowerCase());
    if (!byId && byName.length > 1) throw new AgentToolError("invalid-input", `${byName.length} snapshots are named "${ref}"; give one of their ids: ${byName.map((entry) => entry.id).join(", ")}.`);
    const found = byId ?? byName[0];
    if (!found) throw new AgentToolError("not-found", `No snapshot has the id or name "${ref}" (see charrom_list_snapshots).`);
    return found;
  };
  const snapshotOrNull = (ref: string) => {
    try {
      return snapshot(ref);
    } catch {
      return null;
    }
  };
  const note = (id: string) => {
    const found = latest.current.notes.notes.find((entry) => entry.id === id);
    if (!found) throw new AgentToolError("not-found", `No note has the id "${id}" (see charrom_list_notes).`);
    return found;
  };
  /** Whether a restore puts back every character, which the page does by replacing the history too. */
  const restoresAll = (count: number, indices: number[] | undefined) => !indices || new Set(indices.filter((index) => index < count)).size >= count;

  useAgentTools(
    EDIT_DOCUMENT_SPECS,
    {
      charrom_save_set: async (_input, ctx) => {
        const { metadata } = openSet(latest.current);
        if (metadata.isBuiltIn) throw new AgentToolError("conflict", `"${metadata.name}" is built in; save a copy (charrom_save_set_as).`);
        if (!(await latest.current.actions.save())) return unavailable("save the set");
        await ctx.waitFor(() => !latest.current.editor.isDirty, { what: "the save" });
        return { name: metadata.name, unsavedChanges: false };
      },
      charrom_save_set_as: async ({ name }) => {
        openSet(latest.current);
        if (!name.trim()) throw new AgentToolError("invalid-input", "A character set needs a name.");
        const id = await latest.current.actions.saveAs(name);
        if (!id) return unavailable("save the copy");
        return navigateAfterCall(latest.current.push, editHref(id), { id, name: name.trim() });
      },
      charrom_update_set: async ({ id, pinned, ...details }) => {
        const { metadata } = named(id);
        const changesDetails = Object.values(details).some((value) => value !== undefined);
        if (changesDetails && metadata.isBuiltIn) throw new AgentToolError("conflict", `"${metadata.name}" is built in; save a copy (charrom_save_set_as) to change it.`);
        if (details.name !== undefined && !details.name.trim()) throw new AgentToolError("invalid-input", "A character set needs a name.");
        const updated = metadataFromEdit({
          name: details.name ?? metadata.name,
          description: details.description ?? metadata.description,
          source: details.source ?? metadata.source,
          manufacturer: details.manufacturer ?? metadata.manufacturer,
          system: details.system ?? metadata.system,
          chip: details.chip ?? metadata.chip,
          locale: details.locale ?? metadata.locale,
          tags: details.tags ?? metadata.tags ?? [],
          isPinned: pinned ?? metadata.isPinned ?? false,
        });
        if (!(await latest.current.actions.updateMetadata(updated))) return unavailable("update the details");
        return { id: metadata.id, ...updated };
      },
      charrom_duplicate_set: async ({ id, name, open }) => {
        const { metadata } = named(id);
        const newId = await latest.current.actions.duplicate(name ?? `${metadata.name} (copy)`);
        if (!newId) return unavailable("duplicate the set");
        return open === false ? { id: newId } : navigateAfterCall(latest.current.push, editHref(newId), { id: newId });
      },
      charrom_delete_sets: {
        run: async ({ ids }) => {
          const [set] = [...new Set(ids.map(named))];
          if (set!.metadata.isBuiltIn) throw new AgentToolError("conflict", `"${set!.metadata.name}" is built in and cannot be deleted.`);
          if (!(await latest.current.actions.remove())) return unavailable("delete the set");
          return navigateAfterCall(latest.current.push, `${CHARACTER_EDITOR_PATH}/`, { deleted: [set!.metadata.id] });
        },
        // Ask only when the open set is named and can be deleted; otherwise the call fails without a question.
        needsConfirm: ({ ids }) => ids.every(isOpenSet) && !latest.current.characterSet?.metadata.isBuiltIn,
        confirmation: () => deleteQuestion([latest.current.characterSet?.metadata.name ?? "this character set"], "character sets", "removed from this browser, and undo cannot bring it back."),
      },
      charrom_open_set: ({ ids, in: where }) => {
        const [set] = [...new Set(ids.map(named))];
        if (where === "editor") throw new AgentToolError("conflict", `"${set!.metadata.name}" is already open here.`);
        return navigateAfterCall(latest.current.push, exportHref([set!.metadata.id]));
      },
      charrom_reset_set: (_input, ctx) => {
        openSet(latest.current);
        ctx.commit(() => latest.current.actions.reset());
        return { characters: latest.current.editor.characters.length, unsavedChanges: latest.current.editor.isDirty };
      },
      charrom_get_history: () => {
        openSet(latest.current);
        const { history, historyIndex, canUndo, canRedo } = latest.current.editor;
        return {
          current: historyIndex,
          canUndo,
          canRedo,
          steps: history.map((entry, index) => ({ index, label: entry.label, at: new Date(entry.timestamp).toISOString() })),
        };
      },
      charrom_move_history: ({ action, index }, ctx) => {
        openSet(latest.current);
        const { canUndo, canRedo, history } = latest.current.editor;
        if (action === "jump") {
          if (index === undefined) throw new AgentToolError("invalid-input", "jump needs an index (charrom_get_history).");
          if (index >= history.length) throw new AgentToolError("invalid-input", `There are ${history.length} steps; the last is ${history.length - 1}.`);
          ctx.commit(() => latest.current.editor.jumpToHistory(index));
        } else if (action === "undo") {
          if (!canUndo) throw new AgentToolError("conflict", "There is nothing to undo.");
          ctx.commit(() => latest.current.editor.undo());
        } else {
          if (!canRedo) throw new AgentToolError("conflict", "There is nothing to redo.");
          ctx.commit(() => latest.current.editor.redo());
        }
        const { historyIndex, history: steps, characters } = latest.current.editor;
        return { current: historyIndex, label: steps[historyIndex]?.label, characters: characters.length };
      },
      charrom_clear_history: (_input, ctx) => {
        openSet(latest.current);
        ctx.commit(() => latest.current.actions.clearHistory());
        return { steps: latest.current.editor.history.length };
      },
      charrom_list_snapshots: async (_input, ctx) => {
        await loaded(ctx, "snapshots");
        const { snapshots, maxSnapshots } = latest.current.snapshots;
        return {
          max: maxSnapshots,
          snapshots: snapshots.map(({ id, name, characterCount, config, createdAt }) => ({ id, name, characters: characterCount, width: config.width, height: config.height, created: new Date(createdAt).toISOString() })),
        };
      },
      charrom_create_snapshot: async ({ name }, ctx) => {
        await loaded(ctx, "snapshots");
        if (latest.current.snapshots.isAtCapacity) throw new AgentToolError("conflict", `The set has its ${latest.current.snapshots.maxSnapshots} snapshots; delete one first.`);
        const before = new Set(latest.current.snapshots.snapshots.map((entry) => entry.id));
        if (!(await latest.current.actions.createSnapshot(name))) return unavailable("save the snapshot");
        await ctx.waitFor(() => latest.current.snapshots.snapshots.some((entry) => !before.has(entry.id)), { what: "the new snapshot" });
        return { id: latest.current.snapshots.snapshots.find((entry) => !before.has(entry.id))!.id, name };
      },
      charrom_restore_snapshot: {
        run: async ({ id, indices }, ctx) => {
          await loaded(ctx, "snapshots");
          const found = snapshot(id);
          const characters = await latest.current.snapshots.restore(found.id);
          if (!characters) return unavailable("read the snapshot");
          const past = indices?.find((index) => index >= characters.length);
          if (past !== undefined) throw new AgentToolError("invalid-input", `The snapshot has ${characters.length} characters; there is no ${past}.`);
          const chosen = new Set(indices ?? characters.map((_, index) => index));
          // A restore of some characters is one undo step, so it needs no question; one of all of them replaces the history.
          if (chosen.size === characters.length && !asked.current) throw new AgentToolError("conflict", "Restoring every character replaces the history; call again without indices to be asked.");
          ctx.commit(() => latest.current.actions.applySnapshot(characters, chosen, found.name));
          return { restored: found.name, characters: chosen.size };
        },
        // Ask for a restore of every character, and while the list loads; skip only when the loaded list proves there is no such snapshot.
        needsConfirm: ({ id, indices }) => {
          if (latest.current.snapshots.loading) return (asked.current = true);
          const found = snapshotOrNull(id);
          return (asked.current = found !== null && restoresAll(found.characterCount, indices));
        },
        confirmation: ({ id }) => ({
          title: `Restore ${quoteName(snapshotOrNull(id)?.name ?? id)}?`,
          message: "The set's characters and its history are replaced, and undo cannot bring them back.",
          confirmLabel: "Restore",
        }),
      },
      charrom_rename_snapshot: async ({ id, name }, ctx) => {
        await loaded(ctx, "snapshots");
        const found = snapshot(id);
        if (!(await latest.current.actions.renameSnapshot(found.id, name))) return unavailable("rename the snapshot");
        return { id: found.id, name };
      },
      charrom_delete_snapshot: {
        run: async ({ id }, ctx) => {
          await loaded(ctx, "snapshots");
          const found = snapshot(id);
          if (!(await latest.current.actions.deleteSnapshot(found.id))) return unavailable("delete the snapshot");
          return { deleted: found.id };
        },
        // Skip the question only when the loaded list proves there is no such snapshot; while it loads, ask.
        needsConfirm: ({ id }) => latest.current.snapshots.loading || snapshotOrNull(id) !== null,
        confirmation: ({ id }) => deleteQuestion([snapshotOrNull(id)?.name ?? id], "snapshots", "deleted, and undo cannot bring it back."),
      },
      charrom_list_notes: async (_input, ctx) => {
        await loaded(ctx, "notes");
        return {
          notes: latest.current.notes.notes.map(({ id, text, createdAt, updatedAt }) => ({ id, text, created: new Date(createdAt).toISOString(), updated: new Date(updatedAt).toISOString() })),
        };
      },
      charrom_set_note: async ({ id, text }, ctx) => {
        await loaded(ctx, "notes");
        if (!text.trim()) throw new AgentToolError("invalid-input", "A note needs text.");
        if (id !== undefined) {
          note(id);
          if (!(await latest.current.notes.updateNote(id, text.trim()))) return unavailable("change the note");
          return { id, text: text.trim() };
        }
        const before = new Set(latest.current.notes.notes.map((entry) => entry.id));
        if (!(await latest.current.notes.addNote(text.trim()))) return unavailable("add the note");
        await ctx.waitFor(() => latest.current.notes.notes.some((entry) => !before.has(entry.id)), { what: "the new note" });
        return { id: latest.current.notes.notes.find((entry) => !before.has(entry.id))!.id, text: text.trim() };
      },
      charrom_delete_note: {
        run: async ({ id }, ctx) => {
          await loaded(ctx, "notes");
          note(id);
          if (!(await latest.current.notes.deleteNote(id))) return unavailable("delete the note");
          return { deleted: id };
        },
        // Skip the question only when the loaded notes prove there is no such note; while they load, ask.
        needsConfirm: ({ id }) => latest.current.notes.loading || latest.current.notes.notes.some((entry) => entry.id === id),
        confirmation: ({ id }) => deleteQuestion([latest.current.notes.notes.find((entry) => entry.id === id)?.text ?? id], "notes", "deleted, and undo cannot bring it back."),
      },
      charrom_share_set: () => {
        const { metadata } = openSet(latest.current);
        const { characters, config } = latest.current.editor;
        const { url, error } = shareLink(metadata.name, metadata.description, characters, config);
        if (!url) throw new AgentToolError("conflict", error ?? "Failed to generate share URL");
        return { url, length: url.length };
      },
      charrom_recover_changes: {
        run: ({ action }, ctx) => {
          openSet(latest.current);
          if (!latest.current.recovery.pending) throw new AgentToolError("conflict", "No unsaved changes from an earlier visit are waiting.");
          ctx.commit(() => (action === "recover" ? latest.current.actions.recover() : latest.current.recovery.discard()));
          return { action, characters: latest.current.editor.characters.length, unsavedChanges: latest.current.editor.isDirty };
        },
        // Discarding loses the kept changes; recovering loses only changes made since the set opened.
        needsConfirm: ({ action }) => latest.current.recovery.pending && (action === "discard" || latest.current.editor.isDirty),
      },
    },
    { ready: state.characterSet !== null },
  );
}
