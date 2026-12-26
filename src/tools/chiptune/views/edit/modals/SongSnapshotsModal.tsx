"use client";

import { useCallback, useState } from "react";

import { ModalActions } from "@/core/components/Modal";
import { SnapshotsModal } from "@/core/components/SnapshotsModal/SnapshotsModal";
import { formatCount, formatRelativeTime } from "@/core/lib/utils/formatting";
import type { SongSnapshot } from "@/tools/chiptune/lib/storage/interfaces";

export interface SongSnapshotsModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshots: SongSnapshot[];
  loading: boolean;
  /** Why the snapshots could not be read: shown in place of the list, and none is saved meanwhile. */
  loadError: string | null;
  maxSnapshots: number;
  isAtCapacity: boolean;
  /** Save the song as it is under a name. Each resolves to whether it was done. */
  onCreate: (name: string) => Promise<boolean>;
  onRestore: (snapshotId: string) => Promise<boolean>;
  onDelete: (snapshotId: string) => Promise<boolean>;
  onRename: (snapshotId: string, name: string) => Promise<boolean>;
}

/**
 * A song's snapshots: the shared snapshots dialog, with what a list can say
 * of a song and a Restore for the one that is chosen.
 */
export function SongSnapshotsModal({ isOpen, onClose, snapshots, loading, loadError, maxSnapshots, isAtCapacity, onCreate, onRestore, onDelete, onRename }: SongSnapshotsModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const selected = snapshots.find((snapshot) => snapshot.id === selectedId) ?? null;

  const restore = useCallback(async () => {
    if (!selected) return;
    setRestoring(true);
    try {
      // The song is the restored one now: the dialog has nothing more to show.
      if (await onRestore(selected.id)) onClose();
    } finally {
      setRestoring(false);
    }
  }, [selected, onRestore, onClose]);

  return (
    <SnapshotsModal<SongSnapshot>
      isOpen={isOpen}
      onClose={onClose}
      snapshots={snapshots}
      loading={loading}
      error={loadError}
      isAtCapacity={isAtCapacity}
      maxSnapshots={maxSnapshots}
      subtitle={`Named saves of this song to come back to (${snapshots.length}/${maxSnapshots})`}
      size="lg"
      onSave={onCreate}
      onDelete={onDelete}
      onRename={onRename}
      onSelectSnapshot={setSelectedId}
      selectedSnapshotId={selectedId}
      renderSnapshotInfo={(snapshot) => (
        <>
          <h3 className="text-sm text-white font-medium truncate">{snapshot.name}</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            {formatCount(snapshot.trackCount, "track")} · {formatCount(snapshot.noteCount, "note")} · {formatRelativeTime(snapshot.createdAt)}
          </p>
        </>
      )}
      renderFooter={() => (
        <ModalActions
          className="p-0! border-t-0!"
          onCancel={onClose}
          onConfirm={() => void restore()}
          confirmLabel="Restore"
          confirmDisabled={!selected}
          isLoading={restoring}
        />
      )}
    />
  );
}
