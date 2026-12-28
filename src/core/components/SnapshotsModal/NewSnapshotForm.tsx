/**
 * New Snapshot Form
 *
 * Reusable form component for creating new snapshots.
 *
 * @module core/components/SnapshotsModal/NewSnapshotForm
 */
"use client";

import { useState, useCallback, useEffect, useId } from "react";
import { Button } from "@/core/components/Button";
import type { NewSnapshotFormProps } from "./types";
import { isImeComposing } from "@/core/lib/utils/composition";

/**
 * Form for creating a new snapshot
 */
export function NewSnapshotForm({
  disabled = false,
  isAtCapacity = false,
  maxSnapshots,
  onSubmit,
  namePlaceholder = "Snapshot name",
  showDescription = false,
  initialName = "",
}: NewSnapshotFormProps) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  // Update name when initialName changes
  useEffect(() => {
    setName(initialName);
  }, [initialName]);

  const handleSubmit = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      if (!name.trim() || isAtCapacity || saving) return;

      setSaving(true);
      try {
        const result = await onSubmit(name.trim(), description.trim() || undefined);
        if (result !== false) {
          // Reset form on success
          setName(initialName);
          setDescription("");
        }
      } finally {
        setSaving(false);
      }
    },
    [name, description, isAtCapacity, saving, onSubmit, initialName],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && name.trim() && !isAtCapacity && !isImeComposing(e)) {
        handleSubmit();
      }
    },
    [name, isAtCapacity, handleSubmit],
  );

  // The heading is the name field's label.
  const nameId = useId();

  return (
    <div className="p-3 bg-retro-dark/50 rounded border border-retro-grid/30">
      <label htmlFor={nameId} className="block text-xs text-gray-400 mb-1">Create New Snapshot</label>
      <div className="flex gap-2">
        <input
          id={nameId}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={namePlaceholder}
          disabled={disabled || isAtCapacity}
          className="flex-1 px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan disabled:opacity-50"
          onKeyDown={handleKeyDown}
        />
        <Button
          onClick={() => handleSubmit()}
          disabled={!name.trim() || saving || isAtCapacity || disabled}
          variant="cyan"
          size="sm"
        >
          {saving ? "Saving..." : "Save"}
        </Button>
      </div>
      {showDescription && (
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description (optional)"
          aria-label="Description (optional)"
          disabled={disabled || isAtCapacity}
          className="w-full mt-2 px-2 py-1.5 bg-retro-dark border border-retro-grid/50 rounded text-sm text-white placeholder-gray-400 focus:outline-none focus:border-retro-cyan disabled:opacity-50"
        />
      )}
      {isAtCapacity && (
        <p className="text-xs text-orange-400 mt-1">
          Maximum snapshots reached ({maxSnapshots}). Delete one to save a new one.
        </p>
      )}
    </div>
  );
}
